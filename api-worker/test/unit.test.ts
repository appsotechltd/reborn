import { describe, expect, it } from "vitest";
import { checkPassword, hashPassword, issueToken, verifyToken } from "../src/auth";
import { fuse, ftsQuery } from "../src/store/search";
import { contributionProblems } from "../src/routes/learning";
import { splitGift } from "../src/payments";
import { srsNext, srsNew } from "../src/store/learning";
import { seed } from "../src/db";
import { localDate, addDays } from "../src/time";

describe("passwords and tokens", () => {
  it("checks a hashed password", async () => {
    const h = await hashPassword("correct horse");
    expect(h.startsWith("pbkdf2$")).toBe(true);
    expect(await checkPassword(h, "correct horse")).toBe(true);
    expect(await checkPassword(h, "wrong horse")).toBe(false);
  });

  it("issues tokens that verify until they expire", async () => {
    const now = Date.UTC(2026, 11, 2);
    const t = await issueToken("secret", "user-1", now);
    expect(await verifyToken("secret", t, now + 1000)).toBe("user-1");
    expect(await verifyToken("other", t, now + 1000)).toBeNull();
    expect(await verifyToken("secret", t, now + 31 * 24 * 3600 * 1000)).toBeNull();
    expect(await verifyToken("secret", t.slice(0, -2) + "xx", now)).toBeNull();
  });
});

describe("search helpers", () => {
  it("builds an any-word FTS query", () => {
    expect(ftsQuery("Sleep, better habits!")).toBe('"sleep" OR "better" OR "habits"');
    expect(ftsQuery("a")).toBe("");
  });

  it("fuses ranked lists", () => {
    expect(fuse([["a", "b", "c"], ["c", "a"]], 3)).toEqual(["a", "c", "b"]);
  });
});

describe("contributions", () => {
  const ok = {
    source: { title: "Notes", authors: ["Me"], url: "https://example.com", kind: "article" },
    topic: "business",
    title: "A title",
    body: Array(30).fill("word").join(" "),
    apply_it: "Try it today",
  };
  it("accepts a valid card", () => expect(contributionProblems(ok)).toEqual([]));
  it("reports problems", () => {
    const ps = contributionProblems({ ...ok, topic: "nope", body: "short", source: { ...ok.source, url: "x" } });
    expect(ps.join("; ")).toContain('topic "nope" is not a known topic');
    expect(ps.join("; ")).toContain("body has 1 words");
    expect(ps.join("; ")).toContain("url must be an http(s) URL");
  });
});

describe("money and review maths", () => {
  it("splits a gift: fee first, then commission", () => {
    expect(splitGift(499, "google", 30, 15)).toEqual({ fee_cents: 75, author_cents: 296, reborn_cents: 128 });
  });

  it("schedules reviews further out after good answers", () => {
    const now = new Date("2026-12-02T00:00:00Z");
    const s1 = srsNext(srsNew(now), "good", now);
    const s2 = srsNext(s1, "good", now);
    expect(s1.interval_days).toBe(1);
    expect(s2.interval_days).toBeGreaterThan(1);
    expect(srsNext(s2, "again", now).lapses).toBe(1);
  });
});

describe("days and shuffles", () => {
  it("gives local dates", () => {
    const t = new Date("2026-12-02T23:30:00Z");
    expect(localDate("UTC", t)).toBe("2026-12-02");
    expect(localDate("Asia/Tokyo", t)).toBe("2026-12-03");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("seeds differ by day", () => {
    expect(seed("2026-12-02")).not.toBe(seed("2026-12-03"));
  });
});

describe("shared audio", () => {
  it("hides the Info header so an appended outro plays to the end", async () => {
    const { unlockMp3Length } = await import("../src/routes/library");
    const id3 = [0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 2, 0, 0];
    const frame = [0xff, 0xfb, 0x90, 0x00, 0, 0, ..."Info".split("").map((c) => c.charCodeAt(0)), 9, 9];
    const out = unlockMp3Length(new Uint8Array([...id3, ...frame]));
    expect(String.fromCharCode(...out)).not.toContain("Info");
    expect(out[out.length - 1]).toBe(9);
  });
});
