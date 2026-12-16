// The off-switches really switch off (Oliver via Gordon/lead 16.11.2026): games_off / images_off in /dl/games-off.json,
// the last state read stays, no way round the mirror to a source, 410 = switched off. Rules: logic/off.js; the service
// worker (sw.js) runs here in a small stand-in for its globals – no browser, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const src = rel => readFileSync(fileURLToPath(new URL("../" + rel, import.meta.url)), "utf-8");

// a localStorage stand-in before the module loads (it reads the kept state once)
const kept = new Map();
globalThis.localStorage = { getItem: k => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)) };
kept.set("bc-off", JSON.stringify({ games_off: { lorcana: { de: "aus", en: "off" } }, images_off: { pokemon: { de: "Bilder aus", en: "images off" } } }));
const Off = await import("../logic/off.js");

const SCRY = "https://cards.scryfall.io/small/front/a/b/ab000000-0000-4000-8000-000000000000.jpg";
const MIRROR = "https://bentcorner.app/dl/tcgdex/en/sv/sv01/001/low.jpg";
const YGO = "https://bentcorner.app/dl/packs/yugioh/img-small/12345.jpg";

test("the kept state counts from the start: off stays off without any answer from the server", () => {
  assert.equal(Off.gameOff("lorcana"), true);
  assert.equal(Off.imagesOff("lorcana"), true, "a game that is off shows no images either");
  assert.equal(Off.gameOff("pokemon"), false);
  assert.equal(Off.imagesOff("pokemon"), true);
  assert.equal(Off.imagesOff("mtg"), false);
  assert.deepEqual(Off.blocked().sort(), ["lorcana", "pokemon"]);
  assert.equal(Off.why("pokemon").de, "Bilder aus");
});

test("which game an image belongs to: the mirror's folders and the sources' hosts", () => {
  assert.equal(Off.gameOfUrl(SCRY), "mtg");
  assert.equal(Off.gameOfUrl(MIRROR), "pokemon");
  assert.equal(Off.gameOfUrl("/dl/tcgdex/en/x/low.jpg"), "pokemon");
  assert.equal(Off.gameOfUrl("https://assets.tcgdex.net/en/sv/sv01/001/low.jpg"), "pokemon");
  assert.equal(Off.gameOfUrl(YGO), "yugioh");
  assert.equal(Off.gameOfUrl("/dl/web/yugioh/img/1.jpg"), "yugioh");
  assert.equal(Off.gameOfUrl("https://bentcorner.app/testapp/icons/icon.png"), "");
});

test("images off: no address is handed out – the pages show their placeholder", () => {
  assert.equal(Off.gate(MIRROR), "");
  assert.equal(Off.gate(SCRY), SCRY, "Magic is on");
  assert.equal(Off.gate(YGO), YGO);
  assert.equal(Off.gate(""), "");
  assert.equal(Off.allowed("data:image/png;base64,AAAA"), true, "the app's own pictures always");
  assert.equal(Off.allowed("blob:https://bentcorner.app/1"), true);
});

test("never a source we mirror, whatever the lists say (legal G18)", () => {
  Off.set({ games_off: {}, images_off: {} });
  assert.equal(Off.imagesOff("pokemon"), false);
  assert.equal(Off.gate(MIRROR), MIRROR, "the mirror is on again");
  for (const u of ["https://assets.tcgdex.net/en/sv/sv01/001/low.jpg", "https://images.pokemontcg.io/sv1/1.png", "https://images.ygoprodeck.com/images/cards_small/1.jpg"])
    assert.equal(Off.gate(u), "", u);
  assert.equal(Off.gate(SCRY), SCRY, "Scryfall is Magic's own way (no mirror)");
});

