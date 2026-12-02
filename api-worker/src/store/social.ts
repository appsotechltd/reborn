// Follows, profiles, blocks, comments, notifications and devices.
import { Db, list, type Row } from "../db";
import { Blocked, Conflict, NotFound } from "../http";
import { hiddenFor, visibleTo } from "../cards";
import { postExists } from "./posts";

// --- blocks ---

export async function isBlockedBy(db: Db, ownerID: string, otherID: string): Promise<boolean> {
  return !!(await db.value(`SELECT 1 FROM blocks WHERE user_id = ?1 AND blocked_id = ?2 AND kind = 'block'`, ownerID, otherID));
}

/** Blocks or mutes another user, or clears it when kind is "". Blocking also removes follows both ways. */
export async function setBlock(db: Db, userID: string, otherID: string, kind: string) {
  if (userID === otherID) throw new Conflict();
  if (!kind) {
    await db.run(`DELETE FROM blocks WHERE user_id = ?1 AND blocked_id = ?2`, userID, otherID);
    return;
  }
  const n = await db.run(
    `INSERT INTO blocks (user_id, blocked_id, kind) SELECT ?1, id, ?3 FROM users WHERE id = ?2
     ON CONFLICT (user_id, blocked_id) DO UPDATE SET kind = excluded.kind`,
    userID,
    otherID,
    kind,
  );
  if (n === 0) throw new NotFound();
  if (kind === "block") {
    await db.run(
      `DELETE FROM follows WHERE kind = 'user' AND ((follower_id = ?1 AND target = ?2) OR (follower_id = ?2 AND target = ?1))`,
      userID,
      otherID,
    );
  }
}

export async function blocks(db: Db, userID: string) {
  return db.all(
    `SELECT u.id, u.handle, u.display_name, b.kind FROM blocks b JOIN users u ON u.id = b.blocked_id
     WHERE b.user_id = ?1 ORDER BY b.created_at DESC`,
    userID,
  );
}

// --- follows ---

export async function setFollow(db: Db, userID: string, kind: string, target: string, on: boolean) {
  if (!on) {
    await db.run(`DELETE FROM follows WHERE follower_id = ?1 AND kind = ?2 AND target = ?3`, userID, kind, target);
    return;
  }
  let q: string;
  switch (kind) {
    case "user":
      if (target === userID) throw new Conflict();
      if (await isBlockedBy(db, target, userID)) throw new Blocked();
      q = `SELECT 1 FROM users WHERE id = ?1`;
      break;
    case "source":
      q = `SELECT 1 FROM sources WHERE id = ?1`;
      break;
    case "author":
      q = `SELECT 1 FROM sources s, json_each(s.authors) a WHERE a.value = ?1 LIMIT 1`;
      break;
    default:
      throw new NotFound();
  }
  if (!(await db.value(q, target))) throw new NotFound();
  await db.run(`INSERT INTO follows (follower_id, kind, target) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING`, userID, kind, target);
}

export async function following(db: Db, userID: string) {
  return db.all(
    `SELECT f.kind, f.target, coalesce(u.display_name, src.title, f.target) AS label, coalesce(u.handle, '') AS handle
     FROM follows f
     LEFT JOIN users u ON f.kind = 'user' AND u.id = f.target
     LEFT JOIN sources src ON f.kind = 'source' AND src.id = f.target
     WHERE f.follower_id = ?1 ORDER BY f.created_at DESC`,
    userID,
  ).then((rows) =>
    rows.map((r) => {
      const f: Row = { kind: r.kind, target: r.target, label: r.label };
      if (r.handle) f.handle = r.handle;
      return f;
    }),
  );
}

export async function followers(db: Db, kind: string, target: string, offset: number, limit: number) {
  return db.all(
    `SELECT u.id, u.handle, u.display_name FROM follows f JOIN users u ON u.id = f.follower_id
     WHERE f.kind = ?1 AND f.target = ?2 ORDER BY f.created_at DESC LIMIT ?4 OFFSET ?3`,
    kind,
    target,
    offset,
    limit,
  );
}

