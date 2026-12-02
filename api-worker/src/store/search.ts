// Search: keyword search (SQLite FTS5) merged with meaning search (Vectorize)
// by reciprocal rank fusion, as the Postgres version did with tsvector + pgvector.
import { Db } from "../db";
import type { Env } from "../env";
import { getCards } from "./library";

export const EMBED_MODEL_DEFAULT = "@cf/baai/bge-m3";

/** Turns free text into an FTS5 query where any word matches. */
export function ftsQuery(q: string): string {
  const words = q
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1)
    .slice(0, 20);
  return [...new Set(words)].map((w) => `"${w}"`).join(" OR ");
}

async function keywordIDs(db: Db, q: string, topic: string, limit: number): Promise<string[]> {
  const fq = ftsQuery(q);
  const rows = await db.all<{ id: string }>(
    `SELECT c.id, max(score) AS best FROM (
       SELECT c.id, -bm25(cards_fts, 10.0, 4.0, 2.0, 1.0) AS score
       FROM cards_fts JOIN cards c ON c.rowid = cards_fts.rowid
       WHERE ?1 <> '' AND cards_fts MATCH ?1
       UNION ALL
       SELECT c.id, 0 FROM cards c WHERE instr(lower(c.title), lower(?2)) > 0
         OR EXISTS (SELECT 1 FROM json_each(c.tags) WHERE value = ?2)
     ) m JOIN cards c ON c.id = m.id
     WHERE c.status = 'published' AND c.author_id IS NULL AND (?3 = '' OR c.topic = ?3)
     GROUP BY c.id ORDER BY best DESC, c.id LIMIT ?4`,
    fq,
    q,
    topic,
    limit,
  );
  return rows.map((r) => r.id);
}

/** Embeds texts with Workers AI. */
export async function embed(env: Env, texts: string[]): Promise<number[][]> {
  if (!env.AI) return [];
  const out = (await env.AI.run((env.EMBED_MODEL || EMBED_MODEL_DEFAULT) as any, { text: texts })) as { data?: number[][] };
  return out.data ?? [];
}

async function vectorIDs(env: Env, q: string, topic: string, limit: number): Promise<string[]> {
  if (!env.VECTORS || !env.AI) return [];
  const [vec] = await embed(env, [q]);
  if (!vec) return [];
  const res = await env.VECTORS.query(vec, { topK: Math.min(limit, 50), filter: topic ? { topic } : undefined });
  return res.matches.map((m) => m.id);
}

/** Merges ranked id lists with reciprocal rank fusion (k = 60). */
export function fuse(lists: string[][], limit: number): string[] {
  const score = new Map<string, number>();
  const first = new Map<string, number>();
  for (const l of lists) {
    l.forEach((id, rank) => {
      score.set(id, (score.get(id) ?? 0) + 1 / (60 + rank + 1));
      if (!first.has(id)) first.set(id, first.size);
    });
  }
  return [...score.keys()]
    .sort((a, b) => score.get(b)! - score.get(a)! || first.get(a)! - first.get(b)!)
    .slice(0, limit);
}

export async function search(env: Env, db: Db, q: string, topic: string, limit: number) {
  const pool = limit * 3;
  const [kw, sem] = await Promise.all([
    keywordIDs(db, q, topic, pool),
    vectorIDs(env, q, topic, pool).catch((e) => {
      console.warn("vector search failed", String(e));
      return [] as string[];
    }),
  ]);
  const ids = fuse(sem.length ? [kw, sem] : [kw], limit);
  return ids.length ? getCards(db, ids) : [];
}

/** What gets embedded for a card. */
export const embedText = (title: string, body: string, applyIt: string, tags: string[], sourceTitle: string) =>
  [title, body, "Apply it: " + applyIt, "Tags: " + tags.join(", "), "Source: " + sourceTitle].join("\n");
