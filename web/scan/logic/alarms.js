// Price alerts – the desktop's collection/alarms.py (qtquick) without Qt and without a card database: the folder „Price
// alerts“ on the Lists page (pages/trade-alerts.js) and the bell on the card page use it. Pure (no DOM, no store), so
// test/alarms.test.js checks it in node.
//
// Stored like the desktop's settings.json – store.global "settings":
//   {id: "price_alarms", v: [{kind: "wish"|"trade", name, sid (trade), set (trade), foil (trade), below, above, hit,
//                             last, src, basis, finish, psid, game}]}
//   {id: "list_alarms",  v: [{lkind, lid, drop (%), rise (%), base: {card: price when created}, hit: {card: bool},
//                             src, basis, finish, game}]}
// Both travel with the sync like on the desktop (syncops SCHEMA "alarms" / "listalarms": limits and choices; "hit",
// "last" and a list alert's "base" stay on the device).
//
// The web has only the day's Cardmarket € of every print (no TCGplayer column, no price history): an alert the desktop
// set to TCGplayer, both sources or an average keeps its choice (shown, never changed here) but the web doesn't check it.
//
// P (the page's price source): P.prints(name) -> rows of every print of that name [{id, name, set, number, set_name,
// layout, finishes, eur, eur_foil}] – id without "_0" (the desktop's carddb id) –, P.row(id) -> such a row | null.

export const SECTIONS = [["list", "Whole lists", "Every card on the list reports when it drops or rises by this much"],
                         ["wish", "Wish cards", "Cheapest printing – any one"],
                         ["trade", "Trade cards", "Exactly your copy"]];
export const SORTS = ["name", "where", "now", "rule"];
export const FINISHES = [["any", "al_fin_any"], ["n", "al_fin_n"], ["f", "al_fin_f"]];   // texts: i18n/trade.js
const SKIP_LAYOUT = new Set(["art_series", "token", "double_faced_token", "emblem"]);
export const NOTE_LIST = "al_note_list";   // the desktop's NOTE_LIST; NOTE_CARD speaks of the tray – not on the web

export const gameOf = a => a?.game || "mtg";
const num = v => (v === null || v === undefined || v === "" || !isFinite(Number(v)) ? null : Number(v));
const round2 = v => Math.round(v * 100) / 100;

// ---------- card alerts ----------
// every card alert of every game (older ones without a kind: a wish by name)
export function allAlarms(v) {
  return (Array.isArray(v) ? v : []).filter(a => a && a.name).map(a => (a.kind ? a : { ...a, kind: "wish" }));
}
export const alarmsOf = (v, game) => allAlarms(v).filter(a => gameOf(a) === game);

export const keyOf = a => JSON.stringify([a.kind || "wish", (a.kind === "trade" ? a.sid : a.name) ?? null,
                                          a.kind === "trade" ? !!a.foil : false]);

export function find(v, game, kind, name = null, sid = null, foil = false) {
  for (const a of alarmsOf(v, game)) {
    if (a.kind !== kind) continue;
    if (kind === "wish" && a.name === name) return a;
    if (kind === "trade" && a.sid === sid && !!a.foil === !!foil) return a;
  }
  return null;
}

// set / change an alert (below and above null = delete) -> the new list; other games' alerts stay as they are
export function put(v, game, alarm, below, above) {
  const k = keyOf(alarm);
  const out = allAlarms(v).filter(a => !(gameOf(a) === game && keyOf(a) === k));
  if (below !== null || above !== null) out.push({ ...alarm, below, above, hit: false, game });
  return out;
}

// which price counts – with the defaults of older alerts
export function optsOf(a) {
  const trade = a.kind === "trade";
  return { src: a.src || "cm", basis: a.basis || "day",
           finish: trade ? (a.foil ? "f" : "n") : (a.finish || "any"),
           psid: trade ? a.sid || null : a.psid || null, dir: trade ? "up" : "down" };
}
// only the day's Cardmarket € can be checked on the web
export const webChecks = o => o.src === "cm" && o.basis === "day";

// the price of one print by finish (in €, Cardmarket's day price) – the desktop's _value for src "cm", basis "day"
export function valueOf(row, o) {
  if (!row) return null;
  for (const f of o.finish === "any" ? ["n", "f"] : [o.finish]) {
    const v = num(f === "f" ? row.eur_foil : row.eur);
    if (v !== null) return v;
  }
  return null;
}

