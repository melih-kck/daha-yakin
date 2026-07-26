import {
  ensureSchema,
  getPlayers,
  getRawDb,
  getRoomState,
} from "../../../../../db/room-store";

type ReviewContext = {
  room_id: string;
  current_round_id: number | null;
  type: string | null;
  response_count: number;
  is_player: number;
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
      success?: boolean;
    };
    if (
      !payload.playerId ||
      !payload.roundId ||
      typeof payload.success !== "boolean"
    ) {
      return Response.json(
        { error: "Görev değerlendirmesi eksik." },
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
           (
             SELECT COUNT(*) FROM responses response
             WHERE response.round_id = active_round.id
           ) AS response_count,
           EXISTS(
             SELECT 1 FROM players player
             WHERE player.room_id = room.id AND player.id = ?
           ) AS is_player
         FROM rooms room
         LEFT JOIN rounds active_round
           ON active_round.id = ? AND active_round.room_id = room.id
         WHERE room.code = ?`,
      )
      .bind(payload.playerId, payload.roundId, code)
      .first<ReviewContext>();
    if (
      !context ||
      context.current_round_id !== Number(payload.roundId) ||
      context.type !== "gizli_gorev"
    ) {
      return Response.json(
        { error: "Bu gizli görev turu artık açık değil." },
        { status: 409 },
      );
    }
    if (!context.is_player) {
      return Response.json(
        { error: "Bu oyuncu odada değil." },
        { status: 403 },
      );
    }
    if (Number(context.response_count) < 2) {
      return Response.json(
        { error: "Değerlendirmeden önce iki görev de tamamlanmalı." },
        { status: 409 },
      );
    }
    const players = await getPlayers(context.room_id);
    const targetPlayer = players.find(
      (player) => player.id !== payload.playerId,
    );
    if (!targetPlayer) {
      return Response.json(
        { error: "Değerlendirilecek partner bulunamadı." },
        { status: 409 },
      );
    }

    const inserted = await db
      .prepare(
        `INSERT INTO round_reviews
           (room_id, round_id, reviewer_player_id, target_player_id, success)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(round_id, reviewer_player_id) DO NOTHING
         RETURNING success`,
      )
      .bind(
        context.room_id,
        payload.roundId,
        payload.playerId,
        targetPlayer.id,
        payload.success ? 1 : 0,
      )
      .first<{ success: number }>();
    if (!inserted) {
      const locked = await db
        .prepare(
          `SELECT success FROM round_reviews
           WHERE round_id = ? AND reviewer_player_id = ?`,
        )
        .bind(payload.roundId, payload.playerId)
        .first<{ success: number }>();
      if (Boolean(locked?.success) !== payload.success) {
        return Response.json(
          { error: "Değerlendirmen kilitlendi; bu turda değiştirilemez." },
          { status: 409 },
        );
      }
    }

    const state = await getRoomState(code, payload.playerId);
    return Response.json({ ok: true, state });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Görev değerlendirmesi kaydedilemedi.",
      },
      { status: 500 },
    );
  }
}