export async function profileByHandle(db: Db, handle: string, viewerID: string) {
  const r = await db.first(
    `SELECT u.id, u.handle, u.display_name, u.bio,
       (SELECT count(*) FROM follows WHERE kind = 'user' AND target = u.id) AS followers,
       (SELECT count(*) FROM follows WHERE follower_id = u.id) AS following,
       (SELECT count(*) FROM favorites WHERE user_id = u.id) AS favorites,
       (SELECT count(*) FROM cards c WHERE c.author_id = u.id AND c.status = 'published' AND ${visibleTo("?2")}) AS cards,
       EXISTS (SELECT 1 FROM follows WHERE follower_id = ?2 AND kind = 'user' AND target = u.id) AS is_following,
       coalesce(u.id = ?2, 0) AS is_me
     FROM users u WHERE lower(u.handle) = lower(?1)
       AND NOT EXISTS (SELECT 1 FROM blocks WHERE user_id = u.id AND blocked_id = ?2 AND kind = 'block')`,
    handle,
    viewerID || null,
  );
  if (!r) throw new NotFound();
  return { ...r, is_following: !!r.is_following, is_me: !!r.is_me } as unknown as Row & { id: string; handle: string; display_name: string; is_me: boolean };
}

// --- comments ---

export const REPORTS_TO_HIDE = 3;

const COMMENT_COLS = `cm.id, cm.card_id, cm.parent_id, cm.body, u.id AS u_id, u.handle AS u_handle, u.display_name AS u_name, cm.created_at`;

export function scanComment(r: Row) {
  return {
    id: r.id,
    post_id: r.card_id,
    parent_id: r.parent_id ?? null,
    body: r.body,
    author: { id: r.u_id, handle: r.u_handle, display_name: r.u_name },
    created_at: r.created_at,
  };
}

export async function comments(db: Db, cardID: string, viewerID: string, offset: number, limit: number) {
  await postExists(db, cardID);
  const rows = await db.all(
    `SELECT ${COMMENT_COLS} FROM comments cm JOIN users u ON u.id = cm.user_id
     WHERE cm.card_id = ?1 AND cm.status = 'visible' AND (?4 IS NULL OR NOT ${hiddenFor("cm.user_id", "?4")})
     ORDER BY cm.created_at, cm.id LIMIT ?3 OFFSET ?2`,
    cardID,
    offset,
    limit,
    viewerID || null,
  );
  return rows.map(scanComment);
}

/**
 * Adds a comment. A reply to a reply attaches to the top-level comment so threads
 * stay one level deep. Also returns who wrote the comment replied to ("" if none).
 */
export async function addComment(db: Db, userID: string, cardID: string, parentID: string | null, body: string) {
  await postExists(db, cardID);
  let repliedTo = "";
  if (parentID) {
    const p = await db.first<{ root: string; user_id: string }>(
      `SELECT coalesce(parent_id, id) AS root, user_id FROM comments WHERE id = ?1 AND card_id = ?2 AND status = 'visible'`,
      parentID,
      cardID,
    );
    if (!p) throw new NotFound();
    repliedTo = p.user_id;
    if (await isBlockedBy(db, repliedTo, userID)) throw new Blocked();
    parentID = p.root;
  }
  const id = crypto.randomUUID();
  await db.run(`INSERT INTO comments (id, card_id, user_id, parent_id, body) VALUES (?1, ?2, ?3, ?4, ?5)`, id, cardID, userID, parentID, body);
  const r = await db.first(`SELECT ${COMMENT_COLS} FROM comments cm JOIN users u ON u.id = cm.user_id WHERE cm.id = ?1`, id);
  return { comment: scanComment(r!), repliedTo };
}

export async function deleteComment(db: Db, userID: string, id: string, moderator: boolean) {
  const n = await db.run(`DELETE FROM comments WHERE id = ?1 AND (user_id = ?2 OR ?3)`, id, userID, moderator ? 1 : 0);
  if (n === 0) throw new NotFound();
}

export async function reportComment(db: Db, userID: string, id: string, reason: string) {
  const n = await db.run(
    `INSERT INTO comment_reports (comment_id, user_id, reason) SELECT id, ?2, ?3 FROM comments WHERE id = ?1 ON CONFLICT DO NOTHING`,
    id,
    userID,
    reason,
  );
  if (n === 0) {
    if (!(await db.value(`SELECT 1 FROM comments WHERE id = ?1`, id))) throw new NotFound();
    return;
  }
  await db.run(
    `UPDATE comments SET status = 'hidden' WHERE id = ?1 AND (SELECT count(*) FROM comment_reports WHERE comment_id = ?1) >= ?2`,
    id,
    REPORTS_TO_HIDE,
  );
}

