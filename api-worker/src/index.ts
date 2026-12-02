// Reborn API on Cloudflare Workers: the same endpoints and JSON as the Go API, on D1.
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import type { AppEnv, Env } from "./env";
import { ApiError, NotFound, splitList, uid } from "./http";
import { db } from "./app";
import { verifyToken } from "./auth";
import { setMediaBase } from "./media";
import { sweep } from "./ratelimit";
import { Db } from "./db";
import { userByID } from "./store/users";
import { libraryRoutes } from "./routes/library";
import { userRoutes } from "./routes/users";
import { socialRoutes } from "./routes/social";
import { learningRoutes } from "./routes/learning";
import { memberRoutes } from "./routes/members";
import { commerceRoutes } from "./routes/commerce";
import { circleRoutes } from "./routes/circles";

const errorBody = (code: string, message: string) => ({ error: { code, message } });

export const app = new Hono<AppEnv>();

app.onError((err, c) => {
  if (err instanceof ApiError) return c.json(errorBody(err.code, err.message), err.status as any);
  if (err instanceof NotFound) return c.json(errorBody("not_found", "not found"), 404);
  console.error("request failed", c.req.method, c.req.path, String(err), (err as Error)?.stack ?? "");
  return c.json(errorBody("internal", "something went wrong"), 500);
});

app.notFound((c) => c.json(errorBody("not_found", "no such endpoint"), 404));

// CORS for the allowed origins (CORS_ORIGINS, comma-separated; "*" allows any).
app.use("*", async (c, next) => {
  setMediaBase(c.env.MEDIA_BASE_URL);
  const origin = c.req.header("Origin");
  const allowed = splitList(c.env.CORS_ORIGINS);
  const ok = !!origin && allowed.some((a) => a === "*" || a === origin);
  if (c.req.method === "OPTIONS") {
    const h = new Headers();
    if (ok) setCors(h, origin!);
    return new Response(null, { status: 204, headers: h });
  }
  await next();
  if (ok) setCors(c.res.headers, origin!);
});

function setCors(h: Headers, origin: string) {
  h.set("Access-Control-Allow-Origin", origin);
  h.set("Vary", "Origin");
  h.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  h.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  h.set("Access-Control-Max-Age", "600");
}

// Reads a Bearer token if there is one; a bad token is an error rather than a silent sign-out.
app.use("*", async (c, next) => {
  const h = c.req.header("Authorization") ?? "";
  if (h.startsWith("Bearer ")) {
    const id = await verifyToken(c.env.JWT_SECRET, h.slice(7).trim());
    if (!id) throw new ApiError(401, "unauthorized", "invalid or expired token");
    c.set("uid", id);
  }
  await next();
});

const authed = createMiddleware<AppEnv>(async (c, next) => {
  if (!uid(c)) throw new ApiError(401, "unauthorized", "sign in required");
  await next();
});

const moderator = createMiddleware<AppEnv>(async (c, next) => {
  if (!uid(c)) throw new ApiError(401, "unauthorized", "sign in required");
  let u;
  try {
    u = await userByID(db(c), uid(c));
  } catch (e) {
    if (e instanceof NotFound) throw new ApiError(404, "not_found", "user not found");
    throw e;
  }
  if (u.role !== "moderator") throw new ApiError(403, "forbidden", "moderators only");
  await next();
});

app.get("/healthz", async (c) => {
  try {
    await db(c).value(`SELECT 1`);
  } catch {
    return c.json(errorBody("db_unavailable", "database is unreachable"), 503);
  }
  return c.json({ status: "ok" });
});

// Order matters where paths overlap: fixed paths are registered before ones with parameters.
commerceRoutes(app, authed, moderator);
userRoutes(app, authed);
memberRoutes(app, authed, moderator);
learningRoutes(app, authed, moderator);
socialRoutes(app, authed, moderator);
circleRoutes(app, authed);
libraryRoutes(app, authed);

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(sweep(new Db(env.DB)));
  },
} satisfies ExportedHandler<Env>;
