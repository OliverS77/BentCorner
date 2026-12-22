// Binders: collection albums per game – 1:1 the desktop's collection/binders.py. Pure functions on a binder object plus
// the document they live in (the desktop's binders.json: {version: 1, binders: […]}), kept byte-equal with the desktop
// (test/binders.test.js replays tools/web_binders_fixture.py). No DOM.
//
// A binder: {id, name, cols, rows, slots: [slot …], created, updated}
// Slot: null (empty) or {sid, set, number, lang, foil, name} – whether you own the card follows from the collection
// (ownedMap); otherwise it is "still missing" (greyed out). Pages follow from the number of slots (cols × rows per page).
//
//   const bs = await Binders.load(store, {now, newId});   bs.list() / get(id) / put(b) / create(name, cols, rows) / remove(id)
//   await bs.save()                                        the document into the store (only when something changed)
//   perPage(b), pages(b), slotOf(row, lang, foil), addCards(b, rows, at), setSlot(b, i, slot), move(b, i, j),
//   moveTo(b, i, j), insertAt(b, j, slot), insertGap(b, i), removeSlot(b, i, close), value(b, owned, prices),
//   ownedMap(items), progress(b, owned), missing(b, owned), sharePayload(b, owned)
import { side } from "./backupplan.js";   // there: kept offline from the start, so loading a file never needs this module
export { side };
export const COLL = "lists";          // the store collection (beside "lists" and "wishlist")
export const DOC = "binders";         // the document's id
export const SIZES = [[3, 3], [4, 3], [2, 2]];   // 9-, 12- and 4-pocket pages (like real binder sleeves)

const int = v => Math.trunc(Number(v) || 0);
const ceilDiv = (a, b) => -Math.floor(-a / b);   // Python -(-a // b)
const clone = o => JSON.parse(JSON.stringify(o));
const hex = () => crypto.getRandomValues(new Uint8Array(16)).reduce((s, x) => s + x.toString(16).padStart(2, "0"), "");

// ---------- the document ----------
export class Binders {
  constructor(store, items, { now = () => Date.now() / 1000, newId = n => hex().slice(0, n) } = {}) {
    Object.assign(this, { store, items, now, newId, dirty: false });
  }
  static async load(store, opts = {}) {
    const d = await store.get(COLL, DOC);
    return new Binders(store, Array.isArray(d?.binders) ? clone(d.binders) : [], opts);
  }
  doc() { return { version: 1, binders: this.items }; }
  async save() {
    if (!this.dirty) return;
    await this.store.put(COLL, { id: DOC, ...clone(this.doc()) });
    this.dirty = false;
  }
  list() { return this.items; }
  get(bid) { return this.items.find(b => b.id === bid) || null; }
  put(b) {
    b.updated = this.now();
    const i = this.items.findIndex(x => x.id === b.id);
    if (i >= 0) this.items[i] = b; else this.items.push(b);
    this.dirty = true;
    return b;
  }
  // new(name, cols, rows): two pages of empty pockets
  create(name, cols = 3, rows = 3) {
    const now = this.now();
    const b = { id: this.newId(10), name: String(name || "").trim().slice(0, 60) || "Binder", cols: int(cols), rows: int(rows),
                slots: Array(int(cols) * int(rows) * 2).fill(null), created: now, updated: now };
    return this.put(b);
  }
  remove(bid) {
    this.items = this.items.filter(b => b.id !== bid);
    this.dirty = true;
  }
}

// ---------- one binder ----------
export const perPage = b => side(b.cols) * side(b.rows);

// number of pages (always even – spreads)
export function pages(b) {
  const n = Math.max(1, ceilDiv((b.slots || []).length, perPage(b)));
  return n + (n % 2);
}

// a slot from a card row
export function slotOf(row, lang = "en", foil = false) {
  return { sid: row.id || row.sid, set: String(row.set_code || row.set || "").toLowerCase(), number: String(row.number || ""),
           lang: lang || "en", foil: !!foil, name: row.name || "" };
}

