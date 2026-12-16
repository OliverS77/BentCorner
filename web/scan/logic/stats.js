// The statistics' numbers – the desktop's ui/charts.py (summarize, filter_sessions, the chart data) and
// ui/statsview.py (update_sessions, show_session_detail, update_trade, update_collection) without Qt: plain data the
// page draws. Money stays a number here (€ as stored); texts and formats are the page's.
import { sessionStats, countsForPacks, hasPacks } from "./sessions.js";
import { price as itemPrice } from "./collection.js";
import { proposal } from "./trade.js";

// cards/packtypes.py DEFAULT_TYPES: which pack types "count as pack" (Ø per pack, pack values, pack count)
export const PACK_TYPES = [
  ["booster", "Booster", true], ["play", "Play Booster", true], ["collector", "Collector Booster", true],
  ["set", "Set Booster", true], ["draft", "Draft Booster", true], ["jumpstart", "Jumpstart Booster", true],
  ["prerelease", "Prerelease Pack", true], ["secretlair", "Secret Lair", false], ["commander", "Commander-Deck (Precon)", false],
  ["deck", "Anderes Deck", false], ["promo", "Promo / Beilage", false], ["other", "Sonstiges", false],
  ["trade", "Tausch", false], ["purchase", "Einzelkauf", false],
].map(([key, name, counts]) => ({ key, name, counts }));
export const DEFAULT_TYPE = "booster";
const TYPE = new Map(PACK_TYPES.map(t => [t.key, t]));
export const typeCounts = key => TYPE.get(key || DEFAULT_TYPE)?.counts ?? true;   // packtypes.counts: unknown = yes
export const typeOrder = key => { const i = PACK_TYPES.findIndex(t => t.key === key); return i < 0 ? 99 : i; };
export const RARITIES = ["mythic", "rare", "uncommon", "common", "special"];   // charts.RARITY_COLORS order

const stats = (s, game) => sessionStats(s.packs || [], s.info || {}, game);
const upper = s => String(s || "?").toUpperCase();

