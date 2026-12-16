// Bent°Corner Web – the games and their card data in the browser. Which game is active (kept in the store), which
// games exist and which are switched off (/dl/games-off.json – the same off-switch as the desktop app),
// and ctx.cards for the active game: get / find / image. Only the active game's data is on the phone.
// Phase 1: the card data is what SCAN° already brings (files.json "meta": id, name, set, number) – the full card data
// pack per game (98) adds its fields later behind the same calls.
import * as Undo from "./logic/undo.js";
import { store, GLOBAL } from "./store.js";
import { Cards } from "./cards.js";
import { pricesOn } from "./logic/orbit.js";
import { pick as scanPick, ownImages, isData, pathOk } from "./logic/scanfiles.js";
import { readAll, readJson } from "./logic/webmanifest.js";
import { setPack as setPackState, packStatus } from "./packstate.js";
import * as Off from "./logic/off.js";
import * as Auto from "./logic/cardsauto.js";
export { packStatus };

// the desktop's keys and names (games/__init__.py); web: what the web can do with each today
export const GAMES = [
  { key: "mtg", name: "Magic: The Gathering", web: "ready" },
  { key: "pokemon", name: "Pokémon", web: "ready" },   // legal 02.11. (images through our mirror), pack by performance
  { key: "yugioh", name: "Yu-Gi-Oh!", web: "ready" },   // legal 02.11. (locale prints separated, upload4)
  { key: "lorcana", name: "Lorcana", web: "held", hidden: true },   // no packs until the publisher answers – not listed (Oliver 02.11.: no placeholders; legal decides when it comes back)
];
export const DEFAULT = "mtg";

let active = DEFAULT;

// ---------- active game ----------
// z14 stage 2 (Oliver 16.12.2026): every game can be switched off, Magic too – the fallback is the first game that is
// on (the picker's order); none on: the key stays, its status is "off" and nothing of it is fetched (loadCards)
const firstOn = (cur = DEFAULT) => GAMES.find(g => !g.hidden && usable(g.key))?.key || cur;
export async function loadActive() {
  const s = await store(GLOBAL).get("settings", "game");
  const k = s?.key;
  active = GAMES.some(g => g.key === k) && usable(k) ? k : firstOn();
  return active;
}
export const activeGame = () => game(active);
export async function setActive(key) {
  if (!usable(key)) throw new Error(`game ${key} not available`);
  active = key;
  Undo.clear("game");   // like the desktop's game switch (app.py: undo.clear()) – the More menu says why
  cards = null;
  prices = null;
  details = null;
  await store(GLOBAL).put("settings", { id: "game", key });
}

// a game as the pages see it (ctx.game): status ready | loading | held | off | soon
export function game(key) {
  const g = GAMES.find(x => x.key === key);
  if (!g) return null;
  const status = Off.gameOff(key) ? "off" : g.web === "ready" ? "ready" : g.web;
  // images: false = this game's card images are switched off (images_off, or the whole game) – placeholders, no fetch
  return { key, name: g.name, status, why: Off.state().games[key] || null, images: !Off.imagesOff(key), imagesWhy: Off.why(key) };
}
// hidden games aren't listed at all – their code stays (status "held") for the day they come back
export const list = () => GAMES.filter(g => !g.hidden).map(g => game(g.key));
const usable = key => game(key)?.status === "ready";