export async function reportedComments(db: Db) {
  const rows = await db.all(
    `SELECT ${COMMENT_COLS}, cm.status, count(r.user_id) AS reports,
       (SELECT json_group_array(reason) FROM comment_reports WHERE comment_id = cm.id AND reason <> '') AS reasons
     FROM comments cm JOIN users u ON u.id = cm.user_id JOIN comment_reports r ON r.comment_id = cm.id
     GROUP BY cm.id ORDER BY count(r.user_id) DESC, cm.created_at LIMIT 200`,
  );
  return rows.map((r) => ({ ...scanComment(r), status: r.status, reports: r.reports, reasons: JSON.parse(r.reasons ?? "[]") }));
}

export async function moderateComment(db: Db, id: string, hide: boolean) {
  const n = await db.run(`UPDATE comments SET status = ?2 WHERE id = ?1`, id, hide ? "hidden" : "visible");
  if (n === 0) throw new NotFound();
  await db.run(`DELETE FROM comment_reports WHERE comment_id = ?1`, id);
}

// --- notifications and devices ---

export type NewNotification = {
  userID: string;
  kind: string;
  actorID?: string;
  postID?: string;
  commentID?: string;
  circleID?: string;
  text: string;
};

/** Stores an inbox entry unless the recipient blocked or muted the actor (follows at most once a day). */
export async function addNotification(db: Db, n: NewNotification): Promise<boolean> {
  const changed = await db.run(
    `INSERT INTO notifications (id, user_id, kind, actor_id, card_id, comment_id, circle_id, text)
     SELECT ?8, ?1, ?2, ?3, ?4, ?5, ?6, ?7
     WHERE NOT EXISTS (SELECT 1 FROM blocks WHERE user_id = ?1 AND blocked_id = ?3)
       AND NOT (?2 = 'follow' AND EXISTS (SELECT 1 FROM notifications WHERE user_id = ?1 AND kind = 'follow'
         AND actor_id = ?3 AND created_at > strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 day')))`,
    n.userID,
    n.kind,
    n.actorID || null,
    n.postID || null,
    n.commentID || null,
    n.circleID || null,
    n.text,
    crypto.randomUUID(),
  );
  return changed === 1;
}

export async function notifications(db: Db, userID: string, limit: number) {
  const rows = await db.all(
    `SELECT n.id, n.kind, n.text, u.id AS a_id, u.handle AS a_handle, u.display_name AS a_name,
       n.card_id, n.comment_id, n.circle_id, n.read_at, n.created_at
     FROM notifications n LEFT JOIN users u ON u.id = n.actor_id
     WHERE n.user_id = ?1 ORDER BY n.created_at DESC LIMIT ?2`,
    userID,
    limit,
  );
  const unread = (await db.value<number>(`SELECT count(*) FROM notifications WHERE user_id = ?1 AND read_at IS NULL`, userID)) ?? 0;
  const list = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    text: r.text,
    actor: r.a_id ? { id: r.a_id, handle: r.a_handle, display_name: r.a_name } : null,
    post_id: r.card_id ?? null,
    comment_id: r.comment_id ?? null,
    circle_id: r.circle_id ?? null,
    read_at: r.read_at ?? null,
    created_at: r.created_at,
  }));
  return { list, unread };
}

export async function markNotificationsRead(db: Db, userID: string, ids: string[], now: string) {
  await db.run(
    `UPDATE notifications SET read_at = ?3 WHERE user_id = ?1 AND read_at IS NULL
     AND (json_array_length(?2) = 0 OR id IN (SELECT value FROM json_each(?2)))`,
    userID,
    list(ids),
    now,
  );
}

export async function registerDevice(db: Db, userID: string, platform: string, token: string) {
  await db.run(
    `INSERT INTO devices (token, user_id, platform) VALUES (?1, ?2, ?3)
     ON CONFLICT (token) DO UPDATE SET user_id = excluded.user_id, platform = excluded.platform,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
    token,
    userID,
    platform,
  );
}

export async function removeDevice(db: Db, userID: string, token: string) {
  await db.run(`DELETE FROM devices WHERE token = ?1 AND (?2 = '' OR user_id = ?2)`, token, userID);
}
