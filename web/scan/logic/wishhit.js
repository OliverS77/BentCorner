// Wishlist hits while scanning (lead/Gordon/legal 14.11.2026, 0.9.9) – the desktop's collection/wishhit.py (library,
// qtquick 27ed66b5), PC = web. A card that is really counted is checked against all own wishlists of the open game and
// taken off every list whose „Remove automatically when scanning“ is on (lists.json scan_keep, missing = on – library's
// trade.scanRemoves); friends' shared wishlists (their documents already here) only give names back.
//
//   r = await hit({ trade, card, game, nameOf })
//     trade: logic/trade.js Trade of the open game (fresh – this is what gets written), card: {name, set, number}
//     nameOf(list) -> the shown name (the main list's translated)
//     -> {lists: [{id, name, n, removed}], removed, undo: token | null, friends: [{name, lists: []}]}
//   n = await undo({ trade, token, game, listId = null })   // exactly the removed amount back; null = every list not done
//
// Rules (as the desktop):
// - a wish with set + number counts only for that print (language/foil of the wish don't matter); a wish with only a
//   name counts for every print. Only wishlists (kind "wish"), never own lists ("custom").
// - per list one wish is lowered: count > 1 → minus 1, else the wish goes; the exact print before a name-only wish.
// - removing and undo both go through Trade.saveWishes + save() – the normal store write, so the sync records them and
//   the other devices see both. Undo ADDS the removed amount back (Gordon 14.11.): whatever changed in between stays;
//   a list deleted in between is not brought back; each list once, never twice.
// - friends (legal 14.11.): read from the friends' documents of the open game at every call – a friendship ended or a
//   share withdrawn removes that document, so there is no hit from it any more. Nothing is sent or stored. "lists"
//   stays empty: a friend's document only has the wants of their shared lists merged.
// The token is opaque and lives only in memory (never stored).
import { MAIN_WISH, scanRemoves } from "./trade.js";

const norm = s => String(s ?? "").trim().toLowerCase();
const num = s => String(s ?? "").trim().toLowerCase();

export function matches(name, setCode, number, card) {
  if (norm(name) !== norm(card?.name)) return false;
  if (!setCode) return true;                                          // name only: every print
  return norm(setCode) === norm(card?.set) && num(number) === num(card?.number);
}

// the open game's wishlists: [{id, name, on}]
function wishLists(trade, nameOf) {
  return trade.lists("wish").map(x => ({ id: x.id, name: nameOf(x), on: scanRemoves(x) }));
}

const same = (w, row) => w.name === row.name && (w.set || null) === (row.set || null) && String(w.number || "") === String(row.number || "")
  && (w.lang || null) === (row.lang || null) && !!w.foil === !!row.foil && (w.list || MAIN_WISH) === row.list;

// [{name, lists: []}] of friends whose shared wishlist (their document here, open game) wants this card
export function friendsHit(trade, card, fallback = "Friend") {
  const names = [];
  for (const d of trade.friends()) {
    for (const w of d.wants || []) {
      if (!Array.isArray(w) || !w.length) continue;
      if (matches(w[0], w.length > 2 ? w[2] : "", w.length > 3 ? w[3] : "", card)) {
        const n = d.name || fallback;
        if (!names.includes(n)) names.push(n);
        break;
      }
    }
  }
  return names.map(name => ({ name, lists: [] }));
}

export async function hit({ trade, card, game, nameOf = x => x.name, friendName = "Friend" }) {
  card = card || {};
  const out = { lists: [], removed: false, undo: null, friends: card.name ? friendsHit(trade, card, friendName) : [] };
  if (!card.name) return out;
  const lists = wishLists(trade, nameOf);
  const ids = new Set(lists.map(l => l.id));
  const best = new Map();   // list -> the wish to lower (exact print first)
  for (const w of trade.wishes(null, true)) {
    const lid = w.list || MAIN_WISH;
    if (!ids.has(lid) || !matches(w.name, w.set, w.number, card)) continue;
    if (!best.has(lid) || (w.set && !best.get(lid).set)) best.set(lid, w);
  }
  if (!best.size) return out;
  out.lists = lists.filter(l => best.has(l.id)).map(l => ({ id: l.id, name: l.name, n: Number(best.get(l.id).count ?? 1) || 1, removed: false }));
  const removing = new Set(lists.filter(l => l.on && best.has(l.id)).map(l => l.id));
  if (!removing.size) return out;
  const raw = [...trade.wishes(null, true)];
  const rows = [];
  for (const [lid, w] of best) {
    if (!removing.has(lid)) continue;
    const key = { list: lid, name: w.name, set: w.set || null, number: w.number || null, lang: w.lang || null, foil: !!w.foil };
    const i = raw.findIndex(x => same(x, key));
    if (i < 0) continue;
    const me = raw[i], n = Number(me.count ?? 1) || 1;
    if (n > 1) { raw[i] = { ...me, count: n - 1 }; rows.push({ ...key, n: 1, fields: null }); }
    else { raw.splice(i, 1); rows.push({ ...key, n: 1, fields: { ...me } }); }
  }
  if (!rows.length) return out;
  trade.saveWishes(raw);
  await trade.save();
  const done = new Set(rows.map(r => r.list));
  for (const x of out.lists) x.removed = done.has(x.id);
  out.removed = true;
  out.undo = { v: 1, game, rows, done: [] };
  return out;
}

export async function undo({ trade, token, game, listId = null }) {
  if (!token || token.v !== 1 || token.game !== game) return 0;
  const ids = new Set(trade.lists("wish").map(x => x.id));
  const raw = [...trade.wishes(null, true)];
  let n = 0;
  for (const row of token.rows || []) {
    if (token.done.includes(row.list) || (listId !== null && row.list !== listId)) continue;
    token.done.push(row.list);                     // tried once: never again (also when nothing came back)
    if (!ids.has(row.list)) continue;              // the list was deleted meanwhile: not brought back
    const i = raw.findIndex(x => same(x, row));
    if (i >= 0) raw[i] = { ...raw[i], count: (Number(raw[i].count ?? 1) || 1) + (Number(row.n) || 1) };
    else if (row.fields) raw.push({ ...row.fields });
    else continue;                                 // only lowered, then deleted by hand meanwhile: that change stays
    n++;
  }
  if (n) { trade.saveWishes(raw); await trade.save(); }
  return n;
}
// lists of this hit not put back yet (for „Zurücknehmen“ of the last card and the Details screen)
export const openLists = token => (token?.rows || []).map(r => r.list).filter(l => !token.done.includes(l));
