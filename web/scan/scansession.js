// Bent°Corner Web – the scan screen's session, as on the desktop (Oliver 02.11.: the web app is the PC app on the
// phone): every scan run is a log (logic/sessions.js) in the store's "sessions"; its cards come into the library only
// when it ends ("End" – Collection.sync_session, src "<session id>/<repr(added)>"), like the desktop's, and the sum of
// the logs (logic/logsum.js) counts only ended logs. The running log is resumed after a reload (latestOpen), as after a
// crash on the desktop.
import { Session, save as saveSession, load as loadSession, latestOpen, priceOf, hide, packTotal, remove as removeSession }
  from "./logic/sessions.js";
import { Collection } from "./logic/collection.js";
import { isTrade, giveLines } from "./logic/sessions.js";
import { bookTrade } from "./logic/bookings.js";
import * as Undo from "./logic/undo.js";
import { pyReprFloat, stamp, now as timeNow } from "./logic/py.js";
import { newId } from "./logic/synclogs.js";   // ids per device while the sync is on (SYNC-LOGS §2)
import { forGame } from "./logic/finishes.js";
import * as Conditions from "./logic/conditions.js";
import * as Lang from "./logic/scanlang.js";

// the real finishes (the desktop's keys per game) and conditions (the user's scale, default when scanning) – no longer
// the stand-ins: a Pokémon card from the phone says "reverse" like one from the desktop
const CONDITIONS = { default: Conditions.deflt, nextKey: Conditions.nextKey, apply: Conditions.apply,
                     fields: Conditions.fields };

let db = null, game = "mtg", cards = null, lang = () => "en";
let s = null;
let chain = Promise.resolve();     // writes one after another (a fast scan run must not overtake itself)
let onSaved = () => {};

// the active game's store; cardsApi = ctx.cards (full card rows with prices); defaultLang: () => language of new cards
export async function openSession(gameStore, gameKey, cardsApi, { defaultLang, saved } = {}) {
  await chain;
  db = gameStore; game = gameKey; cards = cardsApi;
  if (defaultLang) lang = defaultLang;
  if (saved) onSaved = saved;
  const open = await latestOpen(db);
  const ended = open ? await Undo.quiet(() => endLegacy(open)) : false;   // the update's own step: nothing to take back
  s = make(ended ? null : open);
  if (ended) for (let k = 1; s.id === open.id; k++) s.id = newId(stamp(timeNow() + k));
  unlisten?.();
  unlisten = db.on?.("sessions", () => { followUndo().catch(e => console.warn("scansession:", e)); }) || null;
}

// library's Undo / Redo (logic/undo.js) writes logs back through the store: "End log" taken back makes the ended log
// run again (ended null) – the scan screen takes it up while its new log is still empty; redone, the log ends again
let unlisten = null, lastEnded = null, endedStep = null;
async function followUndo() {
  if (!s) return;
  await chain;
  if (total()) {
    const cur = await loadSession(db, s.id);
    if (cur && cur.ended && !s.ended) { lastEnded = s.id; fresh(); onSaved(); swapped(); }   // redo: it ended again
    return;
  }
  if (!lastEnded) return;
  const d = await loadSession(db, lastEnded);
  if (d && !d.ended && !d.hidden) { s = make(d); lastEnded = null; onSaved(); swapped(); }
}
// the scan screen draws the log again (counter, last card, list): app.js listens
const swapped = () => { if (typeof dispatchEvent === "function" && typeof Event === "function") dispatchEvent(new Event("bc-scanlog")); };

