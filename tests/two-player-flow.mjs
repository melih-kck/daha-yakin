import assert from "node:assert/strict";

const baseUrl =
  process.env.DAHA_YAKIN_TEST_URL ??
  process.env.ARAMIZDA_TEST_URL ??
  "http://localhost:4187";

async function request(path, init) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const data = await response.json();
  return { status: response.status, ok: response.ok, data };
}

async function post(path, payload, expectedStatus = 200) {
  const result = await request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  assert.equal(
    result.status,
    expectedStatus,
    `${path}: ${result.data.error ?? result.status}`,
  );
  return result.data;
}

async function createPair(mode, finalGoal = 4) {
  const created = await post(
    "/api/rooms",
    {
      name: "Melih",
      finalMessage: "İyi ki biziz.",
      finalGoal,
      mood: "karisik",
      modePool: [mode],
      playStyle: "rekabetci",
      nightPack: "ozel",
    },
    201,
  );
  const joined = await post(
    `/api/rooms/${created.code}/join`,
    { name: "Aysel" },
    201,
  );
  return {
    code: created.code,
    hostId: created.playerId,
    guestId: joined.playerId,
    hostResumeToken: created.resumeToken,
  };
}

async function startRound(pair, mode) {
  return post(
    `/api/rooms/${pair.code}/round`,
    { playerId: pair.hostId, mode },
    201,
  );
}

async function respond(pair, playerId, roundId, answer, elapsedMs) {
  return post(`/api/rooms/${pair.code}/respond`, {
    playerId,
    roundId,
    answer,
    elapsedMs,
  });
}

async function state(pair, playerId = pair.hostId) {
  const result = await request(
    `/api/rooms/${pair.code}?playerId=${encodeURIComponent(playerId)}`,
  );
  assert.equal(result.status, 200, result.data.error);
  return result.data;
}

function scoresById(roomState) {
  return Object.fromEntries(
    roomState.scoreboard.map((entry) => [entry.playerId, entry.score]),
  );
}

async function testPresenterMode(mode) {
  const pair = await createPair(mode);
  const started = await startRound(pair, mode);
  const round = started.round;
  assert.equal(round.targetPlayerId, pair.hostId);
  assert.ok(round.solution);
  await respond(
    pair,
    pair.hostId,
    round.id,
    mode === "ciz_tahmin"
      ? JSON.stringify([[[0, 0], [500, 500]]])
      : "Kelimeyi anlattım",
    1_200,
  );
  const guestState = await state(pair, pair.guestId);
  assert.equal(guestState.round.inputType, "guess");
  await respond(pair, pair.guestId, round.id, round.solution);
  const revealed = await state(pair);
  assert.equal(revealed.round.revealed, true);
  assert.equal(revealed.round.matched, true);
  assert.deepEqual(scoresById(revealed), {
    [pair.hostId]: 2,
    [pair.guestId]: 2,
  });
}

async function testSecretTask() {
  const pair = await createPair("gizli_gorev");
  const started = await startRound(pair, "gizli_gorev");
  await respond(pair, pair.hostId, started.round.id, "Tamamladım");
  await respond(pair, pair.guestId, started.round.id, "Tamamladım");
  const beforeReview = await state(pair);
  assert.equal(beforeReview.round.revealed, true);
  assert.equal(beforeReview.round.taskReview.completed, false);
  assert.equal(beforeReview.room.completedRounds, 0);
  const blocked = await request(`/api/rooms/${pair.code}/round`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      playerId: pair.hostId,
      mode: "gizli_gorev",
    }),
  });
  assert.equal(blocked.status, 409);

  await post(`/api/rooms/${pair.code}/review`, {
    playerId: pair.hostId,
    roundId: started.round.id,
    success: true,
  });
  await post(`/api/rooms/${pair.code}/review`, {
    playerId: pair.guestId,
    roundId: started.round.id,
    success: true,
  });
  const completed = await state(pair);
  assert.equal(completed.round.taskReview.completed, true);
  assert.equal(completed.room.completedRounds, 1);
  assert.deepEqual(scoresById(completed), {
    [pair.hostId]: 2,
    [pair.guestId]: 2,
  });
}

const wordsByLetter = {
  a: ["ayna", "armut", "araba"],
  b: ["bal", "bulut", "bahar"],
  c: ["cam", "ceviz", "cuma"],
  ç: ["çay", "çiçek", "çanta"],
  d: ["dal", "deniz", "dost"],
  e: ["el", "ekmek", "elma"],
  f: ["fil", "fener", "fıstık"],
  g: ["gül", "gece", "güneş"],
  h: ["hava", "hayal", "huzur"],
  ı: ["ışık", "ırmak", "ıhlamur"],
  i: ["insan", "inci", "ipek"],
  j: ["jale", "jilet", "jeton"],
  k: ["kalp", "kitap", "köprü"],
  l: ["lale", "limon", "lamba"],
  m: ["masa", "mutlu", "mektup"],
  n: ["nar", "nehir", "nota"],
  o: ["okul", "orman", "oyun"],
  ö: ["ördek", "özlem", "öykü"],
  p: ["para", "papatya", "pencere"],
  r: ["renk", "rüya", "resim"],
  s: ["sevgi", "sahil", "sabah"],
  ş: ["şarkı", "şehir", "şeker"],
  t: ["tatil", "toprak", "telefon"],
  u: ["umut", "uyku", "uzak"],
  ü: ["üzüm", "ülke", "ümit"],
  v: ["vapur", "vadi", "veda"],
  y: ["yol", "yıldız", "yaz"],
  z: ["zaman", "zeytin", "zarif"],
};

