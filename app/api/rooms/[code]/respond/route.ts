import {
  ensureSchema,
  findRoom,
  getRawDb,
  getRoomStateForRoom,
} from "../../../../../db/room-store";
import {
  isValidWordChainAnswer,
  parseMemoryAnswer,
  wordChainLetter,
} from "../../../../../lib/mini-games";
import { timedLimitMs } from "../../../../../lib/jokers";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const code = rawCode.toUpperCase();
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

    const room = await findRoom(code);
    if (!room || room.current_round_id !== Number(payload.roundId)) {
      return Response.json(
        { error: "Bu tur artık açık değil." },
        { status: 409 },
      );
    }
    const db = getRawDb();
    const gameStartRound = Math.max(1, Number(room.game_start_round ?? 1));
    const readResults = await db.batch([
      db
        .prepare(
          "SELECT type, input_type, target_player_id, options_json FROM rounds WHERE id = ? AND room_id = ?",
        )
        .bind(payload.roundId, room.id),
      db
        .prepare(
          "SELECT id, room_id, name, slot, resume_token FROM players WHERE room_id = ? ORDER BY slot",
        )
        .bind(room.id),
      db
        .prepare(
          `SELECT id FROM joker_uses
           WHERE room_id = ?
             AND player_id = ?
             AND game_start_round = ?
             AND joker_type = 'extra_time'
             AND round_id = ?`,
        )
        .bind(
          room.id,
          payload.playerId,
          gameStartRound,
          payload.roundId,
        ),
      db
        .prepare(
          "SELECT answer FROM responses WHERE round_id = ? AND player_id = ?",
        )
        .bind(payload.roundId, payload.playerId),
    ]);
    const activeRound = readResults[0]?.results?.[0] as
      | {
        type: string;
        input_type: string;
        target_player_id: string | null;
        options_json: string;
      }
      | undefined;
    if (!activeRound) {
      return Response.json(
        { error: "Açık tur bulunamadı." },
        { status: 404 },
      );
    }
    const players = (readResults[1]?.results ?? []) as Array<{
      id: string;
    }>;
    if (!players.some((player) => player.id === payload.playerId)) {
      return Response.json(
        { error: "Bu oyuncu odada değil." },
        { status: 403 },
      );
    }

    const extraTimeUse = readResults[2]?.results?.[0] as
      | { id: number }
      | undefined;
    const existing = readResults[3]?.results?.[0] as
      | { answer: string }
      | undefined;
    const quickLimit =
      timedLimitMs(activeRound.type, Boolean(extraTimeUse)) ?? 5_000;
    const wordChainLimit =
      timedLimitMs(activeRound.type, Boolean(extraTimeUse)) ?? 10_000;
    const memoryLimit =
      timedLimitMs(activeRound.type, Boolean(extraTimeUse)) ?? 60_000;

    const roundOptions = parseOptions(activeRound.options_json);
    const timedOut =
      (activeRound.type === "bes_saniye" ||
        activeRound.type === "kelime_zinciri") &&
      rawAnswer === "Süre doldu";
    if (
      (activeRound.input_type === "choice" ||
        activeRound.input_type === "players") &&
      !timedOut &&
      !roundOptions.includes(rawAnswer)
    ) {
      return Response.json(
        { error: "Bu cevap turun geçerli seçeneklerinden biri değil." },
        { status: 400 },
      );
    }
    if (
      activeRound.type === "bes_saniye" &&
      !timedOut &&
      (elapsedMs === null || elapsedMs > quickLimit)
    ) {
      return Response.json(
        { error: "Hızlı tur süresi geçerli değil." },
        { status: 400 },
      );
    }
    if (activeRound.type === "kelime_zinciri") {
      const seed = roundOptions[0] ?? "";
      if (
        !timedOut &&
        (elapsedMs === null ||
          elapsedMs > wordChainLimit ||
          !isValidWordChainAnswer(seed, rawAnswer))
      ) {
        const letter = wordChainLetter(seed).toLocaleUpperCase("tr-TR");
        return Response.json(
          {
            error: letter
              ? `Kelimen “${letter}” harfiyle başlamalı ve yalnızca harf içermeli.`
              : "Kelime zinciri cevabı geçerli değil.",
          },
          { status: 400 },
        );
      }
    }
    if (
      activeRound.type === "hafiza" &&
      (elapsedMs === null ||
        elapsedMs > memoryLimit ||
        parseMemoryAnswer(rawAnswer) === null)
    ) {
      return Response.json(
        { error: "Hafıza turu sonucu geçerli değil." },
        { status: 400 },
      );
    }

    let answerLimit =
      activeRound.type === "siralama"
        ? 2_000
        : activeRound.type === "kelime_zinciri"
          ? 32
          : 500;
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
        const rankingOptions = JSON.parse(activeRound.options_json);
        if (
          !Array.isArray(order) ||
          order.length !== 4 ||
          order.some((item) => typeof item !== "string") ||
          new Set(order).size !== 4 ||
          !Array.isArray(rankingOptions) ||
          rankingOptions.length !== 4 ||
          order.some((item) => !rankingOptions.includes(item))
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
    const storedElapsedMs =
      activeRound.type === "bes_saniye"
        ? timedOut
          ? quickLimit
          : elapsedMs
        : activeRound.type === "kelime_zinciri"
          ? timedOut
            ? wordChainLimit
            : elapsedMs
          : activeRound.type === "hafiza"
            ? elapsedMs
            : null;

    if (existing) {
      if (existing.answer === answer) {
        const state = await getRoomStateForRoom(room, payload.playerId);
        return Response.json({ ok: true, locked: true, state });
      }
      return Response.json(
        { error: "Cevabın kilitlendi; bu turda değiştirilemez." },
        { status: 409 },
      );
    }

    const writeResults = await db.batch([
      db
        .prepare(
          `INSERT OR IGNORE INTO responses (round_id, player_id, answer, elapsed_ms)
           VALUES (?, ?, ?, ?)`,
        )
        .bind(payload.roundId, payload.playerId, answer, storedElapsedMs),
      db
        .prepare(
          "SELECT answer FROM responses WHERE round_id = ? AND player_id = ?",
        )
        .bind(payload.roundId, payload.playerId),
    ]);
    const locked = writeResults[1]?.results?.[0] as
      | { answer: string }
      | undefined;
    if (locked?.answer !== answer) {
      return Response.json(
        { error: "Cevabın kilitlendi; bu turda değiştirilemez." },
        { status: 409 },
      );
    }

    const state = await getRoomStateForRoom(room, payload.playerId);
    return Response.json({ ok: true, state });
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

function parseOptions(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