// Until 02.11.2026 the phone took a running log's cards into the library right away (collection true from the first
// card). Such a log is ended once with the update (lead 03.11.): its cards stay in the library as the user knew them
// (sync_session – exactly once, by their src; copies taken out meanwhile stay out, "hidden"), it gets the auto name if
// it has none, a fresh log begins, and the page says so once (takeLegacyNote). Ended logs aren't touched.
let legacyNote = null;
export const takeLegacyNote = () => { const n = legacyNote; legacyNote = null; return n; };
async function endLegacy(d) {
  if (d.ended || d.collection !== true) return false;
  d.ended = timeNow();
  d.info = d.info || {};
  if (!(d.info.title || "").trim()) {
    const t = new Date((d.started || d.ended) * 1000), p = n => String(n).padStart(2, "0");
    d.info.title = `SCAN° – ${NICK[game] || game} ${p(t.getHours())}:${p(t.getMinutes())}`;
  }
  await saveSession(db, d);
  const coll = await Collection.load(db);
  if (coll.sync_session(d)) await coll.save(db);
  const cards = (d.packs || []).reduce((n, pk) => n + (pk.cards || []).filter(c => !c.hidden).length, 0);
  legacyNote = { sid: d.id, name: d.info.title, cards };
  return true;
}
const make = data => new Session([], data, { game, defaultLang: lang(), finishes: forGame(game, finishData()),
                                             conditions: CONDITIONS, lacksLanguage: cards?.lacksLanguage, now: clock });
// time.time(), but never twice the same: a copy's "added" is its key (find, src "<sid>/<repr(added)>") – two copies in
// the same millisecond (+1 right after a count, a fast phone) must not share it
let lastT = 0;
const clock = () => { const t = timeNow(); lastT = t > lastT ? t : lastT + 1e-6; return lastT; };
// what the desktop reads from its card database for the finishes (Pokémon variants, patterns; Yu-Gi-Oh! rarity) – the
// web card data brings it once its packs do (cardsApi.finishData); until then the same fallbacks as the desktop's
const finishData = () => (cards && cards.finishData) ? cards.finishData() : {};

// Is this the log the scan screen is writing? Then changes to it go through here – the scan screen holds it in memory
// and saves it after every card, so a change written into the store past it would be gone with the next card.
export const isRunning = sid => !!s && s.id === sid;

// waits for the writes so far (tests, and before reading the store right after a change)
export const saved = () => chain;

// title, paid, notes … of the running log (Log page)
export function editInfo(patch) {
  s.setInfo(patch);
  return persist();
}

// cards / packs / singles for the running log -> false when not possible (see Session.setKind)
export async function setKind(kind) {
  if (!s.setKind(kind)) return false;
  await persist();
  return true;
}

// the running log into the trash (Log page "Delete"): it ends first (its cards stay in the library, like every
// deleted log on the phone), a fresh one begins, then it is hidden
export async function hideRunning() {
  const sid = s.id;
  await newSession();
  await chain;
  return hide(db, sid, true);
}

// a change on the running log from the Log page (+, finish, remove, pack …): fn(Session), then saved -> fn's answer
export function apply(fn) {
  const out = fn(s);
  persist();
  return out;
}

// "End log …" with the question (the desktop's new_session + end_session_dialog): into the collection or not, the log
// kept or into the trash (60 days – the logs are the source, never just gone). Deck and list the page makes first,
// from the log as it is. -> {sid, name, cards, total} or null (nothing scanned)
export async function endAsk({ toCollection = true, keep = true } = {}) {
  const r = await endNow("", toCollection);
  if (r && !keep) { await chain; await hide(db, r.sid, toCollection); }
  return r;
}

export const session = () => s;
export const total = () => s ? s.packs.reduce((n, p) => n + p.cards.length, 0) : 0;

