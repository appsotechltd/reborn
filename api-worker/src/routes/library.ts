// Library, timeline, summaries and discovery routes.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, bad, body, intParam, nextOffset, noContent, notFound, offsetCursor, splitList, uid } from "../http";
import { db, recordActivity, requireTopic, today, userTopics } from "../app";
import { cached } from "../cache";
import * as lib from "../store/library";
import * as posts from "../store/posts";
import * as sums from "../store/summaries";
import { search } from "../store/search";
import { circles } from "../store/circles";
import { getPublicStash, publicStashes } from "../store/learning";
import { profileByHandle } from "../store/social";
import { audioFor, explainerFor, imageFor, mediaURL, postImageFor } from "../media";
import { TOPICS } from "../content";

export const SUMMARY_EVERY = 6;

/** Puts a summary before every SUMMARY_EVERY-th card post, counting from the start of the timeline. */
export function weave(ps: posts.Post[], offset: number, summaryAt: (k: number) => sums.Summary | undefined) {
  const out: unknown[] = [];
  ps.forEach((p, i) => {
    const pos = offset + i;
    if (pos > 0 && pos % SUMMARY_EVERY === 0) {
      const sm = summaryAt(pos / SUMMARY_EVERY - 1);
      if (sm) out.push({ id: "summary:" + sm.id, kind: "summary", summary: sm });
    }
    out.push(p);
  });
  return out;
}

function parseTimelineCursor(cur: string | undefined): [Date, number] {
  if (!cur) return [new Date(), 0];
  const m = /^(\d+)-(\d+)$/.exec(cur);
  if (!m) throw bad("invalid cursor");
  return [new Date(parseInt(m[1], 10) * 1000), parseInt(m[2], 10)];
}

/** The share copy of a media file (`<name>-share.mp4`, which ends on the Reborn closing frame), if there is one. */
const shareCopy = (src: string) => src.replace(/\.mp4$/, "-share.mp4");

/**
 * Hides a LAME/ffmpeg "Info"/"Xing" header in the first frame of [mp3], so players count the
 * frames that follow (an appended outro) instead of trusting the header's frame count.
 */
export function unlockMp3Length(mp3: Uint8Array) {
  let off = 0;
  if (mp3[0] === 0x49 && mp3[1] === 0x44 && mp3[2] === 0x33) {
    off = 10 + ((mp3[6] << 21) | (mp3[7] << 14) | (mp3[8] << 7) | mp3[9]);
  }
  const end = Math.min(mp3.length - 4, off + 200);
  for (let i = off; i < end; i++) {
    const tag = String.fromCharCode(mp3[i], mp3[i + 1], mp3[i + 2], mp3[i + 3]);
    if (tag === "Info" || tag === "Xing") {
      mp3.fill(0, i, i + 4);
      break;
    }
  }
  return mp3;
}

async function proxyMedia(src: string, contentType: string, fileName: string, fallback?: string) {
  let res = await fetch(src);
  if (!res.ok && fallback) res = await fetch(fallback);
  if (!res.ok) throw new ApiError(502, "upstream", `the media store answered ${res.status}`);
  const h = new Headers({
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${fileName}"`,
    "Cache-Control": "public, max-age=86400",
  });
  const len = res.headers.get("content-length");
  if (len) h.set("Content-Length", len);
  return new Response(res.body, { status: 200, headers: h });
}

