// Circles: small groups reading one book together.
import { Db, j, type Row } from "../db";
import { hiddenFor } from "../cards";
import { NotFound } from "../http";

export const MAX_CIRCLE_MEMBERS = 50;
export class Full extends Error {}
export class WrongBook extends Error {}

const CIRCLE_COLS = `ci.id, ci.name, ci.description, ci.created_at,
  s.id AS s_id, s.title AS s_title, s.authors AS s_authors, s.kind AS s_kind, s.url AS s_url, s.licence AS s_licence,
  s.licence_url AS s_licence_url, s.attribution AS s_attribution,
  o.id AS o_id, o.handle AS o_handle, o.display_name AS o_name,
  (SELECT count(*) FROM circle_members m WHERE m.circle_id = ci.id) AS members,
  (SELECT role FROM circle_members m WHERE m.circle_id = ci.id AND m.user_id = ?1) AS role`;

const CIRCLE_FROM = ` FROM circles ci JOIN sources s ON s.id = ci.source_id LEFT JOIN users o ON o.id = ci.owner_id `;

const scanCircle = (r: Row) => ({
  id: r.id,
  name: r.name,
  description: r.description,
  source: {
    id: r.s_id,
    title: r.s_title,
    authors: j<string[]>(r.s_authors, []),
    kind: r.s_kind,
    url: r.s_url,
    licence: r.s_licence,
    licence_url: r.s_licence_url,
    attribution: r.s_attribution,
  },
  owner: r.o_id ? { id: r.o_id, handle: r.o_handle, display_name: r.o_name } : null,
  members: r.members,
  is_member: r.role != null,
  role: r.role ?? null,
  created_at: r.created_at,
});

export async function circles(db: Db, viewerID: string, sourceID: string, mine: boolean, limit: number) {
  const rows = await db.all(
    `SELECT ${CIRCLE_COLS}${CIRCLE_FROM}
     WHERE (?2 = '' OR ci.source_id = ?2)
       AND (NOT ?3 OR EXISTS (SELECT 1 FROM circle_members m WHERE m.circle_id = ci.id AND m.user_id = ?1))
     ORDER BY members DESC, ci.created_at DESC LIMIT ?4`,
    viewerID || null,
    sourceID,
    mine,
    limit,
  );
  return rows.map(scanCircle);
}

export async function getCircle(db: Db, viewerID: string, id: string) {
  const r = await db.first(`SELECT ${CIRCLE_COLS}${CIRCLE_FROM}WHERE ci.id = ?2`, viewerID || null, id);
  if (!r) throw new NotFound();
  return scanCircle(r);
}

export async function createCircle(db: Db, userID: string, sourceID: string, name: string, desc: string) {
  if (!(await db.value(`SELECT 1 FROM sources WHERE id = ?1`, sourceID))) throw new NotFound();
  const id = crypto.randomUUID();
  await db.batch([
    db.prep(`INSERT INTO circles (id, name, description, source_id, owner_id) VALUES (?1, ?2, ?3, ?4, ?5)`, id, name, desc, sourceID, userID),
    db.prep(`INSERT INTO circle_members (circle_id, user_id, role) VALUES (?1, ?2, 'owner')`, id, userID),
  ]);
  return getCircle(db, userID, id);
}

export async function joinCircle(db: Db, userID: string, id: string) {
  const members = await db.value<number>(`SELECT (SELECT count(*) FROM circle_members WHERE circle_id = ci.id) FROM circles ci WHERE ci.id = ?1`, id);
  if (members === null) throw new NotFound();
  if (members >= MAX_CIRCLE_MEMBERS) throw new Full();
  await db.run(`INSERT INTO circle_members (circle_id, user_id) VALUES (?1, ?2) ON CONFLICT DO NOTHING`, id, userID);
}

