import {
  ensureSchema,
  getRawDb,
  type UsageMetric,
} from "../../../db/room-store";

type MetricRow = {
  metric: UsageMetric;
  total: number;
};

const METRICS: UsageMetric[] = [
  "rooms_created",
  "rooms_joined",
  "rounds_started",
  "new_games_started",
  "rooms_deleted",
];

export async function GET() {
  try {
    await ensureSchema();
    const result = await getRawDb()
      .prepare(
        `SELECT metric, SUM(count) AS total
         FROM usage_metrics
         WHERE date(day) >= date('now', '-29 days')
         GROUP BY metric`,
      )
      .all<MetricRow>();
    const values = new Map(
      result.results.map((row) => [row.metric, Number(row.total ?? 0)]),
    );
    return Response.json(
      {
        periodDays: 30,
        events: Object.fromEntries(
          METRICS.map((metric) => [metric, values.get(metric) ?? 0]),
        ),
        privacy: "No room codes, names, answers or device identifiers.",
      },
      {
        headers: {
          "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
        },
      },
    );
  } catch {
    return Response.json(
      { error: "İstatistikler şu anda alınamıyor." },
      { status: 503 },
    );
  }
}
