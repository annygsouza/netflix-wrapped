import type { PoolClient } from "pg";

const weekdayLabels: Record<number, string> = {
  1: "segunda-feira",
  2: "terça-feira",
  3: "quarta-feira",
  4: "quinta-feira",
  5: "sexta-feira",
  6: "sábado",
  7: "domingo",
};

export class ImportNotFoundError extends Error {
  constructor() {
    super("A importação solicitada não existe ou ainda não foi concluída.");
    this.name = "ImportNotFoundError";
  }
}

export type AnalyticsResponse = {
  importId: string | null;
  totalEpisodes: number;
  dateRange: { from: string | null; to: string | null };
  ranking: Array<{ title: string; episodeCount: number }>;
  monthlyActivity: Array<{ month: string; episodeCount: number }>;
  monthlyLeaders: Array<{ month: string; title: string; episodeCount: number }>;
  favoriteWeekday: { weekday: number; label: string; episodeCount: number } | null;
};

export const getAnalytics = async (
  client: PoolClient,
  importId: string | undefined,
  rankingLimit: number,
): Promise<AnalyticsResponse> => {
  const filterValues = [importId ?? null];
  const filteredHistory = `
    FROM public.viewing_history AS vh
    INNER JOIN public.imports AS i ON i.id = vh.import_id
    WHERE i.status = 'completed'
      AND ($1::uuid IS NULL OR vh.import_id = $1::uuid)`;

  if (importId) {
    const importResult = await client.query(
      `SELECT id FROM public.imports WHERE id = $1 AND status = 'completed'`,
      [importId],
    );

    if (importResult.rowCount === 0) {
      throw new ImportNotFoundError();
    }
  }

  const summaryResult = await client.query<{
    totalEpisodes: number;
    fromDate: string | null;
    toDate: string | null;
  }>(
    `SELECT
       COUNT(vh.id)::int AS "totalEpisodes",
       to_char(MIN(vh.watched_at), 'YYYY-MM-DD') AS "fromDate",
       to_char(MAX(vh.watched_at), 'YYYY-MM-DD') AS "toDate"
     ${filteredHistory}`,
    filterValues,
  );

  const rankingResult = await client.query<{ title: string; episodeCount: number }>(
    `SELECT MIN(vh.original_title) AS title, COUNT(*)::int AS "episodeCount"
     ${filteredHistory}
     GROUP BY vh.normalized_title
     ORDER BY COUNT(*) DESC, vh.normalized_title ASC
     LIMIT $2`,
    [...filterValues, rankingLimit],
  );

  const monthlyResult = await client.query<{ month: string; episodeCount: number }>(
    `WITH filtered AS (
       SELECT vh.watched_at
       ${filteredHistory}
     ), bounds AS (
       SELECT date_trunc('month', MIN(watched_at)) AS first_month,
              date_trunc('month', MAX(watched_at)) AS last_month
       FROM filtered
     ), months AS (
       SELECT generate_series(first_month, last_month, INTERVAL '1 month') AS month
       FROM bounds
       WHERE first_month IS NOT NULL
     ), counts AS (
       SELECT date_trunc('month', watched_at) AS month, COUNT(*)::int AS episode_count
       FROM filtered
       GROUP BY date_trunc('month', watched_at)
     )
     SELECT to_char(months.month, 'YYYY-MM') AS month,
            COALESCE(counts.episode_count, 0)::int AS "episodeCount"
     FROM months
     LEFT JOIN counts ON counts.month = months.month
     ORDER BY months.month ASC`,
    filterValues,
  );

  const leadersResult = await client.query<{
    month: string;
    title: string;
    episodeCount: number;
  }>(
    `WITH monthly_titles AS (
       SELECT to_char(date_trunc('month', vh.watched_at), 'YYYY-MM') AS month,
              vh.normalized_title,
              MIN(vh.original_title) AS title,
              COUNT(*)::int AS episode_count
       ${filteredHistory}
       GROUP BY date_trunc('month', vh.watched_at), vh.normalized_title
     ), ranked AS (
       SELECT month, title, normalized_title, episode_count,
              ROW_NUMBER() OVER (
                PARTITION BY month
                ORDER BY episode_count DESC, normalized_title ASC
              ) AS position
       FROM monthly_titles
     )
     SELECT month, title, episode_count AS "episodeCount"
     FROM ranked
     WHERE position = 1
     ORDER BY month ASC`,
    filterValues,
  );

  const weekdayResult = await client.query<{ weekday: number; episodeCount: number }>(
    `SELECT EXTRACT(ISODOW FROM vh.watched_at)::int AS weekday,
            COUNT(*)::int AS "episodeCount"
     ${filteredHistory}
     GROUP BY EXTRACT(ISODOW FROM vh.watched_at)
     ORDER BY COUNT(*) DESC, weekday ASC
     LIMIT 1`,
    filterValues,
  );

  const summary = summaryResult.rows[0];
  const favorite = weekdayResult.rows[0];

  return {
    importId: importId ?? null,
    totalEpisodes: summary.totalEpisodes,
    dateRange: { from: summary.fromDate, to: summary.toDate },
    ranking: rankingResult.rows,
    monthlyActivity: monthlyResult.rows,
    monthlyLeaders: leadersResult.rows,
    favoriteWeekday: favorite
      ? {
          weekday: favorite.weekday,
          label: weekdayLabels[favorite.weekday],
          episodeCount: favorite.episodeCount,
        }
      : null,
  };
};