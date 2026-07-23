import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const projectRoot = new URL("../", import.meta.url);

test("ships the complete Aramızda experience instead of the starter", async () => {
  const [page, layout, packageJson] = await Promise.all([
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../package.json", import.meta.url), "utf8"),
  ]);

  assert.match(page, /Arada mesafe var\./);
  assert.match(page, /Finalde açılacak gizli mesaj/);
  assert.match(page, /Kaldığım yerden devam et/);
  assert.match(page, /Kendi özel paketinizi hazırlayın/);
  assert.match(page, /İki ayrı telefondan aynı odaya bağlanın/);
  assert.doesNotMatch(page, /SkeletonPreview|codex-preview/);
  assert.doesNotMatch(layout, /Starter Project|codex-preview/);
  assert.doesNotMatch(packageJson, /react-loading-skeleton/);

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
