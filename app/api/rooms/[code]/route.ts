import {
  deleteRoomData,
  ensureSchema,
  findRoom,
  getRawDb,
  getRoomState,
  recordUsageMetric,
} from "../../../../db/room-store";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code } = await params;
    const viewerId = new URL(request.url).searchParams.get("playerId");
    const state = await getRoomState(code.toUpperCase(), viewerId);
    if (!state) {
      return Response.json(
        { error: "Bu kodla bir oda bulunamadı." },
        { status: 404 },
      );
    }
    return Response.json(state);
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Odaya bağlanırken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const code = rawCode.toUpperCase();
    const payload = (await request.json()) as {
      playerId?: string;
      resumeToken?: string;
    };
    const room = await findRoom(code);
    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }
    const host = await getRawDb()
      .prepare(
        `SELECT id, resume_token
         FROM players
         WHERE room_id = ? AND id = ? AND slot = 1`,
      )
      .bind(room.id, payload.playerId ?? "")
      .first<{ id: string; resume_token: string | null }>();
    if (
      !host ||
      !payload.resumeToken ||
      host.resume_token !== payload.resumeToken
    ) {
      return Response.json(
        { error: "Odayı yalnızca oda sahibi silebilir." },
        { status: 403 },
      );
    }

    await deleteRoomData(room.id);
    await recordUsageMetric("rooms_deleted");
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Oda silinirken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}
