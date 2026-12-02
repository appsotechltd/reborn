// Cards members write, their categories, reports, writer plans, earnings and gifts.
import { Db, isUnique, j, type Row } from "../db";
import { CARD_COLS, CARD_FROM, scanCard, visibleTo } from "../cards";
import { Conflict, LimitReached, NotFound } from "../http";
import { MEMBERS_SOURCE } from "../content";
import { sha256Hex } from "../auth";
import { queryPosts } from "./posts";
import { REPORTS_TO_HIDE } from "./social";

export const AUDIENCES = ["everyone", "followers", "subscribers", "private"];
export const MAX_MEMBER_CARDS = 2000;
export const MAX_MEMBER_CATEGORIES = 50;

// --- categories ---

/** A member's categories with card counts (public cards only unless all). */
export async function memberCategories(db: Db, userID: string, all: boolean) {
  return db.all(
    `SELECT mc.id, mc.name,
       (SELECT count(*) FROM cards c WHERE c.category_id = mc.id AND (c.status = 'published' OR (?2 AND c.status = 'private'))) AS card_count
     FROM member_categories mc WHERE mc.user_id = ?1 ORDER BY lower(mc.name)`,
    userID,
    all,
  );
}

export async function createMemberCategory(db: Db, userID: string, name: string) {
  const n = (await db.value<number>(`SELECT count(*) FROM member_categories WHERE user_id = ?1`, userID)) ?? 0;
  if (n >= MAX_MEMBER_CATEGORIES) throw new LimitReached();
  const id = crypto.randomUUID();
  try {
    await db.run(`INSERT INTO member_categories (id, user_id, name) VALUES (?1, ?2, ?3)`, id, userID, name);
  } catch (e) {
    if (isUnique(e)) throw new Conflict();
    throw e;
  }
  return { id, name, card_count: 0 };
}

export async function renameMemberCategory(db: Db, userID: string, id: string, name: string) {
  let n: number;
  try {
    n = await db.run(`UPDATE member_categories SET name = ?3 WHERE id = ?1 AND user_id = ?2`, id, userID, name);
  } catch (e) {
    if (isUnique(e)) throw new Conflict();
    throw e;
  }
  if (n === 0) throw new NotFound();
  return { id, name };
}

export async function deleteMemberCategory(db: Db, userID: string, id: string) {
  if ((await db.run(`DELETE FROM member_categories WHERE id = ?1 AND user_id = ?2`, id, userID)) === 0) throw new NotFound();
}

async function ownsCategory(db: Db, userID: string, id?: string | null) {
  if (!id) return;
  if (!(await db.value(`SELECT 1 FROM member_categories WHERE id = ?1 AND user_id = ?2`, id, userID))) throw new NotFound();
}

// --- cards ---

export type MemberCardInput = {
  title?: string;
  body?: string;
  apply_it?: string;
  topic?: string;
  category_id?: string; // "" clears it
  audience?: string;
};

function statusAudience(a: string): [string, string] {
  if (a === "private") return ["private", "everyone"];
  if (a === "followers" || a === "subscribers") return ["published", a];
  return ["published", "everyone"];
}

/** A readable, unique id like "my-morning-walk-k3x9p--01". */
function memberCardID(title: string): string {
  let slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (slug.length > 40) slug = slug.slice(0, 40).replace(/^-+|-+$/g, "");
  if (!slug) slug = "idea";
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const rnd = [...crypto.getRandomValues(new Uint8Array(5))].map((b) => alphabet[b % alphabet.length]).join("");
  return `${slug}-${rnd}--01`;
}

const memberHash = (title: string, body: string, applyIt: string) => sha256Hex(title + "\n" + body + "\n" + applyIt);

export async function memberCard(db: Db, userID: string, id: string) {
  const r = await db.first(`SELECT ${CARD_COLS}${CARD_FROM}WHERE c.id = ?1 AND c.author_id = ?2 AND c.status <> 'deleted'`, id, userID);
  if (!r) throw new NotFound();
  return scanCard(r);
}

export async function createMemberCard(db: Db, userID: string, inp: Required<Pick<MemberCardInput, "title" | "body" | "apply_it" | "topic">> & MemberCardInput) {
  const n = (await db.value<number>(`SELECT count(*) FROM cards WHERE author_id = ?1 AND status <> 'deleted'`, userID)) ?? 0;
  if (n >= MAX_MEMBER_CARDS) throw new LimitReached();
  await ownsCategory(db, userID, inp.category_id);
  const [status, audience] = statusAudience(inp.audience ?? "everyone");
  const id = memberCardID(inp.title);
  await db.run(
    `INSERT INTO cards (id, source_id, topic, title, body, apply_it, health, content_hash, author_id, category_id, status, audience)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?3 = 'health', ?7, ?8, ?9, ?10, ?11)`,
    id,
    MEMBERS_SOURCE,
    inp.topic,
    inp.title,
    inp.body,
    inp.apply_it,
    await memberHash(inp.title, inp.body, inp.apply_it),
    userID,
    inp.category_id || null,
    status,
    audience,
  );
  return memberCard(db, userID, id);
}

