import { env } from "cloudflare:workers";
import {
  BUILT_IN_GAME_MODES,
  normalizeGameModes,
  type GameMode,
} from "../lib/game-bank";
import {
  calculateScores,
  calculateMatchAwards,
  type ScoringResponse,
} from "../lib/scoring";
import {
  JOKER_TYPES,
  type JokerType,
  type ScoringJokerUse,
} from "../lib/jokers";
import { nightPackName } from "../lib/night-packs";
import {
  formatMemoryAnswer,
  normalizeTurkishWord,
} from "../lib/mini-games";

export const DEFAULT_FINAL_GOAL = 8;
const DEFAULT_MODE_POOL_JSON = JSON.stringify(BUILT_IN_GAME_MODES);

type RoomRow = {
  id: string;
  code: string;
  host_player_id: string;
  final_message: string;
  final_goal: number;
  game_mood: string;
  mode_pool: string;
  play_style: string;
  night_pack: string;
  custom_pack_name: string;
  game_start_round: number;
  current_round_id: number | null;
  pending_rematch_mode: string | null;
  pending_rematch_requested_by: string | null;
};

type PlayerRow = {
  id: string;
  room_id: string;
  name: string;
  slot: number;
  resume_token: string | null;
};

type RoundRow = {
  id: number;
  room_id: string;
  round_number: number;
  type: string;
  title: string;
  prompt: string;
  input_type:
    | "choice"
    | "players"
    | "text"
    | "done"
    | "drawing"
    | "taboo"
    | "ranking"
    | "secret_task";
  options_json: string;
  target_player_id: string | null;
};

type ResponseRow = {
  player_id: string;
  player_name: string;
  answer: string;
};

function database() {
  if (!env.DB) {
    throw new Error("Oyun veritabanına şu anda ulaşılamıyor.");
  }
  return env.DB;
}

