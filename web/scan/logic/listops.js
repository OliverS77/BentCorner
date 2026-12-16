// Lists in the library and on the card page – the desktop's ui/librarycore.py (pick_list, _list_owned, list_match,
// list_counts, list_entry, _list_filter, refresh_lists/_wish_add/_wish_set/_have_set/_have_print_set/_list_toggle/
// _have_all, the star) and ui/qlibrary.py (the lists column: counts per list, listStep, listPin, dropOnList) on top of
// logic/trade.js (the Trade class, 1:1 collection/trade.py – the documents "lists"/"wishlist" in the game's store).
// No DOM. Two halves:
//
// 1. Pure functions for the library (lib.js / lib-lists.js hand in a loaded Trade, the copies and the pack's rows):
//      shownName(x, tr)                       a list's name as shown (the default lists translated, like tr(x["name"]))
//      overview(trade, items, {wishPrice, itemPrice}) -> [{kind, lists: [{id, name, main, count, value, shared, auto}]}]
//      listArt(trade, kind, lid, items, {wishPrice, itemPrice, printOfName}) -> card id   qtrade_lists._list_value_art
//      listOwned(trade, lid, items)            librarycore._list_owned
//      wantMode(trade, kind, lid, items)       pick_list: "mine" for trade lists and own lists you own, else "all"
//      listMatch(w, r, mode)                   librarycore.list_match (3 print+language+finish, 2 print, 1 name, 0)
//      cheapestIds(rows, names, price)         carddb.cheapest_ids_for_names on the pack's rows
//      listFilter(trade, kind, lid, mode, {rows, price}) -> {keep(r), any: Set of ids "any version"}
//      mineCopies(trade, kind, lid, items, keep) -> copies of the list with the LIST's count (list_counts on copies)
//      allCounts(trade, kind, lid, rows, mode) -> Map(id -> count on the list)   (list_counts on the pack's rows)
//      entryFor(trade, kind, lid, r, mode)     librarycore.list_entry for a wish list
//
// 2. Actions for scanner's card page (and the library's −/+): each loads the collection and the lists from the store,
//    changes them through Trade like the desktop, saves – the store's events ("lists", "items") let the library draw
//    again. store = ctx.store (the open game's), card = ctx.cards.get(id) ({id, name, set, number, lang?, foil?}).
//      listsFor(store, card)                   the section "My lists" of the card (refresh_lists) + onList (the star)
//      wish(store, card, {listId, anyVersion, count})      _wish_add
//      setWish(store, listId, key, n)                      _wish_set (0 = off the list)
//      setPinned(store, listId, key, pinned, card)         listPin / pinEntry: exactly this print <-> any version
//      addToList(store, card, listId, delta)               the library's −/+ (listStep) and dropOnList: +1 / −1 / 0 = off
//      setHave(store, listId, uid, n)                      _have_set (Tauschkarten: field "trade" of the copy)
//      setTrade(store, uid, n)                             = setHave(store, "trade", uid, n)
//      setHavePrint(store, listId, printKey, n, name)      _have_print_set (a print not in the collection, red)
//      haveAll(store, card, listId)                        _have_all: every own copy of the card on the list
//      newList(store, kind, name, card, {top})             new list (last, top: first) – with card: the card on it
//      putMissing(store, listId, rows, setCode)            Set completion: the missing prints onto a wish/own list
//      missingToWish(store, slots)                         a binder's missing pockets onto the main wish list
//      putEntries(store, kind, listId, entries)            the library's choice: several cards onto a list (qselect)
//      snapshot(store) / restore(store, snap)              "Undo" (trade.snapshotLists / restoreLists)
//    configure({matchingIds}) once: the card search for automatic trade lists (lib.js does it).
// Every action returns what listsFor returns afterwards (scanner draws the section again with it).
import { Trade, MAIN_WISH, MAIN_HAVE, SHAREABLE, wishKey } from "./trade.js";
import { Collection, scryfallId } from "./collection.js";