export function libraryRoutes(app: Hono<AppEnv>, authed: any) {
  app.get("/v1/topics", async (c) => c.json({ topics: await cached("topics", 300, () => lib.topics(db(c))) }));

  app.get("/v1/feed", async (c) => {
    const topics = await userTopics(c);
    const limit = intParam(c, "limit", 20, 1, 50);
    const offset = offsetCursor(c);
    const cards = await lib.feed(db(c), { userID: uid(c), topics, day: today(), offset, limit });
    return c.json({ cards, next_cursor: cards.length === limit ? String(offset + limit) : null });
  });

  app.get("/v1/daily", async (c) => {
    const day = today();
    const id = uid(c);
    const card = await cached(`daily:${day}:${id}`, 36 * 3600, async () =>
      about("daily idea", async () => lib.dailyCard(db(c), id, await userTopics(c), day)),
    );
    return c.json({ date: day, card });
  });

  app.get("/v1/cards", async (c) => {
    const ids = splitList(c.req.query("ids"));
    if (ids.length === 0 || ids.length > 100) throw bad("ids must list 1-100 card ids");
    return c.json({ cards: await lib.getCards(db(c), ids) });
  });

  app.get("/v1/cards/:id", async (c) => c.json(await about("card", () => lib.getCard(db(c), c.req.param("id")))));

  app.post("/v1/cards/:id/view", authed, async (c) => {
    const isNew = await about("card", () => lib.recordView(db(c), uid(c), c.req.param("id")));
    if (isNew) await recordActivity(c, uid(c), 1);
    return noContent(c);
  });

  app.get("/v1/cards/:id/video", async (c) => {
    const id = c.req.param("id");
    const e = explainerFor(id) as any;
    if (!e) throw new ApiError(404, "not_found", "this card has no video");
    let shape = c.req.query("shape") ?? "";
    let src = e.video_url;
    if (shape === "" || shape === "tall") shape = "tall";
    else if (shape === "wide") {
      if (!e.landscape) throw new ApiError(404, "not_found", "this video has no wide cut yet");
      src = e.landscape.video_url;
    } else throw bad("shape must be tall or wide");
    // The share copy ends on the Reborn closing frame; older videos may not have one yet.
    return proxyMedia(shareCopy(src), "video/mp4", `reborn-${id}-${shape}.mp4`, src);
  });

  app.get("/v1/cards/:id/audio", async (c) => {
    const id = c.req.param("id");
    const a = audioFor(id);
    if (!a) throw new ApiError(404, "not_found", "this card has no audio");
    // The narration, then a short line in the same voice: "Find more ideas like this on Reborn, at iamreborn.app."
    const [main, outro] = await Promise.all([fetch(a.url), fetch(mediaURL(`audio/outro/${a.voice}.mp3`))]);
    if (!main.ok) throw new ApiError(502, "upstream", `the media store answered ${main.status}`);
    const head = { "Content-Type": "audio/mpeg", "Content-Disposition": `attachment; filename="reborn-${id}.mp3"`, "Cache-Control": "public, max-age=86400" };
    if (!outro.ok) return new Response(main.body, { headers: head });
    const body = new Uint8Array(await main.arrayBuffer());
    const tail = new Uint8Array(await outro.arrayBuffer());
    const out = new Uint8Array(body.length + tail.length);
    out.set(unlockMp3Length(body));
    out.set(tail, body.length);
    return new Response(out, { headers: { ...head, "Content-Length": String(out.length) } });
  });

  // The card read aloud over its picture, with its words on screen, as a tall video (content: listen/<id>.mp4).
  app.get("/v1/cards/:id/listen", async (c) => {
    const id = c.req.param("id");
    if (!audioFor(id)) throw new ApiError(404, "not_found", "this card has no audio");
    return proxyMedia(mediaURL(`listen/${id}.mp4`), "video/mp4", `reborn-${id}-listen.mp4`);
  });

  app.get("/v1/cards/:id/picture", async (c) => {
    const id = c.req.param("id");
    const p = postImageFor(id);
    const img = imageFor(id) as any;
    const src: string = p?.url ?? img?.full_url ?? img?.url ?? "";
    if (!src) throw new ApiError(404, "not_found", "this card has no picture");
    let ext = (src.split("?")[0].match(/\.[a-z0-9]+$/i)?.[0] ?? "").toLowerCase();
    let kind = ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp" } as Record<string, string>)[ext];
    if (!kind) [kind, ext] = ["image/jpeg", ".jpg"];
    return proxyMedia(src, kind, `reborn-${id}${ext}`);
  });

  app.get("/v1/sources", async (c) => {
    const topic = requireTopic(c);
    const limit = intParam(c, "limit", 50, 1, 200);
    const offset = offsetCursor(c);
    const list = await lib.sources(db(c), topic, (c.req.query("q") ?? "").trim(), offset, limit);
    return c.json({ sources: list, next_cursor: list.length === limit ? String(offset + limit) : null });
  });

  app.get("/v1/sources/:id", async (c) => {
    const { source, cards } = await about("source", () => lib.sourceCards(db(c), c.req.param("id")));
    const follow = await lib.followStateOf(db(c), "source", source.id, uid(c));
    const summaryID = await sums.sourceSummaryID(db(c), source.id);
    return c.json({ source, cards, follow, summary_id: summaryID || null });
  });

  app.get("/v1/sitemap", async (c) => {
    const { cards, sources } = await lib.sitemap(db(c));
    const summaries = await sums.sitemapSummaries(db(c));
    return c.json({ cards, sources, topics: TOPICS.map((t) => t.slug), summaries });
  });

  app.get("/v1/search", async (c) => {
    const q = (c.req.query("q") ?? "").trim();
    const topic = requireTopic(c);
    if ((q === "" && topic === "") || q.length > 200) throw bad("q must be 1-200 characters, or give a topic");
    const limit = intParam(c, "limit", 20, 1, 50);
    if (q === "") return c.json({ cards: await lib.feed(db(c), { userID: uid(c), topics: [topic], day: today(), limit }) });
    return c.json({ cards: await search(c.env, db(c), q, topic, limit) });
  });

  app.get("/v1/authors", async (c) => {
    const topic = requireTopic(c);
    const limit = intParam(c, "limit", 50, 1, 200);
    const offset = offsetCursor(c);
    const list = await lib.authors(db(c), topic, (c.req.query("q") ?? "").trim(), offset, limit);
    return c.json({ authors: list, next_cursor: list.length === limit ? String(offset + limit) : null });
  });

  app.get("/v1/authors/:name", async (c) => c.json(await about("author", () => lib.author(db(c), c.req.param("name"), uid(c)))));

  // --- summaries and subjects ---

  app.get("/v1/summaries", async (c) => {
    const kind = c.req.query("kind") ?? "";
    if (kind && kind !== "book" && kind !== "topic") throw bad("kind must be book or topic");
    const topic = requireTopic(c);
    const limit = intParam(c, "limit", 20, 1, 50);
    const offset = offsetCursor(c);
    const list = await sums.summaries(db(c), { userID: uid(c), kind, topic, source: c.req.query("source") ?? "", offset, limit });
    return c.json({ summaries: list, next_cursor: nextOffset(list.length, offset, limit) });
  });

  app.get("/v1/summaries/:id", async (c) => c.json(await about("summary", () => sums.getSummary(db(c), c.req.param("id"), uid(c)))));

  app.put("/v1/summaries/:id/progress", authed, async (c) => {
    const inp = await body<{ position?: number; finished?: boolean }>(c, ["position", "finished"]);
    if (typeof inp.position !== "number" || !Number.isInteger(inp.position)) throw bad("position is required");
    try {
      return c.json(
        await about("summary", () => sums.setSummaryProgress(db(c), uid(c), c.req.param("id"), inp.position!, !!inp.finished, new Date().toISOString())),
      );
    } catch (e) {
      if (e instanceof sums.BadPosition) throw bad(e.message);
      throw e;
    }
  });

  app.get("/v1/subjects", async (c) => c.json({ subjects: await sums.subjects(db(c), uid(c), requireTopic(c)) }));
  app.get("/v1/subjects/:id", async (c) => c.json(await about("subject", () => sums.getSubject(db(c), c.req.param("id"), uid(c)))));

  // --- timeline and posts ---

  app.get("/v1/timeline", async (c) => {
    const topics = await userTopics(c);
    const [snapshot, offset] = parseTimelineCursor(c.req.query("cursor"));
    let media = c.req.query("media") ?? "";
    if (media === "all") media = "";
    if (media !== "" && media !== "video" && media !== "image") throw bad("media must be video or image");
    const limit = intParam(c, "limit", 20, 1, 50);
    const list = await posts.timeline(db(c), {
      userID: uid(c),
      topics,
      day: today(),
      snapshot: snapshot.toISOString(),
      offset,
      limit,
      media: media as "" | "video" | "image",
    });
    const next = list.length === limit ? `${Math.floor(snapshot.getTime() / 1000)}-${offset + limit}` : null;
    if (c.req.query("with") !== "summaries" || media !== "") return c.json({ posts: list, next_cursor: next });
    // Slot k sits before the card at timeline position (k+1)*SUMMARY_EVERY.
    const n = list.length;
    const first = Math.floor((Math.max(offset, 1) + SUMMARY_EVERY - 1) / SUMMARY_EVERY) - 1;
    const last = Math.floor((offset + n - 1) / SUMMARY_EVERY) - 1;
    let summaryAt = (_k: number): sums.Summary | undefined => undefined;
    if (n > 0 && last >= first) {
      const got = await sums.summaryFeed(db(c), {
        userID: uid(c),
        topics,
        topicsOnly: !!c.req.query("topics"),
        day: today(),
        snapshot: snapshot.toISOString(),
        offset: first,
        limit: last - first + 1,
      });
      summaryAt = (k) => got[k - first];
    }
    return c.json({ posts: weave(list, offset, summaryAt), next_cursor: next });
  });

  app.post("/v1/seen", authed, async (c) => {
    const inp = await body<{ post_ids?: string[] }>(c, ["post_ids"]);
    const ids = inp.post_ids ?? [];
    if (!Array.isArray(ids) || ids.length === 0 || ids.length > 100) throw bad("post_ids must list 1-100 posts");
    await posts.markSeen(db(c), uid(c), ids.map(String), new Date().toISOString());
    return noContent(c);
  });

  app.get("/v1/posts/:id", async (c) => c.json(await about("post", () => posts.getPost(db(c), c.req.param("id"), uid(c)))));

  // --- discover ---

  app.get("/v1/trending", async (c) => {
    const topic = requireTopic(c);
    const days = intParam(c, "days", 7, 1, 30);
    const since = new Date(Date.now() - days * 86400_000).toISOString();
    return c.json({ posts: await posts.trending(db(c), uid(c), topic, since, intParam(c, "limit", 20, 1, 50)) });
  });

  app.get("/v1/discover", async (c) => {
    const id = uid(c);
    const since = new Date(Date.now() - 7 * 86400_000).toISOString();
    const [trending, fresh, popular, circleList] = await Promise.all([
      posts.trending(db(c), id, "", since, 10),
      posts.newPosts(db(c), id, today(), 10),
      cached("discover:popular", 600, async () => ({
        books: await posts.popularSources(db(c), 12),
        authors: await posts.popularAuthors(db(c), 12),
      })),
      circles(db(c), id, "", false, 6),
    ]);
    return c.json({ trending, new: fresh, books: popular.books, authors: popular.authors, circles: circleList });
  });

  app.get("/v1/public/stashes/:id", async (c) => c.json(await about("stash", () => getPublicStash(db(c), c.req.param("id")))));

  app.get("/v1/users/:handle/stashes", async (c) => {
    const p = await about("user", () => profileByHandle(db(c), c.req.param("handle"), uid(c)));
    return c.json({ stashes: await publicStashes(db(c), p.id) });
  });

}
