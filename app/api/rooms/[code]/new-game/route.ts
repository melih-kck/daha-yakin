import {
  ensureSchema,
  findRoom,
  getRawDb,
  getRoomStateForRoom,
  recordUsageMetric,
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
    const readResults = await db.batch([
      db
        .prepare(
          `SELECT COUNT(*) AS count FROM rounds r
           WHERE r.room_id = ?
             AND r.round_number >= ?
             AND (SELECT COUNT(*) FROM responses x WHERE x.round_id = r.id) >= 2
             AND (
               r.type <> 'gizli_gorev'
               OR (SELECT COUNT(*) FROM round_reviews review WHERE review.round_id = r.id) >= 2
             )`,
        )
        .bind(room.id, gameStartRound),
      db
        .prepare(
          "SELECT COALESCE(MAX(round_number), 0) AS number FROM rounds WHERE room_id = ?",
        )
        .bind(room.id),
    ]);
    const completed = readResults[0]?.results?.[0] as
      | { count: number }
      | undefined;

    if (Number(completed?.count ?? 0) < Number(room.final_goal ?? 8)) {
      return Response.json(
        { error: "Yeni oyun seçeneği final tamamlandıktan sonra açılır." },
        { status: 409 },
      );
    }

    const lastRound = readResults[1]?.results?.[0] as
      | { number: number }
      | undefined;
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
    await recordUsageMetric("new_games_started");

    const state = await getRoomStateForRoom(
      {
        ...room,
        current_round_id: null,
        game_start_round: nextGameStart,
        pending_rematch_mode: null,
        pending_rematch_requested_by: null,
      },
      payload.playerId,
    );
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