const int = v => Math.trunc(Number(v) || 0);
const low = s => String(s || "").toLowerCase();
export const KINDS = [["wish", "Wishlists"], ["have", "Trade lists"], ["custom", "Own lists"]];   // qlibrary.LIST_KINDS
const DEFAULT_NAMES = { Wunschliste: "Wishlist", Tauschkarten: "Trade cards" };   // stored in German (legacy_de)

// ---------- 1. the library ----------
// the name as shown: the default lists' stored German names translated (desktop: tr(x["name"]) for the main lists)
export function shownName(x, tr = s => s) {
  if (!x) return "";
  const main = x.id === MAIN_WISH || x.id === MAIN_HAVE;
  return main && DEFAULT_NAMES[x.name] ? tr(DEFAULT_NAMES[x.name]) : x.name;
}

// how many cards a list holds (qlibrary.lists: wishes summed, Tauschkarten = field trade, own trade lists = have_counts)
export function listCount(trade, kind, lid, items) {
  if (kind === "wish" || kind === "custom") return trade.wishes([lid]).reduce((s, w) => s + int(w.count ?? 1), 0);
  if (lid === MAIN_HAVE) return items.reduce((s, it) => s + Math.min(int(it.trade), int(it.count ?? 1)), 0);
  return Object.values(trade.haveCounts(lid)).reduce((s, n) => s + int(n), 0);
}

// the lists sheet: per kind its lists with count – value only when wishPrice/itemPrice are given (no prices: null)
export function overview(trade, items, { wishPrice = null, itemPrice = null } = {}) {
  return KINDS.map(([kind, title]) => ({
    kind, title,
    lists: trade.lists(kind).map(x => {
      const lid = x.id;
      let value = null;
      if (wishPrice && (kind === "wish" || kind === "custom"))
        value = trade.wishes([lid]).reduce((s, w) => s + (wishPrice(w) || 0) * int(w.count ?? 1), 0);
      else if (itemPrice && kind === "have")
        value = trade.haveItems(items, [lid]).reduce((s, [it, n]) => s + (itemPrice(it) || 0) * n, 0);
      return { kind, id: lid, name: x.name, main: lid === MAIN_WISH || lid === MAIN_HAVE, count: listCount(trade, kind, lid, items),
               value, shared: !!x.shared, shareable: SHAREABLE.includes(kind) && !x.example, auto: !!x.rule };
    }),
  }));
}

// a list's picture (qtrade_lists._list_value_art): its most valuable card – the first one when there are no prices (Core
// Orbit) or all cost the same. Wish/own lists: the cheapest print of the name counts (alarms.cheapest = wishPrice of
// "any version"), the picture is the name's newest print (carddb.by_names = printOfName); trade lists: the own copy.
// -> card id | null (an empty list, or no card data for the name)
export function listArt(trade, kind, lid, items, { wishPrice = null, itemPrice = null, printOfName = () => null } = {}) {
  const entries = trade.listEntries(kind, lid, items);
  let best = null;
  if (kind === "wish" || kind === "custom") {
    for (const e of entries) {
      const pr = (wishPrice && wishPrice({ name: e.name })) || 0;
      if (!best || pr > best[1]) best = [e, pr];
    }
    return best ? printOfName(best[0].name) : null;
  }
  const byUid = new Map(items.map(it => [it.uid, it]));
  for (const e of entries) {
    const it = byUid.get(e.uid);
    if (!it) continue;
    const pr = (itemPrice && itemPrice(it)) || 0;
    if (!best || pr > best[1]) best = [it, pr];
  }
  return best ? best[0].id : null;
}

// an own list whose prints are all in the collection (e.g. "As list" from a log): shown in "My collection"
export function listOwned(trade, lid, items) {
  const ws = trade.wishes([lid]);
  if (!ws.length || ws.some(w => !w.set || !w.number)) return false;
  const have = new Set(items.map(it => `${low(it.set)}|${String(it.number ?? "")}`));
  return ws.every(w => have.has(`${low(w.set)}|${String(w.number)}`));
}