// The card data (25 MB of JSON for Magic) is not loaded with the session any more: the library, the card sheet and
// "more" load it when they need it; scanning loads it once SCAN° has started (the app calls this then), quietly when
// the phone has a moment – never alongside the camera start. Cards counted before it came get their missing fields
// (rarity, prices, image …) then, in the session itself, so the next save brings them into the library too.
let enrichedFor = null;
// quiet(): the app's word that now is a good moment (no card in view, no question open) – the unpacking (~0.6 s on a
// phone) must never fall between laying a card down and counting it; it waits for such a moment, as long as it takes.
export function enrichLater(done = () => {}, quiet = () => true) {
  if (!s || !cards || enrichedFor === s) return;
  const mine = enrichedFor = s;
  let tries = 0;
  const run = () => mine !== s ? undefined   // another session meanwhile (game switch, new session): this one is done
    : !quiet() ? setTimeout(() => idle(run), 400) : Promise.resolve(cards.ready).then(() => {
    if (mine !== s) return;
    const r = enrich();
    done(r);
    // the day's prices come a moment after the cards: once more for the copies still without one
    if (r.unpriced && ++tries < 3) setTimeout(() => idle(run), 3000);
  }).catch(e => console.warn("card data:", e));
  idle(run);
}
const idle = fn => "requestIdleCallback" in globalThis ? requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 500);
export let lastEnrich = null;      // { entries, ms } – for the measurements
function enrich() {
  const t0 = performance.now();
  let n = 0, unpriced = 0;
  for (const p of s.packs) for (const e of p.cards) {
    const c = cards.get(e.id);
    if (!c) continue;
    let changed = false;
    for (const [k, v] of Object.entries(c)) if (v != null && v !== "" && (e[k] == null || e[k] === "")) { e[k] = v; changed = true; }
    if (changed) { e.price = priceOf(e); n++; }
    if (e.eur == null && e.eur_foil == null) unpriced++;
  }
  if (n) { s.rev++; persist(); }
  if (n || !lastEnrich) lastEnrich = { entries: n, ms: Math.round(performance.now() - t0), at: Math.round(t0) };
  return { entries: n, unpriced };
}

// the card row for a scanner entry: the full row (oracle, rarity, prices) when the card data is there, else what
// SCAN° knows (id, name, set, number, small image)
function cardOf(e) {
  const c = cards?.get(e.id);
  const img = e.image_small || "";
  return c ? { ...c, img: c.img || img } : { id: e.id, name: e.name, set: e.set, number: e.number, img, eur: null, eur_foil: null };
}

// the language rule (logic/scanlang.js): read > only one > the log's > like the last cards > ask
let lastLang = null;   // {sid, lang} – "like the last cards"
export function langFor(entry, card = cardOf(entry)) {
  return Lang.decide({ read: entry.lang || "", langs: cards?.langsOf ? cards.langsOf(card.set, card.number) : [],
                       logLang: s.scanLangFor(card), lastLang: Lang.lastFor(lastLang, s.id), defaultLang: lang() });
}

// a counted card (the scanner already decided it is a new one – no second check here). how: {finish, edition} chosen
// in the print question (kept, as on the desktop). -> {added, ask: [languages] | null} – with ask the card counts in
// the default language for now and the language question asks (answerLang / its "skip" keeps it)
export function count(entry, how = null) {
  const card = cardOf(entry);
  const d = langFor(entry, card);
  s.addManual(card, null, d.lang || lang(), how?.finish || null, how?.edition || null);
  s.last_auto = s.current;
  const added = s.current.added;
  if (d.lang) lastLang = Lang.noteLast(lastLang, s.id, d.why, d.lang);
  persist();
  return { added, ask: d.ask || null, why: d.why || null };
}

// the answer to the language question (and the finish chosen there – kept like the print question's)
export function answerLang(added, lng, how = null) {
  const kw = { lang: lng };
  if (how?.finish) kw.finish = how.finish;
  if (how?.edition !== undefined && how?.edition !== null) kw.edition = how.edition;
  s.setCard(added, kw);
  lastLang = Lang.noteLast(lastLang, s.id, "answer", lng);
  return persist();
}

// ---------- one copy, by its "added" (the scan list, the last card) ----------
export const entryOf = added => { const p = s?.find(added); return p ? s.packs[p[0]].cards[p[1]] : null; };
export const finishes = () => s.fin;          // options / short / label of a copy (logic/finishes.js)

