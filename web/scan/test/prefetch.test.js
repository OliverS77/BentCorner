// logic/prefetch.js – setup 0.9.8 (lead 13.11.2026, Web = Desktop games_on): every game picked is fetched one after
// another; the first is the active one; the shared files (runtime, model) once; progress per game, a failed file stops.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../logic/prefetch.js";

const AT = "https://bentcorner.app/testapp/";
const page = { files: {
  model: { path: "models/model.aaaaaaaa.onnx", size: 24_000_000 },
  index: { path: "data/index.bbbbbbbb.bin", size: 40_000_000 },
  meta: { path: "data/meta.cccccccc.json.gz", size: 4_000_000 },
  ort: { path: "vendor/ort.dddddddd.mjs", size: 1_000_000 },
} };
const web = { files: {
  "pokemon/index": { path: "pokemon/index.11111111.bin.gz", size: 9_000_000 },
  "pokemon/meta": { path: "pokemon/meta.22222222.json.gz", size: 1_000_000 },
  "pokemon/cards": { path: "pokemon/cards.33333333.json.gz", size: 2_000_000 },
  "mtg/cards": { path: "mtg/cards.44444444.json.gz", size: 6_000_000 },
  "pokemon/evil": { path: "pokemon/evil.55555555.js", size: 1 },   // never fetched: not a data file
} };

test("plan: Magic from the page's files.json (+ its card pack), Pokémon from /dl/web + the page's shared files", () => {
  const m = P.plan("mtg", web, page, AT);
  assert.ok(m.some(f => f.url === AT + "models/model.aaaaaaaa.onnx" && f.shared));
  assert.ok(m.some(f => f.url === AT + "data/index.bbbbbbbb.bin" && !f.shared));
  assert.ok(m.some(f => f.url === "https://bentcorner.app/dl/web/mtg/cards.44444444.json.gz"));
  const p = P.plan("pokemon", web, page, AT);
  assert.ok(p.some(f => f.url === "https://bentcorner.app/dl/web/pokemon/index.11111111.bin.gz" && !f.shared));
  assert.ok(p.some(f => f.url === "https://bentcorner.app/dl/web/pokemon/cards.33333333.json.gz"));
  assert.ok(p.some(f => f.url === AT + "models/model.aaaaaaaa.onnx" && f.shared), "the model is the page's own");
  assert.ok(!p.some(f => /evil/.test(f.url)), "only data files from /dl/web");
  assert.equal(new Set(p.map(f => f.url)).size, p.length, "no file twice");
});

test("plan (21.11.): Magic's fingerprint data in /dl/web – fetched from there, not the page's old copy as well", () => {
  const w = { files: { ...web.files, "mtg/index": { path: "mtg/index.8909b431.bin", size: 39_000_000 },
    "mtg/meta": { path: "mtg/meta.0eba1fe7.json", size: 4_500_000 }, "mtg/scale": { path: "mtg/scale.736d3aed.bin", size: 835 } } };
  const m = P.plan("mtg", w, page, AT);
  assert.ok(m.some(f => f.url === "https://bentcorner.app/dl/web/mtg/index.8909b431.bin" && !f.shared));
  assert.ok(!m.some(f => f.url === AT + "data/index.bbbbbbbb.bin"), "not the page's index too");
  assert.ok(m.some(f => f.url === AT + "models/model.aaaaaaaa.onnx" && f.shared), "the model is the page's own");
});

test("sizes: each game its own bytes, the shared ones once (the MB on the tiles)", () => {
  const s = P.sizes(["mtg", "pokemon"], web, page, AT);
  assert.equal(s.mtg, 40_000_000 + 4_000_000 + 6_000_000);
  assert.equal(s.pokemon, 9_000_000 + 1_000_000 + 2_000_000);
  assert.equal(s.shared, 25_000_000);
});