// pick_list: wishlists under "All cards" (the cards are usually still missing), trade lists under "My collection"
export const wantMode = (trade, kind, lid, items) => (kind === "have" || (kind === "custom" && listOwned(trade, lid, items)) ? "mine" : "all");

// how well a list entry fits a row: 3 print + language + finish, 2 print, 1 name, 0 not at all ("All cards" only knows
// prints: language and finish don't count there)
export function listMatch(w, r, mode) {
  if (low(w.name) !== low(r.name)) return 0;
  if (!w.set || !w.number) return 1;
  if (`${low(w.set)}|${String(w.number)}` !== `${low(r.set)}|${String(r.number ?? "")}`) return 0;
  if (mode !== "mine" || !(w.lang || w.foil)) return 2;
  return (w.lang || "en") === (r.lang || "en") && !!w.foil === !!r.foil ? 3 : 0;
}

// carddb.cheapest_ids_for_names: {name (lower case): id of its cheapest PLAYABLE print} – no tokens/art series; gold
// borders, jumbo/oversize/World Championship/Collectors' Edition last; then COALESCE(eur, eur_foil, 1e9), newest first.
// (The desktop also puts the set types memorabilia/token/minigame/vanguard/funny last – the web pack has no set type.)
const SKIP_LAYOUT = new Set(["art_series", "token", "double_faced_token", "emblem"]);
const UNPLAYABLE = /jumbo|oversize|world championship|collectors' edition/;
export function cheapestIds(rows, names, price = r => ({ eur: r.eur, eur_foil: r.eur_foil })) {
  const want = new Set([...names].map(n => String(n || "").trim()).filter(Boolean).map(low));
  const best = new Map();
  if (!want.size) return best;
  const keyOf = r => {
    const p = price(r) || {};
    const bad = r.border_color === "gold" || UNPLAYABLE.test(low(r.set_name)) ? 1 : 0;
    return [bad, p.eur ?? p.eur_foil ?? 1e9, String(r.released || "")];
  };
  for (const r of rows) {
    const n = low(r.name);
    if (!want.has(n) || SKIP_LAYOUT.has(r.layout)) continue;
    const k = keyOf(r), cur = best.get(n);
    if (!cur || k[0] < cur[1][0] || (k[0] === cur[1][0] && (k[1] < cur[1][1] || (k[1] === cur[1][1] && k[2] > cur[1][2]))))
      best.set(n, [r.id, k]);
  }
  return new Map([...best].map(([n, [id]]) => [n, id]));
}

// _list_filter: -> {keep(r) for the rows of the mode, any: ids standing for a wish of "any version" (chip on the tile)}.
// "All cards": a loose wish = its cheapest print, an exact one = that print; "My collection": every own copy of a loose
// wish's name, an exact one that print (with language and finish if the entry has them). Trade lists: the copies on it.
export function listFilter(trade, kind, lid, mode, { rows = [], price } = {}) {
  if (kind === "wish" || kind === "custom") {
    const ws = trade.wishes([lid]);
    const loose = new Set(ws.filter(w => !w.set || !w.number).map(w => w.name));
    const exact = ws.filter(w => w.set && w.number);
    const lows = new Set([...loose].map(low));
    const prints = new Set(exact.map(w => `${low(w.set)}|${String(w.number)}`));
    const full = new Set(exact.filter(w => w.lang || w.foil).map(w => `${low(w.set)}|${String(w.number)}|${w.lang || "en"}|${!!w.foil}`));
    const anyFinish = new Set(exact.filter(w => !(w.lang || w.foil)).map(w => `${low(w.set)}|${String(w.number)}`));
    const mine = mode !== "all";
    const anyByName = mine ? new Map() : cheapestIds(rows, loose, price);
    const any = new Set(anyByName.values());
    const keep = r => {
      const p = `${low(r.set)}|${String(r.number ?? "")}`;
      if (!mine) return any.has(r.id) || prints.has(p);
      if (lows.has(low(r.name))) return true;
      return anyFinish.has(p) || full.has(`${p}|${r.lang || "en"}|${!!r.foil}`);
    };
    return { keep, any, anyByName };
  }
  return { keep: it => trade.haveCount(it, lid) > 0, any: new Set(), anyByName: new Map() };   // on copies; "All cards": see allCounts
}

