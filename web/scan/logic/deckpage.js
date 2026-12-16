// The "Decks" page without Qt – 1:1 from the desktop's collection/deckcore.py (DeckPage: folders, order, versions, built;
// DeckEditor: the deck list by groups, ownership marks, commander, moving, printings) and collection/playtest.py +
// ui/qtesting.py (the opening-hand chances of the deck info). Pure functions, no DOM: the page hands in the deck, the
// card rows ({sid: row}, cards.js rows) and what it owns; texts stay the desktop's (the page translates).
//
// Settings as on the desktop (settings.json, shared by all games) – in the web one record each in store.global
// "settings" ({id, v}): deck_folders [names], deck_folder_colors {name: "#hex"}, deck_folders_init, deck_order [ids],
// deck_folder (null = all decks, "" = no folder, else a name), deck_list_sort [column, descending].
import * as D from "./decks.js";
import { deckGame } from "./deckgames.js";
import { scryfallId } from "./collection.js";
import { hexId, now as timeNow, pyRound } from "./py.js";

export const FOLDER_COLORS = [["#62f2ff", "Cyan"], ["#ffb347", "Bernstein"], ["#ff5bd6", "Pink"], ["#46d17a", "Grün"],
                              ["#ff4d5e", "Rot"], ["#a78bfa", "Violett"], ["#4a90d9", "Blau"], ["#eef1ff", "Weiß"],
                              ["#8a91a8", "Grau"]];
export const LOOSE = "";   // "No folder" (null = all decks)
export const SETTING_KEYS = ["deck_folders", "deck_folder_colors", "deck_folders_init", "deck_order", "deck_folder",
                             "deck_list_sort", "deck_alt_owned", "deck_adv"];
const lower = s => String(s).toLowerCase();
const byLower = (a, b) => (lower(a) < lower(b) ? -1 : lower(a) > lower(b) ? 1 : 0);

// ---------- what you own (DeckPage.update_owned) ----------
// items: the collection's items -> {id: {sid: n}, name: {name: n}, pref: {name: sid you have most of}}
export function ownedMaps(items) {
  const id = {}, name = {}, per = {};
  for (const it of items || []) {
    const n = it.count ?? 1, sid = scryfallId(it.id);
    id[sid] = (id[sid] || 0) + n;
    name[it.name] = (name[it.name] || 0) + n;
    const p = per[it.name] = per[it.name] || {};
    p[sid] = (p[sid] || 0) + n;
  }
  const pref = {};
  for (const [nm, d] of Object.entries(per)) {   // max(d, key=d.get): the first one with the most
    let best = null;
    for (const [sid, n] of Object.entries(d)) if (best === null || n > d[best]) best = sid;
    pref[nm] = best;
  }
  return { id, name, per, pref };
}

// filter_decks (deckcore.py, Oliver 05.12. + 08.12.): the overview search – part of the deck name, any case;
// built "built" / "not" / "" = all / "none" = both switches off
export function filterDecks(shown, query = "", built = "") {
  const q = (query || "").trim().toLowerCase();
  if (q) shown = shown.filter(d => (d.name || "").toLowerCase().includes(q));
  if (built === "built") shown = shown.filter(d => d.built);
  else if (built === "not") shown = shown.filter(d => !d.built);
  else if (built === "none") shown = [];
  return shown;
}
// the two switches Built / Not built (both on from the start) as filter_decks' word
export const builtWord = (b, n) => b && n ? "" : b ? "built" : n ? "not" : "none";

// built_usage: {card name: [[deck name, count]]} of the decks marked as built (except the deck id `exclude`)
export function builtUsage(decks, rows, exclude = null) {
  const out = {};
  for (const d of decks) {
    if (!d.built || d.id === exclude) continue;
    const names = new Map();
    for (const c of d.cards) if (rows[c.sid]) names.set(rows[c.sid].name, (names.get(rows[c.sid].name) || 0) + c.count);
    for (const sid of d.commanders || []) if (rows[sid]) names.set(rows[sid].name, (names.get(rows[sid].name) || 0) + 1);
    for (const [n, k] of names) (out[n] = out[n] || []).push([d.name, k]);
  }
  return out;
}

