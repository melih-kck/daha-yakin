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
  type ScoringTaskReview,
} from "../lib/scoring";
import {
  JOKER_TYPES,
  type JokerType,
  type ScoringJokerUse,
} from "../lib/jokers";
import { nightPackName } from "../lib/night-packs";
import {
  formatMemoryAnswer,
  isCloseGuess,
  parseWordChainResult,
} from "../lib/mini-games";

export const DEFAULT_FINAL_GOAL = 8;
const DEFAULT_MODE_POOL_JSON = JSON.stringify(BUILT_IN_GAME_MODES);
const ROOM_RETENTION_DAYS = 30;
const METRIC_RETENTION_DAYS = 365;

export type UsageMetric =
  | "rooms_created"
  | "rooms_joined"
  | "rounds_started"
  | "new_games_started"
  | "rooms_deleted";

export type RoomRow = {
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
    | "secret_task"
    | "word_chain"
    | "memory";
  options_json: string;
  target_player_id: string | null;
};

type ResponseRow = {
  player_id: string;
  player_name: string;
  answer: string;
};

type TaskReviewRow = {
  round_id: number;
  reviewer_player_id: string;
  target_player_id: string;
  success: number;
};

type WordChainEntryRow = {
  sequence_no: number;
  player_id: string;
  player_name: string;
  word: string;
  elapsed_ms: number;
  timed_out: number;
};

function database() {
  if (!env.DB) {
    throw new Error("Oyun veritabanına şu anda ulaşılamıyor.");
  }
  return env.DB;
}

let schemaReady: Promise<void> | null = null;

export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = verifyOrInitializeSchema().catch((error) => {
      schemaReady = null;
      throw error;
    });
  }
  return schemaReady;
}

async function verifyOrInitializeSchema() {
  const db = database();
  try {
    await db.batch([
      db.prepare(
        `SELECT final_goal, game_mood, mode_pool, play_style, night_pack,
                custom_pack_name, game_start_round, current_round_id,
                pending_rematch_mode, pending_rematch_requested_by
         FROM rooms LIMIT 0`,
      ),
      db.prepare("SELECT resume_token FROM players LIMIT 0"),
      db.prepare("SELECT elapsed_ms FROM responses LIMIT 0"),
      db.prepare("SELECT id FROM custom_cards LIMIT 0"),
      db.prepare("SELECT id FROM joker_uses LIMIT 0"),
      db.prepare("SELECT id FROM round_reviews LIMIT 0"),
      db.prepare("SELECT id FROM word_chain_entries LIMIT 0"),
      db.prepare("SELECT metric FROM usage_metrics LIMIT 0"),
    ]);
  } catch {
    await initializeSchema();
  }
  await pruneExpiredData(db);
}