// to the print's next finish (the desktop's F): Magic N → F (→ E), Pokémon N → H → RH …
export function cycleFinish(added) {
  const p = s.find(added);
  if (!p) return null;
  s.toggleFoil(p[1], p[0]);
  persist();
  return entryOf(added);
}

// the next condition on the user's scale (the desktop's Z)
export function cycleCond(added) {
  const p = s.find(added);
  if (!p) return null;
  s.toggleCond(p[1], p[0]);
  persist();
  return entryOf(added);
}

// change one copy: {lang, finish, edition ("" = none), cond: {cond, grade_by, grade, cond_note}}
export function setCard(added, kw) {
  const ok = s.setCard(added, kw);
  if (ok) persist();
  return ok;
}

// another print for this copy ("wrong print"): finish, condition and language stay where the new print has them
export function replace(added, card) {
  const p = s.find(added);
  if (!p) return null;
  s.replace(card, p[1], p[0]);
  persist();
  return s.packs[p[0]].cards[p[1]];
}

// ✕: this copy out -> a token for putBack (the toast's "Undo")
export function remove(added) {
  const p = s.find(added);
  if (!p) return null;
  const e = s.packs[p[0]].cards[p[1]];
  s.removeEntry(e);
  persist();
  return { e, p: p[0], i: p[1] };
}
export function putBack(tok) {
  if (!tok) return;
  s.putBack(tok.e, tok.i, tok.p);
  persist();
}

// +1: the same copy once more, right after it
export function duplicate(added) {
  const p = s.find(added);
  if (!p) return;
  s.duplicate(p[1], p[0]);
  persist();
}

// ---------- packs (kind "packs": opening boosters) ----------
export function newPack() { s.newPack(); return persist(); }

// Trade log: a copy "I give this" / "I get this" (core.toggle_out) -> new state, or null (no trade log / no such copy)
export function toggleOut(added) {
  if (!isTrade(s?.info)) return null;
  const at = s.find(added);
  if (!at) return null;
  const on = s.toggleOut(at[1], at[0]);
  persist();
  return on;
}
export const trade = () => isTrade(s?.info);
// the copies given away, and to whom (the log's title – the desktop's partner)
export const outs = () => s ? s.packs.reduce((n, p) => n + p.cards.filter(e => e.out).length, 0) : 0;
export const partner = () => (s?.info.title || "").trim();

// "New log" (sessionstart / app.start_session) on the still empty log: what it is and its info
// kind: cards | packs | purchase | trade
export async function startLog({ kind, packType = "booster", planned = 0, paid = 0, title = "" }) {
  if (kind === "packs") { s.setKind("packs"); s.setPackType(packType); }
  else if (kind === "cards") s.setKind("cards");
  else { s.setKind("singles"); s.setPackType(kind === "trade" ? "trade" : "purchase"); }
  s.setInfo({ active: true, title: title || "", packs_planned: Math.trunc(Number(planned) || 0), paid: Number(paid) || 0,
              trade_scan: kind === "trade" });
  await persist();
}
export function undoNewPack() { const ok = s.undoNewPack(); if (ok) persist(); return ok; }
export function setPackType(key) { s.setPackType(key); return persist(); }

// what the scan screen shows about the log: value, cards, current pack and its value, kind, info
export function figures() {
  if (!s) return null;
  const snap = s.snapshot();
  return { total: snap.session_total, cards: total(), kind: snap.kind, packsShown: snap.packs_shown, pack: snap.pack_number, packs: s.packs.length,
           packTotal: packTotal(s.packs[s.packs.length - 1]), packType: snap.pack_type, info: snap.info,
           canCards: snap.can_cards, hit: snap.stats.biggest_hit };   // hit: the log's most valuable card (or null)
}

// the newest card of the session out (undo) -> the entry or null
export function undoLast() {
  const p = s.packs[s.packs.length - 1];
  if (!p.cards.length) return null;
  const e = p.cards[p.cards.length - 1];
  s.undo();
  persist();
  return e;
}