// targets: [[key, alert]] -> Map(key -> [price | null, id of the print]) – a wish without a fixed print: the cheapest
// print by the chosen finish. An alert the web can't check: [null, the print to show]
export function prices(targets, P) {
  const out = new Map();
  for (const [k, a] of targets) {
    const o = optsOf(a);
    const cands = o.psid ? [P.row(o.psid)].filter(Boolean) : (P.prints(a.name) || []).filter(r => !SKIP_LAYOUT.has(r.layout));
    let best = [null, cands[0]?.id ?? null];
    if (webChecks(o)) {
      for (const r of cands) {
        const v = valueOf(r, o);
        if (v !== null && (best[0] === null || v < best[0])) best = [v, r.id];
      }
    }
    out.set(k, best);
  }
  return out;
}

// "below 2,00 €" / "above 10,00 €" – t(key, vars), eur(v) from the page
export function textOf(a, t, eur) {
  if (!a) return "";
  const parts = [];
  if (num(a.below) !== null) parts.push(t("al_below", { v: eur(num(a.below)) }));
  if (num(a.above) !== null) parts.push(t("al_above", { v: eur(num(a.above)) }));
  return parts.join(" · ");
}
// "Cardmarket · Ø 7 days · Foil" – empty for the defaults
export function optsText(o, t) {
  const parts = o.src === "cm" ? [] : o.src === "both" ? ["Cardmarket + TCGplayer"] : [o.src === "tcg" ? "TCGplayer" : o.src];
  if (o.basis !== "day") parts.push(t(o.basis === "avg7" ? "al_avg7" : "al_avg30"));
  if (o.finish === "f") parts.push("Foil");
  return parts.join(" · ");
}

// ---------- alerts for whole lists ----------
export function listAlarms(v, game = null) {
  const all = (Array.isArray(v) ? v : []).filter(a => a && a.lid);
  return game === null ? all : all.filter(a => gameOf(a) === game);
}
export const findList = (v, game, lid) => listAlarms(v, game).find(a => a.lid === lid) || null;

// a list's cards and their prices now: {card key: price | null} – wish/own lists: the cheapest print of the name (a pinned
// entry: exactly that print), trade lists: exactly your copy (entries without one of your copies are skipped, like the
// desktop). entries = trade.listEntries(kind, lid, items); items = the collection (uid -> copy)
export function listPrices(lkind, entries, items, opts, P) {
  const o = Object.fromEntries(Object.entries(opts || {}).filter(([k, v]) => ["src", "basis", "finish"].includes(k) && v));
  const targets = [];
  if (lkind === "wish" || lkind === "custom") {
    for (const e of entries) {
      const row = e.set && e.number ? P.print?.(e.set, e.number) || null : null;
      const key = e.name + (row ? ` (${String(e.set).toUpperCase()} #${e.number})` : "");
      targets.push([key, { ...o, kind: "wish", name: e.name, psid: row ? row.id : null }]);
    }
  } else {
    const byUid = new Map((items || []).map(it => [it.uid, it]));
    for (const e of entries) {
      const it = byUid.get(e.uid);
      if (!it) continue;
      const key = `${e.name} (${String(e.set || "").toUpperCase()}${e.foil ? " · Foil" : ""})`;
      targets.push([key, { ...o, kind: "trade", name: e.name, sid: String(it.id).replace(/_\d+$/, ""), foil: !!e.foil, finish: null }]);
    }
  }
  const out = {};
  for (const [k, [p]] of prices(targets, P)) out[k] = p;
  return out;
}

// set / change a list alert (drop / rise in %, both null = delete). base = the prices now (listPrices)
export function putList(v, game, lkind, lid, drop, rise, base, opts = {}) {
  const old = findList(v, game, lid) || {};
  const o = Object.fromEntries(["src", "basis", "finish"].map(k => [k, opts[k] || old[k]]).filter(([, x]) => x));
  const out = listAlarms(v).filter(a => !(a.lid === lid && gameOf(a) === game));
  if (drop !== null || rise !== null) {
    out.push({ ...o, lkind, lid, drop, rise, base: Object.fromEntries(Object.entries(base || {}).filter(([, p]) => p !== null)),
               hit: {}, game });
  }
  return out;
}