test("queue: in the order picked, shared files only once, progress per game up to 100; a failed file stops", async () => {
  const plans = { pokemon: P.plan("pokemon", web, page, AT), mtg: P.plan("mtg", web, page, AT) };
  const got = [], seen = [];
  const fetchFn = async url => { got.push(url); return { ok: true, arrayBuffer: async () => new ArrayBuffer(10) }; };
  await P.queue(["pokemon", "mtg"], plans, { fetchFn, onProgress: p => seen.push(p) });
  assert.ok(got.indexOf("https://bentcorner.app/dl/web/pokemon/index.11111111.bin.gz") < got.indexOf(AT + "data/index.bbbbbbbb.bin"), "first picked first");
  assert.equal(got.filter(u => u.endsWith("model.aaaaaaaa.onnx")).length, 1, "the model once");
  assert.deepEqual(seen.filter(p => p.pct === 100).map(p => [p.i, p.n, p.game]), [[1, 2, "pokemon"], [2, 2, "mtg"]]);
  assert.ok(seen.every(p => p.pct >= 0 && p.pct <= 100));
  const bad = async url => (url.includes("index") ? { ok: false, status: 503 } : { ok: true, arrayBuffer: async () => new ArrayBuffer(1) });
  await assert.rejects(P.queue(["pokemon"], plans, { fetchFn: bad }), e => e.status === 503);
});

// ---------- logic/cardsauto.js – „Karten aktuell halten“ (Oliver 17.11.2026; here: no new file for the test list) ----------
const CA = await import("../logic/cardsauto.js");
const E = (path, size, sha = path) => ({ path, size, sha256: sha });
const HELD = { "mtg/cards": E("mtg/cards.aaaaaaaa.json", 9e6), "mtg/index": E("mtg/index.bbbbbbbb.bin", 40e6),
  "pokemon/cards": E("pokemon/cards.cccccccc.json", 3e6) };
const CUR = { "mtg/cards": E("mtg/cards.dddddddd.json", 10e6), "mtg/index": E("mtg/index.eeeeeeee.bin", 100e6),
  "pokemon/cards": E("pokemon/cards.cccccccc.json", 3e6), "yugioh/cards": E("yugioh/cards.ffffffff.json", 5e6) };

test("cards auto: the switch is on without a record – the web's start (the desktop: off)", () => {
  assert.equal(CA.isOn(null), true);
  assert.equal(CA.isOn({ id: "cards_auto", v: true }), true);
  assert.equal(CA.isOn({ id: "cards_auto", v: false }), false);
});

test("cards auto: what is newer – per game, the changed files' sizes, only games something is held of", () => {
  const p = CA.pending(CUR, HELD);
  assert.deepEqual(Object.keys(p.games), ["mtg"]);          // Pokémon unchanged, Yu-Gi-Oh! never held (it just loads)
  assert.deepEqual(p.games.mtg.keys.sort(), ["mtg/cards", "mtg/index"]);
  assert.equal(p.games.mtg.bytes, 110e6);
  assert.equal(p.bytes, 110e6);
  assert.equal(CA.mb(p.bytes), "110");
  assert.deepEqual(CA.pending(CUR, CUR), { games: {}, bytes: 0 });
  assert.deepEqual(CA.pending(CUR, null), { games: {}, bytes: 0 });
});

test("cards auto: off holds the held game's files and takes the server's for the rest", () => {
  const f = CA.effective(CUR, HELD, new Set(["mtg"]));
  assert.equal(f["mtg/cards"].path, "mtg/cards.aaaaaaaa.json");   // held
  assert.equal(f["mtg/index"].path, "mtg/index.bbbbbbbb.bin");
  assert.equal(f["yugioh/cards"].path, "yugioh/cards.ffffffff.json");   // a new game always loads
  // a game not held (its files are not on the device any more): the server's list
  assert.equal(CA.effective(CUR, HELD, new Set())["mtg/cards"].path, "mtg/cards.dddddddd.json");
});

test("cards auto: „Load new sets“ takes everything; one game alone leaves the others held", () => {
  assert.deepEqual(CA.accept(CUR, HELD), CUR);
  const one = CA.accept(CUR, { ...HELD, "pokemon/cards": E("pokemon/cards.00000000.json", 1) }, ["mtg"]);
  assert.equal(one["mtg/cards"].path, "mtg/cards.dddddddd.json");
  assert.equal(one["pokemon/cards"].path, "pokemon/cards.00000000.json");
  assert.deepEqual(CA.pending(CUR, CA.accept(CUR, HELD)), { games: {}, bytes: 0 });
});