// packtypes.all_tags: all used tags, most frequent first (ties: alphabetical, case-insensitive)
export function allTags(sessions) {
  const count = new Map();
  for (const s of sessions) for (const t of (s.info || {}).tags || []) count.set(t, (count.get(t) || 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || (a[0].toLowerCase() < b[0].toLowerCase() ? -1 : a[0].toLowerCase() > b[0].toLowerCase() ? 1 : 0))
    .map(([t]) => t);
}

// charts.filter_sessions: only the chosen pack types (null = all) and tags (a log needs one of them); the spend only
// counts when the whole log is in (else the balance would be skewed). -> copies with recomputed stats
export function filterSessions(all, types = null, tags = null, game = "mtg") {
  const out = [];
  for (const s of all) {
    let info = s.info || {};
    if (tags && tags.length && !(info.tags || []).some(t => tags.includes(t))) continue;
    const full = (s.packs || []).filter(p => p.cards && p.cards.length);
    const packs = full.filter(p => types === null || types.includes(p.type || DEFAULT_TYPE));
    if (!packs.length) continue;
    info = { ...info, paid: packs.length === full.length ? info.paid : 0 };
    out.push({ ...s, packs, info, stats: sessionStats(packs, info, game) });
  }
  return out;
}

// charts.summarize: key figures and series (sessions with cards, oldest first)
export function summarize(all, game = "mtg") {
  const ss = all.map(s => ({ ...s, stats: s.stats || stats(s, game) })).filter(s => s.stats.cards)
    .map((s, i) => [s, i]).sort((a, b) => (a[0].started || 0) - (b[0].started || 0) || a[1] - b[1]).map(x => x[0]);
  const out = { sessions: ss, packs: 0, cards: 0, total: 0, paid: 0, paid_total: 0, rarity: {}, foil: 0, pulls: [],
                pack_values: [], sets: {} };
  for (const s of ss) {
    const st = s.stats;
    out.packs += st.packs; out.cards += st.cards; out.total += st.total;
    if (st.paid) { out.paid += st.paid; out.paid_total += st.total; }
    for (const pack of s.packs || []) {
      const cards = pack.cards || [];
      if (cards.length) out.pack_values.push(cards.reduce((n, c) => n + (c.price || 0), 0));
      for (const c of cards) {
        const r = c.rarity || "common";
        out.rarity[r] = (out.rarity[r] || 0) + 1;
        out.foil += c.foil ? 1 : 0;
        const code = upper(c.set);
        out.sets[code] = (out.sets[code] || 0) + 1;
        if (c.price) out.pulls.push({ price: c.price, name: c.name || "?", code, ts: s.started || 0, card: c });
      }
    }
  }
  out.pulls = out.pulls.map((p, i) => [p, i]).sort((a, b) => b[0].price - a[0].price || a[1] - b[1]).map(x => x[0]);
  return out;
}

// charts.Histogram.set_data: bins over the edges (the empty top ones fold in)
export const PACK_EDGES = [0, 1, 2, 3, 5, 7.5, 10, 15, 20, 30, 50, Infinity];
export const CARD_EDGES = [0, 0.5, 1, 2, 5, 10, 20, 50, 100, Infinity];
export function histogram(values, base = PACK_EDGES) {
  if (!values.length) return { edges: [], bins: [], avg: 0 };
  const edges = [...base];
  const top = Math.max(...values);
  while (edges.length > 3 && edges[edges.length - 2] > top * 1.2) edges.splice(edges.length - 2, 1);
  const bins = edges.slice(0, -1).map((a, i) => values.filter(v => a <= v && v < edges[i + 1]).length);
  return { edges, bins, avg: values.reduce((n, v) => n + v, 0) / values.length };
}

// charts.Cumulative: card value and spend added up over time ([ts, value, paid]); now: {sid: value today}
export function cumulative(sessions, now = null) {
  let tot = 0, paid = 0;
  const pts = sessions.length ? [[0, 0, 0]] : [];
  for (const s of sessions) {
    tot += now ? (now[s.id] ?? s.stats.total) : s.stats.total;
    paid += s.stats.paid || 0;
    pts.push([s.started || 0, tot, paid]);
  }
  return pts;
}

// charts.SessionBars: the last 24 logs – total / per pack / per € spent
export function sessionBars(sessions, mode = "total") {
  const raw = sessions.slice(-24).map(s => ({ ts: s.started || 0, v: s.stats.total, paid: s.stats.paid || 0,
                                               title: (s.info || {}).title || (s.info || {}).product || "", k: s.stats.packs || 0, id: s.id }));
  const modes = raw.some(r => r.k) ? ["total", "pack", "euro"] : ["total", "euro"];
  if (!modes.includes(mode)) mode = "total";
  const rows = mode === "pack" ? raw.filter(r => r.k).map(r => ({ ...r, v: r.v / r.k, paid: r.paid / r.k }))
    : mode === "euro" ? raw.filter(r => r.paid).map(r => ({ ...r, v: r.v / r.paid, paid: 1 }))
    : raw;
  return { modes, mode, rows };
}

// ---------- the Logs tab (statsview.update_sessions) ----------
// opts: {types: chosen pack types (null = those that count), tags: [], hit: €, game, priceNow(card) -> € today | null}
// packTypes: logic/packtypes.types (the game's + your own, in their order) – default: Magic's built-in ones
export function sessionsTab(all, { types = null, tags = [], hit = 0.5, game = "mtg", priceNow = null, packTypes = PACK_TYPES } = {}) {
  const tk = new Map(packTypes.map((t, i) => [t.key, [t, i]]));
  const typeOrder = k => tk.get(k)?.[1] ?? 99, typeCounts = k => tk.get(k || DEFAULT_TYPE)?.[0].counts ?? true;
  const pkAll = all.filter(countsForPacks), rest = all.filter(s => !countsForPacks(s));
  const present = [];
  for (const s of pkAll) for (const p of s.packs || []) { const k = p.type || DEFAULT_TYPE; if (p.cards?.length && !present.includes(k)) present.push(k); }
  present.sort((a, b) => typeOrder(a) - typeOrder(b));
  const sel = types === null ? present.filter(typeCounts) : types;
  const pdata = filterSessions(pkAll, sel, tags, game);
  const data = pdata.concat(filterSessions(rest, null, tags, game));
  const d = summarize(data, game), dp = summarize(pdata, game);
  const packsOn = pdata.length > 0;
  const now = priceNow ? data.reduce((n, s) => n + s.packs.reduce((m, p) => m + p.cards.reduce((k, c) => k + (priceNow(c) ?? c.price ?? 0), 0), 0), 0) : null;
  const change = d.total && now !== null ? (now / d.total - 1) * 100 : null;
  const avg = dp.packs ? dp.total / dp.packs : 0;
  const packsHit = pdata.reduce((n, s) => n + s.packs.filter(p => p.cards.length && Math.max(...p.cards.map(c => c.price || 0)) >= hit).length, 0);
  const rate = dp.packs ? packsHit / dp.packs * 100 : 0;
  const cardsHit = data.reduce((n, s) => n + s.packs.reduce((m, p) => m + p.cards.filter(c => (c.price || 0) >= hit).length, 0), 0);
  // per type: all types (the tag filter applies)
  const rows = new Map();
  for (const s of filterSessions(pkAll, null, tags, game)) for (const p of s.packs) {
    const k = p.type || DEFAULT_TYPE, r = rows.get(k) || [0, 0, 0];
    r[0] += 1; r[1] += p.cards.reduce((n, c) => n + (c.price || 0), 0);
    r[2] += priceNow ? p.cards.reduce((n, c) => n + (priceNow(c) ?? c.price ?? 0), 0) : 0;
    rows.set(k, r);
  }
  const byType = [...rows].sort((a, b) => b[1][1] / b[1][0] - a[1][1] / a[1][0])
    .map(([key, [n, then, today]]) => ({ key, avg: then / n, packs: n, today: priceNow ? today / n : null,
                                         change: priceNow && then ? (today / then - 1) * 100 : null })).slice(0, 8);
  // per set (opening boosters, the set most cards of a pack come from; sets with at least 2 packs)
  const sets = new Map();
  for (const s of pdata) for (const p of s.packs) {
    if (!p.cards.length) continue;
    const codes = p.cards.map(c => upper(c.set));
    const tally = new Map(); for (const c of codes) tally.set(c, (tally.get(c) || 0) + 1);
    const code = [...tally].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0];
    const e = sets.get(code) || [0, 0]; e[0] += 1; e[1] += p.cards.reduce((n, c) => n + (c.price || 0), 0); sets.set(code, e);
  }
  const bySet = [...sets].filter(([, [k]]) => k >= 2).map(([code, [k, tot]]) => ({ code, avg: tot / k, packs: k, total: tot }))
    .sort((a, b) => b.avg - a.avg).slice(0, 10);
  const best = [...d.sessions].sort((a, b) => b.stats.total - a.stats.total).slice(0, 8);
  return {
    n: d.sessions.length, present, sel, tags: allTags(all), hasPacks: pkAll.length > 0, packsOn, d, dp, data,
    now, change, avg, packsHit, rate, cardsHit, hit, byType, bySet, best,
    pulls: d.pulls.slice(0, 10), hist: histogram(dp.pack_values, PACK_EDGES), cum: cumulative(d.sessions),
    profit: d.paid ? d.paid_total - d.paid : null, ratio: d.paid ? d.paid_total / d.paid * 100 - 100 : null,
    since: d.sessions.length ? d.sessions[0].started || 0 : null,
  };
}