test("a new list replaces the kept one and is kept itself; images_off for Magic too; the old file form still reads", () => {
  Off.set({ games_off: {}, images_off: { mtg: { de: "x", en: "y" } } });
  assert.equal(Off.gate(SCRY), "");
  assert.deepEqual(JSON.parse(kept.get("bc-off")), { games_off: {}, images_off: { mtg: { de: "x", en: "y" } }, prices_off: {}, sources_off: {} });
  Off.set({ lorcana: { de: "a", en: "b" } });   // the file as it is live today: flat, the games that are off
  assert.equal(Off.gameOff("lorcana"), true);
  assert.equal(Off.imagesOff("mtg"), false);
  // owner.py's form (performance 16.11.): flat, and "images_off" beside the games – never a game of that name
  Off.set({ lorcana: { de: "a", en: "b" }, images_off: { pokemon: { de: "c", en: "d" } } });
  assert.deepEqual(Object.keys(Off.state().games), ["lorcana"]);
  assert.equal(Off.gameOff("images_off"), false);
  assert.equal(Off.imagesOff("pokemon"), true);
  assert.equal(Off.gameOff("pokemon"), false);
  assert.deepEqual(Off.blocked().sort(), ["lorcana", "pokemon"]);
  let told = null; const stop = Off.onChange(s => { told = s; });
  Off.set({ games_off: {}, images_off: {} });
  assert.deepEqual(told, { games: {}, images: {}, prices: {}, sources: {} });
  stop();
  for (const bad of [null, 5, "x", []]) assert.deepEqual(Off.parse(bad), { games: {}, images: {}, prices: {}, sources: {} });
});

