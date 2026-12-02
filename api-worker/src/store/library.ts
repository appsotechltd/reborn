// Library reads: cards, sources, topics, the feed, authors and the sitemap.
import { Db, j, list, seed, shuffleBy, type Row } from "../db";
import { CARD_COLS, CARD_FROM, EVERYONE_ONLY, scanCard, type Card } from "../cards";
import { TOPICS } from "../content";
import { videoCounts } from "../media";
import { NotFound } from "../http";

export async function getCard(db: Db, id: string): Promise<Card> {
  const r = await db.first(`SELECT ${CARD_COLS}${CARD_FROM}WHERE c.id = ?1 AND c.status = 'published' AND ${EVERYONE_ONLY}`, id);
  if (!r) throw new NotFound();
  return scanCard(r);
}

/** Published cards by id, in the order given. */
export async function getCards(db: Db, ids: string[]): Promise<Card[]> {
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM} JOIN json_each(?1) o ON o.value = c.id
     WHERE c.status = 'published' AND ${EVERYONE_ONLY} ORDER BY o.key`,
    list(ids),
  );
  return rows.map(scanCard);
}

export async function sourceCards(db: Db, id: string) {
  const s = await db.first(
    `SELECT id, title, authors, kind, url, licence, licence_url, attribution, publisher, year, language, translator,
       retrieved_at, notes FROM sources WHERE id = ?1`,
    id,
  );
  if (!s) throw new NotFound();
  const src: Row = {
    id: s.id,
    title: s.title,
    authors: j<string[]>(s.authors, []),
    kind: s.kind,
    url: s.url,
    licence: s.licence,
    licence_url: s.licence_url,
    attribution: s.attribution,
  };
  if (s.publisher) src.publisher = s.publisher;
  if (s.year != null) src.year = s.year;
  if (s.language) src.language = s.language;
  if (s.translator) src.translator = s.translator;
  src.retrieved_at = String(s.retrieved_at).slice(0, 10);
  if (s.notes) src.notes = s.notes;
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM}WHERE c.source_id = ?1 AND c.status = 'published' AND c.author_id IS NULL ORDER BY c.id`,
    id,
  );
  return { source: src, cards: rows.map(scanCard) };
}

export async function topics(db: Db) {
  const rows = await db.all(
    `SELECT t.slug, t.name, count(c.id) AS n FROM topics t
     LEFT JOIN cards c ON c.topic = t.slug AND c.status = 'published' AND c.author_id IS NULL
     GROUP BY t.slug, t.name, t.sort_order ORDER BY t.sort_order`,
  );
  return rows.map((r) => ({ slug: r.slug, name: r.name, card_count: r.n }));
}

export type FeedParams = { userID?: string; topics?: string[]; day: string; offset?: number; limit: number };

