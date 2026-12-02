// Summaries (a book or topic read part by part) and Subjects (guides in order).
import { Db, j, list, seed, shuffleBy, type Row } from "../db";
import { LICENCES } from "../content";
import { imageFor } from "../media";
import { NotFound } from "../http";
import { getCards } from "./library";

export const READING_WPM = 200;
export class BadPosition extends Error {
  constructor() {
    super("position is outside the summary");
  }
}

const SUMMARY_COLS = `sm.id, sm.kind, sm.title, sm.description, sm.topic, t.name AS topic_name, sm.authors,
  json_array_length(sm.source_ids) AS source_count, json_array_length(sm.card_ids) AS part_count, sm.words, sm.published_at,
  sm.shuffle AS sm_shuffle,
  s.id AS s_id, s.title AS s_title, s.authors AS s_authors, s.kind AS s_kind, s.url AS s_url, s.licence AS s_licence,
  s.licence_url AS s_licence_url, s.attribution AS s_attribution,
  p.user_id IS NOT NULL AS p_started, coalesce(p.position, 0) AS p_position, p.finished_at IS NOT NULL AS p_finished,
  p.started_at AS p_started_at, p.finished_at AS p_finished_at,
  coalesce(json_extract(sm.card_ids, '$[0]'), '') AS first_card`;

/** ?1 is the viewer's id or NULL. */
const SUMMARY_FROM = ` FROM summaries sm JOIN topics t ON t.slug = sm.topic
  LEFT JOIN sources s ON s.id = sm.source_id
  LEFT JOIN summary_progress p ON p.summary_id = sm.id AND p.user_id = ?1 `;

export type Summary = Record<string, any> & { id: string };

function scanSummary(r: Row, viewer: boolean): Summary {
  const sm: Summary = {
    id: r.id,
    kind: r.kind,
    title: r.title,
    description: r.description,
    topic: r.topic,
    topic_name: r.topic_name,
    coverage: "topic",
  };
  if (r.s_id) {
    sm.source = {
      id: r.s_id,
      title: r.s_title,
      authors: j<string[]>(r.s_authors, []),
      kind: r.s_kind,
      url: r.s_url,
      licence: r.s_licence,
      licence_url: r.s_licence_url,
      attribution: r.s_attribution,
    };
    sm.coverage = "full";
    if (r.s_kind === "guide") sm.coverage = "guide";
    else if (!LICENCES[r.s_licence]) sm.coverage = "key-ideas";
  }
  sm.authors = j<string[]>(r.authors, []);
  sm.source_count = r.source_count;
  sm.part_count = r.part_count;
  sm.minutes = Math.max(1, Math.ceil((r.words ?? 0) / READING_WPM));
  sm.published_at = r.published_at;
  if (viewer) sm.viewer = { started: !!r.p_started, position: r.p_position, finished: !!r.p_finished };
  if (sm.coverage === "guide") {
    const cover = imageFor(r.first_card);
    if (cover) sm.cover = cover;
  }
  return sm;
}

export type SummaryFeedParams = {
  userID: string;
  topics: string[];
  topicsOnly: boolean;
  day: string;
  snapshot: string;
  offset: number;
  limit: number;
};

/**
 * Summaries for a timeline: in the reader's topics or from books and authors
 * they follow (everything when neither), not started first, then partway, then finished.
 */
export async function summaryFeed(db: Db, p: SummaryFeedParams): Promise<Summary[]> {
  const rows = await db.all(
    `WITH f AS (SELECT kind, target FROM follows WHERE follower_id = ?1 AND kind IN ('source', 'author') AND NOT ?7),
     unfiltered AS (SELECT json_array_length(?2) = 0 AND NOT EXISTS (SELECT 1 FROM f) AS yes)
     SELECT ${SUMMARY_COLS}${SUMMARY_FROM}
     WHERE sm.status = 'published' AND (
       (SELECT yes FROM unfiltered) OR sm.topic IN (SELECT value FROM json_each(?2))
       OR sm.source_id IN (SELECT target FROM f WHERE kind = 'source')
       OR EXISTS (SELECT 1 FROM json_each(sm.authors) a WHERE a.value IN (SELECT target FROM f WHERE kind = 'author')))
     ORDER BY CASE WHEN p.started_at IS NULL OR p.started_at >= ?4 THEN 0
         WHEN p.finished_at IS NULL OR p.finished_at >= ?4 THEN 1 ELSE 2 END,
       sm.published_at DESC, ${shuffleBy("sm.shuffle", "?3")}, sm.id
     LIMIT ?6 OFFSET ?5`,
    p.userID || null,
    list(p.topics),
    seed(p.day + p.userID),
    p.snapshot,
    p.offset,
    p.limit,
    p.topicsOnly,
  );
  return rows.map((r) => scanSummary(r, !!p.userID));
}

export async function summaries(
  db: Db,
  p: { userID: string; kind: string; topic: string; source: string; offset: number; limit: number },
): Promise<Summary[]> {
  const rows = await db.all(
    `SELECT ${SUMMARY_COLS}${SUMMARY_FROM}
     WHERE sm.status = 'published' AND (?2 = '' OR sm.kind = ?2) AND (?3 = '' OR sm.topic = ?3)
       AND (?4 = '' OR EXISTS (SELECT 1 FROM json_each(sm.source_ids) WHERE value = ?4))
     ORDER BY sm.kind DESC, lower(sm.title), sm.id LIMIT ?6 OFFSET ?5`,
    p.userID || null,
    p.kind,
    p.topic,
    p.source,
    p.offset,
    p.limit,
  );
  return rows.map((r) => scanSummary(r, !!p.userID));
}