test("wired: every way to a card image asks logic/off.js; no TCGdex default; an unreadable list changes nothing", () => {
  const gd = src("gamedata.js");
  assert.match(gd, /if \(!r\.ok\) return;\s+const j = await r\.json\(\);\s+if \(Off\.isList\(j\)\) set\(j\);/, "only a list that was read replaces the kept state");
  assert.match(gd, /readOff\("\/dl\/games-off\.json", Off\.set\), readOff\("\/dl\/games-off-web\.json", Off\.setWeb\)/, "both files, each on its own");
  assert.doesNotMatch(gd, /\boff = \{\}|off = o &&/, "no reset to \"everything on\"");
  assert.match(gd, /postMessage\(\{ off: Off\.blocked\(\), hosts: Off\.blockedHosts\(\), paths: Off\.blockedPaths\(\) \}\)/, "the service worker is told (z14: + the sources' hosts and paths)");
  assert.match(gd, /return Off\.gate\(c\.img\)/);
  assert.match(src("cards.js"), /return gate\(url\);/);
  assert.match(src("ui.js"), /url = gate\(url\);/);
  assert.match(src("recog/scanner.js"), /return imgGate\(new URL\(url, imgBase/);
  assert.match(src("pages/life.js"), /imgAllowed\(url\)/);
  assert.match(src("pages/sharelog.js"), /!imgAllowed\(url\)/);
  assert.match(src("pages/card.js"), /class="cd-imgnote">\$\{esc\(offWhy\(game\(\)\)/, "the card page says why (the list's words, as on the PC)");
  const pk = src("recog/games/pokemon.js");
  assert.doesNotMatch(pk.replace(/\/\/.*$/gm, ""), /tcgdex\.net/, "no way to TCGdex itself in the Pokémon profile");
  assert.match(pk, /^\s*img: "",/m);
  // nowhere in the app's code an image address of a mirrored source (comments and the help's credit links aside)
  for (const f of ["app.js", "gamedata.js", "cards.js", "ui.js", "recog/scanner.js", "recog/games/yugioh.js", "recog/games/pokemon.js"])
    assert.doesNotMatch(src(f).replace(/\/\/.*$/gm, ""), /assets\.tcgdex\.net|images\.pokemontcg\.io|images\.ygoprodeck\.com/, f);
  assert.match(src("sw.js"), /"\.\/logic\/off\.js"/, "the new file is in the worker's start list");
});

// ---- the service worker, run with stand-ins: what it answers itself and what it lets through ----
function worker() {
  const store = new Map(), net = [], listeners = {};
  const cacheOf = name => { if (!store.has(name)) store.set(name, new Map()); const m = store.get(name);
    return { match: async k => m.get(typeof k === "string" ? k : k.url)?.clone(), put: async (k, v) => { m.set(typeof k === "string" ? k : k.url, v); },
             keys: async () => [...m.keys()].map(url => ({ url })), delete: async k => m.delete(typeof k === "string" ? k : k.url) }; };
  const answers = new Map();   // url -> status the "network" gives
  const ctx = {
    self: { addEventListener: (t, fn) => { listeners[t] = fn; }, registration: { scope: "https://bentcorner.app/testapp/" }, clients: { claim: async () => {} }, skipWaiting: async () => {} },
    location: new URL("https://bentcorner.app/testapp/sw.js"), caches: { open: async n => cacheOf(n), keys: async () => [...store.keys()], delete: async n => store.delete(n) },
    fetch: async req => { const url = typeof req === "string" ? req : req.url; net.push(url); return new Response("x", { status: answers.get(url) ?? 200 }); },
    Response, URL, Set, Map, Promise, JSON, Array, Object, Math, console, setTimeout,
  };
  ctx.addEventListener = ctx.self.addEventListener;
  vm.runInNewContext(src("sw.js"), ctx);
  const ask = async url => {
    let out;   // undefined = the worker leaves the request to the browser
    listeners.fetch({ request: { url, method: "GET" }, respondWith: p => { out = p; }, waitUntil: () => {} });
    return out === undefined ? undefined : await out;
  };
  const tell = async data => { let w = Promise.resolve(); listeners.message({ data, waitUntil: p => { w = p; }, ports: [] }); await w; };
  return { ask, tell, net, answers, store };
}

test("service worker: a game's images off – 410 from the worker itself, nothing asked, the image cache not handed out", async () => {
  const w = worker();
  assert.equal((await w.ask(MIRROR)).status, 200, "on: the mirror is asked");
  assert.deepEqual(w.net, [MIRROR]);
  assert.ok(w.store.get("bc-scan-img").has(MIRROR), "and the image is kept");
  await w.tell({ off: ["pokemon", "mtg"] });
  w.net.length = 0;
  assert.equal((await w.ask(MIRROR)).status, 410, "the kept image is not handed out");
  assert.equal((await w.ask(MIRROR.replace("001", "002"))).status, 410);
  assert.equal((await w.ask(SCRY)).status, 410, "Magic off: Scryfall is not asked either");
  assert.equal((await w.ask(YGO)).status, 200, "another game is untouched");
  assert.deepEqual(w.net, [YGO], "nothing left the phone for the games that are off");
  assert.ok(!w.store.get("bc-scan-img").has(MIRROR), "deleted from the phone, not only blocked (Oliver 16.12.2026)");
  await w.tell({ off: [] });
  w.net.length = 0;
  assert.equal((await w.ask(MIRROR)).status, 200, "on again: fetched again from the mirror");
  assert.deepEqual(w.net, [MIRROR]);
  assert.equal(await w.ask(SCRY), undefined, "Scryfall: left to the browser as before");
});

test("service worker: the mirror's 410 means switched off – remembered, no second request; a source's host never", async () => {
  const w = worker();
  const a = MIRROR.replace("001", "101"), b = MIRROR.replace("001", "102");
  w.answers.set(a, 410); w.answers.set(b, 410);
  assert.equal((await w.ask(a)).status, 410);
  assert.equal((await w.ask(b)).status, 410);
  assert.equal((await w.ask(a)).status, 410);
  assert.deepEqual(w.net, [a], "one request, then the worker answers itself");
  assert.ok(!w.store.get("bc-scan-img")?.has(a), "a 410 is not kept as an image");
  w.net.length = 0;
  assert.equal((await w.ask("https://assets.tcgdex.net/en/sv/sv01/001/low.jpg")).status, 410);
  assert.deepEqual(w.net, [], "TCGdex itself is never asked");
  const c = "https://bentcorner.app/dl/packs/yugioh/img-small/9.jpg";
  w.answers.set(c, 503);
  assert.equal((await w.ask(c)).status, 503);
  assert.equal((await w.ask(c)).status, 503);
  assert.equal(w.net.length, 2, "a server error is not \"switched off\": asked again next time");
});

test("service worker: a restarted worker still knows the state", async () => {
  const w = worker();
  await w.tell({ off: ["pokemon"] });
  assert.deepEqual(await (await w.store.get("bc-scan-off").get("off").clone()).json(), ["pokemon"]);
});

// ---- the web's own switch (Oliver 12.12.2026): /dl/games-off-web.json beside the shared file ----
// a fresh copy of logic/off.js with its own kept state (the module reads it once when it loads)
let fresh = 0;
async function offWith(keptState) {
  const m = new Map(Object.entries(keptState).map(([k, v]) => [k, JSON.stringify(v)]));
  const before = globalThis.localStorage;
  globalThis.localStorage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
  const O = await import(`../logic/off.js?web=${++fresh}`);
  return { O, m, done: () => { globalThis.localStorage = before; } };
}
const WHY = (de, en) => ({ de, en });

test("web switch: both lists count together – the web file switches off more, the shared one is untouched", async () => {
  const { O, m, done } = await offWith({});
  O.set({ lorcana: WHY("a", "b") });
  O.setWeb({ games_off: { yugioh: WHY("nur Web", "web only") }, images_off: { pokemon: WHY("Bilder Web", "images web") } });
  assert.equal(O.gameOff("lorcana"), true, "the shared switch still works in the web");
  assert.equal(O.gameOff("yugioh"), true);
  assert.equal(O.gameOff("pokemon"), false);
  assert.equal(O.imagesOff("pokemon"), true);
  assert.equal(O.imagesOff("yugioh"), true, "a game that is off shows no images either");
  assert.equal(O.gate(YGO), "");
  assert.equal(O.gate(MIRROR), "");
  assert.equal(O.gate(SCRY), SCRY);
  assert.deepEqual(O.blocked().sort(), ["lorcana", "pokemon", "yugioh"], "the service worker gets both lists");
  assert.equal(O.why("yugioh").en, "web only");
  // each list kept on its own; the shared one exactly as before (an older web version reads it unchanged)
  const NEW = { prices_off: {}, sources_off: {} };   // z14's two fields, kept on the device (never in an old version's way)
  assert.deepEqual(JSON.parse(m.get("bc-off")), { games_off: { lorcana: WHY("a", "b") }, images_off: {}, ...NEW });
  assert.deepEqual(JSON.parse(m.get("bc-off-web")), { games_off: { yugioh: WHY("nur Web", "web only") }, images_off: { pokemon: WHY("Bilder Web", "images web") }, ...NEW });
  done();
});

test("web switch: it can never switch on what the shared file switches off; the shared reason is shown first", async () => {
  const { O, done } = await offWith({});
  O.set({ yugioh: WHY("gemeinsam", "shared"), images_off: { pokemon: WHY("g", "s") } });
  O.setWeb({});   // the web file readable and empty: nothing more off – and nothing on
  assert.equal(O.gameOff("yugioh"), true);
  assert.equal(O.imagesOff("pokemon"), true);
  O.setWeb({ games_off: { yugioh: WHY("web", "web") } });
  assert.equal(O.why("yugioh").en, "shared");
  O.set({});   // the shared file switches on again: the web's own switch still holds
  assert.equal(O.gameOff("yugioh"), true);
  assert.equal(O.why("yugioh").en, "web");
  assert.equal(O.imagesOff("pokemon"), false);
  O.setWeb({ games_off: {}, images_off: {} });   // on again only by a readable web file without the game
  assert.equal(O.gameOff("yugioh"), false);
  assert.deepEqual(O.blocked(), []);
  done();
});

test("web switch: the kept web state counts from the start; listeners hear both lists; the flat form reads too", async () => {
  const { O, done } = await offWith({ "bc-off-web": { games_off: { yugioh: WHY("w", "w") }, images_off: {} } });
  assert.equal(O.gameOff("yugioh"), true, "off stays off without any answer from the server");
  let told = null; const stop = O.onChange(s => { told = s; });
  O.set({ images_off: { mtg: WHY("x", "y") } });
  assert.deepEqual(Object.keys(told.games), ["yugioh"]);
  assert.deepEqual(Object.keys(told.images), ["mtg"]);
  stop();
  O.setWeb({ pokemon: WHY("p", "p") });   // flat, like the shared file is live today
  assert.equal(O.gameOff("pokemon"), true);
  assert.equal(O.gameOff("yugioh"), false);
  done();
});

test("web switch: an old web version (shared file only) notices nothing – the shared file's form and key are unchanged", () => {
  const off = src("logic/off.js");
  assert.match(off, /const KEY = "bc-off", KEY_WEB = "bc-off-web";/);
  assert.match(off, /!FIELDS\.includes\(k\) && v && typeof v === "object"/, "parse() as before: every other key of the flat shared file is a game (z14: the new fields aside)");
  assert.doesNotMatch(off, /games-off\.json[^\n]*web_off|"web"\s*in o/, "no field for the web inside the shared file");
  // what an old version does with today's shared file: the same parse, the same result as before this change
  assert.deepEqual(Off.parse({ lorcana: WHY("a", "b"), images_off: { pokemon: WHY("c", "d") } }),
    { games: { lorcana: WHY("a", "b") }, images: { pokemon: WHY("c", "d") }, prices: {}, sources: {} });
});

// gamedata.js's readOff, run as it stands (cut out of the file – the module itself needs the browser's storage)
function reader() {
  const m = /async function readOff\(url, set\) \{[\s\S]*?\n\}/.exec(src("gamedata.js"));
  assert.ok(m, "readOff is there");
  return (O, answers) => {
    const asked = [];
    const fetch = async (url, opt) => { asked.push([url, opt.cache]); const a = answers[url]; if (!a) throw new Error("offline");
      return { ok: a.status === 200, status: a.status, json: async () => JSON.parse(a.body) }; };
    return { run: new Function("Off", "fetch", `${m[0]}; return (url, set) => readOff(url, set);`)(O, fetch), asked };
  };
}

test("web switch: a web file that is missing, broken or out of reach keeps its last state – and the shared switch works on", async () => {
  const { O, done } = await offWith({});
  const mk = reader();
  O.setWeb({ games_off: { yugioh: WHY("w", "w") } });
  for (const [what, answer] of [["missing (404)", { status: 404, body: "" }], ["broken", { status: 200, body: "{not json" }], ["offline", null],
                                ["not a list", { status: 200, body: "[]" }], ["null", { status: 200, body: "null" }], ["a server error", { status: 503, body: "{}" }]]) {
    const r = mk(O, { "/dl/games-off.json": { status: 200, body: JSON.stringify({ images_off: { pokemon: WHY("s", "s") } }) }, "/dl/games-off-web.json": answer });
    await Promise.all([r.run("/dl/games-off.json", O.set), r.run("/dl/games-off-web.json", O.setWeb)]);
    assert.equal(O.gameOff("yugioh"), true, what + ": off stays off");
    assert.equal(O.imagesOff("pokemon"), true, what + ": the shared file still counts");
    assert.deepEqual(r.asked.map(a => a[1]), ["no-cache", "no-cache"], "never the browser's kept copy as fresh");
  }
  // and the other way round: the shared file out of reach, the web file read
  O.set({ lorcana: WHY("a", "b") });
  const r = mk(O, { "/dl/games-off-web.json": { status: 200, body: "{}" } });
  await Promise.all([r.run("/dl/games-off.json", O.set), r.run("/dl/games-off-web.json", O.setWeb)]);
  assert.equal(O.gameOff("lorcana"), true, "the shared state stays");
  assert.equal(O.gameOff("yugioh"), false, "the web file was read: on again");
  done();
});

test("service worker: the web switch file is asked at the network every time – the kept copy only when offline", async () => {
  const w = worker();
  const F = "https://bentcorner.app/dl/games-off-web.json";
  assert.equal((await w.ask(F)).status, 200);
  assert.equal((await w.ask(F)).status, 200);
  assert.deepEqual(w.net, [F, F], "network first, both times");
  w.answers.set(F, 404);
  assert.equal((await w.ask(F)).status, 404, "missing is passed on as missing – not the kept copy");
});

// pokemon-410 (16.12.2026): the server says 410 for a game's files (its off-<game> flag) while no list names it – a
// fresh phone showed the game as usable and only "card data failed". Now: off for this session, the default game opens.
test("410 without a list: the game is off for this session – not kept, no reason text, the worker blocks its images", async () => {
  const { O, m, done } = await offWith({});
  let heard = 0;
  O.onChange(() => { heard++; });
  assert.equal(O.gameOff("pokemon"), false);
  O.setGone("pokemon");
  O.setGone("pokemon");
  assert.equal(heard, 1, "the pages hear it once");
  assert.equal(O.gameOff("pokemon"), true);
  assert.equal(O.imagesOff("pokemon"), true, "no images of a gone game");
  assert.equal(O.allowed("https://bentcorner.app/dl/tcgdex/en/sv/sv01/001/low.jpg"), false);
  assert.deepEqual(O.blocked(), ["pokemon"], "the service worker is told");
  assert.equal(O.why("pokemon"), null, "no words of its own – those come only with a list (legal)");
  assert.deepEqual(O.state(), { games: {}, images: {}, prices: {}, sources: {} }, "the lists' state is untouched");
  assert.equal(m.size, 0, "nothing kept on the device: the next start asks the server again");
  O.set({});   // a list read later that names nothing doesn't switch it on in this session
  assert.equal(O.gameOff("pokemon"), true);
  assert.equal(O.gameOff("mtg"), false, "the other games stay");
  done();
});

test("wired: a 410 for the open game's card data, details or prices switches it off and the shell opens the default game", () => {
  const gd = src("gamedata.js");
  assert.match(gd, /if \(res\.status === 410\) throw Object\.assign\(new Error\("game switched off"\), \{ off: true \}\);/);
  assert.match(gd, /function goneOff\(game, e\) \{\s+if \(!e\?\.off \|\| !game \|\| Off\.gameOff\(game\)\) return;\s+Off\.setGone\(game\);\s+tellWorker\(\);/);
  assert.match(gd, /cards\.ready\.catch\(e => \{[^}]*goneOff\(game, e\); \}\)/, "card data");
  assert.match(gd, /details\.catch\(e => \{ details = null; goneOff\(game, e\); \}\)/, "details");
  assert.equal((gd.match(/loadPrices\([a-z]+, cards\.sha\)\.catch\(e => \{ console\.warn\("prices:", e\); goneOff\([a-z]+, e\); \}\)/g) || []).length, 2, "prices, both places");
  assert.match(gd, /dispatchEvent\(new CustomEvent\("bc-gameoff", \{ detail: \{ game \} \}\)\)/);
  const sh = src("shell.js");
  assert.match(sh, /addEventListener\("bc-gameoff", async e => \{[\s\S]{0,200}if \(e\.detail\?\.game === Games\.activeGame\(\)\?\.key\) await switchGame\(Games\.DEFAULT\);/);
});
