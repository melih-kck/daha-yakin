import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
  getRoomStateForRoom,
} from "../../../../../db/room-store";
import {
  BUILT_IN_GAME_MODES,
  normalizeGameModes,
  type GameMode,
} from "../../../../../lib/game-bank";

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
      kind?: string;
      prompt?: string;
    };
    const kind = payload.kind === "gorev" ? "gorev" : "soru";
    const prompt = payload.prompt?.trim().slice(0, 280) ?? "";
    if (!payload.playerId || !prompt) {
      return Response.json(
        { error: "Kartın metnini boş bırakma." },
        { status: 400 },
      );
    }

    const room = await findRoom(code);
    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }
    const players = await getPlayers(room.id);
    if (!players.some((player) => player.id === payload.playerId)) {
      return Response.json(
        { error: "Bu pakete yalnızca odadaki iki kişi kart ekleyebilir." },
        { status: 403 },
      );
    }

    const db = getRawDb();
    const count = await db
      .prepare("SELECT COUNT(*) AS count FROM custom_cards WHERE room_id = ?")
      .bind(room.id)
      .first<{ count: number }>();
    if (Number(count?.count ?? 0) >= 30) {
      return Response.json(
        { error: "Bir özel pakette en fazla 30 gizli kart olabilir." },
        { status: 409 },
      );
    }

    const modePool = parseModePool(room.mode_pool);
    const nextPool = modePool.includes("ozel")
      ? modePool
      : [...modePool, "ozel" as GameMode];
    await db.batch([
      db
        .prepare(
          `INSERT INTO custom_cards
            (room_id, created_by_player_id, kind, prompt)
           VALUES (?, ?, ?, ?)`,
        )
        .bind(room.id, payload.playerId, kind, prompt),
      db
        .prepare(
          "UPDATE rooms SET mode_pool = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        )
        .bind(JSON.stringify(nextPool), room.id),
    ]);

    const state = await getRoomStateForRoom(
      { ...room, mode_pool: JSON.stringify(nextPool) },
      payload.playerId,
    );
    return Response.json(
      { count: Number(count?.count ?? 0) + 1, state },
      { status: 201 },
    );
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Gizli kart eklenirken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}

function parseModePool(value: string | null | undefined): GameMode[] {
  try {
    const modes = normalizeGameModes(JSON.parse(value ?? ""));
    return modes.length ? modes : [...BUILT_IN_GAME_MODES];
  } catch {
    return [...BUILT_IN_GAME_MODES];
  }
}