export async function getSummary(db: Db, id: string, userID: string) {
  const r = await db.first(`SELECT ${SUMMARY_COLS}, sm.card_ids AS card_ids${SUMMARY_FROM} WHERE sm.id = ?2 AND sm.status = 'published'`, userID || null, id);
  if (!r) throw new NotFound();
  const sm = scanSummary(r, !!userID);
  const parts = await getCards(db, j<string[]>(r.card_ids, []));
  sm.part_count = parts.length;
  if (sm.viewer && sm.viewer.position >= parts.length) sm.viewer.position = Math.max(0, parts.length - 1);
  const step = await subjectStepOf(db, id);
  return { ...sm, parts, ...(step ? { subject: step } : {}) };
}

export async function sourceSummaryID(db: Db, sourceID: string): Promise<string> {
  return (await db.value<string>(`SELECT id FROM summaries WHERE source_id = ?1 AND kind = 'book' AND status = 'published'`, sourceID)) ?? "";
}

/** Records where a reader is; finishing is kept once reached. */
export async function setSummaryProgress(db: Db, userID: string, id: string, position: number, finished: boolean, now: string) {
  const parts = await db.value<number>(`SELECT json_array_length(card_ids) FROM summaries WHERE id = ?1 AND status = 'published'`, id);
  if (parts === null) throw new NotFound();
  if (position < 0 || position >= parts) throw new BadPosition();
  const r = await db.first(
    `INSERT INTO summary_progress (user_id, summary_id, position, started_at, finished_at, updated_at)
     VALUES (?1, ?2, ?3, ?5, CASE WHEN ?4 THEN ?5 END, ?5)
     ON CONFLICT (user_id, summary_id) DO UPDATE SET position = excluded.position, updated_at = excluded.updated_at,
       finished_at = coalesce(summary_progress.finished_at, excluded.finished_at)
     RETURNING position, finished_at IS NOT NULL AS finished`,
    userID,
    id,
    position,
    finished,
    now,
  );
  return { started: true, position: r!.position, finished: !!r!.finished };
}

export async function sitemapSummaries(db: Db) {
  return db.all(`SELECT id, updated_at FROM summaries WHERE status = 'published' ORDER BY id`);
}

// --- subjects ---

type SubjectRow = { id: string; title: string; description: string; topics: string; summary_ids: string };

async function subjectGuides(db: Db, ids: string[], userID: string): Promise<Summary[]> {
  const rows = await db.all(
    `SELECT ${SUMMARY_COLS}${SUMMARY_FROM} WHERE sm.id IN (SELECT value FROM json_each(?2)) AND sm.status = 'published'`,
    userID || null,
    list(ids),
  );
  const byID = new Map(rows.map((r) => [r.id, scanSummary(r, !!userID)]));
  return ids.filter((id) => byID.has(id)).map((id) => byID.get(id)!);
}

function buildSubject(r: SubjectRow, guides: Summary[], viewer: boolean) {
  const sj: Record<string, any> = {
    id: r.id,
    title: r.title,
    description: r.description,
    topics: j<string[]>(r.topics, []),
    guide_count: guides.length,
    part_count: 0,
    minutes: 0,
  };
  let cover: unknown;
  for (const g of guides) {
    sj.part_count += g.part_count;
    sj.minutes += g.minutes;
    cover ??= g.cover;
  }
  if (cover) sj.cover = cover;
  if (viewer) {
    const p: Record<string, any> = { started: false, finished: 0, done: false };
    let next = "";
    for (const g of guides) {
      if (!g.viewer) continue;
      if (g.viewer.started) p.started = true;
      if (g.viewer.finished) p.finished++;
      else if (!next) next = g.id;
    }
    p.done = guides.length > 0 && p.finished === guides.length;
    if (next) p.next_summary_id = next;
    sj.viewer = p;
  }
  return sj;
}

export async function subjects(db: Db, userID: string, topic: string) {
  const rows = await db.all<SubjectRow & { pos: number }>(
    `SELECT id, title, description, topics, summary_ids,
       coalesce((SELECT key + 1 FROM json_each(subjects.topics) WHERE value = ?1), 1) AS pos
     FROM subjects WHERE status = 'published' AND (?1 = '' OR EXISTS (SELECT 1 FROM json_each(topics) WHERE value = ?1))
     ORDER BY pos, lower(title), id`,
    topic,
  );
  const out = [];
  for (const r of rows) out.push(buildSubject(r, await subjectGuides(db, j<string[]>(r.summary_ids, []), userID), !!userID));
  return out;
}

export async function getSubject(db: Db, id: string, userID: string) {
  const r = await db.first<SubjectRow>(`SELECT id, title, description, topics, summary_ids FROM subjects WHERE id = ?1 AND status = 'published'`, id);
  if (!r) throw new NotFound();
  const guides = await subjectGuides(db, j<string[]>(r.summary_ids, []), userID);
  return { ...buildSubject(r, guides, !!userID), guides };
}

export async function subjectStepOf(db: Db, summaryID: string) {
  const r = await db.first<SubjectRow>(
    `SELECT id, title, description, topics, summary_ids FROM subjects
     WHERE status = 'published' AND EXISTS (SELECT 1 FROM json_each(summary_ids) WHERE value = ?1) ORDER BY id LIMIT 1`,
    summaryID,
  );
  if (!r) return null;
  const guides = await subjectGuides(db, j<string[]>(r.summary_ids, []), "");
  const i = guides.findIndex((g) => g.id === summaryID);
  if (i < 0) return null;
  const st: Record<string, any> = { id: r.id, title: r.title, step: i + 1, count: guides.length };
  if (i + 1 < guides.length) st.next = { id: guides[i + 1].id, title: guides[i + 1].title };
  return st;
}