// "drops by 20 % · rises by 25 %"
export function listRule(a, t) {
  if (!a) return "";
  const parts = [];
  if (num(a.drop) !== null) parts.push(t("al_drop", { n: Math.round(num(a.drop)) }));
  if (num(a.rise) !== null) parts.push(t("al_rise", { n: Math.round(num(a.rise)) }));
  return parts.join(" · ");
}

// ---------- checking (the desktop's check / check_lists, after every price update) ----------
// cards / lists: the stored lists; listOf(a) -> {entries, items} of the list alert's list, or null when it is gone.
// -> {cards, lists, changed, hits: [alert …] newly triggered}. Only the open game; "hit" remembers what was reported, so
// nothing is reported twice. Only "hit", "last" and "base" change – they stay on the device.
export function check(cardsV, listsV, game, P, listOf = () => null) {
  let changed = false;
  const hits = [];
  const cards = allAlarms(cardsV).map(a => ({ ...a }));
  const mine = cards.filter(a => gameOf(a) === game);
  const pm = prices(mine.map(a => [keyOf(a), a]), P);
  for (const a of mine) {
    const p = pm.get(keyOf(a))?.[0];
    if (p === null || p === undefined) continue;
    const low = num(a.below) !== null && p <= num(a.below), high = num(a.above) !== null && p >= num(a.above);
    if ((low || high) && !a.hit) hits.push(a);
    if (a.last !== round2(p) || !!a.hit !== (low || high)) changed = true;
    a.last = round2(p);
    a.hit = low || high;
  }
  const lists = listAlarms(listsV).map(a => ({ ...a, base: { ...(a.base || {}) }, hit: { ...(a.hit || {}) } }));
  for (const a of lists) {
    if (gameOf(a) !== game) continue;
    const l = listOf(a);
    if (!l) continue;
    for (const [k, p] of Object.entries(listPrices(a.lkind, l.entries, l.items, a, P))) {
      if (p === null) continue;
      if (!(k in a.base)) { a.base[k] = p; changed = true; }
      const b = a.base[k];
      const low = num(a.drop) !== null && b > 0 && p <= b * (1 - num(a.drop) / 100);
      const high = num(a.rise) !== null && b > 0 && p >= b * (1 + num(a.rise) / 100);
      if ((low || high) && !a.hit[k]) hits.push({ ...a, card: k });
      if (!!a.hit[k] !== (low || high) || !(k in a.hit)) changed = true;
      a.hit[k] = low || high;
    }
  }
  return { cards, lists, changed, hits };
}
// triggered alerts of one game (cards + cards of lists) – the box on the Lists home
export function hitsOf(cardsV, listsV, game) {
  let n = alarmsOf(cardsV, game).filter(a => a.hit).length;
  for (const a of listAlarms(listsV, game)) n += Object.values(a.hit || {}).filter(Boolean).length;
  return n;
}

// ---------- the editor in the row (no dialog) ----------
// keys: "list:<lkind>:<lid>" for whole lists, "card:<JSON>" for one card ({kind, name[, sid, foil, set]})
export function cardKey(a) {
  const t = { kind: a.kind || "wish", name: a.name };
  if (t.kind === "trade") Object.assign(t, { sid: a.sid ?? null, foil: !!a.foil, set: a.set || "" });
  return "card:" + JSON.stringify(Object.fromEntries(Object.keys(t).sort().map(k => [k, t[k]])));
}
export const targetOf = key => (String(key).startsWith("card:") ? JSON.parse(key.slice(5)) : null);

