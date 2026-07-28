import {
  ensureSchema,
  findRoom,
  getRawDb,
  getRoomStateForRoom,
  recordUsageMetric,
} from "../../../db/room-store";
import {
  getDefaultModesForMood,
  isGameMood,
  normalizeGameModes,
  type GameMode,
} from "../../../lib/game-bank";
import {
  isNightPackSelection,
  type NightPackSelection,
} from "../../../lib/night-packs";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length = 6) {
  const values = new Uint32Array(length);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => ALPHABET[value % ALPHABET.length]).join(
    "",
  );
}

type CustomCardInput = {
  kind: "soru" | "gorev";
  prompt: string;
};

function normalizeCustomCards(value: unknown): CustomCardInput[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 20).flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const candidate = item as { kind?: unknown; prompt?: unknown };
    const kind = candidate.kind === "gorev" ? "gorev" : "soru";
    const prompt =
      typeof candidate.prompt === "string"
        ? candidate.prompt.trim().slice(0, 280)
        : "";
    return prompt ? [{ kind, prompt }] : [];
  });
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const payload = (await request.json()) as {
      name?: string;
      finalMessage?: string;
      finalGoal?: number;
      mood?: string;
      modePool?: unknown;
      playStyle?: string;
      nightPack?: NightPackSelection;
      customPackName?: string;
      customCards?: unknown;
    };
    const name = payload.name?.trim().slice(0, 24) ?? "";
    const finalGoal = [4, 8, 12, 16].includes(Number(payload.finalGoal))
      ? Number(payload.finalGoal)
      : 8;
    const mood = isGameMood(payload.mood) ? payload.mood : "karisik";
    const customCards = normalizeCustomCards(payload.customCards);
    const requestedModes = normalizeGameModes(payload.modePool);
    let modePool: GameMode[] =
      payload.modePool === undefined
        ? getDefaultModesForMood(mood)
        : requestedModes;
    if (!customCards.length) {
      modePool = modePool.filter((mode) => mode !== "ozel");
    } else if (payload.modePool === undefined && !modePool.includes("ozel")) {
      modePool = [...modePool, "ozel"];
    }
    const playStyle =
      payload.playStyle === "rekabetci" ? "rekabetci" : "sakin";
    const nightPack = isNightPackSelection(payload.nightPack)
      ? payload.nightPack
      : "surpriz";
    const customPackName =
      payload.customPackName?.trim().slice(0, 40) ||
      "Bizim Gizli Paketimiz";
    const finalMessage =
      payload.finalMessage?.trim().slice(0, 4000) ??
      "Mesafe ölçülür. Sevgi ölçülmez. İyi ki biziz. ♥";

    if (!name) {
      return Response.json({ error: "Adını yazmalısın." }, { status: 400 });
    }
    if (!modePool.length) {
      return Response.json(
        { error: "Oyun havuzuna en az bir oyun eklemelisin." },
        { status: 400 },
      );
    }

    let code = randomCode();
    for (let attempt = 0; attempt < 4 && (await findRoom(code)); attempt += 1) {
      code = randomCode();
    }

    const db = getRawDb();
    const roomId = crypto.randomUUID();
    const playerId = crypto.randomUUID();
    const resumeToken = randomCode(8);
    await db.batch([
      db
        .prepare(
          `INSERT INTO rooms
            (id, code, host_player_id, final_message, final_goal, game_mood, mode_pool, play_style, night_pack, custom_pack_name)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          roomId,
          code,
          playerId,
          finalMessage,
          finalGoal,
          mood,
          JSON.stringify(modePool),
          playStyle,
          nightPack,
          customPackName,
        ),
      db
        .prepare(
          `INSERT INTO players (id, room_id, name, slot, resume_token)
           VALUES (?, ?, ?, 1, ?)`,
        )
        .bind(playerId, roomId, name, resumeToken),
      ...customCards.map((card) =>
        db
          .prepare(
            `INSERT INTO custom_cards
              (room_id, created_by_player_id, kind, prompt)
             VALUES (?, ?, ?, ?)`,
          )
          .bind(roomId, playerId, card.kind, card.prompt),
      ),
    ]);
    await recordUsageMetric("rooms_created");

    const state = await getRoomStateForRoom(
      {
        id: roomId,
        code,
        host_player_id: playerId,
        final_message: finalMessage,
        final_goal: finalGoal,
        game_mood: mood,
        mode_pool: JSON.stringify(modePool),
        play_style: playStyle,
        night_pack: nightPack,
        custom_pack_name: customPackName,
        game_start_round: 1,
        current_round_id: null,
        pending_rematch_mode: null,
        pending_rematch_requested_by: null,
      },
      playerId,
    );
    return Response.json(
      { code, playerId, playerName: name, resumeToken, state },
      { status: 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Oda oluşturulurken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}