/** Edits a member's card. A card a moderator took down stays hidden. */
export async function updateMemberCard(db: Db, userID: string, id: string, inp: MemberCardInput) {
  await ownsCategory(db, userID, inp.category_id);
  const cur = await db.first(
    `SELECT title, body, apply_it, topic, status, audience FROM cards WHERE id = ?1 AND author_id = ?2 AND status <> 'deleted'`,
    id,
    userID,
  );
  if (!cur) throw new NotFound();
  const title = inp.title ?? cur.title;
  const body = inp.body ?? cur.body;
  const applyIt = inp.apply_it ?? cur.apply_it;
  const topic = inp.topic ?? cur.topic;
  let status = cur.status;
  let audience = cur.audience;
  if (inp.audience !== undefined) {
    const [st, au] = statusAudience(inp.audience);
    audience = au;
    if (status !== "hidden") status = st;
  }
  const hash = await memberHash(title, body, applyIt);
  const stmts = [
    db.prep(
      `UPDATE cards SET title = ?3, body = ?4, apply_it = ?5, topic = ?6, health = (?6 = 'health'), status = ?7, audience = ?9,
         updated_at = CASE WHEN content_hash = ?8 THEN updated_at ELSE strftime('%Y-%m-%dT%H:%M:%fZ','now') END, content_hash = ?8
       WHERE id = ?1 AND author_id = ?2`,
      id,
      userID,
      title,
      body,
      applyIt,
      topic,
      status,
      hash,
      audience,
    ),
  ];
  if (inp.category_id !== undefined) {
    stmts.push(db.prep(`UPDATE cards SET category_id = ?3 WHERE id = ?1 AND author_id = ?2`, id, userID, inp.category_id || null));
  }
  await db.batch(stmts);
  return memberCard(db, userID, id);
}

/** Deletes a member's card for good; a gifted card is emptied and hidden instead, so gift records stay. */
export async function deleteMemberCard(db: Db, userID: string, id: string) {
  const paid = await db.value(`SELECT 1 FROM gifts WHERE card_id = ?1 AND status = 'paid'`, id);
  const n = paid
    ? await db.run(
        `UPDATE cards SET status = 'deleted', body = '', apply_it = '', media = '{}', category_id = NULL WHERE id = ?1 AND author_id = ?2`,
        id,
        userID,
      )
    : await db.run(`DELETE FROM cards WHERE id = ?1 AND author_id = ?2`, id, userID);
  if (n === 0) throw new NotFound();
}

export async function memberCards(db: Db, p: { authorID: string; categoryID: string; all: boolean; offset: number; limit: number }) {
  const rows = await db.all(
    `SELECT ${CARD_COLS}${CARD_FROM}
     WHERE c.author_id = ?1 AND (c.status = 'published' OR (?2 AND c.status <> 'deleted'))
       AND (?3 = '' OR (?3 = 'none' AND c.category_id IS NULL) OR c.category_id = ?3)
     ORDER BY c.created_at DESC, c.id LIMIT ?5 OFFSET ?4`,
    p.authorID,
    p.all,
    p.categoryID,
    p.offset,
    p.limit,
  );
  return rows.map(scanCard);
}

export function memberPosts(db: Db, authorID: string, categoryID: string, viewerID: string, offset: number, limit: number) {
  return queryPosts(
    db,
    viewerID,
    `SELECT ${CARD_COLS}${CARD_FROM}
     WHERE c.author_id = ?1 AND c.status = 'published' AND ${visibleTo("?5")} AND (?2 = '' OR c.category_id = ?2)
     ORDER BY c.published_at DESC, c.id LIMIT ?4 OFFSET ?3`,
    authorID,
    categoryID,
    offset,
    limit,
    viewerID || null,
  );
}

/** Stores one kind of media (image, audio or video) on the member's card; null removes it. */
export async function setMemberMedia(db: Db, userID: string, id: string, kind: string, v: unknown) {
  const n =
    v === null
      ? await db.run(
          `UPDATE cards SET media = json_remove(media, '$.' || ?3), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?1 AND author_id = ?2`,
          id,
          userID,
          kind,
        )
      : await db.run(
          `UPDATE cards SET media = json_set(media, '$.' || ?3, json(?4)), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?1 AND author_id = ?2`,
          id,
          userID,
          kind,
          JSON.stringify(v),
        );
  if (n === 0) throw new NotFound();
  return memberCard(db, userID, id);
}

