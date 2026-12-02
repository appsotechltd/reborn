// Accounts, premium status, referrals, password resets, streaks.
import { Db, isUnique, j, nowISO, type Row } from "../db";
import { Conflict, NotFound } from "../http";
import { addDays, addDaysISO, localDate } from "../time";

export const NOTIFY_KINDS = ["daily", "replies", "follows", "circles"];
export const HANDLE_RE = /^[a-z0-9_]{3,30}$/;
export class HandleTaken extends Error {}

export const REFERRAL_REWARD_DAYS = 7;
export const REFERRAL_REWARDS_PER_YEAR = 12;

/** The latest end of a subscription or free grant. */
const PREMIUM_UNTIL = `(SELECT max(e) FROM (
  SELECT expires_at AS e FROM subscriptions WHERE user_id = users.id AND status <> 'revoked'
  UNION ALL SELECT expires_at FROM premium_grants WHERE user_id = users.id))`;

export const USER_COLS = `id, email, handle, display_name, bio, role, topics, timezone, daily_goal, notify, referral_code,
  ${PREMIUM_UNTIL} AS premium_until`;

export type User = {
  id: string;
  email: string;
  handle: string;
  display_name: string;
  bio: string;
  role: string;
  topics: string[];
  timezone: string;
  daily_goal: number;
  notify: Record<string, boolean>;
  referral_code: string;
  premium: boolean;
  premium_until: string | null;
};

export function scanUser(r: Row): User {
  const until: string | null = r.premium_until ?? null;
  return {
    id: r.id,
    email: r.email,
    handle: r.handle,
    display_name: r.display_name,
    bio: r.bio,
    role: r.role,
    topics: j<string[]>(r.topics, []),
    timezone: r.timezone,
    daily_goal: r.daily_goal,
    notify: j<Record<string, boolean>>(r.notify, {}),
    referral_code: r.referral_code,
    premium: until !== null && until > nowISO(),
    premium_until: until,
  };
}

function newReferralCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = crypto.getRandomValues(new Uint8Array(8));
  return [...b].map((x) => alphabet[x % alphabet.length]).join("");
}

/** Turns a display name or email into a handle candidate. */
export function baseHandle(name: string): string {
  let h = "";
  for (const r of name.toLowerCase()) {
    if (/[a-z0-9_]/.test(r)) h += r;
    else if (r === " " || r === "." || r === "-") h += "_";
  }
  h = h.replace(/^_+|_+$/g, "");
  if (h.length > 20) h = h.slice(0, 20);
  if (h.length < 3) h = "reader" + h;
  return h;
}

const randomSuffix = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, "0");

