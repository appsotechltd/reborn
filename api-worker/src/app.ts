// Shared helpers for route handlers.
import { Db } from "./db";
import type { AppEnv } from "./env";
import type { Context } from "hono";
import { addNotification, type NewNotification } from "./store/social";
import { bumpActivity, claimReferralReward, userByID } from "./store/users";
import { ApiError, uid } from "./http";
import { isTopic } from "./content";
import { splitList } from "./http";

type C = Context<AppEnv>;

const dbs = new WeakMap<D1Database, Db>();
export function db(c: C): Db {
  let d = dbs.get(c.env.DB);
  if (!d) {
    d = new Db(c.env.DB);
    dbs.set(c.env.DB, d);
  }
  return d;
}

export const today = () => new Date().toISOString().slice(0, 10);

/** Runs work after the response is sent. */
export function later(c: C, p: Promise<unknown>) {
  const safe = p.catch((e) => console.error("background task failed", String(e)));
  try {
    c.executionCtx.waitUntil(safe);
  } catch {
    /* no execution context in tests */
  }
}

/** Stores an inbox entry after the response. Push notifications are not set up on Cloudflare yet. */
export function notify(c: C, n: NewNotification) {
  later(c, addNotification(db(c), n));
}

/** Counts ideas read toward the streak; gives referral rewards once a referred reader has been active three days. */
export async function recordActivity(c: C, userID: string, n: number) {
  const days = await bumpActivity(db(c), userID, n, new Date());
  if (days < 3) return;
  const referrer = await claimReferralReward(db(c), userID, new Date().toISOString());
  if (referrer) {
    notify(c, {
      userID: referrer,
      kind: "reward",
      actorID: userID,
      text: "A friend you invited is reading on Reborn. You both get a free week of Premium.",
    });
  }
}

/** The topics in ?topics=, else the signed-in user's topics. */
export async function userTopics(c: C): Promise<string[]> {
  const q = c.req.query("topics");
  if (q) return splitList(q).filter(isTopic);
  const id = uid(c);
  if (id) return (await userByID(db(c), id)).topics;
  return [];
}

export function requireTopic(c: C, name = "topic"): string {
  const t = c.req.query(name) ?? "";
  if (t && !isTopic(t)) throw new ApiError(400, "bad_request", "unknown topic");
  return t;
}

export const commission = (c: C) => parseInt(c.env.GIFT_COMMISSION_PERCENT ?? "30", 10) || 30;
export const storeFee = (c: C) => parseInt(c.env.STORE_FEE_PERCENT ?? "15", 10) || 15;
export const monthlyUnits = (c: C) => parseInt(c.env.AI_MONTHLY_UNITS ?? "250", 10) || 250;
export const NO_PROVIDERS = { stripe: false, apple: false, google: false };