export async function memberMediaOf(db: Db, userID: string, id: string) {
  const raw = await db.value<string>(`SELECT media FROM cards WHERE id = ?1 AND author_id = ?2`, id, userID);
  if (raw === null) throw new NotFound();
  return j<Record<string, unknown>>(raw, {});
}

// --- reports ---

/** Reports a member's card; enough reports take it down until a moderator looks. */
export async function reportCard(db: Db, userID: string, id: string, reason: string) {
  const r = await db.first<{ author_id: string | null }>(`SELECT author_id FROM cards WHERE id = ?1 AND status = 'published'`, id);
  if (!r || !r.author_id) throw new NotFound(); // library cards are checked by the team, not reported
  const n = await db.run(`INSERT INTO card_reports (card_id, user_id, reason) VALUES (?1, ?2, ?3) ON CONFLICT DO NOTHING`, id, userID, reason);
  if (n === 0) return;
  await db.run(`UPDATE cards SET status = 'hidden' WHERE id = ?1 AND (SELECT count(*) FROM card_reports WHERE card_id = ?1) >= ?2`, id, REPORTS_TO_HIDE);
}

export async function reportedCards(db: Db) {
  const rows = await db.all(
    `SELECT ${CARD_COLS}, x.n AS x_n, x.reasons AS x_reasons${CARD_FROM}
     JOIN (SELECT card_id, count(*) AS n, json_group_array(CASE WHEN reason <> '' THEN reason END) AS reasons FROM card_reports GROUP BY card_id) x
       ON x.card_id = c.id
     ORDER BY x.n DESC, c.created_at LIMIT 200`,
  );
  return rows.map((r) => {
    const card = scanCard(r);
    return { card, status: card.visibility, reports: r.x_n, reasons: j<(string | null)[]>(r.x_reasons, []).filter((x): x is string => !!x) };
  });
}

export async function moderateCard(db: Db, id: string, hide: boolean) {
  const n = await db.run(`UPDATE cards SET status = ?2 WHERE id = ?1 AND author_id IS NOT NULL`, id, hide ? "hidden" : "published");
  if (n === 0) throw new NotFound();
  await db.run(`DELETE FROM card_reports WHERE card_id = ?1`, id);
}

// --- writer plans and subscriptions ---

export async function writerPlanOf(db: Db, writerID: string, now: string) {
  const r = await db.first(
    `SELECT tier, enabled, pitch, updated_at,
       (SELECT count(*) FROM writer_subscriptions ws WHERE ws.writer_id = wp.user_id AND ws.expires_at > ?2) AS subscribers
     FROM writer_plans wp WHERE user_id = ?1`,
    writerID,
    now,
  );
  if (!r) throw new NotFound();
  return { tier: r.tier, enabled: !!r.enabled, pitch: r.pitch, subscribers: r.subscribers, updated_at: r.updated_at };
}

