import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
} from "../../../../../db/room-store";

type HistoryRow = {
  id: number;
  round_number: number;
  type: string;
  title: string;
  prompt: string;
  created_at: string;
  player_id: string;
  player_name: string;
  answer: string;
};

type HistoryItem = {
  id: number;
  number: number;
  type: string;
  title: string;
  prompt: string;
  createdAt: string;
  matched: boolean | null;
  answers: Array<{
    playerId: string;
    playerName: string;
    answer: string;
  }>;
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ code: string }> },
) {
  try {
    await ensureSchema();
    const { code: rawCode } = await params;
    const viewerId = new URL(request.url).searchParams.get("playerId");
    const room = await findRoom(rawCode.toUpperCase());
    if (!room) {
      return Response.json({ error: "Oda bulunamadı." }, { status: 404 });
    }

    const players = await getPlayers(room.id);
    if (!viewerId || !players.some((player) => player.id === viewerId)) {
      return Response.json(
        { error: "Bu hikâyeyi yalnızca odadaki iki kişi görebilir." },
        { status: 403 },
      );
    }

    const result = await getRawDb()
      .prepare(
        `SELECT
           r.id,
           r.round_number,
           r.type,
           r.title,
           r.prompt,
           r.created_at,
           x.player_id,
           p.name AS player_name,
           x.answer
         FROM rounds r
         JOIN responses x ON x.round_id = r.id
         JOIN players p ON p.id = x.player_id
         WHERE r.room_id = ?
           AND (SELECT COUNT(*) FROM responses c WHERE c.round_id = r.id) >= 2
         ORDER BY r.round_number DESC, p.slot ASC`,
      )
      .bind(room.id)
      .all<HistoryRow>();

    const byRound = new Map<number, HistoryItem>();
    for (const row of result.results) {
      const item = byRound.get(row.id) ?? {
        id: row.id,
        number: row.round_number,
        type: row.type,
        title: row.title,
        prompt: row.prompt,
        createdAt: row.created_at,
        matched: null,
        answers: [],
      };
      item.answers.push({
        playerId: row.player_id,
        playerName: row.player_name,
        answer: row.answer,
      });
      byRound.set(row.id, item);
    }

    const items = Array.from(byRound.values()).map((item) => ({
      ...item,
      matched:
        item.type === "uyum" && item.answers.length === 2
          ? item.answers[0].answer === item.answers[1].answer
          : null,
    }));

    return Response.json({
      room: {
        code: room.code,
        playerNames: players.map((player) => player.name),
      },
      items,
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Hikâyeniz açılırken bir sorun oldu.",
      },
      { status: 500 },
    );
  }
}
