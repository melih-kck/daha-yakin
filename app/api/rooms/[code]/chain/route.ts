import {
  ensureSchema,
  getPlayers,
  getRawDb,
  getRoomState,
} from "../../../../../db/room-store";
import {
  isValidWordChainAnswer,
  normalizeTurkishWord,
  wordChainLetter,
} from "../../../../../lib/mini-games";
import { timedLimitMs } from "../../../../../lib/jokers";

type ChainContext = {
  room_id: string;
  current_round_id: number | null;
  game_start_round: number;
  type: string | null;
  target_player_id: string | null;
  options_json: string | null;
  is_player: number;
  has_extra_time: number;
};

type ChainEntry = {
  sequence_no: number;
  player_id: string;
  word: string;
  elapsed_ms: number;
  timed_out: number;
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
      word?: string;
      elapsedMs?: number;
    };
    const word = payload.word?.trim() ?? "";
    const elapsedMs =
      typeof payload.elapsedMs === "number" &&
      Number.isFinite(payload.elapsedMs)
        ? Math.max(0, Math.round(payload.elapsedMs))
        : null;
    if (!payload.playerId || !payload.roundId || !word) {
      return Response.json(
        { error: "Kelime zinciri hamlesi eksik." },
        { status: 400 },
      );
    }

    const db = getRawDb();
    const context = await db
      .prepare(
        `SELECT
           room.id AS room_id,
           room.current_round_id,
           room.game_start_round,
           active_round.type,
           active_round.target_player_id,
           active_round.options_json,
           EXISTS(
             SELECT 1 FROM players player
             WHERE player.room_id = room.id AND player.id = ?
           ) AS is_player,
           EXISTS(
             SELECT 1 FROM joker_uses joker
             WHERE joker.room_id = room.id
               AND joker.player_id = ?
               AND joker.game_start_round = room.game_start_round
               AND joker.joker_type = 'extra_time'
               AND joker.round_id = ?
           ) AS has_extra_time
         FROM rooms room
         LEFT JOIN rounds active_round
           ON active_round.id = ? AND active_round.room_id = room.id
         WHERE room.code = ?`,
      )
      .bind(
        payload.playerId,
        payload.playerId,
        payload.roundId,
        payload.roundId,
        code,
      )
      .first<ChainContext>();
    if (
      !context ||
      context.current_round_id !== Number(payload.roundId) ||
      context.type !== "kelime_zinciri" ||
      !context.options_json
    ) {
      return Response.json(
        { error: "Bu kelime zinciri turu artık açık değil." },
        { status: 409 },
      );
    }
    if (!context.is_player) {
      return Response.json(
        { error: "Bu oyuncu odada değil." },
        { status: 403 },
      );
    }

    const players = await getPlayers(context.room_id);
    if (players.length !== 2) {
      return Response.json(
        { error: "Kelime zinciri için iki oyuncu da odada olmalı." },
        { status: 409 },
      );
    }
    const entries = await loadEntries(payload.roundId);
    if (entries.some((entry) => Boolean(entry.timed_out))) {
      await finalizeChain(payload.roundId, players, entries);
      const state = await getRoomState(code, payload.playerId);
      return Response.json({ ok: true, state, locked: true });
    }
    const startingPlayer =
      players.find(
        (player) => player.id === context.target_player_id,
      ) ?? players[0];
    const expectedPlayer =
      entries.length % 2 === 0
        ? startingPlayer
        : players.find((player) => player.id !== startingPlayer.id);
    if (payload.playerId !== expectedPlayer?.id) {
      return Response.json(
        { error: "Şu anda kelime ekleme sırası partnerinde." },
        { status: 409 },
      );
    }

    const limit =
      timedLimitMs("kelime_zinciri", Boolean(context.has_extra_time)) ??
      10_000;
    const timeout = word === "Süre doldu" || (elapsedMs !== null && elapsedMs >= limit);
    const options = parseOptions(context.options_json);
    const seed =
      [...entries].reverse().find((entry) => !entry.timed_out)?.word ??
      options[0] ??
      "";
    const normalizedWord = normalizeTurkishWord(word);
    const previouslyUsed = new Set([
      normalizeTurkishWord(options[0] ?? ""),
      ...entries
        .filter((entry) => !entry.timed_out)
        .map((entry) => normalizeTurkishWord(entry.word)),
    ]);
    if (
      !timeout &&
      (elapsedMs === null ||
        elapsedMs > limit ||
        !isValidWordChainAnswer(seed, word) ||
        previouslyUsed.has(normalizedWord))
    ) {
      const letter = wordChainLetter(seed).toLocaleUpperCase("tr-TR");
      return Response.json(
        {
          error: previouslyUsed.has(normalizedWord)
            ? "Bu kelime zincirde daha önce kullanıldı."
            : letter
              ? `Kelimen “${letter}” harfiyle başlamalı, yalnızca harf içermeli ve süre içinde gönderilmeli.`
              : "Kelime zinciri cevabı geçerli değil.",
        },
        { status: 400 },
      );
    }

    const sequenceNo = entries.length + 1;
    const inserted = await db
      .prepare(
        `INSERT INTO word_chain_entries
           (room_id, round_id, sequence_no, player_id, word, elapsed_ms, timed_out)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(round_id, sequence_no) DO NOTHING
         RETURNING id`,
      )
      .bind(
        context.room_id,
        payload.roundId,
        sequenceNo,
        payload.playerId,
        timeout ? "Süre doldu" : normalizedWord,
        timeout ? limit : elapsedMs,
        timeout ? 1 : 0,
      )
      .first<{ id: number }>();
    if (!inserted?.id) {
      const latestEntries = await loadEntries(payload.roundId);
      const lockedEntry = latestEntries.find(
        (entry) => entry.sequence_no === sequenceNo,
      );
      if (
        lockedEntry?.player_id === payload.playerId &&
        normalizeTurkishWord(lockedEntry.word) ===
          normalizeTurkishWord(timeout ? "Süre doldu" : normalizedWord)
      ) {
        if (latestEntries.some((entry) => Boolean(entry.timed_out))) {
          await finalizeChain(payload.roundId, players, latestEntries);
        }
        const state = await getRoomState(code, payload.playerId);
        return Response.json({ ok: true, state, locked: true });
      }
      return Response.json(
        { error: "Partnerinin hamlesi önce ulaştı; oyun güncellendi." },
        { status: 409 },
      );
    }

    const updatedEntries = await loadEntries(payload.roundId);
    if (updatedEntries.some((entry) => Boolean(entry.timed_out))) {
      await finalizeChain(payload.roundId, players, updatedEntries);
    }

    const state = await getRoomState(code, payload.playerId);
    return Response.json({ ok: true, state });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Kelime zinciri hamlesi kaydedilemedi.",
      },
      { status: 500 },
    );
  }
}

