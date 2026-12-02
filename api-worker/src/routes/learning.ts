// Collections (stashes), spaced review, quizzes, and reader contributions with their moderation queue.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, bad, body, intParam, noContent, optionalBody, runeLen, uid } from "../http";
import { db, requireTopic } from "../app";
import { del } from "../cache";
import { KINDS, isTopic, wordCount } from "../content";
import * as learn from "../store/learning";
import * as contrib from "../store/contributions";
import { allow } from "../ratelimit";

type StashIn = { name?: string; description?: string; is_public?: boolean };

function cleanStash(inp: StashIn, requireName: boolean) {
  if (inp.name != null) {
    inp.name = String(inp.name).trim();
    if (!inp.name || runeLen(inp.name) > 80) throw bad("name must be 1-80 characters");
  } else if (requireName) throw bad("name is required");
  if (inp.description != null && runeLen(String(inp.description)) > 500) throw bad("description must be at most 500 characters");
}

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const URL_RE = /^https?:\/\/\S+$/;

/** The library's source and card rules, applied to a reader's contribution (an original summary). */
export function contributionProblems(inp: any): string[] {
  const ps: string[] = [];
  const src = inp.source ?? {};
  if (!String(src.title ?? "").trim()) ps.push("title is required");
  const authors: unknown[] = Array.isArray(src.authors) ? src.authors : [];
  if (authors.length === 0) ps.push("authors needs at least one author");
  if (authors.some((a) => !String(a ?? "").trim())) ps.push("authors contains an empty name");
  if (!KINDS.includes(src.kind)) ps.push(`kind "${src.kind ?? ""}" is not one of ${KINDS.join(", ")}`);
  if (!URL_RE.test(src.url ?? "")) {
    ps.push("url must be an http(s) URL");
    ps.push("licence_url must be an http(s) URL");
  }
  const attribution = String(src.title ?? "");
  if (!attribution.trim() || runeLen(attribution) > 300) ps.push("attribution is required and at most 300 chars");

  if (!isTopic(inp.topic ?? "")) ps.push(`topic "${inp.topic ?? ""}" is not a known topic`);
  const tags: unknown[] = Array.isArray(inp.tags) ? inp.tags : [];
  if (tags.length > 8) ps.push("tags at most 8 tags");
  for (const t of tags) if (typeof t !== "string" || !SLUG.test(t)) ps.push(`tags "${t}" is not a lowercase slug`);
  const title = String(inp.title ?? "").trim();
  if (!title || runeLen(title) > 90) ps.push("title is required and at most 90 chars");
  const b = String(inp.body ?? "");
  if (runeLen(b) > 1200) ps.push("body at most 1200 chars");
  const w = wordCount(b);
  if (w < 25 || w > 160) ps.push(`body has ${w} words; must be 25-160`);
  const apply = String(inp.apply_it ?? "").trim();
  if (!apply || runeLen(apply) > 240) ps.push("apply_it is required and at most 240 chars");
  const q = inp.quiz;
  if (q != null) {
    const question = String(q.question ?? "").trim();
    if (!question || runeLen(question) > 200) ps.push("quiz.question is required and at most 200 chars");
    const opts: unknown[] = Array.isArray(q.options) ? q.options : [];
    if (opts.length < 2 || opts.length > 4) ps.push("quiz.options needs 2-4 options");
    for (const o of opts) {
      const s = String(o ?? "").trim();
      if (!s || runeLen(s) > 120) ps.push("quiz.options each option is required and at most 120 chars");
    }
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= opts.length) ps.push("quiz.answer must index into options");
    if (runeLen(String(q.explanation ?? "")) > 300) ps.push("quiz.explanation at most 300 chars");
  }
  return ps;
}

