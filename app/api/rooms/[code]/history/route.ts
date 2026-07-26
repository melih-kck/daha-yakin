import {
  ensureSchema,
  findRoom,
  getPlayers,
  getRawDb,
} from "../../../../../db/room-store";
import {
  formatMemoryAnswer,
  isCloseGuess,
  parseWordChainResult,
} from "../../../../../lib/mini-games";

type HistoryRow = {
  id: number;
  round_number: number;
  type: string;
  title: string;
  prompt: string;
  created_at: string;
  options_json: string;
  target_player_id: string | null;
  player_id: string;
  player_name: string;
  player_slot: number;
  answer: string;
};

type HistoryItem = {
  id: number;
  number: number;
  type: string;
  title: string;
  prompt: string;
  createdAt: string;
  options: string[];
  targetPlayerId: string | null;
  matched: boolean | null;
  answers: Array<{
    playerId: string;
    playerName: string;
    playerSlot: number;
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
           r.options_json,
           r.target_player_id,
           x.player_id,
           p.name AS player_name,
           p.slot AS player_slot,
           x.answer
         FROM rounds r
         JOIN responses x ON x.round_id = r.id
         JOIN players p ON p.id = x.player_id
         WHERE r.room_id = ?
           AND (SELECT COUNT(*) FROM responses c WHERE c.round_id = r.id) >= 2
           AND (
             r.type <> 'gizli_gorev'
             OR (SELECT COUNT(*) FROM round_reviews review WHERE review.round_id = r.id) >= 2
           )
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
        options: parseOptions(row.options_json),
        targetPlayerId: row.target_player_id,
        matched: null,
        answers: [],
      };
      item.answers.push({
        playerId: row.player_id,
        playerName: row.player_name,
        playerSlot: row.player_slot,
        answer: row.answer,
      });
      byRound.set(row.id, item);
    }

    const items = Array.from(byRound.values()).map((item) => {
      let prompt = item.prompt;
      let matched: boolean | null =
        item.type === "uyum" && item.answers.length === 2
          ? item.answers[0].answer === item.answers[1].answer
          : null;
      let answers = item.answers.map((answer) => ({
        playerId: answer.playerId,
        playerName: answer.playerName,
        answer: answer.answer,
      }));

      if (item.type === "ciz_tahmin" || item.type === "yasak_kelime") {
        const solution = item.options[0] ?? "";
        const guesser = item.answers.find(
          (answer) => answer.playerId !== item.targetPlayerId,
        );
        matched =
          Boolean(solution && guesser) &&
          isCloseGuess(solution, guesser?.answer ?? "");
        prompt =
          item.type === "ciz_tahmin"
            ? `Çizilen kelime: ${solution}`
            : `Anlatılan kelime: ${solution}`;
        answers = item.answers.map((answer) => ({
          playerId: answer.playerId,
          playerName: answer.playerName,
          answer:
            answer.playerId === item.targetPlayerId
              ? item.type === "ciz_tahmin"
                ? "Çizimini tamamladı"
                : "Kelimeyi anlattı"
              : answer.answer,
        }));
      }

      if (item.type === "siralama") {
        const rankings = item.answers.map((answer) =>
          parseRanking(answer.answer, item.options),
        );
        matched =
          rankings.length === 2
            ? rankingSimilarity(rankings[0], rankings[1]) >= 75
            : false;
        answers = item.answers.map((answer, index) => ({
          playerId: answer.playerId,
          playerName: answer.playerName,
          answer: formatRanking(rankings[index]),
        }));
      }

      if (item.type === "gizli_gorev") {
        prompt = "İkinizin gizli görevleri";
        answers = item.answers.map((answer) => ({
          playerId: answer.playerId,
          playerName: answer.playerName,
          answer:
            item.options[Math.max(0, answer.playerSlot - 1)] ??
            "Gizli görev tamamlandı.",
        }));
      }

      if (item.type === "hafiza") {
        answers = item.answers.map((answer) => ({
          playerId: answer.playerId,
          playerName: answer.playerName,
          answer: formatMemoryAnswer(answer.answer),
        }));
      }

      if (item.type === "kelime_zinciri") {
        matched = item.answers.every((answer) => {
          const result = parseWordChainResult(answer.answer);
          return result !== null && result.timeouts === 0;
        });
        answers = item.answers.map((answer) => {
          const result = parseWordChainResult(answer.answer);
          return {
            playerId: answer.playerId,
            playerName: answer.playerName,
            answer: result?.words.length
              ? result.words.join(" → ")
              : "İki turda da süre doldu",
          };
        });
      }

      return {
        id: item.id,
        number: item.number,
        type: item.type,
        title: item.title,
        prompt,
        createdAt: item.createdAt,
        matched,
        answers,
      };
    });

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

function parseOptions(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function parseRanking(value: string, options: string[]) {
  try {
    const parsed = JSON.parse(value);
    if (
      Array.isArray(parsed) &&
      parsed.length === options.length &&
      parsed.every((entry) => options.includes(String(entry)))
    ) {
      return parsed.map(String);
    }
  } catch {
    // Eski veya bozuk bir kayıt, güvenli varsayılan sırayla gösterilir.
  }
  return [...options];
}

function rankingSimilarity(first: string[], second: string[]) {
  if (
    first.length !== 4 ||
    second.length !== 4 ||
    new Set([...first, ...second]).size !== 4
  ) {
    return 0;
  }
  const distance = first.reduce((total, option, index) => {
    const otherIndex = second.indexOf(option);
    return total + Math.abs(index - (otherIndex < 0 ? index : otherIndex));
  }, 0);
  return Math.max(0, Math.round((1 - distance / 8) * 100));
}

function formatRanking(order: string[]) {
  return order.map((option, index) => `${index + 1}. ${option}`).join(" · ");
}
