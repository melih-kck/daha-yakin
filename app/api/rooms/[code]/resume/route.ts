import {
  ensureSchema,
  findRoom,
  getRawDb,
  getRoomStateForRoom,
} from "../../../../../db/room-store";

type ResumePlayer = {
  id: string;
  name: string;
  resume_token: string;
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const code = rawCode.toUpperCase();
    const payload = (await request.json()) as { resumeToken?: string };
    const resumeToken =
      payload.resumeToken?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) ??
      "";
    if (resumeToken.length !== 8) {
      return Response.json(
        { error: "Devam kodunu eksiksiz yazmalısın." },
        { status: 400 },
      );
    }

    const room = await findRoom(code);
    if (!room) {
      return Response.json(
        { error: "Oda kodu doğru görünmüyor." },
        { status: 404 },
      );
    }

    const player = await getRawDb()
      .prepare(
        `SELECT id, name, resume_token
         FROM players
         WHERE room_id = ? AND resume_token = ?`,
      )
      .bind(room.id, resumeToken)
      .first<ResumePlayer>();
    if (!player) {
      return Response.json(
        { error: "Bu oda için devam kodu eşleşmedi." },
        { status: 403 },
      );
    }

    const state = await getRoomStateForRoom(room, player.id);
    return Response.json({
      code,
      playerId: player.id,
      playerName: player.name,
      resumeToken: player.resume_token,
      state,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Oyuna devam edilirken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}