// one row per copy that looks the same – print, language, finish, edition, condition – newest first: {id, lang, name,
// set, number, img, finish, edition, cond, qty, value, entries} – value = the copies' prices added up (null while none
// has a price). A copy changed on its own (a chip) becomes its own row.
export function rows() {
  return s ? groupRows(s.cardsView()) : [];
}
function groupRows(view) {
  const by = new Map();
  for (const e of view) {
    const fin = s.fin.current(e);
    const cnd = [e.cond || "", e.grade_by || "", e.grade || "", e.cond_note || ""].join("/");
    const k = [e.id, e.lang || "", fin, e.edition || "", cnd, e.out ? "out" : ""].join("|");
    let r = by.get(k);
    if (!r) by.set(k, r = { id: e.id, lang: e.lang || "", name: e.name, set: e.set, number: e.number, img: e.img,
                            finish: fin, edition: e.edition || "", cond: e.cond || "", out: !!e.out, qty: 0, value: null, entries: [] });
    r.qty++;
    if (e.price != null) r.value = (r.value || 0) + e.price;
    r.entries.push(e);
  }
  return [...by.values()];
}

// opening boosters: the scan's rows per pack, newest pack first (scantiles.pack_list) -> [{n, cards, total, rows}];
// the pack being opened is always there (also while still empty), empty older packs are left out
export function packList() {
  if (!s) return [];
  const out = [], view = s.cardsView(), current = s.packs.length;
  for (const e of view) {
    const n = e.pack || 1;
    if (!out.length || out[out.length - 1].n !== n) out.push({ n, cards: 0, total: 0, entries: [] });
    const p = out[out.length - 1];
    p.cards += 1; p.total += e.price || 0; p.entries.push(e);
  }
  if (!out.some(p => p.n === current)) out.unshift({ n: current, cards: 0, total: 0, entries: [] });
  return out.map(({ entries, ...p }) => ({ ...p, rows: groupRows(entries) }));
}

// +1 / −1 on a row: a copy of its newest card, or that card out
export function step(row, d) {
  const e = row.entries[0];
  if (d > 0) s.duplicate(e.idx, e.pack - 1);
  else s.undo(e.idx, e.pack - 1);
  return persist();
}

// the library changed a scanned copy (src "<sid>/<repr(added)>"): the same change on the running session's entry
export function editBySrc(src, patch) {
  if (!s || !src.startsWith(s.id + "/")) return;   // an ended session isn't synced again
  const e = s.packs.flatMap(p => p.cards).find(x => `${s.id}/${pyReprFloat(x.added ?? 0)}` === src);
  if (!e) return;
  const kw = {};
  if ("lang" in patch) kw.lang = patch.lang;
  if ("foil" in patch) kw.foil = patch.foil;
  if ("cond" in patch) kw.cond = { cond: patch.cond || "near_mint" };
  if (s.setCard(e.added, kw)) persist();
}

