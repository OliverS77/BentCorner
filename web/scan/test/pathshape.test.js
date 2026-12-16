// review H3-4 (ports 10.11.): manifest and price paths must have the server's own shape – this game's folder under
// /dl/web/, „<name>.<sha8>.<ext>“, no scheme, no „..“.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathOk, isData, pick } from "../logic/scanfiles.js";

test("pathOk: the live shapes pass; other hosts, other folders, „..“ and odd names don't", () => {
  for (const p of ["mtg/cards.4ee658af.json", "pokemon/names-de.6e64dac1.json", "yugioh/index.274bd67b.bin", "mtg/prices.085f10b8.json"])
    assert.ok(pathOk(p, p.split("/")[0]), p);
  for (const p of ["https://evil.example/mtg/cards.4ee658af.json", "//evil.example/mtg/cards.4ee658af.json", "mtg/../../testapp/x.4ee658af.json",
                   "pokemon/cards.4ee658af.json", "mtg/cards.json", "mtg/sub/../cards.4ee658af.json", "/dl/web/mtg/cards.4ee658af.json", 42, null])
    assert.ok(!pathOk(p, "mtg"), String(p));
});

test("isData / pick: a foreign path is dropped, the live ones stay", () => {
  assert.ok(isData("pokemon/cards", { path: "pokemon/cards.23a8c4a6.json" }, "pokemon"));
  assert.ok(!isData("pokemon/cards", { path: "https://evil.example/pokemon/cards.23a8c4a6.json" }, "pokemon"));
  const web = { files: { "pokemon/meta": { path: "pokemon/meta.e61be4ed.json" }, "pokemon/index": { path: "https://evil.example/i.9af25c39.bin" } } };
  const r = pick("pokemon", web, { files: {} }, "https://bc.test/testapp/");
  assert.ok(r.files["pokemon/meta"]);
  assert.equal(r.files["pokemon/index"], undefined);
});

test("prices: shape checked and the price file's sha256 passed on", () => {
  const g = readFileSync(new URL("../gamedata.js", import.meta.url), "utf-8");
  assert.match(g, /!pathOk\(g\.path, game\)\) return;/);
  assert.match(g, /fetchJson\(\{ path: g\.path, sha256: g\.sha256,/);
});
