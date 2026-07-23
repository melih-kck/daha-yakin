import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
} from "../../../../../db/room-store";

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
    await getRawDb()
      .prepare(
        "INSERT INTO players (id, room_id, name, slot) VALUES (?, ?, ?, 2)",
      )
      .bind(playerId, room.id, name)
      .run();

    return Response.json(
      { code, playerId, playerName: name },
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
