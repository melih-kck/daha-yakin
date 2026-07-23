import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
} from "../../../../../db/room-store";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const payload = (await request.json()) as {
      playerId?: string;
      roundId?: number;
      answer?: string;
      elapsedMs?: number;
    };
    const answer = payload.answer?.trim().slice(0, 500) ?? "";
    const elapsedMs =
      typeof payload.elapsedMs === "number" &&
      Number.isFinite(payload.elapsedMs)
        ? Math.max(0, Math.min(60_000, Math.round(payload.elapsedMs)))
        : null;
    if (!payload.playerId || !payload.roundId || !answer) {
      return Response.json(
        { error: "Cevap bilgileri eksik." },
        { status: 400 },
      );
    }

    const room = await findRoom(rawCode.toUpperCase());
    if (!room || room.current_round_id !== Number(payload.roundId)) {
      return Response.json(
        { error: "Bu tur artık açık değil." },
        { status: 409 },
      );
    }
    const players = await getPlayers(room.id);
    if (!players.some((player) => player.id === payload.playerId)) {
      return Response.json(
        { error: "Bu oyuncu odada değil." },
        { status: 403 },
      );
    }

    await getRawDb()
      .prepare(
        `INSERT INTO responses (round_id, player_id, answer, elapsed_ms)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(round_id, player_id)
         DO UPDATE SET
           answer = excluded.answer,
           elapsed_ms = excluded.elapsed_ms,
           updated_at = CURRENT_TIMESTAMP`,
      )
      .bind(payload.roundId, payload.playerId, answer, elapsedMs)
      .run();

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Cevap kaydedilirken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}
