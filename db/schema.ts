import { sql } from "drizzle-orm";
import {
  integer,
  index,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable(
  "rooms",
  {
    id: text("id").primaryKey(),
    code: text("code").notNull(),
    hostPlayerId: text("host_player_id").notNull(),
    finalMessage: text("final_message").notNull(),
    finalGoal: integer("final_goal").notNull().default(8),
    gameMood: text("game_mood").notNull().default("karisik"),
    modePool: text("mode_pool")
      .notNull()
      .default(
        '["uyum","tahmin","sohbet","ani","gorev","hizli","gelecek","emoji"]',
      ),
    playStyle: text("play_style").notNull().default("sakin"),
    nightPack: text("night_pack").notNull().default("surpriz"),
    customPackName: text("custom_pack_name")
      .notNull()
      .default("Bizim Gizli Paketimiz"),
    gameStartRound: integer("game_start_round").notNull().default(1),
    currentRoundId: integer("current_round_id"),
    pendingRematchMode: text("pending_rematch_mode"),
    pendingRematchRequestedBy: text("pending_rematch_requested_by"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("rooms_code_unique").on(table.code),
    index("rooms_updated_at_idx").on(table.updatedAt),
  ],
);

export const players = sqliteTable(
  "players",
  {
    id: text("id").primaryKey(),
    roomId: text("room_id").notNull(),
    name: text("name").notNull(),
    slot: integer("slot").notNull(),
    resumeToken: text("resume_token"),
    joinedAt: text("joined_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    lastSeenAt: text("last_seen_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("players_room_slot_unique").on(table.roomId, table.slot),
    uniqueIndex("players_resume_token_unique").on(table.resumeToken),
  ],
);

export const customCards = sqliteTable("custom_cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomId: text("room_id").notNull(),
  createdByPlayerId: text("created_by_player_id").notNull(),
  kind: text("kind").notNull(),
  prompt: text("prompt").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const rounds = sqliteTable("rounds", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomId: text("room_id").notNull(),
  roundNumber: integer("round_number").notNull(),
  type: text("type").notNull(),
  title: text("title").notNull(),
  prompt: text("prompt").notNull(),
  inputType: text("input_type").notNull(),
  optionsJson: text("options_json").notNull().default("[]"),
  targetPlayerId: text("target_player_id"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const responses = sqliteTable(
  "responses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roundId: integer("round_id").notNull(),
    playerId: text("player_id").notNull(),
    answer: text("answer").notNull(),
    elapsedMs: integer("elapsed_ms"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
    updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("responses_round_player_unique").on(
      table.roundId,
      table.playerId,
    ),
  ],
);

export const roundReviews = sqliteTable(
  "round_reviews",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roomId: text("room_id").notNull(),
    roundId: integer("round_id").notNull(),
    reviewerPlayerId: text("reviewer_player_id").notNull(),
    targetPlayerId: text("target_player_id").notNull(),
    success: integer("success").notNull(),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("round_reviews_round_reviewer_unique").on(
      table.roundId,
      table.reviewerPlayerId,
    ),
  ],
);

export const wordChainEntries = sqliteTable(
  "word_chain_entries",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roomId: text("room_id").notNull(),
    roundId: integer("round_id").notNull(),
    sequenceNo: integer("sequence_no").notNull(),
    playerId: text("player_id").notNull(),
    word: text("word").notNull(),
    elapsedMs: integer("elapsed_ms").notNull(),
    timedOut: integer("timed_out").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("word_chain_entries_round_sequence_unique").on(
      table.roundId,
      table.sequenceNo,
    ),
  ],
);

export const jokerUses = sqliteTable(
  "joker_uses",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    roomId: text("room_id").notNull(),
    playerId: text("player_id").notNull(),
    gameStartRound: integer("game_start_round").notNull(),
    jokerType: text("joker_type").notNull(),
    roundId: integer("round_id"),
    payloadJson: text("payload_json").notNull().default("{}"),
    createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    uniqueIndex("joker_uses_match_player_type_unique").on(
      table.roomId,
      table.playerId,
      table.gameStartRound,
      table.jokerType,
    ),
  ],
);

export const usageMetrics = sqliteTable(
  "usage_metrics",
  {
    day: text("day").notNull(),
    metric: text("metric").notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.day, table.metric] })],
);
