// Bundles the media manifests in content/ into src/generated/media.json, the
// form the Worker reads. Paths are R2 keys; the Worker puts MEDIA_BASE_URL in front.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const read = (p) => (existsSync(join(root, p)) ? JSON.parse(readFileSync(join(root, p), "utf8")) : null);

const out = { explainers: {}, audio: {}, images: {}, posts: {} };

const ex = read("content/explainers/out/manifest.json");
for (const [id, e] of Object.entries(ex?.explainers ?? {})) {
  if (!e.video) continue;
  const key = (n) => (n ? "explainers/" + basename(n) : "");
  const x = {
    kind: e.kind || "animated",
    video: key(e.video),
    poster: key(e.poster),
    captions: key(e.captions),
    duration_s: e.duration_s ?? 0,
    width: e.width ?? 0,
    height: e.height ?? 0,
    narrated: !!e.narrated,
  };
  if (e.landscape?.video) {
    x.landscape = { video: key(e.landscape.video), poster: key(e.landscape.poster), width: e.landscape.width, height: e.landscape.height };
  }
  out.explainers[id] = x;
}

const au = read("content/audio/out/manifest.json");
for (const [id, a] of Object.entries(au?.cards ?? {})) {
  if (!a.file) continue;
  out.audio[id] = [ "audio/" + basename(a.file), a.duration_s ?? 0, a.voice ?? "" ];
}

const im = read("content/images/manifest.json");
for (const [id, e] of Object.entries(im?.cards ?? {})) {
  if (!e.file) continue;
  const x = { file: e.file, type: e.type ?? "", caption: e.caption ?? "" };
  for (const k of ["full", "still", "basis", "source", "credit"]) if (e[k]) x[k] = e[k];
  out.images[id] = x;
}

const po = read("content/images/posts.json");
for (const [id, e] of Object.entries(po?.cards ?? {})) {
  if (!e.file) continue;
  out.posts[id] = { file: e.file, width: e.width ?? 0, height: e.height ?? 0, alt: e.alt ?? "" };
}

mkdirSync(join(root, "api-worker/src/generated"), { recursive: true });
writeFileSync(join(root, "api-worker/src/generated/media.json"), JSON.stringify(out));
console.log(
  `media: ${Object.keys(out.explainers).length} explainers, ${Object.keys(out.audio).length} audio, ` +
    `${Object.keys(out.images).length} images, ${Object.keys(out.posts).length} posts`,
);
