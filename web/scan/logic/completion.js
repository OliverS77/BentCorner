// Set completion – 1:1 from the desktop's cards/completion.py: how much of each set do you own? Only the calculation (the
// panel, ui/qcompletion.py, is the page's). Pure functions, no DOM, no ctx, no database.
//
// Counted per card number (one copy is enough, language/foil don't matter). Three measures (MODES):
//   booster – cards that appear in boosters (the "actual" set, without special variants); if a set has none marked yet
//             (just released), all its cards count
//   all     – all printings of the set (incl. showcase, borderless …)
//   rare    – only rare and mythic (from boosters)
//
// How the page uses it:
//   const rows = every card row of the open game (Cards.get() for each print: set / set_code, number, rarity, booster,
//                layout, released, set_name, name, eur …) – the page builds the list once per game from the card pack;
//   const items = the collection's copies ({set, number, …}; the page's collection items work as they are);
//   const data = compute(rows, items, mode, { price: card => card.eur });   // -> sets you own something of
//   //   [{code, name, released, have, total, missing_value, total_value, missing: [rows sorted by number]}]
//   //   price(row) -> € | null is optional: WITHOUT it (Orbit Kern has no prices) missing_value and total_value are null,
//   //   not 0 – the page shows "–" for "Fehlt €" / "Missing €" and leaves the sort "missing" out.
//   const fams = families(data, catalogSets);                 // main set + Commander, tokens, promos … (catalog: [{code,
//   //   name, parent}], the card pack's set list); each family has the sets inside it and sums of the three numbers
//   sortSets(fams, "progress" | "name" | "date" | "missing")  // in place; also for fam.sets
//   eur(12.5) -> "12,50 €"    pct = Math.round(have / Math.max(1, total) * 100)    done = have >= total
// A row of a node's `missing` list is a card row of the game ("#number  name  ·  price" in qcompletion.missing).
//
// Not ported: the database read (carddb: the rows come from the card pack instead), the Qt panel, the table's header
// sort of qcompletion (sortBy/_sort_state: column, direction – sortSets() has the four sorts of completion.SORT_KEYS),
// "Missing → list" (the page's lists) and "Show in Library". Texts (English, the page translates): MODES, SORTS below;
// the desktop source has them in German (Booster-Karten …) and translates through its legacy table.

import { pyRound, pySum } from "./py.js";

export const MODES = [["booster", "Booster cards"], ["all", "All printings"], ["rare", "Rare & mythic only"]];
export const SORTS = [["progress", "Progress"], ["name", "Name"], ["date", "Date"], ["missing", "Missing €"]];
const SKIP = new Set(["token", "double_faced_token", "art_series", "emblem"]);   // layouts that are not cards of the set

