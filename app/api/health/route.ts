import {
  ensureSchema,
  getRawDb,
} from "../../../db/room-store";

export async function GET() {
  try {
    await ensureSchema();
    const result = await getRawDb()
      .prepare("SELECT 1 AS ok")
      .first<{ ok: number }>();
    return Response.json(
      {
        service: "Daha Yakın",
        status: result?.ok === 1 ? "healthy" : "degraded",
        checkedAt: new Date().toISOString(),
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch {
    return Response.json(
      {
        service: "Daha Yakın",
        status: "unavailable",
        checkedAt: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}