// games_off: /dl/games-off.json (owner.py keeps it – the same switch as the desktop app's), once per start, quietly
// (no answer = nothing switched off); the server also says 410 for an off game's data
// (16.11., Oliver via Gordon/lead) + images_off, and the last state read stays (logic/off.js keeps it on the device): a
// list that can't be read changes nothing – off stays off. The service worker is told the same state.
// (z14: + the hosts and our mirror's paths of the sources that are off – an older worker reads only "off")
const tellWorker = () => { try { navigator.serviceWorker?.controller?.postMessage({ off: Off.blocked(), hosts: Off.blockedHosts(), paths: Off.blockedPaths() }); } catch (e) { /* no worker */ } };
if (typeof navigator !== "undefined") navigator.serviceWorker?.addEventListener?.("controllerchange", tellWorker);
// + the web's own switch /dl/games-off-web.json (Oliver 12.12.2026, logic/off.js): read on its own – missing, broken or
// offline keeps ITS last state; both lists count together, so it can never switch on what the shared file switches off
async function readOff(url, set) {
  try {
    const r = await fetch(url, { cache: "no-cache", credentials: "same-origin" });
    if (!r.ok) return;
    const j = await r.json();
    if (Off.isList(j)) set(j);
  } catch (e) { /* offline / unreadable: the kept state stays */ }
}
// the server answered 410 for one of this game's files (fetchJson: e.off) – it is switched off there even when no list
// says so yet: off for this session (logic/off.js setGone), the worker is told, the shell opens another game
function goneOff(game, e) {
  if (!e?.off || !game || Off.gameOff(game)) return;
  Off.setGone(game);
  tellWorker();
  if (typeof dispatchEvent === "function") dispatchEvent(new CustomEvent("bc-gameoff", { detail: { game } }));
}
export async function checkOff() {
  await Promise.all([readOff("/dl/games-off.json", Off.set), readOff("/dl/games-off-web.json", Off.setWeb)]);
  tellWorker();
  if (Off.gameOff(active)) { const was = active; active = firstOn(active); if (active !== was) { cards = null; prices = null; details = null; } }
  dropPrices();
  return Off.state().games;
}
// prices switched off while they are in memory (prices_off / sources_off): gone right away, the pages draw again
function dropPrices() {
  if (!prices || !Off.pricesOff(prices.game)) return;
  const game = prices.game;
  prices = null;
  cards?.data?.cache.clear();
  if (typeof dispatchEvent === "function") dispatchEvent(new CustomEvent("bc-prices", { detail: { game, day: null } }));
}

// ---------- card data of the active game ----------
let cards = null;       // { data: Cards, ready }
let prices = null;      // { game, cols, p, at: Map(id -> print index) } – the day's prices (98), when they fit the cards
function key(name) { return `${active}/${name}`; }

