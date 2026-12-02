// Cards members write, their categories, reports, the card studio, writer plans and subscriptions, and earnings.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, bad, body, intParam, nextOffset, noContent, notFound, offsetCursor, optionalBody, runeLen, uid, LimitReached, NotFound } from "../http";
import { NO_PROVIDERS, commission, db, monthlyUnits, storeFee } from "../app";
import { VOICES, isTopic, voiceName } from "../content";
import { WRITER_TIERS } from "../payments";
import * as members from "../store/members";
import { profileByHandle } from "../store/social";
import { userByID } from "../store/users";

const MAX_TITLE = 120;
const MAX_BODY = 1500;
const MAX_APPLY_IT = 400;
const MAX_CATEGORY = 40;

/** Card studio prices (backend/internal/rebornai). */
export const RATES = [
  { kind: "text", units: 1, per: "reply" },
  { kind: "chart", units: 1, per: "chart or graph" },
  { kind: "voice", units: 1, per: "30 words of a voice message you send (about 12 seconds); listening to replies is free" },
  { kind: "sketch", units: 2, per: "sketch" },
  { kind: "illustration", units: 4, per: "illustration" },
  { kind: "picture", units: 12, per: "picture" },
];
export const VIDEO_SCENES = 4;
const audioUnits = (words: number) => Math.max(1, Math.ceil(words / 50));
export const MEDIA_RATES = [
  { kind: "sketch", units: 2, per: "sketch" },
  { kind: "illustration", units: 4, per: "illustration" },
  { kind: "picture", units: 12, per: "photo-like picture" },
  { kind: "audio", units: audioUnits(150), per: "minute of audio (1 unit per 50 words)" },
  {
    kind: "video",
    units: 1 + VIDEO_SCENES * 4 + audioUnits(150),
    per: `illustrated video of a one-minute card (${VIDEO_SCENES} illustrations and narration)`,
  },
];

const limitReached = async <T>(what: string, fn: () => Promise<T>) => {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof LimitReached) throw new ApiError(409, "limit_reached", `you've reached the most ${what} you can keep`);
    throw e;
  }
};

type CardBody = { title?: string; body?: string; apply_it?: string; topic?: string; category_id?: string; audience?: string };
const CARD_FIELDS = ["title", "body", "apply_it", "topic", "category_id", "audience"];

function cardInput(b: CardBody, create: boolean): members.MemberCardInput {
  const trim = (v: unknown) => (v == null ? undefined : String(v).trim());
  const inp: members.MemberCardInput = {
    title: trim(b.title),
    body: trim(b.body),
    apply_it: trim(b.apply_it),
    topic: trim(b.topic),
    category_id: trim(b.category_id),
    audience: b.audience ?? undefined,
  };
  if (create) {
    if (inp.title === undefined || inp.body === undefined || inp.topic === undefined) throw bad("title, body and topic are required");
    inp.apply_it ??= "";
  }
  if (inp.title !== undefined && (!inp.title || runeLen(inp.title) > MAX_TITLE)) throw bad("title must be 1 to 120 characters");
  if (inp.body !== undefined && (!inp.body || runeLen(inp.body) > MAX_BODY)) throw bad("body must be 1 to 1,500 characters");
  if (inp.apply_it !== undefined && runeLen(inp.apply_it) > MAX_APPLY_IT) throw bad("apply it must be at most 400 characters");
  if (inp.topic !== undefined && !isTopic(inp.topic)) throw bad("unknown topic");
  if (inp.audience !== undefined && !members.AUDIENCES.includes(inp.audience)) throw bad("audience must be everyone, followers or private");
  return inp;
}

/** Reborn AI isn't connected on Cloudflare yet, so studio jobs answer the same way the Go API did without an AI key. */
const aiUnavailable = () => new ApiError(503, "ai_unavailable", "Reborn AI is not set up on this server");

