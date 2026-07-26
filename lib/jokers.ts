export const JOKER_TYPES = [
  "double_points",
  "answer_guess",
  "extra_time",
  "change_game",
  "rematch",
] as const;

export type JokerType = (typeof JOKER_TYPES)[number];

export type ScoringJokerUse = {
  player_id: string;
  joker_type: string;
  round_id: number | null;
  payload_json: string;
};

export const JOKER_DEFINITIONS: Array<{
  id: JokerType;
  icon: string;
  name: string;
  description: string;
}> = [
  {
    id: "double_points",
    icon: "×2",
    name: "Çifte Puan",
    description: "Bu tur kazandığın normal puanı ikiye katlar.",
  },
  {
    id: "answer_guess",
    icon: "?",
    name: "Cevabını Tahmin Et",
    description: "Partnerinin seçimini bilirsen iki bonus puan alırsın.",
  },
  {
    id: "extra_time",
    icon: "+",
    name: "Süreyi Uzat",
    description:
      "Hızlı oyunlarda beş; çizim, anlatım ve hafızada on beş saniye ekler.",
  },
  {
    id: "change_game",
    icon: "↻",
    name: "Oyunu Değiştir",
    description: "Kimse cevaplamadan açık turu kapatıp yeniden seçer.",
  },
  {
    id: "rematch",
    icon: "⇄",
    name: "Rövanş İste",
    description: "Tamamlanan oyunun aynısını bir kez daha ister.",
  },
];

export function isJokerType(value: unknown): value is JokerType {
  return JOKER_TYPES.includes(value as JokerType);
}

export function timedLimitMs(
  mode: string,
  hasExtraTime: boolean,
): number | null {
  if (mode === "bes_saniye") return hasExtraTime ? 10_000 : 5_000;
  if (mode === "kelime_zinciri") return hasExtraTime ? 15_000 : 10_000;
  if (mode === "ciz_tahmin" || mode === "yasak_kelime") {
    return hasExtraTime ? 60_000 : 45_000;
  }
  if (mode === "hafiza") return hasExtraTime ? 75_000 : 60_000;
  return null;
}
