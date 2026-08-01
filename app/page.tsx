"use client";

/* eslint-disable react-hooks/set-state-in-effect -- room polling, device-session hydration, and the synchronized countdown intentionally update client state from effects */

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  JOKER_DEFINITIONS,
  timedLimitMs,
  type JokerType,
} from "../lib/jokers";
import {
  NIGHT_PACKS,
  type NightPackSelection,
} from "../lib/night-packs";

type Player = {
  id: string;
  name: string;
  slot: number;
};

type Answer = {
  playerId: string;
  playerName: string;
  answer: string;
};

type ActiveRound = {
  id: number;
  number: number;
  type: GameMode;
  title: string;
  prompt: string;
  inputType:
    | "choice"
    | "players"
    | "text"
    | "done"
    | "drawing"
    | "guess"
    | "waiting"
    | "taboo"
    | "ranking"
    | "word_chain"
    | "word_chain_waiting"
    | "memory";
  options: string[];
  targetPlayerId: string | null;
  targetPlayerName: string | null;
  responseCount: number;
  hasResponded: boolean;
  revealed: boolean;
  answers: Answer[];
  matched: boolean | null;
  solution: string | null;
  forbiddenWords: string[];
  drawingData: string | null;
  rankings: Array<{
    playerId: string;
    playerName: string;
    order: string[];
  }>;
  rankingSimilarity: number | null;
  secretTasks: Array<{
    playerId: string;
    playerName: string;
    task: string;
  }>;
  taskReview: {
    viewerHasReviewed: boolean;
    completed: boolean;
    partnerReviewedViewer: boolean | null;
    reviews: Array<{
      reviewerPlayerId: string;
      targetPlayerId: string;
      success: boolean;
    }>;
  } | null;
  wordChain: {
    entries: Array<{
      sequence: number;
      playerId: string;
      playerName: string;
      word: string;
      timedOut: boolean;
    }>;
    nextPlayerId: string | null;
    nextPlayerName: string | null;
    initialSeed: string;
    currentSeed: string;
    completed: boolean;
    totalLinks: number;
    eliminatedPlayerId: string | null;
    eliminatedPlayerName: string | null;
    winnerPlayerId: string | null;
    winnerPlayerName: string | null;
  } | null;
  memoryPairs: number | null;
  pointsAwarded: Record<string, number>;
};

type HistoryItem = {
  id: number;
  number: number;
  type: GameMode;
  title: string;
  prompt: string;
  createdAt: string;
  matched: boolean | null;
  answers: Answer[];
};

type HistoryState = {
  room: {
    code: string;
    playerNames: string[];
  };
  items: HistoryItem[];
};

type RoomState = {
  room: {
    code: string;
    hostPlayerId: string;
    completedRounds: number;
    finalUnlocked: boolean;
    finalMessage: string | null;
    goal: number;
    mood: GameMood;
    modePool: GameMode[];
    playStyle: PlayStyle;
    nightPack: {
      id: NightPackSelection;
      name: string;
    };
    resumeToken: string | null;
    customPack: {
      name: string;
      count: number;
      contributions: Array<{
        playerId: string;
        playerName: string;
        count: number;
      }>;
    };
  };
  compatibility: {
    played: number;
    matches: number;
    percentage: number;
  };
  scoreboard: Array<{
    playerId: string;
    playerName: string;
    score: number;
  }>;
  matchAwards: Array<{
    icon: string;
    title: string;
    playerIds: string[];
    detail: string;
  }>;
  jokers: {
    enabled: boolean;
    available: JokerType[];
    used: JokerType[];
    active: JokerType[];
    prediction: {
      choice: string;
      correct: boolean | null;
    } | null;
    pendingRematch: {
      mode: GameMode;
      requestedByPlayerId: string;
      requestedByPlayerName: string;
    } | null;
  };
  players: Player[];
  round: ActiveRound | null;
};

type Session = {
  code: string;
  playerId: string;
  playerName: string;
  resumeToken?: string;
};

type GameMode =
  | "uyum"
  | "hangimiz"
  | "bes_saniye"
  | "quiz"
  | "tahmin"
  | "sohbet"
  | "ani"
  | "gorev"
  | "hizli"
  | "gelecek"
  | "emoji"
  | "ciz_tahmin"
  | "yasak_kelime"
  | "siralama"
  | "gizli_gorev"
  | "kelime_zinciri"
  | "hafiza"
  | "ozel";

type GameMood = "karisik" | "eglenceli" | "romantik" | "derin" | "cesur";
type PlayStyle = "sakin" | "rekabetci";

const MODES: Array<{
  id: GameMode;
  icon: string;
  name: string;
  description: string;
  tone: string;
}> = [
  {
    id: "uyum",
    icon: "≈",
    name: "Ne Kadar Uyumluyuz?",
    description: "Cevaplarınızı gizlice seçin, ortak frekansınızı görün.",
    tone: "coral",
  },
  {
    id: "hangimiz",
    icon: "⇄",
    name: "Hangimiz Daha Çok?",
    description: "İsimlerinizi gizlice seçin, ortak kararınızı görün.",
    tone: "pink",
  },
  {
    id: "bes_saniye",
    icon: "⑤",
    name: "5 Saniyede Cevapla",
    description: "Sayaç bitmeden 2–3 mantıklı seçenekten birine dokun.",
    tone: "amber",
  },
  {
    id: "quiz",
    icon: "◎",
    name: "Partnerini Tanıyor musun?",
    description: "Onun gerçek seçimini yakala ve iki puanı kap.",
    tone: "sky",
  },
  {
    id: "tahmin",
    icon: "?",
    name: "Beni Tahmin Et",
    description: "Onun gerçek seçimini uzaktan yakala.",
    tone: "violet",
  },
  {
    id: "sohbet",
    icon: "“",
    name: "Gece Sohbeti",
    description: "Birbirinize anlatacak yeni şeyler bulun.",
    tone: "blue",
  },
  {
    id: "ani",
    icon: "◌",
    name: "Bizim Arşiv",
    description: "Ortak anıları yeniden canlandırın.",
    tone: "amber",
  },
  {
    id: "gorev",
    icon: "✓",
    name: "Uzakta Ama Birlikte",
    description: "Şimdi, aynı anda yapacağınız mini görevler.",
    tone: "mint",
  },
  {
    id: "hizli",
    icon: "↯",
    name: "Hızlı Tur",
    description: "Düşünmeden seç, cevaplar çarpışsın.",
    tone: "pink",
  },
  {
    id: "gelecek",
    icon: "↗",
    name: "Bir Gün Biz",
    description: "Gelecekteki buluşmaları birlikte kurun.",
    tone: "sky",
  },
  {
    id: "emoji",
    icon: "☺",
    name: "Emoji Şifresi",
    description: "Emojiler ve küçük ipuçlarıyla anlatın.",
    tone: "lime",
  },
  {
    id: "ciz_tahmin",
    icon: "✎",
    name: "Çiz ve Tahmin Et",
    description: "Biriniz gizli kelimeyi çizer, diğeriniz çizimden tahmin eder.",
    tone: "mint",
  },
  {
    id: "yasak_kelime",
    icon: "⊘",
    name: "Yasak Kelime",
    description: "Hedefi, ekrandaki dört yasak sözcüğü kullanmadan anlat.",
    tone: "amber",
  },
  {
    id: "siralama",
    icon: "≡",
    name: "Sıralamanı Karşılaştır",
    description: "Dört seçeneği ayrı ayrı sırala, uyum yüzdesini görün.",
    tone: "sky",
  },
  {
    id: "gizli_gorev",
    icon: "⚑",
    name: "Gizli Görev",
    description: "İkinize farklı görevler gelir; önce bitiren daha çok puan alır.",
    tone: "pink",
  },
  {
    id: "kelime_zinciri",
    icon: "Aa",
    name: "Kelime Zinciri",
    description: "Son harften devam et; süresi ilk dolan oyuncu elensin.",
    tone: "lime",
  },
  {
    id: "hafiza",
    icon: "◫",
    name: "Hafıza Kartları",
    description: "Aynı kartları açın; dört çifti en hızlı bulan kazansın.",
    tone: "violet",
  },
  {
    id: "ozel",
    icon: "✦",
    name: "Bizim Gizli Paketimiz",
    description: "Yalnızca ikinizin eklediği sürpriz soru ve görevler.",
    tone: "violet",
  },
];

const STORAGE_KEY = "aramizda-session-v1";
const RECENT_SESSION_KEY = "aramizda-recent-session-v1";
const ROOM_SNAPSHOT_KEY = "aramizda-room-snapshot-v1";
const ROOM_SNAPSHOT_MAX_AGE_MS = 30 * 60 * 1000;
const FAST_POLL_MS = 450;
const ACTIVE_POLL_MS = 1400;
const BUILT_IN_MODES = MODES.filter((mode) => mode.id !== "ozel");
const ROUND_OPTIONS = [
  { value: 4, label: "Kısa" },
  { value: 8, label: "Standart" },
  { value: 12, label: "Uzun" },
  { value: 16, label: "Maraton" },
] as const;
const MOODS: Array<{
  id: GameMood;
  icon: string;
  name: string;
  description: string;
}> = [
  {
    id: "karisik",
    icon: "✦",
    name: "Karışık",
    description: "Her duygudan biraz",
  },
  {
    id: "eglenceli",
    icon: "☺",
    name: "Eğlenceli",
    description: "Kahkaha ve enerji",
  },
  {
    id: "romantik",
    icon: "♥",
    name: "Romantik",
    description: "Kalpten sorular",
  },
  {
    id: "derin",
    icon: "◌",
    name: "Derin",
    description: "Gerçek sohbetler",
  },
  {
    id: "cesur",
    icon: "↗",
    name: "Cesur",
    description: "Açık ve iddialı",
  },
];
const MOOD_MODE_DEFAULTS: Record<GameMood, GameMode[]> = {
  karisik: BUILT_IN_MODES.map((mode) => mode.id),
  eglenceli: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "gorev", "hizli", "emoji", "ciz_tahmin", "yasak_kelime", "siralama", "gizli_gorev", "kelime_zinciri", "hafiza"],
  romantik: ["uyum", "hangimiz", "quiz", "sohbet", "ani", "gorev", "gelecek", "ciz_tahmin", "siralama", "gizli_gorev"],
  derin: ["uyum", "hangimiz", "quiz", "tahmin", "sohbet", "ani", "gelecek", "siralama", "gizli_gorev"],
  cesur: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "sohbet", "gorev", "hizli", "ciz_tahmin", "yasak_kelime", "gizli_gorev"],
};

function safeReadSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function safeReadRecentSession(): Session | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(RECENT_SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function safeReadRoomSnapshot(session: Session): RoomState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(ROOM_SNAPSHOT_KEY);
    if (!raw) return null;
    const snapshot = JSON.parse(raw) as {
      code?: string;
      playerId?: string;
      savedAt?: number;
      state?: RoomState;
    };
    if (
      snapshot.code !== session.code ||
      snapshot.playerId !== session.playerId ||
      !snapshot.state ||
      typeof snapshot.savedAt !== "number" ||
      Date.now() - snapshot.savedAt > ROOM_SNAPSHOT_MAX_AGE_MS
    ) {
      return null;
    }
    return snapshot.state;
  } catch {
    return null;
  }
}

function saveRoomSnapshot(session: Session, state: RoomState) {
  try {
    window.sessionStorage.setItem(
      ROOM_SNAPSHOT_KEY,
      JSON.stringify({
        code: session.code,
        playerId: session.playerId,
        savedAt: Date.now(),
        state,
      }),
    );
  } catch {
    // Oyun akışı tarayıcı depolaması kapalıyken de devam eder.
  }
}

function HeartProgress({
  completed,
  goal,
}: {
  completed: number;
  goal: number;
}) {
  return (
    <div className="heart-progress" aria-label={`${completed}/${goal} tur tamamlandı`}>
      {Array.from({ length: goal }, (_, index) => (
        <span
          className={index < completed ? "heart filled" : "heart"}
          key={index}
          aria-hidden="true"
        >
          ♥
        </span>
      ))}
    </div>
  );
}