export async function ensureSchema() {
  const db = database();
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS rooms (
      id TEXT PRIMARY KEY NOT NULL,
      code TEXT NOT NULL UNIQUE,
      host_player_id TEXT NOT NULL,
      final_message TEXT NOT NULL,
      final_goal INTEGER NOT NULL DEFAULT 8,
      game_mood TEXT NOT NULL DEFAULT 'karisik',
      mode_pool TEXT NOT NULL DEFAULT '${DEFAULT_MODE_POOL_JSON}',
      play_style TEXT NOT NULL DEFAULT 'sakin',
      night_pack TEXT NOT NULL DEFAULT 'surpriz',
      custom_pack_name TEXT NOT NULL DEFAULT 'Bizim Gizli Paketimiz',
      game_start_round INTEGER NOT NULL DEFAULT 1,
      current_round_id INTEGER,
      pending_rematch_mode TEXT,
      pending_rematch_requested_by TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY NOT NULL,
      room_id TEXT NOT NULL,
      name TEXT NOT NULL,
      slot INTEGER NOT NULL,
      resume_token TEXT,
      joined_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_seen_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(room_id, slot)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS rounds (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      room_id TEXT NOT NULL,
      round_number INTEGER NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      prompt TEXT NOT NULL,
      input_type TEXT NOT NULL,
      options_json TEXT NOT NULL DEFAULT '[]',
      target_player_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      round_id INTEGER NOT NULL,
      player_id TEXT NOT NULL,
      answer TEXT NOT NULL,
      elapsed_ms INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(round_id, player_id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS custom_cards (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      room_id TEXT NOT NULL,
      created_by_player_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      prompt TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS joker_uses (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      room_id TEXT NOT NULL,
      player_id TEXT NOT NULL,
      game_start_round INTEGER NOT NULL,
      joker_type TEXT NOT NULL,
      round_id INTEGER,
      payload_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(room_id, player_id, game_start_round, joker_type)
    )`),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS players_room_idx ON players(room_id)",
    ),
    db.prepare("CREATE INDEX IF NOT EXISTS rounds_room_idx ON rounds(room_id)"),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS responses_round_idx ON responses(round_id)",
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS custom_cards_room_idx ON custom_cards(room_id)",
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS joker_uses_room_match_idx ON joker_uses(room_id, game_start_round)",
    ),
  ]);

  const roomColumns = await db
    .prepare("PRAGMA table_info(rooms)")
    .all<{ name: string }>();
  if (!roomColumns.results.some((column) => column.name === "final_goal")) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN final_goal INTEGER NOT NULL DEFAULT 8",
      )
      .run();
  }
  if (!roomColumns.results.some((column) => column.name === "game_mood")) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN game_mood TEXT NOT NULL DEFAULT 'karisik'",
      )
      .run();
  }
  if (!roomColumns.results.some((column) => column.name === "mode_pool")) {
    await db
      .prepare(
        `ALTER TABLE rooms
         ADD COLUMN mode_pool TEXT NOT NULL DEFAULT '${DEFAULT_MODE_POOL_JSON}'`,
      )
      .run();
  }
  if (!roomColumns.results.some((column) => column.name === "play_style")) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN play_style TEXT NOT NULL DEFAULT 'sakin'",
      )
      .run();
  }
  if (!roomColumns.results.some((column) => column.name === "night_pack")) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN night_pack TEXT NOT NULL DEFAULT 'surpriz'",
      )
      .run();
  }
  if (!roomColumns.results.some((column) => column.name === "custom_pack_name")) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN custom_pack_name TEXT NOT NULL DEFAULT 'Bizim Gizli Paketimiz'",
      )
      .run();
  }
  if (!roomColumns.results.some((column) => column.name === "game_start_round")) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN game_start_round INTEGER NOT NULL DEFAULT 1",
      )
      .run();
  }
  if (
    !roomColumns.results.some(
      (column) => column.name === "pending_rematch_mode",
    )
  ) {
    await db
      .prepare("ALTER TABLE rooms ADD COLUMN pending_rematch_mode TEXT")
      .run();
  }
  if (
    !roomColumns.results.some(
      (column) => column.name === "pending_rematch_requested_by",
    )
  ) {
    await db
      .prepare(
        "ALTER TABLE rooms ADD COLUMN pending_rematch_requested_by TEXT",
      )
      .run();
  }

  const playerColumns = await db
    .prepare("PRAGMA table_info(players)")
    .all<{ name: string }>();
  if (!playerColumns.results.some((column) => column.name === "resume_token")) {
    await db.prepare("ALTER TABLE players ADD COLUMN resume_token TEXT").run();
  }
  await db
    .prepare(
      "UPDATE players SET resume_token = upper(hex(randomblob(4))) WHERE resume_token IS NULL",
    )
    .run();
  await db
    .prepare(
      "CREATE UNIQUE INDEX IF NOT EXISTS players_resume_token_unique ON players(resume_token)",
    )
    .run();

  const responseColumns = await db
    .prepare("PRAGMA table_info(responses)")
    .all<{ name: string }>();
  if (!responseColumns.results.some((column) => column.name === "elapsed_ms")) {
    await db
      .prepare("ALTER TABLE responses ADD COLUMN elapsed_ms INTEGER")
      .run();
  }
}

export function getRawDb() {
  return database();
}

export async function findRoom(code: string) {
  return database()
    .prepare("SELECT * FROM rooms WHERE code = ?")
    .bind(code)
    .first<RoomRow>();
}

export async function getPlayers(roomId: string) {
  const result = await database()
    .prepare(
      "SELECT id, room_id, name, slot, resume_token FROM players WHERE room_id = ? ORDER BY slot",
    )
    .bind(roomId)
    .all<PlayerRow>();
  return result.results;
}

export async function getRoomState(code: string, viewerId?: string | null) {
  const db = database();
  const room = await findRoom(code);
  if (!room) return null;

  if (viewerId) {
    await db
      .prepare(
        "UPDATE players SET last_seen_at = CURRENT_TIMESTAMP WHERE id = ? AND room_id = ?",
      )
      .bind(viewerId, room.id)
      .run();
  }

  const players = await getPlayers(room.id);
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

  const completedRounds = Number(completed?.count ?? 0);
  const finalGoal = room.final_goal ?? DEFAULT_FINAL_GOAL;
  const modePool = parseModePool(room.mode_pool);
  const compatibilityRow = await db
    .prepare(
      `SELECT
         COUNT(*) AS played,
         COALESCE(SUM(
           CASE WHEN
             (SELECT COUNT(DISTINCT x.answer) FROM responses x WHERE x.round_id = r.id) = 1
           THEN 1 ELSE 0 END
         ), 0) AS matches
       FROM rounds r
       WHERE r.room_id = ?
         AND r.round_number >= ?
         AND r.type = 'uyum'
         AND (SELECT COUNT(*) FROM responses x WHERE x.round_id = r.id) >= 2`,
    )
    .bind(room.id, gameStartRound)
    .first<{ played: number; matches: number }>();
  const compatibilityPlayed = Number(compatibilityRow?.played ?? 0);
  const compatibilityMatches = Number(compatibilityRow?.matches ?? 0);
  const competitive = room.play_style === "rekabetci";
  const customCardRows = await db
    .prepare(
      `SELECT created_by_player_id, COUNT(*) AS count
       FROM custom_cards
       WHERE room_id = ?
       GROUP BY created_by_player_id`,
    )
    .bind(room.id)
    .all<{ created_by_player_id: string; count: number }>();
  const customCountByPlayer = new Map(
    customCardRows.results.map((row) => [
      row.created_by_player_id,
      Number(row.count),
    ]),
  );
  const scoreRows = competitive
    ? await db
        .prepare(
          `SELECT
             r.id AS round_id,
             x.id AS response_id,
             r.type,
             r.input_type,
             r.options_json,
             r.target_player_id,
             x.player_id,
             x.answer,
             x.elapsed_ms
           FROM rounds r
           JOIN responses x ON x.round_id = r.id
           WHERE r.room_id = ?
             AND r.round_number >= ?
             AND (SELECT COUNT(*) FROM responses c WHERE c.round_id = r.id) >= 2
           ORDER BY r.round_number ASC`,
        )
        .bind(room.id, gameStartRound)
        .all<ScoringResponse>()
    : { results: [] as ScoringResponse[] };
  const jokerRows = competitive
    ? await db
        .prepare(
          `SELECT player_id, joker_type, round_id, payload_json
           FROM joker_uses
           WHERE room_id = ? AND game_start_round = ?
           ORDER BY id ASC`,
        )
        .bind(room.id, gameStartRound)
        .all<ScoringJokerUse>()
    : { results: [] as ScoringJokerUse[] };
  const scoring = calculateScores(
    players,
    scoreRows.results,
    jokerRows.results,
  );
  const matchAwards = competitive
    ? calculateMatchAwards(players, scoreRows.results, jokerRows.results)
    : [];
  let activeRound: RoundRow | null = null;
  let answerRows: ResponseRow[] = [];

  if (room.current_round_id) {
    activeRound = await db
      .prepare("SELECT * FROM rounds WHERE id = ? AND room_id = ?")
      .bind(room.current_round_id, room.id)
      .first<RoundRow>();

    if (activeRound) {
      const answers = await db
        .prepare(
          `SELECT x.player_id, p.name AS player_name, x.answer
           FROM responses x
           JOIN players p ON p.id = x.player_id
           WHERE x.round_id = ?
           ORDER BY p.slot`,
        )
        .bind(activeRound.id)
        .all<ResponseRow>();
      answerRows = answers.results;
    }
  }

  const revealed = players.length === 2 && answerRows.length === 2;
  const targetPlayer = activeRound?.target_player_id
    ? players.find((player) => player.id === activeRound?.target_player_id)
    : null;
  const viewer = players.find((player) => player.id === viewerId);
  const viewerJokerUses = jokerRows.results.filter(
    (jokerUse) => jokerUse.player_id === viewerId,
  );
  const usedJokers = Array.from(
    new Set(
      viewerJokerUses
        .map((jokerUse) => jokerUse.joker_type)
        .filter((jokerType): jokerType is JokerType =>
          JOKER_TYPES.includes(jokerType as JokerType),
        ),
    ),
  );
  const activeJokers = activeRound
    ? viewerJokerUses
        .filter((jokerUse) => jokerUse.round_id === activeRound?.id)
        .map((jokerUse) => jokerUse.joker_type)
        .filter((jokerType): jokerType is JokerType =>
          JOKER_TYPES.includes(jokerType as JokerType),
        )
    : [];
  const predictionUse = activeRound
    ? viewerJokerUses.find(
        (jokerUse) =>
          jokerUse.round_id === activeRound?.id &&
          jokerUse.joker_type === "answer_guess",
      )
    : null;
  const predictionChoice = predictionUse
    ? parseJokerPayload(predictionUse.payload_json).prediction
    : null;
  const partnerResponse = answerRows.find(
    (response) => response.player_id !== viewerId,
  );
  const rawOptions = activeRound
    ? parseOptions(activeRound.options_json)
    : [];
  let roundPrompt = activeRound?.prompt ?? "";
  let roundInputType: string = activeRound?.input_type ?? "text";
  let roundOptions = rawOptions;
  let solution: string | null = null;
  let forbiddenWords: string[] = [];
  let drawingData: string | null = null;
  let rankings: Array<{
    playerId: string;
    playerName: string;
    order: string[];
  }> = [];
  let rankingSimilarity: number | null = null;
  let secretTasks: Array<{
    playerId: string;
    playerName: string;
    task: string;
  }> = [];
  let roundAnswers = revealed
    ? answerRows.map((response) => ({
        playerId: response.player_id,
        playerName: response.player_name,
        answer: response.answer,
      }))
    : [];
  let roundMatched: boolean | null =
    revealed &&
    activeRound &&
    (activeRound.type === "uyum" ||
      activeRound.type === "hangimiz" ||
      activeRound.type === "bes_saniye" ||
      activeRound.type === "hizli" ||
      activeRound.type === "tahmin" ||
      activeRound.type === "quiz" ||
      activeRound.type === "gelecek")
      ? answerRows[0]?.answer === answerRows[1]?.answer &&
        (activeRound.type !== "bes_saniye" ||
          answerRows.every(
            (response) => response.answer !== "Süre doldu",
          ))
      : null;

  if (activeRound?.type === "ciz_tahmin") {
    solution = rawOptions[0] ?? null;
    roundOptions = [];
    const drawerResponse = answerRows.find(
      (response) => response.player_id === activeRound?.target_player_id,
    );
    drawingData = drawerResponse?.answer ?? null;
    if (viewerId === activeRound.target_player_id) {
      roundInputType = "drawing";
      roundPrompt = solution
        ? `“${solution}” kelimesini çiz. Harf veya sayı kullanma.`
        : "Gizli kelimeyi çiz.";
    } else if (drawerResponse) {
      roundInputType = "guess";
      roundPrompt = `${targetPlayer?.name ?? "Partnerin"} çizimini tamamladı. Sence bu ne?`;
    } else {
      roundInputType = "waiting";
      roundPrompt = `${targetPlayer?.name ?? "Partnerin"} gizli kelimeyi çiziyor.`;
    }
    if (revealed) {
      const guesser = answerRows.find(
        (response) => response.player_id !== activeRound?.target_player_id,
      );
      roundMatched =
        Boolean(guesser && solution) &&
        normalizeAnswer(guesser?.answer ?? "") === normalizeAnswer(solution ?? "");
      roundAnswers = answerRows.map((response) => ({
        playerId: response.player_id,
        playerName: response.player_name,
        answer:
          response.player_id === activeRound?.target_player_id
            ? "Çizimini tamamladı"
            : response.answer,
      }));
    } else if (viewerId !== activeRound.target_player_id) {
      solution = null;
    }
  }

  if (activeRound?.type === "yasak_kelime") {
    const canSeeSecret =
      viewerId === activeRound.target_player_id || revealed;
    solution = canSeeSecret ? (rawOptions[0] ?? null) : null;
    forbiddenWords = canSeeSecret ? rawOptions.slice(1) : [];
    roundOptions = [];
    if (viewerId === activeRound.target_player_id) {
      roundInputType = "taboo";
      roundPrompt =
        "Hedef kelimeyi aşağıdaki yasak sözcükleri kullanmadan anlat.";
    } else {
      roundInputType = "guess";
      roundPrompt = `${targetPlayer?.name ?? "Partnerin"} kelimeyi anlatıyor. Tahminini yaz.`;
    }
    if (revealed) {
      const guesser = answerRows.find(
        (response) => response.player_id !== activeRound?.target_player_id,
      );
      const targetWord = rawOptions[0] ?? "";
      roundMatched =
        Boolean(guesser && targetWord) &&
        normalizeAnswer(guesser?.answer ?? "") === normalizeAnswer(targetWord);
      roundAnswers = answerRows.map((response) => ({
        playerId: response.player_id,
        playerName: response.player_name,
        answer:
          response.player_id === activeRound?.target_player_id
            ? "Kelimeyi anlattı"
            : response.answer,
      }));
    }
  }

  if (activeRound?.type === "siralama") {
    roundInputType = "ranking";
    if (revealed) {
      rankings = answerRows.map((response) => ({
        playerId: response.player_id,
        playerName: response.player_name,
        order: parseRanking(response.answer, rawOptions),
      }));
      rankingSimilarity =
        rankings.length === 2
          ? calculateRankingSimilarity(rankings[0].order, rankings[1].order)
          : 0;
      roundMatched = rankingSimilarity >= 75;
      roundAnswers = rankings.map((rankingItem) => ({
        playerId: rankingItem.playerId,
        playerName: rankingItem.playerName,
        answer: formatRanking(rankingItem.order),
      }));
    }
  }

  if (activeRound?.type === "gizli_gorev") {
    roundOptions = [];
    roundInputType = "done";
    const taskIndex = Math.max(0, (viewer?.slot ?? 1) - 1);
    roundPrompt =
      rawOptions[taskIndex] ??
      "Sana özel görevi tamamla; partnerinin görevi şimdilik gizli.";
    roundMatched = null;
    if (revealed) {
      secretTasks = players.map((player, index) => ({
        playerId: player.id,
        playerName: player.name,
        task: rawOptions[index] ?? "Gizli görev tamamlandı.",
      }));
      roundAnswers = secretTasks.map((task) => ({
        playerId: task.playerId,
        playerName: task.playerName,
        answer: task.task,
      }));
    }
  }

  if (activeRound?.type === "kelime_zinciri") {
    roundInputType = "word_chain";
    if (revealed) {
      const validAnswers = answerRows.filter(
        (response) => response.answer !== "Süre doldu",
      );
      roundMatched =
        validAnswers.length === 2 &&
        normalizeTurkishWord(validAnswers[0].answer) !==
          normalizeTurkishWord(validAnswers[1].answer);
    }
  }

  if (activeRound?.type === "hafiza") {
    roundInputType = "memory";
    roundMatched = null;
    if (revealed) {
      roundAnswers = answerRows.map((response) => ({
        playerId: response.player_id,
        playerName: response.player_name,
        answer: formatMemoryAnswer(response.answer),
      }));
    }
  }

  return {
    room: {
      code: room.code,
      hostPlayerId: room.host_player_id,
      completedRounds,
      finalUnlocked: completedRounds >= finalGoal,
      finalMessage: completedRounds >= finalGoal ? room.final_message : null,
      goal: finalGoal,
      mood: room.game_mood ?? "karisik",
      modePool,
      playStyle: competitive ? "rekabetci" : "sakin",
      nightPack: {
        id: room.night_pack ?? "surpriz",
        name: nightPackName(room.night_pack),
      },
      resumeToken:
        players.find((player) => player.id === viewerId)?.resume_token ?? null,
      customPack: {
        name: room.custom_pack_name ?? "Bizim Gizli Paketimiz",
        count: customCardRows.results.reduce(
          (total, row) => total + Number(row.count),
          0,
        ),
        contributions: players.map((player) => ({
          playerId: player.id,
          playerName: player.name,
          count: customCountByPlayer.get(player.id) ?? 0,
        })),
      },
    },
    compatibility: {
      played: compatibilityPlayed,
      matches: compatibilityMatches,
      percentage: compatibilityPlayed
        ? Math.round((compatibilityMatches / compatibilityPlayed) * 100)
        : 0,
    },
    scoreboard: players.map((player) => ({
      playerId: player.id,
      playerName: player.name,
      score: scoring.scores.get(player.id) ?? 0,
    })),
    matchAwards,
    jokers: {
      enabled: competitive,
      available: JOKER_TYPES.filter(
        (jokerType) => !usedJokers.includes(jokerType),
      ),
      used: usedJokers,
      active: activeJokers,
      prediction: predictionChoice
        ? {
            choice: predictionChoice,
            correct: revealed
              ? normalizeAnswer(predictionChoice) ===
                normalizeAnswer(partnerResponse?.answer ?? "")
              : null,
          }
        : null,
      pendingRematch:
        room.pending_rematch_mode && room.pending_rematch_requested_by
          ? {
              mode: room.pending_rematch_mode,
              requestedByPlayerId: room.pending_rematch_requested_by,
              requestedByPlayerName:
                players.find(
                  (player) =>
                    player.id === room.pending_rematch_requested_by,
                )?.name ?? "Partnerin",
            }
          : null,
    },
    players: players.map((player) => ({
      id: player.id,
      name: player.name,
      slot: player.slot,
    })),
    round: activeRound
      ? {
          id: activeRound.id,
          number: Math.max(1, activeRound.round_number - gameStartRound + 1),
          type: activeRound.type,
          title: activeRound.title,
          prompt: roundPrompt,
          inputType: roundInputType,
          options: roundOptions,
          targetPlayerId: activeRound.target_player_id,
          targetPlayerName: targetPlayer?.name ?? null,
          responseCount: answerRows.length,
          hasResponded: answerRows.some(
            (response) => response.player_id === viewerId,
          ),
          revealed,
          answers: roundAnswers,
          matched: roundMatched,
          solution:
            revealed ||
            viewerId === activeRound.target_player_id
              ? solution
              : null,
          forbiddenWords,
          drawingData,
          rankings,
          rankingSimilarity,
          secretTasks,
          pointsAwarded: scoring.byRound.get(activeRound.id) ?? {},
        }
      : null,
  };
}

function parseJokerPayload(value: string) {
  try {
    const parsed = JSON.parse(value) as { prediction?: unknown };
    return {
      prediction:
        typeof parsed.prediction === "string" ? parsed.prediction : null,
    };
  } catch {
    return { prediction: null };
  }
}

function parseModePool(value: string | null | undefined): GameMode[] {
  try {
    const modes = normalizeGameModes(JSON.parse(value ?? ""));
    return modes.length ? modes : [...BUILT_IN_GAME_MODES];
  } catch {
    return [...BUILT_IN_GAME_MODES];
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

function normalizeAnswer(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9çğıöşü]+/g, "");
}

function parseRanking(value: string, fallback: string[]) {
  try {
    const parsed = JSON.parse(value);
    if (
      Array.isArray(parsed) &&
      parsed.length === fallback.length &&
      parsed.every(
        (item) => typeof item === "string" && fallback.includes(item),
      ) &&
      new Set(parsed).size === fallback.length
    ) {
      return parsed.map(String);
    }
  } catch {
    // The fallback below keeps older or malformed answers readable.
  }
  return [...fallback];
}

function calculateRankingSimilarity(first: string[], second: string[]) {
  if (
    first.length !== 4 ||
    second.length !== 4 ||
    new Set([...first, ...second]).size !== 4
  ) {
    return 0;
  }
  const totalDistance = first.reduce(
    (total, item, index) =>
      total + Math.abs(index - second.indexOf(item)),
    0,
  );
  return Math.max(0, Math.round((1 - totalDistance / 8) * 100));
}

function formatRanking(order: string[]) {
  return order
    .map((item, index) => `${index + 1}. ${item}`)
    .join(" · ");
}
