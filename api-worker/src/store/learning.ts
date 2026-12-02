// Stashes (Collections), spaced review and quizzes.
import { Db, isUnique, type Row } from "../db";
import { CARD_COLS, CARD_FROM, EVERYONE_ONLY, scanCard, visibleTo } from "../cards";
import { Conflict, NotFound } from "../http";

const STASH_SELECT = `SELECT s.id, s.name, s.description, (SELECT count(*) FROM stash_cards sc WHERE sc.stash_id = s.id) AS card_count,
  s.is_public, s.created_at FROM stashes s `;

const scanStash = (r: Row) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  card_count: r.card_count,
  is_public: !!r.is_public,
  created_at: r.created_at,
});

export async function stashes(db: Db, userID: string) {
  return (await db.all(STASH_SELECT + `WHERE s.user_id = ?1 ORDER BY s.created_at DESC`, userID)).map(scanStash);
}

export async function getStash(db: Db, userID: string, id: string) {
  const r = await db.first(STASH_SELECT + `WHERE s.id = ?1 AND s.user_id = ?2`, id, userID);
  if (!r) throw new NotFound();
  return scanStash(r);
}

export async function createStash(db: Db, userID: string, name: string, desc: string, isPublic = false) {
  const id = crypto.randomUUID();
  try {
    await db.run(`INSERT INTO stashes (id, user_id, name, description, is_public) VALUES (?1, ?2, ?3, ?4, ?5)`, id, userID, name, desc, isPublic);
  } catch (e) {
    if (isUnique(e)) throw new Conflict();
    throw e;
  }
  return getStash(db, userID, id);
}

export async function updateStash(db: Db, userID: string, id: string, name?: string, desc?: string, isPublic?: boolean) {
  let n: number;
  try {
    n = await db.run(
      `UPDATE stashes SET name = coalesce(?3, name), description = coalesce(?4, description), is_public = coalesce(?5, is_public)
       WHERE id = ?1 AND user_id = ?2`,
      id,
      userID,
      name ?? null,
      desc ?? null,
      isPublic === undefined ? null : isPublic,
    );
  } catch (e) {
    if (isUnique(e)) throw new Conflict();
    throw e;
  }
  if (n === 0) throw new NotFound();
  return getStash(db, userID, id);
}

export async function deleteStash(db: Db, userID: string, id: string) {
  if ((await db.run(`DELETE FROM stashes WHERE id = ?1 AND user_id = ?2`, id, userID)) === 0) throw new NotFound();
}

export async function stashCards(db: Db, userID: string, id: string) {
  await getStash(db, userID, id);
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM} JOIN stash_cards sc ON sc.card_id = c.id
     WHERE sc.stash_id = ?1 AND ((c.status = 'published' AND ${visibleTo("?2")}) OR (c.author_id = ?2 AND c.status <> 'deleted'))
     ORDER BY sc.added_at DESC`,
    id,
    userID,
  );
  return rows.map(scanCard);
}

/** Puts a card in a stash and enrols it in review. */
export async function addToStash(db: Db, userID: string, stashID: string, cardID: string, now: Date) {
  const ok = await db.value(
    `SELECT EXISTS (SELECT 1 FROM stashes WHERE id = ?1 AND user_id = ?2)
       AND EXISTS (SELECT 1 FROM cards WHERE id = ?3 AND (status = 'published' OR (author_id = ?2 AND status <> 'deleted')))`,
    stashID,
    userID,
    cardID,
  );
  if (!ok) throw new NotFound();
  const st = srsNew(now);
  await db.batch([
    db.prep(`INSERT INTO stash_cards (stash_id, card_id) VALUES (?1, ?2) ON CONFLICT DO NOTHING`, stashID, cardID),
    db.prep(
      `INSERT INTO reviews (user_id, card_id, ease, due_at) VALUES (?1, ?2, ?3, ?4) ON CONFLICT (user_id, card_id) DO NOTHING`,
      userID,
      cardID,
      st.ease,
      st.due_at,
    ),
  ]);
}

export async function removeFromStash(db: Db, userID: string, stashID: string, cardID: string) {
  const n = await db.run(
    `DELETE FROM stash_cards WHERE stash_id = ?1 AND card_id = ?3 AND stash_id IN (SELECT id FROM stashes WHERE user_id = ?2)`,
    stashID,
    userID,
    cardID,
  );
  if (n === 0) throw new NotFound();
}

export async function getPublicStash(db: Db, id: string) {
  const r = await db.first(
    STASH_SELECT.replace(" FROM stashes s ", ", u.id AS o_id, u.handle AS o_handle, u.display_name AS o_name FROM stashes s JOIN users u ON u.id = s.user_id ") +
      `WHERE s.id = ?1 AND s.is_public = 1`,
    id,
  );
  if (!r) throw new NotFound();
  const stash = { ...scanStash(r), owner: { id: r.o_id, handle: r.o_handle, display_name: r.o_name } };
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM} JOIN stash_cards sc ON sc.card_id = c.id
     WHERE sc.stash_id = ?1 AND c.status = 'published' AND ${EVERYONE_ONLY} ORDER BY sc.added_at DESC`,
    id,
  );
  return { stash, cards: rows.map(scanCard) };
}