/** Creates a user with a handle from their name; Conflict means the email is taken. */
export async function createUser(db: Db, email: string, hash: string, name: string, referrerID: string, timezone = "UTC"): Promise<User> {
  const base = baseHandle(name);
  const id = crypto.randomUUID();
  for (let attempt = 0; attempt < 8; attempt++) {
    const handle = attempt === 0 ? base : base + randomSuffix();
    try {
      await db.run(
        `INSERT INTO users (id, email, password_hash, display_name, handle, referral_code, referred_by, timezone)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
        id,
        email.trim().toLowerCase(),
        hash,
        name,
        handle,
        newReferralCode(),
        referrerID || null,
        timezone,
      );
      return userByID(db, id);
    } catch (e) {
      if (isUnique(e, "users.email")) throw new Conflict();
      if (isUnique(e)) continue; // handle or referral code clash: try another
      throw e;
    }
  }
  throw new Conflict();
}

export async function userIDByReferralCode(db: Db, code: string): Promise<string> {
  const id = await db.value<string>(`SELECT id FROM users WHERE referral_code = upper(?1)`, code.trim());
  if (!id) throw new NotFound();
  return id;
}

export async function userByEmail(db: Db, email: string): Promise<{ user: User; hash: string }> {
  const r = await db.first(`SELECT ${USER_COLS}, password_hash FROM users WHERE email = ?1`, email.trim().toLowerCase());
  if (!r) throw new NotFound();
  return { user: scanUser(r), hash: r.password_hash };
}

export async function userByID(db: Db, id: string): Promise<User> {
  const r = await db.first(`SELECT ${USER_COLS} FROM users WHERE id = ?1`, id);
  if (!r) throw new NotFound();
  return scanUser(r);
}

export type UserUpdate = {
  display_name?: string;
  handle?: string;
  bio?: string;
  topics?: string[];
  timezone?: string;
  daily_goal?: number;
  notify?: Record<string, boolean>;
};

/** Changes profile fields; HandleTaken means another account has the handle. */
export async function updateUser(db: Db, id: string, u: UserUpdate): Promise<User> {
  try {
    const n = await db.run(
      `UPDATE users SET display_name = coalesce(?2, display_name), topics = coalesce(?3, topics), handle = coalesce(?4, handle),
         bio = coalesce(?5, bio), timezone = coalesce(?6, timezone), daily_goal = coalesce(?7, daily_goal),
         notify = json_patch(notify, ?8)
       WHERE id = ?1`,
      id,
      u.display_name ?? null,
      u.topics ? JSON.stringify(u.topics) : null,
      u.handle ?? null,
      u.bio ?? null,
      u.timezone ?? null,
      u.daily_goal ?? null,
      JSON.stringify(u.notify ?? {}),
    );
    if (n === 0) throw new NotFound();
  } catch (e) {
    if (isUnique(e)) throw new HandleTaken();
    throw e;
  }
  return userByID(db, id);
}

export async function deleteUser(db: Db, id: string) {
  const n = await db.run(`DELETE FROM users WHERE id = ?1`, id);
  if (n === 0) throw new NotFound();
}

export async function createPasswordReset(db: Db, email: string, tokenHash: string, expires: string): Promise<User> {
  const { user } = await userByEmail(db, email);
  await db.run(`INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?1, ?2, ?3)`, tokenHash, user.id, expires);
  return user;
}

/** Sets a new password if the token is unused and unexpired, and spends every outstanding token for that user. */
export async function resetPassword(db: Db, tokenHash: string, passwordHash: string, now: string): Promise<User> {
  const uid = await db.value<string>(
    `SELECT user_id FROM password_resets WHERE token_hash = ?1 AND used_at IS NULL AND expires_at > ?2`,
    tokenHash,
    now,
  );
  if (!uid) throw new NotFound();
  await db.batch([
    db.prep(`UPDATE password_resets SET used_at = ?2 WHERE user_id = ?1 AND used_at IS NULL`, uid, now),
    db.prep(`UPDATE users SET password_hash = ?2 WHERE id = ?1`, uid, passwordHash),
  ]);
  return userByID(db, uid);
}

// --- premium ---

export async function activeSubscription(db: Db, userID: string, now: string) {
  return db.first(
    `SELECT provider, plan, status, expires_at FROM subscriptions
     WHERE user_id = ?1 AND status <> 'revoked' AND expires_at > ?2 ORDER BY expires_at DESC LIMIT 1`,
    userID,
    now,
  );
}

/** Adds free premium days, starting when the user's current premium ends. */
export async function grantPremium(db: Db, userID: string, reason: string, days: number, now: string) {
  const until = await db.value<string>(`SELECT ${PREMIUM_UNTIL} FROM users WHERE id = ?1`, userID);
  const start = until && until > now ? until : now;
  await db.run(
    `INSERT INTO premium_grants (id, user_id, reason, starts_at, expires_at) VALUES (?1, ?2, ?3, ?4, ?5)`,
    crypto.randomUUID(),
    userID,
    reason,
    start,
    addDaysISO(start, days),
  );
}

/** Gives a referred user's reward once and returns the referrer, or "" when there is nothing to give. */
export async function claimReferralReward(db: Db, userID: string, now: string): Promise<string> {
  const referrer = await db.value<string>(
    `UPDATE users SET referral_rewarded_at = ?2 WHERE id = ?1 AND referred_by IS NOT NULL AND referral_rewarded_at IS NULL
     RETURNING referred_by`,
    userID,
    now,
  );
  if (!referrer) return "";
  await grantPremium(db, userID, "referred", REFERRAL_REWARD_DAYS, now);
  const earned =
    (await db.value<number>(
      `SELECT count(*) FROM premium_grants WHERE user_id = ?1 AND reason = 'referral' AND created_at > ?2`,
      referrer,
      addDaysISO(now, -365),
    )) ?? 0;
  if (earned >= REFERRAL_REWARDS_PER_YEAR) return "";
  await grantPremium(db, referrer, "referral", REFERRAL_REWARD_DAYS, now);
  return referrer;
}

export async function referrals(db: Db, userID: string) {
  const r = await db.first(
    `SELECT u.referral_code AS code,
       (SELECT count(*) FROM users x WHERE x.referred_by = u.id) AS invited,
       (SELECT count(*) FROM users x WHERE x.referred_by = u.id AND x.referral_rewarded_at IS NOT NULL) AS rewarded
     FROM users u WHERE u.id = ?1`,
    userID,
  );
  if (!r) throw new NotFound();
  return r as { code: string; invited: number; rewarded: number };
}

// --- streaks ---

/** Adds n ideas read to the user's local today; returns how many days they have been active in total. */
export async function bumpActivity(db: Db, userID: string, n: number, now: Date): Promise<number> {
  if (n <= 0) return 0;
  const tz = await db.value<string>(`SELECT timezone FROM users WHERE id = ?1`, userID);
  if (tz === null) return 0;
  const day = localDate(tz, now);
  await db.run(
    `INSERT INTO activity_days (user_id, day, ideas) VALUES (?1, ?2, ?3)
     ON CONFLICT (user_id, day) DO UPDATE SET ideas = activity_days.ideas + excluded.ideas`,
    userID,
    day,
    n,
  );
  return (await db.value<number>(`SELECT count(*) FROM activity_days WHERE user_id = ?1`, userID)) ?? 0;
}

export async function streakOf(db: Db, userID: string, now: Date) {
  const u = await db.first<{ daily_goal: number; timezone: string }>(`SELECT daily_goal, timezone FROM users WHERE id = ?1`, userID);
  if (!u) throw new NotFound();
  const goal = u.daily_goal;
  const today = localDate(u.timezone, now);
  const days = await db.all<{ day: string; ideas: number }>(
    `SELECT day, ideas FROM activity_days WHERE user_id = ?1 AND day <= ?2 ORDER BY day DESC LIMIT 400`,
    userID,
    today,
  );
  const byDay = new Map(days.map((d) => [d.day, d.ideas]));
  const todayN = byDay.get(today) ?? 0;
  const goalMet = todayN >= goal;
  const lastDays = [];
  for (let i = 6; i >= 0; i--) {
    const d = addDays(today, -i);
    lastDays.push({ day: d, ideas: byDay.get(d) ?? 0 });
  }
  let current = 0;
  for (let d = goalMet ? today : addDays(today, -1); (byDay.get(d) ?? 0) >= goal; d = addDays(d, -1)) current++;
  let longest = 0;
  let run = 0;
  let prev = "";
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (d.ideas < goal) {
      run = 0;
      continue;
    }
    run = run > 0 && addDays(prev, 1) === d.day ? run + 1 : 1;
    prev = d.day;
    longest = Math.max(longest, run);
  }
  longest = Math.max(longest, current);
  return { current, longest, goal, today: todayN, goal_met: goalMet, last_days: lastDays };
}
