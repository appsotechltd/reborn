// Writes the card library (content/library, content/summaries, content/subjects and the
// media manifests) as SQL for D1, the way the Go API's Seed did on start-up:
//   node scripts/seed-sql.mjs > seed.sql
//   wrangler d1 execute reborn --remote --file seed.sql
// Re-running it updates changed rows, keeps each row's shuffle number and hides cards
// that left the library rather than deleting them.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const here = join(root, "api-worker");
const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
const jsonFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith(".json"))
        .sort()
        .map((f) => join(dir, f))
    : [];

const MIN_SUMMARY_PARTS = 5;

// Topic list and licences live in the Worker source; read them from there so there's one copy.
const contentTs = readFileSync(join(here, "src/content.ts"), "utf8");
const topics = [...contentTs.matchAll(/\{ slug: "([^"]+)", name: "([^"]+)" \}/g)].map((m) => ({ slug: m[1], name: m[2] }));
if (topics.length < 20) throw new Error("could not read the topic list from src/content.ts");
const licenceBlock = contentTs.slice(contentTs.indexOf("export const LICENCES"));
const fullLicences = new Set(
  [...licenceBlock.slice(0, licenceBlock.indexOf("};")).matchAll(/"([^"]+)": (true|false)/g)].filter((m) => m[2] === "true").map((m) => m[1]),
);

