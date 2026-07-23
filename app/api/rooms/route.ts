import { ensureSchema, findRoom, getRawDb } from "../../../db/room-store";
import { isGameMood } from "../../../lib/game-bank";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode() {
  const values = new Uint32Array(6);
  crypto.getRandomValues(values);
  return Array.from(values, (value) => ALPHABET[value % ALPHABET.length]).join(
    "",
  );
}

export async function POST(request: Request) {
  try {
    await ensureSchema();
    const payload = (await request.json()) as {
      name?: string;
      finalMessage?: string;
      finalGoal?: number;
      mood?: string;
    };
    const name = payload.name?.trim().slice(0, 24) ?? "";
    const finalGoal = [4, 8, 12, 16].includes(Number(payload.finalGoal))
      ? Number(payload.finalGoal)
      : 8;
    const mood = isGameMood(payload.mood) ? payload.mood : "karisik";
    const finalMessage =
      payload.finalMessage?.trim().slice(0, 4000) ??
      "Mesafe ölçülür. Sevgi ölçülmez. İyi ki biziz. ♥";

    if (!name) {
      return Response.json({ error: "Adını yazmalısın." }, { status: 400 });
    }

    let code = randomCode();
    for (let attempt = 0; attempt < 4 && (await findRoom(code)); attempt += 1) {
      code = randomCode();
    }

    const db = getRawDb();
    const roomId = crypto.randomUUID();
    const playerId = crypto.randomUUID();
    await db.batch([
      db
        .prepare(
          `INSERT INTO rooms
            (id, code, host_player_id, final_message, final_goal, game_mood)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .bind(roomId, code, playerId, finalMessage, finalGoal, mood),
      db
        .prepare(
          `INSERT INTO players (id, room_id, name, slot)
           VALUES (?, ?, ?, 1)`,
        )
        .bind(playerId, roomId, name),
    ]);

    return Response.json(
      { code, playerId, playerName: name },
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