// "End" (the desktop's end_session_now – the scan tile's "End scan", Oliver's review .101): right away, no question;
// the cards go into the library as the settings say (collection_auto, on by default), the log keeps them; a log
// without a name becomes name ("SCAN° – Magic 14:05"). Nothing scanned: no log at all (one saved for its info goes).
// -> {sid, name, cards, total} of the ended log, or null when nothing was scanned
export async function endNow(name = "", toCollection = true) {
  const st = s.toDict().stats;
  if (!st.cards) {
    await chain;
    if (await loadSession(db, s.id)) await removeSession(db, s.id);
    fresh();
    return null;
  }
  if (name && !(s.info.title || "").trim()) s.setInfo({ title: name });
  s.ended = timeNow();
  s.to_collection = !!toCollection;
  s.rev++;
  const out = { sid: s.id, name: (s.info.title || "").trim(), cards: st.cards, total: st.total };
  const give = isTrade(s.info) ? giveLines(s.packs) : [];
  out.given = give.reduce((n, l) => n + l[4], 0);   // > 0: booked out – no Undo (app.new_session: undoable)
  // one step "End log" for library's Undo: the log and what its cards did to the library (system/undo.py)
  await Undo.track("sessions", async () => {
    await persist();
    if (!toCollection) {   // the log keeps them, the library doesn't (= Collection.remove_session on the desktop)
      chain = chain.then(async () => { const c = await Collection.load(db); c.remove_session(out.sid); await c.save(db); });
      await chain;
    }
  }, "log");
  endedStep = Undo.lastId();
  lastEnded = out.sid;
  if (give.length) {   // the trade's booking-out can't be taken back – no step reaching back over it either
    const sid = s.id, partner = ["", out.name];
    await Undo.quiet(async () => {
      chain = chain.then(async () => { const c = await Collection.load(db); await bookTrade(db, c, { id: `session-${sid}` }, give, [], partner, { game }); });
      await chain;
    });
    Undo.clear();
    endedStep = null;
  }
  fresh();
  return out;
}

// "SCAN° – Magic 14:05": the brand, the game (games.nick_of), the log's start – several logs of a day stay apart
const NICK = { mtg: "Magic", pokemon: "Pokémon", yugioh: "Yu-Gi-Oh!", lorcana: "Disney Lorcana" };
export function autoName() {
  const d = new Date(s.started * 1000), p = n => String(n).padStart(2, "0");
  return `SCAN° – ${NICK[game] || game} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// after "End": a new, empty log of the same pack type takes over (the desktop's _fresh_session)
function fresh() {
  const prev = s.id, pt = s.info.pack_type;
  s = make({ info: { pack_type: pt || "booster" } });
  s.info.kind = s.info.kind || "cards";
  // the id is the start to the second: a new log in the same second as the old one would write over it
  for (let k = 1; s.id === prev; k++) s.id = newId(stamp(timeNow() + k));
}

// "Undo" after "End": the ended log runs again, its cards leave the library again – only while the new log has no card
// yet (the desktop's undo_end_session) -> true if so
export async function reopen(sid) {
  if (total() || s.id === sid) return false;
  await chain;
  const d = await loadSession(db, sid);
  if (!d || d.hidden) return false;
  await Undo.quiet(async () => {   // the toast's Undo is that step taken back: it leaves library's history
    if (d.collection) {
      const coll = await Collection.load(db);
      coll.remove_session(sid);
      await coll.save(db);
    }
    d.ended = null;
    d.collection = null;
    s = make(d);
    await persist();
  });
  if (endedStep !== null) { Undo.drop(endedStep); endedStep = null; }
  lastEnded = null;
  return true;
}

// "End": the running log ends, its cards come into the library (the desktop's end_session with "into the collection"),
// a fresh one begins with the next card. -> the ended log's id, or null when there was nothing to end
export async function newSession() {
  let ended = null;
  if (total()) {
    s.ended = timeNow();
    s.to_collection = true;
    s.rev++;
    ended = s.id;
    await Undo.track("sessions", () => persist(), "log");
  }
  await chain;
  const prev = s.id;
  s = make(null);
  // the id is the start to the second: a new log in the same second as the old one would write over it
  for (let k = 1; s.id === prev; k++) s.id = newId(stamp(timeNow() + k));
  return ended;
}

// session -> store; an ended log's cards -> collection (as the desktop: a log counts once it has ended). The collection
// is read fresh each time (the library page may have changed it meanwhile)
function persist() {
  const d = s.toDict();
  const to = db;
  chain = chain.then(async () => {
    await saveSession(to, d);
    if (d.ended && d.collection !== false) {
      const coll = await Collection.load(to);
      if (coll.sync_session(d)) await coll.save(to);
    }
    onSaved();
  }).catch(e => { console.error(e); onSaved(e); });
  return chain;
}