// statsview.show_session_detail: one log – pack by pack vs. your Ø per pack, its best cards
export function detail(s, overallAvg, hit = 0.5) {
  if (!s) return null;
  const packs = [], cards = [];
  for (const p of s.packs) {
    if (!p.cards.length) continue;
    const best = p.cards.reduce((a, c) => (c.price || 0) > (a.price || 0) ? c : a, p.cards[0]);
    packs.push({ value: p.cards.reduce((n, c) => n + (c.price || 0), 0), best: best.name, bestPrice: best.price ?? null });
    cards.push(...p.cards);
  }
  const st = s.stats, isPacks = hasPacks(s.info);
  return {
    isPacks, st, packs: isPacks ? packs : [],
    vs: isPacks && overallAvg ? (st.avg_pack / overallAvg - 1) * 100 : null,
    hits: isPacks ? packs.filter(r => (r.bestPrice || 0) >= hit).length : cards.filter(c => (c.price || 0) >= hit).length,
    top: grouped(cards.filter(c => c.price).sort((a, b) => b.price - a.price)).slice(0, 8),
  };
}

// share.copy_key: the same card as another copy – the same print, the same finish (foil/holo …), the same language
export const copyKey = c => `${c.id}|${c.finish || (c.foil ? "foil" : "")}|${c.lang || "en"}`;