async function initializeSchema() {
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
    db.prepare(`CREATE TABLE IF NOT EXISTS round_reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      room_id TEXT NOT NULL,
      round_id INTEGER NOT NULL,
      reviewer_player_id TEXT NOT NULL,
      target_player_id TEXT NOT NULL,
      success INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(round_id, reviewer_player_id)
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS word_chain_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      room_id TEXT NOT NULL,
      round_id INTEGER NOT NULL,
      sequence_no INTEGER NOT NULL,
      player_id TEXT NOT NULL,
      word TEXT NOT NULL,
      elapsed_ms INTEGER NOT NULL,
      timed_out INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(round_id, sequence_no)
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
    db.prepare(`CREATE TABLE IF NOT EXISTS usage_metrics (
      day TEXT NOT NULL,
      metric TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(day, metric)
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
    db.prepare(
      "CREATE INDEX IF NOT EXISTS round_reviews_room_round_idx ON round_reviews(room_id, round_id)",
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS word_chain_entries_room_round_idx ON word_chain_entries(room_id, round_id)",
    ),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS rooms_updated_at_idx ON rooms(updated_at)",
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

async function pruneExpiredData(db: ReturnType<typeof database>) {
  const roomCutoff = `datetime('now', '-${ROOM_RETENTION_DAYS} days')`;
  await db.batch([
    db.prepare(
      `DELETE FROM responses
       WHERE round_id IN (
         SELECT round.id
         FROM rounds round
         JOIN rooms room ON room.id = round.room_id
         WHERE datetime(room.updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM round_reviews
       WHERE room_id IN (
         SELECT id FROM rooms WHERE datetime(updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM word_chain_entries
       WHERE room_id IN (
         SELECT id FROM rooms WHERE datetime(updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM joker_uses
       WHERE room_id IN (
         SELECT id FROM rooms WHERE datetime(updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM custom_cards
       WHERE room_id IN (
         SELECT id FROM rooms WHERE datetime(updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM rounds
       WHERE room_id IN (
         SELECT id FROM rooms WHERE datetime(updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM players
       WHERE room_id IN (
         SELECT id FROM rooms WHERE datetime(updated_at) < ${roomCutoff}
       )`,
    ),
    db.prepare(
      `DELETE FROM rooms WHERE datetime(updated_at) < ${roomCutoff}`,
    ),
    db.prepare(
      `DELETE FROM usage_metrics
       WHERE date(day) < date('now', '-${METRIC_RETENTION_DAYS} days')`,
    ),
  ]);
}

export function getRawDb() {
  return database();
}

export async function recordUsageMetric(metric: UsageMetric) {
  try {
    await database()
      .prepare(
        `INSERT INTO usage_metrics (day, metric, count)
         VALUES (date('now'), ?, 1)
         ON CONFLICT(day, metric)
         DO UPDATE SET count = count + 1`,
      )
      .bind(metric)
      .run();
  } catch (error) {
    console.warn(
      "Anonymous usage metric could not be recorded.",
      error instanceof Error ? error.message : error,
    );
  }
}

export async function deleteRoomData(roomId: string) {
  const db = database();
  await db.batch([
    db
      .prepare(
        `DELETE FROM responses
         WHERE round_id IN (SELECT id FROM rounds WHERE room_id = ?)`,
      )
      .bind(roomId),
    db.prepare("DELETE FROM round_reviews WHERE room_id = ?").bind(roomId),
    db.prepare("DELETE FROM word_chain_entries WHERE room_id = ?").bind(roomId),
    db.prepare("DELETE FROM joker_uses WHERE room_id = ?").bind(roomId),
    db.prepare("DELETE FROM custom_cards WHERE room_id = ?").bind(roomId),
    db.prepare("DELETE FROM rounds WHERE room_id = ?").bind(roomId),
    db.prepare("DELETE FROM players WHERE room_id = ?").bind(roomId),
    db.prepare("DELETE FROM rooms WHERE id = ?").bind(roomId),
  ]);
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
  const room = await findRoom(code);
  if (!room) return null;
  return getRoomStateForRoom(room, viewerId);
}

export async function getRoomStateForRoom(
  room: RoomRow,
  viewerId?: string | null,
) {
  const db = database();
  const gameStartRound = Math.max(1, Number(room.game_start_round ?? 1));
  const finalGoal = room.final_goal ?? DEFAULT_FINAL_GOAL;
  const modePool = parseModePool(room.mode_pool);
  const competitive = room.play_style === "rekabetci";

  const statements: D1PreparedStatement[] = [
    db
      .prepare(
        "SELECT id, room_id, name, slot, resume_token FROM players WHERE room_id = ? ORDER BY slot",
      )
      .bind(room.id),
    db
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
      .bind(room.id, gameStartRound),
    db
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
      .bind(room.id, gameStartRound),
    db
      .prepare(
        `SELECT created_by_player_id, COUNT(*) AS count
         FROM custom_cards
         WHERE room_id = ?
         GROUP BY created_by_player_id`,
      )
      .bind(room.id),
  ];

  let scoreRowsIndex = -1;
  let jokerRowsIndex = -1;
  let taskReviewHistoryIndex = -1;
  if (competitive) {
    scoreRowsIndex = statements.push(
      db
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
        .bind(room.id, gameStartRound),
    ) - 1;
    jokerRowsIndex = statements.push(
      db
        .prepare(
          `SELECT player_id, joker_type, round_id, payload_json
           FROM joker_uses
           WHERE room_id = ? AND game_start_round = ?
           ORDER BY id ASC`,
        )
        .bind(room.id, gameStartRound),
    ) - 1;
    taskReviewHistoryIndex = statements.push(
      db
        .prepare(
          `SELECT
             review.round_id,
             review.reviewer_player_id,
             review.target_player_id,
             review.success
           FROM round_reviews review
           JOIN rounds r ON r.id = review.round_id
           WHERE r.room_id = ?
             AND r.round_number >= ?
           ORDER BY review.id ASC`,
        )
        .bind(room.id, gameStartRound),
    ) - 1;
  }

  let activeRoundIndex = -1;
  let answerRowsIndex = -1;
  let taskReviewRowsIndex = -1;
  let wordChainRowsIndex = -1;
  if (room.current_round_id) {
    activeRoundIndex = statements.push(
      db
        .prepare("SELECT * FROM rounds WHERE id = ? AND room_id = ?")
        .bind(room.current_round_id, room.id),
    ) - 1;
    answerRowsIndex = statements.push(
      db
        .prepare(
          `SELECT x.player_id, p.name AS player_name, x.answer
           FROM responses x
           JOIN players p ON p.id = x.player_id
           WHERE x.round_id = ?
           ORDER BY p.slot`,
        )
        .bind(room.current_round_id),
    ) - 1;
    taskReviewRowsIndex = statements.push(
      db
        .prepare(
          `SELECT round_id, reviewer_player_id, target_player_id, success
           FROM round_reviews
           WHERE round_id = ?
           ORDER BY id ASC`,
        )
        .bind(room.current_round_id),
    ) - 1;
    wordChainRowsIndex = statements.push(
      db
        .prepare(
          `SELECT
             entry.sequence_no,
             entry.player_id,
             player.name AS player_name,
             entry.word,
             entry.elapsed_ms,
             entry.timed_out
           FROM word_chain_entries entry
           JOIN players player ON player.id = entry.player_id
           WHERE entry.round_id = ?
           ORDER BY entry.sequence_no ASC`,
        )
        .bind(room.current_round_id),
    ) - 1;
  }

  const batchResults = await db.batch(statements);
  const players = (batchResults[0]?.results ?? []) as PlayerRow[];
  const completed = batchResults[1]?.results?.[0] as
    | { count: number }
    | undefined;
  const compatibilityRow = batchResults[2]?.results?.[0] as
    | { played: number; matches: number }
    | undefined;
  const customCardRows = {
    results: (batchResults[3]?.results ?? []) as Array<{
      created_by_player_id: string;
      count: number;
    }>,
  };
  const completedRounds = Number(completed?.count ?? 0);
  const compatibilityPlayed = Number(compatibilityRow?.played ?? 0);
  const compatibilityMatches = Number(compatibilityRow?.matches ?? 0);
  const customCountByPlayer = new Map(
    customCardRows.results.map((row) => [
      row.created_by_player_id,
      Number(row.count),
    ]),
  );
  const scoreRows = {
    results:
      scoreRowsIndex >= 0
        ? ((batchResults[scoreRowsIndex]?.results ?? []) as ScoringResponse[])
        : [],
  };
  const jokerRows = {
    results:
      jokerRowsIndex >= 0
        ? ((batchResults[jokerRowsIndex]?.results ?? []) as ScoringJokerUse[])
        : [],
  };
  const taskReviewHistory = {
    results:
      taskReviewHistoryIndex >= 0
        ? ((batchResults[taskReviewHistoryIndex]?.results ??
            []) as ScoringTaskReview[])
        : [],
  };
  const scoring = calculateScores(
    players,
    scoreRows.results,
    jokerRows.results,
    taskReviewHistory.results,
  );
  const matchAwards = competitive
    ? calculateMatchAwards(
        players,
        scoreRows.results,
        jokerRows.results,
        taskReviewHistory.results,
      )
    : [];
  const activeRound =
    activeRoundIndex >= 0
      ? ((batchResults[activeRoundIndex]?.results?.[0] as RoundRow | undefined) ??
        null)
      : null;
  const answerRows =
    answerRowsIndex >= 0
      ? ((batchResults[answerRowsIndex]?.results ?? []) as ResponseRow[])
      : [];
  const taskReviewRows =
    taskReviewRowsIndex >= 0
      ? ((batchResults[taskReviewRowsIndex]?.results ?? []) as TaskReviewRow[])
      : [];
  const wordChainRows =
    wordChainRowsIndex >= 0
      ? ((batchResults[wordChainRowsIndex]?.results ??
          []) as WordChainEntryRow[])
      : [];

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
  let taskReview: {
    viewerHasReviewed: boolean;
    completed: boolean;
    partnerReviewedViewer: boolean | null;
    reviews: Array<{
      reviewerPlayerId: string;
      targetPlayerId: string;
      success: boolean;
    }>;
  } | null = null;
  let wordChain: {
    entries: Array<{
      sequence: number;
      playerId: string;
      playerName: string;
      word: string;
      timedOut: boolean;
    }>;
    nextPlayerId: string | null;
    nextPlayerName: string | null;
    initialSeed: string;
    currentSeed: string;
    completed: boolean;
    totalLinks: number;
    eliminatedPlayerId: string | null;
    eliminatedPlayerName: string | null;
    winnerPlayerId: string | null;
    winnerPlayerName: string | null;
  } | null = null;
  let memoryPairs: number | null = null;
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
        isCloseGuess(solution ?? "", guesser?.answer ?? "");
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
        isCloseGuess(targetWord, guesser?.answer ?? "");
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
      const partnerReview = taskReviewRows.find(
        (review) => review.target_player_id === viewerId,
      );
      taskReview = {
        viewerHasReviewed: taskReviewRows.some(
          (review) => review.reviewer_player_id === viewerId,
        ),
        completed: taskReviewRows.length >= 2,
        partnerReviewedViewer:
          partnerReview === undefined ? null : Boolean(partnerReview.success),
        reviews: taskReviewRows.map((review) => ({
          reviewerPlayerId: review.reviewer_player_id,
          targetPlayerId: review.target_player_id,
          success: Boolean(review.success),
        })),
      };
    }
  }

  if (activeRound?.type === "kelime_zinciri") {
    const startingPlayer =
      players.find(
        (player) => player.id === activeRound.target_player_id,
      ) ?? players[0];
    const eliminatedEntry = wordChainRows.find((entry) => entry.timed_out);
    const eliminatedPlayer = eliminatedEntry
      ? players.find((player) => player.id === eliminatedEntry.player_id) ?? null
      : null;
    const winnerPlayer = eliminatedPlayer
      ? players.find((player) => player.id !== eliminatedPlayer.id) ?? null
      : null;
    const nextPlayer =
      !eliminatedEntry && players.length === 2
        ? wordChainRows.length % 2 === 0
          ? startingPlayer
          : players.find((player) => player.id !== startingPlayer?.id) ?? null
        : null;
    const currentSeed =
      [...wordChainRows]
        .reverse()
        .find((entry) => !entry.timed_out)?.word ??
      rawOptions[0] ??
      "";
    wordChain = {
      entries: wordChainRows.map((entry) => ({
        sequence: Number(entry.sequence_no),
        playerId: entry.player_id,
        playerName: entry.player_name,
        word: entry.word,
        timedOut: Boolean(entry.timed_out),
      })),
      nextPlayerId: nextPlayer?.id ?? null,
      nextPlayerName: nextPlayer?.name ?? null,
      initialSeed: rawOptions[0] ?? "",
      currentSeed,
      completed: Boolean(eliminatedEntry),
      totalLinks: wordChainRows.filter((entry) => !entry.timed_out).length,
      eliminatedPlayerId: eliminatedPlayer?.id ?? null,
      eliminatedPlayerName: eliminatedPlayer?.name ?? null,
      winnerPlayerId: winnerPlayer?.id ?? null,
      winnerPlayerName: winnerPlayer?.name ?? null,
    };
    roundOptions = [currentSeed];
    if (!revealed) {
      roundInputType =
        viewerId === nextPlayer?.id ? "word_chain" : "word_chain_waiting";
      roundPrompt =
        viewerId === nextPlayer?.id
          ? `Sıra sende: “${currentSeed}” kelimesinin son harfiyle devam et. Süren dolarsa elenirsin.`
          : `${nextPlayer?.name ?? "Partnerin"} zincire yeni kelimeyi ekliyor.`;
    } else {
      roundInputType = "word_chain_waiting";
      roundMatched = null;
      roundAnswers = answerRows.map((response) => {
        const result = parseWordChainResult(response.answer);
        const isEliminated = response.player_id === eliminatedPlayer?.id;
        return {
          playerId: response.player_id,
          playerName: response.player_name,
          answer: `${result?.words.length ?? 0} geçerli kelime · ${
            isEliminated ? "süresi doldu" : "kazandı"
          }`,
        };
      });
    }
  }

  if (activeRound?.type === "hafiza") {
    roundInputType = "memory";
    memoryPairs = Math.max(4, Math.min(6, Math.floor(rawOptions.length / 2)));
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
          taskReview,
          wordChain,
          memoryPairs,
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
