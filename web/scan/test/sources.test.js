// z14 (Oliver 16.12.2026, docs quellen-schalter.md): prices_off and sources_off beside games_off / images_off, stage 2
// for every game (Magic too), the images of what is off deleted from the phone, the one sources table
// (games/sources.json -> logic/sources.js). Rules: logic/off.js; the service worker (sw.js) in a stand-in, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { missing } from "./skipprivate.js";

const src = rel => readFileSync(fileURLToPath(new URL("../" + rel, import.meta.url)), "utf-8").replace(/\r\n/g, "\n");
const WHY = (de, en) => ({ de, en });
const SCRY = "https://cards.scryfall.io/small/front/a/b/ab000000-0000-4000-8000-000000000000.jpg";
const MIRROR = "https://bentcorner.app/dl/tcgdex/en/sv/sv01/001/low.jpg";
const YGO = "https://bentcorner.app/dl/packs/yugioh/img-small/12345.jpg";

let fresh = 0;
async function offWith(keptState = {}) {
  const m = new Map(Object.entries(keptState).map(([k, v]) => [k, JSON.stringify(v)]));
  globalThis.localStorage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  const O = await import(`../logic/off.js?src=${++fresh}`);
  return { O, m };
}

// games/sources.json is the desktop's file: a web-only release branch or a public tree with an older PC part lacks it
const TABLE = new URL("../../../games/sources.json", import.meta.url);
test("the table: the web copy is the desktop's games/sources.json, nothing of a paused game in it", { skip: missing(TABLE) }, async () => {
  const S = (await import("../logic/sources.js")).default;
  const J = JSON.parse(readFileSync(fileURLToPath(TABLE), "utf-8")).sources;
  assert.deepEqual(S, J, "logic/sources.js is games/sources.json (tools/export_web_sources.py)");
  // the paused game's words are checked on the PC side (tests/test_sources.py, the same bytes by SHA, against the private
  // export rule – qtquick 2adec2a2): never spelled out here, the public export refuses them
  // every host the off-switch knew before is in the table – one system (off.js neverHost / gameOfUrl)
  const hosts = new Set(Object.values(S).flatMap(s => s.hosts));
  for (const h of ["cards.scryfall.io", "assets.tcgdex.net", "images.pokemontcg.io", "images.ygoprodeck.com"]) assert.ok(hosts.has(h), h);
  assert.ok(S.tcgdex.mirror.includes("/dl/tcgdex/"));
});

test("parse: the wrapped file and the flat one; the new fields are never a game", async () => {
  const { O } = await offWith();
  const wrapped = { games_off: { lorcana: WHY("a", "b") }, images_off: { mtg: WHY("c", "d") },
                    prices_off: { yugioh: WHY("e", "f") }, sources_off: { tcgdex: WHY("g", "h") } };
  assert.deepEqual(O.parse(wrapped), { games: { lorcana: WHY("a", "b") }, images: { mtg: WHY("c", "d") },
                                       prices: { yugioh: WHY("e", "f") }, sources: { tcgdex: WHY("g", "h") } });
  const flat = { lorcana: WHY("a", "b"), images_off: {}, prices_off: { yugioh: WHY("e", "f") }, sources_off: {} };
  assert.deepEqual(Object.keys(O.parse(flat).games), ["lorcana"], "flat: the fields aside, every other key is a game");
});

test("prices off for a game: no price file, the reason kind; own amounts are not this module's business", async () => {
  const { O } = await offWith();
  O.set({ games_off: {}, prices_off: { yugioh: WHY("p", "p") } });
  assert.equal(O.pricesOff("yugioh"), true);
  assert.deepEqual(O.pricesWhy("yugioh"), { kind: "prices" });
  assert.equal(O.pricesOff("mtg"), false);
  assert.equal(O.pricesWhy("mtg"), null);
  assert.equal(O.imagesOff("yugioh"), false, "stage 1 is two fields: prices alone leave the images");
  assert.equal(O.gameOff("yugioh"), false);
  // stage 1 = images_off + prices_off (owner.py sets both)
  O.set({ games_off: {}, images_off: { pokemon: WHY("s1", "s1") }, prices_off: { pokemon: WHY("s1", "s1") } });
  assert.equal(O.imagesOff("pokemon") && O.pricesOff("pokemon") && !O.gameOff("pokemon"), true, "cards stay");
});

