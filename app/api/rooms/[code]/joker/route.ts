import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
  getRoomStateForRoom,
} from "../../../../../db/room-store";
import { isGameMode } from "../../../../../lib/game-bank";
import {
  isJokerType,
  type JokerType,
} from "../../../../../lib/jokers";

type ActiveRoundRow = {
  id: number;
  type: string;
  input_type: string;
  options_json: string;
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
      jokerType?: JokerType;
      prediction?: string;
    };
    if (!payload.playerId || !isJokerType(payload.jokerType)) {
      return Response.json(
        { error: "Joker bilgileri eksik." },
        { status: 400 },
      );
    }
    const room = await findRoom(code);
    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }
    const respondWithState = async (
      result: Record<string, unknown>,
      roomForState = room,
    ) =>
      Response.json({
        ...result,
        state: await getRoomStateForRoom(roomForState, payload.playerId),
      });
    if (room.play_style !== "rekabetci") {
      return Response.json(
        { error: "Jokerler yalnızca rekabetçi maçlarda kullanılabilir." },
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

    const db = getRawDb();
    const gameStartRound = Math.max(1, Number(room.game_start_round ?? 1));
    const existingUse = await db
      .prepare(
        `SELECT id FROM joker_uses
         WHERE room_id = ?
           AND player_id = ?
           AND game_start_round = ?
           AND joker_type = ?`,
      )
      .bind(
        room.id,
        payload.playerId,
        gameStartRound,
        payload.jokerType,
      )
      .first<{ id: number }>();
    if (existingUse) {
      return Response.json(
        { error: "Bu jokeri bu maçta zaten kullandın." },
        { status: 409 },
      );
    }

    const activeRound = room.current_round_id
      ? await db
          .prepare(
            "SELECT id, type, input_type, options_json FROM rounds WHERE id = ? AND room_id = ?",
          )
          .bind(room.current_round_id, room.id)
          .first<ActiveRoundRow>()
      : null;
    const responseCount = activeRound
      ? Number(
          (
            await db
              .prepare(
                "SELECT COUNT(*) AS count FROM responses WHERE round_id = ?",
              )
              .bind(activeRound.id)
              .first<{ count: number }>()
          )?.count ?? 0,
        )
      : 0;
    const playerHasResponded = activeRound
      ? Boolean(
          await db
            .prepare(
              "SELECT id FROM responses WHERE round_id = ? AND player_id = ?",
            )
            .bind(activeRound.id, payload.playerId)
            .first<{ id: number }>(),
        )
      : false;
    const reviewCount =
      activeRound?.type === "gizli_gorev"
        ? Number(
            (
              await db
                .prepare(
                  "SELECT COUNT(*) AS count FROM round_reviews WHERE round_id = ?",
                )
                .bind(activeRound.id)
                .first<{ count: number }>()
            )?.count ?? 0,
          )
        : 2;

    if (payload.jokerType === "change_game") {
      if (payload.playerId !== room.host_player_id) {
        return Response.json(
          { error: "Oyunu yalnızca oda sahibi değiştirebilir." },
          { status: 403 },
        );
      }
      if (!activeRound || responseCount > 0) {
        return Response.json(
          { error: "Oyun değiştirme jokeri yalnızca kimse cevaplamadan kullanılabilir." },
          { status: 409 },
        );
      }
      await db.batch([
        jokerInsert(
          db,
          room.id,
          payload.playerId,
          gameStartRound,
          payload.jokerType,
          activeRound.id,
          {},
        ),
        db
          .prepare("DELETE FROM rounds WHERE id = ? AND room_id = ?")
          .bind(activeRound.id, room.id),
        db
          .prepare(
            `UPDATE rooms
             SET current_round_id = NULL,
                 pending_rematch_mode = NULL,
                 pending_rematch_requested_by = NULL,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
          )
          .bind(room.id),
      ]);
      return respondWithState(
        { ok: true, changedGame: true },
        {
          ...room,
          current_round_id: null,
          pending_rematch_mode: null,
          pending_rematch_requested_by: null,
        },
      );
    }

    if (payload.jokerType === "rematch") {
      if (
        !activeRound ||
        responseCount < 2 ||
        reviewCount < 2 ||
        !isGameMode(activeRound.type)
      ) {
        return Response.json(
          { error: "Rövanş jokeri tamamlanmış bir turun sonunda kullanılabilir." },
          { status: 409 },
        );
      }
      const completed = await db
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
        .bind(room.id, gameStartRound)
        .first<{ count: number }>();
      if (Number(completed?.count ?? 0) >= Number(room.final_goal ?? 8)) {
        return Response.json(
          { error: "Final açıldıktan sonra rövanş isteği gönderilemez." },
          { status: 409 },
        );
      }
      if (room.pending_rematch_mode) {
        return Response.json(
          { error: "Bu tur için zaten bir rövanş isteği var." },
          { status: 409 },
        );
      }
      await db.batch([
        jokerInsert(
          db,
          room.id,
          payload.playerId,
          gameStartRound,
          payload.jokerType,
          activeRound.id,
          {},
        ),
        db
          .prepare(
            `UPDATE rooms
             SET pending_rematch_mode = ?,
                 pending_rematch_requested_by = ?,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
          )
          .bind(activeRound.type, payload.playerId, room.id),
      ]);
      return respondWithState(
        { ok: true, rematchMode: activeRound.type },
        {
          ...room,
          pending_rematch_mode: activeRound.type,
          pending_rematch_requested_by: payload.playerId,
        },
      );
    }

    if (!activeRound || playerHasResponded || responseCount >= 2) {
      return Response.json(
        { error: "Bu joker cevap kilitlenmeden önce kullanılmalı." },
        { status: 409 },
      );
    }

    if (payload.jokerType === "answer_guess") {
      if (
        activeRound.input_type !== "choice" &&
        activeRound.input_type !== "players"
      ) {
        return Response.json(
          { error: "Cevap tahmini jokeri yalnızca seçenekli turlarda kullanılabilir." },
          { status: 409 },
        );
      }
      const options = parseOptions(activeRound.options_json);
      const prediction = payload.prediction?.trim() ?? "";
      if (!prediction || !options.includes(prediction)) {
        return Response.json(
          { error: "Partnerin için geçerli bir cevap seçmelisin." },
          { status: 400 },
        );
      }
      await jokerInsert(
        db,
        room.id,
        payload.playerId,
        gameStartRound,
        payload.jokerType,
        activeRound.id,
        { prediction },
      ).run();
      return respondWithState({ ok: true });
    }

    if (
      payload.jokerType === "extra_time" &&
      ![
        "bes_saniye",
        "kelime_zinciri",
        "ciz_tahmin",
        "yasak_kelime",
        "hafiza",
      ].includes(activeRound.type)
    ) {
      return Response.json(
        { error: "Süre uzatma jokeri yalnızca süreli oyunlarda kullanılabilir." },
        { status: 409 },
      );
    }

    await jokerInsert(
      db,
      room.id,
      payload.playerId,
      gameStartRound,
      payload.jokerType,
      activeRound.id,
      {},
    ).run();
    return respondWithState({ ok: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Joker kullanılırken bir sorun oldu.";
    return Response.json(
      {
        error: message.includes("UNIQUE")
          ? "Bu jokeri bu maçta zaten kullandın."
          : message,
      },
      { status: message.includes("UNIQUE") ? 409 : 500 },
    );
  }
}

function jokerInsert(
  db: D1Database,
  roomId: string,
  playerId: string,
  gameStartRound: number,
  jokerType: JokerType,
  roundId: number | null,
  payload: Record<string, unknown>,
) {
  return db
    .prepare(
      `INSERT INTO joker_uses
        (room_id, player_id, game_start_round, joker_type, round_id, payload_json)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      roomId,
      playerId,
      gameStartRound,
      jokerType,
      roundId,
      JSON.stringify(payload),
    );
}

function parseOptions(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
