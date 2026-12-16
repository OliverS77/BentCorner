// Trading – 1:1 port of the desktop's collection/trade.py: friends' libraries, wishlist, lists, trade cards,
// export/import (.bentcorner, CSV, text), trade proposal, lists after a trade.
import * as ExportText from "./exporttext.js";
//
// The desktop keeps files; here the same documents live in the store of the game (ctx.store):
//   coll "friends"  one object per friend = friends/<id>.json (id = the friend's profile ID)
//   coll "lists"    id "lists"    = lists.json    {wish: [{id, name}], have: [{id, name, items: {uid: n}, …}], custom: […]}
//                   id "wishlist" = wishlist.json {version: 1, items: [{name, count, set, number, note, added, list}]}
// Trade cards: field "trade" (count) on the copies of your own collection = the list "Tauschkarten" (id "trade").
//
// Use: const t = await Trade.load(store, coll, opts); t.addWish(…); …; await t.save()  – like the desktop, every
// function works on the documents in memory (synchronously); save() writes what changed. coll = the collection object
// (logic/collection.js, desktop API). opts: matchingIds(text, ids, filters) -> Set of card ids for automatic lists
// (the card search; without it: no filter), deckNames() -> {card name: count in decks}, conditions (logic/conditions.js
// – fromText for CSV imports), now() for tests.
// Not ported: the *_in variants that write into ANOTHER game's files (the page loads that game's Trade instead),
// game_overview (reads other games' files), drop_examples (examples never existed on the web).
import { hexId, now as timeNow, pyRound, pyReprFloat } from "./py.js";
import * as decks from "./decks.js";
import { readText } from "./tradefile.js";

export const COLL_FRIENDS = "friends";
export const COLL_LISTS = "lists";
export const MAIN_WISH = "main", MAIN_HAVE = "trade";
export const MAGIC = new TextEncoder().encode("BENTCORNER1\n");
export const EXT = ".bentcorner";
export const SAFE_ID = /^[A-Za-z0-9_-]{1,40}$/;   // friend/list ids (file names on the desktop): harmless characters only
export const SHAREABLE = ["wish", "have"];          // own lists always stay private

// Does scanning a card take it off this wishlist (wishhit)? Per list, default on (Oliver/lead 14.11.) – stored only
// when off ("scan_keep"), so devices that don't know the field keep the default (trade.scan_removes).
export function scanRemoves(x) { return !x?.scan_keep; }

const int = v => Math.trunc(Number(v));
const clone = o => JSON.parse(JSON.stringify(o));

// Python's sorted(key=…) with a tuple key: stable, element by element
function sortBy(list, key) {
  const cmp = (a, b) => {
    for (let i = 0; i < a.length; i++) {
      if (a[i] === b[i]) continue;
      if (typeof a[i] === "string") return decks.cmpStr(a[i], b[i]);
      return a[i] < b[i] ? -1 : 1;
    }
    return 0;
  };
  return list.map((x, i) => [key(x), i, x]).sort((p, q) => cmp(p[0], q[0]) || p[1] - q[1]).map(x => x[2]);
}

// Condition from a CSV column – stand-in for logic/conditions.js (cards/conditions.py from_text) until it exists
const COND_IMPORT = { mint: "mint", mt: "mint", m: "mint", "near mint": "near_mint", near_mint: "near_mint", nm: "near_mint",
  "nm/m": "near_mint", excellent: "excellent", ex: "excellent", "lightly played": "excellent", "slightly played": "excellent",
  sp: "excellent", good: "good", gd: "good", "light played": "light_played", light_played: "light_played",
  "moderately played": "light_played", mp: "light_played", played: "played", pl: "played", "heavily played": "played",
  hp: "played", poor: "poor", po: "poor", damaged: "poor", dmg: "poor", dm: "poor" };
const COND_MOX = { mint: "Mint", near_mint: "Near Mint", excellent: "Lightly Played", good: "Lightly Played",
  light_played: "Moderately Played", played: "Heavily Played", poor: "Damaged" };
const PLAIN_CONDITIONS = {
  fromText(text, source = "") {
    const t = String(text || "").trim().toLowerCase().replaceAll("-", " ");
    if (!t) return null;
    if (t === "lp") return ["cardmarket", "manabox"].includes(source) ? "light_played" : "excellent";
    return COND_IMPORT[t] ?? null;
  },
  moxfield(e) { return COND_MOX[e.cond] || "Near Mint"; },
};

export const itemPrice = it => (it.foil ? it.eur_foil : it.eur);   // collection.price

// collection.scryfall_id: "<scryfall-id>_<face>" -> "<scryfall-id>"
export function scryfallId(cardId) {
  cardId = String(cardId || "");
  const at = cardId.lastIndexOf("_");
  const sid = at < 0 ? "" : cardId.slice(0, at), face = at < 0 ? cardId : cardId.slice(at + 1);
  return /^\d+$/.test(face) && sid ? sid : cardId;
}

// Python's truthiness (empty list/dict/string, 0, None are false)
const truthy = v => v !== null && v !== undefined && v !== false && v !== 0 && v !== "" &&
  !(Array.isArray(v) && !v.length) && !(typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);

// {card name: count} of a friend's library (all printings combined).
export function friendCardsByName(d) {
  const out = {};
  for (const c of d.cards || []) {
    const name = c.length > 5 ? c[5] : null;
    if (name) out[name] = (out[name] || 0) + int(c[4] || 1);
  }
  return out;
}

// Key of a wish: name|set|number – without set/number = "any version"; a print with language/finish (e.g. from a log)
// gets |lang|foil on top, so a German foil and the English copy stay two entries.
export function wishKey(w) {
  let key = `${w.name}|${String(w.set || "").toLowerCase()}|${w.number || ""}`;
  if (w.set && (w.lang || w.foil)) key += `|${w.lang || "en"}|${w.foil ? 1 : 0}`;
  return key;
}