export async function setWriterPlan(db: Db, writerID: string, tier: string, enabled: boolean, pitch: string, now: string) {
  await db.run(
    `INSERT INTO writer_plans (user_id, tier, enabled, pitch) VALUES (?1, ?2, ?3, ?4)
     ON CONFLICT (user_id) DO UPDATE SET tier = excluded.tier, enabled = excluded.enabled, pitch = excluded.pitch,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
    writerID,
    tier,
    enabled,
    pitch,
  );
  return writerPlanOf(db, writerID, now);
}

const WRITER_SUB_COLS = `u.id AS w_id, u.handle AS w_handle, u.display_name AS w_name, ws.tier, ws.provider, ws.renews, ws.expires_at,
  ws.expires_at > ?2 AS active, ws.stripe_ref`;

const scanWriterSub = (r: Row) => ({
  writer: { id: r.w_id, handle: r.w_handle, display_name: r.w_name },
  tier: r.tier,
  provider: r.provider,
  renews: !!r.renews,
  expires_at: r.expires_at,
  active: !!r.active,
});

export async function writerSubscriptionOf(db: Db, subscriberID: string, writerID: string, now: string) {
  const r = await db.first(
    `SELECT ${WRITER_SUB_COLS} FROM writer_subscriptions ws JOIN users u ON u.id = ws.writer_id WHERE ws.subscriber_id = ?1 AND ws.writer_id = ?3`,
    subscriberID,
    now,
    writerID,
  );
  if (!r) throw new NotFound();
  return { sub: scanWriterSub(r), stripeRef: (r.stripe_ref as string | null) ?? "" };
}

export async function myWriterSubscriptions(db: Db, subscriberID: string, now: string) {
  const rows = await db.all(
    `SELECT ${WRITER_SUB_COLS} FROM writer_subscriptions ws JOIN users u ON u.id = ws.writer_id
     WHERE ws.subscriber_id = ?1 ORDER BY ws.expires_at > ?2 DESC, ws.expires_at DESC LIMIT 200`,
    subscriberID,
    now,
  );
  return rows.map(scanWriterSub);
}

/** The writer's subscribers-only cards the viewer can't read yet. */
export async function lockedCards(db: Db, writerID: string, viewerID: string) {
  return (
    (await db.value<number>(
      `SELECT count(*) FROM cards c WHERE c.author_id = ?1 AND c.status = 'published' AND c.audience = 'subscribers' AND NOT ${visibleTo("?2")}`,
      writerID,
      viewerID || null,
    )) ?? 0
  );
}

// --- gifts and earnings ---

export async function getGift(db: Db, userID: string, id: string) {
  const r = await db.first(
    `SELECT id, card_id AS post_id, tier, amount_cents, currency, provider, status, created_at, paid_at, author_cents
     FROM gifts WHERE id = ?1 AND user_id = ?2`,
    id,
    userID,
  );
  if (!r) throw new NotFound();
  return { ...r, paid_at: r.paid_at ?? null };
}

const EARNING_ROWS = `SELECT 'gift' AS kind, g.card_id AS post_id, c.title AS post_title, g.tier, g.amount_cents, g.author_cents, g.currency,
    g.paid_at, g.user_id AS from_id
  FROM gifts g JOIN cards c ON c.id = g.card_id WHERE g.author_id = ?1 AND g.status = 'paid'
  UNION ALL
  SELECT 'subscription', '', '', p.tier, p.amount_cents, p.author_cents, p.currency, p.paid_at, p.subscriber_id
  FROM writer_payments p WHERE p.writer_id = ?1`;

export async function earningsOf(db: Db, authorID: string, now: Date) {
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const t = await db.first(
    `SELECT coalesce(sum(author_cents), 0) AS total, coalesce(sum(CASE WHEN paid_at >= ?2 THEN author_cents END), 0) AS month,
       count(CASE WHEN kind = 'gift' THEN 1 END) AS gifts,
       (SELECT count(*) FROM writer_subscriptions WHERE writer_id = ?1 AND expires_at > ?3) AS subscribers
     FROM (${EARNING_ROWS})`,
    authorID,
    monthStart,
    now.toISOString(),
  );
  const rows = await db.all(
    `SELECT x.*, u.id AS u_id, u.handle AS u_handle, u.display_name AS u_name
     FROM (${EARNING_ROWS}) x LEFT JOIN users u ON u.id = x.from_id ORDER BY x.paid_at DESC LIMIT 50`,
    authorID,
  );
  return {
    total_cents: t?.total ?? 0,
    this_month_cents: t?.month ?? 0,
    gifts: t?.gifts ?? 0,
    subscribers: t?.subscribers ?? 0,
    currency: "usd",
    recent: rows.map((r) => ({
      kind: r.kind,
      post_id: r.post_id,
      post_title: r.post_title,
      tier: r.tier,
      amount_cents: r.amount_cents,
      author_cents: r.author_cents,
      currency: r.currency,
      from: r.u_id ? { id: r.u_id, handle: r.u_handle, display_name: r.u_name } : null,
      paid_at: r.paid_at,
    })),
  };
}

// --- Reborn AI wallet (read side; Reborn AI itself is not switched on) ---

export async function aiWalletOf(db: Db, userID: string, monthly: number, now: Date) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const r = await db.first<{ allowance_used: number; topup_units: number; period_start: string }>(
    `SELECT allowance_used, topup_units, period_start FROM ai_wallets WHERE user_id = ?1`,
    userID,
  );
  let used = r?.allowance_used ?? 0;
  const topup = r?.topup_units ?? 0;
  let period = start;
  if (r && new Date(r.period_start) >= start) period = new Date(r.period_start);
  else used = 0;
  const left = Math.max(monthly - used, 0);
  const resets = new Date(Date.UTC(period.getUTCFullYear(), period.getUTCMonth() + 1, 1));
  return { monthly_units: monthly, allowance_used: used, allowance_left: left, topup_units: topup, remaining: left + topup, resets_at: resets.toISOString() };
}

export async function aiUsage(db: Db, userID: string, limit: number) {
  return db.all(`SELECT kind, units, created_at FROM ai_usage WHERE user_id = ?1 ORDER BY created_at DESC, id DESC LIMIT ?2`, userID, limit);
}

export async function aiConversations(db: Db, userID: string, limit: number) {
  return db.all(`SELECT id, title, created_at, updated_at FROM ai_conversations WHERE user_id = ?1 ORDER BY updated_at DESC LIMIT ?2`, userID, limit);
}
