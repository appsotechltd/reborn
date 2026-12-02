// Posts: cards with their social context (timeline, favourites, reactions, shares, discover).
import { Db, list, seed, shuffleBy, type Row } from "../db";
import { CARD_COLS, CARD_FROM, EVERYONE_ONLY, hiddenFor, scanCard, visibleTo, type Card } from "../cards";
import { NotFound } from "../http";
import { scanSourceSummary } from "./library";

export const REACTIONS = ["like", "love", "insightful", "inspiring", "helpful"];
export const isReaction = (k: string) => REACTIONS.includes(k);

export type Post = {
  id: string;
  published_at: string;
  card: Card;
  stats: { reactions: Record<string, number>; comments: number; favorites: number; shares: number; gifts: number };
  viewer?: { reaction: string | null; favorited: boolean; seen: boolean };
  reason?: { kind: string; label: string };
};

export function scanPost(r: Row): Post {
  const card = scanCard(r);
  return { id: card.id, published_at: r.c_published_at, card, stats: { reactions: {}, comments: 0, favorites: 0, shares: 0, gifts: 0 } };
}

export type TimelineParams = {
  userID: string;
  topics: string[];
  day: string;
  snapshot: string; // ISO time: views after it don't reorder the pages being scrolled
  offset: number;
  limit: number;
  media: "" | "video" | "image";
};

/**
 * Posts from the user's topics, followed books, authors and writers, and posts
 * people they follow favourited: unseen first, newest first. Without topics or
 * follows it covers everything.
 */
export async function timeline(db: Db, p: TimelineParams): Promise<Post[]> {
  const uid = p.userID || null;
  const rows = await db.all(
    `WITH f AS (SELECT kind, target FROM follows WHERE follower_id = ?1),
     unfiltered AS (SELECT json_array_length(?2) = 0 AND NOT EXISTS (SELECT 1 FROM f) AS yes)
     SELECT * FROM (
       SELECT ${CARD_COLS}, c.shuffle AS c_shuffle,
         (v.viewed_at IS NOT NULL AND v.viewed_at < ?4) AS seen,
         CASE
           WHEN c.author_id IN (SELECT target FROM f WHERE kind = 'user') THEN 'writer'
           WHEN c.source_id IN (SELECT target FROM f WHERE kind = 'source') THEN 'source'
           WHEN EXISTS (SELECT 1 FROM json_each(s.authors) a WHERE a.value IN (SELECT target FROM f WHERE kind = 'author')) THEN 'author'
           WHEN fav.name IS NOT NULL THEN 'favorite'
           WHEN c.topic IN (SELECT value FROM json_each(?2)) THEN 'topic'
           WHEN (SELECT yes FROM unfiltered) THEN 'new'
         END AS r_kind,
         CASE
           WHEN c.author_id IN (SELECT target FROM f WHERE kind = 'user') THEN (SELECT display_name FROM users WHERE id = c.author_id)
           WHEN c.source_id IN (SELECT target FROM f WHERE kind = 'source') THEN s.title
           WHEN EXISTS (SELECT 1 FROM json_each(s.authors) a WHERE a.value IN (SELECT target FROM f WHERE kind = 'author'))
             THEN (SELECT a.value FROM json_each(s.authors) a WHERE a.value IN (SELECT target FROM f WHERE kind = 'author') LIMIT 1)
           WHEN fav.name IS NOT NULL THEN fav.name
           WHEN c.topic IN (SELECT value FROM json_each(?2)) THEN t.name
           ELSE ''
         END AS r_label
       ${CARD_FROM}
       JOIN topics t ON t.slug = c.topic
       LEFT JOIN card_views v ON v.card_id = c.id AND v.user_id = ?1
       LEFT JOIN (
         SELECT fv.card_id, u.display_name AS name, max(fv.created_at) FROM favorites fv JOIN users u ON u.id = fv.user_id
         WHERE fv.user_id IN (SELECT target FROM f WHERE kind = 'user')
           AND NOT EXISTS (SELECT 1 FROM blocks WHERE user_id = ?1 AND blocked_id = fv.user_id)
         GROUP BY fv.card_id
       ) fav ON fav.card_id = c.id
       WHERE c.status = 'published'
         AND (c.author_id IS NULL OR (NOT ${hiddenFor("c.author_id", "?1")} AND ${visibleTo("?1")}))
         AND (?7 = ''
           OR (c.author_id IS NULL AND EXISTS (SELECT 1 FROM card_media_flags m WHERE m.card_id = c.id
                 AND ((?7 = 'video' AND m.has_video = 1) OR (?7 = 'image' AND m.has_image = 1))))
           OR (c.author_id IS NOT NULL AND json_type(c.media, '$.' || coalesce(nullif(?7, ''), 'none')) = 'object'))
     ) WHERE r_kind IS NOT NULL
     ORDER BY seen, r_kind <> 'writer', c_published_at DESC, ${shuffleBy("c_shuffle", "?3")}, c_id
     LIMIT ?6 OFFSET ?5`,
    uid,
    list(p.topics),
    seed(p.day + (p.userID ?? "")),
    p.snapshot,
    p.offset,
    p.limit,
    p.media,
  );
  const out = rows.map((r) => {
    const post = scanPost(r);
    post.reason = { kind: r.r_kind, label: r.r_label ?? "" };
    if (p.userID) post.viewer = { reaction: null, favorited: false, seen: !!r.seen };
    return post;
  });
  await fillPosts(db, out, p.userID);
  return out;
}