// where a game's file lies: /dl/web/manifest.json (98, keys "<game>/<name>", paths relative to /dl/web/); until that
// is live, the page's own files.json (Magic also under the old names without a prefix)
let manifests = null, manifestsAt = 0;
let webImg = null;        // the manifest's image patterns {game: pattern} (our image mirror) once it's read
// new sets come by themselves (lead 07.11.): the phone keeps the app open for days – back in it after more than 6 h,
// the lists are read again at the next need (the next game switch or start; never in the middle of a scan: what is
// loaded stays)
const MANIFEST_AGE = 6 * 3600 * 1000;
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && manifests && Date.now() - manifestsAt > MANIFEST_AGE) manifests = null;
});
function loadManifests() {
  if (!manifests) manifestsAt = Date.now();
  return manifests ||= Promise.all([
    // A14 (lead 10.11.): only with a valid web-key signature – else as if there were no /dl/web manifest; new sets also
    // through the data key (data.json, card data only – logic/webmanifest.readAll)
    readAll().then(m => { webImg = m?.img ? ownImages(m.img) : null; return m; }).catch(() => null).then(applyAuto),
    fetch("./files.json", { cache: "no-cache", credentials: "same-origin" }).then(r => r.ok ? r.json() : null).catch(() => null),
  ]);
}
async function fileOf(name, webOnly = false) {
  const [web, page] = await loadManifests();
  const w = web?.files?.[key(name)];
  if (w && isData(key(name), w, active)) {
    const f = { ...w, url: new URL(w.path, new URL("/dl/web/", location.href)).href };
    // a data source off (z14): only what this phone already holds – never a request for it
    if (Off.dataHeld(active) && !(await onDevice([w]))) return null;
    return f;
  }
  if (webOnly) return null;
  const f = page?.files?.[key(name)] || (active === "mtg" ? page?.files?.[name] : null);
  if (!f) return null;
  const url = new URL(f.path, location.href).href;
  // (z14: the page's own copy too – only when this phone already has it)
  if (Off.dataHeld(active) && typeof caches !== "undefined" && !(await caches.match(url).catch(() => null))) return null;
  return { ...f, url };
}
// sets released in the last 14 days (98's carddata job: manifest "new_sets" {game: [{code, name, date}]}) – [] without
export async function newSets(gameKey) { const [web] = await loadManifests(); return web?.new_sets?.[gameKey] || []; }
// image patterns for SCAN° (Scanner.init images): the manifest's img, made absolute ("/dl/…" or relative to
// /dl/web/) – placeholders {id} {0} {1} {face} {img} stay as they are; null = the scanner's own default
const absImg = p => /^https?:/.test(p) ? p : location.origin + (p.startsWith("/") ? p : "/dl/web/" + p);
export async function imagePatterns() {
  await loadManifests();
  return webImg ? Object.fromEntries(Object.entries(webImg).map(([g, p]) => [g, absImg(String(p))])) : null;
}
// SCAN°'s files for a game (Scanner.init manifest): all games' card data from /dl/web (logic/scanfiles.js; Magic since
// 21.11.2026, null = the page's own Magic data as a fallback) – a game missing there: the scanner says "missing" (no reset)
export async function scanManifest(key) {
  if (Off.gameOff(key)) return null;   // z14: a game that is off (Magic too) – SCAN° fetches nothing of it
  const [web, page] = await loadManifests(); return scanPick(key, web, page);
}
// setup 0.9.8 (lead 13.11.): the files of the games picked – fetched one after another in the background (logic/prefetch)
export async function downloadPlans(keys) {
  const [web, page] = await loadManifests(), P = await import("./logic/prefetch.js");
  return { plans: Object.fromEntries(keys.map(k => [k, P.plan(k, web, page)])), sizes: P.sizes(keys, web, page) };
}
// ---------- „Karten aktuell halten“ (Oliver 17.11.2026; logic/cardsauto.js has the rules) ----------
// the server's list as read (rawFiles), the switch, what is newer than the held files, a load running
let rawFiles = null, autoOn = true, pend = { games: {}, bytes: 0 }, autoBusy = false, saving = false;   // saving: ON held by data saver / mobile data
const SHORT = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Lorcana" };
const dlUrl = e => new URL(e.path, new URL("/dl/web/", location.href)).href;
// are these held files still in this browser's cache? (no cache API – tests, http: taken as there)
async function onDevice(entries) {
  if (typeof caches === "undefined") return true;
  for (const e of entries) if (!(await caches.match(dlUrl(e)).catch(() => null))) return false;
  return true;
}
// the service worker must not drop the held files as "not in the list any more" (sw.js prune)
function tellKeep(paths) { try { navigator.serviceWorker?.controller?.postMessage({ keep: paths }); } catch (e) { /* no worker */ } }
const putHeld = files => store(GLOBAL).put("settings", { id: "cards_held", v: { files } });
const changed = was => { if (was !== JSON.stringify(pend)) dispatchEvent(new Event("bc-cardsauto")); };
// z14 sources_off: a game whose data source is off gets no new card data – its files stay what this phone holds
// (nothing new, nothing more: a file it never held is not fetched); back on, the server's list counts again
function holdData(files, held) {
  const out = { ...(files || {}) };
  const games = new Set(Object.keys(out).concat(Object.keys(held || {})).map(Auto.gameOf).filter(g => Off.dataHeld(g)));
  if (!games.size) return out;
  for (const k of Object.keys(out)) if (games.has(Auto.gameOf(k))) delete out[k];
  for (const [k, e] of Object.entries(held || {})) if (games.has(Auto.gameOf(k))) out[k] = e;
  return out;
}
async function applyAuto(web) {
  try {
    rawFiles = web?.files || null;
    if (!rawFiles) return web;
    const [a, h] = await Promise.all(["cards_auto", "cards_held"].map(k => store(GLOBAL).get("settings", k).catch(() => null)));
    autoOn = Auto.isOn(a);
    let held = h?.v?.files || null;
    rawFiles = holdData(rawFiles, held);
    web = { ...web, files: rawFiles };
    const was = JSON.stringify(pend);
    // ON holds too on mobile data / with data saver when more than 20 MB would load (cardsauto.js thrifty/holds)
    const thr = Auto.thrifty(globalThis.navigator?.connection);
    saving = !!held && autoOn && Auto.holds({ on: true, thrifty: thr, bytes: Auto.pending(rawFiles, held).bytes });
    if (!held || !Auto.holds({ on: autoOn, thrifty: thr, bytes: Auto.pending(rawFiles, held).bytes })) {   // the server's list as it is – held from now on
      if (JSON.stringify(held) !== JSON.stringify(rawFiles)) await putHeld(rawFiles);
      pend = { games: {}, bytes: 0 };
      tellKeep([]);
      changed(was);
      return web;
    }
    let p = Auto.pending(rawFiles, held);
    // a game whose held files are not all on this device takes the current list without asking (it needs them to run)
    const adopt = [];
    for (const [g, x] of Object.entries(p.games)) if (!(await onDevice(x.keys.map(k => held[k]).filter(Boolean)))) adopt.push(g);
    if (adopt.length) { held = Auto.accept(rawFiles, held, adopt); await putHeld(held); p = Auto.pending(rawFiles, held); }
    pend = p;
    tellKeep(Object.values(p.games).flatMap(x => x.keys.map(k => held[k]).filter(Boolean).map(e => new URL(dlUrl(e)).pathname)));
    changed(was);
    return { ...web, files: Auto.effective(rawFiles, held, new Set(Object.keys(p.games))) };
  } catch (e) { console.warn("cards auto:", e); return web; }
}
// for the pages: { on, saving, busy, bytes, games: [{ key, name, bytes, kind: "cards" | "sets" }] } – games only while held
// (off, or on but held for data saving)
export async function cardsAuto() {
  await loadManifests();
  return { on: autoOn, saving: saving && Object.keys(pend.games).length > 0, busy: autoBusy, bytes: pend.bytes,
    games: Object.entries(pend.games).filter(([g]) => !Off.gameOff(g)).map(([g, x]) => ({ key: g, name: SHORT[g] || g, bytes: x.bytes, kind: Auto.kindOf(g) })) };
}
// „Load new sets“: everything waiting, for every game it waits for, in one go; the active game's cards are read again
export async function loadNewCards(onProgress = () => {}) {
  if (autoBusy) return;
  autoBusy = true; dispatchEvent(new Event("bc-cardsauto"));
  try {
    const games = Object.keys(pend.games).filter(g => !Off.gameOff(g));
    if (rawFiles) await putHeld(rawFiles);
    manifests = null;                    // read again: from now on the server's list counts
    const { plans } = await downloadPlans(games);
    const P = await import("./logic/prefetch.js");
    await P.queue(games, plans, { onProgress: x => onProgress({ ...x, name: SHORT[x.game] || x.game }) });
    if (games.includes(active)) { cards = null; await loadCards().catch(() => null); }
  } finally { autoBusy = false; dispatchEvent(new Event("bc-cardsauto")); }
}
// the switch: on = take everything waiting right away; off = from now on only what is held
export async function setCardsAuto(on) {
  await store(GLOBAL).put("settings", { id: "cards_auto", v: !!on });
  if (on) return loadNewCards();
  manifests = null;
  await loadManifests();
  dispatchEvent(new Event("bc-cardsauto"));
}