// card_usage: {name key: [[deck name, count, built]]} across all decks (main, commander, sideboard – not maybeboard)
export function cardUsage(decks, rows, game = "mtg") {
  const g = deckGame(game), out = {};
  for (const d of decks) {
    const names = new Map();
    for (const c of d.cards || []) {
      if (rows[c.sid] && (c.board || "main") !== "maybe") { const k = g.deckNameKey(rows[c.sid]); names.set(k, (names.get(k) || 0) + c.count); }
    }
    for (const sid of d.commanders || []) if (rows[sid]) { const k = g.deckNameKey(rows[sid]); names.set(k, (names.get(k) || 0) + 1); }
    for (const [n, k] of names) (out[n] = out[n] || []).push([d.name, k, !!d.built]);
  }
  return out;
}

// ---------- folders ----------
// folders(): the names (shared by all games); "Commander" only where the game has the format or a deck is in it
export function folders(st, decks, game = "mtg") {
  const used = new Set(decks.filter(d => d.folder).map(d => d.folder));
  const names = new Set([...(st.deck_folders || []), ...used]);
  if (!deckGame(game).formats.some(([k]) => k === "commander") && !used.has("Commander")) names.delete("Commander");
  return [...names].sort(byLower);
}

// init_folders: once "Standard" and "Commander", existing decks sorted in by format. -> {st, moved: [deck]}
export function initFolders(st, decks) {
  if (st.deck_folders_init) return { st, moved: [] };
  st = { ...st, deck_folders_init: true };
  st.deck_folders = [...new Set([...(st.deck_folders || []), "Standard", "Commander"])].sort();
  const cols = { ...(st.deck_folder_colors || {}) };
  cols.Standard ??= "#62f2ff";
  cols.Commander ??= "#ffb347";
  st.deck_folder_colors = cols;
  const moved = [];
  for (const d of decks) {
    if (!d.folder && (d.format === "commander" || d.format === "standard")) {
      d.folder = d.format === "commander" ? "Commander" : "Standard";
      moved.push(d);
    }
  }
  return { st, moved };
}

export function nextColor(st) {
  const used = new Set(Object.values(st.deck_folder_colors || {}));
  return (FOLDER_COLORS.find(([c]) => !used.has(c)) || FOLDER_COLORS[0])[0];
}

// add_folder -> new settings
export function addFolder(st, name) {
  st = { ...st, deck_folders: [...new Set([...(st.deck_folders || []), name])].sort() };
  const cols = { ...(st.deck_folder_colors || {}) };
  if (!(name in cols)) {
    const used = new Set(Object.values(cols));
    cols[name] = (FOLDER_COLORS.find(([c]) => !used.has(c)) || FOLDER_COLORS[Object.keys(cols).length % 9])[0];
  }
  st.deck_folder_colors = cols;
  return st;
}

// rename_folder -> {st, changed: [deck]}
export function renameFolder(st, decks, key, name) {
  if (!name || name === key) return { st, changed: [] };
  const changed = [];
  for (const d of decks) if (d.folder === key) { d.folder = name; changed.push(d); }
  st = { ...st, deck_folders: [...new Set([...(st.deck_folders || []).filter(f => f !== key), name])].sort() };
  const cols = { ...(st.deck_folder_colors || {}) };
  if (key in cols) { cols[name] = cols[key]; delete cols[key]; }
  st.deck_folder_colors = cols;
  if (st.deck_folder === key) st.deck_folder = name;
  return { st, changed };
}

// delete_folder (the decks stay, without a folder) -> {st, changed: [deck]}
export function deleteFolder(st, decks, key) {
  const changed = [];
  for (const d of decks) if (d.folder === key) { delete d.folder; changed.push(d); }
  st = { ...st, deck_folders: (st.deck_folders || []).filter(f => f !== key) };
  const cols = { ...(st.deck_folder_colors || {}) };
  delete cols[key];
  st.deck_folder_colors = cols;
  if (st.deck_folder === key) st.deck_folder = null;
  return { st, changed };
}