/** Published library cards in the topics (all when empty): unread first, then a shuffle that changes daily. */
export async function feed(db: Db, p: FeedParams): Promise<Card[]> {
  const ts = p.topics ?? [];
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM}
     LEFT JOIN card_views v ON v.card_id = c.id AND v.user_id = ?1
     WHERE c.status = 'published' AND c.author_id IS NULL
       AND (json_array_length(?2) = 0 OR c.topic IN (SELECT value FROM json_each(?2)))
     ORDER BY (v.card_id IS NOT NULL), ${shuffleBy("c.shuffle", "?3")}, c.id
     LIMIT ?5 OFFSET ?4`,
    p.userID || null,
    list(ts),
    seed(p.day + (p.userID ?? "")),
    p.offset ?? 0,
    p.limit,
  );
  return rows.map(scanCard);
}

/** One card for the day, preferring unread cards in the user's topics. */
export async function dailyCard(db: Db, userID: string, ts: string[], day: string): Promise<Card> {
  let cards = await feed(db, { userID, topics: ts, day: "daily-" + day, limit: 1 });
  if (cards.length === 0 && ts.length > 0) cards = await feed(db, { userID, day: "daily-" + day, limit: 1 });
  if (cards.length === 0) throw new NotFound();
  return cards[0];
}

/** Marks a card as read and reports whether it was new to the user. */
export async function recordView(db: Db, userID: string, cardID: string): Promise<boolean> {
  const prev = await db.first<{ read_at: string | null }>(`SELECT read_at FROM card_views WHERE user_id = ?1 AND card_id = ?2`, userID, cardID);
  const n = await db.run(
    `INSERT INTO card_views (user_id, card_id, read_at)
     SELECT ?1, id, strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM cards WHERE id = ?2 AND status = 'published'
     ON CONFLICT (user_id, card_id) DO UPDATE SET read_at = coalesce(card_views.read_at, excluded.read_at)`,
    userID,
    cardID,
  );
  if (n === 0) throw new NotFound();
  return !prev || prev.read_at == null;
}

const SOURCE_SUMMARY = `s.id, s.title, s.authors, s.kind, s.licence, s.attribution,
  (SELECT json_group_array(t) FROM (SELECT DISTINCT c2.topic AS t FROM cards c2 WHERE c2.source_id = s.id
     AND c2.status = 'published' AND c2.author_id IS NULL ORDER BY c2.topic)) AS topics,
  count(c.id) AS card_count, max(s.updated_at, max(c.updated_at)) AS updated_at`;

export function scanSourceSummary(r: Row) {
  return {
    id: r.id,
    title: r.title,
    authors: j<string[]>(r.authors, []),
    kind: r.kind,
    licence: r.licence,
    attribution: r.attribution,
    topics: j<string[]>(r.topics, []),
    card_count: r.card_count,
    video_count: videoCounts().get(r.id) ?? 0,
    updated_at: r.updated_at,
  };
}

/** Sources with published library cards, optionally in a topic or matching q. */
export async function sources(db: Db, topic: string, q: string, offset: number, limit: number) {
  const rows = await db.all(
    `SELECT ${SOURCE_SUMMARY}
     FROM sources s JOIN cards c ON c.source_id = s.id AND c.status = 'published' AND c.author_id IS NULL
     WHERE ?4 = '' OR instr(lower(s.title || ' ' || (SELECT group_concat(value, ' ') FROM json_each(s.authors))), lower(?4)) > 0
     GROUP BY s.id
     HAVING ?1 = '' OR max(c.topic = ?1)
     ORDER BY lower(s.title), s.id LIMIT ?3 OFFSET ?2`,
    topic,
    offset,
    limit,
    q,
  );
  return rows.map(scanSourceSummary);
}

export async function sitemap(db: Db) {
  const cards = await db.all(`SELECT id, updated_at FROM cards WHERE status = 'published' AND author_id IS NULL ORDER BY id`);
  const srcs = await db.all(
    `SELECT s.id, max(s.updated_at, max(c.updated_at)) AS updated_at FROM sources s
     JOIN cards c ON c.source_id = s.id AND c.status = 'published' AND c.author_id IS NULL GROUP BY s.id ORDER BY s.id`,
  );
  return { cards, sources: srcs };
}

export const topicSlugs = () => TOPICS.map((t) => t.slug);

/** Authors with published cards, optionally in a topic or whose name contains q. */
export async function authors(db: Db, topic: string, q: string, offset: number, limit: number) {
  const rows = await db.all(
    `SELECT a.value AS name, count(DISTINCT s.id) AS sources, count(c.id) AS card_count,
       (SELECT json_group_array(t) FROM (SELECT DISTINCT c2.topic AS t FROM cards c2 JOIN sources s2 ON s2.id = c2.source_id
          JOIN json_each(s2.authors) a2 ON a2.value = a.value WHERE c2.status = 'published' ORDER BY c2.topic)) AS topics,
       (SELECT count(*) FROM follows f WHERE f.kind = 'author' AND f.target = a.value) AS followers,
       json_group_array(DISTINCT s.id) AS source_ids
     FROM sources s JOIN json_each(s.authors) a
     JOIN cards c ON c.source_id = s.id AND c.status = 'published'
     WHERE ?4 = '' OR instr(lower(a.value), lower(?4)) > 0
     GROUP BY a.value
     HAVING ?1 = '' OR max(c.topic = ?1)
     ORDER BY lower(a.value) LIMIT ?3 OFFSET ?2`,
    topic,
    offset,
    limit,
    q,
  );
  const vc = videoCounts();
  return rows.map((r) => ({
    name: r.name,
    sources: r.sources,
    card_count: r.card_count,
    video_count: j<string[]>(r.source_ids, []).reduce((n, id) => n + (vc.get(id) ?? 0), 0),
    topics: j<string[]>(r.topics, []),
    followers: r.followers,
  }));
}

export async function followStateOf(db: Db, kind: string, target: string, viewerID: string) {
  const r = await db.first(
    `SELECT count(*) AS n, coalesce(max(follower_id = ?3), 0) AS me FROM follows WHERE kind = ?1 AND target = ?2`,
    kind,
    target,
    viewerID || null,
  );
  return { followers: r?.n ?? 0, is_following: !!r?.me };
}

/** An author's sources and cards, with follow state. */
export async function author(db: Db, name: string, viewerID: string) {
  const rows = await db.all(
    `SELECT ${SOURCE_SUMMARY}
     FROM sources s JOIN cards c ON c.source_id = s.id AND c.status = 'published' AND c.author_id IS NULL
     WHERE EXISTS (SELECT 1 FROM json_each(s.authors) WHERE value = ?1) GROUP BY s.id ORDER BY lower(s.title)`,
    name,
  );
  if (rows.length === 0) throw new NotFound();
  const srcs = rows.map(scanSourceSummary);
  const cardRows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM}WHERE EXISTS (SELECT 1 FROM json_each(s.authors) WHERE value = ?1) AND c.status = 'published'
     ORDER BY lower(s.title), c.id`,
    name,
  );
  const fs = await followStateOf(db, "author", name, viewerID);
  return {
    name,
    sources: srcs,
    cards: cardRows.map(scanCard),
    card_count: srcs.reduce((n, s) => n + s.card_count, 0),
    video_count: srcs.reduce((n, s) => n + s.video_count, 0),
    ...fs,
  };
}
