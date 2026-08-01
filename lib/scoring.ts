import {
  isCloseGuess,
  parseMemoryResult,
  parseWordChainResult,
} from "./mini-games.ts";
import {
  timedLimitMs,
  type ScoringJokerUse,
} from "./jokers.ts";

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

export type MatchAward = {
  icon: string;
  title: string;
  playerIds: string[];
  detail: string;
};

export type ScoringTaskReview = {
  round_id: number;
  target_player_id: string;
  success: number;
};

export function calculateScores(
  players: ScoringPlayer[],
  rows: ScoringResponse[],
  jokerUses: ScoringJokerUse[] = [],
  taskReviews: ScoringTaskReview[] = [],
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

  function hasExtraTime(roundId: number, playerId: string) {
    return jokerUses.some(
      (jokerUse) =>
        jokerUse.round_id === roundId &&
        jokerUse.player_id === playerId &&
        jokerUse.joker_type === "extra_time",
    );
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
        isCloseGuess(solution, guesser.answer)
      ) {
        award(roundId, guesser.player_id, 2);
        award(roundId, target.player_id, 2);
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
      answers.forEach((answer) => award(roundId, answer.player_id, 1));
      taskReviews
        .filter(
          (review) => review.round_id === roundId && Boolean(review.success),
        )
        .forEach((review) => award(roundId, review.target_player_id, 1));
      continue;
    }

    if (type === "bes_saniye") {
      const valid = answers.filter(
        (answer) =>
          answer.answer !== "Süre doldu" &&
          answer.elapsed_ms !== null &&
          answer.elapsed_ms <=
            (timedLimitMs(
              type,
              hasExtraTime(roundId, answer.player_id),
            ) ?? 5_000),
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

    if (type === "kelime_zinciri") {
      const chainResults = answers.flatMap((answer) => {
        const result = parseWordChainResult(answer.answer);
        return result ? [{ answer, result }] : [];
      });
      chainResults.forEach(({ answer, result }) => {
        if (result.words.length) {
          award(roundId, answer.player_id, result.words.length);
        }
      });
      const eliminated = chainResults.find(({ result }) => result.timeouts > 0);
      const winner = eliminated
        ? chainResults.find(
            ({ answer, result }) =>
              answer.player_id !== eliminated.answer.player_id &&
              result.timeouts === 0,
          )
        : null;
      if (winner) {
        award(roundId, winner.answer.player_id, 2);
      }
      continue;
    }

    if (type === "hafiza") {
      const valid = answers.flatMap((answer) => {
        const result = parseMemoryResult(answer.answer);
        return result &&
          !result.timedOut &&
          answer.elapsed_ms !== null &&
          answer.elapsed_ms <=
            (timedLimitMs(
              type,
              hasExtraTime(roundId, answer.player_id),
            ) ?? 60_000)
          ? [{ answer, result }]
          : [];
      });
      if (!valid.length) continue;
      const bestMoves = Math.min(...valid.map((entry) => entry.result.moves));
      const moveWinners = valid.filter(
        (entry) => entry.result.moves === bestMoves,
      );
      const bestTime = Math.min(
        ...moveWinners.map((entry) => entry.answer.elapsed_ms ?? 60_000),
      );
      valid.forEach((entry) => {
        const won =
          entry.result.moves === bestMoves &&
          entry.answer.elapsed_ms === bestTime;
        award(roundId, entry.answer.player_id, won ? 2 : 1);
      });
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

  for (const jokerUse of jokerUses) {
    if (
      jokerUse.joker_type !== "double_points" ||
      jokerUse.round_id === null
    ) {
      continue;
    }
    const basePoints =
      byRound.get(jokerUse.round_id)?.[jokerUse.player_id] ?? 0;
    if (basePoints > 0) {
      award(jokerUse.round_id, jokerUse.player_id, basePoints);
    }
  }

  for (const jokerUse of jokerUses) {
    if (
      jokerUse.joker_type !== "answer_guess" ||
      jokerUse.round_id === null
    ) {
      continue;
    }
    const prediction = parsePrediction(jokerUse.payload_json);
    const answers = grouped.get(jokerUse.round_id) ?? [];
    const partnerAnswer = answers.find(
      (answer) => answer.player_id !== jokerUse.player_id,
    );
    if (
      prediction &&
      partnerAnswer &&
      normalizeAnswer(prediction) === normalizeAnswer(partnerAnswer.answer)
    ) {
      award(jokerUse.round_id, jokerUse.player_id, 2);
    }
  }

  return { scores, byRound };
}

export function calculateMatchAwards(
  players: ScoringPlayer[],
  rows: ScoringResponse[],
  jokerUses: ScoringJokerUse[] = [],
  taskReviews: ScoringTaskReview[] = [],
): MatchAward[] {
  const awards: MatchAward[] = [];
  const scoring = calculateScores(players, rows, jokerUses, taskReviews);

  addTimedAward(
    awards,
    rows.filter(
      (row) =>
        row.type === "bes_saniye" &&
        row.answer !== "Süre doldu" &&
        row.elapsed_ms !== null,
    ),
    "⚡",
    "Hız Yıldızı",
    (winner, elapsed) =>
      `${formatSeconds(elapsed)} saniyede “${winner.answer}” seçti`,
  );
  const chainCandidates = rows.flatMap((row) => {
    const result =
      row.type === "kelime_zinciri"
        ? parseWordChainResult(row.answer)
        : null;
    const hasEliminatedOpponent = rows.some((candidate) => {
      const candidateResult =
        candidate.round_id === row.round_id &&
        candidate.player_id !== row.player_id &&
        candidate.type === "kelime_zinciri"
          ? parseWordChainResult(candidate.answer)
          : null;
      return Boolean(candidateResult?.timeouts);
    });
    return result &&
      result.timeouts === 0 &&
      hasEliminatedOpponent &&
      row.elapsed_ms !== null
      ? [{ row, result }]
      : [];
  });
  const bestChainLength = Math.max(
    ...chainCandidates.map((candidate) => candidate.result.words.length),
    0,
  );
  const bestChainTime = Math.min(
    ...chainCandidates
      .filter(
        (candidate) => candidate.result.words.length === bestChainLength,
      )
      .map((candidate) => candidate.row.elapsed_ms ?? 30_000),
  );
  const chainWinners = chainCandidates.filter(
    (candidate) =>
      candidate.result.words.length === bestChainLength &&
      candidate.row.elapsed_ms === bestChainTime,
  );
  if (chainWinners.length) {
    awards.push({
      icon: "Aa",
      title: "Kelime Ustası",
      playerIds: chainWinners.map((winner) => winner.row.player_id),
      detail: `${bestChainLength} geçerli kelime · düelloda ayakta kaldı`,
    });
  }

  const memoryCandidates = rows.flatMap((row) => {
    const result =
      row.type === "hafiza" ? parseMemoryResult(row.answer) : null;
    return result && !result.timedOut && row.elapsed_ms !== null
      ? [{ row, result }]
      : [];
  });
  const bestMemoryMoves = Math.min(
    ...memoryCandidates.map((candidate) => candidate.result.moves),
    Number.POSITIVE_INFINITY,
  );
  const bestMemoryTime = Math.min(
    ...memoryCandidates
      .filter(
        (candidate) => candidate.result.moves === bestMemoryMoves,
      )
      .map((candidate) => candidate.row.elapsed_ms ?? 60_000),
  );
  const memoryWinners = memoryCandidates.filter(
    (candidate) =>
      candidate.result.moves === bestMemoryMoves &&
      candidate.row.elapsed_ms === bestMemoryTime,
  );
  if (memoryWinners.length) {
    awards.push({
      icon: "◫",
      title: "Hafıza Şampiyonu",
      playerIds: memoryWinners.map((winner) => winner.row.player_id),
      detail: `${bestMemoryMoves} hamle · ${formatSeconds(bestMemoryTime)} saniye`,
    });
  }

  const guessTypes = new Set([
    "tahmin",
    "quiz",
    "ciz_tahmin",
    "yasak_kelime",
  ]);
  const guessPoints = new Map(players.map((player) => [player.id, 0]));
  for (const row of rows) {
    if (
      guessTypes.has(row.type) &&
      row.player_id !== row.target_player_id
    ) {
      const points = scoring.byRound.get(row.round_id)?.[row.player_id] ?? 0;
      guessPoints.set(row.player_id, (guessPoints.get(row.player_id) ?? 0) + points);
    }
  }
  const bestGuessScore = Math.max(...guessPoints.values(), 0);
  if (bestGuessScore > 0) {
    awards.push({
      icon: "◎",
      title: "Tahmin Ustası",
      playerIds: Array.from(guessPoints)
        .filter(([, points]) => points === bestGuessScore)
        .map(([playerId]) => playerId),
      detail: `${bestGuessScore} tahmin puanı topladı`,
    });
  }

  return awards.slice(0, 4);
}

function addTimedAward(
  awards: MatchAward[],
  candidates: ScoringResponse[],
  icon: string,
  title: string,
  detail: (winner: ScoringResponse, elapsedMs: number) => string,
) {
  if (!candidates.length) return;
  const fastest = Math.min(
    ...candidates.map((candidate) => candidate.elapsed_ms ?? 60_000),
  );
  const winners = candidates.filter(
    (candidate) => candidate.elapsed_ms === fastest,
  );
  awards.push({
    icon,
    title,
    playerIds: Array.from(new Set(winners.map((winner) => winner.player_id))),
    detail: detail(winners[0], fastest),
  });
}

function formatSeconds(elapsedMs: number) {
  return (elapsedMs / 1000).toLocaleString("tr-TR", {
    maximumFractionDigits: 1,
  });
}

function parsePrediction(value: string) {
  try {
    const parsed = JSON.parse(value) as { prediction?: unknown };
    return typeof parsed.prediction === "string"
      ? parsed.prediction
      : null;
  } catch {
    return null;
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