// the decks of the shown folder in their order: own order (set by moving) first, the others by "last edited"
export function shownDecks(decks, folder, order = []) {
  const shown = folder === null || folder === undefined ? [...decks]
    : folder === LOOSE ? decks.filter(d => !d.folder) : decks.filter(d => d.folder === folder);
  const pos = new Map(order.map((id, n) => [id, n]));
  return shown.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9) || (b.updated || 0) - (a.updated || 0));
}

// reorderDeck (qdecks.py): src goes before `before` in the shown order -> the new deck_order (the shown ones first)
export function reorder(shownIds, order, src, before) {
  if (!src || !before || src === before || !shownIds.includes(src) || !shownIds.includes(before)) return null;
  const s = shownIds.filter(i => i !== src);
  s.splice(s.indexOf(before), 0, src);
  return s.concat((order || []).filter(i => !s.includes(i)));
}
// the phone's "Move up / down" (instead of dragging): one place in the shown order
export function moveBy(shownIds, order, id, d) {
  const i = shownIds.indexOf(id), j = i + d;
  if (i < 0 || j < 0 || j >= shownIds.length) return null;
  const s = [...shownIds];
  [s[i], s[j]] = [s[j], s[i]];
  return s.concat((order || []).filter(x => !s.includes(x)));
}

// ---------- versions ----------
// duplicate_version: "Deck v2" (or the next free number) in the same folder, version_of the first one
export function duplicateVersion(deck, decks, now = timeNow()) {
  const m = /^(.*?)\s+v(\d+)$/.exec(deck.name);
  const base = m ? m[1] : deck.name;
  let n = m ? Number(m[2]) + 1 : 2;
  const taken = new Set(decks.map(d => d.name));
  while (taken.has(`${base} v${n}`)) n += 1;
  const nw = structuredClone(deck);
  Object.assign(nw, { id: hexId(12), name: `${base} v${n}`, created: now, updated: now, version_of: deck.version_of || deck.id });
  return nw;
}

// the tile of a deck (fill_overview): count/size, price, identity, bracket (Commander), cover row
export function tileInfo(deck, rows, owned, ownedNames, { game = "mtg", db = null, cover = null } = {}) {
  const a = D.analyze(deck, rows, owned, ownedNames, { game, db });
  return { count: a.count, size: a.size, price: a.price,
           identity: a.identity || [..."WUBRG"].filter(c => a.colors?.[c]).join(""),
           bracket: deck.format === "commander" ? a.bracket : null,
           art: cover || deck.cards.map(c => rows[c.sid]).find(Boolean) || null };
}

// ---------- the editor ----------
export const pinned = (deck, sid) => (deck.pinned || []).includes(sid);

// own_of: ✓ exactly this printing (not pinned: any) · ≈ other printing · ⚑ in a built deck (only with built_consumes)
// · "have/need" · ✗ missing
export function ownOf(deck, count, sid, rows, own, usage = {}, builtConsumes = false) {
  const r = rows[sid];
  let have = own.id[sid] || 0;
  const other = own.name[r.name] || 0;
  if (!pinned(deck, sid)) have = other;
  const used = (usage[r.name] || []).reduce((n, [, k]) => n + k, 0);
  if (builtConsumes && other >= count && other - used < count) return "⚑";
  if (have >= count) return "✓";
  if (other >= count) return "≈";
  const m = Math.max(have, other);
  return m ? `${m}/${count}` : "✗";
}

export const LIST_SORT_KEYS = { 0: "count", 1: "name", 2: "cmc", 3: "price", 4: "own" };
const priceOf = r => (r.eur != null ? r.eur : r.eur_foil);
// list_sort_key -> an array compared element by element (Python tuples)
function sortKey(sort, count, r, own) {
  if (!sort) return [r.cmc || 0, r.name];
  return { count: [count, r.name], name: [lower(r.name)], cmc: [r.cmc || 0, r.name],
           price: [(priceOf(r) || 0) * count, r.name], own: [{ "✓": 0, "≈": 1 }[own] ?? 2, r.name] }[LIST_SORT_KEYS[sort[0]]];
}
const cmpTuple = (a, b) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] === b[i]) continue;
    if (typeof a[i] === "number" && typeof b[i] === "number") return a[i] - b[i];
    return D.cmpStr(String(a[i]), String(b[i]));
  }
  return a.length - b.length;
};