/** Removes the user; the longest-standing member takes over from a leaving owner; an empty circle is deleted. */
export async function leaveCircle(db: Db, userID: string, id: string) {
  if ((await db.run(`DELETE FROM circle_members WHERE circle_id = ?1 AND user_id = ?2`, id, userID)) === 0) throw new NotFound();
  const next = await db.value<string>(`SELECT user_id FROM circle_members WHERE circle_id = ?1 ORDER BY joined_at LIMIT 1`, id);
  if (!next) {
    await db.run(`DELETE FROM circles WHERE id = ?1`, id);
    return;
  }
  await db.batch([
    db.prep(`UPDATE circles SET owner_id = ?2 WHERE id = ?1 AND (owner_id = ?3 OR owner_id IS NULL)`, id, next, userID),
    db.prep(
      `UPDATE circle_members SET role = 'owner' WHERE circle_id = ?1 AND user_id = (SELECT owner_id FROM circles WHERE id = ?1)`,
      id,
    ),
  ]);
}

const MSG_COLS = `cm.id, cm.circle_id, cm.body, cm.card_id, u.id AS u_id, u.handle AS u_handle, u.display_name AS u_name, cm.created_at`;

const scanMsg = (r: Row) => ({
  id: r.id,
  circle_id: r.circle_id,
  body: r.body,
  post_id: r.card_id ?? null,
  author: { id: r.u_id, handle: r.u_handle, display_name: r.u_name },
  created_at: r.created_at,
});

const isMember = async (db: Db, userID: string, id: string) =>
  !!(await db.value(`SELECT 1 FROM circle_members WHERE circle_id = ?1 AND user_id = ?2`, id, userID));

/** A circle's discussion for a member, newest last; before pages backwards. */
export async function circleMessages(db: Db, userID: string, id: string, before: string | null, limit: number) {
  if (!(await isMember(db, userID, id))) throw new NotFound();
  const rows = await db.all(
    `SELECT * FROM (SELECT ${MSG_COLS} FROM circle_messages cm JOIN users u ON u.id = cm.user_id
       WHERE cm.circle_id = ?1 AND (?2 IS NULL OR cm.created_at < ?2) AND NOT ${hiddenFor("cm.user_id", "?4")}
       ORDER BY cm.created_at DESC LIMIT ?3) ORDER BY created_at`,
    id,
    before,
    limit,
    userID,
  );
  return rows.map(scanMsg);
}

/** Posts to a circle; postID, when set, must be from the circle's book. Also returns the other members. */
export async function addCircleMessage(db: Db, userID: string, id: string, body: string, postID: string) {
  if (!(await isMember(db, userID, id))) throw new NotFound();
  if (postID) {
    const ok = await db.value(
      `SELECT 1 FROM cards c JOIN circles ci ON ci.source_id = c.source_id WHERE ci.id = ?1 AND c.id = ?2 AND c.status = 'published'`,
      id,
      postID,
    );
    if (!ok) throw new WrongBook();
  }
  const mid = crypto.randomUUID();
  await db.run(`INSERT INTO circle_messages (id, circle_id, user_id, body, card_id) VALUES (?1, ?2, ?3, ?4, ?5)`, mid, id, userID, body, postID || null);
  const m = scanMsg((await db.first(`SELECT ${MSG_COLS} FROM circle_messages cm JOIN users u ON u.id = cm.user_id WHERE cm.id = ?1`, mid))!);
  const others = await db.all<{ user_id: string }>(`SELECT user_id FROM circle_members WHERE circle_id = ?1 AND user_id <> ?2`, id, userID);
  return { message: m, others: others.map((o) => o.user_id) };
}

export async function deleteCircleMessage(db: Db, userID: string, circleID: string, msgID: string, moderator: boolean) {
  const n = await db.run(
    `DELETE FROM circle_messages WHERE id = ?2 AND circle_id = ?1
       AND (user_id = ?3 OR (SELECT owner_id FROM circles WHERE id = ?1) = ?3 OR ?4)`,
    circleID,
    msgID,
    userID,
    moderator ? 1 : 0,
  );
  if (n === 0) throw new NotFound();
}

export async function circleMembers(db: Db, viewerID: string, id: string) {
  await getCircle(db, viewerID, id);
  const rows = await db.all(
    `SELECT u.id, u.handle, u.display_name, m.role, m.joined_at FROM circle_members m JOIN users u ON u.id = m.user_id
     WHERE m.circle_id = ?1 AND NOT ${hiddenFor("m.user_id", "nullif(?2, '')")}
     ORDER BY m.role = 'owner' DESC, m.joined_at`,
    id,
    viewerID,
  );
  return rows;
}
