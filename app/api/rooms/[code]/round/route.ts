import {
  ensureSchema,
  getRawDb,
  recordUsageMetric,
  type RoomRow,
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

type RoundRoomRow = RoomRow & {
  players_json: string;
  completed_count: number;
  current_response_count: number;
  current_round_type: string | null;
  current_review_count: number;
  used_json: string;
  custom_cards_json: string;
  last_round_number: number;
};

type RoundPlayer = {
  id: string;
  room_id: string;
  name: string;
  slot: number;
  resume_token: string | null;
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
      mode?: GameMode;
    };
    const db = getRawDb();
    const room = await db
      .prepare(
        `SELECT room.*,
           COALESCE((
             SELECT json_group_array(
               json_object(
                 'id', player.id,
                 'room_id', player.room_id,
                 'name', player.name,
                 'slot', player.slot,
                 'resume_token', player.resume_token
               )
             )
             FROM (
               SELECT id, room_id, name, slot, resume_token
               FROM players
               WHERE room_id = room.id
               ORDER BY slot
             ) AS player
           ), '[]') AS players_json,
           (
             SELECT COUNT(*)
             FROM rounds completed_round
             WHERE completed_round.room_id = room.id
               AND completed_round.round_number >= room.game_start_round
               AND (
                 SELECT COUNT(*)
                 FROM responses completed_response
                 WHERE completed_response.round_id = completed_round.id
               ) >= 2
               AND (
                 completed_round.type <> 'gizli_gorev'
                 OR (
                   SELECT COUNT(*)
                   FROM round_reviews completed_review
                   WHERE completed_review.round_id = completed_round.id
                 ) >= 2
               )
           ) AS completed_count,
           CASE
             WHEN room.current_round_id IS NULL THEN 2
             ELSE (
               SELECT COUNT(*)
               FROM responses current_response
               WHERE current_response.round_id = room.current_round_id
             )
           END AS current_response_count,
           (
             SELECT current_round.type
             FROM rounds current_round
             WHERE current_round.id = room.current_round_id
           ) AS current_round_type,
           CASE
             WHEN room.current_round_id IS NULL THEN 2
             ELSE (
               SELECT COUNT(*)
               FROM round_reviews current_review
               WHERE current_review.round_id = room.current_round_id
             )
           END AS current_review_count,
           COALESCE((
             SELECT json_group_array(
               json_object(
                 'prompt', used_round.prompt,
                 'type', used_round.type,
                 'optionsJson', used_round.options_json
               )
             )
             FROM (
               SELECT prompt, type, options_json
               FROM rounds
               WHERE room_id = room.id
                 AND round_number >= room.game_start_round
               ORDER BY id ASC
             ) AS used_round
           ), '[]') AS used_json,
           COALESCE((
             SELECT json_group_array(
               json_object('kind', custom_card.kind, 'prompt', custom_card.prompt)
             )
             FROM (
               SELECT kind, prompt
               FROM custom_cards
               WHERE room_id = room.id
               ORDER BY id ASC
             ) AS custom_card
           ), '[]') AS custom_cards_json,
           (
             SELECT COALESCE(MAX(all_rounds.round_number), 0)
             FROM rounds all_rounds
             WHERE all_rounds.room_id = room.id
           ) AS last_round_number
         FROM rooms room
         WHERE room.code = ?`,
      )
      .bind(code)
      .first<RoundRoomRow>();
    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }
    if (payload.playerId !== room.host_player_id) {
      return Response.json(
        { error: "Oyun türünü ve yeni turu yalnızca oda sahibi seçebilir." },
        { status: 403 },
      );
    }

    const gameStartRound = Math.max(1, Number(room.game_start_round ?? 1));
    const players = parseJsonArray<RoundPlayer>(room.players_json);
    if (
      players.length !== 2 ||
      !players.some((player) => player.id === payload.playerId)
    ) {
      return Response.json(
        { error: "Yeni tur için iki oyuncu da odada olmalı." },
        { status: 400 },
      );
    }
    if (Number(room.completed_count ?? 0) >= Number(room.final_goal ?? 8)) {
      return Response.json(
        {
          error:
            "Bu oyun tamamlandı. Yeni oyun başlatmak için final ekranındaki seçeneği kullan.",
        },
        { status: 409 },
      );
    }

    if (room.current_round_id) {
      if (Number(room.current_response_count ?? 0) < 2) {
        return Response.json(
          { error: "Önce açık turu birlikte tamamlayın." },
          { status: 409 },
        );
      }
      if (
        room.current_round_type === "gizli_gorev" &&
        Number(room.current_review_count ?? 0) < 2
      ) {
        return Response.json(
          {
            error:
              "Önce ikiniz de partnerinizin gizli görevini değerlendirin.",
          },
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
    const used = {
      results: parseJsonArray<{
        prompt: string;
        type: string;
        optionsJson: string;
      }>(room.used_json),
    };
    const playedModes = used.results
      .map((row) => row.type)
      .filter(isGameMode);
    const mode = isGameMode(payload.mode)
      ? payload.mode
      : chooseRandomMode(modePool, playedModes);
    let card: GameCard;
    if (mode === "ozel") {
      const customCards = {
        results: parseJsonArray<{
          kind: string;
          prompt: string;
        }>(room.custom_cards_json),
      };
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
        used.results
          .filter((row) => row.type === mode)
          .map((row) => ({
            prompt: row.prompt,
            optionsJson: row.optionsJson,
          })),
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
    const roundNumber = Number(room.last_round_number ?? 0) + 1;
    const targetPlayer =
      mode === "tahmin" ||
      mode === "quiz" ||
      mode === "ciz_tahmin" ||
      mode === "yasak_kelime" ||
      mode === "kelime_zinciri"
        ? players[(roundNumber + 1) % 2]
        : null;

    const writeResults = await db.batch([
      db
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
        ),
      db
        .prepare(
          `UPDATE rooms
           SET current_round_id = (
                 SELECT MAX(id) FROM rounds WHERE room_id = ?
               ),
               pending_rematch_mode = NULL,
               pending_rematch_requested_by = NULL,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
        )
        .bind(room.id, room.id),
    ]);
    const insert = writeResults[0]?.results?.[0] as
      | { id: number }
      | undefined;

    if (!insert?.id) throw new Error("Tur kaydedilemedi.");
    await recordUsageMetric("rounds_started");
    const round = buildUnansweredRound({
      id: insert.id,
      roundNumber,
      gameStartRound,
      card,
      options,
      targetPlayer,
      players,
      viewerId: payload.playerId,
    });
    return Response.json(
      { roundId: insert.id, round },
      { status: 201 },
    );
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

function buildUnansweredRound({
  id,
  roundNumber,
  gameStartRound,
  card,
  options,
  targetPlayer,
  players,
  viewerId,
}: {
  id: number;
  roundNumber: number;
  gameStartRound: number;
  card: GameCard;
  options: string[];
  targetPlayer: RoundPlayer | null;
  players: RoundPlayer[];
  viewerId?: string;
}) {
  let prompt = card.prompt;
  let inputType: string = card.inputType;
  let visibleOptions = options;
  let solution: string | null = null;
  let forbiddenWords: string[] = [];

  if (card.type === "ciz_tahmin") {
    solution = options[0] ?? null;
    visibleOptions = [];
    if (viewerId === targetPlayer?.id) {
      inputType = "drawing";
      prompt = solution
        ? `“${solution}” kelimesini çiz. Harf veya sayı kullanma.`
        : "Gizli kelimeyi çiz.";
    } else {
      inputType = "waiting";
      prompt = `${targetPlayer?.name ?? "Partnerin"} gizli kelimeyi çiziyor.`;
      solution = null;
    }
  } else if (card.type === "yasak_kelime") {
    visibleOptions = [];
    if (viewerId === targetPlayer?.id) {
      inputType = "taboo";
      prompt =
        "Hedef kelimeyi aşağıdaki yasak sözcükleri kullanmadan anlat.";
      solution = options[0] ?? null;
      forbiddenWords = options.slice(1);
    } else {
      inputType = "guess";
      prompt = `${targetPlayer?.name ?? "Partnerin"} kelimeyi anlatıyor. Tahminini yaz.`;
    }
  } else if (card.type === "siralama") {
    inputType = "ranking";
  } else if (card.type === "gizli_gorev") {
    inputType = "done";
    visibleOptions = [];
    const viewer = players.find((player) => player.id === viewerId);
    const taskIndex = Math.max(0, (viewer?.slot ?? 1) - 1);
    prompt =
      options[taskIndex] ??
      "Sana özel görevi tamamla; partnerinin görevi şimdilik gizli.";
  } else if (card.type === "kelime_zinciri") {
    inputType =
      viewerId === targetPlayer?.id ? "word_chain" : "word_chain_waiting";
    visibleOptions = options.slice(0, 1);
    prompt =
      viewerId === targetPlayer?.id
        ? `Sıra sende: “${options[0] ?? ""}” kelimesinin son harfiyle yeni bir kelime yaz.`
        : `${targetPlayer?.name ?? "Partnerin"} zincire yeni kelimeyi ekliyor.`;
  } else if (card.type === "hafiza") {
    inputType = "memory";
  }

  return {
    id,
    number: Math.max(1, roundNumber - gameStartRound + 1),
    type: card.type,
    title: card.title,
    prompt,
    inputType,
    options: visibleOptions,
    targetPlayerId: targetPlayer?.id ?? null,
    targetPlayerName: targetPlayer?.name ?? null,
    responseCount: 0,
    hasResponded: false,
    revealed: false,
    answers: [],
    matched: null,
    solution,
    forbiddenWords,
    drawingData: null,
    rankings: [],
    rankingSimilarity: null,
    secretTasks: [],
    taskReview: null,
    wordChain:
      card.type === "kelime_zinciri"
        ? {
            entries: [],
            nextPlayerId: targetPlayer?.id ?? null,
            nextPlayerName: targetPlayer?.name ?? null,
            currentSeed: options[0] ?? "",
            completed: false,
            totalLinks: 4,
          }
        : null,
    memoryPairs:
      card.type === "hafiza"
        ? Math.max(4, Math.min(6, Math.floor(options.length / 2)))
        : null,
    pointsAwarded: {},
  };
}

function parseJsonArray<T>(value: string): T[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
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
