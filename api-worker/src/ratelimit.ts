// Fixed-window rate limits stored in D1 (the Go API used Redis for these).
import type { Db } from "./db";

/** Counts one hit on key and reports whether it is within `limit` per `windowS` seconds. */
export async function allow(db: Db, key: string, limit: number, windowS: number): Promise<boolean> {
  const now = Math.floor(Date.now() / 1000);
  const r = await db.first<{ count: number }>(
    `INSERT INTO rate_limits (key, count, expires_at) VALUES (?1, 1, ?2)
     ON CONFLICT (key) DO UPDATE SET
       count = CASE WHEN rate_limits.expires_at <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
       expires_at = CASE WHEN rate_limits.expires_at <= ?3 THEN ?2 ELSE rate_limits.expires_at END
     RETURNING count`,
    key,
    now + windowS,
    now,
  );
  return (r?.count ?? 1) <= limit;
}

/** Deletes expired counters (run from the cron trigger). */
export async function sweep(db: Db) {
  await db.run(`DELETE FROM rate_limits WHERE expires_at <= ?1`, Math.floor(Date.now() / 1000));
}