// the games /dl/web has (98: Lorcana missing until released) – null = no web manifest yet

async function fetchJson(f) {
  for (let i = 0; i < 3; i++) {
    const res = await fetch(f.url, { credentials: "same-origin" });   // the service worker keeps it
    if (res.status === 410) throw Object.assign(new Error("game switched off"), { off: true });
    if (res.status === 429 || res.status === 503) {   // the server asks to wait (98's throttle): calmly, then once more
      await new Promise(r => setTimeout(r, Math.max(30, Number(res.headers.get("Retry-After")) || 30) * 1000));
      continue;
    }
    if (!res.ok) throw new Error(`${f.path}: ${res.status}`);
    return readJson(res, f);
  }
  throw new Error(`${f.path}: the server is busy`);
}

// ⑧ (lead 14.11.2026): why the card pack is missing, for the notes „… needs the card data.“ – and loading it again,
// ONLY on a tap (packLoad), never in a loop. Today every web game has a pack (performance 14.11.): it is only missing
// when the download failed or the phone is offline; "none" = the server has no pack for this game (then no key).
const packWhy = e => (typeof navigator !== "undefined" && navigator.onLine === false) ? "offline"
  : /busy|429|503/.test(String(e?.message || e)) ? "busy" : "error";
const setPack = (state, why = "") => setPackState(state, why, active);
// the key in the notes: forget the failed try (and an unread manifest), load once, say how it went
export async function packLoad() {
  if (packStatus().state === "loading") return packStatus();
  const [web] = manifests ? await manifests : [null];
  if (!web) manifests = null;          // the manifest itself could not be read: read it again too
  if (!cards?.data?.pack) cards = null;
  await loadCards().catch(() => null);
  return packStatus();
}
// the notes' key (packnote.js) asks by this event – only on a tap
if (typeof addEventListener === "function") addEventListener("bc-packload", () => { packLoad(); });

