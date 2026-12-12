// Videos, audio and pictures of library cards, from the manifests bundled at build time.
import manifest from "./generated/media.json";
import { voiceName } from "./content";

type ExplainerEntry = {
  kind: string;
  video: string;
  poster: string;
  captions: string;
  duration_s: number;
  width: number;
  height: number;
  narrated: boolean;
  landscape?: { video: string; poster: string; width: number; height: number };
};
type ImageEntry = { file: string; full?: string; still?: string; type: string; caption: string; basis?: string; source?: string; credit?: string };
type PostEntry = { file: string; width: number; height: number; alt: string };

const M = manifest as unknown as {
  explainers: Record<string, ExplainerEntry>;
  audio: Record<string, [string, number, string]>;
  images: Record<string, ImageEntry>;
  posts: Record<string, PostEntry>;
};

let base = "";
/** Sets the public media base URL (MEDIA_BASE_URL). */
export function setMediaBase(u: string) {
  base = u.replace(/\/+$/, "");
}
export const mediaURL = (key: string) => (key ? `${base}/${key.replace(/^\/+/, "")}` : "");

export function explainerFor(id: string) {
  const e = M.explainers[id];
  if (!e) return undefined;
  const x: Record<string, unknown> = {
    kind: e.kind,
    video_url: mediaURL(e.video),
    poster_url: mediaURL(e.poster),
    duration_s: e.duration_s,
    width: e.width,
    height: e.height,
    narrated: e.narrated,
  };
  if (e.captions) x.captions_url = mediaURL(e.captions);
  if (e.landscape) {
    x.landscape = { video_url: mediaURL(e.landscape.video), poster_url: mediaURL(e.landscape.poster), width: e.landscape.width, height: e.landscape.height };
  }
  return x;
}

export function audioFor(id: string) {
  const a = M.audio[id];
  if (!a) return undefined;
  return { url: mediaURL(a[0]), duration_s: a[1], voice: a[2], voice_name: voiceName(a[2]) || a[2] };
}

export function imageFor(id: string) {
  const e = M.images[id];
  if (!e) return undefined;
  const x: Record<string, unknown> = { url: mediaURL(e.file), type: e.type, caption: e.caption };
  if (e.full) x.full_url = mediaURL(e.full);
  if (e.still) x.still_url = mediaURL(e.still);
  if (e.basis) x.basis = e.basis;
  if (e.source) x.source = e.source;
  if (e.credit) x.credit = e.credit;
  return x;
}

export function postImageFor(id: string) {
  const e = M.posts[id];
  if (!e) return undefined;
  return { url: mediaURL(e.file), width: e.width, height: e.height, alt: e.alt };
}

/** Explainer videos per source id. */
let videoCountCache: Map<string, number> | null = null;
export function videoCounts(): Map<string, number> {
  if (!videoCountCache) {
    videoCountCache = new Map();
    for (const id of Object.keys(M.explainers)) {
      const i = id.lastIndexOf("--");
      if (i > 0) videoCountCache.set(id.slice(0, i), (videoCountCache.get(id.slice(0, i)) ?? 0) + 1);
    }
  }
  return videoCountCache;
}

export const hasExplainer = (id: string) => id in M.explainers;
export const explainerIDs = () => Object.keys(M.explainers);
export const imageIDs = () => [...new Set([...Object.keys(M.images), ...Object.keys(M.posts)])];
export const allMedia = M;