// "My collection" with a list picked: the copies the filter keeps, each with the count ON THE LIST (list_counts – a wish
// counts on the copy it fits best, the first of equals; a trade list: how many of this copy are on it). Copies are copied.
export function mineCopies(trade, kind, lid, items, keep) {
  const kept = items.filter(keep).map(it => ({ ...it }));
  if (kind === "have") {
    for (const c of kept) c.count = trade.haveCount(c, lid);
    return kept;
  }
  for (const c of kept) c.count = 0;
  for (const w of trade.wishes([lid])) {
    let best = 0, at = null;
    for (const c of kept) { const m = listMatch(w, c, "mine"); if (m > best) { best = m; at = c; } }
    if (at) at.count += int(w.count ?? 1);
  }
  return kept;
}

// "All cards" with a list picked: id -> count on the list for the rows given (the rows the filter kept). A wish for "any
// version" counts on the print that stands for it (anyByName from listFilter, the tile with the chip "Any version") –
// the desktop's list_counts gives it to the first row of the card's name, which can leave that tile at 0.
export function allCounts(trade, kind, lid, rows, items, anyByName = new Map()) {
  const out = new Map();
  if (kind === "have") {   // trade lists show under "My collection"; without the pack's mode change: by print
    for (const [it, n] of trade.haveItems(items, [lid])) { const id = it.id; out.set(id, (out.get(id) || 0) + n); }
    return out;
  }
  const shown = new Set(rows.map(r => r.id));
  for (const w of trade.wishes([lid])) {
    const anyId = !w.set || !w.number ? anyByName.get(low(w.name)) : null;
    if (anyId && shown.has(anyId)) { out.set(anyId, (out.get(anyId) || 0) + int(w.count ?? 1)); continue; }
    let best = 0, at = null;
    for (const r of rows) { const m = listMatch(w, r, "all"); if (m > best) { best = m; at = r; } }
    if (at) out.set(at.id, (out.get(at.id) || 0) + int(w.count ?? 1));
  }
  return out;
}

// list_entry for a wish list: the key of the entry behind a row (the best fit), or null
export function entryFor(trade, lid, r, mode) {
  let best = 0, key = null;
  for (const w of trade.wishes([lid])) { const m = listMatch(w, r, mode); if (m > best) { best = m; key = wishKey(w); } }
  return key;
}

// ---------- 2. actions (card page, library −/+) ----------
// Trade's opts for every action (lib.js sets matchingIds once: automatic trade lists count with the card search)
let tradeOpts = {};
export function configure(opts) { tradeOpts = { ...opts }; }
async function open(store) {
  const coll = await Collection.load(store);
  return [coll, await Trade.load(store, coll, tradeOpts)];
}
async function done(store, coll, trade, card = null) {
  await trade.save();
  await coll.save(store);
  return card ? sectionOf(trade, coll, card) : null;
}
const printOf = card => ({ set: low(card.set_code || card.set) || null, number: card.number != null ? String(card.number) : null });
const ownOf = (coll, card) => (card.id ? coll.items.filter(it => it.id && scryfallId(it.id) === scryfallId(card.id)) : []);
const version = (sc, num) => (num ? `${String(sc || "").toUpperCase()} #${num}` : String(sc || "").toUpperCase());

