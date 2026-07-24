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

export function parseMemoryAnswer(value: string) {
  try {
    const parsed = JSON.parse(value) as { moves?: unknown };
    return Number.isInteger(parsed.moves) &&
      Number(parsed.moves) >= 4 &&
      Number(parsed.moves) <= 40
      ? Number(parsed.moves)
      : null;
  } catch {
    return null;
  }
}

export function formatMemoryAnswer(value: string) {
  const moves = parseMemoryAnswer(value);
  return moves === null ? "Hafıza turunu tamamladı" : `${moves} hamlede tamamladı`;
}
