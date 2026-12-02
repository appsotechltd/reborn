import type { Context } from "hono";
import type { AppEnv } from "./env";

/** An error the API answers with {"error":{"code","message"}}. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export const bad = (msg: string) => new ApiError(400, "bad_request", msg);
export const notFound = (what: string) => new ApiError(404, "not_found", what + " not found");
export const conflict = (what: string) => new ApiError(409, "conflict", what + " conflicts with an existing one");

/** Store-level "row doesn't exist or isn't visible"; routes turn it into a 404 naming the thing. */
export class NotFound extends Error {}
/** Store-level unique-constraint clash. */
export class Conflict extends Error {}
/** A member reached the most they can keep. */
export class LimitReached extends Error {}
/** The other person blocked the user. */
export class Blocked extends Error {}

/** Runs fn and maps store errors to API errors about `what`. */
export async function about<T>(what: string, fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof NotFound) throw notFound(what);
    if (e instanceof Conflict) throw conflict(what);
    throw e;
  }
}

export type Ctx = Context<AppEnv>;

export const uid = (c: Ctx): string => c.get("uid") ?? "";

export function noContent(c: Ctx) {
  return c.body(null, 204);
}

/** Reads a JSON object body (at most 1 MB). Unknown fields are rejected like the Go API did. */
export async function body<T extends object>(c: Ctx, allowed?: string[]): Promise<T> {
  const text = await c.req.text();
  if (text.length > 1 << 20) throw bad("invalid JSON body: too large");
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch (e) {
    throw bad("invalid JSON body: " + (e as Error).message);
  }
  if (typeof v !== "object" || v === null || Array.isArray(v)) throw bad("invalid JSON body: expected an object");
  if (allowed) {
    for (const k of Object.keys(v)) {
      if (!allowed.includes(k)) throw bad(`invalid JSON body: json: unknown field "${k}"`);
    }
  }
  return v as T;
}

/** Like body() but an empty request body is an empty object. */
export async function optionalBody<T extends object>(c: Ctx, allowed?: string[]): Promise<T> {
  const len = c.req.header("content-length");
  if (len === "0") return {} as T;
  const text = await c.req.raw.clone().text();
  if (text.trim() === "") return {} as T;
  return body<T>(c, allowed);
}

export function intParam(c: Ctx, name: string, def: number, lo: number, hi: number): number {
  const raw = c.req.query(name);
  if (raw === undefined || !/^[+-]?\d+$/.test(raw.trim())) return def;
  return Math.max(lo, Math.min(hi, parseInt(raw, 10)));
}

/** ?cursor= as an offset. */
export function offsetCursor(c: Ctx): number {
  const cur = c.req.query("cursor");
  if (!cur) return 0;
  if (!/^\d+$/.test(cur)) throw bad("invalid cursor");
  return parseInt(cur, 10);
}

export function nextOffset(n: number, offset: number, limit: number): string | null {
  return n < limit ? null : String(offset + limit);
}

export function splitList(s: string | undefined): string[] {
  return (s ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
}

export const runeLen = (s: string) => [...s].length;

export function truncateRunes(s: string, n: number): string {
  const r = [...s];
  return r.length <= n ? s : r.slice(0, n - 1).join("") + "…";
}

export function clientIP(c: Ctx): string {
  return c.req.header("cf-connecting-ip") ?? c.req.header("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

const emailRE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[^\s@<>()",;:]+$/;
export const isEmail = (s: string) => emailRE.test(s.trim());

export function isTimezone(tz: string): boolean {
  if (!tz || tz === "Local") return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
