import { ensureSchema, getRoomState } from "../../../../db/room-store";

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