export default function Home() {
  const [session, setSession] = useState<Session | null>(null);
  const [recentSession, setRecentSession] = useState<Session | null>(null);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [view, setView] = useState<"welcome" | "create" | "join" | "resume">(
    "welcome",
  );
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [roundGoal, setRoundGoal] = useState(8);
  const [selectedNightPack, setSelectedNightPack] =
    useState<NightPackSelection>("surpriz");
  const [gameMood, setGameMood] = useState<GameMood>("karisik");
  const [playStyle, setPlayStyle] = useState<PlayStyle>("sakin");
  const [selectedModes, setSelectedModes] = useState<GameMode[]>(
    BUILT_IN_MODES.map((mode) => mode.id),
  );
  const [resumeToken, setResumeToken] = useState("");
  const [customPackName, setCustomPackName] = useState(
    "Bizim Gizli Paketimiz",
  );
  const [customCardKind, setCustomCardKind] = useState<"soru" | "gorev">(
    "soru",
  );
  const [customCardPrompt, setCustomCardPrompt] = useState("");
  const [customCards, setCustomCards] = useState<
    Array<{ id: string; kind: "soru" | "gorev"; prompt: string }>
  >([]);
  const [finalMessage, setFinalMessage] = useState(
    "Mesafe bazen aramıza yollar koyuyor ama hiçbir zaman kalplerimizin arasına giremiyor. İyi ki varsın, iyi ki biziz. ♥",
  );
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [packOpen, setPackOpen] = useState(false);
  const [historyState, setHistoryState] = useState<HistoryState | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [quickSeconds, setQuickSeconds] = useState(5);
  const roomStateRef = useRef<RoomState | null>(null);
  const roomStateJsonRef = useRef("");
  const roomLoadInFlight = useRef<{
    code: string;
    promise: Promise<void>;
  } | null>(null);
  const roomRequestSequence = useRef(0);
  const latestAppliedRoomRequest = useRef(0);
  const quickStartedAt = useRef(0);
  const quickStartedRound = useRef<number | null>(null);
  const quickSubmittedRound = useRef<number | null>(null);
  const hasRoundExtraTime =
    roomState?.jokers.active.includes("extra_time") ?? false;

  const acceptRoomState = useCallback(
    (state: RoomState, requestId: number, activeSession: Session) => {
      if (requestId < latestAppliedRoomRequest.current) return false;
      latestAppliedRoomRequest.current = requestId;
      const serializedState = JSON.stringify(state);
      if (serializedState === roomStateJsonRef.current) return false;
      roomStateJsonRef.current = serializedState;
      roomStateRef.current = state;
      setRoomState(state);
      saveRoomSnapshot(activeSession, state);
      return true;
    },
    [],
  );

  useEffect(() => {
    const stored = safeReadSession();
    setRecentSession(safeReadRecentSession());
    const queryCode = new URLSearchParams(window.location.search).get("oda");
    if (stored) {
      const snapshot = safeReadRoomSnapshot(stored);
      if (snapshot) {
        roomStateJsonRef.current = JSON.stringify(snapshot);
        roomStateRef.current = snapshot;
        setRoomState(snapshot);
      }
      setSession(stored);
      setName(stored.playerName);
      setRoomCode(stored.code);
    } else if (queryCode) {
      setRoomCode(queryCode.toUpperCase());
      setView("join");
    }
  }, []);

  const loadRoom = useCallback(
    (quiet = false) => {
      if (!session) return Promise.resolve();
      if (roomLoadInFlight.current?.code === session.code) {
        return roomLoadInFlight.current.promise;
      }

      const requestId = ++roomRequestSequence.current;
      const request = (async () => {
        try {
          const response = await fetch(
            `/api/rooms/${session.code}?playerId=${encodeURIComponent(session.playerId)}`,
            { cache: "no-store" },
          );
          const data = (await response.json()) as RoomState & { error?: string };
          if (!response.ok) throw new Error(data.error || "Oda bulunamadı.");
          acceptRoomState(data, requestId, session);
          if (
            data.room.resumeToken &&
            data.room.resumeToken !== session.resumeToken
          ) {
            const refreshed = {
              ...session,
              resumeToken: data.room.resumeToken,
            };
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(refreshed));
            window.localStorage.setItem(
              RECENT_SESSION_KEY,
              JSON.stringify(refreshed),
            );
            setRecentSession(refreshed);
            setSession(refreshed);
          }
          setError("");
        } catch (caught) {
          if (!quiet) {
            setError(
              caught instanceof Error
                ? caught.message
                : "Odaya bağlanırken bir sorun oldu.",
            );
          }
        }
      })();
      const trackedRequest = request.finally(() => {
        if (roomLoadInFlight.current?.promise === trackedRequest) {
          roomLoadInFlight.current = null;
        }
      });
      roomLoadInFlight.current = {
        code: session.code,
        promise: trackedRequest,
      };
      return trackedRequest;
    },
    [acceptRoomState, session],
  );

  useEffect(() => {
    if (!session) return;
    void loadRoom(roomStateRef.current?.room.code === session.code);
  }, [loadRoom, session]);

  const shouldPollFast =
    !roomState ||
    roomState.players.length < 2 ||
    !roomState.round ||
    roomState.round.revealed ||
    roomState.round.hasResponded ||
    roomState.round.inputType === "waiting" ||
    roomState.round.inputType === "word_chain_waiting" ||
    (roomState.round.type === "gizli_gorev" &&
      roomState.round.revealed &&
      !roomState.round.taskReview?.completed);
  const roomPollDelay = shouldPollFast ? FAST_POLL_MS : ACTIVE_POLL_MS;

  useEffect(() => {
    if (!session || busy) return;
    let cancelled = false;
    let timer = 0;
    const schedule = () => {
      const delay = document.hidden
        ? Math.max(2_500, roomPollDelay)
        : roomPollDelay;
      timer = window.setTimeout(async () => {
        await loadRoom(true);
        if (!cancelled) schedule();
      }, delay);
    };
    schedule();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [busy, loadRoom, roomPollDelay, session]);

  useEffect(() => {
    setAnswer("");
  }, [roomState?.round?.id]);

  useEffect(() => {
    const currentRound = roomState?.round;
    if (
      !currentRound ||
      currentRound.type !== "bes_saniye" ||
      currentRound.revealed ||
      currentRound.hasResponded
    ) {
      return;
    }

    if (quickStartedRound.current !== currentRound.id) {
      quickStartedRound.current = currentRound.id;
      quickStartedAt.current = Date.now();
    }
    quickSubmittedRound.current = null;
    const limitMs =
      timedLimitMs(currentRound.type, hasRoundExtraTime) ?? 5_000;
    setQuickSeconds(Math.ceil(limitMs / 1000));
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - quickStartedAt.current;
      const remaining = Math.max(0, Math.ceil((limitMs - elapsed) / 1000));
      setQuickSeconds(remaining);
      if (elapsed >= limitMs) {
        window.clearInterval(timer);
        void submitAnswer("Süre doldu", limitMs);
      }
    }, 200);
    return () => window.clearInterval(timer);
    // Yalnızca turun kimliği/durumu sayacı yeniden başlatmalı.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    roomState?.round?.hasResponded,
    roomState?.round?.id,
    roomState?.round?.revealed,
    roomState?.round?.type,
    hasRoundExtraTime,
  ]);

  function persistSession(next: Session) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.localStorage.setItem(RECENT_SESSION_KEY, JSON.stringify(next));
    window.history.replaceState({}, "", `?oda=${next.code}`);
    setRecentSession(next);
    setSession(next);
  }

  async function createRoom(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) return setError("Önce adını yazmalısın.");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          finalMessage: finalMessage.trim(),
          finalGoal: roundGoal,
          mood: gameMood,
          modePool: selectedModes,
          playStyle,
          nightPack: selectedNightPack,
          customPackName: customPackName.trim(),
          customCards: customCards.map(({ kind, prompt }) => ({
            kind,
            prompt,
          })),
        }),
      });
      const data = (await response.json()) as Session & {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) throw new Error(data.error || "Oda oluşturulamadı.");
      const nextSession: Session = {
        code: data.code,
        playerId: data.playerId,
        playerName: data.playerName,
        resumeToken: data.resumeToken,
      };
      persistSession(nextSession);
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          nextSession,
        );
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Oda oluşturulamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function joinRoom(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || roomCode.trim().length < 5) {
      return setError("Adını ve oda kodunu kontrol et.");
    }
    setBusy(true);
    setError("");
    try {
      const code = roomCode.trim().toUpperCase();
      const response = await fetch(`/api/rooms/${code}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      const data = (await response.json()) as Session & {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) throw new Error(data.error || "Odaya girilemedi.");
      const nextSession: Session = {
        code: data.code,
        playerId: data.playerId,
        playerName: data.playerName,
        resumeToken: data.resumeToken,
      };
      persistSession(nextSession);
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          nextSession,
        );
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Odaya girilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function resumeRoom(event: FormEvent) {
    event.preventDefault();
    const code = roomCode.trim().toUpperCase();
    const token = resumeToken
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "");
    if (code.length < 5 || token.length !== 8) {
      return setError("Oda ve 8 haneli devam kodunu kontrol et.");
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${code}/resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resumeToken: token }),
      });
      const data = (await response.json()) as Session & {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) {
        throw new Error(data.error || "Oyuna devam edilemedi.");
      }
      const nextSession: Session = {
        code: data.code,
        playerId: data.playerId,
        playerName: data.playerName,
        resumeToken: data.resumeToken,
      };
      persistSession(nextSession);
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          nextSession,
        );
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Oyuna devam edilemedi.",
      );
    } finally {
      setBusy(false);
    }
  }

  function chooseMood(mood: GameMood) {
    setSelectedNightPack("ozel");
    setGameMood(mood);
    setSelectedModes([
      ...MOOD_MODE_DEFAULTS[mood],
      ...(customCards.length ? (["ozel"] as GameMode[]) : []),
    ]);
    setError("");
  }

  function applyNightPack(nightPackId: NightPackSelection) {
    const nightPack = NIGHT_PACKS.find(
      (candidate) => candidate.id === nightPackId,
    );
    if (!nightPack) return;
    setSelectedNightPack(nightPack.id);
    setRoundGoal(nightPack.goal);
    setGameMood(nightPack.mood);
    setPlayStyle(nightPack.playStyle);
    setSelectedModes([
      ...nightPack.modes,
      ...(customCards.length ? (["ozel"] as GameMode[]) : []),
    ]);
    setError("");
  }

  function addDraftCustomCard() {
    const prompt = customCardPrompt.trim();
    if (!prompt) {
      setError("Özel kartın sorusunu veya görevini yazmalısın.");
      return;
    }
    if (customCards.length >= 20) {
      setError("Oda kurulurken en fazla 20 özel kart ekleyebilirsin.");
      return;
    }
    setCustomCards((cards) => [
      ...cards,
      {
        id: crypto.randomUUID(),
        kind: customCardKind,
        prompt: prompt.slice(0, 280),
      },
    ]);
    if (!selectedModes.includes("ozel")) {
      setSelectedModes((modes) => [...modes, "ozel"]);
    }
    setSelectedNightPack("ozel");
    setCustomCardPrompt("");
    setError("");
  }

  function removeDraftCustomCard(id: string) {
    setSelectedNightPack("ozel");
    setCustomCards((cards) => {
      const next = cards.filter((card) => card.id !== id);
      if (!next.length) {
        setSelectedModes((modes) =>
          modes.filter((mode) => mode !== "ozel"),
        );
      }
      return next;
    });
  }

  function toggleSelectedMode(mode: GameMode) {
    if (selectedModes.includes(mode) && selectedModes.length === 1) {
      setError("Oyun havuzunda en az bir oyun kalmalı.");
      return;
    }
    setSelectedNightPack("ozel");
    setError("");
    setSelectedModes(
      selectedModes.includes(mode)
        ? selectedModes.filter((item) => item !== mode)
        : [...selectedModes, mode],
    );
  }

  async function startRound(mode?: GameMode) {
    if (!session || !roomState) return;
    if (session.playerId !== roomState.room.hostPlayerId) {
      setError("Oyun türünü ve yeni turu yalnızca oda sahibi seçebilir.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/round`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: session.playerId, mode }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
        round?: ActiveRound;
      };
      if (!response.ok) throw new Error(data.error || "Yeni tur açılamadı.");
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      } else if (data.round) {
        acceptRoomState(
          {
            ...roomState,
            jokers: {
              ...roomState.jokers,
              active: [],
              prediction: null,
              pendingRematch: null,
            },
            round: data.round,
          },
          ++roomRequestSequence.current,
          session,
        );
      } else {
        await loadRoom();
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yeni tur açılamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function startNewGame() {
    if (!session || session.playerId !== roomState?.room.hostPlayerId) {
      setError("Yeni oyunu yalnızca oda sahibi başlatabilir.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/new-game`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: session.playerId }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) {
        throw new Error(data.error || "Yeni oyun başlatılamadı.");
      }
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      } else {
        await loadRoom();
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Yeni oyun başlatılamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function deleteRoom() {
    if (!session || session.playerId !== roomState?.room.hostPlayerId) {
      setError("Odayı yalnızca oda sahibi silebilir.");
      return;
    }
    const token = roomState.room.resumeToken || session.resumeToken;
    if (!token) {
      setError("Oda silme doğrulaması hazırlanamadı.");
      return;
    }
    if (
      !window.confirm(
        "Bu oda, cevaplar, özel kartlar ve oyun geçmişi kalıcı olarak silinecek. Bu işlem geri alınamaz. Devam edilsin mi?",
      )
    ) {
      return;
    }

    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: session.playerId,
          resumeToken: token,
        }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Oda silinemedi.");
      }
      leaveRoom();
      window.localStorage.removeItem(RECENT_SESSION_KEY);
      setRecentSession(null);
      setNotice("Oda ve tüm oyun verileri kalıcı olarak silindi.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Oda silinemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function activateJoker(
    jokerType: JokerType,
    prediction?: string,
  ) {
    if (!session || !roomState?.jokers.enabled) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/joker`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: session.playerId,
          jokerType,
          prediction,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) {
        throw new Error(data.error || "Joker kullanılamadı.");
      }
      setNotice(
        jokerType === "change_game"
          ? "Tur kapatıldı; oda sahibi yeni oyunu seçebilir."
          : jokerType === "rematch"
            ? "Rövanş isteğin oda sahibine gönderildi."
            : "Joker bu tur için etkinleştirildi.",
      );
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      } else {
        await loadRoom();
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Joker kullanılamadı.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitAnswer(value?: string, elapsedMs?: number) {
    if (!session || !roomState?.round) return;
    const activeRound = roomState.round;
    const responseValue = value ?? answer.trim();
    if (!responseValue) return setError("Cevabını boş bırakma.");
    if (activeRound.type === "bes_saniye") {
      if (quickSubmittedRound.current === activeRound.id) return;
      quickSubmittedRound.current = activeRound.id;
    }
    const activeLimit = timedLimitMs(
      activeRound.type,
      roomState.jokers.active.includes("extra_time"),
    );
    const answerElapsed =
      activeRound.type === "bes_saniye"
        ? Math.min(
            activeLimit ?? 5_000,
            Math.max(
              0,
              elapsedMs ?? Date.now() - quickStartedAt.current,
            ),
          )
        : activeRound.type === "hafiza" ||
            ((activeRound.type === "ciz_tahmin" ||
              activeRound.type === "yasak_kelime") &&
              activeRound.targetPlayerId === session.playerId)
            ? Math.min(
                activeLimit ?? 60_000,
                Math.max(0, elapsedMs ?? activeLimit ?? 60_000),
              )
          : undefined;
    const requestId = ++roomRequestSequence.current;
    const previousRoomState = roomState;
    const optimisticState: RoomState = {
      ...roomState,
      round: {
        ...activeRound,
        hasResponded: true,
        responseCount: Math.min(2, activeRound.responseCount + 1),
      },
    };
    latestAppliedRoomRequest.current = requestId;
    roomStateJsonRef.current = JSON.stringify(optimisticState);
    roomStateRef.current = optimisticState;
    setRoomState(optimisticState);
    saveRoomSnapshot(session, optimisticState);
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/respond`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: session.playerId,
          roundId: activeRound.id,
          answer: responseValue,
          elapsedMs: answerElapsed,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) throw new Error(data.error || "Cevap gönderilemedi.");
      setAnswer("");
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      }
    } catch (caught) {
      if (latestAppliedRoomRequest.current === requestId) {
        roomStateJsonRef.current = JSON.stringify(previousRoomState);
        roomStateRef.current = previousRoomState;
        setRoomState(previousRoomState);
        saveRoomSnapshot(session, previousRoomState);
      }
      if (activeRound.type === "bes_saniye") {
        quickSubmittedRound.current = null;
      }
      setError(
        caught instanceof Error ? caught.message : "Cevap gönderilemedi.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function submitWordChain(word: string, elapsedMs: number) {
    if (!session || !roomState?.round) return;
    const activeRound = roomState.round;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/chain`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: session.playerId,
          roundId: activeRound.id,
          word,
          elapsedMs,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) {
        throw new Error(data.error || "Kelime zinciri hamlesi gönderilemedi.");
      }
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      } else {
        await loadRoom();
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Kelime zinciri hamlesi gönderilemedi.",
      );
      await loadRoom(true);
    } finally {
      setBusy(false);
    }
  }

  async function submitTaskReview(success: boolean) {
    if (!session || !roomState?.round) return;
    const activeRound = roomState.round;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: session.playerId,
          roundId: activeRound.id,
          success,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) {
        throw new Error(data.error || "Görev değerlendirmesi gönderilemedi.");
      }
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      } else {
        await loadRoom();
      }
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Görev değerlendirmesi gönderilemedi.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function shareRoom() {
    if (!roomState) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?oda=${roomState.room.code}`;
    const text = `Daha Yakın'daki odamıza gel: ${roomState.room.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Daha Yakın", text, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${text}\n${shareUrl}`);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      setNotice("Paylaşım kapatıldı; oda kodunu elle gönderebilirsin.");
    }
  }

  async function addRoomCustomCard(
    kind: "soru" | "gorev",
    prompt: string,
  ) {
    if (!session) return false;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/cards`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerId: session.playerId,
          kind,
          prompt,
        }),
      });
      const data = (await response.json()) as {
        error?: string;
        state?: RoomState;
      };
      if (!response.ok) {
        throw new Error(data.error || "Gizli kart eklenemedi.");
      }
      if (data.state) {
        acceptRoomState(
          data.state,
          ++roomRequestSequence.current,
          session,
        );
      } else {
        await loadRoom();
      }
      return true;
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Gizli kart eklenemedi.",
      );
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function openHistory() {
    if (!session) return;
    setHistoryOpen(true);
    setPackOpen(false);
    setHistoryBusy(true);
    setError("");
    try {
      const response = await fetch(
        `/api/rooms/${session.code}/history?playerId=${encodeURIComponent(session.playerId)}`,
        { cache: "no-store" },
      );
      const data = (await response.json()) as HistoryState & { error?: string };
      if (!response.ok) {
        throw new Error(data.error || "Hikâyeniz açılamadı.");
      }
      setHistoryState(data);
    } catch (caught) {
      setHistoryOpen(false);
      setError(
        caught instanceof Error ? caught.message : "Hikâyeniz açılamadı.",
      );
    } finally {
      setHistoryBusy(false);
    }
  }

  function leaveRoom() {
    if (session) {
      window.localStorage.setItem(
        RECENT_SESSION_KEY,
        JSON.stringify(session),
      );
      setRecentSession(session);
    }
    const invalidationId = ++roomRequestSequence.current;
    latestAppliedRoomRequest.current = invalidationId;
    roomLoadInFlight.current = null;
    roomStateRef.current = null;
    roomStateJsonRef.current = "";
    window.localStorage.removeItem(STORAGE_KEY);
    window.sessionStorage.removeItem(ROOM_SNAPSHOT_KEY);
    window.history.replaceState({}, "", window.location.pathname);
    setSession(null);
    setRoomState(null);
    setView("welcome");
    setHistoryOpen(false);
    setPackOpen(false);
    setHistoryState(null);
    setError("");
    setNotice("");
  }

  const me = useMemo(
    () => roomState?.players.find((player) => player.id === session?.playerId),
    [roomState, session],
  );
  const partner = useMemo(
    () => roomState?.players.find((player) => player.id !== session?.playerId),
    [roomState, session],
  );

  if (!session) {
    return (
      <main className="landing">
        <div className="ambient ambient-one" />
        <div className="ambient ambient-two" />
        <nav className="brand-row">
          <a className="brand" href="#" aria-label="Daha Yakın ana sayfa">
            daha yakın<span>.</span>
          </a>
          <span className="distance-pill">
            <i /> iki ekran, bir biz
          </span>
        </nav>

        <section className="hero">
          <div className="eyebrow">
            <span>UZAK MESAFE ÇİFT OYUNU</span>
            <b>01 — ∞</b>
          </div>
          <h1>
            Arada mesafe var.
            <br />
            <em>Biz daha yakınız.</em>
          </h1>
          <p className="hero-copy">
            İki ayrı telefondan aynı odaya bağlanın. Tahmin edin, anlatın,
            gülün ve her turda birbirinize biraz daha yaklaşın.
          </p>

          {view === "welcome" && (
            <div className="entry-actions">
              <button className="primary-button" onClick={() => setView("create")}>
                Bir oda aç <span>↗</span>
              </button>
              <button className="text-button" onClick={() => setView("join")}>
                Kodum var, katıl <span>→</span>
              </button>
              <button className="text-button" onClick={() => setView("resume")}>
                Kaldığım yerden devam et <span>↻</span>
              </button>
              {recentSession && (
                <button
                  className="recent-session-button"
                  onClick={() => persistSession(recentSession)}
                >
                  <span>↻</span>
                  <div>
                    <b>{recentSession.playerName} olarak devam et</b>
                    <small>ODA {recentSession.code} · bu cihazda kayıtlı</small>
                  </div>
                  <i>→</i>
                </button>
              )}
            </div>
          )}

          {view === "create" && (
            <form className="entry-card" onSubmit={createRoom}>
              <button
                type="button"
                className="back-button"
                onClick={() => setView("welcome")}
              >
                ← geri
              </button>
              <span className="step-label">ODA SAHİBİ</span>
              <h2>İlk kalp sensin.</h2>
              <label>
                Senin adın
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Adını yaz"
                  maxLength={24}
                  autoComplete="name"
                />
              </label>
              <fieldset className="night-pack-selector">
                <legend>Hazır Gece Paketleri</legend>
                <div className="night-pack-grid" role="group" aria-label="Hazır gece paketi">
                  {NIGHT_PACKS.map((nightPack) => (
                    <button
                      type="button"
                      key={nightPack.id}
                      className={
                        selectedNightPack === nightPack.id ? "selected" : ""
                      }
                      aria-pressed={selectedNightPack === nightPack.id}
                      onClick={() => applyNightPack(nightPack.id)}
                    >
                      <i>{nightPack.icon}</i>
                      <span>
                        <strong>{nightPack.name}</strong>
                        <small>{nightPack.tagline}</small>
                        <em>
                          {nightPack.goal} tur ·{" "}
                          {nightPack.playStyle === "rekabetci"
                            ? "rekabetçi"
                            : "birlikte"}
                        </em>
                      </span>
                    </button>
                  ))}
                </div>
                <p>
                  Bir paket seç; oyunlar, tur sayısı ve oyun biçimi otomatik
                  hazırlansın. Aşağıdaki ayarları değiştirirsen gece
                  kişiselleştirilir.
                </p>
                {selectedNightPack === "ozel" && (
                  <span className="customized-pack-note">
                    ✦ Kişiselleştirilmiş gece ayarları
                  </span>
                )}
              </fieldset>
              <fieldset className="play-style-selector">
                <legend>Nasıl oynayalım?</legend>
                <div role="group" aria-label="Oyun biçimi">
                  <button
                    type="button"
                    className={playStyle === "sakin" ? "selected" : ""}
                    aria-pressed={playStyle === "sakin"}
                    onClick={() => {
                      setPlayStyle("sakin");
                      setSelectedNightPack("ozel");
                    }}
                  >
                    <i>♥</i>
                    <span>
                      <strong>Birlikte</strong>
                      <small>Puan yok; sohbet ve eğlence var.</small>
                    </span>
                  </button>
                  <button
                    type="button"
                    className={playStyle === "rekabetci" ? "selected" : ""}
                    aria-pressed={playStyle === "rekabetci"}
                    onClick={() => {
                      setPlayStyle("rekabetci");
                      setSelectedNightPack("ozel");
                    }}
                  >
                    <i>⚑</i>
                    <span>
                      <strong>Rekabetçi maç</strong>
                      <small>Puan tablosu ve gecenin kazananı.</small>
                    </span>
                  </button>
                </div>
              </fieldset>
              <fieldset className="mood-selector">
                <legend>Bu gecenin havası nasıl olsun?</legend>
                <div className="mood-options" role="group" aria-label="Oyun havası">
                  {MOODS.map((mood) => (
                    <button
                      type="button"
                      key={mood.id}
                      className={gameMood === mood.id ? "selected" : ""}
                      aria-pressed={gameMood === mood.id}
                      onClick={() => chooseMood(mood.id)}
                    >
                      <i>{mood.icon}</i>
                      <span>
                        <strong>{mood.name}</strong>
                        <small>{mood.description}</small>
                      </span>
                    </button>
                  ))}
                </div>
                <p>Hava seçimi sana uygun bir oyun havuzu önerir.</p>
              </fieldset>
              <fieldset className="mode-pool-selector">
                <div className="custom-pack-builder">
                  <div className="custom-pack-heading">
                    <span>
                      <i>✦</i>
                      <b>Kendi özel paketinizi hazırlayın</b>
                    </span>
                    <small>{customCards.length}/20 gizli kart</small>
                  </div>
                  <label>
                    Paket adı
                    <input
                      value={customPackName}
                      onChange={(event) =>
                        setCustomPackName(event.target.value.slice(0, 40))
                      }
                      maxLength={40}
                      placeholder="Bizim Gizli Paketimiz"
                    />
                  </label>
                  <div
                    className="custom-kind-options"
                    role="group"
                    aria-label="Özel kart türü"
                  >
                    <button
                      type="button"
                      className={customCardKind === "soru" ? "selected" : ""}
                      onClick={() => setCustomCardKind("soru")}
                    >
                      ? Gizli soru
                    </button>
                    <button
                      type="button"
                      className={customCardKind === "gorev" ? "selected" : ""}
                      onClick={() => setCustomCardKind("gorev")}
                    >
                      ✓ Ortak görev
                    </button>
                  </div>
                  <textarea
                    value={customCardPrompt}
                    onChange={(event) =>
                      setCustomCardPrompt(event.target.value.slice(0, 280))
                    }
                    maxLength={280}
                    rows={3}
                    placeholder={
                      customCardKind === "soru"
                        ? "Örn. Bende ilk dikkatini çeken şey neydi?"
                        : "Örn. Birbirinize şimdi 20 saniyelik bir ses kaydı gönderin."
                    }
                    aria-label="Yeni özel kart"
                  />
                  <button
                    type="button"
                    className="add-custom-card"
                    onClick={addDraftCustomCard}
                  >
                    Pakete gizlice ekle <span>＋</span>
                  </button>
                  {customCards.length > 0 && (
                    <div className="custom-card-list">
                      {customCards.map((card, index) => (
                        <div key={card.id}>
                          <span>
                            {String(index + 1).padStart(2, "0")} ·{" "}
                            {card.kind === "gorev" ? "GÖREV" : "SORU"}
                          </span>
                          <p>{card.prompt}</p>
                          <button
                            type="button"
                            onClick={() => removeDraftCustomCard(card.id)}
                            aria-label={`${index + 1}. kartı kaldır`}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p>
                    Partnerin odaya girdikten sonra o da kendi sürpriz kartlarını
                    ekleyebilir. Metinler kart açılana kadar diğer tarafta
                    görünmez.
                  </p>
                </div>
                <div className="mode-pool-heading">
                  <legend>Hangi oyunlar sıraya girsin?</legend>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedNightPack("ozel");
                      setSelectedModes([
                        ...BUILT_IN_MODES.map((mode) => mode.id),
                        ...(customCards.length
                          ? (["ozel"] as GameMode[])
                          : []),
                      ]);
                      setError("");
                    }}
                  >
                    tümünü seç
                  </button>
                </div>
                <div
                  className="mode-pool-options"
                  role="group"
                  aria-label="Seçili oyun havuzu"
                >
                  {MODES.map((mode) => {
                    const selected = selectedModes.includes(mode.id);
                    const unavailable =
                      mode.id === "ozel" && customCards.length === 0;
                    return (
                      <button
                        type="button"
                        key={mode.id}
                        className={`${selected ? `selected ${mode.tone}` : ""} ${
                          unavailable ? "unavailable" : ""
                        }`}
                        aria-pressed={selected}
                        disabled={unavailable}
                        onClick={() => toggleSelectedMode(mode.id)}
                      >
                        <span>{selected ? "✓" : "+"}</span>
                        <i>{mode.icon}</i>
                        <b>{mode.name}</b>
                      </button>
                    );
                  })}
                </div>
                <p>
                  <b>
                    {selectedModes.length}/
                    {BUILT_IN_MODES.length + (customCards.length ? 1 : 0)} oyun
                    seçili.
                  </b>{" "}
                  Sistem hepsini dengeli biçimde karıştırır ve aynı oyunu mümkün
                  olduğunca art arda getirmez.
                </p>
              </fieldset>
              <fieldset className="round-selector">
                <legend>Kaç tur oynayalım?</legend>
                <div className="round-count-options" role="group" aria-label="Tur sayısı">
                  {ROUND_OPTIONS.map((option) => (
                    <button
                      type="button"
                      key={option.value}
                      className={roundGoal === option.value ? "selected" : ""}
                      aria-pressed={roundGoal === option.value}
                      onClick={() => {
                        setRoundGoal(option.value);
                        setSelectedNightPack("ozel");
                      }}
                    >
                      <strong>{option.value}</strong>
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
                <p>Final mesajı {roundGoal}. turun sonunda açılır.</p>
              </fieldset>
              <label>
                Finalde açılacak gizli mesaj
                <textarea
                  value={finalMessage}
                  onChange={(event) => setFinalMessage(event.target.value)}
                  maxLength={4000}
                  rows={7}
                />
                <small>
                  {finalMessage.length}/4000 karakter · {roundGoal} ortak turun
                  sonunda ikiniz de göreceksiniz.
                </small>
              </label>
              <button className="primary-button full" disabled={busy}>
                {busy ? "Oda hazırlanıyor…" : "Özel odayı oluştur"}
              </button>
              <p className="privacy-note">
                Oda oluşturarak{" "}
                <a href="/gizlilik">gizlilik ve kullanım bilgilerini</a>{" "}
                kabul etmiş olursun.
              </p>
            </form>
          )}

          {view === "join" && (
            <form className="entry-card" onSubmit={joinRoom}>
              <button
                type="button"
                className="back-button"
                onClick={() => setView("welcome")}
              >
                ← geri
              </button>
              <span className="step-label">DAVETLİ KALP</span>
              <h2>O seni bekliyor.</h2>
              <label>
                Senin adın
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Adını yaz"
                  maxLength={24}
                  autoComplete="name"
                />
              </label>
              <label>
                Oda kodu
                <input
                  className="code-input"
                  value={roomCode}
                  onChange={(event) =>
                    setRoomCode(
                      event.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 6),
                    )
                  }
                  placeholder="AŞK123"
                  maxLength={6}
                  autoCapitalize="characters"
                />
              </label>
              <button className="primary-button full" disabled={busy}>
                {busy ? "Bağlanıyor…" : "Odaya gir"}
              </button>
            </form>
          )}

          {view === "resume" && (
            <form className="entry-card" onSubmit={resumeRoom}>
              <button
                type="button"
                className="back-button"
                onClick={() => setView("welcome")}
              >
                ← geri
              </button>
              <span className="step-label">KALDIĞIN YERDEN</span>
              <h2>Odanız sizi hatırlıyor.</h2>
              <p className="entry-explanation">
                Oda kodunu ve sana özel devam kodunu yaz. Tamamladığınız turlar,
                puanlar ve açık kart aynen kalır.
              </p>
              <label>
                Oda kodu
                <input
                  className="code-input"
                  value={roomCode}
                  onChange={(event) =>
                    setRoomCode(
                      event.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 6),
                    )
                  }
                  placeholder="AŞK123"
                  maxLength={6}
                  autoCapitalize="characters"
                />
              </label>
              <label>
                Sana özel devam kodu
                <input
                  className="resume-input"
                  value={resumeToken}
                  onChange={(event) =>
                    setResumeToken(
                      event.target.value
                        .toUpperCase()
                        .replace(/[^A-Z0-9]/g, "")
                        .slice(0, 8),
                    )
                  }
                  placeholder="KALP2026"
                  maxLength={8}
                  autoCapitalize="characters"
                />
                <small>
                  Bu kod yalnızca sana aittir; partnerinin kodu farklıdır.
                </small>
              </label>
              <button className="primary-button full" disabled={busy}>
                {busy ? "Oda hatırlanıyor…" : "Kaldığım yerden aç"}
              </button>
            </form>
          )}

          {error && <p className="form-error">{error}</p>}
        </section>

        <section className="feature-strip" aria-label="Oyun özellikleri">
          <div>
            <span>{BUILT_IN_MODES.length}+</span>
            <p>oyun ve özel paket</p>
          </div>
          <div>
            <span>2</span>
            <p>ayrı telefon</p>
          </div>
          <div>
            <span>∞</span>
            <p>birlikte tur</p>
          </div>
        </section>
        <footer className="landing-footer">
          <a href="/gizlilik">Gizlilik ve kullanım</a>
          <span>·</span>
          <small>Etkin olmayan odalar 30 gün sonra temizlenir.</small>
        </footer>
      </main>
    );
  }

  if (!roomState) {
    return (
      <main className="loading-screen">
        <div className="pulse-heart">♥</div>
        <p>İki kalp birbirine bağlanıyor…</p>
        {error && (
          <>
            <span>{error}</span>
            <button className="text-button" onClick={leaveRoom}>
              Ana ekrana dön
            </button>
          </>
        )}
      </main>
    );
  }

  const round = roomState.round;
  const waitingForPartner = roomState.players.length < 2;
  const isHost = roomState.room.hostPlayerId === session.playerId;
  const activeMood =
    MOODS.find((mood) => mood.id === roomState.room.mood) ?? MOODS[0];
  const revealCopy = round?.revealed ? getRevealCopy(round) : null;
  const quickExpiredCount =
    round?.type === "bes_saniye" && round.revealed
      ? round.answers.filter((item) => item.answer === "Süre doldu").length
      : 0;
  const roundReadyForNext =
    round?.type !== "gizli_gorev" || Boolean(round.taskReview?.completed);

  return (
    <main className="game-shell">
      <div className="noise" />
      <header className="game-header">
        <a className="brand" href="#" onClick={(event) => event.preventDefault()}>
          daha yakın<span>.</span>
        </a>
        <div className="room-chip">
          ODA <b>{roomState.room.code}</b>
        </div>
        <div className="mood-chip">
          <span>{activeMood.icon}</span> {activeMood.name}
        </div>
        <button
          className={`history-button ${historyOpen ? "active" : ""}`}
          disabled={historyBusy}
          onClick={() =>
            historyOpen ? setHistoryOpen(false) : void openHistory()
          }
        >
          <span>◫</span>
          {historyOpen ? "oyuna dön" : "hikâyemiz"}
        </button>
        <button
          className={`history-button pack-button ${packOpen ? "active" : ""}`}
          onClick={() => {
            setPackOpen((open) => !open);
            setHistoryOpen(false);
          }}
        >
          <span>✦</span>
          {packOpen ? "oyuna dön" : "özel paket"}
        </button>
        <button className="exit-button" onClick={leaveRoom} aria-label="Odadan çık">
          çıkış
        </button>
      </header>

      <section className="connection-bar">
        <div className="player-status">
          <span className="avatar">{me?.name.charAt(0).toUpperCase()}</span>
          <div>
            <b>{me?.name}</b>
            <small>
              <i /> bağlı
            </small>
          </div>
        </div>
        <div className="signal-line">
          <span>·</span>
          <span>·</span>
          <b>♥</b>
          <span>·</span>
          <span>·</span>
        </div>
        <div className={`player-status right ${partner ? "" : "waiting"}`}>
          <span className="avatar">
            {partner ? partner.name.charAt(0).toUpperCase() : "?"}
          </span>
          <div>
            <b>{partner?.name || "Bekleniyor"}</b>
            <small>
              <i /> {partner ? "bağlı" : "henüz gelmedi"}
            </small>
          </div>
        </div>
      </section>
      {roomState.room.playStyle === "rekabetci" &&
        roomState.scoreboard.length === 2 && (
          <Scoreboard scores={roomState.scoreboard} />
        )}

      {historyOpen ? (
        <HistoryView
          history={historyState}
          compatibility={roomState.compatibility}
          loading={historyBusy}
          onClose={() => setHistoryOpen(false)}
        />
      ) : packOpen ? (
        <CustomPackView
          pack={roomState.room.customPack}
          resumeToken={
            roomState.room.resumeToken || session.resumeToken || ""
          }
          roomCode={roomState.room.code}
          busy={busy}
          onAdd={addRoomCustomCard}
          onClose={() => setPackOpen(false)}
        />
      ) : waitingForPartner ? (
        <section className="waiting-room">
          <span className="section-kicker">ÖZEL ODAN HAZIR</span>
          <h1>Şimdi onu<br />yanına çağır.</h1>
          <p>
            Bu kodu veya davet bağlantısını gönder. O bağlandığında burada
            birlikte görüneceksiniz.
          </p>
          <button className="room-code-button" onClick={shareRoom}>
            <small>ODA KODU</small>
            <strong>{roomState.room.code}</strong>
            <span>{copied ? "kopyalandı ✓" : "paylaş ↗"}</span>
          </button>
          <button
            className="resume-code-card"
            onClick={async () => {
              const token =
                roomState.room.resumeToken || session.resumeToken || "";
              if (!token) return;
              await navigator.clipboard.writeText(
                `${roomState.room.code} · ${token}`,
              );
              setNotice("Devam bilgilerin kopyalandı.");
            }}
          >
            <small>SANA ÖZEL DEVAM KODU</small>
            <strong>
              {roomState.room.resumeToken || session.resumeToken || "Hazırlanıyor"}
            </strong>
            <span>kopyala ↗</span>
          </button>
          <button
            className="text-button waiting-pack-link"
            onClick={() => setPackOpen(true)}
          >
            Beklerken gizli pakete kart ekle{" "}
            <span>({roomState.room.customPack.count}) →</span>
          </button>
          {notice && <p className="soft-notice">{notice}</p>}
          <div className="waiting-orbit" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span>♥</span>
          </div>
        </section>
      ) : roomState.room.finalUnlocked && round?.revealed ? (
        <FinalReveal
          message={roomState.room.finalMessage || ""}
          names={roomState.players.map((player) => player.name)}
          scores={roomState.scoreboard}
          awards={roomState.matchAwards}
          competitive={roomState.room.playStyle === "rekabetci"}
          isHost={isHost}
          onNewGame={startNewGame}
          onExit={leaveRoom}
          onDelete={deleteRoom}
          busy={busy}
        />
      ) : round && !round.revealed ? (
        <section className="round-stage">
          <div className="round-topline">
            <span>TUR {String(round.number).padStart(2, "0")}</span>
            <b>{round.title}</b>
          </div>
          <div className="round-card">
            <span className="round-icon">
              {MODES.find((mode) => mode.id === round.type)?.icon}
            </span>
            {(round.type === "tahmin" || round.type === "quiz") && (
              <p className="role-note">
                {round.targetPlayerId === session.playerId
                  ? "Bu tur doğru cevabı sen belirliyorsun."
                  : `${round.targetPlayerName} ne seçerdi? Tahmin et.`}
              </p>
            )}
            {round.type === "ciz_tahmin" && (
              <p className="role-note">
                {round.targetPlayerId === session.playerId
                  ? "Bu tur çizen sensin. Kelime yalnızca sende görünüyor."
                  : `${round.targetPlayerName} çiziyor; çizim bitince tahmin alanın açılacak.`}
              </p>
            )}
            {round.type === "yasak_kelime" && (
              <p className="role-note">
                {round.targetPlayerId === session.playerId
                  ? "Bu tur anlatan sensin. Yasak sözcükleri söyleme."
                  : `${round.targetPlayerName} anlatıyor; hedef kelimeyi bul.`}
              </p>
            )}
            {round.type === "gizli_gorev" && (
              <p className="role-note">
                BU GÖREV YALNIZCA SENİN EKRANINDA
              </p>
            )}
            {getRoundRule(
              round,
              roomState.room.playStyle === "rekabetci",
            ) && (
              <div className="round-rule">
                <span>i</span>
                <p>
                  {getRoundRule(
                    round,
                    roomState.room.playStyle === "rekabetci",
                  )}
                </p>
              </div>
            )}
            {roomState.jokers.enabled && (
              <JokerTray
                round={round}
                jokers={roomState.jokers}
                isHost={isHost}
                busy={busy}
                onUse={activateJoker}
              />
            )}
            {round.type === "bes_saniye" && (
              <div
                className={`quick-countdown ${quickSeconds <= 2 ? "urgent" : ""}`}
                aria-label={`${quickSeconds} saniye kaldı`}
              >
                <span>{quickSeconds}</span>
                <p>saniye içinde seçeneğine dokun</p>
              </div>
            )}
            <h1>{round.prompt}</h1>

            {round.hasResponded ? (
              <div className="answer-locked">
                <span>✓</span>
                <h3>Cevabın kilitlendi.</h3>
                <p>{partner?.name} cevap verince ikisi birlikte açılacak.</p>
                <div className="typing-dots">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            ) : round.inputType === "word_chain" ? (
              <WordChainDuel
                key={`${round.id}-${round.wordChain?.entries.length ?? 0}`}
                initialSeed={
                  round.wordChain?.initialSeed ?? round.options[0] ?? ""
                }
                seed={round.wordChain?.currentSeed ?? round.options[0] ?? ""}
                entries={round.wordChain?.entries ?? []}
                limitMs={
                  timedLimitMs(
                    round.type,
                    roomState.jokers.active.includes("extra_time"),
                  ) ?? 10_000
                }
                disabled={busy}
                onSubmit={(word, elapsedMs) =>
                  void submitWordChain(word, elapsedMs)
                }
              />
            ) : round.inputType === "word_chain_waiting" ? (
              <WordChainWaiting
                entries={round.wordChain?.entries ?? []}
                currentSeed={round.wordChain?.currentSeed ?? ""}
                nextPlayerName={round.wordChain?.nextPlayerName}
              />
            ) : round.inputType === "memory" ? (
              <MemoryGame
                key={round.id}
                cards={round.options}
                limitMs={
                  timedLimitMs(
                    round.type,
                    roomState.jokers.active.includes("extra_time"),
                  ) ?? 60_000
                }
                disabled={busy}
                onComplete={(moves, elapsedMs, timedOut) =>
                  void submitAnswer(
                    JSON.stringify({
                      moves,
                      pairs:
                        round.memoryPairs ??
                        Math.floor(round.options.length / 2),
                      timedOut,
                    }),
                    elapsedMs,
                  )
                }
              />
            ) : round.inputType === "drawing" ? (
              <DrawingBoard
                key={round.id}
                limitMs={
                  timedLimitMs(
                    round.type,
                    roomState.jokers.active.includes("extra_time"),
                  ) ?? 45_000
                }
                disabled={busy}
                onSubmit={(strokes, elapsedMs) =>
                  void submitAnswer(JSON.stringify(strokes), elapsedMs)
                }
              />
            ) : round.inputType === "waiting" ? (
              <div className="drawing-waiting">
                <span>✎</span>
                <h3>Çizim hazırlanıyor…</h3>
                <p>
                  Partnerin çizimi gönderdiği anda bu ekran otomatik olarak
                  tahmin alanına dönüşecek.
                </p>
                <div className="typing-dots">
                  <i />
                  <i />
                  <i />
                </div>
              </div>
            ) : round.inputType === "taboo" ? (
              <TabooPresenter
                key={round.id}
                solution={round.solution ?? ""}
                forbiddenWords={round.forbiddenWords}
                limitMs={
                  timedLimitMs(
                    round.type,
                    roomState.jokers.active.includes("extra_time"),
                  ) ?? 45_000
                }
                disabled={busy}
                onSubmit={(elapsedMs) =>
                  void submitAnswer("Kelimeyi anlattım", elapsedMs)
                }
              />
            ) : round.inputType === "ranking" ? (
              <RankingEditor
                key={round.id}
                options={round.options}
                disabled={busy}
                onSubmit={(order) =>
                  void submitAnswer(JSON.stringify(order))
                }
              />
            ) : round.inputType === "guess" ? (
              <div className="guess-area">
                {round.type === "ciz_tahmin" && round.drawingData && (
                  <DrawingPreview
                    drawingData={round.drawingData}
                    label={`${round.targetPlayerName ?? "Partnerinin"} çizimi`}
                  />
                )}
                <div className="text-answer compact">
                  <input
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && answer.trim() && !busy) {
                        void submitAnswer();
                      }
                    }}
                    placeholder="Tahminini yaz…"
                    maxLength={80}
                    autoComplete="off"
                  />
                  <div className="answer-footer">
                    <small>{answer.length}/80</small>
                    <button
                      className="primary-button"
                      disabled={busy || !answer.trim()}
                      onClick={() => void submitAnswer()}
                    >
                      Tahmini kilitle <span>→</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : round.inputType === "choice" ||
              round.inputType === "players" ? (
              <div
                className={`choice-grid ${
                  round.type === "bes_saniye" ? "quick-choice-grid" : ""
                }`}
              >
                {round.options.map((option, index) => (
                  <button
                    key={option}
                    disabled={
                      busy ||
                      (round.type === "bes_saniye" && quickSeconds === 0)
                    }
                    onClick={() => void submitAnswer(option)}
                  >
                    <small>{String.fromCharCode(65 + index)}</small>
                    <span>{option}</span>
                  </button>
                ))}
              </div>
            ) : round.inputType === "done" ? (
              <div className="task-action">
                <p>
                  {round.type === "gizli_gorev"
                    ? "Görevini partnerine göstermeden tamamla. İkiniz de bitirince görevler açılır ve birbirinizi değerlendirirsiniz."
                    : "Görevi tamamlayın; sonra ikiniz de aşağıdaki düğmeye dokunun."}
                </p>
                <button
                  className="primary-button full"
                  disabled={busy}
                  onClick={() =>
                    void submitAnswer(
                      round.type === "gizli_gorev"
                        ? "Gizli görevimi tamamladım"
                        : "Tamamladım ✦",
                    )
                  }
                >
                  {round.type === "gizli_gorev"
                    ? "Görev bitti"
                    : "Tamamladım"}{" "}
                  <span>✓</span>
                </button>
              </div>
            ) : (
              <div className="text-answer">
                <textarea
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder="İçinden geldiği gibi yaz…"
                  rows={5}
                  maxLength={500}
                />
                <div className="answer-footer">
                  <small>{answer.length}/500</small>
                  <button
                    className="primary-button"
                    disabled={busy || !answer.trim()}
                    onClick={() => void submitAnswer()}
                  >
                    Cevabı kilitle <span>→</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          <p className="privacy-note">Cevaplar, ikiniz de tamamlayana kadar gizli kalır.</p>
        </section>
      ) : round?.revealed ? (
        <section className="reveal-stage">
          <div className="reveal-burst" aria-hidden="true">✦</div>
          <span className="section-kicker">{revealCopy?.kicker}</span>
          <h1>{revealCopy?.title}</h1>
          <p className="revealed-prompt">“{round.prompt}”</p>
          {round.type === "ciz_tahmin" && round.drawingData && (
            <DrawingPreview
              drawingData={round.drawingData}
              label="Turun çizimi"
              result
            />
          )}
          {round.type === "kelime_zinciri" && round.wordChain && (
            <WordChainTimeline
              entries={round.wordChain.entries}
              currentSeed={round.wordChain.currentSeed}
            />
          )}
          <div className="answer-pair">
            {round.answers.map((item, index) => (
              <article key={item.playerId}>
                <div className="answer-owner">
                  <span>{item.playerName.charAt(0).toUpperCase()}</span>
                  <b>{item.playerName}</b>
                  <small>{index === 0 ? "01" : "02"}</small>
                </div>
                <p>{item.answer}</p>
              </article>
            ))}
          </div>
          {(round.type === "ciz_tahmin" ||
            round.type === "yasak_kelime") && (
            <div
              className={`special-game-result ${
                round.matched ? "matched" : "different"
              }`}
            >
              <span>{round.matched ? "✓" : "?"}</span>
              <div>
                <strong>
                  {round.matched
                    ? "Doğru tahmin!"
                    : "Bu tur hedef kelime bulunamadı."}
                </strong>
                <p>
                  Hedef kelime: <b>{round.solution}</b>
                </p>
              </div>
            </div>
          )}
          {round.type === "siralama" && (
            <div
              className={`special-game-result ${
                round.matched ? "matched" : "different"
              }`}
            >
              <span>%</span>
              <div>
                <strong>
                  Sıralamalarınız %{round.rankingSimilarity ?? 0} benzer.
                </strong>
                <p>
                  {round.rankingSimilarity === 100
                    ? "Dört seçeneği de tamamen aynı sıraya koydunuz."
                    : (round.rankingSimilarity ?? 0) >= 75
                      ? "Öncelikleriniz büyük ölçüde aynı."
                      : "Farklı öncelikler yeni bir sohbet konusu açtı."}
                </p>
              </div>
            </div>
          )}
          {round.type === "gizli_gorev" && (
            <div
              className={`special-game-result ${
                round.taskReview?.completed ? "matched" : ""
              }`}
            >
              <span>⚑</span>
              <div>
                <strong>
                  {round.taskReview?.completed
                    ? "Gizli görev değerlendirmesi tamamlandı."
                    : "Görevler açıldı; şimdi birbirinizi değerlendirin."}
                </strong>
                <p>
                  Her tamamlanan görev, partner onayıyla bir bonus puan
                  kazandırır.
                </p>
              </div>
            </div>
          )}
          {round.type === "gizli_gorev" && round.taskReview && (
            <TaskReviewPanel
              review={round.taskReview}
              partnerName={partner?.name ?? "Partnerin"}
              busy={busy}
              onReview={(success) => void submitTaskReview(success)}
            />
          )}
          {round.type === "bes_saniye" && (
            <div
              className={`quick-result ${
                round.matched ? "matched" : "different"
              }`}
            >
              <span>
                {quickExpiredCount === 2
                  ? "⌛"
                  : round.matched
                    ? "♥"
                    : "⚡"}
              </span>
              <div>
                <strong>
                  {quickExpiredCount === 2
                    ? "Bu kez ikiniz de süreye yakalandınız."
                    : quickExpiredCount === 1
                      ? "Biriniz seçti, diğeriniz süreye yakalandı."
                      : round.matched
                        ? "Beş saniyede aynı seçimi yaptınız."
                        : "Hızlı kararlarınız farklı çıktı."}
                </strong>
                <p>
                  {quickExpiredCount
                    ? "Sonraki turda seçeneğe tek dokunuş yeterli."
                    : "Cevabınız dokunduğunuz anda kilitlendi."}
                </p>
              </div>
            </div>
          )}
          {round.type === "kelime_zinciri" && (
            <div className="special-game-result matched">
              <span>Aa</span>
              <div>
                <strong>
                  {round.wordChain?.winnerPlayerName ?? "Ayakta kalan oyuncu"}{" "}
                  kelime düellosunu kazandı.
                </strong>
                <p>
                  {round.wordChain?.eliminatedPlayerName ?? "Diğer oyuncu"}{" "}
                  süresi dolduğu için elendi · {round.wordChain?.totalLinks ?? 0}{" "}
                  geçerli halka
                </p>
              </div>
            </div>
          )}
          {round.type === "hafiza" && (
            <div className="special-game-result matched">
              <span>◫</span>
              <div>
                <strong>İki hafıza tahtası da tamamlandı.</strong>
                <p>
                  Önce daha az hamle, eşitlikte daha kısa süre kazananı
                  belirledi.
                </p>
              </div>
            </div>
          )}
          {roomState.room.playStyle === "rekabetci" && (
            <RoundPoints
              scores={roomState.scoreboard}
              pointsAwarded={round.pointsAwarded}
            />
          )}
          {roomState.jokers.prediction && (
            <div
              className={`joker-prediction-result ${
                roomState.jokers.prediction.correct ? "correct" : "missed"
              }`}
            >
              <span>{roomState.jokers.prediction.correct ? "✓" : "?"}</span>
              <div>
                <strong>
                  {roomState.jokers.prediction.correct
                    ? "Partnerinin cevabını bildin: +2 puan"
                    : "Bu kez joker tahmini tutmadı."}
                </strong>
                <p>Tahminin: {roomState.jokers.prediction.choice}</p>
              </div>
            </div>
          )}
          {round.type === "uyum" && (
            <div
              className={`compatibility-result ${round.matched ? "matched" : "different"}`}
            >
              <div>
                <span>{round.matched ? "♥" : "✦"}</span>
                <strong>
                  {round.matched
                    ? "Bu tur tam isabet!"
                    : "Bu tur farklı düşündünüz."}
                </strong>
              </div>
              <p>
                Genel uyumunuz:{" "}
                <b>%{roomState.compatibility.percentage}</b>
                <small>
                  {roomState.compatibility.matches}/
                  {roomState.compatibility.played} eşleşme
                </small>
              </p>
            </div>
          )}
          <HeartProgress
            completed={roomState.room.completedRounds}
            goal={roomState.room.goal}
          />
          <p className="progress-copy">
            Final sürprizine{" "}
            <b>
              {Math.max(
                roomState.room.goal - roomState.room.completedRounds,
                0,
              )}{" "}
              tur
            </b>{" "}
            kaldı.
          </p>
          {roomState.jokers.enabled && roundReadyForNext && (
            <RematchJoker
              pending={roomState.jokers.pendingRematch}
              available={roomState.jokers.available.includes("rematch")}
              isHost={isHost}
              busy={busy}
              onRequest={() => void activateJoker("rematch")}
              onStart={(mode) => void startRound(mode)}
            />
          )}
          {roundReadyForNext ? (
            isHost ? (
            <>
              <button
                className="primary-button"
                disabled={busy}
                onClick={() => void startRound()}
              >
                Rastgele devam et <span>↗</span>
              </button>
              <button
                className="text-button"
                onClick={() => setNotice(notice ? "" : "modes")}
              >
                Oyun türünü seç <span>{notice === "modes" ? "↑" : "↓"}</span>
              </button>
              {notice === "modes" && (
                <ModePicker
                  onSelect={startRound}
                  disabled={busy}
                  allowedModes={roomState.room.modePool}
                  compact
                />
              )}
            </>
            ) : (
              <HostTurnWait partnerName={partner?.name} />
            )
          ) : (
            <div className="review-wait">
              <span>⚑</span>
              <p>
                İkiniz de değerlendirmeyi tamamladığınızda sonraki oyun
                açılacak.
              </p>
            </div>
          )}
        </section>
      ) : roomState.room.finalUnlocked && !round ? (
        <FinalReveal
          message={roomState.room.finalMessage || ""}
          names={roomState.players.map((player) => player.name)}
          scores={roomState.scoreboard}
          awards={roomState.matchAwards}
          competitive={roomState.room.playStyle === "rekabetci"}
          isHost={isHost}
          onNewGame={startNewGame}
          onExit={leaveRoom}
          onDelete={deleteRoom}
          busy={busy}
        />
      ) : (
        <section className="mode-stage">
          <div className="mode-intro">
            <div>
              <span className="section-kicker">BU GECE NE YAPALIM?</span>
              <h1>
                {roomState.room.modePool.length} oyun.<br />
                Size özel sıra.
              </h1>
            </div>
            <div className="progress-panel">
              <HeartProgress
                completed={roomState.room.completedRounds}
                goal={roomState.room.goal}
              />
              <p>
                <b>{roomState.room.completedRounds}/{roomState.room.goal}</b> final
                yolculuğu
              </p>
            </div>
          </div>
          <div className="play-summary">
            <span>
              <i>✦</i>
              <b>{roomState.room.nightPack.name}</b>
            </span>
            <span>
              <i>{activeMood.icon}</i>
              <b>{activeMood.name} havası</b>
            </span>
            <span>
              <i>⌘</i>
              <b>{roomState.room.modePool.length} oyunluk havuz</b>
            </span>
            {roomState.compatibility.played > 0 && (
              <span>
                <i>≈</i>
                <b>%{roomState.compatibility.percentage} genel uyum</b>
              </span>
            )}
          </div>
          {isHost ? (
            <>
              <div className="host-choice-note">
                Oda sahibi olarak sıradaki oyunu sen seçiyorsun.
              </div>
              <ModePicker
                onSelect={startRound}
                disabled={busy}
                allowedModes={roomState.room.modePool}
              />
              <button
                className="surprise-button"
                disabled={busy}
                onClick={() => void startRound()}
              >
                <span>✦</span>
                <div>
                  <b>Bizi şaşırt</b>
                  <small>
                    Seçtiğiniz {roomState.room.modePool.length} oyundan dengeli
                    sıradaki turu aç
                  </small>
                </div>
                <i>↗</i>
              </button>
            </>
          ) : (
            <HostTurnWait partnerName={partner?.name} />
          )}
          <button
            className="story-button"
            disabled={historyBusy}
            onClick={() => void openHistory()}
          >
            <span>◫</span>
            <div>
              <b>Bizim Hikâyemiz</b>
              <small>
                {roomState.room.completedRounds
                  ? `${roomState.room.completedRounds} ortak anıyı yeniden aç`
                  : "Ortak anılarınız burada birikecek ve korunacak"}
              </small>
            </div>
            <i>→</i>
          </button>
          <button
            className="story-button pack-story-button"
            onClick={() => {
              setPackOpen(true);
              setHistoryOpen(false);
            }}
          >
            <span>✦</span>
            <div>
              <b>{roomState.room.customPack.name}</b>
              <small>
                {roomState.room.customPack.count
                  ? `${roomState.room.customPack.count} sürpriz kart hazır`
                  : "İkiniz de gizli soru veya görev ekleyebilirsiniz"}
              </small>
            </div>
            <i>→</i>
          </button>
        </section>
      )}

      {error && (
        <div className="error-toast" role="alert">
          <span>!</span>
          {error}
          <button onClick={() => setError("")}>×</button>
        </div>
      )}
    </main>
  );
}

function getRoundRule(round: ActiveRound, competitive: boolean) {
  if (round.type === "ciz_tahmin") {
    return `Çizenin 45 saniyesi var. Yakın yazım hataları kabul edilir${
      competitive ? "; doğru tahminde ikiniz de 2 puan alırsınız" : ""
    }.`;
  }
  if (round.type === "yasak_kelime") {
    return `Anlatanın 45 saniyesi var; hedef ve yasak kelimeler söylenmez${
      competitive ? "; doğru tahminde ikiniz de 2 puan alırsınız" : ""
    }.`;
  }
  if (round.type === "gizli_gorev") {
    return competitive
      ? "İkiniz de 1 katılım puanı alır; partnerin tamamlandı derse 1 bonus puan daha kazanırsın."
      : "İkiniz de bitirdikten sonra görevler açılır ve birbirinizi değerlendirirsiniz.";
  }
  if (round.type === "kelime_zinciri") {
    return competitive
      ? "Sırayla devam edin; süresi ilk dolan elenir. Her geçerli kelime 1 puan, ayakta kalan oyuncu 2 bonus puan kazanır."
      : "Sırayla devam edin; her kelime için 10 saniyeniz var. Süresi ilk dolan oyuncu elenir.";
  }
  if (round.type === "hafiza") {
    return competitive
      ? "Önce daha az hamle, eşitlikte daha kısa süre avantaj sağlar."
      : "Tüm çiftleri en az hamleyle bulmaya çalış.";
  }
  return "";
}

function getRevealCopy(round: ActiveRound) {
  if (round.type === "ciz_tahmin") {
    return round.matched
      ? {
          kicker: "ÇİZİM ÇÖZÜLDÜ",
          title: "Çizgiler doğru kelimeye ulaştı.",
        }
      : {
          kicker: "ÇİZİM AÇILDI",
          title: "Bu kez çizim başka bir şey düşündürdü.",
        };
  }
  if (round.type === "yasak_kelime") {
    return round.matched
      ? {
          kicker: "YASAKSIZ TAM İSABET",
          title: "Kelimeyi söylemeden birbirinizi anladınız.",
        }
      : {
          kicker: "HEDEF KELİME AÇILDI",
          title: "İpuçları bu kez hedefe ulaşmadı.",
        };
  }
  if (round.type === "siralama") {
    return {
      kicker: "ÖNCELİKLER KARŞILAŞTI",
      title:
        round.rankingSimilarity === 100
          ? "Sıralamanız birebir aynı."
          : "Aynı seçenekler, iki farklı bakış.",
    };
  }
  if (round.type === "gizli_gorev") {
    return {
      kicker: "GİZLİ GÖREVLER AÇILDI",
      title: "İki ayrı görev şimdi birbirinize açık.",
    };
  }
  if (round.type === "kelime_zinciri") {
    return {
      kicker: "KELİME DÜELLOSU BİTTİ",
      title: `${round.wordChain?.winnerPlayerName ?? "Ayakta kalan oyuncu"} kazandı.`,
    };
  }
  if (round.type === "hafiza") {
    return {
      kicker: "HAFIZA TURU TAMAMLANDI",
      title: "Hamleler ve süre şimdi karşı karşıya.",
    };
  }
  if (round.type === "ozel") {
    return round.inputType === "done"
      ? {
          kicker: "GİZLİ GÖREV TAMAMLANDI",
          title: "Bu kart yalnızca ikiniz içindi.",
        }
      : {
          kicker: "ÖZEL PAKET AÇILDI",
          title: "Sürpriz cevaplar artık birlikte.",
        };
  }
  if (round.type === "quiz" || round.type === "tahmin") {
    return round.matched
      ? {
          kicker: "TAHMİN TAM İSABET",
          title: "Partnerini doğru bildin.",
        }
      : {
          kicker: "GERÇEK CEVAP AÇILDI",
          title: "Bu kez tahmin başka yöne gitti.",
        };
  }
  if (round.type === "bes_saniye") {
    const expired = round.answers.filter(
      (answer) => answer.answer === "Süre doldu",
    ).length;
    if (expired === 2) {
      return {
        kicker: "SÜRE DOLDU",
        title: "Bu turda sayaç ikinizi de yakaladı.",
      };
    }
    return round.matched
      ? {
          kicker: "HIZLI UYUM",
          title: "Beş saniyede aynı seçimi yaptınız.",
        }
      : {
          kicker: "HIZLI SEÇİMLER AÇILDI",
          title: "İlk kararlarınız şimdi karşı karşıya.",
        };
  }
  if (round.type === "hangimiz") {
    return round.matched
      ? {
          kicker: "AYNI KİŞİYİ SEÇTİNİZ",
          title: "Bu konuda kararınız ortak.",
        }
      : {
          kicker: "OY VERİLDİ",
          title: "İkinizin adayı farklı çıktı.",
        };
  }
  if (round.type === "gorev") {
    return {
      kicker: "BİRLİKTE TAMAMLANDI",
      title: "Aynı anda, iki ayrı yerde.",
    };
  }
  if (round.matched) {
    return {
      kicker: "AYNI FREKANSTASINIZ",
      title: "Kalpler aynı şeyi söyledi.",
    };
  }
  return {
    kicker: "CEVAPLAR AÇILDI",
    title: "İki ayrı cevap, tek hikâye.",
  };
}

function WordChainDuel({
  initialSeed,
  seed,
  entries,
  limitMs,
  disabled,
  onSubmit,
}: {
  initialSeed: string;
  seed: string;
  entries: NonNullable<ActiveRound["wordChain"]>["entries"];
  limitMs: number;
  disabled: boolean;
  onSubmit: (word: string, elapsedMs: number) => void;
}) {
  const [word, setWord] = useState("");
  const [seconds, setSeconds] = useState(Math.ceil(limitMs / 1000));
  const [locked, setLocked] = useState(false);
  const startedAt = useRef(0);
  const submitted = useRef(false);
  const onSubmitRef = useRef(onSubmit);
  const letters = seed
    .trim()
    .toLocaleLowerCase("tr-TR")
    .match(/[a-zçğıöşü]/gu);
  const requiredLetter = letters?.at(-1) ?? "";
  const normalizedWord = word.trim().toLocaleLowerCase("tr-TR");
  const previouslyUsed = new Set([
    initialSeed.trim().toLocaleLowerCase("tr-TR"),
    ...entries
      .filter((entry) => !entry.timedOut)
      .map((entry) => entry.word.trim().toLocaleLowerCase("tr-TR")),
  ]);
  const valid =
    normalizedWord.length >= 2 &&
    /^[a-zçğıöşü]+$/u.test(normalizedWord) &&
    normalizedWord.startsWith(requiredLetter) &&
    !previouslyUsed.has(normalizedWord);

  useEffect(() => {
    onSubmitRef.current = onSubmit;
  }, [onSubmit]);

  useEffect(() => {
    if (!startedAt.current) {
      startedAt.current = window.performance.now();
      submitted.current = false;
      setLocked(false);
    }
    const initialElapsed = window.performance.now() - startedAt.current;
    setSeconds(
      Math.max(0, Math.ceil((limitMs - initialElapsed) / 1000)),
    );
    const timer = window.setInterval(() => {
      const elapsed = window.performance.now() - startedAt.current;
      setSeconds(
        Math.max(0, Math.ceil((limitMs - elapsed) / 1000)),
      );
      if (elapsed >= limitMs && !submitted.current) {
        submitted.current = true;
        setLocked(true);
        window.clearInterval(timer);
        onSubmitRef.current("Süre doldu", limitMs);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [seed, limitMs]);

  function lockWord() {
    if (!valid || submitted.current) return;
    submitted.current = true;
    setLocked(true);
    onSubmit(
      normalizedWord,
      Math.min(limitMs, window.performance.now() - startedAt.current),
    );
  }

  return (
    <div className="word-chain-game">
      <WordChainTimeline entries={entries} currentSeed={seed} compact />
      <div className={`word-chain-clock ${seconds <= 3 ? "urgent" : ""}`}>
        <span>{seconds}</span>
        <small>saniye</small>
      </div>
      <div className="word-chain-link" aria-label="Gerekli başlangıç harfi">
        <span>{seed}</span>
        <i>→</i>
        <strong>{requiredLetter.toLocaleUpperCase("tr-TR")}</strong>
      </div>
      <input
        value={word}
        onChange={(event) =>
          setWord(
            event.target.value
              .replace(/[^a-zA-ZçÇğĞıİöÖşŞüÜ]/g, "")
              .slice(0, 32),
          )
        }
        onKeyDown={(event) => {
          if (event.key === "Enter" && valid && !disabled) lockWord();
        }}
        placeholder={`${requiredLetter.toLocaleUpperCase("tr-TR")} ile başlayan kelime`}
        maxLength={32}
        autoComplete="off"
        autoCapitalize="none"
        disabled={disabled || locked}
      />
      <p>
        Kelimeyi süren bitmeden gönder. Süren dolarsa elenirsin; zincir o anda
        biter.
      </p>
      <button
        className="primary-button full"
        disabled={disabled || locked || !valid || seconds === 0}
        onClick={lockWord}
      >
        Kelimeyi kilitle <span>→</span>
      </button>
    </div>
  );
}

function WordChainTimeline({
  entries,
  currentSeed,
  compact = false,
}: {
  entries: NonNullable<ActiveRound["wordChain"]>["entries"];
  currentSeed: string;
  compact?: boolean;
}) {
  const hiddenCount = compact ? Math.max(0, entries.length - 8) : 0;
  const visibleEntries = hiddenCount ? entries.slice(-8) : entries;
  return (
    <div className={`word-chain-timeline ${compact ? "compact" : ""}`}>
      {hiddenCount > 0 && (
        <div className="word-chain-hidden-count">
          <small>ÖNCEKİLER</small>
          <strong>+{hiddenCount} halka</strong>
          <span>…</span>
        </div>
      )}
      {entries.length ? (
        visibleEntries.map((entry) => (
          <div
            className={entry.timedOut ? "timed-out" : ""}
            key={`${entry.sequence}-${entry.playerId}`}
          >
            <small>{entry.playerName}</small>
            <strong>{entry.timedOut ? "Süre doldu" : entry.word}</strong>
            <span>→</span>
          </div>
        ))
      ) : (
        <div className="seed">
          <small>BAŞLANGIÇ</small>
          <strong>{currentSeed}</strong>
          <span>→</span>
        </div>
      )}
    </div>
  );
}

function WordChainWaiting({
  entries,
  currentSeed,
  nextPlayerName,
}: {
  entries: NonNullable<ActiveRound["wordChain"]>["entries"];
  currentSeed: string;
  nextPlayerName: string | null | undefined;
}) {
  return (
    <div className="word-chain-waiting">
      <WordChainTimeline entries={entries} currentSeed={currentSeed} compact />
      <span>Aa</span>
      <h3>{nextPlayerName ?? "Partnerin"} kelime düşünüyor…</h3>
      <p>Hamle gönderildiğinde sıra otomatik olarak sana geçecek.</p>
      <div className="typing-dots">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}

function MemoryGame({
  cards,
  limitMs,
  disabled,
  onComplete,
}: {
  cards: string[];
  limitMs: number;
  disabled: boolean;
  onComplete: (
    moves: number,
    elapsedMs: number,
    timedOut: boolean,
  ) => void;
}) {
  const [openCards, setOpenCards] = useState<number[]>([]);
  const [matchedCards, setMatchedCards] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(Math.ceil(limitMs / 1000));
  const startedAt = useRef(0);
  const movesRef = useRef(0);
  const resolving = useRef(false);
  const submitted = useRef(false);
  const resolveTimer = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!startedAt.current) {
      startedAt.current = window.performance.now();
    }
    const timer = window.setInterval(() => {
      const elapsed = window.performance.now() - startedAt.current;
      setSeconds(Math.max(0, Math.ceil((limitMs - elapsed) / 1000)));
      if (elapsed >= limitMs && !submitted.current) {
        submitted.current = true;
        resolving.current = true;
        window.clearInterval(timer);
        onCompleteRef.current(movesRef.current, limitMs, true);
      }
    }, 500);
    return () => {
      window.clearInterval(timer);
      if (resolveTimer.current) window.clearTimeout(resolveTimer.current);
    };
  }, [limitMs]);

  function selectCard(index: number) {
    if (
      disabled ||
      resolving.current ||
      submitted.current ||
      openCards.includes(index) ||
      matchedCards.includes(index)
    ) {
      return;
    }

    if (!openCards.length) {
      setOpenCards([index]);
      return;
    }

    const firstIndex = openCards[0];
    const nextMoves = moves + 1;
    movesRef.current = nextMoves;
    setMoves(nextMoves);
    setOpenCards([firstIndex, index]);
    resolving.current = true;
    resolveTimer.current = window.setTimeout(() => {
      if (cards[firstIndex] === cards[index]) {
        const nextMatched = [...matchedCards, firstIndex, index];
        setMatchedCards(nextMatched);
        if (nextMatched.length === cards.length && !submitted.current) {
          submitted.current = true;
          onCompleteRef.current(
            nextMoves,
            Math.min(
              limitMs,
              window.performance.now() - startedAt.current,
            ),
            false,
          );
        }
      }
      setOpenCards([]);
      resolving.current = false;
    }, 520);
  }

  return (
    <div className="memory-game">
      <div className="memory-status">
        <span>
          <b>{moves}</b> hamle
        </span>
        <span>
          <b>{matchedCards.length / 2}/{cards.length / 2}</b> çift
        </span>
        <span>
          <b>{seconds}</b> sn kaldı
        </span>
      </div>
      <div
        className={`memory-grid pairs-${cards.length / 2}`}
        aria-label="Hafıza kartları"
      >
        {cards.map((card, index) => {
          const visible =
            openCards.includes(index) || matchedCards.includes(index);
          const matched = matchedCards.includes(index);
          return (
            <button
              type="button"
              className={`${visible ? "visible" : ""} ${
                matched ? "matched" : ""
              }`}
              key={`${index}-${card}`}
              disabled={disabled || matched}
              onClick={() => selectCard(index)}
              aria-label={
                visible ? `Kart: ${card}` : `${index + 1}. kapalı kart`
              }
            >
              <span>{visible ? card : "✦"}</span>
            </button>
          );
        })}
      </div>
      <p>
        {cards.length / 2} çifti bulduğunda sonuç otomatik olarak kilitlenir.
      </p>
    </div>
  );
}

function TabooPresenter({
  solution,
  forbiddenWords,
  limitMs,
  disabled,
  onSubmit,
}: {
  solution: string;
  forbiddenWords: string[];
  limitMs: number;
  disabled: boolean;
  onSubmit: (elapsedMs: number) => void;
}) {
  const [seconds, setSeconds] = useState(Math.ceil(limitMs / 1000));
  const [locked, setLocked] = useState(false);
  const startedAt = useRef(0);
  const submitted = useRef(false);
  const onSubmitRef = useRef(onSubmit);

  useEffect(() => {
    onSubmitRef.current = onSubmit;
  }, [onSubmit]);

  useEffect(() => {
    if (!startedAt.current) {
      startedAt.current = window.performance.now();
      submitted.current = false;
      setLocked(false);
    }
    const timer = window.setInterval(() => {
      const elapsed = window.performance.now() - startedAt.current;
      setSeconds(Math.max(0, Math.ceil((limitMs - elapsed) / 1000)));
      if (elapsed >= limitMs && !submitted.current) {
        submitted.current = true;
        setLocked(true);
        window.clearInterval(timer);
        onSubmitRef.current(limitMs);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [limitMs]);

  function finish() {
    if (submitted.current) return;
    submitted.current = true;
    setLocked(true);
    onSubmit(
      Math.min(limitMs, window.performance.now() - startedAt.current),
    );
  }

  return (
    <div className="taboo-card">
      <div className={`action-clock ${seconds <= 10 ? "urgent" : ""}`}>
        <b>{seconds}</b>
        <small>saniye</small>
      </div>
      <small>HEDEF KELİME</small>
      <strong>{solution}</strong>
      <p>Konuşarak anlat; aşağıdaki kelimeleri kullanma:</p>
      <div className="forbidden-grid">
        {forbiddenWords.map((word) => (
          <span key={word}>{word}</span>
        ))}
      </div>
      <button
        className="primary-button full"
        disabled={disabled || locked}
        onClick={finish}
      >
        Anlatmayı bitirdim <span>→</span>
      </button>
    </div>
  );
}

function TaskReviewPanel({
  review,
  partnerName,
  busy,
  onReview,
}: {
  review: NonNullable<ActiveRound["taskReview"]>;
  partnerName: string;
  busy: boolean;
  onReview: (success: boolean) => void;
}) {
  if (review.completed) {
    return (
      <div className="task-review-panel complete">
        <span>✓</span>
        <div>
          <strong>İkiniz de değerlendirdiniz.</strong>
          <p>
            Partnerin senin görevin için{" "}
            <b>
              {review.partnerReviewedViewer
                ? "tamamlandı"
                : "bu kez tamamlanmadı"}
            </b>{" "}
            dedi.
          </p>
        </div>
      </div>
    );
  }
  if (review.viewerHasReviewed) {
    return (
      <div className="task-review-panel waiting">
        <span>…</span>
        <div>
          <strong>Değerlendirmen kilitlendi.</strong>
          <p>{partnerName} de değerlendirdiğinde sonraki oyun açılacak.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="task-review-panel">
      <span>⚑</span>
      <div>
        <strong>{partnerName} kendi görevini tamamladı mı?</strong>
        <p>İlk bitiren yarışı yok; gördüğüne göre dürüstçe değerlendir.</p>
        <div className="task-review-actions">
          <button
            className="primary-button"
            disabled={busy}
            onClick={() => onReview(true)}
          >
            Tamamladı ✓
          </button>
          <button
            className="secondary-button"
            disabled={busy}
            onClick={() => onReview(false)}
          >
            Bu kez tamamlanmadı
          </button>
        </div>
      </div>
    </div>
  );
}

type DrawingPoint = [number, number];
type DrawingStrokes = DrawingPoint[][];

function parseDrawing(value: string | null): DrawingStrokes {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(Array.isArray) as DrawingStrokes;
  } catch {
    return [];
  }
}

function paintDrawing(canvas: HTMLCanvasElement, strokes: DrawingStrokes) {
  const width = Math.max(280, canvas.clientWidth);
  const height = Math.max(220, canvas.clientHeight);
  const scale = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.round(width * scale);
  const pixelHeight = Math.round(height * scale);
  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }
  const context = canvas.getContext("2d");
  if (!context) return;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.lineWidth = 4;
  context.strokeStyle = "#153d39";
  for (const stroke of strokes) {
    if (stroke.length < 2) continue;
    context.beginPath();
    stroke.forEach(([x, y], index) => {
      const drawX = (x / 1000) * width;
      const drawY = (y / 1000) * height;
      if (index === 0) context.moveTo(drawX, drawY);
      else context.lineTo(drawX, drawY);
    });
    context.stroke();
  }
}

function DrawingBoard({
  limitMs,
  disabled,
  onSubmit,
}: {
  limitMs: number;
  disabled: boolean;
  onSubmit: (strokes: DrawingStrokes, elapsedMs: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [strokes, setStrokes] = useState<DrawingStrokes>([]);
  const [seconds, setSeconds] = useState(Math.ceil(limitMs / 1000));
  const [locked, setLocked] = useState(false);
  const strokesRef = useRef<DrawingStrokes>([]);
  const startedAt = useRef(0);
  const submitted = useRef(false);
  const onSubmitRef = useRef(onSubmit);

  useEffect(() => {
    strokesRef.current = strokes;
  }, [strokes]);

  useEffect(() => {
    onSubmitRef.current = onSubmit;
  }, [onSubmit]);

  useEffect(() => {
    if (!startedAt.current) {
      startedAt.current = window.performance.now();
      submitted.current = false;
      setLocked(false);
    }
    const timer = window.setInterval(() => {
      const elapsed = window.performance.now() - startedAt.current;
      setSeconds(Math.max(0, Math.ceil((limitMs - elapsed) / 1000)));
      if (elapsed >= limitMs && !submitted.current) {
        submitted.current = true;
        setLocked(true);
        drawingRef.current = false;
        window.clearInterval(timer);
        onSubmitRef.current(strokesRef.current, limitMs);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [limitMs]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    paintDrawing(canvas, strokes);
    const resizeObserver = new ResizeObserver(() =>
      paintDrawing(canvas, strokes),
    );
    resizeObserver.observe(canvas);
    return () => resizeObserver.disconnect();
  }, [strokes]);

  function pointFromEvent(
    event: React.PointerEvent<HTMLCanvasElement>,
  ): DrawingPoint {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = Math.max(
      0,
      Math.min(1000, Math.round(((event.clientX - bounds.left) / bounds.width) * 1000)),
    );
    const y = Math.max(
      0,
      Math.min(1000, Math.round(((event.clientY - bounds.top) / bounds.height) * 1000)),
    );
    return [x, y];
  }

  function beginStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (disabled || submitted.current) return;
    drawingRef.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    const point = pointFromEvent(event);
    setStrokes((current) => [...current, [point, point]]);
  }

  function extendStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawingRef.current || disabled || submitted.current) return;
    const point = pointFromEvent(event);
    setStrokes((current) => {
      const next = current.map((stroke) => [...stroke]);
      const lastStroke = next[next.length - 1];
      if (!lastStroke || lastStroke.length >= 180) return current;
      lastStroke.push(point);
      return next;
    });
  }

  function endStroke(event: React.PointerEvent<HTMLCanvasElement>) {
    drawingRef.current = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function finishDrawing() {
    if (submitted.current || !strokesRef.current.length) return;
    submitted.current = true;
    setLocked(true);
    drawingRef.current = false;
    onSubmit(
      strokesRef.current,
      Math.min(limitMs, window.performance.now() - startedAt.current),
    );
  }

  return (
    <div className="drawing-board">
      <div className={`action-clock ${seconds <= 10 ? "urgent" : ""}`}>
        <b>{seconds}</b>
        <small>saniye</small>
      </div>
      <div className="drawing-paper">
        <canvas
          ref={canvasRef}
          className="drawing-canvas"
          aria-label="Parmağınla çizim yapabileceğin alan"
          onPointerDown={beginStroke}
          onPointerMove={extendStroke}
          onPointerUp={endStroke}
          onPointerCancel={endStroke}
        />
        {!strokes.length && (
          <span className="drawing-hint">Parmağınla buraya çiz</span>
        )}
      </div>
      <div className="drawing-toolbar">
        <div>
          <button
            type="button"
            disabled={disabled || locked || !strokes.length}
            onClick={() => setStrokes((current) => current.slice(0, -1))}
          >
            Son çizgiyi geri al
          </button>
          <button
            type="button"
            disabled={disabled || locked || !strokes.length}
            onClick={() => setStrokes([])}
          >
            Temizle
          </button>
        </div>
        <button
          className="primary-button"
          disabled={disabled || locked || !strokes.length}
          onClick={finishDrawing}
        >
          Çizimi gönder <span>→</span>
        </button>
      </div>
    </div>
  );
}

function DrawingPreview({
  drawingData,
  label,
  result = false,
}: {
  drawingData: string;
  label: string;
  result?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const strokes = useMemo(() => parseDrawing(drawingData), [drawingData]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    paintDrawing(canvas, strokes);
    const resizeObserver = new ResizeObserver(() =>
      paintDrawing(canvas, strokes),
    );
    resizeObserver.observe(canvas);
    return () => resizeObserver.disconnect();
  }, [strokes]);

  return (
    <figure className={`drawing-preview ${result ? "result" : ""}`}>
      <figcaption>{label}</figcaption>
      <canvas ref={canvasRef} aria-label={label} />
    </figure>
  );
}

function RankingEditor({
  options,
  disabled,
  onSubmit,
}: {
  options: string[];
  disabled: boolean;
  onSubmit: (order: string[]) => void;
}) {
  const [order, setOrder] = useState(options);

  function move(index: number, direction: -1 | 1) {
    const destination = index + direction;
    if (destination < 0 || destination >= order.length) return;
    setOrder((current) => {
      const next = [...current];
      [next[index], next[destination]] = [
        next[destination],
        next[index],
      ];
      return next;
    });
  }

  return (
    <div className="ranking-editor">
      <p>
        En çok istediğin yukarıda olacak şekilde seçenekleri oklarla sırala.
      </p>
      <ol>
        {order.map((option, index) => (
          <li key={option} className="ranking-row">
            <span>{index + 1}</span>
            <b>{option}</b>
            <div className="ranking-controls">
              <button
                type="button"
                aria-label={`${option} seçeneğini yukarı taşı`}
                disabled={disabled || index === 0}
                onClick={() => move(index, -1)}
              >
                ↑
              </button>
              <button
                type="button"
                aria-label={`${option} seçeneğini aşağı taşı`}
                disabled={disabled || index === order.length - 1}
                onClick={() => move(index, 1)}
              >
                ↓
              </button>
            </div>
          </li>
        ))}
      </ol>
      <button
        className="primary-button full"
        disabled={disabled || order.length !== 4}
        onClick={() => onSubmit(order)}
      >
        Sıralamamı kilitle <span>→</span>
      </button>
    </div>
  );
}

function CustomPackView({
  pack,
  resumeToken,
  roomCode,
  busy,
  onAdd,
  onClose,
}: {
  pack: RoomState["room"]["customPack"];
  resumeToken: string;
  roomCode: string;
  busy: boolean;
  onAdd: (kind: "soru" | "gorev", prompt: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<"soru" | "gorev">("soru");
  const [prompt, setPrompt] = useState("");
  const [added, setAdded] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  async function submitCard(event: FormEvent) {
    event.preventDefault();
    const value = prompt.trim();
    if (!value) return;
    const succeeded = await onAdd(kind, value);
    if (!succeeded) return;
    setPrompt("");
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  }

  async function copyResumeDetails() {
    if (!resumeToken) return;
    await navigator.clipboard.writeText(
      `Oda: ${roomCode}\nDevam kodum: ${resumeToken}`,
    );
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1800);
  }

  return (
    <section className="custom-pack-stage">
      <div className="pack-heading">
        <div>
          <span className="section-kicker">İKİNİZE ÖZEL KART DESTESİ</span>
          <h1>{pack.name}</h1>
          <p>
            Bir soru veya ortak görev yaz. Kartın içeriği desteye kapalı girer;
            sırası gelene kadar partnerin metni göremez.
          </p>
        </div>
        <div className="pack-count">
          <strong>{String(pack.count).padStart(2, "0")}</strong>
          <span>gizli kart hazır</span>
        </div>
      </div>

      <div className="pack-layout">
        <form className="pack-form" onSubmit={submitCard}>
          <div className="pack-kind-options" role="group" aria-label="Kart türü">
            <button
              type="button"
              className={kind === "soru" ? "selected" : ""}
              onClick={() => setKind("soru")}
            >
              <span>?</span>
              <b>Gizli soru</b>
              <small>İkiniz de yazarak cevaplayın.</small>
            </button>
            <button
              type="button"
              className={kind === "gorev" ? "selected" : ""}
              onClick={() => setKind("gorev")}
            >
              <span>✓</span>
              <b>Ortak görev</b>
              <small>İkiniz de tamamlayınca açılsın.</small>
            </button>
          </div>
          <label>
            {kind === "soru" ? "Sürpriz sorun" : "Sürpriz görevin"}
            <textarea
              value={prompt}
              onChange={(event) => setPrompt(event.target.value.slice(0, 280))}
              maxLength={280}
              rows={5}
              placeholder={
                kind === "soru"
                  ? "Partnerinin oyun sırasında görmesini istediğin özel soru…"
                  : "Aynı anda yapacağınız küçük ve tatlı bir görev…"
              }
            />
          </label>
          <div className="pack-form-footer">
            <small>{prompt.length}/280 · içerik diğer tarafta gizli</small>
            <button
              className="primary-button"
              disabled={busy || !prompt.trim()}
            >
              {added ? "Desteye eklendi ✓" : "Gizlice desteye ekle →"}
            </button>
          </div>
        </form>

        <aside className="pack-side">
          <span className="section-kicker">KATKILAR</span>
          {pack.contributions.map((player) => (
            <div className="pack-contribution" key={player.playerId}>
              <span>{player.playerName.charAt(0).toUpperCase()}</span>
              <b>{player.playerName}</b>
              <strong>{player.count}</strong>
            </div>
          ))}
          <p>
            Kartların metinleri burada listelenmez. Böylece ikiniz de birbirinize
            gerçek bir sürpriz hazırlayabilirsiniz.
          </p>
          <button
            className="resume-details-button"
            type="button"
            disabled={!resumeToken}
            onClick={() => void copyResumeDetails()}
          >
            <span>↻</span>
            <div>
              <b>{copiedCode ? "Devam bilgilerin kopyalandı" : "Bu odayı kaybetme"}</b>
              <small>
                ODA {roomCode} · {resumeToken || "kod hazırlanıyor"}
              </small>
            </div>
          </button>
        </aside>
      </div>

      <button className="primary-button pack-back" onClick={onClose}>
        Oyuna dön <span>→</span>
      </button>
    </section>
  );
}

function JokerTray({
  round,
  jokers,
  isHost,
  busy,
  onUse,
}: {
  round: ActiveRound;
  jokers: RoomState["jokers"];
  isHost: boolean;
  busy: boolean;
  onUse: (jokerType: JokerType, prediction?: string) => Promise<void>;
}) {
  const [predictionOpen, setPredictionOpen] = useState(false);
  const timedRound = ["bes_saniye", "kelime_zinciri", "hafiza"].includes(
    round.type,
  );
  const selectableRound =
    (round.inputType === "choice" || round.inputType === "players") &&
    round.options.length >= 2;
  const visibleJokers = JOKER_DEFINITIONS.filter(
    (joker) => joker.id !== "rematch",
  );

  function unavailable(jokerType: JokerType) {
    if (round.hasResponded || busy || !jokers.available.includes(jokerType)) {
      return true;
    }
    if (jokerType === "answer_guess") return !selectableRound;
    if (jokerType === "extra_time") return !timedRound;
    if (jokerType === "change_game") {
      return !isHost || round.responseCount > 0;
    }
    return false;
  }

  return (
    <section className="joker-tray" aria-label="Maç jokerleri">
      <div className="joker-heading">
        <span>JOKERLERİN</span>
        <small>Her biri maçta bir kez</small>
      </div>
      <div className="joker-grid">
        {visibleJokers.map((joker) => {
          const active = jokers.active.includes(joker.id);
          const used = jokers.used.includes(joker.id);
          return (
            <button
              type="button"
              key={joker.id}
              className={`${active ? "active" : ""} ${used ? "used" : ""}`}
              disabled={unavailable(joker.id)}
              onClick={() => {
                if (joker.id === "answer_guess") {
                  setPredictionOpen((open) => !open);
                } else {
                  void onUse(joker.id);
                }
              }}
              title={joker.description}
            >
              <i>{joker.icon}</i>
              <span>
                <b>{joker.name}</b>
                <small>
                  {active ? "bu tur etkin" : used ? "kullanıldı" : "hazır"}
                </small>
              </span>
            </button>
          );
        })}
      </div>
      {predictionOpen &&
        jokers.available.includes("answer_guess") &&
        selectableRound && (
          <div className="joker-prediction-options">
            <strong>Partnerin hangisini seçecek?</strong>
            <div>
              {round.options.map((option) => (
                <button
                  type="button"
                  key={option}
                  disabled={busy}
                  onClick={() => {
                    setPredictionOpen(false);
                    void onUse("answer_guess", option);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
    </section>
  );
}

function RematchJoker({
  pending,
  available,
  isHost,
  busy,
  onRequest,
  onStart,
}: {
  pending: RoomState["jokers"]["pendingRematch"];
  available: boolean;
  isHost: boolean;
  busy: boolean;
  onRequest: () => void;
  onStart: (mode: GameMode) => void;
}) {
  if (pending) {
    return (
      <div className="rematch-panel">
        <span>⇄</span>
        <div>
          <strong>{pending.requestedByPlayerName} rövanş istedi.</strong>
          <p>Aynı oyun bir tur daha oynanabilir.</p>
        </div>
        {isHost ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onStart(pending.mode)}
          >
            Rövanşı başlat
          </button>
        ) : (
          <small>Oda sahibinin başlatması bekleniyor.</small>
        )}
      </div>
    );
  }

  return (
    <button
      type="button"
      className="rematch-request"
      disabled={busy || !available}
      onClick={onRequest}
    >
      <span>⇄</span>
      <div>
        <b>{available ? "Rövanş iste" : "Rövanş jokeri kullanıldı"}</b>
        <small>Aynı oyunu bir kez daha sıraya al</small>
      </div>
    </button>
  );
}

function Scoreboard({
  scores,
}: {
  scores: RoomState["scoreboard"];
}) {
  return (
    <>
      <section className="scoreboard" aria-label="Puan tablosu">
        <span className="scoreboard-label">REKABETÇİ MAÇ</span>
        {scores.slice(0, 1).map((player) => (
          <div className="score-player" key={player.playerId}>
            <span>{player.playerName.charAt(0).toUpperCase()}</span>
            <b>{player.playerName}</b>
            <strong>{player.score}</strong>
          </div>
        ))}
        <i className="score-divider">:</i>
        {scores.slice(1, 2).map((player) => (
          <div className="score-player" key={player.playerId}>
            <span>{player.playerName.charAt(0).toUpperCase()}</span>
            <b>{player.playerName}</b>
            <strong>{player.score}</strong>
          </div>
        ))}
      </section>
      <details className="score-guide">
        <summary>
          Puan kuralları <span>↓</span>
        </summary>
        <div>
          <p>
            <b>Doğru tahmin:</b> klasik tahminde bilen +2; çizim ve yasak
            kelimede başarılı ikili +2’şer.
          </p>
          <p>
            <b>5 saniye:</b> en hızlı geçerli seçim +2, diğer geçerli seçim +1.
          </p>
          <p>
            <b>Uyum:</b> aynı seçim +1’er; sıralamada tam eşleşme +2’şer,
            %75 ve üzeri +1’er.
          </p>
          <p>
            <b>Gizli görev:</b> katılım +1; partnerin görevi onaylarsa +1 bonus.
          </p>
          <p>
            <b>Kelime ve hafıza:</b> zincirde her geçerli halka +1; hafızada
            daha az hamle yapan +2, diğer geçerli sonuç +1. Hamle eşitse süreye
            bakılır.
          </p>
          <p>
            <b>Katılım:</b> sohbet, anı, emoji, özel soru ve ortak görevleri
            tamamlayan ikiniz de +1 alırsınız.
          </p>
          <p>
            <b>Joker bonusu:</b> çifte puan normal tur puanını ikiye katlar;
            doğru partner tahmini ayrıca +2 verir.
          </p>
        </div>
      </details>
    </>
  );
}

function RoundPoints({
  scores,
  pointsAwarded,
}: {
  scores: RoomState["scoreboard"];
  pointsAwarded: Record<string, number>;
}) {
  const winners = scores.filter(
    (player) => (pointsAwarded[player.playerId] ?? 0) > 0,
  );

  return (
    <div className={`round-points ${winners.length ? "awarded" : ""}`}>
      <span>{winners.length ? "⚑" : "·"}</span>
      <div>
        <strong>
          {winners.length
            ? winners
                .map(
                  (player) =>
                    `${player.playerName} +${pointsAwarded[player.playerId]}`,
                )
                .join(" · ")
            : "Bu tur puan çıkmadı."}
        </strong>
        <small>
          {scores.map((player) => `${player.playerName} ${player.score}`).join(" · ")}
        </small>
      </div>
    </div>
  );
}

function formatHistoryDate(value: string) {
  const normalized = value.includes("T")
    ? value
    : `${value.replace(" ", "T")}Z`;
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function HistoryView({
  history,
  compatibility,
  loading,
  onClose,
}: {
  history: HistoryState | null;
  compatibility: RoomState["compatibility"];
  loading: boolean;
  onClose: () => void;
}) {
  if (loading && !history) {
    return (
      <section className="history-stage history-loading">
        <div className="pulse-heart">♥</div>
        <p>Ortak anılarınız hazırlanıyor…</p>
      </section>
    );
  }

  const items = history?.items ?? [];

  return (
    <section className="history-stage">
      <div className="history-heading">
        <div>
          <span className="section-kicker">ORTAK HATIRA DEFTERİ</span>
          <h1>Bizim<br /><em>Hikâyemiz.</em></h1>
          <p>
            Her tamamlanan tur burada kalır. Sorularınız, cevaplarınız ve aynı
            frekansta buluştuğunuz anlar yalnızca ikinize aittir.
          </p>
        </div>
        <div className="history-summary">
          <article>
            <span>{String(items.length).padStart(2, "0")}</span>
            <p>biriken ortak anı</p>
          </article>
          <article>
            <span>
              {compatibility.played ? `%${compatibility.percentage}` : "—"}
            </span>
            <p>
              {compatibility.played
                ? `${compatibility.matches}/${compatibility.played} uyum`
                : "ilk uyum turunu bekliyor"}
            </p>
          </article>
        </div>
      </div>

      {items.length ? (
        <div className="history-timeline">
          {items.map((item) => {
            const mode = MODES.find((entry) => entry.id === item.type);
            return (
              <article className="history-card" key={item.id}>
                <div className="history-marker" aria-hidden="true">
                  <span>{String(item.number).padStart(2, "0")}</span>
                </div>
                <div className="history-content">
                  <header>
                    <span>
                      <i>{mode?.icon ?? "✦"}</i>
                      {mode?.name ?? item.title}
                    </span>
                    <time>{formatHistoryDate(item.createdAt)}</time>
                  </header>
                  <h2>{item.prompt}</h2>
                  <div className="history-answers">
                    {item.answers.map((answer) => (
                      <div key={answer.playerId}>
                        <b>
                          <span>{answer.playerName.charAt(0).toUpperCase()}</span>
                          {answer.playerName}
                        </b>
                        <p>{answer.answer}</p>
                      </div>
                    ))}
                  </div>
                  {item.type === "uyum" && (
                    <p
                      className={`history-match ${item.matched ? "matched" : ""}`}
                    >
                      {item.matched
                        ? "♥ Bu tur aynı frekansta buluştunuz."
                        : "✦ Bu tur farklı düşündünüz; hikâyeniz yine büyüdü."}
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="history-empty">
          <span>◫</span>
          <h2>İlk sayfanız henüz boş.</h2>
          <p>Bir turu birlikte tamamladığınızda cevaplarınız burada kalacak.</p>
        </div>
      )}

      <button className="primary-button history-back" onClick={onClose}>
        Oyuna dön <span>→</span>
      </button>
      <p className="privacy-note">
        Bu sayfayı yalnızca oda koduyla bağlı olan iki kişi görebilir.
      </p>
    </section>
  );
}

function ModePicker({
  onSelect,
  disabled,
  allowedModes,
  compact = false,
}: {
  onSelect: (mode: GameMode) => void;
  disabled: boolean;
  allowedModes: GameMode[];
  compact?: boolean;
}) {
  const visibleModes = MODES.filter((mode) => allowedModes.includes(mode.id));

  return (
    <div className={`mode-grid ${compact ? "compact" : ""}`}>
      {visibleModes.map((mode, index) => (
        <button
          className={`mode-card ${mode.tone}`}
          key={mode.id}
          disabled={disabled}
          onClick={() => onSelect(mode.id)}
        >
          <span className="mode-number">{String(index + 1).padStart(2, "0")}</span>
          <i>{mode.icon}</i>
          <div>
            <h2>{mode.name}</h2>
            {!compact && <p>{mode.description}</p>}
          </div>
          <b>↗</b>
        </button>
      ))}
    </div>
  );
}

function HostTurnWait({ partnerName }: { partnerName?: string }) {
  return (
    <div className="host-turn-wait" role="status">
      <span>⌛</span>
      <div>
        <strong>Oda sahibi sıradaki oyunu seçiyor.</strong>
        <p>
          {partnerName || "Partnerin"} seçtiğinde yeni tur iki telefonda da
          otomatik açılacak.
        </p>
      </div>
    </div>
  );
}

function FinalReveal({
  message,
  names,
  scores,
  awards,
  competitive,
  isHost,
  onNewGame,
  onExit,
  onDelete,
  busy,
  compact = false,
}: {
  message: string;
  names: string[];
  scores: RoomState["scoreboard"];
  awards: RoomState["matchAwards"];
  competitive: boolean;
  isHost: boolean;
  onNewGame: () => void;
  onExit: () => void;
  onDelete: () => void;
  busy: boolean;
  compact?: boolean;
}) {
  const highestScore = Math.max(...scores.map((player) => player.score), 0);
  const winners = scores.filter((player) => player.score === highestScore);

  return (
    <section className={`final-reveal ${compact ? "compact-final" : ""}`}>
      <div className="final-stars" aria-hidden="true">
        <span>✦</span><span>·</span><span>✧</span><span>·</span><span>✦</span>
      </div>
      <span className="section-kicker">GİZLİ MESAJ AÇILDI</span>
      <h1>{names[0]} <i>♥</i> {names[1]}</h1>
      {competitive && scores.length === 2 && (
        <div className="final-winner">
          <span>
            {winners.length === 1 ? "GECENİN KAZANANI" : "BU GECE BERABERE"}
          </span>
          <strong>
            {winners.length === 1
              ? `${winners[0].playerName} ⚑`
              : `${scores[0].playerName} & ${scores[1].playerName}`}
          </strong>
          <p>{scores.map((player) => `${player.playerName} ${player.score}`).join(" · ")}</p>
        </div>
      )}
      {competitive && scores.length === 2 && (
        <section className="match-awards" aria-label="Maç sonu ödülleri">
          <span>MAÇ SONU ÖDÜLLERİ</span>
          <div>
            {(awards.length
              ? awards
              : [
                  {
                    icon: "♥",
                    title: "Biz Takımı",
                    playerIds: scores.map((player) => player.playerId),
                    detail: "Bütün turları birlikte tamamladınız",
                  },
                ]
            ).map((award) => {
              const awardNames = scores
                .filter((player) => award.playerIds.includes(player.playerId))
                .map((player) => player.playerName)
                .join(" & ");
              return (
                <article key={`${award.title}-${award.playerIds.join("-")}`}>
                  <i>{award.icon}</i>
                  <div>
                    <small>{award.title}</small>
                    <strong>{awardNames}</strong>
                    <p>{award.detail}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
      <blockquote>{message}</blockquote>
      <div className="final-line" />
      <p>Mesafe ölçülür. Sevgi ölçülmez.</p>
      {!compact && (
        <>
          {isHost ? (
            <>
              <div className="final-actions">
                <button
                  className="primary-button"
                  disabled={busy}
                  onClick={onNewGame}
                >
                  Yeni oyun başlat <span>↻</span>
                </button>
                <button
                  className="final-exit-button"
                  disabled={busy}
                  onClick={onExit}
                >
                  Odadan çık <span>→</span>
                </button>
              </div>
              <small className="final-new-game-note">
                Yeni oyunda tur ve puan ilerlemesi sıfırlanır; ortak
                hikâyeniz korunur.
              </small>
              <button
                className="final-delete-button"
                disabled={busy}
                onClick={onDelete}
              >
                Odayı ve tüm verileri kalıcı olarak sil
              </button>
            </>
          ) : (
            <>
              <div className="final-host-wait" role="status">
                <span>⌛</span>
                <div>
                  <strong>Yeni oyunu oda sahibi başlatabilir.</strong>
                  <p>Başlattığında oyun seçim ekranı otomatik açılacak.</p>
                </div>
              </div>
              <button
                className="final-exit-button guest-exit"
                disabled={busy}
                onClick={onExit}
              >
                Odadan çık <span>→</span>
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
}
