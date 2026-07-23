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
    const rawAnswer = payload.answer?.trim() ?? "";
    const elapsedMs =
      typeof payload.elapsedMs === "number" &&
      Number.isFinite(payload.elapsedMs)
        ? Math.max(0, Math.min(60_000, Math.round(payload.elapsedMs)))
        : null;
    if (!payload.playerId || !payload.roundId || !rawAnswer) {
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
    const activeRound = await getRawDb()
      .prepare(
        "SELECT type, input_type, target_player_id, options_json FROM rounds WHERE id = ? AND room_id = ?",
      )
      .bind(payload.roundId, room.id)
      .first<{
        type: string;
        input_type: string;
        target_player_id: string | null;
        options_json: string;
      }>();
    if (!activeRound) {
      return Response.json(
        { error: "Açık tur bulunamadı." },
        { status: 404 },
      );
    }
    const players = await getPlayers(room.id);
    if (!players.some((player) => player.id === payload.playerId)) {
      return Response.json(
        { error: "Bu oyuncu odada değil." },
        { status: 403 },
      );
    }

    let answerLimit = activeRound.type === "siralama" ? 2_000 : 500;
    if (
      activeRound.type === "ciz_tahmin" &&
      activeRound.target_player_id === payload.playerId
    ) {
      answerLimit = 64_000;
      if (rawAnswer.length > answerLimit) {
        return Response.json(
          { error: "Çizim çok ayrıntılı oldu; birkaç çizgiyi geri alıp yeniden dene." },
          { status: 400 },
        );
      }
      try {
        const strokes = JSON.parse(rawAnswer);
        if (
          !Array.isArray(strokes) ||
          strokes.length > 120 ||
          strokes.some(
            (stroke) =>
              !Array.isArray(stroke) ||
              stroke.length < 2 ||
              stroke.length > 180 ||
              stroke.some(
                (point) =>
                  !Array.isArray(point) ||
                  point.length !== 2 ||
                  point.some(
                    (coordinate) =>
                      typeof coordinate !== "number" ||
                      !Number.isInteger(coordinate) ||
                      coordinate < 0 ||
                      coordinate > 1000,
                  ),
              ),
          )
        ) {
          throw new Error("invalid drawing");
        }
      } catch {
        return Response.json(
          { error: "Çizim verisi geçerli değil." },
          { status: 400 },
        );
      }
    }
    if (activeRound.type === "siralama") {
      if (rawAnswer.length > answerLimit) {
        return Response.json(
          { error: "Sıralama bilgisi çok uzun." },
          { status: 400 },
        );
      }
      try {
        const order = JSON.parse(rawAnswer);
        const roundOptions = JSON.parse(activeRound.options_json);
        if (
          !Array.isArray(order) ||
          order.length !== 4 ||
          order.some((item) => typeof item !== "string") ||
          new Set(order).size !== 4 ||
          !Array.isArray(roundOptions) ||
          roundOptions.length !== 4 ||
          order.some((item) => !roundOptions.includes(item))
        ) {
          throw new Error("invalid ranking");
        }
      } catch {
        return Response.json(
          { error: "Sıralama bilgisi geçerli değil." },
          { status: 400 },
        );
      }
    }
    const answer =
      activeRound.type === "siralama" ||
      (activeRound.type === "ciz_tahmin" &&
        activeRound.target_player_id === payload.playerId)
        ? rawAnswer
        : rawAnswer.slice(0, answerLimit);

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