// at least n slots, padded to whole spreads
function grow(b, n) {
  const spread = perPage(b) * 2;
  const slots = b.slots ||= [];
  const target = ceilDiv(Math.max(n, 1), spread) * spread;
  while (slots.length < target) slots.push(null);
}

// insert cards: from slot `at` (default: the first free one, or the end) – existing slots do not shift, free ones fill
export function addCards(b, rows, at = null) {
  const slots = b.slots ||= [];
  let i = at ?? (() => { const k = slots.findIndex(s => s === null); return k < 0 ? slots.length : k; })();
  for (const r of rows) {
    while (i < slots.length && slots[i] !== null) i++;
    grow(b, i + 1);
    slots[i] = r && typeof r === "object" && "sid" in r ? r : slotOf(r);
    i++;
  }
  grow(b, slots.length);
  return b;
}

export function setSlot(b, i, slot) {
  grow(b, i + 1);
  b.slots[i] = slot;
  return b;
}

// slot i to j (swaps with the content of j)
export function move(b, i, j) {
  grow(b, Math.max(i, j) + 1);
  const s = b.slots;
  [s[i], s[j]] = [s[j], s[i]];
  return b;
}

// after an insert: up to n empty slots at the end out again (the page count does not grow needlessly)
function trimTail(b, n) {
  const s = b.slots;
  while (n > 0 && s.length && s[s.length - 1] === null) { s.pop(); n--; }
}

// slot i to position j (between two slots): everything in between shifts by one – gaps too. j = position before the move
export function moveTo(b, i, j) {
  grow(b, Math.max(i, j) + 1);
  const s = b.slots;
  if (i === j || i + 1 === j) return b;
  const [x] = s.splice(i, 1);
  s.splice(j > i ? j - 1 : j, 0, x);
  grow(b, s.length);
  return b;
}

// a new card at position j, the rest shifts by one (gaps included)
export function insertAt(b, j, slot) {
  grow(b, j + 1);
  b.slots.splice(j, 0, slot);
  trimTail(b, 1);
  grow(b, b.slots.length);
  return b;
}

// an empty slot at position i (the rest shifts by one)
export function insertGap(b, i) {
  (b.slots ||= []).splice(i, 0, null);
  grow(b, b.slots.length);
  return b;
}

// empty a slot (close: take it out, the rest moves up)
export function removeSlot(b, i, close = false) {
  const s = b.slots || [];
  if (i >= 0 && i < s.length) {
    if (close) s.splice(i, 1);
    else s[i] = null;
  }
  grow(b, b.slots.length);
  return b;
}

// F4 (lead 11.11., PC = web: binders.key): a slot from the sync has only sid/lang/foil – set/number/name are derived and
// filled in by complete(); until then (or for a card not in the card data) never a crash, "" instead
// a slot with neither set nor number (an unknown card): "" – matches nothing, never „owned“ or „complete“ (else it met
// a copy without set/number, key "|"); otherwise the desktop's key
const rawKey = s => `${String(s?.set || "").toLowerCase()}|${String(s?.number || "")}`;
export const ownKey = s => (s?.set || s?.number ? rawKey(s) : "");
// fill set/number/name of slots that lack them from the card data (cardOf(sid) -> {set, number, name} | null); an unknown
// card keeps "" (the page says „unknown card“). -> how many slots were filled. Repairs binders that arrived earlier too.
export function complete(binders, cardOf) {
  let n = 0;
  for (const b of binders || []) {
    for (const s of b?.slots || []) {
      if (!s || (s.set && s.number && s.name)) continue;
      const c = s.sid ? cardOf(s.sid) : null;
      if (!c) { s.set ??= ""; s.number ??= ""; s.name ??= ""; continue; }
      s.set ||= String(c.set_code || c.set || "").toLowerCase();
      s.number ||= String(c.number || "");
      s.name ||= String(c.name || "");
      n++;
    }
  }
  return n;
}
// [value of all cards in the binder, value of the owned ones] – prices: {sid: price}
export function value(b, owned, prices) {
  let total = 0, have = 0;
  for (const s of b.slots || []) {
    if (!s) continue;
    const p = prices[s.sid] || 0;
    total += p;
    if (owned.get(ownKey(s))) have += p;
  }
  return [total, have];
}