const q = (v) => {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  return "'" + String(v).replace(/'/g, "''") + "'";
};
const nz = (s) => (s ? q(s) : "NULL");
const words = (s) => (s ?? "").split(/\s+/).filter(Boolean).length;
// Everything new in one run shares one publish time, like the Go seed's single transaction,
// so the timeline orders it by its daily shuffle rather than by insert order.
const runAt = new Date().toISOString();
const out = [];
const emit = (s) => out.push(s);

// --- topics ---
topics.forEach((t, i) =>
  emit(
    `INSERT INTO topics (slug, name, sort_order) VALUES (${q(t.slug)}, ${q(t.name)}, ${i}) ON CONFLICT (slug) DO UPDATE SET name = excluded.name, sort_order = excluded.sort_order;`,
  ),
);

// --- sources and cards ---
const files = jsonFiles(join(root, "content/library")).map(readJSON);
const cardByID = new Map();
const sourceOfCard = new Map();
let cardCount = 0;
for (const { source: s, cards } of files) {
  const lang = s.language || "en";
  emit(
    `INSERT INTO sources (id, title, authors, kind, url, licence, licence_url, attribution, publisher, year, language, translator, retrieved_at, notes) VALUES (` +
      [q(s.id), q(s.title), q(JSON.stringify(s.authors ?? [])), q(s.kind), q(s.url), q(s.licence), q(s.licence_url), q(s.attribution), nz(s.publisher), s.year ? q(s.year) : "NULL", q(lang), nz(s.translator), q(s.retrieved_at), nz(s.notes)].join(", ") +
      `) ON CONFLICT (id) DO UPDATE SET title = excluded.title, authors = excluded.authors, kind = excluded.kind, url = excluded.url, licence = excluded.licence, licence_url = excluded.licence_url, attribution = excluded.attribution, publisher = excluded.publisher, year = excluded.year, language = excluded.language, translator = excluded.translator, retrieved_at = excluded.retrieved_at, notes = excluded.notes, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now');`,
  );
  emit(`DELETE FROM source_authors WHERE source_id = ${q(s.id)};`);
  (s.authors ?? []).forEach((a, i) => emit(`INSERT OR IGNORE INTO source_authors (source_id, name, position) VALUES (${q(s.id)}, ${q(a)}, ${i});`));

  for (const c of cards) {
    cardByID.set(c.id, c);
    sourceOfCard.set(c.id, s);
    cardCount++;
    const hash = createHash("sha256").update(JSON.stringify({ C: c, A: s.attribution })).digest("hex");
    const health = !!c.health || c.topic === "health";
    emit(
      `INSERT INTO cards (id, source_id, topic, tags, title, body, quote, apply_it, locator, health, language, quiz, content_hash, published_at) VALUES (` +
        [q(c.id), q(s.id), q(c.topic), q(JSON.stringify(c.tags ?? [])), q(c.title), q(c.body), nz(c.quote), q(c.apply_it ?? ""), nz(c.locator), q(health), q(c.language || lang), c.quiz ? q(JSON.stringify(c.quiz)) : "NULL", q(hash), q(runAt)].join(", ") +
        `) ON CONFLICT (id) DO UPDATE SET source_id = excluded.source_id, topic = excluded.topic, tags = excluded.tags, title = excluded.title, body = excluded.body, quote = excluded.quote, apply_it = excluded.apply_it, locator = excluded.locator, health = excluded.health, language = excluded.language, quiz = excluded.quiz, ` +
        `embedding_model = CASE WHEN cards.content_hash = excluded.content_hash THEN cards.embedding_model END, ` +
        `updated_at = CASE WHEN cards.content_hash = excluded.content_hash THEN cards.updated_at ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END, ` +
        `content_hash = excluded.content_hash;`,
    );
  }
  const ids = cards.map((c) => q(c.id)).join(", ");
  emit(
    `UPDATE cards SET status = CASE WHEN id IN (${ids || "''"}) THEN 'published' ELSE 'hidden' END WHERE source_id = ${q(s.id)} AND contributed_by IS NULL AND author_id IS NULL;`,
  );
}

// --- summaries: one per book with enough cards, plus the hand-picked topic guides ---
const mainTopic = (cards) => {
  const n = new Map();
  let best = "";
  for (const c of cards) {
    n.set(c.topic, (n.get(c.topic) ?? 0) + 1);
    if (!best || n.get(c.topic) > n.get(best)) best = c.topic;
  }
  return best;
};
const partWords = (c) => (c ? words(c.title) + words(c.body) + words(c.apply_it) : 0);
const summaries = [];
for (const { source: s, cards } of files) {
  if (cards.length < MIN_SUMMARY_PARTS) continue;
  summaries.push({
    id: s.id,
    kind: "book",
    title: s.title,
    description: fullLicences.has(s.licence)
      ? `Every idea from ${s.title}, in ${cards.length} one-minute parts.`
      : `The ${cards.length} key ideas from ${s.title}.`,
    topic: mainTopic(cards),
    source_id: s.id,
    source_ids: [s.id],
    authors: s.authors ?? [],
    card_ids: cards.map((c) => c.id),
    words: cards.reduce((a, c) => a + partWords(c), 0),
  });
}
for (const ts of jsonFiles(join(root, "content/summaries")).map(readJSON)) {
  const srcIDs = [];
  const authors = [];
  for (const id of ts.cards) {
    const s = sourceOfCard.get(id);
    if (!s) throw new Error(`summary ${ts.id}: card ${id} is not in the library`);
    if (!srcIDs.includes(s.id)) srcIDs.push(s.id);
    for (const a of s.authors ?? []) if (!authors.includes(a)) authors.push(a);
  }
  summaries.push({
    id: ts.id,
    kind: "topic",
    title: ts.title,
    description: ts.description,
    topic: ts.topic,
    source_id: null,
    source_ids: srcIDs,
    authors,
    card_ids: ts.cards,
    words: ts.cards.reduce((a, id) => a + partWords(cardByID.get(id)), 0),
  });
}
for (const r of summaries) {
  emit(
    `INSERT INTO summaries (id, kind, title, description, topic, source_id, source_ids, authors, card_ids, words, published_at) VALUES (` +
      [q(r.id), q(r.kind), q(r.title), q(r.description), q(r.topic), nz(r.source_id), q(JSON.stringify(r.source_ids)), q(JSON.stringify(r.authors)), q(JSON.stringify(r.card_ids)), r.words, q(runAt)].join(", ") +
      `) ON CONFLICT (id) DO UPDATE SET kind = excluded.kind, title = excluded.title, description = excluded.description, topic = excluded.topic, source_id = excluded.source_id, source_ids = excluded.source_ids, authors = excluded.authors, words = excluded.words, status = 'published', ` +
      `updated_at = CASE WHEN summaries.card_ids = excluded.card_ids AND summaries.title = excluded.title AND summaries.description = excluded.description THEN summaries.updated_at ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END, ` +
      `card_ids = excluded.card_ids;`,
  );
}
emit(`UPDATE summaries SET status = 'hidden' WHERE id NOT IN (${summaries.map((r) => q(r.id)).join(", ") || "''"});`);

// --- subjects ---
const subjects = jsonFiles(join(root, "content/subjects")).map(readJSON);
for (const sj of subjects) {
  emit(
    `INSERT INTO subjects (id, title, description, topics, summary_ids) VALUES (${q(sj.id)}, ${q(sj.title)}, ${q(sj.description)}, ${q(JSON.stringify(sj.topics))}, ${q(JSON.stringify(sj.guides))}) ` +
      `ON CONFLICT (id) DO UPDATE SET title = excluded.title, description = excluded.description, topics = excluded.topics, summary_ids = excluded.summary_ids, status = 'published', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now');`,
  );
}
emit(`UPDATE subjects SET status = 'hidden' WHERE id NOT IN (${subjects.map((s) => q(s.id)).join(", ") || "''"});`);

// --- which library cards have a video or a picture (for ?media= filters) ---
const media = readJSON(join(here, "src/generated/media.json"));
const flags = new Map();
for (const id of Object.keys(media.explainers)) flags.set(id, { v: 1, i: 0 });
for (const id of [...Object.keys(media.images), ...Object.keys(media.posts)]) flags.set(id, { v: flags.get(id)?.v ?? 0, i: 1 });
emit(`DELETE FROM card_media_flags;`);
const fl = [...flags.entries()];
for (let i = 0; i < fl.length; i += 200) {
  const vals = fl.slice(i, i + 200).map(([id, f]) => `(${q(id)}, ${f.v}, ${f.i})`);
  emit(`INSERT INTO card_media_flags (card_id, has_video, has_image) VALUES ${vals.join(", ")};`);
}

process.stdout.write(out.join("\n") + "\n");
console.error(
  `seed: ${topics.length} topics, ${files.length} sources, ${cardCount} cards, ${summaries.length} summaries, ${subjects.length} subjects, ${flags.size} media flags`,
);
