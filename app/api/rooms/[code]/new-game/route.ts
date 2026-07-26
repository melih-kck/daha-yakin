import {
  ensureSchema,
  findRoom,
  getRawDb,
  getRoomState,
} from "../../../../../db/room-store";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const code = rawCode.toUpperCase();
    const payload = (await request.json()) as { playerId?: string };
    const room = await findRoom(code);

    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }
    if (payload.playerId !== room.host_player_id) {
      return Response.json(
        { error: "Yeni oyunu yalnızca oda sahibi başlatabilir." },
        { status: 403 },
      );
    }

    const db = getRawDb();
    const gameStartRound = Math.max(1, Number(room.game_start_round ?? 1));
    const completed = await db
      .prepare(
        `SELECT COUNT(*) AS count FROM rounds r
         WHERE r.room_id = ?
           AND r.round_number >= ?
           AND (SELECT COUNT(*) FROM responses x WHERE x.round_id = r.id) >= 2`,
      )
      .bind(room.id, gameStartRound)
      .first<{ count: number }>();

    if (Number(completed?.count ?? 0) < Number(room.final_goal ?? 8)) {
      return Response.json(
        { error: "Yeni oyun seçeneği final tamamlandıktan sonra açılır." },
        { status: 409 },
      );
    }

    const lastRound = await db
      .prepare(
        "SELECT COALESCE(MAX(round_number), 0) AS number FROM rounds WHERE room_id = ?",
      )
      .bind(room.id)
      .first<{ number: number }>();
    const nextGameStart = Number(lastRound?.number ?? 0) + 1;

    await db
      .prepare(
        `UPDATE rooms
         SET current_round_id = NULL,
             game_start_round = ?,
             pending_rematch_mode = NULL,
             pending_rematch_requested_by = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      )
      .bind(nextGameStart, room.id)
      .run();

    const state = await getRoomState(code, payload.playerId);
    return Response.json({ ok: true, state });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Yeni oyun başlatılırken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}
