import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

test("ships the complete Aramızda experience instead of the starter", async () => {
  const [page, layout, packageJson, faviconRoute, favicon] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
    readFile(new URL("../app/favicon.ico/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../public/favicon.svg", import.meta.url), "utf8"),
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
  assert.match(faviconRoute, /Response\.redirect/);
  assert.match(favicon, /#FF7266/);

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
  assert.match(roundRoute, /Bu oyun tamamlandı/);
  assert.match(newGameRoute, /Yeni oyunu yalnızca oda sahibi başlatabilir/);
  assert.match(newGameRoute, /SET current_round_id = NULL/);
  assert.match(newGameRoute, /game_start_round = \?/);
  assert.match(store, /r\.round_number >= \?/);
  assert.match(store, /activeRound\.round_number - gameStartRound \+ 1/);
  assert.match(migration, /ADD `game_start_round`/);
});