// sort_list_by: tap on a column again = reversed; price descending first
export function sortListBy(sort, col) {
  if (!(col in LIST_SORT_KEYS)) return sort;
  return sort && sort[0] === col ? [col, !sort[1]] : [col, col === 3];
}

// fill_list: the deck list by groups -> [{head, label, n} | {sid, board, count, r, own, pinned, inUse}]
// Groups: Commander, the card types (games' type order), Extra Deck (Yu-Gi-Oh!), Sideboard / Side Deck, Maybeboard.
export function listRows(deck, rows, own, { game = "mtg", sort = null, usage = {}, builtConsumes = false } = {}) {
  const g = deckGame(game), groups = [];
  const cmdrs = (deck.commanders || []).filter(s => rows[s]).map(s => [1, s, "commander"]);
  if (cmdrs.length) groups.push(["Commander", cmdrs]);
  let main = deck.cards.filter(c => (c.board || "main") === "main" && rows[c.sid]).map(c => [c.count, c.sid, "main"]);
  const extra = main.filter(x => g.deckZone(rows[x[1]]) === "extra");
  main = main.filter(x => !extra.includes(x));
  for (const [key, label] of [...g.typeOrder, ["Other", "Sonstige"]]) {
    const items = main.filter(x => g.cardType(rows[x[1]]) === key);
    if (items.length) groups.push([label, items]);
  }
  if (extra.length) groups.push(["Extra Deck", extra]);
  const zones = Object.values(g.deckRules || {}).some(r => r.size_main);
  for (const [b, label] of [["side", zones ? "Side Deck" : "Sideboard"], ["maybe", "Maybeboard"]]) {
    const items = deck.cards.filter(c => c.board === b && rows[c.sid]).map(c => [c.count, c.sid, b]);
    if (items.length) groups.push([label, items]);
  }
  const desc = !!(sort && sort[1]), out = [];
  for (const [label, items] of groups) {
    out.push({ head: true, label, n: items.reduce((s, x) => s + x[0], 0) });
    const keyed = items.map(x => {
      const o = ownOf(deck, x[0], x[1], rows, own, usage, builtConsumes);
      return [sortKey(sort, x[0], rows[x[1]], o), x, o];
    });
    keyed.sort((a, b) => cmpTuple(a[0], b[0]) * (desc ? -1 : 1));
    for (const [, [count, sid, board], o] of keyed) {
      const r = rows[sid];
      out.push({ head: false, sid, board, count, r, own: o, price: (priceOf(r) || 0) * count,
                 pinned: pinned(deck, sid), inUse: usage[r.name] || [] });
    }
  }
  return out;
}

// how many of this card (by name) are in the main deck + commanders
export function deckCount(deck, rows, name) {
  return (deck.commanders || []).filter(s => rows[s]?.name === name).length +
    deck.cards.filter(c => (c.board || "main") === "main" && rows[c.sid]?.name === name).reduce((n, c) => n + c.count, 0);
}

// remove_one: one copy fewer (exactly this printing if it is in, else any of that name)
export function removeOne(deck, rows, r) {
  const main = deck.cards.filter(c => (c.board || "main") === "main");
  const hit = main.find(c => c.sid === r.id) || main.find(c => rows[c.sid]?.name === r.name);
  if (!hit) return false;
  D.addCard(deck, hit.sid, -1, "main");
  return true;
}

// change: a list row d more/fewer (commander: removed)
export function change(deck, sid, board, d) {
  if (board === "commander") {
    if (d < 0 && (deck.commanders || []).includes(sid)) { deck.commanders = deck.commanders.filter(s => s !== sid); return true; }
    return false;
  }
  D.addCard(deck, sid, d, board);
  return true;
}