// 12345.5 -> "12.345,50 €" (cards/completion.eur)
export function eur(v) {
  const [int, dec] = pyRound(v, 2).toFixed(2).split(".");
  const neg = int.startsWith("-");
  const grouped = int.replace("-", "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "-" : ""}${grouped},${dec} €`;
}

const setOf = r => r.set_code ?? r.set;
const num = n => String(n ?? "None");   // (Python: str(None))

// sort key of a card number: the digits in it, then the text ("12a" after "12")
function numKey(n) {
  const digits = String(n).replace(/[^0-9]/g, "");
  return [BigInt(digits || "0"), String(n)];
}
const cmpNum = (a, b) => {
  const [x, s] = numKey(a.number), [y, t] = numKey(b.number);
  return x < y ? -1 : x > y ? 1 : s < t ? -1 : s > t ? 1 : 0;
};

// -> sets you own something of, sorted by progress (highest first):
// [{code, name, released, have, total, missing_value, total_value, missing: [rows]}]
export function compute(rows, items, mode = "booster", { price = null } = {}) {
  const owned = new Map();   // set code (lower case) -> Set of numbers
  for (const it of items) {
    if (it.set && it.number) {
      const k = String(it.set).toLowerCase();
      if (!owned.has(k)) owned.set(k, new Set());
      owned.get(k).add(String(it.number));
    }
  }
  if (!owned.size) return [];
  // WHERE set_code IN (…) AND layout NOT IN (…) [AND rarity IN ('rare', 'mythic')]   (a card without a layout drops out, as in SQL)
  let sel = rows.filter(r => owned.has(setOf(r)) && r.layout != null && !SKIP.has(r.layout)
                             && (mode !== "rare" || r.rarity === "rare" || r.rarity === "mythic"));
  if (mode !== "all") {   // booster cards only – unless the set has none marked (yet) (e.g. just released)
    const withBooster = new Set(sel.filter(r => r.booster).map(setOf));
    sel = sel.filter(r => r.booster || !withBooster.has(setOf(r)));
  }
  const sets = new Map();
  for (const r of sel) {
    const code = setOf(r);
    let s = sets.get(code);
    if (!s) sets.set(code, s = { code, name: r.set_name, numbers: new Map(), released: r.released || "" });
    const n = num(r.number);
    if (!s.numbers.has(n)) s.numbers.set(n, r);   // one row per number
  }
  const val = r => (price ? price(r) || 0 : null);
  const out = [];
  for (const [code, s] of sets) {
    const mine = owned.get(code);
    const have = [...s.numbers.keys()].filter(n => mine.has(n)).length;
    if (!have) continue;
    const missing = [...s.numbers].filter(([n]) => !mine.has(n)).map(([, r]) => r).sort(cmpNum);
    const all = [...s.numbers.values()];
    out.push({ code, name: s.name, released: s.released, have, total: s.numbers.size, missing,
               missing_value: price ? pySum(missing.map(val)) : null, total_value: price ? pySum(all.map(val)) : null });
  }
  return out.sort((a, b) => (b.have / b.total) - (a.have / a.total) || b.total - a.total);
}

// sum of a field over sets – null while none of them has a price
const sumOf = (sets, f) => (sets.some(s => s[f] != null) ? pySum(sets.map(s => s[f] ?? 0)) : null);

// Group sets into families (main set + Commander, tokens, promos … – via "parent" in the card pack's set list).
// -> [{code, name, have, total, missing_value, total_value, released, missing, sets}] sorted by progress.
export function families(data, catalog = []) {
  const byCode = new Map((catalog || []).map(c => [c.code, c]));
  const root = code => {
    const seen = new Set();
    while (byCode.get(code)?.parent && byCode.has(byCode.get(code).parent) && !seen.has(code)) {
      seen.add(code);
      code = byCode.get(code).parent;
    }
    return code;
  };
  const fams = new Map();
  for (const s of data) {
    const r = root(s.code);
    if (!fams.has(r)) fams.set(r, { code: r, name: byCode.get(r)?.name || s.name, sets: [] });
    fams.get(r).sets.push(s);
  }
  const out = [];
  for (const f of fams.values()) {
    f.sets.sort((a, b) => (a.code !== f.code) - (b.code !== f.code) || b.total - a.total);
    f.have = f.sets.reduce((n, s) => n + s.have, 0);
    f.total = f.sets.reduce((n, s) => n + s.total, 0);
    f.missing_value = sumOf(f.sets, "missing_value");
    f.total_value = sumOf(f.sets, "total_value");
    f.released = f.sets.reduce((m, s) => ((s.released || "") > m ? s.released : m), "");
    f.missing = f.sets.flatMap(s => s.missing.map(m => ({ ...m, _set: s.code })));
    out.push(f);
  }
  return out.sort((a, b) => (b.have / Math.max(1, b.total)) - (a.have / Math.max(1, a.total)) || b.total - a.total);
}

// completion.SORT_KEYS as comparators (ascending = the key's order): progress highest first, name A–Z, date newest
// first, missing € highest first (a set without a price counts as 0)
const cp = s => Array.from(s || "", ch => -ch.codePointAt(0));
const cmpArr = (a, b) => { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1; return a.length - b.length; };
export const SORT_KEYS = {
  progress: (a, b) => (-a.have / Math.max(1, a.total)) - (-b.have / Math.max(1, b.total)) || (-a.total) - (-b.total),
  name: (a, b) => { const x = (a.name || "").toLowerCase(), y = (b.name || "").toLowerCase(); return x < y ? -1 : x > y ? 1 : 0; },
  date: (a, b) => cmpArr(cp(a.released), cp(b.released)),
  missing: (a, b) => -(a.missing_value ?? 0) - -(b.missing_value ?? 0),
};

// sorts a list of sets or families in place (stable); unknown key = progress
export function sortSets(list, key = "progress") {
  return list.sort(SORT_KEYS[key] || SORT_KEYS.progress);
}
