// The "Trade" tab with a friend (web T1, ports 02.11.2026) – port of ui/tradeview.py all_wanted / friend_rows / my_rows /
// fill_trade / update_trade_sum / pinned_wants. No DOM. Not ported: cards of other games (add_other).
//   wanted(wishes, items, deckNeeds) {name: count} – the "any version" wishes (+ missing deck cards when wish_decks is on:
//                                    deckNeeds {name: need}) minus what you own (all_wanted any_only)
//   pinned(wishes, items)            {"name|set|number": count} – wishes for exactly one print, minus that print owned
//   swap({items, wishes, friend, myHave, priceOf, itemPrice, prices})   -> {get, give}: rows, all checked
//   balance(get, give, money, prices) -> what the bottom line says (only checked rows)
//   cardsOf(rows)                    checked rows -> ticket cards [set, number, lang, foil, count, name]
import { proposal } from "./trade.js";
import { rowsSum } from "./tradelib.js";

const int = v => Math.trunc(Number(v) || 0);

export function owned(items) {
  const out = {};
  for (const it of items) out[it.name] = (out[it.name] || 0) + int(it.count ?? 1);
  return out;
}

export function wanted(wishes, items, deckNeeds = {}) {
  const have = owned(items), out = {};
  for (const w of wishes) {
    if (w.set) continue;   // any_only: a pinned version counts on its own (pinned)
    out[w.name] = (out[w.name] || 0) + int(w.count ?? 1);
  }
  for (const [name, need] of Object.entries(deckNeeds)) out[name] = Math.max(out[name] || 0, int(need));   // wish_decks
  const res = {};
  for (const [n, k] of Object.entries(out)) if (k - (have[n] || 0) > 0) res[n] = k - (have[n] || 0);
  return res;
}

// tradeview.pinned_wants
export function pinned(wishes, items) {
  const have = {}, out = {};
  for (const it of items) { const k = `${it.name}|${String(it.set || "").toLowerCase()}|${it.number || ""}`; have[k] = (have[k] || 0) + int(it.count ?? 1); }
  for (const w of wishes) {
    if (!w.set) continue;
    const k = `${w.name}|${String(w.set).toLowerCase()}|${w.number || ""}`;
    out[k] = (out[k] || 0) + int(w.count ?? 1);
  }
  const res = {};
  for (const [k, n] of Object.entries(out)) if (n - (have[k] || 0) > 0) res[k] = n - (have[k] || 0);
  return res;
}

// tradeview.pinned_rows (0.9.7.21): the friend's rows for pinned wants – the exact version first, then other versions only
// for what is still missing; the wanted count is used up across all of them, never twice. Names in haveAny are in already.
export function pinnedRows(rows, pins, haveAny = new Set()) {
  const need = {};
  for (const [k, n] of Object.entries(pins)) { const nm = k.split("|")[0]; need[nm] = (need[nm] || 0) + n; }
  rows = rows.filter(r => !haveAny.has(r.name));
  const key = r => `${r.name}|${r.set.toLowerCase()}|${r.number}`;
  const out = [];
  for (const exact of [true, false]) for (const r of rows) {
    if ((key(r) in pins) !== exact) continue;
    const n = Math.min(r.count, exact ? pins[key(r)] : need[r.name] || 0, need[r.name] || 0);
    if (n > 0) { need[r.name] -= n; out.push({ ...r, count: n, pinned: true, pinnedMatch: exact }); }
  }
  return out;
}

// tradeview.friend_rows: the friend's cards, at most counts[name] per name (in the file's order)
export function friendRows(friend, counts, priceOf = () => null) {
  const left = { ...counts }, rows = [];
  for (const c of friend.cards || []) {
    if (c.length <= 5 || !(c[5] in left)) continue;
    const n = Math.min(int(c[4] || 1), left[c[5]]);
    if (n <= 0) continue;
    left[c[5]] -= n;
    rows.push({ key: `${c[0]}|${c[1]}|${c[2]}|${c[3]}`, name: c[5], set: String(c[0]).toUpperCase(), number: String(c[1]),
                lang: c[2] || "en", foil: !!c[3], count: n, price: priceOf(c), checked: true });
  }
  return rows;
}

// tradeview.my_rows: your copies (pairs [item, n]); key = the copy's uid (booking prefers exactly these)
export const myRows = (pairs, itemPrice = () => null) => pairs.map(([it, n]) => ({
  key: it.uid, name: it.name, set: String(it.set || "").toUpperCase(), number: String(it.number || ""), lang: it.lang || "en",
  foil: !!it.foil, count: n, price: itemPrice(it), checked: true }));