function nextWord(seed, used) {
  const letter = [...seed.toLocaleLowerCase("tr-TR")].at(-1);
  const candidate = (wordsByLetter[letter] ?? []).find(
    (word) => !used.has(word),
  );
  assert.ok(candidate, `No test word for ${letter}`);
  used.add(candidate);
  return candidate;
}

async function testWordChain() {
  const pair = await createPair("kelime_zinciri");
  const started = await startRound(pair, "kelime_zinciri");
  let roomState = await state(pair);
  const used = new Set();
  for (let turn = 0; turn < 6; turn += 1) {
    const chain = roomState.round.wordChain;
    const playerId = chain.nextPlayerId;
    assert.equal(
      playerId,
      turn % 2 === 0 ? pair.hostId : pair.guestId,
    );
    const word = nextWord(chain.currentSeed, used);
    const result = await post(`/api/rooms/${pair.code}/chain`, {
      playerId,
      roundId: started.round.id,
      word,
      elapsedMs: 900 + turn * 100,
    });
    roomState = result.state;
    if (turn === 3) {
      assert.equal(roomState.round.revealed, false);
      assert.equal(roomState.round.wordChain.completed, false);
      assert.equal(roomState.round.wordChain.entries.length, 4);
      assert.equal(roomState.round.wordChain.nextPlayerId, pair.hostId);
    }
  }
  assert.equal(roomState.round.revealed, false);
  assert.equal(roomState.round.wordChain.entries.length, 6);
  const eliminated = roomState.round.wordChain.nextPlayerId;
  assert.equal(eliminated, pair.hostId);
  const timeout = await post(`/api/rooms/${pair.code}/chain`, {
    playerId: eliminated,
    roundId: started.round.id,
    word: "Süre doldu",
    elapsedMs: 10_000,
  });
  roomState = timeout.state;
  const revealed = await state(pair);
  assert.equal(revealed.round.revealed, true);
  assert.equal(roomState.round.wordChain.completed, true);
  assert.equal(revealed.round.wordChain.entries.length, 7);
  assert.equal(revealed.round.wordChain.eliminatedPlayerId, pair.hostId);
  assert.equal(revealed.round.wordChain.winnerPlayerId, pair.guestId);
  assert.equal(revealed.round.wordChain.nextPlayerId, null);
  assert.deepEqual(scoresById(revealed), {
    [pair.hostId]: 3,
    [pair.guestId]: 5,
  });
}

async function testMemory() {
  const pair = await createPair("hafiza");
  const started = await startRound(pair, "hafiza");
  const pairs = started.round.memoryPairs;
  assert.ok(pairs >= 4 && pairs <= 6);
  await respond(
    pair,
    pair.hostId,
    started.round.id,
    JSON.stringify({ moves: pairs, pairs }),
    5_000,
  );
  await respond(
    pair,
    pair.guestId,
    started.round.id,
    JSON.stringify({ moves: pairs + 2, pairs }),
    3_000,
  );
  const revealed = await state(pair);
  assert.deepEqual(scoresById(revealed), {
    [pair.hostId]: 2,
    [pair.guestId]: 1,
  });
}

async function testNoEarlyRepeats() {
  const pair = await createPair("uyum", 16);
  const fingerprints = new Set();
  for (let index = 0; index < 16; index += 1) {
    const started = await startRound(pair, "uyum");
    const fingerprint = `${started.round.prompt}\u0000${JSON.stringify(
      started.round.options,
    )}`;
    assert.equal(fingerprints.has(fingerprint), false);
    fingerprints.add(fingerprint);
    const answer = started.round.options[0];
    await respond(pair, pair.hostId, started.round.id, answer);
    await respond(pair, pair.guestId, started.round.id, answer);
  }
  const completed = await state(pair);
  assert.equal(completed.room.completedRounds, 16);
  assert.equal(completed.room.finalUnlocked, true);
}

async function testHealthMetricsAndPermanentDeletion() {
  const health = await request("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.data.status, "healthy");

  const stats = await request("/api/stats");
  assert.equal(stats.status, 200);
  assert.equal(stats.data.periodDays, 30);
  assert.equal(typeof stats.data.events.rooms_created, "number");
  assert.equal(
    stats.data.privacy,
    "No room codes, names, answers or device identifiers.",
  );

  const pair = await createPair("uyum");
  const blocked = await request(`/api/rooms/${pair.code}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      playerId: pair.guestId,
      resumeToken: pair.hostResumeToken,
    }),
  });
  assert.equal(blocked.status, 403);

  const deleted = await request(`/api/rooms/${pair.code}`, {
    method: "DELETE",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      playerId: pair.hostId,
      resumeToken: pair.hostResumeToken,
    }),
  });
  assert.equal(deleted.status, 200);
  assert.equal(deleted.data.ok, true);

  const missing = await request(
    `/api/rooms/${pair.code}?playerId=${pair.hostId}`,
  );
  assert.equal(missing.status, 404);
}

await testPresenterMode("ciz_tahmin");
await testPresenterMode("yasak_kelime");
await testSecretTask();
await testWordChain();
await testMemory();
await testNoEarlyRepeats();
await testHealthMetricsAndPermanentDeletion();

console.log("Two-player API flows passed: games, repeat prevention, health, metrics, permanent deletion.");