// share.grouped: copies of the same card as one entry with n ("4× Lightning Bolt" instead of four rows, lead 03.11.) –
// in the order of the first copy; the entry is the first copy with n added
export function grouped(cards) {
  const out = [], at = new Map();
  for (const c of cards) {
    const k = copyKey(c);
    if (at.has(k)) at.get(k).n += 1;
    else { const e = { ...c, n: 1 }; at.set(k, e); out.push(e); }
  }
  return out;
}

// ---------- the Collection tab (statsview.update_collection) ----------
export function collectionTab(items) {
  let total = 0, n = 0, foils = 0, best = null;
  const unique = new Set(), rar = {}, langs = {}, sets = {}, setval = {}, values = [];
  for (const it of items) {
    const k = Math.trunc(Number(it.count ?? 1)), pr = itemPrice(it) || 0;
    total += pr * k; n += k; foils += it.foil ? k : 0;
    unique.add(it.name);
    const r = it.rarity || "common"; rar[r] = (rar[r] || 0) + k;
    const lg = it.lang || "en"; langs[lg] = (langs[lg] || 0) + k;
    const code = upper(it.set); sets[code] = (sets[code] || 0) + k; setval[code] = (setval[code] || 0) + pr * k;
    for (let i = 0; i < k; i++) values.push(pr);
    if (pr && (best === null || pr > best.price)) best = { price: pr, name: it.name, code, foil: !!it.foil };
  }
  const top10 = [...values].sort((a, b) => b - a).slice(0, 10).reduce((s, v) => s + v, 0);
  const desc = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
  return {
    total, cards: n, unique: unique.size, sets: Object.keys(sets).length, foils, langs: Object.keys(langs).length,
    top10Share: total ? top10 / total * 100 : null, best,
    avg: n ? total / n : 0, foilShare: n ? foils / n * 100 : 0, notEnglish: n ? (n - (langs.en || 0)) / n * 100 : 0,
    rarity: RARITIES.map(k => [k, rar[k] || 0]).filter(([, v]) => v),
    languages: desc(langs).slice(0, 8),
    bySet: desc(sets).slice(0, 10),
    top: [...items].filter(it => itemPrice(it)).sort((a, b) => (itemPrice(b) || 0) - (itemPrice(a) || 0)).slice(0, 10),
    hist: histogram(values, CARD_EDGES),
    setValue: desc(setval).filter(([, v]) => v > 0).slice(0, 10).map(([code, v]) => [code, v, sets[code]]),
  };
}

// ---------- the Trade tab (statsview.update_trade) ----------
// t: a Trade (logic/trade.js); owned names from the library; wanted extra: missing deck cards {name: need}
// The print carddb.by_names takes for a name (the price of "a card by its name": wishes, missing cards, friends):
// no art series/tokens/emblems, then _NAME_ORDER = "booster DESC, released DESC, CAST(number AS INTEGER), number, id"
// (SQLite: NULL last when DESC; CAST takes the leading digits, else 0). rows: the card's prints (cardsApi rows).
const NAME_SKIP = new Set(["art_series", "token", "double_faced_token", "emblem"]);
const sqlInt = v => { const m = /^\s*[+-]?\d+/.exec(String(v ?? "")); return m ? parseInt(m[0], 10) : 0; };
const desc = (a, b) => (a == null) - (b == null) || (a == null ? 0 : a < b ? 1 : a > b ? -1 : 0);   // NULL last
const asc = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
export function newestPrint(rows) {
  const ok = (rows || []).filter(r => r && !NAME_SKIP.has(r.layout));
  return ok.sort((a, b) => desc(a.booster == null ? null : a.booster ? 1 : 0, b.booster == null ? null : b.booster ? 1 : 0) ||
    desc(a.released ?? null, b.released ?? null) || sqlInt(a.number) - sqlInt(b.number) ||
    asc(String(a.number ?? ""), String(b.number ?? "")) || asc(String(a.id), String(b.id)))[0] || null;
}