function loadCards() {
  if (cards) return cards.ready;
  const game = active;
  // z14: the active game is off (no game is on – Magic can be off too): nothing is fetched, the collection stays
  if (Off.gameOff(game)) {
    cards = { data: new Cards(game, null, { cards: [] }), ready: Promise.resolve() };
    setPack("off", "");
    return cards.ready;
  }
  cards = { data: null };
  setPack("loading");
  cards.ready = (async () => {
    const [web] = await loadManifests();
    const pack = await fileOf("cards", true);
    const data = pack ? new Cards(game, await fetchJson(pack)) : null;
    const meta = data ? null : await fileOf("meta");
    const d = data || new Cards(game, null, meta ? await fetchJson(meta) : { cards: [] });
    if (game !== active) return;          // switched meanwhile
    cards.data = d;
    cards.sha = pack?.sha256 || null;
    // no pack: the manifest could not be read (offline / failed) – or it has none for this game
    const held = !data && Off.dataHeld(game);   // z14: its data source is off and nothing is held here
    setPack(data ? "ok" : held ? "held" : web ? "none" : "failed", held ? Off.sourceName(held) : data || web ? "" : packWhy());
    loadPrices(game, cards.sha).catch(e => { console.warn("prices:", e); goneOff(game, e); });
  })();
  cards.ready.catch(e => { cards = null; if (game === active) setPack("failed", packWhy(e)); goneOff(game, e); });   // a tap tries again
  return cards.ready;
}

// Orbit (legal 02.11.): in Core the web app fetches no prices at all; without a choice it stands in Near Orbit (prices
// as before). If the level can't be read, no prices – nothing is fetched that the user may have switched off.
async function orbitPrices() {
  try { return pricesOn(await store(GLOBAL).get("settings", "orbit")); } catch (e) { console.warn("orbit:", e); return false; }
}
// a change of level applies right away: down to Core drops the prices in memory, up again loads them
store(GLOBAL).on("settings", async () => {
  if (!(await orbitPrices())) { if (prices) { prices = null; cards?.data?.cache.clear(); dispatchEvent(new CustomEvent("bc-prices", { detail: { game: active, day: null } })); } }
  else if (!prices && cards?.sha) { const g = active; loadPrices(g, cards.sha).catch(e => { console.warn("prices:", e); goneOff(g, e); }); }
});

// the day's prices: /dl/web/prices.json once per start; only used when made for exactly these cards ("for")
async function loadPrices(game, sha) {
  if (!sha || Off.pricesOff(game) || !(await orbitPrices())) return;   // z14 prices_off / its price sources off: nothing is fetched
  const r = await fetch("/dl/web/prices.json", { cache: "no-cache", credentials: "same-origin" });
  if (!r.ok) return;
  const j = await r.json();
  const g = j.games?.[game];
  // review H3-4: the server's own shape only („<game>/prices.<sha8>.json“); its sha256 checked like the card files.
  // prices.json itself isn't signed (the server writes it every day) – prices are prices, never cards or code
  if (!g?.path || g.for !== sha || !pathOk(g.path, game)) return;
  const file = await fetchJson({ path: g.path, sha256: g.sha256, url: new URL(g.path, new URL("/dl/web/", location.href)).href });
  if (file.for !== sha || game !== active || Off.pricesOff(game) || !(await orbitPrices())) return;   // Core chosen meanwhile
  prices = { game, cols: file.cols, p: file.p, day: file.day };
  cards?.data?.cache.clear();
  // the day's prices came after the first drawing: pages that show prices draw again (lead 03.11., legal's library)
  dispatchEvent(new CustomEvent("bc-prices", { detail: { game, day: file.day } }));
}

// the print details (98's "<game>/details": artist, flavor text … one array per field, same order as the pack's
// prints) – only when a card sheet asks; null without the file
let details = null;
function loadDetails() {
  if (details) return details;
  const game = active;
  details = (async () => {
    await loadCards();
    const f = await fileOf("details", true);
    if (!f) return null;
    const d = await fetchJson(f);
    if (game !== active) return null;
    if (cards?.data && d?.prints) cards.data.details = d.prints;   // the columns for the library's a:/ft: (allcards rows)
    return d;
  })();
  details.catch(e => { details = null; goneOff(game, e); });
  return details;
}

