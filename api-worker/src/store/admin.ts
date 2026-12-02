// The moderator dashboard numbers.
import { Db } from "../db";
import { addDays, localDate } from "../time";

const trendScore = `(
  (SELECT count(*) FROM reactions x WHERE x.card_id = c.id AND x.created_at >= ?1) +
  2 * (SELECT count(*) FROM comments x WHERE x.card_id = c.id AND x.created_at >= ?1 AND x.status = 'visible') +
  2 * (SELECT count(*) FROM favorites x WHERE x.card_id = c.id AND x.created_at >= ?1) +
  3 * (SELECT count(*) FROM shares x WHERE x.card_id = c.id AND x.created_at >= ?1) +
  5 * (SELECT count(*) FROM gifts x WHERE x.card_id = c.id AND x.paid_at >= ?1 AND x.status = 'paid'))`;

export async function adminStats(db: Db, now: Date) {
  const iso = now.toISOString();
  const d7 = new Date(now.getTime() - 7 * 86400_000).toISOString();
  const d30 = new Date(now.getTime() - 30 * 86400_000).toISOString();
  const today = now.toISOString().slice(0, 10);
  const r = (await db.first(
    `SELECT
       (SELECT count(*) FROM users) AS total,
       (SELECT count(*) FROM users WHERE created_at >= ?2) AS new7,
       (SELECT count(*) FROM users WHERE created_at >= ?3) AS new30,
       (SELECT count(DISTINCT user_id) FROM activity_days WHERE day >= ?4) AS dau,
       (SELECT count(DISTINCT user_id) FROM activity_days WHERE day >= substr(?2, 1, 10)) AS wau,
       (SELECT count(DISTINCT user_id) FROM activity_days WHERE day >= substr(?3, 1, 10)) AS mau,
       (SELECT count(*) FROM users WHERE (SELECT max(e) FROM (
          SELECT expires_at AS e FROM subscriptions WHERE user_id = users.id AND status <> 'revoked'
          UNION ALL SELECT expires_at FROM premium_grants WHERE user_id = users.id)) > ?1) AS premium,
       (SELECT coalesce(sum(ideas), 0) FROM activity_days WHERE day >= substr(?2, 1, 10)) AS ideas,
       (SELECT count(*) FROM reactions WHERE created_at >= ?2) AS reactions,
       (SELECT count(*) FROM comments WHERE created_at >= ?2) AS comments,
       (SELECT count(*) FROM favorites WHERE created_at >= ?2) AS favorites,
       (SELECT count(*) FROM shares WHERE created_at >= ?2) AS shares,
       (SELECT count(*) FROM contributions WHERE status = 'pending') AS pending,
       (SELECT count(DISTINCT comment_id) FROM comment_reports) AS reported,
       (SELECT count(*) FROM cards WHERE status = 'published') AS posts,
       (SELECT count(DISTINCT source_id) FROM cards WHERE status = 'published') AS sources`,
    iso,
    d7,
    d30,
    addDays(today, -1),
  ))!;

  // Retention: people who signed up 8-37 days ago, back 1 and 7 days later (in their time zone).
  const cohort = await db.all<{ id: string; created_at: string; timezone: string }>(
    `SELECT id, created_at, timezone FROM users WHERE created_at < ?1 AND created_at >= ?2`,
    new Date(now.getTime() - 8 * 86400_000).toISOString(),
    new Date(now.getTime() - 37 * 86400_000).toISOString(),
  );
  let d1 = 0;
  let d7n = 0;
  for (const u of cohort) {
    const d0 = localDate(u.timezone, new Date(u.created_at));
    const days = await db.all<{ day: string }>(
      `SELECT day FROM activity_days WHERE user_id = ?1 AND day IN (?2, ?3)`,
      u.id,
      addDays(d0, 1),
      addDays(d0, 7),
    );
    if (days.some((d) => d.day === addDays(d0, 1))) d1++;
    if (days.some((d) => d.day === addDays(d0, 7))) d7n++;
  }

  const gifts = await db.all(
    `SELECT provider, currency, sum(amount_cents) AS amount_cents, count(*) AS count FROM gifts
     WHERE status = 'paid' AND paid_at >= ?1 GROUP BY provider, currency ORDER BY provider`,
    d30,
  );
  const subs = await db.all(
    `SELECT provider, count(DISTINCT user_id) AS count FROM subscriptions WHERE status <> 'revoked' AND expires_at > ?1 GROUP BY provider ORDER BY provider`,
    iso,
  );
  const signups = await db.all<{ d: string; n: number }>(
    `SELECT substr(created_at, 1, 10) AS d, count(*) AS n FROM users WHERE created_at >= ?1 GROUP BY d`,
    addDays(today, -29),
  );
  const active = await db.all<{ day: string; n: number }>(
    `SELECT day, count(DISTINCT user_id) AS n FROM activity_days WHERE day >= ?1 GROUP BY day`,
    addDays(today, -29),
  );
  const daily = [];
  for (let i = 29; i >= 0; i--) {
    const d = addDays(today, -i);
    daily.push({ day: d, signups: signups.find((s) => s.d === d)?.n ?? 0, active: active.find((a) => a.day === d)?.n ?? 0 });
  }
  const top = await db.all(
    `SELECT c.id, c.title, ${trendScore} AS score FROM cards c WHERE c.status = 'published' AND score > 0 ORDER BY score DESC, c.id LIMIT 10`,
    d7,
  );
  return {
    users: { total: r.total, new_7d: r.new7, new_30d: r.new30, dau: r.dau, wau: r.wau, mau: r.mau, premium: r.premium },
    retention: { cohort: cohort.length, d1: cohort.length ? d1 / cohort.length : 0, d7: cohort.length ? d7n / cohort.length : 0 },
    engagement: { ideas_read_7d: r.ideas, reactions_7d: r.reactions, comments_7d: r.comments, favorites_7d: r.favorites, shares_7d: r.shares },
    revenue: { gifts_30d: gifts, subscriptions: subs },
    moderation: { pending_contributions: r.pending, reported_comments: r.reported },
    content: { posts: r.posts, sources: r.sources },
    daily,
    top_posts: top,
  };
}
