// Thin helpers over D1. SQL uses ?1, ?2 … numbered parameters.

export type Row = Record<string, any>;
export type Param = string | number | null | boolean | undefined;

const fix = (ps: Param[]) => ps.map((p) => (p === undefined ? null : typeof p === "boolean" ? (p ? 1 : 0) : p));

export class Db {
  constructor(public d1: D1Database) {}

  prep(sql: string, ...ps: Param[]): D1PreparedStatement {
    return this.d1.prepare(sql).bind(...fix(ps));
  }

  async all<T = Row>(sql: string, ...ps: Param[]): Promise<T[]> {
    const r = await this.prep(sql, ...ps).all<T>();
    return r.results ?? [];
  }

  async first<T = Row>(sql: string, ...ps: Param[]): Promise<T | null> {
    return (await this.prep(sql, ...ps).first<T>()) ?? null;
  }

  async value<T = any>(sql: string, ...ps: Param[]): Promise<T | null> {
    const r = await this.prep(sql, ...ps).raw<any[]>();
    return r.length ? (r[0][0] as T) : null;
  }

  /** Runs a write and returns how many rows it changed. */
  async run(sql: string, ...ps: Param[]): Promise<number> {
    const r = await this.prep(sql, ...ps).run();
    return r.meta.changes ?? 0;
  }

  /** Runs statements atomically (D1 batches are transactions); returns each one's changes. */
  async batch(stmts: D1PreparedStatement[]): Promise<D1Result[]> {
    if (stmts.length === 0) return [];
    return this.d1.batch(stmts);
  }
}

/** True when err is a UNIQUE / PRIMARY KEY violation, optionally on a named column or index. */
export function isUnique(err: unknown, what?: string): boolean {
  const m = String((err as Error)?.message ?? err);
  if (!/UNIQUE constraint failed|PRIMARY KEY/.test(m)) return false;
  return what ? m.includes(what) : true;
}

export const nowISO = (d: Date = new Date()) => d.toISOString();

/** Parses a JSON TEXT column, falling back when it is empty or broken. */
export function j<T>(v: unknown, fallback: T): T {
  if (v === null || v === undefined || v === "") return fallback;
  if (typeof v !== "string") return v as T;
  try {
    return JSON.parse(v) as T;
  } catch {
    return fallback;
  }
}

/** A "?1 IN (SELECT value FROM json_each(?n))"-ready list parameter. */
export const list = (xs: string[]) => JSON.stringify(xs);

/** A whole-number hash of a string, for daily shuffles (FNV-1a, 31 bits). */
export function seed(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % 2147483647;
}

/**
 * SQL for a stable pseudo-random order that changes with the seed parameter:
 * mixes the row's fixed shuffle number with a per-day/per-user seed.
 */
export const shuffleBy = (col: string, seedParam: string) =>
  `((((${col} | ${seedParam}) - (${col} & ${seedParam})) * 2654435761) % 2147483629)`; // (col XOR seed) * K mod P
