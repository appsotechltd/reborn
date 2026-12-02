// Builds the meaning-search index: embeds every library card that has no embedding yet
// (embedding_model IS NULL, which the seed sets again when a card's text changes) with
// Workers AI and stores the vectors in Vectorize, tagged with the card's topic.
//   CLOUDFLARE_API_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... node scripts/embed.mjs
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = join(dirname(fileURLToPath(import.meta.url)), "..");
const conf = JSON.parse(
  readFileSync(join(here, "wrangler.jsonc"), "utf8")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/,(\s*[}\]])/g, "$1"),
);
const token = process.env.CLOUDFLARE_API_TOKEN;
const account = process.env.CLOUDFLARE_ACCOUNT_ID || conf.account_id;
if (!token) throw new Error("set CLOUDFLARE_API_TOKEN");
const dbID = conf.d1_databases[0].database_id;
const index = conf.vectorize[0].index_name;
const model = conf.vars.EMBED_MODEL || "@cf/baai/bge-m3";
const api = `https://api.cloudflare.com/client/v4/accounts/${account}`;

async function call(path, init) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(api + path, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) } });
    const body = await res.json().catch(() => ({}));
    if (res.ok && body.success !== false) return body.result;
    if (attempt >= 5 || (res.status < 500 && res.status !== 429)) throw new Error(`${path}: ${res.status} ${JSON.stringify(body.errors ?? body)}`);
    await new Promise((r) => setTimeout(r, attempt * 2000));
  }
}
const sql = async (q, params = []) =>
  (await call(`/d1/database/${dbID}/query`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sql: q, params }) }))[0]
    .results;

const embedText = (c) =>
  [c.title, c.body, "Apply it: " + c.apply_it, "Tags: " + JSON.parse(c.tags).join(", "), "Source: " + c.source_title].join("\n");

const todo = await sql(
  `SELECT c.id, c.topic, c.title, c.body, c.apply_it, c.tags, s.title AS source_title FROM cards c JOIN sources s ON s.id = c.source_id
   WHERE c.author_id IS NULL AND c.status = 'published' AND (c.embedding_model IS NULL OR c.embedding_model <> ?1) ORDER BY c.id`,
  [model],
);
console.log(`${todo.length} cards to embed with ${model}`);
const BATCH = 50;
for (let i = 0; i < todo.length; i += BATCH) {
  const batch = todo.slice(i, i + BATCH);
  const out = await call(`/ai/run/${model}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: batch.map(embedText) }),
  });
  const ndjson = batch.map((c, k) => JSON.stringify({ id: c.id, values: out.data[k], metadata: { topic: c.topic } })).join("\n");
  await call(`/vectorize/v2/indexes/${index}/upsert`, { method: "POST", headers: { "Content-Type": "application/x-ndjson" }, body: ndjson });
  await sql(`UPDATE cards SET embedding_model = ?1 WHERE id IN (SELECT value FROM json_each(?2))`, [model, JSON.stringify(batch.map((c) => c.id))]);
  console.log(`embedded ${Math.min(i + BATCH, todo.length)} / ${todo.length}`);
}