export function memberRoutes(app: Hono<AppEnv>, authed: any, moderator: any) {
  // --- studio ---

  app.get("/v1/studio", async (c) => {
    const out: Record<string, unknown> = {
      available: false,
      rates: MEDIA_RATES,
      video_scenes: VIDEO_SCENES,
      voices: VOICES,
      audiences: members.AUDIENCES,
      monthly_units: monthlyUnits(c),
      premium: false,
      wallet: null,
    };
    const id = uid(c);
    if (id) {
      const u = await about("user", () => userByID(db(c), id));
      out.premium = u.premium;
      out.wallet = await members.aiWalletOf(db(c), id, u.premium ? monthlyUnits(c) : 0, new Date());
    }
    return c.json(out);
  });

  // --- categories ---

  const categoryName = async (c: any) => {
    const inp = await body<{ name?: string }>(c, ["name"]);
    const name = String(inp.name ?? "").split(/\s+/).filter(Boolean).join(" ");
    if (!name || runeLen(name) > MAX_CATEGORY) throw bad("name must be 1 to 40 characters");
    return name;
  };

  app.get("/v1/me/categories", authed, async (c) => c.json({ categories: await members.memberCategories(db(c), uid(c), true) }));

  app.post("/v1/me/categories", authed, async (c) => {
    const name = await categoryName(c);
    return c.json(await limitReached("categories", () => about("category", () => members.createMemberCategory(db(c), uid(c), name))), 201);
  });

  app.patch("/v1/me/categories/:id", authed, async (c) => {
    const name = await categoryName(c);
    return c.json(await about("category", () => members.renameMemberCategory(db(c), uid(c), c.req.param("id"), name)));
  });

  app.delete("/v1/me/categories/:id", authed, async (c) => {
    await about("category", () => members.deleteMemberCategory(db(c), uid(c), c.req.param("id")));
    return noContent(c);
  });

  // --- cards ---

  app.get("/v1/me/cards", authed, async (c) => {
    const offset = offsetCursor(c);
    const limit = intParam(c, "limit", 50, 1, 50);
    const cards = await members.memberCards(db(c), { authorID: uid(c), categoryID: c.req.query("category") ?? "", all: true, offset, limit });
    return c.json({ cards, next_cursor: nextOffset(cards.length, offset, limit) });
  });

  app.post("/v1/me/cards", authed, async (c) => {
    const inp = cardInput(await body<CardBody>(c, CARD_FIELDS), true) as any;
    return c.json(await limitReached("cards", () => about("card", () => members.createMemberCard(db(c), uid(c), inp))), 201);
  });

  app.get("/v1/me/cards/:id", authed, async (c) => c.json(await about("card", () => members.memberCard(db(c), uid(c), c.req.param("id")))));

  app.patch("/v1/me/cards/:id", authed, async (c) => {
    const inp = cardInput(await body<CardBody>(c, CARD_FIELDS), false);
    return c.json(await about("card", () => members.updateMemberCard(db(c), uid(c), c.req.param("id"), inp)));
  });

  app.delete("/v1/me/cards/:id", authed, async (c) => {
    await about("card", () => members.deleteMemberCard(db(c), uid(c), c.req.param("id")));
    return noContent(c);
  });

  // Studio jobs: validate like the Go API, then answer that Reborn AI isn't set up.
  app.post("/v1/me/cards/:id/image", authed, async (c) => {
    const inp = await body<{ style?: string; prompt?: string; shape?: string }>(c, ["style", "prompt", "shape"]);
    if (!["sketch", "illustration", "picture"].includes(inp.style ?? "")) throw bad("style must be sketch, illustration or picture");
    if (inp.shape && !["square", "portrait", "landscape"].includes(inp.shape)) throw bad("shape must be square, portrait or landscape");
    if (runeLen((inp.prompt ?? "").trim()) > 1000) throw bad("describe the image in at most 1,000 characters");
    throw aiUnavailable();
  });
  const voiceJob = async (c: any) => {
    const inp = await optionalBody<{ voice?: string }>(c, ["voice"]);
    if (!voiceName(inp.voice || "af_heart")) throw bad("unknown voice");
    throw aiUnavailable();
  };
  app.post("/v1/me/cards/:id/audio", authed, voiceJob);
  app.post("/v1/me/cards/:id/video", authed, voiceJob);

  app.delete("/v1/me/cards/:id/:kind", authed, async (c) => {
    const kind = c.req.param("kind");
    if (!["image", "audio", "video"].includes(kind)) throw notFound("media");
    return c.json(await about("card", () => members.setMemberMedia(db(c), uid(c), c.req.param("id"), kind, null)));
  });

  app.get("/v1/users/:handle/cards", async (c) => {
    const p: any = await about("user", () => profileByHandle(db(c), c.req.param("handle"), uid(c)));
    const offset = offsetCursor(c);
    const limit = intParam(c, "limit", 20, 1, 50);
    const posts = await members.memberPosts(db(c), p.id, c.req.query("category") ?? "", uid(c), offset, limit);
    const out: Record<string, unknown> = { posts, next_cursor: nextOffset(posts.length, offset, limit) };
    if (offset === 0) {
      const cats = await members.memberCategories(db(c), p.id, false);
      out.categories = cats.filter((x: any) => x.card_count > 0);
    }
    return c.json(out);
  });

  // --- reports and moderation ---

  app.post("/v1/posts/:id/report", authed, async (c) => {
    const inp = await optionalBody<{ reason?: string }>(c, ["reason"]);
    if (runeLen(inp.reason ?? "") > 300) throw bad("reason must be at most 300 characters");
    await about("card", () => members.reportCard(db(c), uid(c), c.req.param("id"), (inp.reason ?? "").trim()));
    return noContent(c);
  });

  app.get("/v1/moderation/cards", moderator, async (c) => c.json({ cards: await members.reportedCards(db(c)) }));
  const moderate = (hide: boolean) => async (c: any) => {
    await about("card", () => members.moderateCard(db(c), c.req.param("id"), hide));
    return noContent(c);
  };
  app.post("/v1/moderation/cards/:id/hide", moderator, moderate(true));
  app.post("/v1/moderation/cards/:id/restore", moderator, moderate(false));

  // --- writer plans, subscriptions, earnings ---

  const now = () => new Date().toISOString();

  app.get("/v1/me/plan", authed, async (c) => {
    let plan = null;
    try {
      plan = await members.writerPlanOf(db(c), uid(c), now());
    } catch (e) {
      if (!(e instanceof NotFound)) throw e;
    }
    return c.json({ plan, tiers: WRITER_TIERS, commission_percent: commission(c), store_fee_percent: storeFee(c) });
  });

  app.put("/v1/me/plan", authed, async (c) => {
    const inp = await body<{ tier?: string; enabled?: boolean; pitch?: string }>(c, ["tier", "enabled", "pitch"]);
    if (!WRITER_TIERS.some((t) => t.id === inp.tier)) throw bad("unknown price");
    const pitch = (inp.pitch ?? "").trim();
    if (runeLen(pitch) > 300) throw bad("the pitch must be at most 300 characters");
    return c.json(await members.setWriterPlan(db(c), uid(c), inp.tier!, inp.enabled === true, pitch, now()));
  });

  app.get("/v1/me/subscriptions", authed, async (c) => c.json({ subscriptions: await members.myWriterSubscriptions(db(c), uid(c), now()) }));

  app.get("/v1/users/:handle/plan", async (c) => {
    const prof: any = await about("user", () => profileByHandle(db(c), c.req.param("handle"), uid(c)));
    let plan: any = null;
    let tier: any = null;
    try {
      const p = await members.writerPlanOf(db(c), prof.id, now());
      const t = WRITER_TIERS.find((x) => x.id === p.tier);
      if (p.enabled && t) {
        plan = { pitch: p.pitch, subscribers: p.subscribers };
        tier = t;
      }
    } catch (e) {
      if (!(e instanceof NotFound)) throw e;
    }
    const out: Record<string, unknown> = {
      plan,
      tier,
      locked_cards: await members.lockedCards(db(c), prof.id, uid(c)),
      subscription: null,
      providers: NO_PROVIDERS,
    };
    if (uid(c)) {
      try {
        out.subscription = (await members.writerSubscriptionOf(db(c), uid(c), prof.id, now())).sub;
      } catch (e) {
        if (!(e instanceof NotFound)) throw e;
      }
    }
    return c.json(out);
  });

  const subscribeUnavailable = async () => {
    throw new ApiError(503, "subscriptions_unavailable", "web subscriptions are not set up yet");
  };
  app.post("/v1/users/:handle/subscribe/checkout", authed, subscribeUnavailable);
  app.post("/v1/users/:handle/subscribe/apple", authed, subscribeUnavailable);
  app.post("/v1/users/:handle/subscribe/google", authed, subscribeUnavailable);

  app.delete("/v1/users/:handle/subscription", authed, async (c) => {
    const prof: any = await about("user", () => profileByHandle(db(c), c.req.param("handle"), uid(c)));
    const { sub, stripeRef } = await about("subscription", () => members.writerSubscriptionOf(db(c), uid(c), prof.id, now()));
    if (sub.renews && stripeRef) throw new ApiError(503, "subscriptions_unavailable", "web subscriptions are not set up yet");
    return c.json(sub);
  });

  app.get("/v1/me/earnings", authed, async (c) =>
    c.json({ earnings: await members.earningsOf(db(c), uid(c), new Date()), commission_percent: commission(c), store_fee_percent: storeFee(c) }),
  );
}