// move: to another board (commander -> one copy into the board)
export function move(deck, sid, old, nw) {
  if (old === "commander") {
    deck.commanders = deck.commanders.filter(s => s !== sid);
    D.addCard(deck, sid, 1, nw);
  } else {
    const n = deck.cards.find(c => c.sid === sid && (c.board || "main") === old)?.count || 0;
    D.addCard(deck, sid, -n, old);
    D.addCard(deck, sid, n, nw);
  }
}

// set_commander: out of the main deck if in it; a second one only with Partner/Background -> format commander.
// Returns true when the format had to change.
export function setCommander(deck, rows, r) {
  const cm = deck.commanders = deck.commanders || [];
  if (cm.includes(r.id)) return false;
  const c = deck.cards.find(x => x.sid === r.id && (x.board || "main") === "main");
  if (c) D.addCard(deck, r.id, -1, "main");
  if (cm.length >= 2 || (cm.length && !String(r.keywords || "").includes("Partner") &&
      !(String(r.type_line || "") + String(rows[cm[0]]?.oracle_text || "")).includes("Background"))) cm.length = 0;
  cm.push(r.id);
  const was = deck.format;
  deck.format = "commander";
  return was !== "commander";
}

// owned_print: your own printing of the same card (sid) – or null (you own this one, or none)
export function ownedPrint(r, own) {
  if (!r || own.id[r.id]) return null;
  return own.pref[r.name] || null;
}

// swappable: {deck sid: your own sid} for the cards you have in another printing only
export function swappable(deck, rows, own) {
  const out = {};
  for (const sid of D.allIds(deck)) {
    const r = rows[sid];
    if (r && !own.id[sid] && own.pref[r.name]) out[sid] = own.pref[r.name];
  }
  return out;
}

// _swap: printings in the deck {old: new} (counts merged, pins move along)
export function swap(deck, mapping) {
  if (!mapping || !Object.keys(mapping).length) return false;
  deck.commanders = (deck.commanders || []).map(s => mapping[s] || s);
  const cards = [];
  for (const c of deck.cards) {
    const sid = mapping[c.sid] || c.sid;
    const hit = cards.find(x => x.sid === sid && (x.board || "main") === (c.board || "main"));
    if (hit) hit.count += c.count; else cards.push({ ...c, sid });
  }
  deck.cards = cards;
  if (deck.pinned?.length) deck.pinned = [...new Set(deck.pinned.map(s => mapping[s] || s))].sort();
  return true;
}

// pin_print: newSid = exactly this printing (pinned), "" = any printing again
export function pinPrint(deck, sid, newSid) {
  const pins = (deck.pinned || []).filter(s => s !== sid);
  if (newSid) {
    if (newSid !== sid) swap(deck, { [sid]: newSid });
    pins.push(newSid);
  }
  deck.pinned = [...new Set(pins)].sort();
}

// ---------- undo in the editor (DeckEditor.changed / step: initial state + 5 steps) ----------
export class History {
  constructor(deck) { this.list = [structuredClone(deck)]; this.pos = 0; this.saved = 0; }
  push(deck) {
    this.list.length = this.pos + 1;
    this.list.push(structuredClone(deck));
    if (this.list.length > 6) { this.list.shift(); this.saved -= 1; }
    this.pos = this.list.length - 1;
  }
  can(d) { return this.pos + d >= 0 && this.pos + d < this.list.length; }
  step(d) { if (!this.can(d)) return null; this.pos += d; return structuredClone(this.list[this.pos]); }
  get dirty() { return this.pos !== this.saved; }
  markSaved() { this.saved = this.pos; }
}