// refresh_lists: [{kind, title, lists: [{kind, id, name, main, entries: [{key, text, n, here, red, max, any}], total,
// canThis, canAny, canAll, auto, dim}]}] + onList (the desktop's star: on a list as this print or as "any version").
// Texts are the desktop's English (title, "any version", "(not in the collection)"): the page passes them through tr().
function sectionOf(trade, coll, card) {
  const name = card.name, { set: mySet, number: myNum } = printOf(card);
  const named = coll.items.filter(it => it.name === name);
  const own = ownOf(coll, card);
  const mine = new Set(own.map(it => it.uid));
  const all = trade.wishes(null, true).filter(w => w.name === name);
  const sections = [];
  for (const [kind, title] of [["wish", "Wishlists"], ["custom", "Own lists"], ["have", "Trade lists"]]) {
    const sec = { kind, title, lists: [] };
    for (const x of trade.lists(kind)) {
      const lid = x.id, main = lid === MAIN_WISH || lid === MAIN_HAVE, entries = [];
      let canThis, canAny = false, canAll = false;
      if (kind === "wish" || kind === "custom") {
        const ws = all.filter(w => (w.list || MAIN_WISH) === lid);
        const hasThis = ws.some(w => w.set && low(w.set) === mySet && String(w.number ?? "") === String(myNum ?? ""));
        canThis = !!mySet && !hasThis;
        canAny = !ws.some(w => !w.set);
        ws.sort((a, b) => (!!a.set - !!b.set) || String(a.set || "").localeCompare(String(b.set || "")) || String(a.number ?? "").localeCompare(String(b.number ?? "")));
        for (const w of ws) entries.push({ key: wishKey(w), text: w.set ? version(w.set, w.number) : "any version", n: int(w.count ?? 1),
                                           here: !!w.set && low(w.set) === mySet && String(w.number ?? "") === String(myNum ?? ""),
                                           red: false, any: !w.set, max: null });
      } else {
        const auto = !!x.rule;
        for (const it of named) {
          const n = trade.haveCount(it, lid);
          if (n > 0) entries.push({ key: it.uid, uid: it.uid, text: [version(it.set, it.number), String(it.lang || "en").toUpperCase()].concat(it.foil ? ["Foil"] : []).join(" · "),
                                    n, here: mine.has(it.uid), red: false, any: false, max: int(it.count ?? 1) });
        }
        const names = trade.havePrintNames(lid);
        for (const [pk, n] of Object.entries(trade.havePrints(lid)).sort()) {
          if (names[pk] !== name || !(n > 0)) continue;
          const [sc, num, lang, foil] = pk.split("|").concat(["", "", "", ""]).slice(0, 4);
          entries.push({ key: "p:" + pk, print: pk, text: [version(sc, num), (lang || "en").toUpperCase()].concat(foil === "1" ? ["Foil"] : []).join(" · ") + "  (not in the collection)",
                         n: int(n), here: sc === mySet && num === String(myNum ?? ""), red: true, any: false, max: null });
        }
        canThis = own.some(it => trade.haveCount(it, lid) < int(it.count ?? 1)) && !auto;
        canAll = named.some(it => trade.haveCount(it, lid) < int(it.count ?? 1)) && !auto;
      }
      sec.lists.push({ kind, id: lid, name: x.name, main, entries, total: entries.reduce((s, e) => s + e.n, 0),
                       canThis, canAny, canAll, auto: !!x.rule, dim: kind === "have" && !entries.length && !named.length });
    }
    sections.push(sec);
  }
  const onList = all.some(w => !w.set || (low(w.set) === mySet && String(w.number ?? "") === String(myNum ?? ""))) ||
    trade.haveItems(own).length > 0 ||
    trade.lists("have").some(x => Object.entries(trade.havePrintNames(x.id)).some(([k, v]) => v === name &&
      k.split("|")[0].toLowerCase() === mySet && (k.split("|")[1] ?? "") === String(myNum ?? "")));
  return { sections, onList };
}

export async function listsFor(store, card) {
  const [coll, trade] = await open(store);
  return sectionOf(trade, coll, card);
}

