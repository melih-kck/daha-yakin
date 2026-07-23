"use client";

import {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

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
  inputType: "choice" | "players" | "text" | "done";
  options: string[];
  targetPlayerId: string | null;
  targetPlayerName: string | null;
  hasResponded: boolean;
  revealed: boolean;
  answers: Answer[];
  matched: boolean | null;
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
  players: Player[];
  round: ActiveRound | null;
};

type Session = {
  code: string;
  playerId: string;
  playerName: string;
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
  | "emoji";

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
    description: "Sayaç bitmeden aklına gelen ilk cevabı gönder.",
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
];

const STORAGE_KEY = "aramizda-session-v1";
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
  karisik: MODES.map((mode) => mode.id),
  eglenceli: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "gorev", "hizli", "emoji"],
  romantik: ["uyum", "hangimiz", "quiz", "sohbet", "ani", "gorev", "gelecek"],
  derin: ["uyum", "hangimiz", "quiz", "tahmin", "sohbet", "ani", "gelecek"],
  cesur: ["uyum", "hangimiz", "bes_saniye", "quiz", "tahmin", "sohbet", "gorev", "hizli"],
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
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [view, setView] = useState<"welcome" | "create" | "join">("welcome");
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [roundGoal, setRoundGoal] = useState(8);
  const [gameMood, setGameMood] = useState<GameMood>("karisik");
  const [playStyle, setPlayStyle] = useState<PlayStyle>("sakin");
  const [selectedModes, setSelectedModes] = useState<GameMode[]>(
    MODES.map((mode) => mode.id),
  );
  const [finalMessage, setFinalMessage] = useState(
    "Mesafe bazen aramıza yollar koyuyor ama hiçbir zaman kalplerimizin arasına giremiyor. İyi ki varsın, iyi ki biziz. ♥",
  );
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [finalDismissed, setFinalDismissed] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyState, setHistoryState] = useState<HistoryState | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [quickSeconds, setQuickSeconds] = useState(5);
  const quickStartedAt = useRef(0);
  const quickSubmittedRound = useRef<number | null>(null);

  useEffect(() => {
    const stored = safeReadSession();
    const queryCode = new URLSearchParams(window.location.search).get("oda");
    if (stored) {
      setSession(stored);
      setName(stored.playerName);
      setRoomCode(stored.code);
    } else if (queryCode) {
      setRoomCode(queryCode.toUpperCase());
      setView("join");
    }
  }, []);

  const loadRoom = useCallback(
    async (quiet = false) => {
      if (!session) return;
      try {
        const response = await fetch(
          `/api/rooms/${session.code}?playerId=${encodeURIComponent(session.playerId)}`,
          { cache: "no-store" },
        );
        const data = (await response.json()) as RoomState & { error?: string };
        if (!response.ok) throw new Error(data.error || "Oda bulunamadı.");
        setRoomState(data);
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
    },
    [session],
  );

  useEffect(() => {
    if (!session) return;
    void loadRoom();
    const timer = window.setInterval(() => void loadRoom(true), 1800);
    return () => window.clearInterval(timer);
  }, [loadRoom, session]);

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

    quickStartedAt.current = Date.now();
    quickSubmittedRound.current = null;
    setQuickSeconds(5);
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - quickStartedAt.current;
      const remaining = Math.max(0, 5 - Math.floor(elapsed / 1000));
      setQuickSeconds(remaining);
      if (elapsed >= 5000) {
        window.clearInterval(timer);
        void submitAnswer("Süre doldu", 5000);
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [
    roomState?.round?.hasResponded,
    roomState?.round?.id,
    roomState?.round?.revealed,
    roomState?.round?.type,
  ]);

  function persistSession(next: Session) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.history.replaceState({}, "", `?oda=${next.code}`);
    setFinalDismissed(false);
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
        }),
      });
      const data = (await response.json()) as Session & { error?: string };
      if (!response.ok) throw new Error(data.error || "Oda oluşturulamadı.");
      persistSession(data);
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
      const data = (await response.json()) as Session & { error?: string };
      if (!response.ok) throw new Error(data.error || "Odaya girilemedi.");
      persistSession(data);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Odaya girilemedi.");
    } finally {
      setBusy(false);
    }
  }

  function chooseMood(mood: GameMood) {
    setGameMood(mood);
    setSelectedModes([...MOOD_MODE_DEFAULTS[mood]]);
    setError("");
  }

  function toggleSelectedMode(mode: GameMode) {
    if (selectedModes.includes(mode) && selectedModes.length === 1) {
      setError("Oyun havuzunda en az bir oyun kalmalı.");
      return;
    }
    setError("");
    setSelectedModes(
      selectedModes.includes(mode)
        ? selectedModes.filter((item) => item !== mode)
        : [...selectedModes, mode],
    );
  }

  async function startRound(mode?: GameMode) {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/rooms/${session.code}/round`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ playerId: session.playerId, mode }),
      });
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Yeni tur açılamadı.");
      await loadRoom();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Yeni tur açılamadı.");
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
    const answerElapsed =
      activeRound.type === "bes_saniye"
        ? Math.min(
            5000,
            Math.max(
              0,
              elapsedMs ?? Date.now() - quickStartedAt.current,
            ),
          )
        : undefined;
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
      const data = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(data.error || "Cevap gönderilemedi.");
      setAnswer("");
      await loadRoom();
    } catch (caught) {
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

  async function shareRoom() {
    if (!roomState) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?oda=${roomState.room.code}`;
    const text = `Aramızda'daki odamıza gel: ${roomState.room.code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Aramızda", text, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(`${text}\n${shareUrl}`);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch {
      setNotice("Paylaşım kapatıldı; oda kodunu elle gönderebilirsin.");
    }
  }

  async function openHistory() {
    if (!session) return;
    setHistoryOpen(true);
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
    window.localStorage.removeItem(STORAGE_KEY);
    window.history.replaceState({}, "", window.location.pathname);
    setSession(null);
    setRoomState(null);
    setView("welcome");
    setFinalDismissed(false);
    setHistoryOpen(false);
    setHistoryState(null);
    setError("");
    setNotice("");
  }

  function continueAfterFinal() {
    setFinalDismissed(true);
    void startRound();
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
          <a className="brand" href="#" aria-label="Aramızda ana sayfa">
            aramızda<span>.</span>
          </a>
          <span className="distance-pill">
            <i /> iki kalp, tek oda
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
            <em>Aramızda değil.</em>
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
              <fieldset className="play-style-selector">
                <legend>Nasıl oynayalım?</legend>
                <div role="group" aria-label="Oyun biçimi">
                  <button
                    type="button"
                    className={playStyle === "sakin" ? "selected" : ""}
                    aria-pressed={playStyle === "sakin"}
                    onClick={() => setPlayStyle("sakin")}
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
                    onClick={() => setPlayStyle("rekabetci")}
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
                <div className="mode-pool-heading">
                  <legend>Hangi oyunlar sıraya girsin?</legend>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedModes(MODES.map((mode) => mode.id));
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
                    return (
                      <button
                        type="button"
                        key={mode.id}
                        className={selected ? `selected ${mode.tone}` : ""}
                        aria-pressed={selected}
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
                    {selectedModes.length}/{MODES.length} oyun seçili.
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
                      onClick={() => setRoundGoal(option.value)}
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

          {error && <p className="form-error">{error}</p>}
        </section>

        <section className="feature-strip" aria-label="Oyun özellikleri">
          <div>
            <span>11</span>
            <p>farklı oyun modu</p>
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
  const activeMood =
    MOODS.find((mood) => mood.id === roomState.room.mood) ?? MOODS[0];
  const revealCopy = round?.revealed ? getRevealCopy(round) : null;

  return (
    <main className="game-shell">
      <div className="noise" />
      <header className="game-header">
        <a className="brand" href="#" onClick={(event) => event.preventDefault()}>
          aramızda<span>.</span>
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
          {notice && <p className="soft-notice">{notice}</p>}
          <div className="waiting-orbit" aria-hidden="true">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <span>♥</span>
          </div>
        </section>
      ) : roomState.room.finalUnlocked &&
        !finalDismissed &&
        round?.revealed ? (
        <FinalReveal
          message={roomState.room.finalMessage || ""}
          names={roomState.players.map((player) => player.name)}
          scores={roomState.scoreboard}
          competitive={roomState.room.playStyle === "rekabetci"}
          onContinue={continueAfterFinal}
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
            {round.type === "bes_saniye" && (
              <div
                className={`quick-countdown ${quickSeconds <= 2 ? "urgent" : ""}`}
                aria-label={`${quickSeconds} saniye kaldı`}
              >
                <span>{quickSeconds}</span>
                <p>saniye içinde ilk aklına geleni yaz</p>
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
            ) : round.inputType === "choice" ||
              round.inputType === "players" ? (
              <div className="choice-grid">
                {round.options.map((option, index) => (
                  <button
                    key={option}
                    disabled={busy}
                    onClick={() => void submitAnswer(option)}
                  >
                    <small>{String.fromCharCode(65 + index)}</small>
                    <span>{option}</span>
                  </button>
                ))}
              </div>
            ) : round.inputType === "done" ? (
              <div className="task-action">
                <p>Görevi tamamlayın; sonra ikiniz de aşağıdaki düğmeye dokunun.</p>
                <button
                  className="primary-button full"
                  disabled={busy}
                  onClick={() => void submitAnswer("Tamamladım ✦")}
                >
                  Tamamladım <span>✓</span>
                </button>
              </div>
            ) : (
              <div className="text-answer">
                <textarea
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  placeholder={
                    round.type === "bes_saniye"
                      ? "Hemen yaz…"
                      : "İçinden geldiği gibi yaz…"
                  }
                  rows={round.type === "bes_saniye" ? 3 : 5}
                  maxLength={round.type === "bes_saniye" ? 100 : 500}
                />
                <div className="answer-footer">
                  <small>
                    {answer.length}/{round.type === "bes_saniye" ? 100 : 500}
                  </small>
                  <button
                    className="primary-button"
                    disabled={busy || !answer.trim()}
                    onClick={() => void submitAnswer()}
                  >
                    {round.type === "bes_saniye"
                      ? "Hemen gönder"
                      : "Cevabı kilitle"}{" "}
                    <span>→</span>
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
          {roomState.room.playStyle === "rekabetci" && (
            <RoundPoints
              scores={roomState.scoreboard}
              pointsAwarded={round.pointsAwarded}
            />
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
            Oyun türünü biz seçelim <span>{notice === "modes" ? "↑" : "↓"}</span>
          </button>
          {notice === "modes" && (
            <ModePicker
              onSelect={startRound}
              disabled={busy}
              allowedModes={roomState.room.modePool}
              compact
            />
          )}
        </section>
      ) : roomState.room.finalUnlocked && !round ? (
        <FinalReveal
          message={roomState.room.finalMessage || ""}
          names={roomState.players.map((player) => player.name)}
          scores={roomState.scoreboard}
          competitive={roomState.room.playStyle === "rekabetci"}
          onContinue={continueAfterFinal}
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
                  : "İlk ortak anınız burada birikecek"}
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

function getRevealCopy(round: ActiveRound) {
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
    return {
      kicker: "SÜRE DOLDU",
      title: "Aklınıza ilk gelenler burada.",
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

function Scoreboard({
  scores,
}: {
  scores: RoomState["scoreboard"];
}) {
  return (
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

function FinalReveal({
  message,
  names,
  scores,
  competitive,
  onContinue,
  busy,
  compact = false,
}: {
  message: string;
  names: string[];
  scores: RoomState["scoreboard"];
  competitive: boolean;
  onContinue: () => void;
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
      <blockquote>{message}</blockquote>
      <div className="final-line" />
      <p>Mesafe ölçülür. Sevgi ölçülmez.</p>
      {!compact && (
        <button className="primary-button" disabled={busy} onClick={onContinue}>
          Oynamaya devam et <span>∞</span>
        </button>
      )}
    </section>
  );
}
