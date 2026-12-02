// Reading circles: small groups discussing one book.
import type { Hono } from "hono";
import type { AppEnv } from "../env";
import { ApiError, about, bad, body, intParam, noContent, runeLen, truncateRunes, uid } from "../http";
import { db, notify } from "../app";
import { allow } from "../ratelimit";
import * as circles from "../store/circles";
import { userByID } from "../store/users";

export function circleRoutes(app: Hono<AppEnv>, authed: any) {
  app.get("/v1/circles", async (c) => {
    const m = c.req.query("mine");
    const mine = m === "1" || m === "true";
    if (mine && !uid(c)) throw new ApiError(401, "unauthorized", "sign in required");
    const list = await circles.circles(db(c), uid(c), c.req.query("source") ?? "", mine, intParam(c, "limit", 30, 1, 100));
    return c.json({ circles: list });
  });

  app.post("/v1/circles", authed, async (c) => {
    const inp = await body<{ source_id?: string; name?: string; description?: string }>(c, ["source_id", "name", "description"]);
    const name = (inp.name ?? "").trim();
    const desc = (inp.description ?? "").trim();
    if (!name || runeLen(name) > 80 || runeLen(desc) > 500) throw bad("name must be 1-80 characters and description at most 500");
    if (!(await allow(db(c), "circle:" + uid(c), 5, 24 * 3600))) throw new ApiError(429, "rate_limited", "too many new circles today");
    return c.json(await about("book", () => circles.createCircle(db(c), uid(c), inp.source_id ?? "", name, desc)), 201);
  });

  const circle = (c: any) => about("circle", () => circles.getCircle(db(c), uid(c), c.req.param("id")));

  app.get("/v1/circles/:id", async (c) => c.json(await circle(c)));

  app.get("/v1/circles/:id/members", async (c) =>
    c.json({ members: await about("circle", () => circles.circleMembers(db(c), uid(c), c.req.param("id"))) }),
  );

  app.post("/v1/circles/:id/join", authed, async (c) => {
    try {
      await about("circle", () => circles.joinCircle(db(c), uid(c), c.req.param("id")));
    } catch (e) {
      if (e instanceof circles.Full) throw new ApiError(409, "circle_full", "this circle is full");
      throw e;
    }
    return c.json(await circle(c));
  });

  app.post("/v1/circles/:id/leave", authed, async (c) => {
    await about("circle membership", () => circles.leaveCircle(db(c), uid(c), c.req.param("id")));
    return noContent(c);
  });

  app.get("/v1/circles/:id/messages", authed, async (c) => {
    let before: string | null = null;
    const b = c.req.query("before");
    if (b) {
      const t = new Date(b);
      if (isNaN(t.getTime()) || !/^\d{4}-\d{2}-\d{2}T/.test(b)) throw bad("before must be an RFC 3339 time");
      before = t.toISOString();
    }
    const list = await about("circle", () => circles.circleMessages(db(c), uid(c), c.req.param("id"), before, intParam(c, "limit", 50, 1, 100)));
    return c.json({ messages: list });
  });

  app.post("/v1/circles/:id/messages", authed, async (c) => {
    const inp = await body<{ body?: string; post_id?: string }>(c, ["body", "post_id"]);
    const text = (inp.body ?? "").trim();
    if (!text || runeLen(text) > 2000) throw bad("body must be 1-2000 characters");
    if (!(await allow(db(c), "circlemsg:" + uid(c), 60, 3600))) throw new ApiError(429, "rate_limited", "too many messages, try again later");
    const id = c.req.param("id");
    let res: Awaited<ReturnType<typeof circles.addCircleMessage>>;
    try {
      res = await about("circle or post", () => circles.addCircleMessage(db(c), uid(c), id, text, inp.post_id ?? ""));
    } catch (e) {
      if (e instanceof circles.WrongBook) throw new ApiError(400, "wrong_book", "you can only attach ideas from this circle's book");
      throw e;
    }
    const ci: any = await circles.getCircle(db(c), "", id).catch(() => null);
    if (ci) {
      const m: any = res.message;
      const text80 = `${m.author.display_name} in ${ci.name}: ${truncateRunes(text, 80)}`;
      for (const other of res.others) notify(c, { userID: other, kind: "circle", actorID: m.author.id, circleID: id, text: text80 });
    }
    return c.json(res.message, 201);
  });

  app.delete("/v1/circles/:id/messages/:msgId", authed, async (c) => {
    const u = await about("user", () => userByID(db(c), uid(c)));
    await about("message", () => circles.deleteCircleMessage(db(c), u.id, c.req.param("id"), c.req.param("msgId"), u.role === "moderator"));
    return noContent(c);
  });
}
