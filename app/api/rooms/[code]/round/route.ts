import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
} from "../../../../../db/room-store";
import {
  chooseCard,
  chooseRandomMode,
  GAME_MODES,
  isGameMode,
  isGameMood,
  normalizeGameModes,
  type GameMode,
} from "../../../../../lib/game-bank";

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
      mode?: GameMode;
    };
    const room = await findRoom(code);
    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }
    const players = await getPlayers(room.id);
    if (
      players.length !== 2 ||
      !players.some((player) => player.id === payload.playerId)
    ) {
      return Response.json(
        { error: "Yeni tur için iki oyuncu da odada olmalı." },
        { status: 400 },
      );
    }

    const db = getRawDb();
    if (room.current_round_id) {
      const responseCount = await db
        .prepare("SELECT COUNT(*) AS count FROM responses WHERE round_id = ?")
        .bind(room.current_round_id)
        .first<{ count: number }>();
      if (Number(responseCount?.count ?? 0) < 2) {
        return Response.json(
          { error: "Önce açık turu birlikte tamamlayın." },
          { status: 409 },
        );
      }
    }

    const mood = isGameMood(room.game_mood) ? room.game_mood : "karisik";
    const modePool = parseModePool(room.mode_pool);
    if (isGameMode(payload.mode) && !modePool.includes(payload.mode)) {
      return Response.json(
        { error: "Bu oyun odanın seçili oyun havuzunda yok." },
        { status: 400 },
      );
    }
    const used = await db
      .prepare(
        "SELECT prompt, type FROM rounds WHERE room_id = ? ORDER BY id ASC",
      )
      .bind(room.id)
      .all<{ prompt: string; type: string }>();
    const playedModes = used.results
      .map((row) => row.type)
      .filter(isGameMode);
    const mode = isGameMode(payload.mode)
      ? payload.mode
      : chooseRandomMode(modePool, playedModes);
    const card = chooseCard(
      mode,
      used.results.slice(-24).map((row) => row.prompt),
      mood,
    );
    const options =
      card.inputType === "players"
        ? players.map((player) => player.name)
        : card.options ?? [];
    const lastRound = await db
      .prepare(
        "SELECT COALESCE(MAX(round_number), 0) AS number FROM rounds WHERE room_id = ?",
      )
      .bind(room.id)
      .first<{ number: number }>();
    const roundNumber = Number(lastRound?.number ?? 0) + 1;
    const targetPlayer =
      mode === "tahmin" || mode === "quiz"
        ? players[(roundNumber + 1) % 2]
        : null;

    const insert = await db
      .prepare(
        `INSERT INTO rounds
          (room_id, round_number, type, title, prompt, input_type, options_json, target_player_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         RETURNING id`,
      )
      .bind(
        room.id,
        roundNumber,
        card.type,
        card.title,
        card.prompt,
        card.inputType,
        JSON.stringify(options),
        targetPlayer?.id ?? null,
      )
      .first<{ id: number }>();

    if (!insert?.id) throw new Error("Tur kaydedilemedi.");
    await db
      .prepare(
        "UPDATE rooms SET current_round_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
      )
      .bind(insert.id, room.id)
      .run();

    return Response.json({ roundId: insert.id }, { status: 201 });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Yeni tur açılırken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}

function parseModePool(value: string | null | undefined): GameMode[] {
  try {
    const modes = normalizeGameModes(JSON.parse(value ?? ""));
    return modes.length ? modes : [...GAME_MODES];
  } catch {
    return [...GAME_MODES];
  }
}