test("cards auto: the line's words – Magic „new cards“, the others „new sets“; at least 1 MB", () => {
  assert.equal(CA.kindOf("mtg"), "cards");
  assert.equal(CA.kindOf("pokemon"), "sets");
  assert.equal(CA.mb(200_000), "1");
  assert.equal(CA.mb(13_600_000), "14");
});

// lead/legal 30.11.2026: ON on mobile data / with data saver – only when the browser says so, and only above 20 MB of what
// would load now (all games together); exactly 20 MB still loads; a browser that says nothing loads as before
test("cards auto: ON holds on mobile data / data saver above 20 MB – the sum of what would load", () => {
  for (const [conn, t] of [[null, false], [undefined, false], [{}, false], [{ type: "wifi" }, false], [{ effectiveType: "4g" }, false],
                           [{ type: "cellular" }, true], [{ saveData: true }, true], [{ type: "wifi", saveData: true }, true], [{ saveData: false, type: "ethernet" }, false]])
    assert.equal(CA.thrifty(conn), t, JSON.stringify(conn));
  for (const [on, t, mb, held] of [[true, false, 500, false], [true, true, 19, false], [true, true, 20, false], [true, true, 20.000001, true],
                                    [true, true, 21, true], [false, false, 0, true], [false, true, 1, true], [false, false, 500, true]])
    assert.equal(CA.holds({ on, thrifty: t, bytes: mb * 1e6 }), held, `${on} ${t} ${mb} MB`);
  // several games, each under 20 MB, together over it: the sum counts (pending().bytes)
  const held = { "mtg/cards": E("mtg/a.json", 1), "pokemon/cards": E("pokemon/a.json", 1), "yugioh/cards": E("yugioh/a.json", 1) };
  const cur = { "mtg/cards": E("mtg/b.json", 8e6), "pokemon/cards": E("pokemon/b.json", 8e6), "yugioh/cards": E("yugioh/b.json", 8e6) };
  const p = CA.pending(cur, held);
  assert.ok(Object.values(p.games).every(g => g.bytes < CA.BIG));
  assert.equal(p.bytes, 24e6);
  assert.equal(CA.holds({ on: true, thrifty: true, bytes: p.bytes }), true);
});

test("cards auto: the connection is only read – never stored or sent; „Load new sets“ left the More menu", async () => {
  const { readFileSync } = await import("node:fs");
  const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");
  const gd = src("gamedata.js");
  assert.equal((gd.match(/navigator\?\.connection/g) || []).length, 1, "read in one place");
  assert.match(gd, /const thr = Auto\.thrifty\(globalThis\.navigator\?\.connection\);/);
  assert.doesNotMatch(gd, /put\([^)]*(thr|connection|saveData|cellular)/, "nothing of it into the store");
  for (const f of ["gamedata.js", "logic/cardsauto.js", "shell.js", "pages/settings.js", "logic/syncops.js", "logic/relay.js", "store.js"])
    assert.doesNotMatch(src(f).replace(/\/\/.*$/gm, ""), /saveData\s*[:=][^=]|"cellular"\s*:|connection\s*:/, f + ": no connection value kept or sent (code, comments aside)");
  const shell = src("shell.js");
  assert.doesNotMatch(shell, /more-cards/);
  assert.match(shell, /updateReady\(\) \|\| !!bkp \|\| cardsWait/, "its lamp at „Settings“");
  const st = src("pages/settings.js");
  assert.match(st, /c\.saving \? `<p class="ka-ok ka-saving">\$\{esc\(t\("ka_saving"\)\)\}<\/p>`/);
  const i18n = src("i18n.js");
  assert.ok(i18n.includes('"Datensparen oder Mobilfunk erkannt: Große Updates (über 20 MB) lädt Bent°Corner erst, wenn du tippst."'));
  assert.ok(i18n.includes('"Data saver or mobile data detected: Bent°Corner only loads big updates (over 20 MB) when you tap."'));
  assert.ok(i18n.includes('ka_switch: ["Keep cards up to date automatically", "Karten automatisch aktuell halten"]'), "the switch without „always“ (legal 30.11.)");
});