test("a price source off: its columns go; all of a game's columns gone = its prices are off", async () => {
  const { O } = await offWith();
  O.set({ games_off: {}, sources_off: { cardmarket: WHY("c", "c") } });
  assert.deepEqual(O.priceCols("mtg", ["eur", "eur_foil", "usd", "usd_foil"]), ["usd", "usd_foil"]);
  assert.deepEqual(O.priceCols("yugioh", ["eur", "usd", "usd_1st"]), ["usd", "usd_1st"]);
  assert.equal(O.pricesOff("mtg"), false, "TCGplayer values stay");
  O.set({ games_off: {}, sources_off: { tcgcsv: WHY("t", "t") } });
  assert.equal(O.pricesOff("pokemon"), true, "Pokémon's only price source");
  assert.deepEqual(O.pricesWhy("pokemon"), { kind: "source", source: "tcgcsv" });
  assert.equal(O.imagesOff("pokemon"), false);
});

test("a source off: nothing from its hosts or its mirror, the game's images go, a data source holds the data", async () => {
  const { O } = await offWith();
  O.set({ games_off: {}, sources_off: { tcgdex: WHY("x", "x") } });
  assert.equal(O.gate(MIRROR), "", "our mirror for it");
  assert.equal(O.sourceBlocked("https://api.tcgdex.net/v2/en/cards"), true);
  assert.equal(O.imagesOff("pokemon"), true);
  assert.equal(O.imagesSource("pokemon"), "tcgdex", "the card page names the source");
  assert.equal(O.why("pokemon"), null, "no list words of its own: legal's sentence");
  assert.equal(O.dataHeld("pokemon"), "tcgdex", "no new card data");
  assert.equal(O.gameOff("pokemon"), false, "the game stays usable");
  assert.equal(O.gate(YGO), YGO, "another source is untouched");
  assert.ok(O.blocked().includes("pokemon"), "the worker drops the game's images");
  assert.deepEqual(O.blockedPaths(), ["/dl/tcgdex/"]);
  assert.deepEqual(O.blockedHosts(), ["api.tcgdex.net", "assets.tcgdex.net"]);
  O.set({ games_off: {}, sources_off: { scryfall: WHY("s", "s") } });
  assert.equal(O.gate(SCRY), "", "Magic's images straight from Scryfall: not asked");
  assert.equal(O.dataHeld("mtg"), "scryfall");
  assert.equal(O.pricesOff("mtg"), true, "Magic's prices come with Scryfall's daily data");
  O.set({ games_off: {}, sources_off: { nosuch: WHY("?", "?") } });
  assert.deepEqual(O.blockedHosts(), [], "an unknown source key changes nothing");
});

test("stage 2: Magic can be off too; the web list never switches on what the shared one switches off", async () => {
  const { O } = await offWith();
  O.set({ games_off: { mtg: WHY("m", "m") } });
  assert.equal(O.gameOff("mtg"), true);
  assert.equal(O.imagesOff("mtg") && O.pricesOff("mtg"), true);
  O.set({ games_off: {}, sources_off: { tcgdex: WHY("s", "s") }, prices_off: { yugioh: WHY("p", "p") } });
  O.setWeb({});
  assert.equal(O.sourceOff("tcgdex") && O.pricesOff("yugioh"), true, "an empty web list switches nothing on");
  O.setWeb({ games_off: {}, sources_off: { ygoprodeck: WHY("w", "w") } });
  O.set({ games_off: {} });
  assert.equal(O.sourceOff("tcgdex"), false);
  assert.equal(O.sourceOff("ygoprodeck"), true, "the web's own switch holds");
});

test("the kept state counts from the start: sources and prices stay off without an answer", async () => {
  const { O, m } = await offWith({ "bc-off": { games_off: {}, images_off: {}, prices_off: { yugioh: WHY("p", "p") }, sources_off: { tcgdex: WHY("s", "s") } } });
  assert.equal(O.pricesOff("yugioh"), true);
  assert.equal(O.gate(MIRROR), "");
  O.setWeb({ sources_off: { cardmarket: WHY("c", "c") } });
  assert.deepEqual(JSON.parse(m.get("bc-off-web")).sources_off, { cardmarket: WHY("c", "c") }, "kept on the device");
});