// what the editor shows: a = drops (below / by %), b = rises (above / by %) – with the defaults of a new alert (wish:
// cheaper, trade card: more expensive), what is watched and which price counts. over: the open editor's changes (finish,
// psid) – not saved yet. listNow(lkind, lid, o) -> listPrices (lists only, for nothing but the defaults here)
export function form(cardsV, listsV, game, key, P, over = {}) {
  over = Object.fromEntries(Object.entries(over || {}).filter(([, x]) => x !== null && x !== undefined));
  if (key.startsWith("list:")) {
    const [lkind, lid] = key.slice(5).split(/:(.*)/s);
    const old = findList(listsV, game, lid) || {};
    const o = { src: old.src || "cm", basis: old.basis || "day", finish: over.finish || old.finish || "any" };
    const wish = lkind === "wish" || lkind === "custom";
    const pct = { unit: "%", step: 5, from: 1, to: 500, dec: 0 };
    return { ...o, key, list: true, kind: lkind, lid, exists: !!old.lid, now: null, sid: "", psid: "", mode: "list",
             a: { ...pct, label: "a card drops by", on: num(old.drop) !== null || (!old.lid && wish), value: num(old.drop) ?? 20 },
             b: { ...pct, label: "a card rises by", on: num(old.rise) !== null || (!old.lid && !wish), value: num(old.rise) ?? 25 } };
  }
  const t = targetOf(key), wish = t.kind === "wish";
  const old = find(cardsV, game, t.kind, t.name, t.sid, t.foil) || {};
  const a = { ...t };
  for (const k of ["src", "basis", "finish", "psid"]) if (old[k]) a[k] = old[k];
  if (over.finish) a.finish = over.finish;
  if (wish && "psid" in over) a.psid = over.psid || null;
  const o = optsOf(a);
  const [now, sid] = prices([["x", a]], P).get("x");
  const base = now || 1;
  const eurs = { unit: "€", step: 0.5, from: 0.01, to: 100000, dec: 2 };
  return { ...o, psid: o.psid || "", key, list: false, kind: t.kind, name: t.name, exists: !!old.name, now, sid: sid || "",
           mode: o.psid && wish ? "print" : "cheapest", checks: webChecks(o),
           a: { ...eurs, label: "drops below", on: num(old.below) !== null || (!old.name && wish), value: num(old.below) ?? round2(base * 0.8) },
           b: { ...eurs, label: "rises above", on: num(old.above) !== null || (!old.name && !wish), value: num(old.above) ?? round2(base * 1.25) } };
}

// save the editor; both off = delete. opts: finish / psid from the editor. -> {cards} or {lists} (the new stored list).
// listNow(opts) -> listPrices of the alert's list (only for a list alert: its starting prices)
export function saveForm(cardsV, listsV, game, key, aOn, aVal, bOn, bVal, opts = {}, listNow = () => ({})) {
  const lo = aOn ? num(aVal) : null, hi = bOn ? num(bVal) : null;
  if (key.startsWith("list:")) {
    const [lkind, lid] = key.slice(5).split(/:(.*)/s);
    const old = findList(listsV, game, lid) || {};
    const o = Object.fromEntries(["src", "basis", "finish"].map(k => [k, opts[k] || old[k]]).filter(([, x]) => x));
    const base = lo !== null || hi !== null ? listNow(o) : {};
    return { lists: putList(listsV, game, lkind, lid, lo, hi, base, o) };
  }
  const t = targetOf(key);
  const old = find(cardsV, game, t.kind, t.name, t.sid, t.foil) || {};
  const keep = Object.fromEntries(["src", "basis", "finish", "psid"].filter(k => old[k]).map(k => [k, old[k]]));
  for (const k of ["finish", "psid"]) if (k in (opts || {})) keep[k] = opts[k];
  if (t.kind === "trade") { delete keep.psid; delete keep.finish; }
  const alarm = { ...t, ...Object.fromEntries(Object.entries(keep).filter(([, x]) => x)) };
  return { cards: put(cardsV, game, alarm, lo, hi) };
}
export const remove = (cardsV, listsV, game, key) => saveForm(cardsV, listsV, game, key, false, 0, false, 0);

// a print's label for the editor: "SET #12 · Set name"
export const printLabel = r => (r ? `${String(r.set || "").toUpperCase()} #${r.number ?? ""}${r.set_name ? " · " + r.set_name : ""}` : "");
// every print of a wish card, cheapest first (no price last) – the editor's choice "one exact printing"
export function printsByPrice(name, P) {
  return (P.prints(name) || []).filter(r => !SKIP_LAYOUT.has(r.layout))
    .map(r => [r, num(r.eur) ?? num(r.eur_foil)]).sort((x, y) => (x[1] ?? 1e9) - (y[1] ?? 1e9)).map(([r]) => r);
}
