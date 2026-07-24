export type ScoringPlayer = {
  id: string;
};

export type ScoringResponse = {
  round_id: number;
  response_id: number;
  type: string;
  input_type: string;
  options_json: string;
  target_player_id: string | null;
  player_id: string;
  answer: string;
  elapsed_ms: number | null;
};

export function calculateScores(
  players: ScoringPlayer[],
  rows: ScoringResponse[],
) {
  const scores = new Map(players.map((player) => [player.id, 0]));
  const byRound = new Map<number, Record<string, number>>();
  const grouped = new Map<number, ScoringResponse[]>();

  for (const row of rows) {
    grouped.set(row.round_id, [...(grouped.get(row.round_id) ?? []), row]);
  }

  function award(roundId: number, playerId: string, points: number) {
    scores.set(playerId, (scores.get(playerId) ?? 0) + points);
    const roundAwards = byRound.get(roundId) ?? {};
    roundAwards[playerId] = (roundAwards[playerId] ?? 0) + points;
    byRound.set(roundId, roundAwards);
  }

  for (const [roundId, answers] of grouped) {
    if (answers.length < 2) continue;
    const type = answers[0].type;

    if (["uyum", "hangimiz", "hizli", "gelecek"].includes(type)) {
      if (answers[0].answer === answers[1].answer) {
        answers.forEach((answer) => award(roundId, answer.player_id, 1));
      }
      continue;
    }

    if (type === "tahmin" || type === "quiz") {
      const targetId = answers[0].target_player_id;
      const truth = answers.find((answer) => answer.player_id === targetId);
      const guesser = answers.find((answer) => answer.player_id !== targetId);
      if (truth && guesser && truth.answer === guesser.answer) {
        award(roundId, guesser.player_id, 2);
      }
      continue;
    }

    if (type === "ciz_tahmin" || type === "yasak_kelime") {
      const targetId = answers[0].target_player_id;
      const target = answers.find((answer) => answer.player_id === targetId);
      const guesser = answers.find((answer) => answer.player_id !== targetId);
      const solution = parseOptions(answers[0].options_json)[0] ?? "";
      if (
        target &&
        guesser &&
        solution &&
        normalizeAnswer(guesser.answer) === normalizeAnswer(solution)
      ) {
        award(roundId, guesser.player_id, 2);
        award(roundId, target.player_id, 1);
      }
      continue;
    }

    if (type === "siralama") {
      const options = parseOptions(answers[0].options_json);
      const first = parseRanking(answers[0].answer, options);
      const second = parseRanking(answers[1].answer, options);
      const similarity = calculateRankingSimilarity(first, second);
      if (similarity === 100) {
        answers.forEach((answer) => award(roundId, answer.player_id, 2));
      } else if (similarity >= 75) {
        answers.forEach((answer) => award(roundId, answer.player_id, 1));
      }
      continue;
    }

    if (type === "gizli_gorev") {
      const finishOrder = [...answers].sort(
        (first, second) => first.response_id - second.response_id,
      );
      award(roundId, finishOrder[0].player_id, 2);
      award(roundId, finishOrder[1].player_id, 1);
      continue;
    }

    if (type === "bes_saniye") {
      const valid = answers.filter(
        (answer) =>
          answer.answer !== "Süre doldu" &&
          answer.elapsed_ms !== null &&
          answer.elapsed_ms <= 5000,
      );
      if (!valid.length) continue;
      const fastest = Math.min(
        ...valid.map((answer) => answer.elapsed_ms ?? 5000),
      );
      valid.forEach((answer) =>
        award(roundId, answer.player_id, answer.elapsed_ms === fastest ? 2 : 1),
      );
      continue;
    }

    if (
      type === "gorev" ||
      (type === "ozel" && answers[0].input_type === "done") ||
      ["sohbet", "ani", "emoji"].includes(type) ||
      (type === "ozel" && answers[0].input_type === "text")
    ) {
      answers.forEach((answer) => award(roundId, answer.player_id, 1));
    }
  }

  return { scores, byRound };
}

function parseOptions(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function normalizeAnswer(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9çğıöşü]+/g, "");
}

function parseRanking(value: string, fallback: string[]) {
  try {
    const parsed = JSON.parse(value);
    if (
      Array.isArray(parsed) &&
      parsed.length === fallback.length &&
      parsed.every(
        (item) => typeof item === "string" && fallback.includes(item),
      ) &&
      new Set(parsed).size === fallback.length
    ) {
      return parsed.map(String);
    }
  } catch {
    // Invalid old answers fall back to the original option order.
  }
  return [...fallback];
}

function calculateRankingSimilarity(first: string[], second: string[]) {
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