// Per friend what fits (statsview friend_rows): trade.proposal for each friend, kept when something fits either way,
// the most you get (value) first – Python's stable sort. -> [{name, getSum, getN, giveSum, giveN}]
export function friendRows(items, missing, friends, owned, prices, tradeable) {
  const rows = [];
  for (const d of friends) {
    const res = proposal(items, missing, d, owned, prices, tradeable);
    if (res.get.length || res.give.length)
      rows.push({ name: d.name || "?", getSum: res.get_sum, getN: res.get.reduce((a, r) => a + r[1], 0),
                  giveSum: res.give_sum, giveN: res.give.reduce((a, r) => a + r[1], 0) });
  }
  return rows.map((r, i) => [r, i]).sort((a, b) => b[0].getSum - a[0].getSum || a[1] - b[1]).map(x => x[0]);
}

export function tradeTab(items, t, { deckNeeds = {}, priceOf = () => null } = {}) {
  const owned = {};
  for (const it of items) owned[it.name] = (owned[it.name] || 0) + Math.trunc(Number(it.count ?? 1));
  const want = {};
  for (const w of t.wishes()) want[w.name] = (want[w.name] || 0) + Math.trunc(Number(w.count ?? 1));
  for (const [name, need] of Object.entries(deckNeeds)) want[name] = Math.max(want[name] || 0, need);
  const missing = Object.fromEntries(Object.entries(want).map(([nm, k]) => [nm, Math.max(0, k - (owned[nm] || 0))]).filter(([, k]) => k > 0));
  const friends = t.friends ? t.friends() : [];
  const holders = t.holders ? t.holders(new Set(friends.map(f => f.id))) : {};
  const tradeable = t.haveItems(items);
  const tValue = tradeable.reduce((s, [it, n]) => s + (itemPrice(it) || 0) * n, 0);
  const tCount = tradeable.reduce((s, [, n]) => s + n, 0);
  const sumMiss = Object.values(missing).reduce((a, b) => a + b, 0);
  const missValue = Object.entries(missing).reduce((s, [nm, k]) => s + (priceOf(nm) || 0) * k, 0);
  const avail = Object.fromEntries(Object.entries(missing).filter(([nm]) => (holders[nm] || []).length));
  const sumAvail = Object.values(avail).reduce((a, b) => a + b, 0);
  const availValue = Object.entries(avail).reduce((s, [nm, k]) => s + (priceOf(nm) || 0) * k, 0);
  const rar = {};
  for (const [it, n] of tradeable) { const r = it.rarity || "common"; rar[r] = (rar[r] || 0) + n; }
  // the prices of the cards in play (the desktop's price dict: missing ones and the friends' wishes, by name)
  const prices = {};
  for (const nm of new Set([...Object.keys(missing), ...friends.flatMap(f => (f.wants || []).map(w => w[0]))])) {
    const p = priceOf(nm);
    if (p !== null && p !== undefined) prices[nm] = p;
  }
  const fr = friendRows(items, missing, friends, owned, prices, tradeable);
  return {
    empty: !tCount && !sumMiss && !friends.length, tValue, tCount, sumMiss, missValue, sumAvail, availValue, friends: friends.length,
    friendRows: fr.slice(0, 10), best: fr[0] || null,
    missing: Object.entries(missing).map(([nm, k]) => ({ name: nm, value: (priceOf(nm) || 0) * k, count: k,
                                                         who: (holders[nm] || []).map(h => [h[1], h[3]]) }))
      .filter(r => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 10),
    top: [...tradeable].sort((a, b) => (itemPrice(b[0]) || 0) - (itemPrice(a[0]) || 0)).slice(0, 10),
    rarity: RARITIES.map(k => [k, rar[k] || 0]).filter(([, v]) => v),
  };
}