test("wired: gamedata fetches nothing that is off – prices, new data, a game that is off; the worker is told", () => {
  const gd = src("gamedata.js");
  assert.match(gd, /if \(!sha \|\| Off\.pricesOff\(game\) \|\| !\(await orbitPrices\(\)\)\) return;/, "no prices.json for a game whose prices are off");
  assert.match(gd, /if \(Off\.dataHeld\(active\) && !\(await onDevice\(\[w\]\)\)\) return null;/, "a held game: only what the phone has");
  assert.match(gd, /rawFiles = holdData\(rawFiles, held\);/, "no new files for a held game");
  assert.match(gd, /if \(Off\.gameOff\(game\)\) \{\n\s+cards = \{ data: new Cards\(game, null, \{ cards: \[\] \}\), ready: Promise\.resolve\(\) \};/, "a game that is off loads nothing");
  assert.match(gd, /if \(Off\.gameOff\(key\)\) return null;\s+\/\/ z14/, "SCAN° neither");
  assert.match(gd, /shown\.has\(c\) \? prices\.p\[k\]/, "a column of a source that is off is not shown");
  assert.match(gd, /Off\.onChange\(\(\) => \{ dropPrices\(\);/, "a switch while the app is open: prices go right away");
  assert.match(src("sw.js"), /"\.\/logic\/sources\.js"/, "the table is in the worker's start list");
  assert.match(src("pages/card.js"), /\(pOff \? `<span class="cd-priceoff">\$\{esc\(tr\("Prices for \{game\} are off for now\.", \{ game: ctx\.game\?\.name \|\| "" \}\)\)\}<\/span>`/, "where the price stands");
  assert.match(src("pages/help.js"), /tr\("switched off for now"\)/);
});

test("legal's sentences, EN + DE from the desktop's wording (shared.js)", async () => {
  const S = (await import("../i18n/shared.js")).default;
  assert.deepEqual(S["Prices for {game} are off for now."], ["Prices for {game} are off for now.", "Preise für {game} sind gerade aus."]);
  assert.deepEqual(S["New data from {source} is off for now. You see the last state."],
    ["New data from {source} is off for now. You see the last state.", "Neue Daten von {source} sind gerade aus. Du siehst den letzten Stand."]);
  assert.deepEqual(S["{source} is off for now."], ["{source} is off for now.", "{source} ist gerade aus."]);
  assert.deepEqual(S["switched off for now"], ["switched off for now", "vorübergehend aus"]);
});

// ---- the service worker in a stand-in (as off.test.js) ----
function worker(store = new Map()) {
  const net = [], listeners = {};
  const cacheOf = name => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name);
    return { match: async k => m.get(typeof k === "string" ? k : k.url)?.clone(), put: async (k, v) => { m.set(typeof k === "string" ? k : k.url, v); },
             keys: async () => [...m.keys()].map(url => ({ url })), delete: async k => m.delete(typeof k === "string" ? k : k.url) }; };
  const answers = new Map();
  const ctx = {
    self: { addEventListener: (t, fn) => { listeners[t] = fn; }, registration: { scope: "https://bentcorner.app/webapp/" }, clients: { claim: async () => {} }, skipWaiting: async () => {} },
    location: new URL("https://bentcorner.app/webapp/sw.js"), caches: { open: async n => cacheOf(n), keys: async () => [...store.keys()], delete: async n => store.delete(n) },
    fetch: async req => { const url = typeof req === "string" ? req : req.url; net.push(url); return new Response("x", { status: answers.get(url) ?? 200 }); },
    Response, URL, Set, Map, Promise, JSON, Array, Object, Math, console, setTimeout,
  };
  ctx.addEventListener = ctx.self.addEventListener;
  vm.runInNewContext(src("sw.js"), ctx);
  const ask = async url => {
    let out;
    listeners.fetch({ request: { url, method: "GET" }, respondWith: p => { out = p; }, waitUntil: () => {} });
    return out === undefined ? undefined : await out;
  };
  const tell = async data => { let w = Promise.resolve(); listeners.message({ data, waitUntil: p => { w = p; }, ports: [] }); await w; };
  return { ask, tell, net, answers, store };
}

test("service worker: a source off – 0 requests to its hosts and its mirror, also when the mirror would answer 5xx", async () => {
  const w = worker();
  const api = "https://api.tcgdex.net/v2/en/sets", data = "https://bentcorner.app/dl/tcgdex/en/sets.json";
  w.answers.set(MIRROR, 503); w.answers.set(data, 503);
  await w.ask(YGO);   // the worker has started and read its kept state
  w.net.length = 0;
  await w.tell({ off: [], hosts: ["api.tcgdex.net", "assets.tcgdex.net"], paths: ["/dl/tcgdex/"] });
  for (const u of [MIRROR, MIRROR, data, api, "https://assets.tcgdex.net/en/sv/sv01/001/low.jpg"])
    assert.equal((await w.ask(u)).status, 410, u);
  assert.deepEqual(w.net, [], "nothing left the phone – no fallback to the source, no retry");
  assert.equal((await w.ask(YGO)).status, 200, "other sources untouched");
  assert.equal(await w.ask(SCRY), undefined, "Scryfall (on): left to the browser as before");
});

test("service worker: the images of a source or game that is off are deleted from the phone; back on = fetched again", async () => {
  const w = worker();
  for (const u of [MIRROR, YGO]) assert.equal((await w.ask(u)).status, 200);
  assert.ok(w.store.get("bc-scan-img").has(MIRROR) && w.store.get("bc-scan-img").has(YGO));
  await w.tell({ off: ["pokemon"], hosts: ["assets.tcgdex.net"], paths: ["/dl/tcgdex/"] });
  assert.ok(!w.store.get("bc-scan-img").has(MIRROR), "deleted");
  assert.ok(w.store.get("bc-scan-img").has(YGO), "another game's images stay");
  await w.tell({ off: ["yugioh"] });   // an older page: only "off" – the kept sources stay as they were
  assert.ok(!w.store.get("bc-scan-img").has(YGO));
  assert.equal((await w.ask(MIRROR)).status, 410, "hosts/paths unchanged by a message without them");
  await w.tell({ off: [], hosts: [], paths: [] });
  w.net.length = 0;
  assert.equal((await w.ask(MIRROR)).status, 200);
  assert.deepEqual(w.net, [MIRROR], "on again: asked again");
});

test("service worker: a restarted worker knows the sources before it lets anything through", async () => {
  const store = new Map();
  const a = worker(store);
  await a.tell({ off: [], hosts: ["cards.scryfall.io"], paths: [] });
  const b = worker(store);   // a new worker over the same caches: its first request waits for the kept state
  assert.equal((await b.ask(SCRY)).status, 410, "Scryfall not asked by the fresh worker either");
  assert.deepEqual(b.net, []);
  const c = worker(new Map());   // nothing kept: as before, a foreign request is passed on (fetched by the worker once)
  assert.equal((await c.ask(SCRY)).status, 200);
});

test("service worker: a mirror's 410 for an image deletes that game's kept images", async () => {
  const w = worker();
  const a = MIRROR.replace("001", "201"), b = MIRROR.replace("001", "202");
  assert.equal((await w.ask(a)).status, 200);
  w.answers.set(b, 410);
  assert.equal((await w.ask(b)).status, 410);
  await new Promise(r => setTimeout(r, 0));
  assert.ok(!w.store.get("bc-scan-img").has(a), "the game is gone on the server: its images leave the phone");
});

// gamedata.js's loadPrices, run as it stands (cut out of the file – the module itself needs the browser's storage):
// prices off = not one request, also not for prices.json; on = asked as before
test("loadPrices: prices off (or their sources) – 0 requests; on – prices.json is asked", async () => {
  const m = /async function loadPrices\(game, sha\) \{[\s\S]*?\n\}/.exec(src("gamedata.js"));
  assert.ok(m, "loadPrices is there");
  const run = async off => {
    const asked = [];
    const fetch = async url => { asked.push(String(url)); return { ok: false, status: 503, json: async () => ({}) }; };
    const fn = new Function("Off", "fetch", "orbitPrices", "location", `${m[0]}; return loadPrices;`)(
      { pricesOff: () => off }, fetch, async () => true, { href: "https://bentcorner.app/webapp/" });
    await fn("mtg", "0123456789abcdef");
    return asked;
  };
  assert.deepEqual(await run(true), [], "off: nothing asked, a 5xx can't even happen");
  assert.deepEqual(await run(false), ["/dl/web/prices.json"], "on: asked (here a 503 – nothing more, no retry loop)");
});
