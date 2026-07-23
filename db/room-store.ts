import { env } from "cloudflare:workers";
import {
  GAME_MODES,
  normalizeGameModes,
  type GameMode,
} from "../lib/game-bank";

export const DEFAULT_FINAL_GOAL = 8;
const DEFAULT_MODE_POOL_JSON = JSON.stringify(GAME_MODES);

type RoomRow = {
  id: string;
  code: string;
  host_player_id: string;
  final_message: string;
  final_goal: number;
  game_mood: string;
  mode_pool: string;
  play_style: string;
  current_round_id: number | null;
};

type PlayerRow = {
  id: string;
  room_id: string;
  name: string;
  slot: number;
};

type RoundRow = {
  id: number;
  room_id: string;
  round_number: number;
  type: string;
  title: string;
  prompt: string;
  input_type: "choice" | "players" | "text" | "done";
  options_json: string;
  target_player_id: string | null;
};

type ResponseRow = {
  player_id: string;
  player_name: string;
  answer: string;
};

type ScoreResponseRow = {
  round_id: number;
  type: string;
  target_player_id: string | null;
  player_id: string;
  answer: string;
  elapsed_ms: number | null;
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
      current_round_id INTEGER,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS players (
      id TEXT PRIMARY KEY NOT NULL,
      room_id TEXT NOT NULL,
      name TEXT NOT NULL,
      slot INTEGER NOT NULL,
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
    db.prepare(
      "CREATE INDEX IF NOT EXISTS players_room_idx ON players(room_id)",
    ),
    db.prepare("CREATE INDEX IF NOT EXISTS rounds_room_idx ON rounds(room_id)"),
    db.prepare(
      "CREATE INDEX IF NOT EXISTS responses_round_idx ON responses(round_id)",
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
    .prepare("SELECT id, room_id, name, slot FROM players WHERE room_id = ? ORDER BY slot")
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
  const completed = await db
    .prepare(
      `SELECT COUNT(*) AS count FROM rounds r
       WHERE r.room_id = ?
       AND (SELECT COUNT(*) FROM responses x WHERE x.round_id = r.id) >= 2`,
    )
    .bind(room.id)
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
         AND r.type = 'uyum'
         AND (SELECT COUNT(*) FROM responses x WHERE x.round_id = r.id) >= 2`,
    )
    .bind(room.id)
    .first<{ played: number; matches: number }>();
  const compatibilityPlayed = Number(compatibilityRow?.played ?? 0);
  const compatibilityMatches = Number(compatibilityRow?.matches ?? 0);
  const competitive = room.play_style === "rekabetci";
  const scoreRows = competitive
    ? await db
        .prepare(
          `SELECT
             r.id AS round_id,
             r.type,
             r.target_player_id,
             x.player_id,
             x.answer,
             x.elapsed_ms
           FROM rounds r
           JOIN responses x ON x.round_id = r.id
           WHERE r.room_id = ?
             AND (SELECT COUNT(*) FROM responses c WHERE c.round_id = r.id) >= 2
           ORDER BY r.round_number ASC`,
        )
        .bind(room.id)
        .all<ScoreResponseRow>()
    : { results: [] as ScoreResponseRow[] };
  const scoring = calculateScores(players, scoreRows.results);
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
    players: players.map((player) => ({
      id: player.id,
      name: player.name,
      slot: player.slot,
    })),
    round: activeRound
      ? {
          id: activeRound.id,
          number: activeRound.round_number,
          type: activeRound.type,
          title: activeRound.title,
          prompt: activeRound.prompt,
          inputType: activeRound.input_type,
          options: parseOptions(activeRound.options_json),
          targetPlayerId: activeRound.target_player_id,
          targetPlayerName: targetPlayer?.name ?? null,
          hasResponded: answerRows.some(
            (response) => response.player_id === viewerId,
          ),
          revealed,
          answers: revealed
            ? answerRows.map((response) => ({
                playerId: response.player_id,
                playerName: response.player_name,
                answer: response.answer,
              }))
            : [],
          matched:
            revealed &&
            (activeRound.type === "uyum" ||
              activeRound.type === "hangimiz" ||
              activeRound.type === "hizli" ||
              activeRound.type === "tahmin" ||
              activeRound.type === "quiz" ||
              activeRound.type === "gelecek")
              ? answerRows[0]?.answer === answerRows[1]?.answer
              : null,
          pointsAwarded: scoring.byRound.get(activeRound.id) ?? {},
        }
      : null,
  };
}

function calculateScores(players: PlayerRow[], rows: ScoreResponseRow[]) {
  const scores = new Map(players.map((player) => [player.id, 0]));
  const byRound = new Map<number, Record<string, number>>();
  const grouped = new Map<number, ScoreResponseRow[]>();

  for (const row of rows) {
    grouped.set(row.round_id, [...(grouped.get(row.round_id) ?? []), row]);
  }

  function award(roundId: number, playerId: string, points: number) {
    scores.set(playerId, (scores.get(playerId) ?? 0) + points);
    const roundAwards = byRound.get(roundId) ?? {};
    roundAwards[playerId] = (roundAwards[playerId] ?? 0) + points;
    byRound.set(roundId, roundAwards);
  }

  for (const [roundId, answers] of grouped) {
    if (answers.length < 2) continue;
    const type = answers[0].type;

    if (["uyum", "hangimiz", "hizli", "gelecek"].includes(type)) {
      if (answers[0].answer === answers[1].answer) {
        answers.forEach((answer) => award(roundId, answer.player_id, 1));
      }
      continue;
    }

    if (type === "tahmin" || type === "quiz") {
      const targetId = answers[0].target_player_id;
      const truth = answers.find((answer) => answer.player_id === targetId);
      const guesser = answers.find((answer) => answer.player_id !== targetId);
      if (truth && guesser && truth.answer === guesser.answer) {
        award(roundId, guesser.player_id, 2);
      }
      continue;
    }

    if (type === "bes_saniye") {
      const valid = answers.filter(
        (answer) =>
          answer.answer !== "Süre doldu" &&
          answer.elapsed_ms !== null &&
          answer.elapsed_ms <= 5000,
      );
      if (!valid.length) continue;
      const fastest = Math.min(...valid.map((answer) => answer.elapsed_ms ?? 5000));
      valid
        .filter((answer) => answer.elapsed_ms === fastest)
        .forEach((answer) => award(roundId, answer.player_id, 1));
      continue;
    }

    if (type === "gorev") {
      answers.forEach((answer) => award(roundId, answer.player_id, 1));
    }
  }

  return { scores, byRound };
}

function parseModePool(value: string | null | undefined): GameMode[] {
  try {
    const modes = normalizeGameModes(JSON.parse(value ?? ""));
    return modes.length ? modes : [...GAME_MODES];
  } catch {
    return [...GAME_MODES];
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
