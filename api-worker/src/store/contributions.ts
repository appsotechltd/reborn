// Ideas members submit for the library, and their moderation.
import { Db, j, type Row } from "../db";
import { Conflict, NotFound } from "../http";
import { sha256Hex } from "../auth";

const COLS = `id, status, source, topic, title, body, apply_it, tags, quiz, moderator_note, card_id, created_at, user_id`;

export function scanContribution(r: Row) {
  return {
    id: r.id,
    status: r.status,
    source: j(r.source, {}),
    topic: r.topic,
    title: r.title,
    body: r.body,
    apply_it: r.apply_it,
    tags: j<string[]>(r.tags, []),
    quiz: r.quiz ? j(r.quiz, null) : null,
    moderator_note: r.moderator_note ?? null,
    card_id: r.card_id ?? null,
    created_at: r.created_at,
  };
}

export type ContributionIn = {
  source: { title: string; authors: string[]; url: string; kind: string };
  topic: string;
  title: string;
  body: string;
  apply_it: string;
  tags?: string[];
  quiz?: unknown;
};

export async function createContribution(db: Db, userID: string, c: ContributionIn) {
  const id = crypto.randomUUID();
  await db.run(
    `INSERT INTO contributions (id, user_id, source, topic, title, body, apply_it, tags, quiz) VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9)`,
    id,
    userID,
    JSON.stringify({ title: c.source.title, authors: c.source.authors ?? [], url: c.source.url, kind: c.source.kind }),
    c.topic,
    c.title,
    c.body,
    c.apply_it,
    JSON.stringify(c.tags ?? []),
    c.quiz ? JSON.stringify(c.quiz) : null,
  );
  return scanContribution((await db.first(`SELECT ${COLS} FROM contributions WHERE id = ?1`, id))!);
}

export async function myContributions(db: Db, userID: string) {
  return (await db.all(`SELECT ${COLS} FROM contributions WHERE user_id = ?1 ORDER BY created_at DESC`, userID)).map(scanContribution);
}

export async function pendingContributions(db: Db) {
  return (await db.all(`SELECT ${COLS} FROM contributions WHERE status = 'pending' ORDER BY created_at`)).map(scanContribution);
}

export function slugify(s: string, max: number): string {
  let slug = s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (slug.length > max) slug = slug.slice(0, max).replace(/^-+|-+$/g, "");
  return slug || "source";
}

/** A stable source id from the contributed URL, so contributions from one source share a page. */
export async function contributionSourceID(src: { title: string; url: string }) {
  return slugify(src.title, 60) + "-" + (await sha256Hex(src.url.trim().toLowerCase())).slice(0, 8);
}

/** Fingerprints a card's content so re-seeding can tell what changed (same as scripts/seed-sql.mjs). */
export async function hashCard(card: Record<string, unknown>, attribution: string) {
  return sha256Hex(JSON.stringify({ C: card, A: attribution }));
}

/** Publishes a pending contribution as a card from an "original-summary" source naming the contributor's source. */
export async function approveContribution(db: Db, id: string, moderatorID: string, note: string, now: Date) {
  const r = await db.first(`SELECT ${COLS} FROM contributions WHERE id = ?1`, id);
  if (!r) throw new NotFound();
  if (r.status !== "pending") throw new Conflict();
  const c = scanContribution(r);
  const s = c.source as { title: string; authors: string[]; url: string; kind: string };
  const srcID = await contributionSourceID(s);
  const attribution = `${(s.authors ?? []).join(", ")}, ${s.title} (community summary)`;
  await db.run(
    `INSERT INTO sources (id, title, authors, kind, url, licence, licence_url, attribution, retrieved_at)
     VALUES (?1, ?2, ?3, ?4, ?5, 'original-summary', ?5, ?6, ?7) ON CONFLICT (id) DO NOTHING`,
    srcID,
    s.title,
    JSON.stringify(s.authors ?? []),
    s.kind,
    s.url,
    attribution,
    now.toISOString().slice(0, 10),
  );
  const srcAttribution = (await db.value<string>(`SELECT attribution FROM sources WHERE id = ?1`, srcID)) ?? attribution;
  const n = (await db.value<number>(`SELECT count(*) FROM cards WHERE source_id = ?1`, srcID)) ?? 0;
  const cardID = `${srcID}--${String(n + 1).padStart(2, "0")}`;
  const card = { id: cardID, topic: c.topic, tags: c.tags, title: c.title, body: c.body, apply_it: c.apply_it, quiz: c.quiz, health: c.topic === "health" };
  const changed = await db.run(
    `UPDATE contributions SET status = 'approved', moderator_id = ?2, moderator_note = nullif(?3, ''), card_id = ?4, decided_at = ?5
     WHERE id = ?1 AND status = 'pending'`,
    id,
    moderatorID,
    note,
    cardID,
    now.toISOString(),
  );
  if (changed === 0) throw new Conflict();
  await db.run(
    `INSERT INTO cards (id, source_id, topic, tags, title, body, apply_it, health, quiz, content_hash, contributed_by)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)`,
    cardID,
    srcID,
    c.topic,
    JSON.stringify(c.tags),
    c.title,
    c.body,
    c.apply_it,
    c.topic === "health",
    c.quiz ? JSON.stringify(c.quiz) : null,
    await hashCard(card, srcAttribution),
    r.user_id,
  );
  return scanContribution((await db.first(`SELECT ${COLS} FROM contributions WHERE id = ?1`, id))!);
}

export async function rejectContribution(db: Db, id: string, moderatorID: string, note: string, now: Date) {
  const n = await db.run(
    `UPDATE contributions SET status = 'rejected', moderator_id = ?2, moderator_note = ?3, decided_at = ?4 WHERE id = ?1 AND status = 'pending'`,
    id,
    moderatorID,
    note,
    now.toISOString(),
  );
  if (n === 0) {
    if (await db.value(`SELECT 1 FROM contributions WHERE id = ?1`, id)) throw new Conflict();
    throw new NotFound();
  }
  return scanContribution((await db.first(`SELECT ${COLS} FROM contributions WHERE id = ?1`, id))!);
}
