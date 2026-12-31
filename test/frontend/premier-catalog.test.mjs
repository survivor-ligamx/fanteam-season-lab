import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { runInNewContext } from "node:vm";
import test from "node:test";

const source = await readFile("src/premier-data.js", "utf8");
const data = await readFile("src/app/data.js", "utf8");
const { ids } = JSON.parse(await readFile("test/frontend/fixtures/catalog-2026-08.json", "utf8"));

function browser(fetch) {
  const context = {
    URL, fetch, AbortController, setTimeout, clearTimeout,
    document: { baseURI: "https://example.org/season/premier-player-lab.html" },
  };
  runInNewContext(source, context);
  return context.PremierLeagueData;
}

test("el comparador lee los mismos jugadores y las 38 jornadas bajo una subruta", async () => {
  let path;
  const api = browser(async (url) => {
    path = url.pathname;
    return new Response(data);
  });
  const catalog = await api.loadCatalog();
  assert.equal(path, "/season/src/app/data.js");
  assert.equal(catalog.source, "catalog", catalog.error);
  assert.deepEqual(Array.from(catalog.players, p => p.id).sort((a, b) => a - b), ids);
  assert.equal(Object.keys(catalog.fixtures).length, 38);
});

test("una respuesta HTML activa el respaldo y actualizar vuelve al catálogo", async () => {
  let attempts = 0;
  const api = browser(async () => new Response(++attempts === 1 ? "<html></html>" : data));
  const partial = await api.loadCatalog();
  assert.equal(partial.source, "fallback");
  assert.ok(partial.players.length > 0 && partial.players.length < ids.length);
  assert.equal((await api.loadCatalog({ force: true })).source, "catalog");
});

test("el validador detecta una sustitución aunque el total sea idéntico", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "season-lab-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const original = ids[0];
  const altered = data.replace(`"id":${original},`, '"id":99999999,');
  assert.notEqual(altered, data);
  writeFileSync(join(dir, "index.html"), altered);
  const result = spawnSync(process.execPath, [resolve("scripts/validate-catalog.mjs")], {
    cwd: dir, encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, new RegExp(`missing id ${original}`));
  assert.match(result.stderr, /unexpected id 99999999/);
});

test("una fila duplicada activa el respaldo hasta recuperar los identificadores únicos", async () => {
  const invalid = data.replace(`"id":${ids[0]},`, `"id":${ids[1]},`);
  assert.notEqual(invalid, data);
  let attempts = 0;
  const api = browser(async () => new Response(++attempts === 1 ? invalid : data));
  const partial = await api.loadCatalog();
  assert.equal(partial.source, "fallback");
  assert.match(partial.error, /identificador/i);
  const complete = await api.loadCatalog({ force: true });
  assert.equal(complete.source, "catalog");
  assert.deepEqual(Array.from(complete.players, p => p.id).sort((a, b) => a - b), ids);
});