/** Runs a posts query (selecting CARD_COLS) and fills in seen, stats and the viewer's state. */
export async function queryPosts(db: Db, viewerID: string, sql: string, ...ps: any[]): Promise<Post[]> {
  const rows = await db.all(sql, ...ps);
  const out = rows.map(scanPost);
  if (viewerID && out.length) {
    const seen = await db.all<{ card_id: string }>(
      `SELECT card_id FROM card_views WHERE user_id = ?1 AND card_id IN (SELECT value FROM json_each(?2))`,
      viewerID,
      list(out.map((p) => p.id)),
    );
    const set = new Set(seen.map((s) => s.card_id));
    for (const p of out) p.viewer = { reaction: null, favorited: false, seen: set.has(p.id) };
  }
  await fillPosts(db, out, viewerID);
  return out;
}

/** Loads counts and the viewer's reaction and favourite for a page of posts. */
export async function fillPosts(db: Db, posts: Post[], viewerID: string) {
  if (posts.length === 0) return;
  const idx = new Map(posts.map((p, i) => [p.id, i]));
  const ids = list(posts.map((p) => p.id));
  const [reactions, counts, mine] = await Promise.all([
    db.all(`SELECT card_id, kind, count(*) AS n FROM reactions WHERE card_id IN (SELECT value FROM json_each(?1)) GROUP BY card_id, kind`, ids),
    db.all(
      `SELECT x.value AS pid,
         (SELECT count(*) FROM comments WHERE card_id = x.value AND status = 'visible') AS comments,
         (SELECT count(*) FROM favorites WHERE card_id = x.value) AS favorites,
         (SELECT count(*) FROM shares WHERE card_id = x.value) AS shares,
         (SELECT count(*) FROM gifts WHERE card_id = x.value AND status = 'paid') AS gifts
       FROM json_each(?1) x`,
      ids,
    ),
    viewerID
      ? db.all(
          `SELECT x.value AS pid, r.kind, fv.user_id IS NOT NULL AS fav FROM json_each(?2) x
           LEFT JOIN reactions r ON r.card_id = x.value AND r.user_id = ?1
           LEFT JOIN favorites fv ON fv.card_id = x.value AND fv.user_id = ?1`,
          viewerID,
          ids,
        )
      : Promise.resolve([] as Row[]),
  ]);
  for (const r of reactions) posts[idx.get(r.card_id)!].stats.reactions[r.kind] = r.n;
  for (const r of counts) {
    const p = posts[idx.get(r.pid)!];
    p.stats.comments = r.comments;
    p.stats.favorites = r.favorites;
    p.stats.shares = r.shares;
    p.stats.gifts = r.gifts;
  }
  for (const r of mine) {
    const p = posts[idx.get(r.pid)!];
    p.viewer ??= { reaction: null, favorited: false, seen: false };
    p.viewer.reaction = r.kind ?? null;
    p.viewer.favorited = !!r.fav;
  }
}

export async function getPost(db: Db, id: string, viewerID: string): Promise<Post> {
  const posts = await queryPosts(
    db,
    viewerID,
    `SELECT ${CARD_COLS}${CARD_FROM}WHERE c.id = ?1 AND c.status = 'published' AND ${visibleTo("?2")}`,
    id,
    viewerID || null,
  );
  if (!posts.length) throw new NotFound();
  return posts[0];
}

/** The posts a user favourited, newest first. */
export function favorites(db: Db, ownerID: string, viewerID: string, offset: number, limit: number) {
  return queryPosts(
    db,
    viewerID,
    `SELECT ${CARD_COLS}${CARD_FROM} JOIN favorites fv ON fv.card_id = c.id AND fv.user_id = ?1
     WHERE c.status = 'published' AND ${visibleTo("?4")} ORDER BY fv.created_at DESC, c.id LIMIT ?3 OFFSET ?2`,
    ownerID,
    offset,
    limit,
    viewerID || null,
  );
}

/** Records that the user saw these posts; returns how many were new. */
export async function markSeen(db: Db, userID: string, ids: string[], now: string): Promise<number> {
  return db.run(
    `INSERT INTO card_views (user_id, card_id, viewed_at)
     SELECT ?1, id, ?3 FROM cards WHERE id IN (SELECT value FROM json_each(?2)) AND status = 'published'
     ON CONFLICT (user_id, card_id) DO NOTHING`,
    userID,
    list(ids),
    now,
  );
}