export async function publicStashes(db: Db, ownerID: string) {
  return (await db.all(STASH_SELECT + `WHERE s.user_id = ?1 AND s.is_public = 1 ORDER BY s.created_at DESC`, ownerID)).map(scanStash);
}

// --- spaced review (simplified SM-2, as backend/internal/srs) ---

export type SrsState = { ease: number; interval_days: number; reps: number; lapses: number; due_at: string };
export const GRADES = ["again", "hard", "good", "easy"];

const plus = (now: Date, ms: number) => new Date(now.getTime() + ms).toISOString();
export const srsNew = (now: Date): SrsState => ({ ease: 2.5, interval_days: 0, reps: 0, lapses: 0, due_at: plus(now, 86400_000) });

export function srsNext(s: SrsState, g: string, now: Date): SrsState {
  s = { ...s };
  if (!s.ease) s.ease = 2.5;
  switch (g) {
    case "again":
      s.lapses++;
      s.reps = 0;
      s.interval_days = 0;
      s.ease = Math.max(1.3, s.ease - 0.2);
      s.due_at = plus(now, 10 * 60_000);
      return s;
    case "hard":
      s.ease = Math.max(1.3, s.ease - 0.15);
      s.interval_days = Math.max(1, Math.round(s.interval_days * 1.2));
      break;
    case "good":
      if (s.reps === 0) s.interval_days = 1;
      else if (s.reps === 1) s.interval_days = 3;
      else s.interval_days = Math.max(s.interval_days + 1, Math.round(s.interval_days * s.ease));
      break;
    case "easy":
      s.ease += 0.15;
      if (s.reps === 0) s.interval_days = 3;
      else s.interval_days = Math.max(s.interval_days + 2, Math.round(Math.max(s.interval_days, 1) * s.ease * 1.3));
      break;
  }
  s.interval_days = Math.min(s.interval_days, 365);
  s.reps++;
  s.due_at = plus(now, s.interval_days * 86400_000);
  return s;
}

export async function dueReviews(db: Db, userID: string, now: string, limit: number) {
  const total =
    (await db.value<number>(
      `SELECT count(*) FROM reviews r JOIN cards c ON c.id = r.card_id WHERE r.user_id = ?1 AND r.due_at <= ?2 AND c.status = 'published'`,
      userID,
      now,
    )) ?? 0;
  const rows = await db.all(
    `SELECT ${CARD_COLS}, r.due_at AS r_due, r.reps AS r_reps, r.interval_days AS r_iv${CARD_FROM}
     JOIN reviews r ON r.card_id = c.id
     WHERE r.user_id = ?1 AND r.due_at <= ?2 AND c.status = 'published' ORDER BY r.due_at, c.id LIMIT ?3`,
    userID,
    now,
    limit,
  );
  return { items: rows.map((r) => ({ card: scanCard(r), due_at: r.r_due, reps: r.r_reps, interval_days: r.r_iv })), total };
}

export async function grade(db: Db, userID: string, cardID: string, g: string, now: Date): Promise<SrsState> {
  if (!(await db.value(`SELECT 1 FROM cards WHERE id = ?1 AND status = 'published'`, cardID))) throw new NotFound();
  const cur =
    (await db.first<SrsState>(`SELECT ease, interval_days, reps, lapses, due_at FROM reviews WHERE user_id = ?1 AND card_id = ?2`, userID, cardID)) ??
    srsNew(now);
  const next = srsNext(cur, g, now);
  await db.run(
    `INSERT INTO reviews (user_id, card_id, ease, interval_days, reps, lapses, due_at, last_reviewed_at) VALUES (?1,?2,?3,?4,?5,?6,?7,?8)
     ON CONFLICT (user_id, card_id) DO UPDATE SET ease=excluded.ease, interval_days=excluded.interval_days, reps=excluded.reps,
       lapses=excluded.lapses, due_at=excluded.due_at, last_reviewed_at=excluded.last_reviewed_at`,
    userID,
    cardID,
    next.ease,
    next.interval_days,
    next.reps,
    next.lapses,
    next.due_at,
    now.toISOString(),
  );
  return next;
}

/** Cards with a quiz, preferring ones the user reviews, then anything in the topic. */
export async function quizCards(db: Db, userID: string, topic: string, limit: number) {
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM}
     WHERE c.status = 'published' AND c.quiz IS NOT NULL AND (?2 = '' OR c.topic = ?2)
     ORDER BY EXISTS (SELECT 1 FROM reviews r WHERE r.user_id = ?1 AND r.card_id = c.id) DESC, random() LIMIT ?3`,
    userID,
    topic,
    limit,
  );
  return rows.map(scanCard);
}
