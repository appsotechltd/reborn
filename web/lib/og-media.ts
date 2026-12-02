import { getCloudflareContext } from "@opennextjs/cloudflare";
import { mediaUrl } from "./config";
import type { PreviewMedia } from "./preview-media";

// The parts of the Cloudflare Images binding used here (see @cloudflare/workers-types).
type Transform = { width?: number; height?: number; fit?: "cover" | "contain"; gravity?: "auto"; blur?: number; brightness?: number };
interface ImageTransformationResult {
  image(): ReadableStream<Uint8Array>;
}
interface ImageTransformer {
  transform(t: Transform): ImageTransformer;
  draw(image: ImageTransformer, options: { left?: number; top?: number }): ImageTransformer;
  output(o: { format: "image/jpeg"; quality?: number }): Promise<ImageTransformationResult>;
}
interface ImagesBinding {
  info(stream: ReadableStream<Uint8Array>): Promise<{ width: number; height: number } | { format: string }>;
  input(stream: ReadableStream<Uint8Array>): ImageTransformer;
}

const W = 1200;
const H = 630;

/** The Cloudflare Images binding (wrangler.jsonc "images"); absent in `next dev` and tests. */
async function imagesBinding(): Promise<ImagesBinding | null> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    return (env as unknown as { IMAGES?: ImagesBinding }).IMAGES ?? null;
  } catch {
    return null;
  }
}

const bodyOf = (bytes: ArrayBuffer) => new Blob([bytes]).stream() as ReadableStream<Uint8Array>;

/**
 * Fetches [media] and fits it to a 1200x630 JPEG (small enough for WhatsApp). Pictures close to
 * the preview's shape are cropped to fill it; tall or square ones (image posts, tall posters)
 * sit whole over a dimmed, blurred copy of themselves so their words are not cut off.
 * Null when the picture can't be fetched or read, so the caller falls back to the text preview.
 */
export async function mediaPreviewImage(media: PreviewMedia): Promise<Response | null> {
  try {
    const images = await imagesBinding();
    if (!images) return null;
    // R2 sends no CORS headers, which only matters in browsers; this runs on the server.
    const res = await fetch(mediaUrl(media.url), { signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) return null;
    const input = await res.arrayBuffer();
    const info = await images.info(bodyOf(input));
    const w = "width" in info ? info.width : W;
    const h = "height" in info ? info.height : H;
    let out: ImageTransformationResult;
    if (w / h >= 1.3) {
      out = await images
        .input(bodyOf(input))
        .transform({ width: W, height: H, fit: "cover", gravity: "auto" })
        .output({ format: "image/jpeg", quality: 82 });
    } else {
      const scale = Math.min(W / w, H / h);
      const fw = Math.round(w * scale);
      const fh = Math.round(h * scale);
      const front = images.input(bodyOf(input)).transform({ width: fw, height: fh, fit: "contain" });
      out = await images
        .input(bodyOf(input))
        .transform({ width: W, height: H, fit: "cover", blur: 36, brightness: 0.55 })
        .draw(front, { left: Math.round((W - fw) / 2), top: Math.round((H - fh) / 2) })
        .output({ format: "image/jpeg", quality: 82 });
    }
    return new Response(out.image(), {
      headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch {
    return null;
  }
}

/** Re-encodes a drawn (PNG) preview as JPEG, so every preview of a route has one type. */
export async function asJpeg(image: Response): Promise<Response> {
  const cacheControl = image.headers.get("cache-control") ?? "public, max-age=600";
  const images = await imagesBinding();
  if (!images) return image;
  const png = await image.arrayBuffer();
  try {
    const out = await images.input(bodyOf(png)).output({ format: "image/jpeg", quality: 90 });
    return new Response(out.image(), { headers: { "content-type": "image/jpeg", "cache-control": cacheControl } });
  } catch {
    return new Response(png, { headers: { "content-type": "image/png", "cache-control": cacheControl } });
  }
}
