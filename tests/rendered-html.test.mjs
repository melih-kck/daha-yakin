import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

test("ships the complete Daha Yakın experience instead of the starter", async () => {
  const [page, layout, styles, packageJson, faviconIco, favicon, manifest] =
    await Promise.all([
      readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/globals.css", import.meta.url), "utf8"),
      readFile(new URL("../package.json", import.meta.url), "utf8"),
      readFile(new URL("../public/favicon.ico", import.meta.url)),
      readFile(new URL("../public/favicon.svg", import.meta.url), "utf8"),
      readFile(
        new URL("../public/manifest.webmanifest", import.meta.url),
        "utf8",
      ),
    ]);

  assert.match(page, /Arada mesafe var\./);
  assert.match(page, /Finalde açılacak gizli mesaj/);
  assert.match(page, /Kaldığım yerden devam et/);
  assert.match(page, /Kendi özel paketinizi hazırlayın/);
  assert.match(page, /İki ayrı telefondan aynı odaya bağlanın/);
  assert.doesNotMatch(page, /SkeletonPreview|codex-preview/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);
  assert.match(layout, /favicon\.svg/);
  assert.match(layout, /favicon-32x32\.png/);
  assert.match(layout, /manifest\.webmanifest/);
  assert.doesNotMatch(layout, /next\/font/);
  assert.match(styles, /\/fonts\/fraunces-latin-ext\.woff2/);
  assert.match(styles, /\/fonts\/manrope-latin-ext\.woff2/);
  assert.equal(faviconIco.readUInt16LE(2), 1);
  assert.equal(faviconIco.readUInt16LE(4), 1);
  assert.equal(faviconIco.subarray(22, 30).toString("hex"), "89504e470d0a1a0a");
  assert.match(favicon, /#FF7266/);
  assert.match(manifest, /"display": "standalone"/);

  await assert.rejects(access(new URL("app/_sites-preview", projectRoot)));
});

test("keeps custom cards and resume access in durable room storage", async () => {
  const [schema, store, createRoute, cardsRoute, resumeRoute, migration] =
    await Promise.all([
      readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
      readFile(new URL("../db/room-store.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/rooms/route.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../app/api/rooms/[code]/cards/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../app/api/rooms/[code]/resume/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../drizzle/0005_complex_jack_flag.sql", import.meta.url),
        "utf8",
      ),
    ]);

  assert.match(schema, /export const customCards/);
  assert.match(schema, /resumeToken: text\("resume_token"\)/);
  assert.match(store, /CREATE TABLE IF NOT EXISTS custom_cards/);
  assert.match(store, /customPack:/);
  assert.match(createRoute, /customPackName/);
  assert.match(createRoute, /customCards/);
  assert.match(cardsRoute, /INSERT INTO custom_cards/);
  assert.match(cardsRoute, /mode_pool = \?/);
  assert.match(resumeRoute, /WHERE room_id = \? AND resume_token = \?/);
  assert.match(migration, /CREATE TABLE `custom_cards`/);
  assert.match(migration, /ADD `resume_token` text/);
});

test("uses curated tap choices for every five-second card", async () => {
  const [bank, page] = await Promise.all([
    readFile(new URL("../lib/game-bank.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
  ]);
  const quickSection = bank.slice(
    bank.indexOf("bes_saniye: ["),
    bank.indexOf("quiz: ["),
  );

  assert.match(bank, /const quick = \(prompt: string, options: string\[\]\)/);
  assert.match(bank, /options\.length < 2/);
  assert.match(bank, /options\.length > 3/);
  assert.match(bank, /return choice\(\s*"bes_saniye"/);
  assert.ok(
    (quickSection.match(/\bquick\(/g) ?? []).length >= 30,
    "expected at least 30 curated quick-choice cards",
  );
  assert.doesNotMatch(quickSection, /yaz\.|tek kelimeyle yaz|emoji yaz/i);
  assert.match(page, /saniye içinde seçeneğine dokun/);
  assert.match(page, /quick-choice-grid/);
});

test("ships the four synchronized long-distance games", async () => {
  const [gameBank, page, roomStore, respondRoute] = await Promise.all([
    readFile(new URL("../lib/game-bank.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../db/room-store.ts", import.meta.url), "utf8"),
    readFile(
      new URL("../app/api/rooms/[code]/respond/route.ts", import.meta.url),
      "utf8",
    ),
  ]);

  for (const mode of [
    "ciz_tahmin",
    "yasak_kelime",
    "siralama",
    "gizli_gorev",
  ]) {
    assert.match(gameBank, new RegExp(`${mode}: \\[`));
    assert.match(page, new RegExp(`id: "${mode}"`));
  }

  assert.match(page, /function DrawingBoard/);
  assert.match(page, /function DrawingPreview/);
  assert.match(page, /function RankingEditor/);
  assert.match(page, /HEDEF KELİME/);
  assert.match(roomStore, /drawingData/);
  assert.match(roomStore, /forbiddenWords/);
  assert.match(roomStore, /rankingSimilarity/);
  assert.match(roomStore, /secretTasks/);
  assert.match(respondRoute, /invalid drawing/);
  assert.match(respondRoute, /invalid ranking/);
});

test("ships the synchronized word-chain and memory games", async () => {
  const [gameBank, page, roundRoute, respondRoute, chainRoute, migration] =
    await Promise.all([
    readFile(new URL("../lib/game-bank.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(
      new URL("../app/api/rooms/[code]/round/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/api/rooms/[code]/respond/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/api/rooms/[code]/chain/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../drizzle/0008_sweet_grey_gargoyle.sql", import.meta.url),
      "utf8",
    ),
  ]);

  for (const mode of ["kelime_zinciri", "hafiza"]) {
    assert.match(gameBank, new RegExp(`${mode}: \\[`));
    assert.match(page, new RegExp(`id: "${mode}"`));
  }
  assert.match(page, /function WordChainDuel/);
  assert.match(page, /function MemoryGame/);
  assert.match(page, /MAÇ SONU ÖDÜLLERİ/);
  assert.match(page, /function WordChainTimeline/);
  assert.match(roundRoute, /mode === "hafiza"/);
  assert.match(respondRoute, /Kelime zinciri hamleleri sırayla gönderilmeli/);
  assert.match(respondRoute, /parseMemoryResult/);
  assert.match(chainRoute, /word_chain_entries/);
  assert.match(chainRoute, /sequenceNo/);
  assert.match(chainRoute, /isValidWordChainAnswer/);
  assert.doesNotMatch(chainRoute, /entries\.length >= 4/);
  assert.doesNotMatch(chainRoute, /updatedEntries\.length === 4/);
  assert.match(chainRoute, /entry\.timed_out/);
  assert.match(page, /süresi ilk dolan elenir/);
  assert.match(migration, /CREATE TABLE `word_chain_entries`/);
});

test("ships ready-made night packs and synchronized match jokers", async () => {
  const [nightPacks, jokers, page, store, jokerRoute, migration] =
    await Promise.all([
      readFile(new URL("../lib/night-packs.ts", import.meta.url), "utf8"),
      readFile(new URL("../lib/jokers.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../db/room-store.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../app/api/rooms/[code]/joker/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../drizzle/0007_condemned_talkback.sql", import.meta.url),
        "utf8",
      ),
    ]);

  for (const packId of [
    "mini",
    "romantik",
    "kahkaha",
    "arena",
    "derin",
    "surpriz",
  ]) {
    assert.match(nightPacks, new RegExp(`id: "${packId}"`));
  }
  for (const jokerType of [
    "double_points",
    "answer_guess",
    "extra_time",
    "change_game",
    "rematch",
  ]) {
    assert.match(jokers, new RegExp(`"${jokerType}"`));
  }
  assert.match(jokerRoute, /isJokerType/);
  assert.match(jokerRoute, /INSERT INTO joker_uses/);
  assert.match(page, /Hazır Gece Paketleri/);
  assert.match(page, /function JokerTray/);
  assert.match(page, /function RematchJoker/);
  assert.match(store, /CREATE TABLE IF NOT EXISTS joker_uses/);
  assert.match(store, /pendingRematch/);
  assert.match(migration, /CREATE TABLE `joker_uses`/);
  assert.match(migration, /ADD `night_pack`/);
  assert.match(migration, /ADD `pending_rematch_mode`/);
});

test("ends each game at the goal and gives mode control to the host", async () => {
  const [page, store, roundRoute, newGameRoute, migration] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../db/room-store.ts", import.meta.url), "utf8"),
    readFile(
      new URL("../app/api/rooms/[code]/round/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../app/api/rooms/[code]/new-game/route.ts", import.meta.url),
      "utf8",
    ),
    readFile(
      new URL("../drizzle/0006_chilly_stature.sql", import.meta.url),
      "utf8",
    ),
  ]);

  assert.match(page, /Yeni oyun başlat/);
  assert.match(page, /Odadan çık/);
  assert.match(page, /Oda sahibi sıradaki oyunu seçiyor/);
  assert.match(page, /session\.playerId !== roomState\.room\.hostPlayerId/);
  assert.doesNotMatch(page, /continueAfterFinal|finalDismissed/);
  assert.match(roundRoute, /payload\.playerId !== room\.host_player_id/);
  assert.match(roundRoute, /namesAreUnique/);
  assert.match(roundRoute, /Oda sahibi/);
  assert.match(roundRoute, /Partner/);
  assert.match(roundRoute, /Bu oyun tamamlandı/);
  assert.match(newGameRoute, /Yeni oyunu yalnızca oda sahibi başlatabilir/);
  assert.match(newGameRoute, /SET current_round_id = NULL/);
  assert.match(newGameRoute, /game_start_round = \?/);
  assert.match(store, /r\.round_number >= \?/);
  assert.match(store, /activeRound\.round_number - gameStartRound \+ 1/);
  assert.match(migration, /ADD `game_start_round`/);
});

test("keeps room transitions fast on both phones", async () => {
  const [page, store, createRoute, joinRoute, roundRoute, respondRoute] =
    await Promise.all([
      readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../db/room-store.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/rooms/route.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../app/api/rooms/[code]/join/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../app/api/rooms/[code]/round/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(
        new URL("../app/api/rooms/[code]/respond/route.ts", import.meta.url),
        "utf8",
      ),
    ]);

  assert.match(store, /let schemaReady: Promise<void> \| null = null/);
  assert.match(store, /verifyOrInitializeSchema/);
  assert.match(store, /const batchResults = await db\.batch\(statements\)/);
  assert.doesNotMatch(
    store,
    /UPDATE players SET last_seen_at = CURRENT_TIMESTAMP/,
  );
  assert.match(page, /const FAST_POLL_MS = 450/);
  assert.match(page, /const ACTIVE_POLL_MS = 1400/);
  assert.match(page, /ROOM_SNAPSHOT_KEY/);
  assert.match(page, /acceptRoomState/);
  assert.doesNotMatch(page, /setInterval\(\(\) => void loadRoom\(true\), 1800\)/);
  for (const route of [createRoute, joinRoute]) {
    assert.match(route, /getRoomState/);
    assert.match(route, /state/);
  }
  assert.match(roundRoute, /json_group_array/);
  assert.match(roundRoute, /buildUnansweredRound/);
  assert.match(roundRoute, /\{ roundId: insert\.id, round \}/);
  assert.doesNotMatch(roundRoute, /getRoomStateForRoom/);
  assert.match(respondRoute, /AS has_extra_time/);
  assert.match(respondRoute, /return Response\.json\(\{ ok: true \}\)/);
  assert.doesNotMatch(respondRoute, /getRoomStateForRoom/);
  assert.match(page, /else if \(data\.round\)/);
});

test("scores every competitive round with consistent rules", async () => {
  const { calculateScores, calculateMatchAwards } = await import(
    "../lib/scoring.ts"
  );
  const players = [{ id: "p1" }, { id: "p2" }];
  const row = (
    roundId,
    responseId,
    type,
    playerId,
    answer,
    extras = {},
  ) => ({
    round_id: roundId,
    response_id: responseId,
    type,
    input_type: "text",
    options_json: "[]",
    target_player_id: null,
    player_id: playerId,
    answer,
    elapsed_ms: null,
    ...extras,
  });

  const participation = calculateScores(players, [
    row(1, 1, "sohbet", "p1", "Cevap 1"),
    row(1, 2, "sohbet", "p2", "Cevap 2"),
    row(2, 3, "ani", "p1", "Anı 1"),
    row(2, 4, "ani", "p2", "Anı 2"),
    row(3, 5, "emoji", "p1", "♥"),
    row(3, 6, "emoji", "p2", "☺"),
    row(4, 7, "ozel", "p1", "Özel 1"),
    row(4, 8, "ozel", "p2", "Özel 2"),
  ]);
  assert.equal(participation.scores.get("p1"), 4);
  assert.equal(participation.scores.get("p2"), 4);

  const speed = calculateScores(players, [
    row(10, 10, "bes_saniye", "p1", "A", {
      input_type: "choice",
      elapsed_ms: 900,
    }),
    row(10, 11, "bes_saniye", "p2", "B", {
      input_type: "choice",
      elapsed_ms: 1700,
    }),
    row(11, 12, "bes_saniye", "p1", "Süre doldu", {
      input_type: "choice",
      elapsed_ms: 5000,
    }),
    row(11, 13, "bes_saniye", "p2", "A", {
      input_type: "choice",
      elapsed_ms: 1200,
    }),
  ]);
  assert.deepEqual(speed.byRound.get(10), { p1: 2, p2: 1 });
  assert.deepEqual(speed.byRound.get(11), { p2: 2 });

  const skillRows = [
    row(20, 20, "tahmin", "p1", "Sahil", {
      input_type: "choice",
      target_player_id: "p1",
    }),
    row(20, 21, "tahmin", "p2", "Sahil", {
      input_type: "choice",
      target_player_id: "p1",
    }),
    row(21, 22, "ciz_tahmin", "p2", "[[0,0],[1,1]]", {
      input_type: "drawing",
      options_json: '["Kalp"]',
      target_player_id: "p2",
    }),
    row(21, 23, "ciz_tahmin", "p1", "kalp!", {
      input_type: "drawing",
      options_json: '["Kalp"]',
      target_player_id: "p2",
    }),
    row(22, 24, "siralama", "p1", '["A","B","C","D"]', {
      input_type: "ranking",
      options_json: '["A","B","C","D"]',
    }),
    row(22, 25, "siralama", "p2", '["A","B","C","D"]', {
      input_type: "ranking",
      options_json: '["A","B","C","D"]',
    }),
    row(23, 27, "gizli_gorev", "p1", "Bitti", {
      input_type: "secret_task",
    }),
    row(23, 26, "gizli_gorev", "p2", "Bitti", {
      input_type: "secret_task",
    }),
  ];
  const skillRounds = calculateScores(players, skillRows, [], [
    {
      round_id: 23,
      target_player_id: "p1",
      success: 0,
    },
    {
      round_id: 23,
      target_player_id: "p2",
      success: 1,
    },
  ]);
  assert.deepEqual(skillRounds.byRound.get(20), { p2: 2 });
  assert.deepEqual(skillRounds.byRound.get(21), { p1: 2, p2: 2 });
  assert.deepEqual(skillRounds.byRound.get(22), { p1: 2, p2: 2 });
  assert.deepEqual(skillRounds.byRound.get(23), { p1: 1, p2: 2 });

  const miniGames = [
    row(30, 30, "kelime_zinciri", "p1", '{"words":["insan","nar"],"timeouts":0,"totalElapsedMs":2300}', {
      input_type: "word_chain",
      elapsed_ms: 2300,
    }),
    row(30, 31, "kelime_zinciri", "p2", '{"words":["inci"],"timeouts":1,"totalElapsedMs":11500}', {
      input_type: "word_chain",
      elapsed_ms: 11500,
    }),
    row(32, 34, "hafiza", "p1", '{"moves":5,"pairs":4}', {
      input_type: "memory",
      elapsed_ms: 2200,
    }),
    row(32, 35, "hafiza", "p2", '{"moves":7,"pairs":4}', {
      input_type: "memory",
      elapsed_ms: 3400,
    }),
    row(33, 36, "hafiza", "p1", '{"moves":3,"pairs":4,"timedOut":true}', {
      input_type: "memory",
      elapsed_ms: 60_000,
    }),
    row(33, 37, "hafiza", "p2", '{"moves":6,"pairs":4}', {
      input_type: "memory",
      elapsed_ms: 8_000,
    }),
  ];
  const miniGameScores = calculateScores(players, miniGames);
  assert.deepEqual(miniGameScores.byRound.get(30), { p1: 4, p2: 1 });
  assert.deepEqual(miniGameScores.byRound.get(32), { p1: 2, p2: 1 });
  assert.deepEqual(miniGameScores.byRound.get(33), { p2: 2 });
  assert.deepEqual(
    calculateMatchAwards(players, miniGames).map((award) => award.title),
    ["Kelime Ustası", "Hafıza Şampiyonu"],
  );

  const jokerRows = [
    row(40, 40, "sohbet", "p1", "Bir cevap"),
    row(40, 41, "sohbet", "p2", "Başka cevap"),
    row(41, 42, "uyum", "p1", "A", { input_type: "choice" }),
    row(41, 43, "uyum", "p2", "B", { input_type: "choice" }),
    row(42, 44, "bes_saniye", "p1", "A", {
      input_type: "choice",
      elapsed_ms: 8_000,
    }),
    row(42, 45, "bes_saniye", "p2", "Süre doldu", {
      input_type: "choice",
      elapsed_ms: 5_000,
    }),
  ];
  const jokerScores = calculateScores(players, jokerRows, [
    {
      player_id: "p1",
      joker_type: "double_points",
      round_id: 40,
      payload_json: "{}",
    },
    {
      player_id: "p1",
      joker_type: "answer_guess",
      round_id: 41,
      payload_json: '{"prediction":"B"}',
    },
    {
      player_id: "p1",
      joker_type: "extra_time",
      round_id: 42,
      payload_json: "{}",
    },
  ]);
  assert.deepEqual(jokerScores.byRound.get(40), { p1: 2, p2: 1 });
  assert.deepEqual(jokerScores.byRound.get(41), { p1: 2 });
  assert.deepEqual(jokerScores.byRound.get(42), { p1: 2 });
});

test("validates Turkish word chains and memory results", async () => {
  const {
    formatMemoryAnswer,
    isCloseGuess,
    isValidWordChainAnswer,
    parseMemoryAnswer,
    parseMemoryResult,
    parseWordChainResult,
    wordChainLetter,
  } = await import("../lib/mini-games.ts");

  assert.equal(wordChainLetter("Sevgi"), "i");
  assert.equal(isValidWordChainAnswer("Sevgi", "insan"), true);
  assert.equal(isValidWordChainAnswer("Sevgi", "Sevgi"), false);
  assert.equal(isValidWordChainAnswer("Sevgi", "kalp"), false);
  assert.equal(isValidWordChainAnswer("Sevgi", "iki kelime"), false);
  assert.equal(parseMemoryAnswer('{"moves":7}'), 7);
  assert.equal(parseMemoryAnswer('{"moves":3}'), null);
  assert.deepEqual(parseMemoryResult('{"moves":8,"pairs":5}'), {
    moves: 8,
    pairs: 5,
    timedOut: false,
  });
  assert.equal(
    formatMemoryAnswer('{"moves":7}'),
    "4 çifti 7 hamlede tamamladı",
  );
  assert.equal(
    formatMemoryAnswer('{"moves":3,"pairs":5,"timedOut":true}'),
    "Süre doldu · 3 hamle",
  );
  assert.deepEqual(
    parseWordChainResult(
      '{"words":["insan","nar","renk","kalp","papatya"],"timeouts":0,"totalElapsedMs":8200}',
    ),
    {
      words: ["insan", "nar", "renk", "kalp", "papatya"],
      timeouts: 0,
      totalElapsedMs: 8200,
    },
  );
  assert.deepEqual(
    parseWordChainResult(
      '{"words":[],"timeouts":1,"totalElapsedMs":10000}',
    ),
    { words: [], timeouts: 1, totalElapsedMs: 10000 },
  );
  assert.equal(isCloseGuess("Gün batımı", "gün batım"), true);
  assert.equal(isCloseGuess("Kahve", "kahv"), true);
  assert.equal(isCloseGuess("Kalp", "kulp"), false);
  assert.equal(isCloseGuess("Kalp", "telefon"), false);
});

test("prevents card repeats with prompt and option fingerprints", async () => {
  const { chooseCard, GAME_BANK } = await import("../lib/game-bank.ts");
  for (const [mode, cards] of Object.entries(GAME_BANK)) {
    if (mode !== "ozel") {
      assert.ok(cards.length >= 18, `${mode} needs at least 18 cards`);
    }
  }
  for (const mode of [
    "ciz_tahmin",
    "yasak_kelime",
    "gizli_gorev",
    "kelime_zinciri",
    "hafiza",
  ]) {
    const fingerprints = GAME_BANK[mode].map(
      (card) => `${card.prompt}\u0000${JSON.stringify(card.options ?? [])}`,
    );
    assert.equal(
      new Set(fingerprints).size,
      fingerprints.length,
      `${mode} contains a duplicate card`,
    );
    const used = [];
    const seen = new Set();
    for (let index = 0; index < GAME_BANK[mode].length; index += 1) {
      const card = chooseCard(mode, used, "karisik");
      const fingerprint = `${card.prompt}\u0000${JSON.stringify(card.options ?? [])}`;
      assert.equal(seen.has(fingerprint), false, `${mode} repeated too early`);
      seen.add(fingerprint);
      used.push({
        prompt: card.prompt,
        optionsJson: JSON.stringify(card.options ?? []),
      });
    }
  }
  const originalRandom = Math.random;
  Math.random = () => 0;
  try {
    const firstMemory = chooseCard("hafiza", [], "karisik");
    const shuffledMemory = [...(firstMemory.options ?? [])].reverse();
    const nextMemory = chooseCard(
      "hafiza",
      [
        {
          prompt: firstMemory.prompt,
          optionsJson: JSON.stringify(shuffledMemory),
        },
      ],
      "karisik",
    );
    assert.notEqual(nextMemory.prompt, firstMemory.prompt);
  } finally {
    Math.random = originalRandom;
  }
});

test("locks submitted answers and rejects invalid competitive choices", async () => {
  const respondRoute = await readFile(
    new URL("../app/api/rooms/[code]/respond/route.ts", import.meta.url),
    "utf8",
  );

  assert.match(respondRoute, /Bu cevap turun geçerli seçeneklerinden biri değil/);
  assert.match(respondRoute, /Cevabın kilitlendi; bu turda değiştirilemez/);
  assert.match(respondRoute, /ON CONFLICT\(round_id, player_id\) DO UPDATE/);
  assert.match(respondRoute, /SET answer = responses\.answer/);
});

test("ships privacy, retention, health and anonymous usage controls", async () => {
  const [page, privacyPage, store, schema, roomRoute, healthRoute, statsRoute] =
    await Promise.all([
      readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../app/gizlilik/page.tsx", import.meta.url), "utf8"),
      readFile(new URL("../db/room-store.ts", import.meta.url), "utf8"),
      readFile(new URL("../db/schema.ts", import.meta.url), "utf8"),
      readFile(
        new URL("../app/api/rooms/[code]/route.ts", import.meta.url),
        "utf8",
      ),
      readFile(new URL("../app/api/health/route.ts", import.meta.url), "utf8"),
      readFile(new URL("../app/api/stats/route.ts", import.meta.url), "utf8"),
    ]);

  assert.match(page, /gizlilik ve kullanım bilgilerini/);
  assert.match(page, /Odayı ve tüm verileri kalıcı olarak sil/);
  assert.match(privacyPage, /30 gün/);
  assert.match(privacyPage, /Anonim kullanım ölçümleri/);
  assert.match(store, /const ROOM_RETENTION_DAYS = 30/);
  assert.match(store, /export async function deleteRoomData/);
  assert.match(schema, /export const usageMetrics/);
  assert.match(roomRoute, /export async function DELETE/);
  assert.match(roomRoute, /resumeToken/);
  assert.match(healthRoute, /status: result\?\.ok === 1 \? "healthy"/);
  assert.match(statsRoute, /No room codes, names, answers or device identifiers/);
});