function priceOf(id) {
  const d = cards?.data;
  if (!prices || prices.game !== active || !d?.pack) return null;
  const at = d.byId.get(id);
  if (!at) return null;
  const out = {}, shown = new Set(Off.priceCols(active, prices.cols));   // z14: a column of a source that is off goes
  prices.cols.forEach((c, k) => { out[c] = shown.has(c) ? prices.p[k]?.[at[0]] ?? null : null; });
  return out;
}

// ctx.cards: loads on first use, not at start (the library opens without waiting for it)
export const cardsApi = {
  get ready() { return loadCards(); },
  get(id) {
    const c = cards?.data?.get(id);
    if (c && c.eur === null && prices) { const p = priceOf(id); if (p) { c.eur = p.eur ?? null; c.eur_foil = p.eur_foil ?? null; c.prices = p; } }
    return c || null;
  },
  find(text, opts) { if (!cards?.data) { loadCards(); return []; } return cards.data.find(text, opts); },
  printsOf(id) { return cards?.data?.printsOf(id) || []; },
  // the languages a print exists in ([] = unknown: nothing ruled out) and carddb.lacks_language – for the log language
  langsOf(set, number) { return cards?.data?.langsOf?.(set, number) || []; },
  lacksLanguage(set, number, lang) { return !!cards?.data?.lacksLanguage?.(set, number, lang); },
  image(c, size = "small") {
    if (!c) return "";
    if (size === "normal" && c.img_normal) return Off.gate(c.img_normal);   // (off.js: "" when this game's images are off)
    if (c.img) return Off.gate(c.img);
    if (Off.imagesOff(active)) return "";
    if (active === "mtg") {   // without the pack: Scryfall from the id "<uuid>_<face>"
      const id = String(c.id).replace(/_\d+$/, "");
      const face = /_1$/.test(c.id) ? "back" : "front";
      const sz = size === "normal" ? "normal" : "small";
      const pat = webImg?.mtg ? absImg(String(webImg.mtg)).replace("/small/", `/${sz}/`)   // our image mirror
                              : `https://cards.scryfall.io/${sz}/{face}/{0}/{1}/{id}.jpg`;
      return pat.replace("{face}", face).replace("{0}", id[0]).replace("{1}", id[1]).replace("{id}", id);
    }
    return "";
  },
  // {artist, flavor_text, flavor_name, …} of a print – async, loads the details file once. Columns in d.tables
  // (oracle_id, illustration_id, all_parts – they repeat across reprints) hold an index into that table
  async details(id) {
    const d = await loadDetails();
    const at = cards?.data?.byId.get(id);
    if (!d?.prints || !at) return null;
    const tab = d.tables || {};
    return Object.fromEntries(Object.entries(d.prints).map(([k, col]) => {
      const v = col[at[0]] ?? null;
      return [k, tab[k] && v !== null ? tab[k][v] ?? null : v];
    }));
  },
  // the library's a:"…" / ft:"…": load the details file once (artist, flavor text of every print) -> loaded?
  async loadDetails() { return !!(await loadDetails().catch(() => null))?.prints; },
  deckDb(fmt) { return cards?.data?.deckDb(fmt) || { legalNames: n => new Set(n), copyLimit: () => undefined }; },
  get size() { return cards?.data?.size || 0; },
  // the Cards object of the active game (or null) – for logic that reads the whole pack (importresolve, importguard)
  raw() { return cards?.data || null; },
};
// z14: the lists changed while the app is open – prices of a game switched off go right away, the worker is told
Off.onChange(() => { dropPrices(); cards?.data?.cache.clear(); tellWorker(); });
export const pricesApi = {
  // why this game's prices are off ({kind: "game" | "prices" | "source", source}) – null while they are on
  off(game = active) { return Off.pricesWhy(game); },
  get(id, finish = "nonfoil") {
    const p = priceOf(id);
    if (!p) return null;
    const foil = finish && finish !== "nonfoil" && finish !== "normal";
    return { eur: (foil ? p.eur_foil : p.eur) ?? null, usd: (foil ? p.usd_foil : p.usd) ?? null, all: p };
  },
  get day() { return prices?.day || null; },
};