// Map("set|number" -> count) of the collection – whether a slot is owned (language/foil ignored: the card is there)
export function ownedMap(items) {
  const out = new Map();
  for (const it of items) {
    const k = rawKey(it);   // byte-equal with the desktop's binders.owned_map (also "set|" for a number 0)
    out.set(k, (out.get(k) || 0) + int(it.count ?? 1));
  }
  return out;
}

// [owned, cards in the binder] – empty slots do not count
export function progress(b, owned) {
  const cards = (b.slots || []).filter(Boolean);
  return [cards.filter(s => owned.get(ownKey(s))).length, cards.length];
}

export const missing = (b, owned) => (b.slots || []).filter(s => s && !owned.get(ownKey(s)));

// for friends (put out): slots compact as [set, number, language, foil, owned?] or null – without names
export function sharePayload(b, owned) {
  return { v: 1, kind: "binder", id: b.id, name: b.name, cols: b.cols ?? 3, rows: b.rows ?? 3,
           slots: (b.slots || []).map(s => (s === null ? null : [String(s.set || ""), String(s.number || ""), s.lang || "en", s.foil ? 1 : 0, owned.get(ownKey(s)) ? 1 : 0])) };
}

// qprofile.binderTiles' order over all games: the own order (settings "binder_order", keys "game:id") first, the rest
// newest first (updated). rows: [{g, b}] -> sorted copy
export function orderTiles(rows, order = []) {
  const ord = Array.isArray(order) ? order : [];
  const at = r => { const i = ord.indexOf(`${r.g}:${r.b.id}`); return i < 0 ? ord.length : i; };
  return [...rows].sort((x, y) => at(x) - at(y) || (y.b.updated || 0) - (x.b.updated || 0));
}

// ---------- W2 (library 14.11.2026): the binder on the phone ----------
const sidOf = id => String(id || "").replace(/_\d+$/, "");
// "Cards into the binder", my collection first: my copies whose name holds q, one row per print with how many I have
// -> [{id, set, number, name, set_name, mine}] by name, then set
export function ownPrints(items, q) {
  q = String(q || "").trim().toLowerCase();
  if (!q) return [];
  const by = new Map();
  for (const it of items || []) {
    if (!String(it.name || "").toLowerCase().includes(q)) continue;
    const k = `${sidOf(it.id)}|${String(it.set || "").toLowerCase()}|${it.number}`;
    const m = by.get(k) || { id: it.id, set: String(it.set || "").toLowerCase(), number: String(it.number ?? ""), name: it.name,
                             set_name: it.set_name || "", mine: 0 };
    m.mine += int(it.count ?? 1);
    by.set(k, m);
  }
  return [...by.values()].sort((x, y) => x.name.localeCompare(y.name) || x.set.localeCompare(y.set));
}

// a friend's posted binder (relay.binder: slots [set, number, lang, foil, have?]) -> {b, owned} for the view, like
// qbinder.open_friend: find(set, number, lang, foil) -> {id, name} | null (the open game's pack; another game: null –
// the pocket keeps set and number); "have" as the friend states it
export function fromFriend(body, find = () => null) {
  const owned = new Map();
  const slots = (body?.slots || []).map(s => {
    if (!s) return null;
    const [set, number, lang, foil] = s;
    const hit = find(set, number, lang || "en", !!foil);
    const slot = { sid: hit ? sidOf(hit.id) : "", set: String(set || "").toLowerCase(), number: String(number ?? ""),
                   lang: lang || "en", foil: !!foil, name: hit?.name || "" };
    if (s.length > 4 && s[4]) owned.set(ownKey(slot), 1);
    return slot;
  });
  return { b: { id: body?.id || "", name: body?.name || "", cols: side(body?.cols), rows: side(body?.rows), slots }, owned };
}