// tradeview.fill_trade without pinned wants and other games. prices: false = Core (no €) – sorted by name instead
export function swap({ items, wishes, friend, myHave, priceOf = () => null, itemPrice = () => null, prices = true, deckNeeds = {} }) {
  const res = proposal(items, wanted(wishes, items, deckNeeds), friend, owned(items), {}, myHave);
  const pr = prices ? priceOf : () => null;
  const get = friendRows(friend, Object.fromEntries(res.get.map(([n, k]) => [n, k])), pr);
  // pinned wants (pinned_rows): the exact print first, other prints only for the rest – the count used up once
  const pins = pinned(wishes, items);
  const names = Object.fromEntries(Object.keys(pins).map(k => [k.split("|")[0], 99]));
  get.push(...pinnedRows(friendRows(friend, names, pr), pins, new Set(get.map(r => r.name))));
  const left = Object.fromEntries(res.give.map(([n, k]) => [n, k]));
  const pairs = [];
  for (const [it, n] of myHave) {
    const k = Math.min(n, left[it.name] || 0);
    if (k > 0) { pairs.push([it, k]); left[it.name] -= k; }
  }
  const give = myRows(pairs, prices ? itemPrice : () => null);
  const order = rows => (prices ? rows.map((r, i) => [r, i]).sort((a, b) => ((b[0].price || 0) - (a[0].price || 0)) || a[1] - b[1]).map(x => x[0])
                                : rows.map((r, i) => [r, i]).sort((a, b) => a[0].name.localeCompare(b[0].name) || a[1] - b[1]).map(x => x[0]));
  return { get: order(get), give: order(give) };
}

// update_trade_sum: {kind: "none"} when nothing matches at all; with prices {kind: "eur", gs, vs, money, diff, bal:
// "even" | "get" | "give"}; Core {kind: "count", ng, nv} (cards only – no € anywhere in Core, lead 02.11.)
// z8 (legal 16.12.2026, word for word): a fixed line under the trade sum – the estimated value of what you get, only
// the source of exactly these cards (z28). Desktop: tradelib.row_source / price_sources / value_note.
export const VALUE_NOTE = "Estimated value: {value} (guide value from {source}, fetched once a day. No guarantee – the shop shows the current price.)";
// one priced row: a euro estimated from dollars (≈) and every Yu-Gi-Oh! euro -> TCGplayer, a real euro -> Cardmarket
const rowSource = (game, est) => (est || game === "yugioh" ? "TCGplayer" : "Cardmarket");
// rows: the ones the value sums up (only checked, priced ones count); estOf(row): its euro is estimated (≈); game: the
// open game (a row of another game carries its own). Nothing priced: the game's usual source on the web
export function priceSource(rows, game, estOf = r => !!r.est) {
  const got = new Set((rows || []).filter(r => r.checked && r.price).map(r => rowSource(r.game || game, estOf(r))));
  return [...got].sort().join("/") || (game === "mtg" ? "Cardmarket" : "TCGplayer");
}

// loaded: false = the day's prices aren't there (yet): a side with a card that has no price has no sum either (null, „–“),
// and there is no balance (bal null) – never a made-up 0,00 €. Once they are there, a card without a price counts 0 –
// unless no card of the side has one (rowsSum: null, z51).
export function balance(get, give, money = 0, prices = true, loaded = true) {
  if (!get.length && !give.length) return { kind: "none" };
  const g = get.filter(r => r.checked), v = give.filter(r => r.checked);
  if (!prices) return { kind: "count", ng: g.reduce((s, r) => s + r.count, 0), nv: v.reduce((s, r) => s + r.count, 0) };
  const sum = rows => (!loaded && rows.some(r => r.price == null) ? null : rowsSum(rows));
  const gs = sum(g), vs = sum(v), m = Number(money) || 0;
  if (gs == null || vs == null) return { kind: "eur", gs, vs, money: m, diff: null, bal: null };
  const diff = gs - vs - m;
  return { kind: "eur", gs, vs, money: m, diff, bal: Math.abs(diff) < 1 ? "even" : diff > 0 ? "get" : "give" };
}

// the prices came (or went) after the trade was counted: the same rows with today's price, in swap()'s order – what is
// checked, the counts and the cards added by hand stay. priceOf(row) -> € or null
export function reprice(rows, priceOf) {
  for (const r of rows) r.price = priceOf(r) ?? null;
  rows.sort((a, b) => (b.price || 0) - (a.price || 0));   // stable
}

// tradeview.add_other(game, "get", row) in the same game (ForeignFriend "Add to the trade – you get it"): one more of that
// print of the friend's into "You get" – at most what they have (max), checked; a print already there just counts up
// c[6] = the card's game when it's another one (tradeview.add_other: the row keeps it – the ticket carries it per card)
export function withExtra(get, c, max = 1, price = null) {
  const game = c[6] || null;
  const key = `${game ? game + "|" : ""}${c[0]}|${c[1]}|${c[2]}|${c[3]}`;
  const r = get.find(x => x.key === key && !x.pinned);
  if (r) { r.count = Math.min(Math.max(1, max), r.count + 1); r.checked = true; return r; }
  const row = { key, name: c[5], set: String(c[0]).toUpperCase(), number: String(c[1]), lang: c[2] || "en", foil: !!c[3], count: 1,
                price, checked: true, extra: true, ...(game ? { game } : {}) };
  get.push(row);
  return row;
}

export const cardsOf = rows => rows.filter(r => r.checked).map(r => [r.set.toLowerCase(), r.number, r.lang, r.foil ? 1 : 0, r.count, r.name, ...(r.game ? [r.game] : [])]);
// book_offer: which copy each given card should come from ({index: uid})
export const preferOf = give => Object.fromEntries(give.filter(r => r.checked).map((r, i) => [i, r.key]));