// ---------- opening-hand chances (collection/playtest.py, ui/qtesting.py) ----------
function comb(n, k) {   // math.comb – exact enough in doubles for decks (n ≤ 250)
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = r * (n - k + i) / i;
  return r;
}
// p_at_least: the chance to see at least k of `hits` cards among `seen` drawn from `deck` (hypergeometric)
export function pAtLeast(deck, hits, seen, k = 1) {
  if (hits <= 0 || seen <= 0 || deck <= 0) return k > 0 ? 0 : 1;
  seen = Math.min(seen, deck);
  const total = comb(deck, seen);
  let miss = 0;
  for (let i = 0; i < Math.min(k, hits + 1); i++) if (seen - i <= deck - hits) miss += comb(hits, i) * comb(deck - hits, seen - i);
  return Math.max(0, Math.min(1, 1 - miss / total));
}
export const seenByTurn = (rules, turn) => (rules.hand ?? 7) + Math.max(0, turn - 1) + (rules.draw_first ? 1 : 0);
export const TURNS = [2, 3];
export const chances = (n, k, rules, turns = TURNS) => [pAtLeast(n, k, rules.hand ?? 7), ...turns.map(t => pAtLeast(n, k, seenByTurn(rules, t)))];
// qtesting.pct
export const pct = p => (p >= 0.0995 || p === 0 ? `${pyRound(p * 100).toFixed(0)} %` : `${pyRound(p * 100, 1).toFixed(1)} %`);   // Python's format: ties to even

// games.<g>.playtest_groups(): card types, the deck functions (deck_roles), plus the game's own
export function playtestGroups(game = "mtg") {
  const g = deckGame(game);
  const out = g.typeOrder.map(([k, label]) => [label, r => g.cardType(r) === k])
    .concat(Object.entries(g.deckRoles()).map(([name, [rx]]) => [name, r => rx.test(r.oracle_text || "")]));
  if (game === "pokemon") out.unshift(["Basic Pokémon", r => g.playtestBasic(r)]);
  if (game === "lorcana") out.push(["Inkable", r => String(r.frame_effects || "").includes("inkable")]);
  return out;
}

// qtesting.library: one row per copy of the main board (Extra Deck apart)
export function library(deck, rows, game = "mtg") {
  const g = deckGame(game), lib = [], extra = [];
  for (const c of deck.cards) {
    const r = rows[c.sid];
    if (!r || (c.board || "main") !== "main") continue;
    for (let i = 0; i < c.count; i++) (g.deckZone(r) === "extra" ? extra : lib).push(r);
  }
  return { lib, extra };
}

// chance_items as data: {facts: [[text, vars]], mulligan: p | null, groups: [[name, count, p…]], cards: [[name, count, p…]],
// others: n (one row "Each other card (n)") | 0} – null without cards
export function chanceTable(deck, rows, game = "mtg") {
  const g = deckGame(game), rules = { ...g.playtest };
  const { lib, extra } = library(deck, rows, game);
  if (!lib.length) return null;
  const counts = new Map();
  for (const r of lib) {
    const k = g.deckNameKey(r), label = k === r.name ? r.name : `${r.name} (${k})`;
    counts.set(label, (counts.get(label) || 0) + 1);
  }
  const n = lib.length;
  const facts = [["{n} cards in the deck", { n }], ["opening hand {n}", { n: rules.hand ?? 7 }]];
  if (rules.prizes) facts.push(["{n} prize cards", { n: rules.prizes }]);
  if (extra.length) facts.push(["Extra Deck {n}", { n: extra.length }]);
  if (rules.draw_first) facts.push(["first player draws on turn 1", {}]);
  const basics = rules.mulligan === "basic" ? lib.filter(r => g.playtestBasic(r)).length : null;
  const mulligan = basics === null ? null : 1 - pAtLeast(n, basics, rules.hand ?? 7);
  const groups = [];
  for (const [name, test] of playtestGroups(game)) {
    const k = lib.filter(test).length;
    if (k) groups.push([name, k, ...chances(n, k, rules)]);
  }
  const ones = [...counts].filter(([, k]) => k === 1).map(([nm]) => nm);
  const singleton = ones.length >= 0.8 * counts.size;
  const many = [...counts].filter(([, k]) => !singleton || k > 1)
    .sort((a, b) => b[1] - a[1] || D.cmpStr(a[0], b[0]));
  const cards = many.map(([nm, k]) => [nm, k, ...chances(n, k, rules)]);
  const others = singleton && ones.length ? ones.length : 0;
  return { facts, mulligan, groups, cards, others, otherP: others ? chances(n, 1, rules) : null };
}
