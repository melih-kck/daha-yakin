import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
  getRoomState,
} from "../../../../../db/room-store";
import {
  BUILT_IN_GAME_MODES,
  chooseCard,
  chooseRandomMode,
  isGameMode,
  isGameMood,
  normalizeGameModes,
  type GameCard,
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
    if (payload.playerId !== room.host_player_id) {
      return Response.json(
        { error: "Oyun türünü ve yeni turu yalnızca oda sahibi seçebilir." },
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
    if (Number(completed?.count ?? 0) >= Number(room.final_goal ?? 8)) {
      return Response.json(
        {
          error:
            "Bu oyun tamamlandı. Yeni oyun başlatmak için final ekranındaki seçeneği kullan.",
        },
        { status: 409 },
      );
    }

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
        `SELECT prompt, type FROM rounds
         WHERE room_id = ? AND round_number >= ?
         ORDER BY id ASC`,
      )
      .bind(room.id, gameStartRound)
      .all<{ prompt: string; type: string }>();
    const playedModes = used.results
      .map((row) => row.type)
      .filter(isGameMode);
    const mode = isGameMode(payload.mode)
      ? payload.mode
      : chooseRandomMode(modePool, playedModes);
    let card: GameCard;
    if (mode === "ozel") {
      const customCards = await db
        .prepare(
          "SELECT kind, prompt FROM custom_cards WHERE room_id = ? ORDER BY id ASC",
        )
        .bind(room.id)
        .all<{ kind: string; prompt: string }>();
      if (!customCards.results.length) {
        return Response.json(
          { error: "Özel pakette henüz oynanacak kart yok." },
          { status: 409 },
        );
      }
      const usedCustomPrompts = new Set(
        used.results
          .filter((row) => row.type === "ozel")
          .map((row) => row.prompt),
      );
      const unusedCards = customCards.results.filter(
        (item) => !usedCustomPrompts.has(item.prompt),
      );
      const pool = unusedCards.length ? unusedCards : customCards.results;
      const customCard = pool[Math.floor(Math.random() * pool.length)];
      card = {
        type: "ozel",
        title: room.custom_pack_name || "Bizim Gizli Paketimiz",
        prompt: customCard.prompt,
        inputType: customCard.kind === "gorev" ? "done" : "text",
      };
    } else {
      card = chooseCard(
        mode,
        used.results.slice(-24).map((row) => row.prompt),
        mood,
      );
      if (mode === "hafiza" && card.options) {
        card = { ...card, options: shuffle(card.options) };
      }
    }
    const options =
      card.inputType === "players"
        ? playerChoiceOptions(players)
        : card.options ?? [];
    const lastRound = await db
      .prepare(
        "SELECT COALESCE(MAX(round_number), 0) AS number FROM rounds WHERE room_id = ?",
      )
      .bind(room.id)
      .first<{ number: number }>();
    const roundNumber = Number(lastRound?.number ?? 0) + 1;
    const targetPlayer =
      mode === "tahmin" ||
      mode === "quiz" ||
      mode === "ciz_tahmin" ||
      mode === "yasak_kelime"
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
        `UPDATE rooms
         SET current_round_id = ?,
             pending_rematch_mode = NULL,
             pending_rematch_requested_by = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      )
      .bind(insert.id, room.id)
      .run();

    const state = await getRoomState(code, payload.playerId);
    return Response.json({ roundId: insert.id, state }, { status: 201 });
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

function playerChoiceOptions(
  players: Array<{ name: string; slot: number }>,
) {
  const namesAreUnique =
    new Set(
      players.map((player) =>
        player.name.trim().toLocaleLowerCase("tr-TR"),
      ),
    ).size === players.length;
  return players.map((player) =>
    namesAreUnique
      ? player.name
      : `${player.name} · ${player.slot === 1 ? "Oda sahibi" : "Partner"}`,
  );
}

function shuffle<T>(items: T[]) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }
  return shuffled;
}

function parseModePool(value: string | null | undefined): GameMode[] {
  try {
    const modes = normalizeGameModes(JSON.parse(value ?? ""));
    return modes.length ? modes : [...BUILT_IN_GAME_MODES];
  } catch {
    return [...BUILT_IN_GAME_MODES];
  }
}
