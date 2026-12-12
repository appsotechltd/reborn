// Copies media that the manifests name but the live bucket lacks from the upload bucket
// (STAGING_MEDIA_URL, where `reborn media-upload` puts new files) into R2 reborn-media,
// which media.iamreborn.app serves. Run after build:media; needs wrangler's Cloudflare login.
// DRY_RUN=1 only lists what is missing.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const live = process.env.LIVE_MEDIA_URL || "https://media.iamreborn.app";
const staging = process.env.STAGING_MEDIA_URL || "https://pub-4db332244cac498b85be80bcd4879ade.r2.dev";
const bucket = process.env.MEDIA_BUCKET || "reborn-media";
const media = JSON.parse(readFileSync(join(here, "../src/generated/media.json"), "utf8"));

const keys = new Set();
for (const e of Object.values(media.explainers)) {
  for (const k of [e.video, e.poster, e.landscape?.video, e.landscape?.poster]) if (k) keys.add(k);
}
for (const a of Object.values(media.audio)) keys.add(a[0]);
for (const e of Object.values(media.images)) for (const k of [e.file, e.full]) if (k) keys.add(k);
for (const e of Object.values(media.posts)) keys.add(e.file);

const types = { mp4: "video/mp4", jpg: "image/jpeg", png: "image/png", webp: "image/webp", mp3: "audio/mpeg" };
const missing = [];
const list = [...keys];
let i = 0;
async function check() {
  while (i < list.length) {
    const key = list[i++];
    for (let attempt = 0; ; attempt++) {
      try {
        const r = await fetch(`${live}/${key}`, { method: "HEAD" });
        if (r.status === 404) missing.push(key);
        break;
      } catch (err) {
        if (attempt >= 2) { console.warn(`could not check ${key}: ${err.message}`); break; }
      }
    }
  }
}
await Promise.all(Array.from({ length: 32 }, check));
console.log(`media: ${keys.size} files named, ${missing.length} missing from ${live}`);

if (process.env.DRY_RUN) { for (const k of missing) console.log(`missing ${k}`); process.exit(0); }

const dir = mkdtempSync(join(tmpdir(), "media-"));
let copied = 0;
const failed = [];
for (const key of missing) {
  const r = await fetch(`${staging}/${key}`);
  if (!r.ok) { failed.push(`${key} (not in staging: ${r.status})`); continue; }
  const file = join(dir, "f");
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  const ext = key.split(".").pop().toLowerCase();
  try {
    execFileSync("npx", ["wrangler", "r2", "object", "put", `${bucket}/${key}`, "--remote", "--file", file,
      ...(types[ext] ? ["--content-type", types[ext]] : [])], { stdio: ["ignore", "ignore", "inherit"] });
    copied++;
    console.log(`copied ${key}`);
  } catch {
    failed.push(`${key} (upload failed)`);
  }
}
rmSync(dir, { recursive: true, force: true });
console.log(`media: copied ${copied}, failed ${failed.length}`);
for (const f of failed) console.warn(`  ${f}`);
if (failed.length) process.exitCode = 1;
