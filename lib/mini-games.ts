export function normalizeTurkishWord(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFC");
}

export function wordChainLetter(seed: string) {
  const letters = normalizeTurkishWord(seed).match(/[a-zçğıöşü]/gu) ?? [];
  return letters.at(-1) ?? "";
}

export function isValidWordChainAnswer(seed: string, answer: string) {
  const normalizedSeed = normalizeTurkishWord(seed);
  const normalizedAnswer = normalizeTurkishWord(answer);
  const requiredLetter = wordChainLetter(seed);
  return (
    Boolean(requiredLetter) &&
    normalizedAnswer.length >= 2 &&
    normalizedAnswer.length <= 32 &&
    /^[a-zçğıöşü]+$/u.test(normalizedAnswer) &&
    normalizedAnswer.startsWith(requiredLetter) &&
    normalizedAnswer !== normalizedSeed
  );
}

export type WordChainResult = {
  words: string[];
  timeouts: number;
  totalElapsedMs: number;
};

export function parseWordChainResult(value: string): WordChainResult | null {
  try {
    const parsed = JSON.parse(value) as {
      words?: unknown;
      timeouts?: unknown;
      totalElapsedMs?: unknown;
    };
    const words = Array.isArray(parsed.words)
      ? parsed.words
          .filter((word): word is string => typeof word === "string")
          .map(normalizeTurkishWord)
          .filter(Boolean)
          .slice(0, 2)
      : [];
    const timeouts = Number(parsed.timeouts);
    const totalElapsedMs = Number(parsed.totalElapsedMs);
    if (
      !Number.isInteger(timeouts) ||
      timeouts < 0 ||
      timeouts > 2 ||
      !Number.isFinite(totalElapsedMs) ||
      totalElapsedMs < 0 ||
      totalElapsedMs > 30_000 ||
      words.length + timeouts !== 2
    ) {
      return null;
    }
    return {
      words,
      timeouts,
      totalElapsedMs: Math.round(totalElapsedMs),
    };
  } catch {
    return null;
  }
}

export type MemoryAnswer = {
  moves: number;
  pairs: number;
  timedOut: boolean;
};

export function parseMemoryResult(value: string): MemoryAnswer | null {
  try {
    const parsed = JSON.parse(value) as {
      moves?: unknown;
      pairs?: unknown;
      timedOut?: unknown;
    };
    const moves = Number(parsed.moves);
    const pairs =
      parsed.pairs === undefined ? 4 : Number(parsed.pairs);
    const timedOut = parsed.timedOut === true;
    return Number.isInteger(moves) &&
      Number.isInteger(pairs) &&
      pairs >= 4 &&
      pairs <= 6 &&
      moves >= (timedOut ? 0 : pairs) &&
      moves <= 120
      ? { moves, pairs, timedOut }
      : null;
  } catch {
    return null;
  }
}

export function parseMemoryAnswer(value: string) {
  return parseMemoryResult(value)?.moves ?? null;
}

export function formatMemoryAnswer(value: string) {
  const result = parseMemoryResult(value);
  return result
    ? result.timedOut
      ? `Süre doldu · ${result.moves} hamle`
      : `${result.pairs} çifti ${result.moves} hamlede tamamladı`
    : "Hafıza turunu tamamladı";
}

export function normalizeGuess(value: string) {
  return value
    .trim()
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9çğıöşü]+/g, "");
}

export function isCloseGuess(solution: string, guess: string) {
  const expected = normalizeGuess(solution);
  const actual = normalizeGuess(guess);
  if (!expected || !actual) return false;
  if (expected === actual) return true;
  const allowedDistance =
    expected.length >= 10 ? 2 : expected.length >= 5 ? 1 : 0;
  return (
    allowedDistance > 0 &&
    Math.abs(expected.length - actual.length) <= allowedDistance &&
    editDistance(expected, actual) <= allowedDistance
  );
}

function editDistance(first: string, second: string) {
  const previous = Array.from(
    { length: second.length + 1 },
    (_, index) => index,
  );
  for (let firstIndex = 1; firstIndex <= first.length; firstIndex += 1) {
    const current = [firstIndex];
    for (
      let secondIndex = 1;
      secondIndex <= second.length;
      secondIndex += 1
    ) {
      current[secondIndex] = Math.min(
        current[secondIndex - 1] + 1,
        previous[secondIndex] + 1,
        previous[secondIndex - 1] +
          (first[firstIndex - 1] === second[secondIndex - 1] ? 0 : 1),
      );
    }
    previous.splice(0, previous.length, ...current);
  }
  return previous[second.length];
}