// Own trade cards: [[copy, count]] – field "trade" on the collection copies.
export const tradeable = items => items.filter(it => it.trade).map(it => [it, Math.min(int(it.trade || 0), int(it.count ?? 1))]);

export const cardRow = (it, count) => [String(it.set).toLowerCase(), String(it.number), it.lang || "en", it.foil ? 1 : 0, int(count), it.name];

// combine same card/language/foil
export function merged(cards) {
  const m = new Map();
  for (const c of cards) {
    const key = JSON.stringify([c[0], c[1], c[2], c[3]]);
    if (m.has(key)) m.get(key)[4] += c[4];
    else m.set(key, [...c]);
  }
  return [...m.values()];
}

// the same print once with its count – „2× Counterspell“ on the receipt, the booking info and the import's list (lead
// 02.11.; ONE helper since 10.11. – there were three copies): set, number, language, finish and name; rows
// [set, nr, lang, foil, n, name, …] or objects {set, number, lang, foil, name, count} – copies, the input stays as it is.
// (merged() above is the export's: the desktop's key without the name)
export function samePrint(list) {
  const m = new Map();
  for (const x of list) {
    const arr = Array.isArray(x);
    const k = JSON.stringify(arr ? [x[0], x[1], x[2], x[3] ? 1 : 0, x[5]] : [x.set, x.number, x.lang, x.foil ? 1 : 0, x.name]);
    const o = m.get(k);
    if (!o) m.set(k, arr ? [...x] : { ...x });
    else if (arr) o[4] += x[4];
    else o.count += x.count;
  }
  return [...m.values()];
}

// Missing cards of all decks: {name: {need, have, missing, decks: [deck name]}} – a card in several decks counts once.
export function deckNeeds(deckList, rowsById, ownedNames) {
  const out = {};
  for (const deck of deckList) {
    const need = new Map();
    for (const sid of deck.commanders || []) { const r = rowsById[sid]; if (r) need.set(r.name, (need.get(r.name) || 0) + 1); }
    for (const c of deck.cards || []) {
      if ((c.board || "main") !== "main") continue;
      const r = rowsById[c.sid];
      if (r) need.set(r.name, (need.get(r.name) || 0) + int(c.count ?? 1));
    }
    for (const [name, n] of need) {
      const have = ownedNames[name] || 0;
      if (have >= n) continue;
      const e = out[name] = out[name] || { need: 0, have, missing: 0, decks: [] };
      e.need = Math.max(e.need, n);
      e.missing = Math.max(0, e.need - have);
      e.decks.push(deck.name || "Deck");
    }
  }
  return out;
}

// What matches? get: the friend's cards I want (wishlist + missing deck cards), give: my trade cards they want.
// prices: {name: price €}. -> {get: [[name, count, price]], give: […], get_sum, give_sum}
export function proposal(myItems, myWants, friendD, ownedNames, prices, myHave = null) {
  const theirs = friendCardsByName(friendD);
  const get = [];
  for (const [name, want] of Object.entries(myWants)) {
    const n = Math.min(want, theirs[name] || 0);
    if (n > 0) get.push([name, n, prices[name] ?? null]);
  }
  const mine = {};
  for (const [it, n] of myHave !== null ? myHave : tradeable(myItems)) mine[it.name] = (mine[it.name] || 0) + n;
  const give = [];
  for (const w of friendD.wants || []) {
    const name = w[0], want = int(w[1] || 1);
    const n = Math.min(want, mine[name] || 0);
    if (n > 0) give.push([name, n, prices[name] ?? null]);
  }
  const total = rows => pyRound(rows.reduce((s, [, n, p]) => s + (p || 0) * n, 0), 2);
  const byPrice = rows => sortBy(rows, t => [-(t[2] || 0)]);
  return { get: byPrice(get), give: byPrice(give), get_sum: total(get), give_sum: total(give) };
}

// ---------- Export / import formats ----------
export const TEXT_FORMATS = [["bentcorner", "Bent°Corner (for friends, with wishlist)"], ["manabox", "ManaBox (CSV)"],
  ["moxfield", "Moxfield (CSV)"], ["deckbox", "Deckbox (CSV)"], ["text", "Text list (Arena/MTGO)"],
  ["excel", "Excel spreadsheet (CSV)"]];
export const COLUMNS = [["count", "Anzahl"], ["name", "Name"], ["set", "Set"], ["number", "Nummer"], ["lang", "Sprache"],
  ["foil", "Foil"], ["rarity", "Seltenheit"], ["price", "Preis"], ["mv", "Manawert"], ["type", "Typ"], ["text", "Regeltext"]];
export const PRESET_COLUMNS = { excel: ["count", "name", "set", "number", "lang", "foil", "rarity", "price"] };
// card text in a shared file (legal 05.11.): never for these games, and elsewhere only with the "Quelle" column
export const NO_TEXT_GAMES = ["lorcana"];
export const WISH_COLUMNS = ["count", "name", "set"];   // a wish list row: only these (legal 05.11.)
// the columns "Share collection" offers for this game: type and rules text not for Lorcana (= trade.columns_for)
export const columnsFor = game => COLUMNS.filter(([k]) => !(NO_TEXT_GAMES.includes(game) && (k === "type" || k === "text")));

// -> object for our own format. what: "all" | "trade" | "lists" (have: [[copy, count]]) | "none".
// library: additionally send the whole collection (field "lib"; with what="all" it is already in "c").
export function buildExport(profile, items, what = "all", wishItems = null, deckMissing = null, have = null, library = false, now = timeNow()) {
  let cards = [];
  if (what === "lists") cards = (have || []).filter(([, n]) => n > 0).map(([it, n]) => cardRow(it, n));
  else if (what === "trade") cards = tradeable(items).filter(([, n]) => n > 0).map(([it, n]) => cardRow(it, n));
  else if (what === "all") cards = items.map(it => cardRow(it, it.count ?? 1));
  const wants = (wishItems || []).map(w => [w.name, int(w.count ?? 1), w.set || "", w.number || ""]);
  for (const [name, e] of Object.entries(deckMissing || {}))
    if (e.missing > 0 && !wants.some(x => x[0] === name)) wants.push([name, e.missing, "", ""]);
  const out = { v: 1, app: "BentCorner", id: profile.id, name: profile.name || "", back: profile.back ?? null, date: now,
                what, c: merged(cards), w: wants };
  if (library && what !== "all") out.lib = merged(items.map(it => cardRow(it, it.count ?? 1)));
  return out;
}