// _wish_add: exactly this print, or any version
export async function wish(store, card, { listId = MAIN_WISH, anyVersion = false, count = 1 } = {}) {
  const [coll, trade] = await open(store);
  const { set, number } = printOf(card);
  if (anyVersion) trade.addWish(card.name, count, null, null, "", listId);
  else trade.addWish(card.name, count, set, number, "", listId);
  return done(store, coll, trade, card);
}

// _wish_set: the count of a wish (0 = off the list)
export async function setWish(store, listId, key, n, card = null) {
  const [coll, trade] = await open(store);
  trade.setWishCount(key, listId, Math.max(0, int(n)));
  return done(store, coll, trade, card);
}

// exactly this print <-> any version (pinning a loose wish: to the card given – the page's shown print)
export async function setPinned(store, listId, key, pinned, card) {
  const [coll, trade] = await open(store);
  const { set, number } = printOf(card || {});
  trade.setPinned(key, listId, !!pinned, pinned ? set : null, pinned ? number : null);
  return done(store, coll, trade, card);
}

// _have_set: n of this copy on a trade list (Tauschkarten: the copy's field "trade"), 0..count
export async function setHave(store, listId, uid, n, card = null) {
  const [coll, trade] = await open(store);
  const it = coll.get(uid);
  if (it) {
    const k = Math.max(0, Math.min(int(n), int(it.count ?? 1)));
    if (listId === MAIN_HAVE) coll.update(uid, { trade: k });
    else trade.setHave(listId, uid, k);
  }
  return done(store, coll, trade, card);
}
export const setTrade = (store, uid, n, card = null) => setHave(store, MAIN_HAVE, uid, n, card);

// _have_print_set: a print not in the collection on a trade list (red)
export async function setHavePrint(store, listId, printKey, n, name, card = null) {
  const [coll, trade] = await open(store);
  trade.setHavePrint(listId, printKey, Math.max(0, int(n)), name);
  return done(store, coll, trade, card);
}

// _have_all: every own copy of the card (every version) completely on the list
export async function haveAll(store, card, listId) {
  const [coll, trade] = await open(store);
  for (const it of coll.items.filter(x => x.name === card.name)) {
    if (listId === MAIN_HAVE) coll.update(it.uid, { trade: int(it.count ?? 1) });
    else trade.setHave(listId, it.uid, int(it.count ?? 1));
  }
  return done(store, coll, trade, card);
}

// The library's −/+ on a tile and "+ this one" (listStep / dropOnList / _list_toggle): delta > 0 puts this print on the
// list (wish lists: exactly this print – or one more of the entry that stands for it; trade lists: the next own copy of
// the print with room, without one a red print), delta < 0 takes one off, 0 takes the card off the list completely.
// card may carry lang/foil (a copy) – trade lists then prefer copies in that language.
export async function addToList(store, card, listId, delta = 1, { mode = "all" } = {}) {
  const [coll, trade] = await open(store);
  const kind = trade.kindOf(listId);
  if (!kind) return done(store, coll, trade, card);
  if (kind === "wish" || kind === "custom") {
    const key = entryFor(trade, listId, { name: card.name, set: card.set_code || card.set, number: card.number, lang: card.lang, foil: card.foil }, mode);
    if (delta > 0 && !key) {
      const { set, number } = printOf(card);
      trade.addWish(card.name, delta, set, number, "", listId);
    } else if (key) trade.changeEntry(kind, listId, key, delta === 0 ? null : delta);
    return done(store, coll, trade, card);
  }
  if (trade.isAuto(listId)) return done(store, coll, trade, card);   // an automatic list fills itself
  const own = ownOf(coll, card);
  const pref = own.filter(it => (it.lang || "en") === (card.lang || "en"));
  const its = pref.concat(own.filter(it => !pref.includes(it)));
  const { set, number } = printOf(card);
  const myPrints = Object.entries(trade.havePrints(listId)).filter(([pk]) => {
    const [sc, num] = pk.split("|");
    return sc === (set || "") && num === (number || "");
  });
  if (delta > 0) {
    let left = delta;
    for (const it of its) while (left > 0 && trade.haveCount(it, listId) < int(it.count ?? 1)) { trade.changeEntry(kind, listId, it.uid, 1, coll); left--; }
    if (left > 0 && !own.length) {   // not in the collection: a print (red in the list)
      const pk = `${set || ""}|${number || ""}|${card.lang || "en"}|${card.foil ? 1 : 0}`;
      trade.setHavePrint(listId, pk, int(trade.havePrints(listId)[pk] || 0) + left, card.name);
    }
  } else if (delta === 0) {
    for (const it of own) if (trade.haveCount(it, listId) > 0) trade.changeEntry(kind, listId, it.uid, null, coll);
    for (const [pk] of myPrints) trade.setHavePrint(listId, pk, 0);
  } else {
    let left = -delta;
    for (const it of its) while (left > 0 && trade.haveCount(it, listId) > 0) { trade.changeEntry(kind, listId, it.uid, -1, coll); left--; }
    for (const [pk, n] of myPrints) { if (left <= 0) break; const k = Math.min(int(n), left); trade.setHavePrint(listId, pk, int(n) - k); left -= k; }
  }
  return done(store, coll, trade, card);
}

