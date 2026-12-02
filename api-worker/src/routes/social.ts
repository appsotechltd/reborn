// Favourites, reactions, shares, comments, follows and profiles.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, bad, body, clientIP, nextOffset, noContent, notFound, offsetCursor, intParam, optionalBody, runeLen, truncateRunes, uid, Blocked, Conflict } from "../http";
import { db, notify } from "../app";
import { allow } from "../ratelimit";
import * as posts from "../store/posts";
import * as social from "../store/social";
import { followStateOf } from "../store/library";
import { userByID } from "../store/users";

/** Share targets the apps count. */
const SHARE_CHANNELS = new Set(["facebook", "x", "whatsapp", "linkedin", "telegram", "email", "instagram", "copy_link", "native", "embed"]);

export function socialRoutes(app: Hono<AppEnv>, authed: any, moderator: any) {
  const page = (c: any, def: number) => ({ offset: offsetCursor(c), limit: intParam(c, "limit", def, 1, 50) });

  const favorite = (on: boolean) => async (c: any) => {
    await about("post", () => posts.setFavorite(db(c), uid(c), c.req.param("id"), on));
    return noContent(c);
  };
  app.put("/v1/posts/:id/favorite", authed, favorite(true));
  app.delete("/v1/posts/:id/favorite", authed, favorite(false));

  app.put("/v1/posts/:id/reaction", authed, async (c) => {
    const inp = await body<{ kind?: string }>(c, ["kind"]);
    if (!posts.isReaction(inp.kind ?? "")) throw bad("kind must be one of " + posts.REACTIONS.join(", "));
    await about("post", () => posts.setReaction(db(c), uid(c), c.req.param("id"), inp.kind!));
    return noContent(c);
  });
  app.delete("/v1/posts/:id/reaction", authed, async (c) => {
    await about("post", () => posts.setReaction(db(c), uid(c), c.req.param("id"), ""));
    return noContent(c);
  });

  app.post("/v1/posts/:id/share", async (c) => {
    const inp = await body<{ channel?: string }>(c, ["channel"]);
    if (!SHARE_CHANNELS.has(inp.channel ?? "")) throw bad("unknown channel");
    const who = uid(c) || clientIP(c);
    // Over the limit: don't count it, but don't break the share either.
    if (!(await allow(db(c), "share:" + who, 60, 3600))) return noContent(c);
    await about("post", () => posts.recordShare(db(c), uid(c), c.req.param("id"), inp.channel!));
    return noContent(c);
  });

  // --- comments ---

  app.get("/v1/posts/:id/comments", async (c) => {
    const { offset, limit } = page(c, 50);
    const list = await about("post", () => social.comments(db(c), c.req.param("id"), uid(c), offset, limit));
    return c.json({ comments: list, next_cursor: nextOffset(list.length, offset, limit) });
  });

  app.post("/v1/posts/:id/comments", authed, async (c) => {
    const inp = await body<{ body?: string; parent_id?: string | null }>(c, ["body", "parent_id"]);
    const text = (inp.body ?? "").trim();
    if (!text || runeLen(text) > 1000) throw bad("body must be 1-1000 characters");
    if (!(await allow(db(c), "comment:" + uid(c), 20, 3600))) throw new ApiError(429, "rate_limited", "too many comments, try again later");
    let res: Awaited<ReturnType<typeof social.addComment>>;
    try {
      res = await about("post or parent comment", () => social.addComment(db(c), uid(c), c.req.param("id"), inp.parent_id ?? null, text));
    } catch (e) {
      if (e instanceof Blocked) throw new ApiError(403, "blocked", "you can't reply to this person");
      throw e;
    }
    const { comment, repliedTo } = res;
    if (repliedTo && repliedTo !== comment.author.id) {
      notify(c, {
        userID: repliedTo,
        kind: "reply",
        actorID: comment.author.id,
        postID: comment.post_id,
        commentID: comment.id,
        text: `${comment.author.display_name} replied to your comment: ${truncateRunes(comment.body, 80)}`,
      });
    }
    return c.json(comment, 201);
  });

  app.delete("/v1/comments/:id", authed, async (c) => {
    const u = await about("user", () => userByID(db(c), uid(c)));
    await about("comment", () => social.deleteComment(db(c), u.id, c.req.param("id"), u.role === "moderator"));
    return noContent(c);
  });

  app.post("/v1/comments/:id/report", authed, async (c) => {
    const inp = await optionalBody<{ reason?: string }>(c, ["reason"]);
    const reason = inp.reason ?? "";
    if (runeLen(reason) > 300) throw bad("reason must be at most 300 characters");
    await about("comment", () => social.reportComment(db(c), uid(c), c.req.param("id"), reason.trim()));
    return noContent(c);
  });

  app.get("/v1/moderation/comments", moderator, async (c) => c.json({ comments: await social.reportedComments(db(c)) }));
  const moderate = (hide: boolean) => async (c: any) => {
    await about("comment", () => social.moderateComment(db(c), c.req.param("id"), hide));
    return noContent(c);
  };
  app.post("/v1/moderation/comments/:id/hide", moderator, moderate(true));
  app.post("/v1/moderation/comments/:id/restore", moderator, moderate(false));

  // --- follows and profiles ---

  const follow = (on: boolean) => async (c: any) => {
    const kind = c.req.param("kind");
    const target = c.req.param("target");
    if (kind !== "user" && kind !== "source" && kind !== "author") throw bad("kind must be user, source or author");
    if (!target || target.length > 200) throw bad("target is required");
    try {
      await about(kind, () => social.setFollow(db(c), uid(c), kind, target, on));
    } catch (e) {
      if (e instanceof Conflict || (e instanceof ApiError && e.code === "conflict")) throw bad("you can't follow yourself");
      if (e instanceof Blocked) throw notFound("user");
      throw e;
    }
    if (on && kind === "user") {
      const me = await userByID(db(c), uid(c)).catch(() => null);
      if (me) notify(c, { userID: target, kind: "follow", actorID: me.id, text: `${me.display_name} started following you` });
    }
    return c.json(await about(kind, () => followStateOf(db(c), kind, target, uid(c))));
  };
  app.put("/v1/follows/:kind/:target", authed, follow(true));
  app.delete("/v1/follows/:kind/:target", authed, follow(false));

  app.get("/v1/me/following", authed, async (c) => c.json({ following: await social.following(db(c), uid(c)) }));

  app.get("/v1/me/favorites", authed, async (c) => {
    const { offset, limit } = page(c, 20);
    const list = await posts.favorites(db(c), uid(c), uid(c), offset, limit);
    return c.json({ posts: list, next_cursor: nextOffset(list.length, offset, limit) });
  });

  const profile = (c: any) => about("user", () => social.profileByHandle(db(c), c.req.param("handle"), uid(c)));

  app.get("/v1/users/:handle", async (c) => c.json(await profile(c)));

  app.get("/v1/users/:handle/favorites", async (c) => {
    const p: any = await profile(c);
    const { offset, limit } = page(c, 20);
    const list = await posts.favorites(db(c), p.id, uid(c), offset, limit);
    return c.json({ posts: list, next_cursor: nextOffset(list.length, offset, limit) });
  });

  app.get("/v1/users/:handle/followers", async (c) => {
    const p: any = await profile(c);
    const { offset, limit } = page(c, 50);
    const list = await social.followers(db(c), "user", p.id, offset, limit);
    return c.json({ users: list, next_cursor: nextOffset(list.length, offset, limit) });
  });
}
