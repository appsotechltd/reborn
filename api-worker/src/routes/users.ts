// Accounts, sign-in, password reset, the signed-in user's settings, blocks, notifications and devices.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, bad, body, clientIP, isEmail, isTimezone, noContent, optionalBody, intParam, runeLen, uid, NotFound, Conflict } from "../http";
import { db, later, today } from "../app";
import { del } from "../cache";
import { checkPassword, hashPassword, issueToken, randomToken, sha256Hex } from "../auth";
import { allow } from "../ratelimit";
import { passwordChangedEmail, resetEmail, sendMail, welcomeEmail } from "../mail";
import { isTopic } from "../content";
import * as users from "../store/users";
import * as social from "../store/social";

/** How long a password reset link works. */
const RESET_TTL_MS = 3600_000;

type Credentials = { email?: string; password?: string; display_name?: string; referral_code?: string; timezone?: string };
const CREDENTIAL_FIELDS = ["email", "password", "display_name", "referral_code", "timezone"];

const validPassword = (pw: unknown): pw is string => typeof pw === "string" && pw.length >= 8 && pw.length <= 72;

export function userRoutes(app: Hono<AppEnv>, authed: any) {
  const issue = async (c: any, status: 200 | 201, u: users.User) =>
    c.json({ token: await issueToken(c.env.JWT_SECRET, u.id), user: u }, status);

  app.post("/v1/auth/register", async (c) => {
    const inp = await body<Credentials>(c, CREDENTIAL_FIELDS);
    const email = (inp.email ?? "").trim();
    if (!isEmail(email) || email.length > 254) throw bad("a valid email is required");
    if (!validPassword(inp.password)) throw bad("password must be 8-72 characters");
    let name = (inp.display_name ?? "").trim();
    if (!name) name = email.split("@")[0];
    if (runeLen(name) > 60) throw bad("display_name must be at most 60 characters");
    if (!(await allow(db(c), "register-ip:" + clientIP(c), 20, 3600))) {
      throw new ApiError(429, "rate_limited", "too many sign-ups, try again later");
    }
    const hash = await hashPassword(inp.password);
    let referrer = "";
    if (inp.referral_code) {
      try {
        referrer = await users.userIDByReferralCode(db(c), inp.referral_code);
      } catch (e) {
        if (!(e instanceof NotFound)) throw e; // a stale code shouldn't stop anyone signing up
      }
    }
    const tz = inp.timezone && isTimezone(inp.timezone) ? inp.timezone : "UTC";
    let u: users.User;
    try {
      u = await users.createUser(db(c), email, hash, name, referrer, tz);
    } catch (e) {
      if (e instanceof Conflict) throw new ApiError(409, "email_taken", "an account with that email already exists");
      throw e;
    }
    later(c, sendMail(c.env, welcomeEmail(c.env, u.email, u.display_name)));
    return issue(c, 201, u);
  });

  app.post("/v1/auth/login", async (c) => {
    const inp = await body<Credentials>(c, CREDENTIAL_FIELDS);
    const email = (inp.email ?? "").trim();
    if (!(await allow(db(c), "login:" + email.toLowerCase(), 10, 15 * 60))) {
      throw new ApiError(429, "rate_limited", "too many attempts, try again later");
    }
    let found: { user: users.User; hash: string } | null = null;
    try {
      found = await users.userByEmail(db(c), email);
    } catch (e) {
      if (!(e instanceof NotFound)) throw e;
    }
    if (!found || !(await checkPassword(found.hash, inp.password ?? ""))) {
      throw new ApiError(401, "invalid_credentials", "wrong email or password");
    }
    return issue(c, 200, found.user);
  });

  // Answers the same way whether or not the account exists, so it can't reveal who has signed up.
  app.post("/v1/auth/forgot", async (c) => {
    const inp = await body<{ email?: string }>(c, ["email"]);
    const email = (inp.email ?? "").trim().toLowerCase();
    if (!isEmail(email)) throw bad("a valid email is required");
    const accepted = () => c.body(null, 202);
    if (!(await allow(db(c), "forgot:" + email, 3, 3600)) || !(await allow(db(c), "forgot-ip:" + clientIP(c), 20, 3600))) {
      return accepted();
    }
    const token = randomToken();
    let u: users.User;
    try {
      u = await users.createPasswordReset(db(c), email, await sha256Hex(token), new Date(Date.now() + RESET_TTL_MS).toISOString());
    } catch (e) {
      if (e instanceof NotFound) return accepted();
      throw e;
    }
    const link = `${c.env.WEB_BASE_URL}/reset-password?token=${encodeURIComponent(token)}`;
    later(c, sendMail(c.env, resetEmail(c.env, u.email, u.display_name, link)));
    return accepted();
  });

  app.post("/v1/auth/reset", async (c) => {
    const inp = await body<{ token?: string; password?: string }>(c, ["token", "password"]);
    if (!validPassword(inp.password)) throw bad("password must be 8-72 characters");
    const hash = await hashPassword(inp.password);
    let u: users.User;
    try {
      u = await users.resetPassword(db(c), await sha256Hex(inp.token ?? ""), hash, new Date().toISOString());
    } catch (e) {
      if (e instanceof NotFound) throw new ApiError(400, "invalid_token", "this reset link is invalid or has expired");
      throw e;
    }
    later(c, sendMail(c.env, passwordChangedEmail(c.env, u.email, u.display_name)));
    return issue(c, 200, u);
  });

  app.get("/v1/me", authed, async (c) => c.json(await about("user", () => users.userByID(db(c), uid(c)))));

  app.patch("/v1/me", authed, async (c) => {
    const inp = await body<{
      display_name?: string;
      handle?: string;
      bio?: string;
      topics?: string[];
      timezone?: string;
      daily_goal?: number;
      notify?: Record<string, boolean>;
    }>(c, ["display_name", "handle", "bio", "topics", "timezone", "daily_goal", "notify"]);
    const up: users.UserUpdate = {};
    if (inp.display_name != null) {
      const n = String(inp.display_name).trim();
      if (!n || runeLen(n) > 60) throw bad("display_name must be 1-60 characters");
      up.display_name = n;
    }
    if (inp.handle != null) {
      const h = String(inp.handle).trim().replace(/^@/, "").toLowerCase();
      if (!users.HANDLE_RE.test(h)) throw bad("handle must be 3-30 letters, digits or underscores");
      up.handle = h;
    }
    if (inp.bio != null) {
      const b = String(inp.bio).trim();
      if (runeLen(b) > 300) throw bad("bio must be at most 300 characters");
      up.bio = b;
    }
    if (inp.topics != null) {
      if (!Array.isArray(inp.topics)) throw bad("topics must be a list");
      for (const t of inp.topics) if (!isTopic(t)) throw bad("unknown topic " + t);
      up.topics = [...inp.topics];
    }
    if (inp.timezone != null) {
      if (!isTimezone(inp.timezone)) throw bad("timezone must be an IANA name like Europe/London");
      up.timezone = inp.timezone;
    }
    if (inp.daily_goal != null) {
      if (!Number.isInteger(inp.daily_goal) || inp.daily_goal < 1 || inp.daily_goal > 50) throw bad("daily_goal must be 1-50");
      up.daily_goal = inp.daily_goal;
    }
    if (inp.notify != null) {
      for (const k of Object.keys(inp.notify)) if (!users.NOTIFY_KINDS.includes(k)) throw bad("unknown notification setting " + k);
      up.notify = inp.notify;
    }
    let u: users.User;
    try {
      u = await about("user", () => users.updateUser(db(c), uid(c), up));
    } catch (e) {
      if (e instanceof users.HandleTaken) throw new ApiError(409, "handle_taken", "that handle is taken");
      throw e;
    }
    await del(`daily:${today()}:${u.id}`);
    return c.json(u);
  });

  app.delete("/v1/me", authed, async (c) => {
    await about("user", () => users.deleteUser(db(c), uid(c)));
    return noContent(c);
  });

  app.get("/v1/me/streak", authed, async (c) => c.json(await about("streak", () => users.streakOf(db(c), uid(c), new Date()))));

  app.get("/v1/me/referrals", authed, async (c) => {
    const r = await about("referrals", () => users.referrals(db(c), uid(c)));
    return c.json({
      code: r.code,
      invited: r.invited,
      rewarded: r.rewarded,
      link: `${c.env.WEB_BASE_URL}/join?ref=${encodeURIComponent(r.code)}`,
      reward_days: users.REFERRAL_REWARD_DAYS,
    });
  });

  // --- blocks ---

  app.get("/v1/me/blocks", authed, async (c) => c.json({ blocks: await social.blocks(db(c), uid(c)) }));

  const applyBlock = async (c: any, kind: string) => {
    try {
      await about("user", () => social.setBlock(db(c), uid(c), c.req.param("userId"), kind));
    } catch (e) {
      if (e instanceof ApiError && e.code === "conflict") throw bad("you can't block yourself");
      throw e;
    }
    return noContent(c);
  };
  app.put("/v1/blocks/:userId", authed, async (c) => {
    const inp = await body<{ kind?: string }>(c, ["kind"]);
    if (inp.kind !== "block" && inp.kind !== "mute") throw bad("kind must be block or mute");
    return applyBlock(c, inp.kind);
  });
  app.delete("/v1/blocks/:userId", authed, (c) => applyBlock(c, ""));

  // --- notifications and devices ---

  app.get("/v1/notifications", authed, async (c) => {
    const { list, unread } = await social.notifications(db(c), uid(c), intParam(c, "limit", 50, 1, 100));
    return c.json({ notifications: list, unread });
  });

  app.post("/v1/notifications/read", authed, async (c) => {
    const inp = await optionalBody<{ ids?: string[] }>(c, ["ids"]);
    await social.markNotificationsRead(db(c), uid(c), inp.ids ?? [], new Date().toISOString());
    return noContent(c);
  });

  app.post("/v1/devices", authed, async (c) => {
    const inp = await body<{ platform?: string; token?: string }>(c, ["platform", "token"]);
    if (!["ios", "android", "web"].includes(inp.platform ?? "")) throw bad("platform must be ios, android or web");
    if (!inp.token || inp.token.length > 4096) throw bad("token is required");
    await social.registerDevice(db(c), uid(c), inp.platform!, inp.token);
    return noContent(c);
  });

  app.delete("/v1/devices/:token", authed, async (c) => {
    await social.removeDevice(db(c), uid(c), c.req.param("token"));
    return noContent(c);
  });
}
