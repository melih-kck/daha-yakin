import type { GameMode, GameMood } from "./game-bank.ts";

export type NightPackId =
  | "mini"
  | "romantik"
  | "kahkaha"
  | "arena"
  | "derin"
  | "surpriz";

export type NightPackSelection = NightPackId | "ozel";
export type PackPlayStyle = "sakin" | "rekabetci";

export const NIGHT_PACKS: Array<{
  id: NightPackId;
  icon: string;
  name: string;
  tagline: string;
  detail: string;
  goal: 4 | 8 | 12 | 16;
  mood: GameMood;
  playStyle: PackPlayStyle;
  modes: GameMode[];
}> = [
  {
    id: "mini",
    icon: "◷",
    name: "15 Dakikalık Mini Buluşma",
    tagline: "Kısa, hızlı ve sıcak",
    detail: "Dört turda kahkaha, uyum ve küçük bir rekabet.",
    goal: 4,
    mood: "eglenceli",
    playStyle: "sakin",
    modes: [
      "uyum",
      "hangimiz",
      "bes_saniye",
      "hizli",
      "kelime_zinciri",
      "hafiza",
    ],
  },
  {
    id: "romantik",
    icon: "♥",
    name: "Romantik Gece",
    tagline: "Kalpten kalbe",
    detail: "Anılar, gelecek hayalleri ve birbirinizi yeniden keşfetme.",
    goal: 8,
    mood: "romantik",
    playStyle: "sakin",
    modes: [
      "uyum",
      "tahmin",
      "sohbet",
      "ani",
      "gorev",
      "gelecek",
      "emoji",
      "siralama",
    ],
  },
  {
    id: "kahkaha",
    icon: "☺",
    name: "Kahkaha Gecesi",
    tagline: "Ciddiyet kapıda kalsın",
    detail: "Hızlı kararlar, çizimler ve bolca komik an.",
    goal: 8,
    mood: "eglenceli",
    playStyle: "sakin",
    modes: [
      "hangimiz",
      "bes_saniye",
      "hizli",
      "emoji",
      "ciz_tahmin",
      "yasak_kelime",
      "gizli_gorev",
      "kelime_zinciri",
    ],
  },
  {
    id: "arena",
    icon: "⚑",
    name: "Rekabetçi Arena",
    tagline: "Jokerler hazır",
    detail: "Puan, hız, tahmin ve stratejinin karıştığı uzun maç.",
    goal: 12,
    mood: "karisik",
    playStyle: "rekabetci",
    modes: [
      "uyum",
      "hangimiz",
      "bes_saniye",
      "quiz",
      "tahmin",
      "hizli",
      "ciz_tahmin",
      "yasak_kelime",
      "siralama",
      "gizli_gorev",
      "kelime_zinciri",
      "hafiza",
    ],
  },
  {
    id: "derin",
    icon: "◌",
    name: "Derin Sohbet",
    tagline: "Gerçekten birbirinizi dinleyin",
    detail: "Duygular, anılar ve gelecek üzerine sakin bir gece.",
    goal: 8,
    mood: "derin",
    playStyle: "sakin",
    modes: [
      "uyum",
      "quiz",
      "tahmin",
      "sohbet",
      "ani",
      "gelecek",
      "siralama",
      "gizli_gorev",
    ],
  },
  {
    id: "surpriz",
    icon: "✦",
    name: "Sürpriz Karışım",
    tagline: "Her oyundan biraz",
    detail: "Sistem bütün oyun havuzundan dengeli bir gece hazırlar.",
    goal: 8,
    mood: "karisik",
    playStyle: "sakin",
    modes: [
      "uyum",
      "hangimiz",
      "bes_saniye",
      "quiz",
      "tahmin",
      "sohbet",
      "ani",
      "gorev",
      "hizli",
      "gelecek",
      "emoji",
      "ciz_tahmin",
      "yasak_kelime",
      "siralama",
      "gizli_gorev",
      "kelime_zinciri",
      "hafiza",
    ],
  },
];

export function isNightPackSelection(value: unknown): value is NightPackSelection {
  return (
    value === "ozel" ||
    NIGHT_PACKS.some((nightPack) => nightPack.id === value)
  );
}

export function nightPackName(value: unknown) {
  if (value === "ozel") return "Kişiselleştirilmiş Gece";
  return (
    NIGHT_PACKS.find((nightPack) => nightPack.id === value)?.name ??
    "Sürpriz Karışım"
  );
}
