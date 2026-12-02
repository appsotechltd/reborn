// Premium, gifts, Reborn AI and the guide. Payment providers and AI keys are not connected on
// Cloudflare yet, so purchases and AI turns answer "not set up" with the Go API's error codes,
// while the read-only endpoints work as before.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, noContent, notFound, uid } from "../http";
import { NO_PROVIDERS, commission, db, monthlyUnits } from "../app";
import { cached } from "../cache";
import { GIFT_TIERS, PLANS, UNIT_PACKS } from "../payments";
import { j } from "../db";
import { getCards } from "../store/library";
import * as members from "../store/members";
import { activeSubscription, userByID } from "../store/users";
import { adminStats } from "../store/admin";
import { RATES } from "./members";

const unavailable = (code: string, msg: string) => async () => {
  throw new ApiError(503, code, msg);
};

export function commerceRoutes(app: Hono<AppEnv>, authed: any, moderator: any) {
  // --- premium ---

  app.get("/v1/premium", async (c) => {
    const out: Record<string, unknown> = { plans: PLANS, providers: NO_PROVIDERS, premium: false, premium_until: null, subscription: null };
    const id = uid(c);
    if (id) {
      const u = await about("user", () => userByID(db(c), id));
      const sub = await activeSubscription(db(c), id, new Date().toISOString());
      out.premium = u.premium;
      out.premium_until = u.premium_until ?? null;
      if (sub) out.subscription = { provider: sub.provider, plan: sub.plan, status: sub.status, expires_at: sub.expires_at };
    }
    return c.json(out);
  });

  const noPremium = unavailable("premium_unavailable", "web subscriptions are not set up yet");
  app.post("/v1/premium/checkout", authed, noPremium);
  app.post("/v1/premium/portal", authed, noPremium);
  app.post("/v1/premium/apple", authed, unavailable("premium_unavailable", "App Store subscriptions are not set up yet"));
  app.post("/v1/premium/google", authed, unavailable("premium_unavailable", "Google Play subscriptions are not set up yet"));

  // No provider is connected, so there is nothing to verify webhooks against.
  for (const p of ["stripe", "apple", "google"]) {
    app.post(`/v1/webhooks/${p}`, () => {
      throw notFound("webhook");
    });
  }

  // --- gifts ---

  app.get("/v1/gifts/tiers", (c) => c.json({ tiers: GIFT_TIERS, providers: NO_PROVIDERS, commission_percent: commission(c) }));
  app.get("/v1/gifts/:id", authed, async (c) => c.json(await about("gift", () => members.getGift(db(c), uid(c), c.req.param("id")))));
  const noGifts = unavailable("gifts_unavailable", "web gifts are not set up yet");
  app.post("/v1/posts/:id/gifts/checkout", authed, noGifts);
  app.post("/v1/posts/:id/gifts/apple", authed, unavailable("gifts_unavailable", "App Store gifts are not set up yet"));
  app.post("/v1/posts/:id/gifts/google", authed, unavailable("gifts_unavailable", "Google Play gifts are not set up yet"));

  // --- Reborn AI ---

  const walletFor = async (c: any, id: string) => {
    const u = await about("user", () => userByID(db(c), id));
    return { u, wallet: await members.aiWalletOf(db(c), id, u.premium ? monthlyUnits(c) : 0, new Date()) };
  };

  app.get("/v1/ai", async (c) => {
    const out: Record<string, unknown> = { available: false, rates: RATES, packs: UNIT_PACKS, providers: NO_PROVIDERS, premium: false, wallet: null };
    const id = uid(c);
    if (id) {
      const { u, wallet } = await walletFor(c, id);
      out.premium = u.premium;
      out.wallet = wallet;
    }
    return c.json(out);
  });

  const noAI = unavailable("ai_unavailable", "Reborn AI is not set up on this server");
  app.post("/v1/ai/chat", authed, noAI);
  app.post("/v1/ai/voice", authed, noAI);
  app.post("/v1/ai/messages/:id/speech", authed, noAI);

  app.get("/v1/ai/conversations", authed, async (c) => c.json({ conversations: await members.aiConversations(db(c), uid(c), 50) }));

  app.get("/v1/ai/conversations/:id", authed, async (c) => {
    const conv = await db(c).first(
      `SELECT id, title, created_at, updated_at FROM ai_conversations WHERE id = ?1 AND user_id = ?2`,
      c.req.param("id"),
      uid(c),
    );
    if (!conv) throw notFound("conversation");
    const rows = await db(c).all(
      `SELECT * FROM (SELECT id, role, content, voice, citations, attachments, units, created_at FROM ai_messages
         WHERE conversation_id = ?1 ORDER BY created_at DESC LIMIT 200) ORDER BY created_at`,
      conv.id,
    );
    const messages = [];
    for (const r of rows) {
      const ids = j<string[]>(r.citations, []);
      messages.push({
        id: r.id,
        role: r.role,
        content: r.content,
        voice: !!r.voice,
        citations: ids.length ? await getCards(db(c), ids) : [],
        attachments: j(r.attachments, []),
        units: r.units,
        created_at: r.created_at,
      });
    }
    return c.json({ conversation: conv, messages });
  });

  app.delete("/v1/ai/conversations/:id", authed, async (c) => {
    const n = await db(c).run(`DELETE FROM ai_conversations WHERE id = ?1 AND user_id = ?2`, c.req.param("id"), uid(c));
    if (n === 0) throw notFound("conversation");
    return noContent(c);
  });

  app.get("/v1/ai/usage", authed, async (c) => {
    const { wallet } = await walletFor(c, uid(c));
    return c.json({ wallet, usage: await members.aiUsage(db(c), uid(c), 100) });
  });

  app.post("/v1/ai/topups/checkout", authed, unavailable("topups_unavailable", "web top-ups are not set up yet"));
  app.post("/v1/ai/topups/apple", authed, unavailable("topups_unavailable", "App Store top-ups are not set up yet"));
  app.post("/v1/ai/topups/google", authed, unavailable("topups_unavailable", "Google Play top-ups are not set up yet"));
  app.get("/v1/ai/topups/:id", authed, async (c) => {
    const t = await db(c).first(
      `SELECT id, pack, units, amount_cents, currency, provider, status, created_at, paid_at FROM ai_topups WHERE id = ?1 AND user_id = ?2`,
      c.req.param("id"),
      uid(c),
    );
    if (!t) throw notFound("top-up");
    return c.json(t);
  });

  // --- the guide (Claude) ---

  app.post("/v1/agent/chat", authed, unavailable("agent_unavailable", "the guide is not configured on this server"));

  // --- moderator dashboard ---

  app.get("/v1/admin/stats", moderator, async (c) => c.json(await cached("admin:stats", 60, () => adminStats(db(c), new Date()))));
}

