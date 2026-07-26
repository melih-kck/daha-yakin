import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
  getRoomStateForRoom,
} from "../../../../../db/room-store";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomResumeToken() {
  const values = new Uint32Array(8);
  crypto.getRandomValues(values);
  return Array.from(
    values,
    (value) => ALPHABET[value % ALPHABET.length],
  ).join("");
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const code = rawCode.toUpperCase();
    const payload = (await request.json()) as { name?: string };
    const name = payload.name?.trim().slice(0, 24) ?? "";
    if (!name) {
      return Response.json({ error: "Adını yazmalısın." }, { status: 400 });
    }

    const room = await findRoom(code);
    if (!room) {
      return Response.json(
        { error: "Oda kodu doğru görünmüyor." },
        { status: 404 },
      );
    }
    const players = await getPlayers(room.id);
    if (players.length >= 2) {
      return Response.json(
        { error: "Bu odada iki kalp zaten buluşmuş." },
        { status: 409 },
      );
    }

    const playerId = crypto.randomUUID();
    const resumeToken = randomResumeToken();
    await getRawDb()
      .prepare(
        "INSERT INTO players (id, room_id, name, slot, resume_token) VALUES (?, ?, ?, 2, ?)",
      )
      .bind(playerId, room.id, name, resumeToken)
      .run();

    const state = await getRoomStateForRoom(room, playerId);
    return Response.json(
      { code, playerId, playerName: name, resumeToken, state },
      { status: 201 },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Odaya girilirken bir sorun oldu.";
    return Response.json(
      {
        error: message.includes("UNIQUE")
          ? "Bu odada iki kalp zaten buluşmuş."
          : message,
      },
      { status: 500 },
    );
  }
}