export function learningRoutes(app: Hono<AppEnv>, authed: any, moderator: any) {
  // --- stashes ---

  app.get("/v1/stashes", authed, async (c) => c.json({ stashes: await learn.stashes(db(c), uid(c)) }));

  app.post("/v1/stashes", authed, async (c) => {
    const inp = await body<StashIn>(c, ["name", "description", "is_public"]);
    cleanStash(inp, true);
    const st = await about("stash", () => learn.createStash(db(c), uid(c), inp.name!, inp.description ?? "", inp.is_public === true));
    return c.json(st, 201);
  });

  app.get("/v1/stashes/:id", authed, async (c) => {
    const st: any = await about("stash", () => learn.getStash(db(c), uid(c), c.req.param("id")));
    const cards = await about("stash", () => learn.stashCards(db(c), uid(c), st.id));
    return c.json({ stash: st, cards });
  });

  app.patch("/v1/stashes/:id", authed, async (c) => {
    const inp = await body<StashIn>(c, ["name", "description", "is_public"]);
    cleanStash(inp, false);
    return c.json(
      await about("stash", () => learn.updateStash(db(c), uid(c), c.req.param("id"), inp.name, inp.description ?? undefined, inp.is_public ?? undefined)),
    );
  });

  app.delete("/v1/stashes/:id", authed, async (c) => {
    await about("stash", () => learn.deleteStash(db(c), uid(c), c.req.param("id")));
    return noContent(c);
  });

  app.put("/v1/stashes/:id/cards/:cardId", authed, async (c) => {
    await about("stash or card", () => learn.addToStash(db(c), uid(c), c.req.param("id"), c.req.param("cardId"), new Date()));
    return noContent(c);
  });

  app.delete("/v1/stashes/:id/cards/:cardId", authed, async (c) => {
    await about("stash card", () => learn.removeFromStash(db(c), uid(c), c.req.param("id"), c.req.param("cardId")));
    return noContent(c);
  });

  // --- review & quiz ---

  app.get("/v1/review/due", authed, async (c) => {
    const { items, total } = await learn.dueReviews(db(c), uid(c), new Date().toISOString(), intParam(c, "limit", 20, 1, 100));
    return c.json({ items, due_count: total });
  });

  app.post("/v1/review/:cardId", authed, async (c) => {
    const inp = await body<{ grade?: string }>(c, ["grade"]);
    if (!learn.GRADES.includes(inp.grade ?? "")) throw bad("grade must be again, hard, good or easy");
    const st = await about("card", () => learn.grade(db(c), uid(c), c.req.param("cardId"), inp.grade!, new Date()));
    return c.json({ due_at: st.due_at, interval_days: st.interval_days, reps: st.reps });
  });

  app.get("/v1/quiz", authed, async (c) => {
    const topic = requireTopic(c);
    return c.json({ cards: await learn.quizCards(db(c), uid(c), topic, intParam(c, "limit", 5, 1, 20)) });
  });

  // --- contributions & moderation ---

  app.post("/v1/contributions", authed, async (c) => {
    const inp = await body<contrib.ContributionIn>(c, ["id", "status", "source", "topic", "tags", "title", "body", "apply_it", "quiz", "moderator_note", "card_id", "created_at"]);
    if (inp.source && typeof inp.source === "object") {
      for (const k of Object.keys(inp.source)) {
        if (!["title", "authors", "url", "kind"].includes(k)) throw bad(`invalid JSON body: json: unknown field "${k}"`);
      }
    }
    if (!(await allow(db(c), "contrib:" + uid(c), 20, 24 * 3600))) throw new ApiError(429, "rate_limited", "daily contribution limit reached");
    const problems = contributionProblems(inp);
    if (problems.length) throw new ApiError(400, "invalid_contribution", problems.join("; "));
    return c.json(await contrib.createContribution(db(c), uid(c), inp), 201);
  });

  app.get("/v1/contributions/mine", authed, async (c) => c.json({ contributions: await contrib.myContributions(db(c), uid(c)) }));

  app.get("/v1/moderation/queue", moderator, async (c) => c.json({ contributions: await contrib.pendingContributions(db(c)) }));

  app.post("/v1/moderation/:id/approve", moderator, async (c) => {
    const inp = await optionalBody<{ note?: string }>(c, ["note"]);
    const r = await about("pending contribution", () => contrib.approveContribution(db(c), c.req.param("id"), uid(c), inp.note ?? "", new Date()));
    await del("topics");
    return c.json(r);
  });

  app.post("/v1/moderation/:id/reject", moderator, async (c) => {
    const inp = await body<{ note?: string }>(c, ["note"]);
    if (!(inp.note ?? "").trim()) throw bad("a note explaining the rejection is required");
    return c.json(await about("pending contribution", () => contrib.rejectContribution(db(c), c.req.param("id"), uid(c), inp.note!, new Date())));
  });
}