// Set completion's "Missing (n) → list" (qcompletion.missingTo): the missing prints of a set onto a wish or own list –
// exactly these prints, English, one each; the ones already on the list are skipped. rows: the node's missing card rows
// (set_code/_set, number, name). -> how many went onto the list
export async function putMissing(store, listId, rows, setCode = "") {
  const [coll, trade] = await open(store);
  const entries = rows.map(m => ({ name: m.name, set: low(m._set || m.set_code || m.set || setCode) || null, number: m.number,
                                   count: 1, lang: "en", foil: false }));
  const have = new Set(trade.wishes([listId]).map(w => `${w.name}|${low(w.set)}|${String(w.number ?? "")}`));
  const add = entries.filter(e => !have.has(`${e.name}|${e.set || ""}|${String(e.number ?? "")}`));
  if (add.length) trade.putEntries("custom", listId, add, coll);
  await done(store, coll, trade);
  return add.length;
}

// The library's choice of several cards (qselect.toList / toTrade): trade.put_entries as the desktop calls it
export async function putEntries(store, kind, listId, entries) {
  const [coll, trade] = await open(store);
  trade.putEntries(kind, listId, entries, coll);
  await done(store, coll, trade);
}

// A binder's "Missing → wishlist" (qbinder.missingToWishlist): each missing pocket onto the main wish list, exactly
// this print, one each – trade.add_wish adds one more where the same print is already wished. slots: binders.missing().
// -> how many were added
export async function missingToWish(store, slots) {
  const known = slots.filter(s => s?.name);   // F4: a card not in the card data (no name) can't become a wish
  const [coll, trade] = await open(store);
  for (const s of known) trade.addWish(s.name, 1, s.set, s.number);
  await done(store, coll, trade);
  return known.length;
}

// The state of all lists (and the copies' "trade") – for "Undo" after deleting a list or taking a card off
export async function snapshot(store) {
  const [coll, trade] = await open(store);
  return trade.snapshotLists(coll);
}
export async function restore(store, snap) {
  const [coll, trade] = await open(store);
  trade.restoreLists(snap, coll);
  return done(store, coll, trade);
}

// A new list. With a card: the card on it right away (_new_list: exactly this print / one own copy). -> {id, section}
// top: first of its kind, as the desktop's list bar does it (qlibrary.newListNamed); the card page and Set completion
// put it last (_new_list, qcompletion.missingTo).
export async function newList(store, kind, name, card = null, { top = false } = {}) {
  const [coll, trade] = await open(store);
  const id = trade.addList(kind, String(name || "").trim(), false, null, false, top);
  await done(store, coll, trade);
  const section = card ? await addToList(store, card, id, 1) : null;
  return { id, section };
}