async function finalizeChain(
  roundId: number,
  players: Array<{ id: string }>,
  loadedEntries?: ChainEntry[],
) {
  const db = getRawDb();
  const entries = loadedEntries ?? (await loadEntries(roundId));
  if (!entries.some((entry) => Boolean(entry.timed_out))) return;
  const responseStatements = players.map((player) => {
    const turns = entries.filter(
      (entry) => entry.player_id === player.id,
    );
    const totalElapsedMs = turns.reduce(
      (total, entry) => total + Number(entry.elapsed_ms),
      0,
    );
    const answer = JSON.stringify({
      words: turns
        .filter((entry) => !entry.timed_out)
        .map((entry) => entry.word),
      timeouts: turns.filter((entry) => entry.timed_out).length,
      totalElapsedMs,
    });
    return db
      .prepare(
        `INSERT INTO responses (round_id, player_id, answer, elapsed_ms)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(round_id, player_id) DO NOTHING`,
      )
      .bind(roundId, player.id, answer, totalElapsedMs);
  });
  await db.batch(responseStatements);
}

async function loadEntries(roundId: number) {
  const result = await getRawDb()
    .prepare(
      `SELECT sequence_no, player_id, word, elapsed_ms, timed_out
       FROM word_chain_entries
       WHERE round_id = ?
       ORDER BY sequence_no ASC`,
    )
    .bind(roundId)
    .all<ChainEntry>();
  return result.results;
}

function parseOptions(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