async function zpipe(bytes, stream) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
}

// a friend file unpacked: at most 50 MB (review H2-7 – a real one with a big library is a few MB)
export const FILE_MAX = 50 << 20;

// .bentcorner file bytes: MAGIC + zlib(JSON)
export async function bentcornerBytes(data) {
  const z = await zpipe(new TextEncoder().encode(JSON.stringify(data)), new CompressionStream("deflate"));
  const out = new Uint8Array(MAGIC.length + z.length);
  out.set(MAGIC);
  out.set(z, MAGIC.length);
  return out;
}

// Python's csv.writer (QUOTE_MINIMAL, "\r\n")
function csvLine(fields, delim) {
  const one = f => {
    const s = f === null || f === undefined ? "" : String(f);
    return s.includes(delim) || s.includes('"') || s.includes("\r") || s.includes("\n") ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const line = fields.map(one);
  return (line.length === 1 && line[0] === "" ? '""' : line.join(delim)) + "\r\n";
}
const pyStr = v => (typeof v === "number" ? (Number.isInteger(v) && Math.abs(v) < 1e16 ? String(v) : pyReprFloat(v)) : String(v ?? ""));

// CSV with freely chosen columns (semicolon, for Excel; the text starts with a BOM like utf-8-sig).
// groups: [{count, name, set, number, lang, foil, rarity, eur, eur_foil, sid}], dbRows: {sid: row} for mv/type/text
// game: the cards' game – Lorcana never gets type or rules text; with rules text the row's source comes last
// as "Quelle" (logic/exporttext.js, legal 05.11.); locale: Set of sids from ygo-locale (YGOJSON). A wish list row (g.wish)
// only ever gets count, name and set – card data only for cards you own (today the groups come from the collection only)
export function exportCustom(groups, columns, dbRows = null, game = null, locale = null) {
  dbRows = dbRows || {};
  const names = Object.fromEntries(COLUMNS);
  const allowed = new Set(columnsFor(game).map(([k]) => k));
  columns = columns.filter(c => allowed.has(c));
  const source = columns.includes("text") && ExportText.SOURCE[game] ? ExportText.SOURCE[game] : null;
  let out = "\ufeff" + csvLine([...columns.map(c => names[c]), ...(source ? ["Quelle"] : [])], ";");
  for (const g of groups) {
    const r = dbRows[g.sid] || {};
    const p = g.foil ? g.eur_foil : g.eur;
    const vals = { count: g.count, name: g.name, set: g.set, number: g.number, lang: (g.lang || "en").toUpperCase(),
                   foil: g.foil ? "ja" : "", rarity: g.rarity || "", price: p == null ? "" : pyRound(p, 2).toFixed(2).replace(".", ","),
                   mv: "cmc" in r ? (r.cmc === null ? "" : pyReprFloat(Number(r.cmc))) : "", type: r.type_line ?? "", text: r.oracle_text ?? "" };
    if (g.wish) for (const k of Object.keys(vals)) if (!WISH_COLUMNS.includes(k)) vals[k] = "";
    out += csvLine([...columns.map(c => pyStr(vals[c])),
                    ...(source ? [g.wish ? "" : source + (game === "yugioh" && locale?.has?.(g.sid) ? ExportText.YGOJSON : "")] : [])], ";");
  }
  return out;
}

// "4 Lightning Bolt (2X2) 117" – Arena/MTGO/Moxfield text.
export const exportText = groups => groups.map(g => `${g.count} ${g.name} (${String(g.set).toUpperCase()}) ${g.number}` +
  (g.foil ? " *F*" : "")).join("\n") + "\n";

export function exportDeckbox(groups, conditions = PLAIN_CONDITIONS) {
  const lang = { en: "English", de: "German", fr: "French", it: "Italian", es: "Spanish", pt: "Portuguese", ja: "Japanese",
                 ko: "Korean", ru: "Russian", zhs: "Chinese", zht: "Traditional Chinese" };
  let out = csvLine(["Count", "Tradelist Count", "Name", "Edition", "Card Number", "Condition", "Language", "Foil"], ",");
  for (const g of groups)
    out += csvLine([g.count, g.trade_count ?? 0, g.name, String(g.set).toUpperCase(), g.number, conditions.moxfield(g),
                    lang[g.lang || "en"] || "English", g.foil ? "foil" : ""].map(pyStr), ",");
  return out;
}

// CSV / text import: ONE reader – tradefile.js (Python's csv + str.strip/splitlines, parity fixture against the desktop's
// collection/trade.py); the copy that lived here went (ports 10.11., after-ship ballast – its own strip/splitlines weren't Python's)
export { csvRows, parseCsv, parseText } from "./tradefile.js";

// file bytes -> {kind: "bentcorner"|"csv"|"text", data}: own friend files here (zlib JSON), the rest tradefile.readText
export async function readFile(bytes) {
  bytes = new Uint8Array(bytes);
  if (MAGIC.every((b, i) => bytes[i] === b)) {
    const raw = await (await import("./ticket.js")).inflateCapped(bytes.subarray(MAGIC.length), FILE_MAX);   // H2-7
    const d = JSON.parse(new TextDecoder().decode(raw));
    if (d.app !== "BentCorner" || !d.id) throw new Error("Not a Bent°Corner file");
    return { kind: "bentcorner", data: d };
  }
  return readText(new TextDecoder("utf-8").decode(bytes));
}

// ---------- The documents of one game ----------
export class Trade {
  static async load(store, coll = null, opts = {}) {
    const [lists, wishlist, friends] = await Promise.all([store.get(COLL_LISTS, "lists"), store.get(COLL_LISTS, "wishlist"),
                                                          store.all(COLL_FRIENDS)]);
    return new Trade(store, coll, opts, lists, wishlist, friends);
  }

  constructor(store, coll, opts, lists, wishlist, friends) {
    this.store = store;
    this.coll = coll;
    this.opts = opts;
    this.now = opts.now || timeNow;
    this.newId = opts.newId || hexId;   // uuid4().hex[:n]
    this.conditions = opts.conditions || PLAIN_CONDITIONS;
    this.listsDoc = lists ? strip(lists) : {};
    this.wishItems = (wishlist && wishlist.items) || [];
    this.friendDocs = new Map((friends || []).map(f => [f.id, strip(f)]));
    this.dirty = new Set();
    this.removed = new Set();
    this.ruleCache = new Map();
  }

  // writes what changed (lists, wishlist, friends)
  async save() {
    const jobs = [];
    if (this.dirty.has("lists")) jobs.push(this.store.put(COLL_LISTS, { id: "lists", ...this.listsDoc }));
    if (this.dirty.has("wishlist")) jobs.push(this.store.put(COLL_LISTS, { id: "wishlist", version: 1, items: this.wishItems }));
    for (const key of this.dirty) if (key.startsWith("friend:")) {
      const d = this.friendDocs.get(key.slice(7));
      if (d) jobs.push(this.store.put(COLL_FRIENDS, d));
    }
    for (const fid of this.removed) jobs.push(this.store.del(COLL_FRIENDS, fid));
    await Promise.all(jobs);
    this.dirty.clear();
    this.removed.clear();
  }

  // ---------- Friends ----------
  // All imported libraries, newest first.
  friends() {
    return sortBy([...this.friendDocs.values()].map(d => this.repair(d)), d => [-(d.imported || 0)]).map(clone);
  }

  // Fix old bugs: a name stored as "<PySide6.QtQml.QJSValue …>" becomes empty.
  repair(d) {
    if (String(d.name || "").startsWith("<PySide6.")) { d.name = ""; this.saveFriend(d); }
    return d;
  }

  friend(fid) {
    const d = this.friendDocs.get(String(fid || ""));
    return d ? clone(d) : null;
  }

  saveFriend(d) {
    const fid = String(d.id || "");
    if (!SAFE_ID.test(fid)) throw new Error(`invalid friend id ${JSON.stringify(fid.slice(0, 20))}`);
    const out = { ...d };
    delete out.file;
    this.friendDocs.set(fid, out);
    this.removed.delete(fid);
    this.dirty.add("friend:" + fid);
  }

  removeFriend(fid) {
    if (this.friendDocs.delete(String(fid))) { this.removed.add(String(fid)); this.dirty.delete("friend:" + fid); }
  }

  setFriendFolder(fid, folder) {
    const d = this.friend(fid);
    if (d) { d.folder = folder || ""; this.saveFriend(d); }
  }

  renameFriend(fid, name) {
    const d = this.friend(fid);
    if (d) { d.name = [...String(name).trim()].slice(0, 40).join("") || d.name || ""; this.saveFriend(d); }
  }

  // {card name: [[friend ID, name, card back, count]]} for the activated friends (chips).
  holders(activeIds) {
    const out = {};
    const active = new Set(activeIds);
    for (const d of this.friends()) {
      if (!active.has(d.id)) continue;
      for (const [name, n] of Object.entries(friendCardsByName(d))) (out[name] = out[name] || []).push([d.id, d.name || "?", d.back ?? null, n]);
    }
    return out;
  }

  // Parsed file -> friend library (saved). Bent°Corner files keep their ID (update), unless asNew.
  // fallback: the name of a friend file without one – the page passes it in the user's language (desktop tr("Friend"))
  friendFromImport(parsed, name = null, fid = null, asNew = false, fallback = "Friend") {
    const now = this.now();
    let out;
    if (parsed.kind === "bentcorner") {
      const d = parsed.data;
      const keepId = !asNew && SAFE_ID.test(String(d.id || ""));   // a strange id from a file: a new one
      out = { id: keepId ? d.id : this.newId(32), name: name || d.name || fallback, back: d.back ?? null, date: d.date || now,
              imported: now, what: d.what ?? null, cards: d.c || [], wants: d.w || [], source: "bentcorner" };
      const lib = d.lib != null ? d.lib : (d.what === "all" ? d.c : null);
      if (lib != null) out.library = lib;
    } else {
      const rows = parsed.data.map(r => r.slice(0, 7));   // no condition (only on collection import)
      out = { id: fid || this.newId(32), name: name || fallback, back: null, date: now, imported: now, what: "all", cards: rows,
              wants: [], source: parsed.kind, library: rows };
    }
    const old = this.friend(out.id);
    if (old && !asNew) {
      out.name = name || old.name || out.name;   // a name you assigned yourself stays
      out.previous = (old.cards || []).length;
      out.folder = old.folder || "";
    }
    this.saveFriend(out);
    return out;
  }

  // ---------- Wishlist ----------
  // Wishes – all (without the cards of own lists) or only those of the given lists; raw: really everything.
  wishes(listIds = null, raw = false) {
    const items = this.wishItems;
    if (listIds === null) {
      if (raw) return items;
      const custom = new Set(this.readLists().custom.map(x => x.id));
      return custom.size ? items.filter(w => !custom.has(w.list || MAIN_WISH)) : items;
    }
    const ids = new Set(listIds);
    return items.filter(w => ids.has(w.list || MAIN_WISH));
  }

  saveWishes(items) {
    this.wishItems = items;
    this.dirty.add("wishlist");
  }

  addWish(name, count = 1, setCode = null, number = null, note = "", listId = MAIN_WISH) {
    if (listId === MAIN_WISH) this.revive(MAIN_WISH);
    const items = this.wishes(null, true);
    for (const it of items) {
      if (it.name === name && (it.set || null) === setCode && (it.list || MAIN_WISH) === listId &&
          (!setCode || String(it.number || "") === String(number || ""))) {
        it.count = int(it.count ?? 1) + int(count);
        this.saveWishes(items);
        return items;
      }
    }
    items.push({ name, count: int(count), set: setCode, number, note, added: this.now(), list: listId });
    this.saveWishes(items);
    return items;
  }

  // Pin/unpin a wish. Unpinning: becomes "any version" (and is merged with an existing one).
  setPinned(key, listId, pinned, setCode = null, number = null) {
    const items = this.wishes(null, true);
    const me = items.find(w => wishKey(w) === key && (w.list || MAIN_WISH) === listId);
    if (!me) return;
    if (pinned) { me.set = setCode; me.number = number; }
    else {
      me.set = me.number = null;
      const same = items.find(w => w !== me && w.name === me.name && !w.set && (w.list || MAIN_WISH) === listId);
      if (same) { same.count = int(same.count ?? 1) + int(me.count ?? 1); items.splice(items.indexOf(me), 1); }
    }
    this.saveWishes(items);
  }

  // Set the count of a wish in a list – 0 removes it.
  setWishCount(key, listId, n) {
    const items = this.wishes(null, true);
    for (const w of [...items]) if (wishKey(w) === key && (w.list || MAIN_WISH) === listId) {
      if (n > 0) w.count = int(n);
      else items.splice(items.indexOf(w), 1);
    }
    this.saveWishes(items);
  }

  // Remove a wish – without setCode all printings of this card, without listId from all lists.
  removeWish(name, setCode = null, listId = null) {
    const items = this.wishes(null, true).filter(it => !(it.name === name && (setCode === null || (it.set || null) === setCode) &&
                                                       (listId === null || (it.list || MAIN_WISH) === listId)));
    this.saveWishes(items);
    return items;
  }

  // ---------- Lists ----------
  readLists() {   // a fresh copy each time, like reading lists.json
    const d = clone(this.listsDoc);
    const wish = (d.wish || []).filter(x => x.id), have = (d.have || []).filter(x => x.id), custom = (d.custom || []).filter(x => x.id);
    // the default lists may be deleted – they come back by themselves as soon as something lands on them again
    // (a star on a card, a copy marked for trade)
    const gone = (d.gone || []).filter(g => (g === MAIN_WISH || g === MAIN_HAVE) && !this.mainUsed(g));
    if (!gone.includes(MAIN_WISH) && !wish.some(x => x.id === MAIN_WISH)) wish.unshift({ id: MAIN_WISH, name: "Wunschliste" });
    if (!gone.includes(MAIN_HAVE) && !have.some(x => x.id === MAIN_HAVE)) have.unshift({ id: MAIN_HAVE, name: "Tauschkarten" });
    const out = { wish, have, custom };
    if (gone.length) out.gone = gone;
    return out;
  }

  // A deleted default list is wanted again (a card starred): it stays from now on.
  revive(lid) {
    const gone = this.listsDoc.gone;
    if (Array.isArray(gone) && gone.includes(lid)) this.writeLists({ ...clone(this.listsDoc), gone: gone.filter(g => g !== lid) });
  }

  // Is there something on a deleted default list again? Wishlist: a wish without its own list; trade cards: a copy in
  // the collection marked for trade.
  mainUsed(lid) {
    if (lid === MAIN_WISH) return this.wishItems.some(w => (w.list || MAIN_WISH) === MAIN_WISH);
    return (this.coll ? this.coll.items : []).some(it => int(it.trade || 0) > 0);
  }

  writeLists(d) {
    this.listsDoc = d;
    this.dirty.add("lists");
    this.ruleCache.clear();
  }

  // kind "wish" | "have" | "custom" -> [{id, name, …}] (the default list always first)
  lists(kind) { return this.readLists()[kind]; }

  // New list. rule (trade lists only): automatic list {filters, text, keep, no_decks}. shared: visible to friends.
  // top: first of its kind, above the default list too (the library's list column). (The desktop's game= is not ported.)
  addList(kind, name, example = false, rule = null, shared = false, top = false) {
    const d = this.readLists();
    const lid = this.newId(10);
    const entry = { id: lid, name: String(name).trim() || ({ have: "Liste", custom: "Liste" }[kind] || "Wunschliste") };
    if (kind === "have") { entry.items = {}; if (rule) entry.rule = rule; }
    if (example) entry.example = true;
    if (shared && SHAREABLE.includes(kind)) entry.shared = true;
    if (top) d[kind].unshift(entry);
    else d[kind].push(entry);
    this.writeLists(d);
    return lid;
  }

  // the wishlist's "Remove automatically when scanning" (trade.set_scan_remove)
  setScanRemove(lid, on) {
    const d = this.readLists();
    for (const x of d.wish) if (x.id === lid) {
      if (on) delete x.scan_keep;
      else x.scan_keep = true;
    }
    this.writeLists(d);
  }

  setShared(kind, lid, on) {
    const d = this.readLists();
    for (const x of d[kind]) if (x.id === lid) {
      if (on && SHAREABLE.includes(kind)) x.shared = true;
      else delete x.shared;
    }
    this.writeLists(d);
  }

  // Move list src before (or after) list target.
  reorderList(kind, src, target, after = false) {
    const d = this.readLists();
    const rows = d[kind];
    const x = rows.find(r => r.id === src);
    if (!x || src === target) return;
    rows.splice(rows.indexOf(x), 1);
    let i = rows.findIndex(y => y.id === target);
    if (i < 0) i = rows.length - (after ? 1 : 0);
    rows.splice(i + (after ? 1 : 0), 0, x);
    this.writeLists(d);
  }

  renameList(kind, lid, name) {
    const d = this.readLists();
    for (const x of d[kind]) if (x.id === lid && String(name).trim()) x.name = String(name).trim();
    this.writeLists(d);
  }

  // Delete a list. The list's wishes go with it. The default lists only with coll (deleted on purpose in the library):
  // then there simply is none until something lands on it again – trade cards: the copies are no longer marked for trade.
  removeList(kind, lid, coll = null) {
    if ((lid === MAIN_WISH || lid === MAIN_HAVE) && coll === null) return;
    if (lid === MAIN_HAVE) this.clearList(kind, lid, coll);
    const d = this.readLists();
    d[kind] = d[kind].filter(x => x.id !== lid);
    if (lid === MAIN_WISH || lid === MAIN_HAVE) d.gone = [...new Set([...(d.gone || []), lid])].sort();
    this.writeLists(d);
    if (kind === "wish" || kind === "custom") this.saveWishes(this.wishes(null, true).filter(w => (w.list || MAIN_WISH) !== lid));
  }

  kindOf(lid) {
    const d = this.readLists();
    return ["wish", "have", "custom"].find(k => d[k].some(x => x.id === lid)) || null;
  }

  // Content of a list, uniform: [{name, set, number, count, lang, foil, uid}] (items = collection, for trade lists)
  listEntries(kind, lid, items) {
    if (kind === "wish" || kind === "custom")
      return this.wishes([lid]).map(w => ({ name: w.name, set: w.set ?? null, number: w.number ?? null, count: int(w.count ?? 1),
                                            lang: w.lang ?? null, foil: !!w.foil, uid: null }));
    const out = this.haveItems(items, [lid]).map(([it, n]) => ({ name: it.name, set: String(it.set || "").toLowerCase() || null,
      number: it.number ?? null, count: n, lang: it.lang || "en", foil: !!it.foil, uid: it.uid ?? null }));
    const names = this.havePrintNames(lid);
    for (const [pk, n] of Object.entries(this.havePrints(lid))) {
      const [sc, num, lang, foil] = pk.split("|").concat(["", "", "en", "0"]).slice(0, 4);
      out.push({ name: names[pk] || "", set: sc || null, number: num || null, count: int(n), lang: lang || "en", foil: foil === "1", uid: null });
    }
    return out.filter(e => e.name && e.count > 0);
  }

  // Put entries into a list – counts are added. Trade lists: own copies (as many as there are), the rest as a printing.
  putEntries(kind, lid, entries, coll = this.coll) {
    if (kind === "wish" || kind === "custom") {
      const items = this.wishes(null, true);
      for (const e of entries) {
        const sc = String(e.set || "").toLowerCase() || null;
        const num = sc ? e.number ?? null : null;
        // a print keeps its language and finish ("As list" from a log: a German foil is not the English copy)
        const lang = sc ? e.lang || null : null, foil = sc ? !!e.foil : false;
        const me = items.find(w => w.name === e.name && (w.set || null) === sc && String(w.number || "") === String(num || "") &&
                                   (w.lang || null) === lang && !!w.foil === foil && (w.list || MAIN_WISH) === lid);
        if (me) me.count = int(me.count ?? 1) + int(e.count);
        else {
          const w = { name: e.name, count: int(e.count), set: sc, number: num, note: "", added: this.now(), list: lid };
          if (lang) w.lang = lang;
          if (foil) w.foil = true;
          items.push(w);
        }
      }
      this.saveWishes(items);
      return;
    }
    const d = this.readLists();
    const entry = d.have.find(x => x.id === lid);
    if (!entry) return;
    const owned = new Map(coll.items.map(it => [it.uid, it]));
    for (const e of entries) {
      let left = int(e.count);
      const cands = owned.has(e.uid) ? [owned.get(e.uid)] : coll.items.filter(it => it.name === e.name &&
        (!e.set || String(it.set || "").toLowerCase() === String(e.set || "").toLowerCase()) &&
        (!e.number || String(it.number || "") === String(e.number)));
      for (const it of cands) {
        if (left <= 0) break;
        const have = this.haveCount(it, lid);
        const room = int(it.count ?? 1) - have;
        if (room <= 0) continue;
        const add = Math.min(room, left);
        left -= add;
        if (lid === MAIN_HAVE) coll.update(it.uid, { trade: have + add });
        else (entry.items = entry.items || {})[it.uid] = have + add;
      }
      if (left > 0 && e.set) {
        const pk = `${String(e.set || "").toLowerCase()}|${e.number || ""}|${e.lang || "en"}|${e.foil ? 1 : 0}`;
        const pr = entry.prints = entry.prints || {};
        pr[pk] = int(pr[pk] || 0) + left;
        (entry.print_names = entry.print_names || {})[pk] = e.name;
      }
    }
    this.writeLists(d);
  }

  // Empty a list (the list itself stays).
  clearList(kind, lid, coll = this.coll) {
    if (kind === "wish" || kind === "custom") {
      this.saveWishes(this.wishes(null, true).filter(w => (w.list || MAIN_WISH) !== lid));
      return;
    }
    if (lid === MAIN_HAVE) for (const it of coll.items) if (int(it.trade || 0)) coll.update(it.uid, { trade: 0 });
    const d = this.readLists();
    for (const x of d.have) if (x.id === lid) { x.items = {}; x.prints = {}; x.print_names = {}; }
    this.writeLists(d);
  }

  // Copy of a list (also into another kind) -> new id.
  copyList(kind, lid, coll = this.coll, toKind = null, name = null) {
    toKind = toKind || kind;
    const src = this.lists(kind).find(x => x.id === lid);
    if (!src) return null;
    const nw = this.addList(toKind, name || src.name);
    this.putEntries(toKind, nw, this.listEntries(kind, lid, coll.items), coll);
    return nw;
  }

  // Move a list into another kind (default lists are copied and emptied) -> new id.
  moveList(kind, lid, toKind, coll = this.coll) {
    if (toKind === kind) return lid;
    const nw = this.copyList(kind, lid, coll, toKind);
    if (lid === MAIN_WISH || lid === MAIN_HAVE) this.clearList(kind, lid, coll);
    else this.removeList(kind, lid);
    return nw;
  }

  // Put list lid into intoLid and delete it afterwards (default lists: only empty them).
  mergeLists(kind, lid, intoKind, intoLid, coll = this.coll) {
    if (kind === intoKind && lid === intoLid) return;
    this.putEntries(intoKind, intoLid, this.listEntries(kind, lid, coll.items), coll);
    if (lid === MAIN_WISH || lid === MAIN_HAVE) this.clearList(kind, lid, coll);
    else this.removeList(kind, lid);
  }

  // Entries of a list for display: [{key, name, extra, count, red}] – key for changeEntry.
  entryRows(kind, lid, coll = this.coll) {
    let out = [];
    if (kind === "wish" || kind === "custom") {
      const agg = new Map();
      for (const w of this.wishes([lid])) {
        const key = wishKey(w);
        let extra = w.set ? `${String(w.set || "").toUpperCase()} #${w.number ?? "None"}` : "";
        if (extra && w.foil) extra += " · Foil";
        if (extra && (w.lang || "en") !== "en") extra += ` · ${w.lang.toUpperCase()}`;
        if (!agg.has(key)) agg.set(key, { key, name: w.name, count: 0, red: false, extra });
        agg.get(key).count += int(w.count ?? 1);
      }
      out = [...agg.values()];
    } else {
      for (const [it, n] of this.haveItems(coll.items, [lid])) {
        let extra = `${String(it.set || "").toUpperCase()} #${it.number ?? "None"}` + (it.foil ? " · Foil" : "");
        if ((it.lang || "en") !== "en") extra += ` · ${(it.lang || "en").toUpperCase()}`;
        out.push({ key: it.uid, name: it.name, extra, count: n, red: false, max: int(it.count ?? 1) });   // + only up to the copies you have
      }
      const names = this.havePrintNames(lid);
      for (const [pk, n] of Object.entries(this.havePrints(lid))) {
        const [sc, num, , foil] = pk.split("|").concat(["", "", "en", "0"]).slice(0, 4);
        out.push({ key: "p:" + pk, name: names[pk] || pk, count: int(n), red: true, extra: `${sc.toUpperCase()} #${num}` + (foil === "1" ? " · Foil" : "") });
      }
    }
    return sortBy(out.filter(e => e.count > 0), e => [e.name, e.extra]);
  }

  // Change an entry of a list: delta +1 / -1 / null (= remove completely).
  changeEntry(kind, lid, key, delta, coll = this.coll) {
    if (kind === "wish" || kind === "custom") {
      const items = this.wishes(null, true);
      const mine = items.filter(w => wishKey(w) === key && (w.list || MAIN_WISH) === lid);
      if (!mine.length) return;
      if (delta === null || (delta < 0 && mine.reduce((s, w) => s + int(w.count ?? 1), 0) <= 1))
        for (const w of mine) items.splice(items.indexOf(w), 1);
      else mine[0].count = Math.max(1, int(mine[0].count ?? 1) + delta);
      this.saveWishes(items);
    } else if (String(key).startsWith("p:")) {
      const pk = String(key).slice(2);
      const n = this.havePrints(lid)[pk] || 0;
      this.setHavePrint(lid, pk, delta === null ? 0 : Math.max(0, n + delta));
    } else {
      const it = coll.get(key);
      if (!it) return;
      let n = this.haveCount(it, lid);
      n = delta === null ? 0 : Math.max(0, Math.min(int(it.count ?? 1), n + delta));
      if (lid === MAIN_HAVE) coll.update(key, { trade: n });
      else this.setHave(lid, key, n);
    }
  }

  // State of all lists (for "Undo" after merging/moving).
  snapshotLists(coll = this.coll) {
    return { lists: clone(this.listsDoc), wishes: clone(this.wishItems),
             trade: Object.fromEntries(coll.items.map(it => [it.uid, int(it.trade || 0)])) };
  }

  restoreLists(snap, coll = this.coll) {
    if (snap.lists) this.writeLists(clone(snap.lists));
    if (snap.wishes) this.saveWishes(clone(snap.wishes));
    const old = snap.trade || {};
    for (const it of coll.items) { const n = old[it.uid] || 0; if (int(it.trade || 0) !== n) coll.update(it.uid, { trade: n }); }
  }

  // ---------- Automatic trade lists ----------
  isAuto(lid) { return this.readLists().have.some(x => x.id === lid && x.rule); }

  // {uid: count} of an automatic list: all own cards matching the saved search; per name "keep" copies stay (and,
  // if wanted, what is in decks). The cheapest copies are kept, the valuable ones go into the trade.
  ruleCounts(x, items = null) {
    items = items === null ? (this.coll ? this.coll.items : []) : items;
    const rule = x.rule || {};
    const key = JSON.stringify([x.id, rule, items.length, items.reduce((s, it) => s + int(it.count ?? 1), 0)]);
    if (this.ruleCache.has(key)) return this.ruleCache.get(key);
    const f = Object.fromEntries(Object.entries(rule.filters || {}).filter(([k]) => k !== "owned"));
    const rng = { ...(f.ranges || {}) };
    delete f.ranges;
    const [lo, hi] = rng.price || [null, null];   // price: that of your own copy (foil, language …)
    delete rng.price;
    if (Object.keys(rng).length) f.ranges = rng;
    const text = rule.text || "";
    let ok = null;
    if ((text || Object.entries(f).some(([k, v]) => k !== "no_tokens" && truthy(v))) && this.opts.matchingIds) {
      try { ok = new Set(this.opts.matchingIds(text, [...new Set(items.map(it => scryfallId(it.id)))], f)); } catch (e) { ok = new Set(); }
    }
    const cand = items.filter(it => {
      if (ok !== null && !ok.has(scryfallId(it.id))) return false;
      const p = itemPrice(it);
      return !((lo != null && (p || 0) < lo) || (hi != null && (p || 0) > hi));
    });
    const keep = Math.max(0, int(rule.keep || 0));
    const inDecks = rule.no_decks && this.opts.deckNames ? this.opts.deckNames() : {};
    const byName = new Map();
    for (const it of cand) { const k = it.name || ""; if (!byName.has(k)) byName.set(k, []); byName.get(k).push(it); }
    const out = {};
    for (const [name, its] of byName) {
      let hold = keep + int(inDecks[name] || 0);
      for (const it of sortBy(its, i => [itemPrice(i) || 0])) {
        const n = int(it.count ?? 1);
        const take = Math.min(n, hold);
        hold -= take;
        if (n - take > 0) out[it.uid] = n - take;
      }
    }
    if (this.ruleCache.size > 50) this.ruleCache.clear();
    this.ruleCache.set(key, out);
    return out;
  }

  // How many of this collection copy are in list lid.
  haveCount(it, lid) {
    if (lid === MAIN_HAVE) return Math.min(int(it.trade || 0), int(it.count ?? 1));
    const x = this.readLists().have.find(y => y.id === lid);
    if (!x) return 0;
    const src = x.rule ? this.ruleCounts(x) : (x.items || {});
    return Math.min(int(src[it.uid] || 0), int(it.count ?? 1));
  }

  // {uid: count} of an own list (not for "Tauschkarten" – those are stored on the copies).
  haveCounts(lid) {
    const x = this.readLists().have.find(y => y.id === lid);
    return x ? { ...(x.rule ? this.ruleCounts(x) : (x.items || {})) } : {};
  }

  setHave(lid, uid, n) {
    const d = this.readLists();
    for (const x of d.have) if (x.id === lid) {
      const items = x.items = x.items || {};
      if (n > 0) items[uid] = int(n);
      else delete items[uid];
    }
    this.writeLists(d);
  }

  // {"set|number|lang|foil": count} – printings in a trade list that are not (yet) in the collection.
  havePrints(lid) { const x = this.readLists().have.find(y => y.id === lid); return x ? { ...(x.prints || {}) } : {}; }
  havePrintNames(lid) { const x = this.readLists().have.find(y => y.id === lid); return x ? { ...(x.print_names || {}) } : {}; }

  setHavePrint(lid, key, n, name = null) {
    const d = this.readLists();
    for (const x of d.have) if (x.id === lid) {
      const pr = x.prints = x.prints || {}, names = x.print_names = x.print_names || {};
      if (n > 0) { pr[key] = int(n); if (name) names[key] = name; }
      else { delete pr[key]; delete names[key]; }
    }
    this.writeLists(d);
  }

  // Own cards from lists: [[copy, count]] – per copy the maximum across the lists.
  haveItems(items, listIds = null) {
    const d = this.readLists().have;
    const ids = listIds === null ? d.map(x => x.id) : [...listIds];
    const custom = Object.fromEntries(d.filter(x => ids.includes(x.id)).map(x => [x.id, x.rule ? this.ruleCounts(x, items) : (x.items || {})]));
    const out = [];
    for (const it of items) {
      let n = 0;
      for (const lid of ids) n = Math.max(n, lid === MAIN_HAVE ? int(it.trade || 0) : int((custom[lid] || {})[it.uid] || 0));
      n = Math.min(n, int(it.count ?? 1));
      if (n > 0) out.push([it, n]);
    }
    return out;
  }

  // ---------- After a trade: update the lists ----------
  // Traded: given-away copies (taken: [{uid, n}] from the booking) leave the trade cards and own trade lists, received
  // cards (got: [set, number, language, foil, count, name]) leave the wishlists – only the traded count.
  // -> [fewer trade list entries, fewer wishes]
  afterTrade(coll, taken, got, fromHave = true, fromWish = true) {
    let nHave = 0, nWish = 0;
    if (fromHave && taken && taken.length) {
      const byUid = new Map();
      for (const tk of taken) byUid.set(tk.uid, (byUid.get(tk.uid) || 0) + int(tk.n || 1));
      for (const [uid, n] of byUid) {
        const it = coll.get(uid);
        if (it && int(it.trade || 0) > 0) {
          const k = Math.min(n, int(it.trade));
          coll.update(uid, { trade: int(it.trade) - k });
          nHave += k;
        }
      }
      const d = this.readLists();
      let changed = false;
      for (const x of d.have) {
        const items = x.items || {};
        for (const [uid, n] of byUid) if (uid in items) {
          const left = int(items[uid]) - n;
          nHave += Math.min(n, int(items[uid]));
          if (left > 0) items[uid] = left;
          else delete items[uid];
          changed = true;
        }
      }
      if (changed) this.writeLists(d);
    }
    if (fromWish && got && got.length) {
      const items = this.wishes(null, true);
      const custom = new Set(this.readLists().custom.map(x => x.id));
      let changed = false;
      for (const c of got) {
        const name = c.length > 5 ? c[5] : "";
        let n = int(c[4] || 1);
        // exactly this printing first, then "any version"
        const cands = sortBy(items.filter(w => w.name === name && !custom.has(w.list || MAIN_WISH)),
                             w => [!(String(w.set || "").toLowerCase() === String(c[0]).toLowerCase() && String(w.number || "") === String(c[1])) ? 1 : 0]);
        for (const w of cands) {
          if (n <= 0) break;
          const k = Math.min(n, int(w.count ?? 1));
          w.count = int(w.count ?? 1) - k;
          n -= k;
          nWish += k;
          changed = true;
        }
      }
      if (changed) this.saveWishes(items.filter(w => int(w.count ?? 1) > 0));
    }
    return [nHave, nWish];
  }
}

// store objects carry the store's own fields (_k, _t …) – not part of the desktop documents
function strip(o) {
  const out = {};
  for (const [k, v] of Object.entries(o)) if (!k.startsWith("_")) out[k] = v;
  if (out.id === "lists") delete out.id;
  return out;
}
