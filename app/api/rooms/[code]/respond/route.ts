import {
  ensureSchema,
  getRawDb,
} from "../../../../../db/room-store";
import {
  isValidWordChainAnswer,
  parseMemoryAnswer,
  wordChainLetter,
} from "../../../../../lib/mini-games";
import { timedLimitMs } from "../../../../../lib/jokers";

type ResponseContext = {
  room_id: string;
  current_round_id: number | null;
  type: string | null;
  input_type: string | null;
  target_player_id: string | null;
  options_json: string | null;
  is_player: number;
  has_extra_time: number;
  existing_answer: string | null;
};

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

    const db = getRawDb();
    const context = await db
      .prepare(
        `SELECT
           room.id AS room_id,
           room.current_round_id,
           active_round.type,
           active_round.input_type,
           active_round.target_player_id,
           active_round.options_json,
           EXISTS(
             SELECT 1
             FROM players player
             WHERE player.room_id = room.id AND player.id = ?
           ) AS is_player,
           EXISTS(
             SELECT 1
             FROM joker_uses joker
             WHERE joker.room_id = room.id
               AND joker.player_id = ?
               AND joker.game_start_round = room.game_start_round
               AND joker.joker_type = 'extra_time'
               AND joker.round_id = ?
           ) AS has_extra_time,
           existing_response.answer AS existing_answer
         FROM rooms room
         LEFT JOIN rounds active_round
           ON active_round.id = ? AND active_round.room_id = room.id
         LEFT JOIN responses existing_response
           ON existing_response.round_id = ? AND existing_response.player_id = ?
         WHERE room.code = ?`,
      )
      .bind(
        payload.playerId,
        payload.playerId,
        payload.roundId,
        payload.roundId,
        payload.roundId,
        payload.playerId,
        code,
      )
      .first<ResponseContext>();
    if (
      !context ||
      context.current_round_id !== Number(payload.roundId)
    ) {
      return Response.json(
        { error: "Bu tur artık açık değil." },
        { status: 409 },
      );
    }
    const activeRound =
      context.type && context.input_type && context.options_json
        ? {
            type: context.type,
            input_type: context.input_type,
            target_player_id: context.target_player_id,
            options_json: context.options_json,
          }
        : null;
    if (!activeRound) {
      return Response.json(
        { error: "Açık tur bulunamadı." },
        { status: 404 },
      );
    }
    if (!context.is_player) {
      return Response.json(
        { error: "Bu oyuncu odada değil." },
        { status: 403 },
      );
    }

    const existing = context.existing_answer
      ? { answer: context.existing_answer }
      : undefined;
    const quickLimit =
      timedLimitMs(activeRound.type, Boolean(context.has_extra_time)) ?? 5_000;
    const wordChainLimit =
      timedLimitMs(activeRound.type, Boolean(context.has_extra_time)) ?? 10_000;
    const memoryLimit =
      timedLimitMs(activeRound.type, Boolean(context.has_extra_time)) ?? 60_000;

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
        return Response.json({ ok: true, locked: true });
      }
      return Response.json(
        { error: "Cevabın kilitlendi; bu turda değiştirilemez." },
        { status: 409 },
      );
    }

    const locked = await db
      .prepare(
        `INSERT INTO responses (round_id, player_id, answer, elapsed_ms)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(round_id, player_id) DO UPDATE
           SET answer = responses.answer
         RETURNING answer`,
      )
      .bind(payload.roundId, payload.playerId, answer, storedElapsedMs)
      .first<{ answer: string }>();
    if (locked?.answer !== answer) {
      return Response.json(
        { error: "Cevabın kilitlendi; bu turda değiştirilemez." },
        { status: 409 },
      );
    }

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

function parseOptions(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
