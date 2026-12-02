// Cards as the API shows them: library cards and cards members wrote.
import { j, type Row } from "./db";
import { HEALTH_DISCLAIMER, SUPPORT_NOTE, SUPPORT_TOPICS, voiceName } from "./content";
import { audioFor, explainerFor, imageFor, postImageFor } from "./media";

export type Profile = { id: string; handle: string; display_name: string };

/** Selects a card joined with its source (aliases avoid clashing names); scanCard reads it. */
export const CARD_COLS = `c.id AS c_id, c.title AS c_title, c.body AS c_body, c.quote AS c_quote, c.apply_it AS c_apply_it,
  c.topic AS c_topic, c.tags AS c_tags, c.locator AS c_locator, c.health AS c_health, c.quiz AS c_quiz,
  s.id AS s_id, s.title AS s_title, s.authors AS s_authors, s.kind AS s_kind, s.url AS s_url, s.licence AS s_licence,
  s.licence_url AS s_licence_url, s.attribution AS s_attribution,
  c.author_id AS c_author_id, (SELECT au.handle FROM users au WHERE au.id = c.author_id) AS c_author_handle,
  (SELECT au.display_name FROM users au WHERE au.id = c.author_id) AS c_author_name,
  c.category_id AS c_category_id, (SELECT mc.name FROM member_categories mc WHERE mc.id = c.category_id) AS c_category_name,
  c.media AS c_media, c.status AS c_status, c.audience AS c_audience, c.created_at AS c_created_at, c.published_at AS c_published_at`;

export const CARD_FROM = ` FROM cards c JOIN sources s ON s.id = c.source_id `;

/** A SQL condition true for cards anyone may see. */
export const EVERYONE_ONLY = `c.audience = 'everyone'`;

/**
 * A SQL condition true when the viewer (parameter p, which may be NULL) may see
 * the published card: it is for everyone, they wrote it, it is for followers and
 * they follow its writer, or they have a live subscription to its writer.
 */
export const visibleTo = (p: string) => `(c.audience = 'everyone' OR c.author_id = ${p}
  OR (c.audience = 'followers' AND EXISTS (SELECT 1 FROM follows fl
    WHERE fl.follower_id = ${p} AND fl.kind = 'user' AND fl.target = c.author_id))
  OR EXISTS (SELECT 1 FROM writer_subscriptions wsv
    WHERE wsv.subscriber_id = ${p} AND wsv.writer_id = c.author_id AND wsv.expires_at > strftime('%Y-%m-%dT%H:%M:%fZ','now')))`;

/**
 * A SQL condition true when the row's author (column col) was blocked or muted
 * by viewer p, or blocked the viewer.
 */
export const hiddenFor = (col: string, p: string) => `EXISTS (SELECT 1 FROM blocks bk WHERE (bk.user_id = ${p} AND bk.blocked_id = ${col})
  OR (bk.kind = 'block' AND bk.user_id = ${col} AND bk.blocked_id = ${p}))`;

export type Card = Record<string, any> & { id: string };

export const spokenSeconds = (text: string) => text.split(/\s+/).filter(Boolean).length / 2.5;

export function scanCard(r: Row): Card {
  const c: Card = { id: r.c_id, title: r.c_title, body: r.c_body };
  if (r.c_quote != null) c.quote = r.c_quote;
  c.apply_it = r.c_apply_it;
  c.topic = r.c_topic;
  c.tags = j<string[]>(r.c_tags, []);
  if (r.c_locator != null) c.locator = r.c_locator;
  c.health = !!r.c_health;
  c.disclaimer = SUPPORT_TOPICS.has(c.topic) ? SUPPORT_NOTE : c.health ? HEALTH_DISCLAIMER : null;
  if (r.c_quiz) c.quiz = j(r.c_quiz, undefined);
  c.source = {
    id: r.s_id,
    title: r.s_title,
    authors: j<string[]>(r.s_authors, []),
    kind: r.s_kind,
    url: r.s_url,
    licence: r.s_licence,
    licence_url: r.s_licence_url,
    attribution: r.s_attribution,
  };
  c.credit = "Source: " + r.s_attribution;

  if (r.c_author_id) {
    const author: Profile = { id: r.c_author_id, handle: r.c_author_handle ?? "", display_name: r.c_author_name ?? "" };
    c.credit = "Written by " + author.display_name + " on Reborn";
    c.source.authors = [author.display_name];
    const media = j<any>(r.c_media, {});
    if (media.audio) {
      c.audio = { url: media.audio.url, duration_s: media.audio.duration_s, voice: media.audio.voice, voice_name: voiceName(media.audio.voice) };
    }
    if (media.image) c.image = { url: media.image.url, type: "illustration", caption: "Made with Reborn AI" };
    c.author = author;
    if (r.c_category_id && r.c_category_name != null) c.category = { id: r.c_category_id, name: r.c_category_name };
    if (media.video) c.video = media.video;
    c.visibility = r.c_status === "published" ? r.c_audience : r.c_status;
    c.created_at = r.c_created_at;
    return c;
  }
  const ex = explainerFor(c.id);
  if (ex) c.explainer = ex;
  const au = audioFor(c.id);
  if (au) c.audio = au;
  const im = imageFor(c.id);
  if (im) c.image = im;
  const po = postImageFor(c.id);
  if (po) c.post_image = po;
  return c;
}