export async function postExists(db: Db, id: string) {
  const ok = await db.value(`SELECT 1 FROM cards WHERE id = ?1 AND status = 'published'`, id);
  if (!ok) throw new NotFound();
}

export async function setFavorite(db: Db, userID: string, cardID: string, on: boolean) {
  await postExists(db, cardID);
  if (on) await db.run(`INSERT INTO favorites (user_id, card_id) VALUES (?1, ?2) ON CONFLICT DO NOTHING`, userID, cardID);
  else await db.run(`DELETE FROM favorites WHERE user_id = ?1 AND card_id = ?2`, userID, cardID);
}

export async function setReaction(db: Db, userID: string, cardID: string, kind: string) {
  await postExists(db, cardID);
  if (kind) {
    await db.run(
      `INSERT INTO reactions (user_id, card_id, kind) VALUES (?1, ?2, ?3)
       ON CONFLICT (user_id, card_id) DO UPDATE SET kind = excluded.kind, created_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
      userID,
      cardID,
      kind,
    );
  } else {
    await db.run(`DELETE FROM reactions WHERE user_id = ?1 AND card_id = ?2`, userID, cardID);
  }
}

export async function recordShare(db: Db, userID: string, cardID: string, channel: string) {
  const n = await db.run(
    `INSERT INTO shares (card_id, user_id, channel) SELECT id, ?2, ?3 FROM cards WHERE id = ?1 AND status = 'published'`,
    cardID,
    userID || null,
    channel,
  );
  if (n === 0) throw new NotFound();
}

const trendScore = `(
  (SELECT count(*) FROM reactions x WHERE x.card_id = c.id AND x.created_at >= ?1) +
  2 * (SELECT count(*) FROM comments x WHERE x.card_id = c.id AND x.created_at >= ?1 AND x.status = 'visible') +
  2 * (SELECT count(*) FROM favorites x WHERE x.card_id = c.id AND x.created_at >= ?1) +
  3 * (SELECT count(*) FROM shares x WHERE x.card_id = c.id AND x.created_at >= ?1) +
  5 * (SELECT count(*) FROM gifts x WHERE x.card_id = c.id AND x.paid_at >= ?1 AND x.status = 'paid'))`;

/** Posts with the most activity since `since`, optionally in one topic. */
export function trending(db: Db, viewerID: string, topic: string, since: string, limit: number) {
  return queryPosts(
    db,
    viewerID,
    `SELECT ${CARD_COLS}, ${trendScore} AS score${CARD_FROM}
     WHERE c.status = 'published' AND ${EVERYONE_ONLY} AND (?2 = '' OR c.topic = ?2) AND score > 0
     ORDER BY score DESC, c.published_at DESC, c.id LIMIT ?3`,
    since,
    topic,
    limit,
  );
}

/** The most recently published posts. */
export function newPosts(db: Db, viewerID: string, day: string, limit: number) {
  return queryPosts(
    db,
    viewerID,
    `SELECT ${CARD_COLS}${CARD_FROM} WHERE c.status = 'published' AND ${EVERYONE_ONLY}
     ORDER BY c.published_at DESC, ${shuffleBy("c.shuffle", "?2")} LIMIT ?1`,
    limit,
    seed(day),
  );
}

export async function popularSources(db: Db, limit: number) {
  const rows = await db.all(
    `SELECT s.id, s.title, s.authors, s.kind, s.licence, s.attribution,
       (SELECT json_group_array(t) FROM (SELECT DISTINCT c2.topic AS t FROM cards c2 WHERE c2.source_id = s.id
          AND c2.status = 'published' AND c2.author_id IS NULL ORDER BY c2.topic)) AS topics,
       count(DISTINCT c.id) AS card_count, max(s.updated_at, max(c.updated_at)) AS updated_at,
       (SELECT count(*) FROM follows f WHERE f.kind = 'source' AND f.target = s.id) AS followers
     FROM sources s JOIN cards c ON c.source_id = s.id AND c.status = 'published' AND c.author_id IS NULL
     GROUP BY s.id ORDER BY followers DESC, count(DISTINCT c.id) DESC, lower(s.title) LIMIT ?1`,
    limit,
  );
  return rows.map((r) => ({ ...scanSourceSummary(r), followers: r.followers }));
}

export async function popularAuthors(db: Db, limit: number) {
  return db.all(
    `SELECT a.value AS name, (SELECT count(*) FROM follows f WHERE f.kind = 'author' AND f.target = a.value) AS followers,
       count(DISTINCT s.id) AS sources
     FROM sources s JOIN json_each(s.authors) a
     WHERE EXISTS (SELECT 1 FROM cards c WHERE c.source_id = s.id AND c.status = 'published')
     GROUP BY a.value ORDER BY followers DESC, count(DISTINCT s.id) DESC, a.value LIMIT ?1`,
    limit,
  );
}

