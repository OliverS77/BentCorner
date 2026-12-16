// Group by ("Gruppieren") for the Library – 1:1 from the desktop's ui/grouping.py (the logic; ui/qgroup.py is the
// Qt view and is not ported). A chain of properties (Set › Rarity › …): each level splits the cards of the chosen node
// further; only a view, it changes nothing in the collection. Pure functions, no DOM, no ctx.
//
// How the page uses it (game = GROUP_GAMES[gameKey] or just the key; tr = the page's tr(), default identity):
//   keys(game, {allCards, tr}) -> [[key, label]]          the buttons "Group by …" (Mana value only in Magic; with
//                                                         allCards: no "foil" – the card pack has one row per print)
//   labelOfKey(game, key, {tr}) -> "Rarity"               the breadcrumbs / chips above the tree
//   // "My Collection": rows = the library rows (libview.rowOf): {set, rarity, lang, foil, count, price,
//   //   db: the card (Cards.get(): colors, cmc, type_line, set_name, released, rarity)} – price = € per copy
//   const t = tree(rows, chain, path, game, {more, by, tr});
//   //   chain = ["set", "rarity"], path = the picked branch values ["2XM"], more = Set of level numbers that show all
//   //   branches (the "+ n more" link of a column), by = "natural" | "count" | "value" (Library sort: count / price)
//   //   t.root {cards, value}, t.here {cards, value} (the picked node), t.path (what really exists),
//   //   t.cols[d] = {key, label, hidden, all, nodes: [{v, label, cards, value, on, share}]} – column d = the branches of
//   //   the node path[:d], the lit one (on) is on the path; "+ {hidden} more" is shown when hidden > 0;
//   //   t.next = [{key, label, branches}] the suggestions "branch on by …" at the end of the path
//   //   Click on a node in column d: path = path.slice(0, d).concat(v) (a lit node goes back one level: slice(0, d)).
//   const keepRow = keep(chain, path, game);               // null = everything, else row -> bool: the grid's filter
//   const shown = keepRow ? rows.filter(keepRow) : rows;
//   // "All cards": rows = the game's card rows (Cards.get(): set, rarity, type_line, colors, cmc, lang, eur, eur_foil,
//   //   set_name, released); the numbers are prints, not copies
//   const t2 = treeAll(cardRows, chain, path, game, {more, by, tr});   // same result shape as tree()
//   const keepCard = keepAll(chain, path, game);           // null = everything, else card -> bool (the grid's filter)
// Text under a node: label (already tr()'d), cards, value -> eur(value) of the page. A bare number as level label gets
// the level name before it: "Mana value 3" (qgroup._level) – the page does that.
//
// Branch values are the same as the desktop's: set = upper-case code, rarity = lower case, type = the game's type key
// ("Other"), color = a letter / "M" multicoloured / "C" colourless, mv = "0".."7" (7 = 7+), lang = lower case, foil =
// "foil" | "nonfoil", price = band index "0".."4"; "–" = unknown.
//
// Not ported: the SQL itself (sql_expr, sql_where, the SQL text of _type_sql) – "All cards" works on card rows in memory
// instead: cardValue() / keepAll() give the same branch as the SQL expression, treeAll() runs tree_sql() over rows with
// countOver()/distinctOver() in place of carddb.group_counts/distinct_counts (the Library's search text and filters are
// the caller's: pass the rows already filtered). The Qt state (saved groupings, chips, debounce, the on/off switch) is
// the page's. Texts (English, the page translates): see KEYS, COLOR_WORD, PRICE_BANDS, GROUP_GAMES and "unknown",
// "Multicolored", "Colorless", "Normal" below.

import { pySum } from "./py.js";

export const MORE_AT = 9;   // a level shows its 9 biggest branches, the rest as "+ n more"

// (key, English name) – the name is the button "Group by …"; per game some of them don't exist (see keys())
export const KEYS = [["set", "Set"], ["rarity", "Rarity"], ["type", "Card type"], ["color", "Color"], ["mv", "Mana value"],
                     ["lang", "Language"], ["foil", "Finish"], ["price", "Price"]];
export const COLOR_WORD = { pokemon: "Energy type", yugioh: "Attribute", lorcana: "Ink" };
export const PRICE_BANDS = [[1, "under 1 €"], [5, "1–5 €"], [20, "5–20 €"], [100, "20–100 €"], [null, "100 € and more"]];

// The games' share (games/*.py, English as the desktop shows it, checked by tools/web_grouping_fixture.py): typeOrder
// [key, text], rarities [key, text] in the game's order, palette (colour order), colorNames (letter -> text), foilWord,
// typeMode: "front" = the type key is somewhere in the front face of the type line (Magic), "start" = the line starts with it.
export const GROUP_GAMES = {
  mtg: { key: "mtg", typeMode: "front", foilWord: "Foil", palette: "WUBRG",
    colorNames: {},
    typeOrder: [["Creature", "Creatures"], ["Planeswalker", "Planeswalker"], ["Battle", "Battles"], ["Instant", "Instants"], ["Sorcery", "Sorceries"], ["Artifact", "Artifacts"], ["Enchantment", "Enchantments"], ["Land", "Lands"]],
    rarities: [["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["mythic", "Mythic"], ["special", "Special"], ["bonus", "Bonus"]] },
  pokemon: { key: "pokemon", typeMode: "start", foilWord: "Reverse Holo", palette: "GRWLPFDMNYC",
    colorNames: {"G": "Grass", "R": "Fire", "W": "Water", "L": "Lightning", "P": "Psychic", "F": "Fighting", "D": "Dark", "M": "Metal", "N": "Dragon", "Y": "Fairy", "C": "Colorless"},
    typeOrder: [["Pokémon", "Pokémon"], ["Trainer", "Trainer"], ["Energy", "Energy"]],
    rarities: [["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["rare holo", "Rare Holo"], ["holo rare", "Holo Rare"], ["double rare", "Double Rare"], ["ultra rare", "Ultra Rare"], ["illustration rare", "Illustration Rare"], ["special illustration rare", "Special Illustration Rare"], ["hyper rare", "Hyper Rare"], ["mega hyper rare", "Mega Hyper Rare"], ["secret rare", "Secret Rare"], ["ace spec rare", "ACE SPEC Rare"], ["shiny rare", "Shiny Rare"], ["shiny ultra rare", "Shiny Ultra Rare"], ["radiant rare", "Radiant Rare"], ["amazing rare", "Amazing Rare"], ["holo rare v", "Holo Rare V"], ["holo rare vmax", "Holo Rare VMAX"], ["holo rare vstar", "Holo Rare VSTAR"], ["character rare", "Character Rare"], ["character super rare", "Character Super Rare"], ["promo", "Promo"], ["none", "–"]] },
  yugioh: { key: "yugioh", typeMode: "start", foilWord: "1st Edition", palette: "DLEWFAV",
    colorNames: {"D": "Dark", "L": "Light", "E": "Earth", "W": "Water", "F": "Fire", "A": "Wind", "V": "Divine"},
    typeOrder: [["Monster", "Monster"], ["Spell", "Spells"], ["Trap", "Traps"]],
    rarities: [["common", "Common"], ["short print", "Short Print"], ["rare", "Rare"], ["super rare", "Super Rare"], ["ultra rare", "Ultra Rare"], ["ultimate rare", "Ultimate Rare"], ["secret rare", "Secret Rare"], ["ghost rare", "Ghost Rare"], ["gold rare", "Gold Rare"], ["premium gold rare", "Premium Gold Rare"], ["starlight rare", "Starlight Rare"], ["quarter century secret rare", "Quarter Century Secret Rare"], ["platinum secret rare", "Platinum Secret Rare"], ["prismatic secret rare", "Prismatic Secret Rare"], ["collector's rare", "Collector's Rare"]] },
  lorcana: { key: "lorcana", typeMode: "start", foilWord: "Foil", palette: "AMERST",
    colorNames: {"A": "Amber", "M": "Amethyst", "E": "Emerald", "R": "Ruby", "S": "Sapphire", "T": "Steel"},
    typeOrder: [["Character", "Characters"], ["Action", "Actions"], ["Item", "Items"], ["Location", "Locations"]],
    rarities: [["common", "Common"], ["uncommon", "Uncommon"], ["rare", "Rare"], ["super rare", "Super Rare"], ["legendary", "Legendary"], ["epic", "Epic"], ["enchanted", "Enchanted"], ["iconic", "Iconic"], ["special", "Special / Promo"]] },
};

const gameOf = g => (typeof g === "string" ? GROUP_GAMES[g] : g) || GROUP_GAMES.mtg;
const ident = s => s;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
// Python's tuple order (arrays compare element by element, a shorter prefix first)
function cmpTuple(a, b) {
  if (!Array.isArray(a)) return cmp(a, b);
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const c = cmpTuple(a[i], b[i]); if (c) return c; }
  return a.length - b.length;
}
const idx = (list, v) => { const i = list.indexOf(v); return i < 0 ? list.length : i; };
const isDigits = v => /^[0-9]+$/.test(v);
const db_ = r => r.db || {};
const hasDb = r => Object.keys(db_(r)).length > 0;   // Python: a non-empty dict
const num = x => Number(x) || 0;

// [[key, label]] of the open game – mana value only where cards have one (Magic). allCards: "All cards" (no finish)
export function keys(game, { allCards = false, tr = ident } = {}) {
  const g = gameOf(game), out = [];
  for (const [k, name] of KEYS) {
    if (k === "mv" && g.key !== "mtg") continue;
    if (allCards && k === "foil") continue;   // sql_expr(k) is None
    out.push([k, tr(k === "color" ? COLOR_WORD[g.key] || name : name)]);
  }
  return out;
}

export function labelOfKey(game, key, opts = {}) {
  const hit = keys(game, opts).find(([k]) => k === key);
  return hit ? hit[1] : key;
}

// card_type() of the game from a type line: the first of the game's types found ("Other" otherwise)
export function cardType(game, typeLine) {
  const g = gameOf(game), line = typeLine || "";
  const front = g.typeMode === "front" ? line.split("//")[0] : line;
  for (const [key] of g.typeOrder) if (g.typeMode === "front" ? front.includes(key) : front.startsWith(key)) return key;
  return "Other";
}

function priceBand(p) {
  for (let i = 0; i < PRICE_BANDS.length; i++) if (PRICE_BANDS[i][0] === null || p < PRICE_BANDS[i][0]) return String(i);
  return "–";
}

// the branch of a library row for a property – always exactly one (never null: "–" collects the unknown)
export function value(r, key, game) {
  const g = gameOf(game), db = db_(r);
  if (key === "set") return String(r.set || "").toUpperCase() || "–";
  if (key === "rarity") return String(r.rarity || db.rarity || "").toLowerCase() || "–";
  if (key === "type") return hasDb(r) ? cardType(g, db.type_line) : "–";
  if (key === "color") {
    const cs = [...String(db.colors ?? "")].filter(c => /\p{L}/u.test(c));
    return new Set(cs).size > 1 ? "M" : cs.length ? cs[0] : "C";
  }
  if (key === "mv") return db.cmc == null ? "–" : String(Math.min(7, Math.trunc(db.cmc)));
  if (key === "lang") return String(r.lang || "en").toLowerCase();
  if (key === "foil") return r.foil ? "foil" : "nonfoil";
  if (key === "price") return priceBand(num(r.price));
  return "–";
}

// natural order of the branches: sets new → old, rarities as the game lists them, colours in the palette's order +
// multi + colourless, mana value 0 → 7+, price bands low → high
function natural(g, key, vals, rowsOf) {
  const by = f => vals.slice().sort((a, b) => cmpTuple(f(a), f(b)));
  if (key === "rarity") { const o = g.rarities.map(x => x[0]); return by(v => [idx(o, v), v]); }
  if (key === "type") { const o = g.typeOrder.map(x => x[0]); return by(v => [idx(o, v), v]); }
  if (key === "color") { const o = [...g.palette, "M", "C"]; return by(v => [idx(o, v), v]); }
  if (key === "mv" || key === "price") return by(v => [v === "–" ? 1 : 0, isDigits(v) ? Number(v) : 0]);
  if (key === "set") {
    const released = v => String((rowsOf[v].map(db_).find(d => Object.keys(d).length) || {}).released || "");
    // newest first = the released text compared backwards (Python: chr(0x10FFFF - ord(c)) per character)
    return by(v => [v === "–" ? 1 : 0, Array.from(released(v), ch => 0x10FFFF - ch.codePointAt(0)), v]);
  }
  if (key === "foil") return by(v => [v !== "nonfoil" ? 1 : 0]);
  return vals.slice().sort(cmp);
}

// human name of a branch (English; tr = the page's tr())
export function branchLabel(game, key, v, rows = [], tr = ident) {
  const g = gameOf(game);
  if (v === "–") return tr("unknown");
  if (key === "set") {
    const db = rows.map(db_).find(d => d.set_name);
    return (db && db.set_name) || v;
  }
  const pick = (pairs, k, dflt) => { const p = pairs.find(x => x[0] === k); return p ? p[1] : dflt; };
  if (key === "rarity") return tr(pick(g.rarities, v, titleCase(v)));
  if (key === "type") return tr(pick(g.typeOrder, v, v));
  if (key === "color") {
    if (v === "M") return tr("Multicolored");
    if (v === "C") return tr("Colorless");
    return tr(Object.prototype.hasOwnProperty.call(g.colorNames || {}, v) ? g.colorNames[v] : v);
  }
  if (key === "mv") return v === "7" ? "7+" : v;
  if (key === "lang") return v.toUpperCase();
  if (key === "foil") return v === "foil" ? g.foilWord : tr("Normal");
  if (key === "price") return tr(PRICE_BANDS[Number(v)][1]);
  return v;
}

// Python's str.title(): every run of letters starts upper-case, the rest lower-case
function titleCase(s) {
  return s.replace(/\p{L}+/gu, w => w[0].toUpperCase() + w.slice(1).toLowerCase());
}

export const cards = rows => rows.reduce((n, r) => n + (Math.trunc(r.count) || 0), 0);
export const worth = rows => pySum(rows.map(r => num(r.price) * (Math.trunc(r.count) || 0)));

// branches of the cards `rows` by `key`: [{v, label, cards, value, rows}] – natural order, or the biggest first
// (by = "count" | "value", when the library is sorted that way)
export function children(rows, key, game, by = "natural", tr = ident) {
  const g = gameOf(game), rowsOf = Object.create(null);
  const order = [];
  for (const r of rows) {
    const v = value(r, key, g);
    if (!rowsOf[v]) { rowsOf[v] = []; order.push(v); }
    rowsOf[v].push(r);
  }
  const out = natural(g, key, order, rowsOf).map(v => ({ v, label: branchLabel(g, key, v, rowsOf[v], tr), cards: cards(rowsOf[v]),
                                                          value: worth(rowsOf[v]), rows: rowsOf[v] }));
  if (by === "count") out.sort((a, b) => b.cards - a.cards);
  else if (by === "value") out.sort((a, b) => b.value - a.value);
  return out;
}

// filter for the grid: a row stays if it lies on the chosen path (path = branch values, as long as or shorter than the
// chain). Empty path = null (everything)
export function keep(chain, path, game) {
  const g = gameOf(game), steps = chain.slice(0, path.length).map((k, i) => [k, path[i]]);
  if (!steps.length) return null;
  return r => steps.every(([k, v]) => value(r, k, g) === v);
}

// one column of the tree: the 9 biggest branches (+ the one on the path) unless all are shown
function column(game, key, kids, pick, showAll, tr) {
  const total = Math.max(1, kids.reduce((n, b) => n + b.cards, 0));
  let shown = kids, hidden = 0;
  if (!showAll && kids.length > MORE_AT) {
    const top = kids.slice().sort((a, b) => b.cards - a.cards).slice(0, MORE_AT);
    const keepV = new Set(top.map(b => b.v));
    if (pick) keepV.add(pick);
    shown = kids.filter(b => keepV.has(b.v));
    hidden = kids.length - shown.length;
  }
  return { key, label: labelOfKey(game, key, { tr }), hidden, all: kids.length,
           nodes: shown.map(b => ({ v: b.v, label: b.label, cards: b.cards, value: b.value, on: b.v === pick, share: b.cards / total })) };
}

const moreSet = more => (more instanceof Set ? more : new Set(more || []));

// The tree for the view: one column per level of the chain. Only the bright path fans out: column d holds the branches
// of the node path[:d]; the one on the path is lit, the others dimmed – every one with its number.
// opts: more (levels that show all their branches), by ("natural" | "count" | "value"), tr
export function tree(rows, chain, path, game, { more = [], by = "natural", tr = ident } = {}) {
  const g = gameOf(game), mo = moreSet(more);
  const out = { root: { cards: cards(rows), value: worth(rows) }, cols: [], next: [], path: [] };
  let here = rows;
  for (let d = 0; d < chain.length; d++) {
    const key = chain[d], kids = children(here, key, g, by, tr);
    if (!kids.length) break;
    let pick = d < path.length ? path[d] : null;
    if (pick !== null && !kids.some(b => b.v === pick)) pick = null;   // (the path doesn't exist here any more)
    out.cols.push(column(g, key, kids, pick, mo.has(d), tr));
    if (pick === null) break;
    out.path.push(pick);
    here = kids.find(b => b.v === pick).rows;
  }
  // suggestions at the end of the bright path: the properties not yet in the chain, with their number of branches
  if (out.path.length === chain.length) {
    const used = new Set(chain);
    for (const [k, name] of keys(g, { tr })) {
      if (used.has(k)) continue;
      const n = new Set(here.map(r => value(r, k, g))).size;
      if (n > 1) out.next.push({ key: k, label: name, branches: n });
    }
  }
  out.here = { cards: cards(here), value: worth(here) };
  return out;
}

// ---------- "All cards": the same tree from the game's card rows ----------
// The desktop counts each level with a GROUP BY in SQL; here the card rows (Cards.get(): set / set_code, rarity,
// type_line, colors, cmc, lang, eur, eur_foil, set_name, released) are counted in memory. cardValue() is sql_expr(key).

const setOf = c => c.set_code ?? c.set;
const price_ = c => (c.eur ?? c.eur_foil ?? 0);   // COALESCE(c.eur, c.eur_foil, 0)

// the branch of a card row – same as the SQL expression of "All cards" (null: the property doesn't exist there – finish)
export function cardValue(c, key, game) {
  const g = gameOf(game);
  if (key === "set") return String(setOf(c) ?? "").toUpperCase() || "–";
  if (key === "rarity") return String(c.rarity ?? "").toLowerCase() || "–";
  if (key === "type") return g.typeOrder.length ? cardType(g, c.type_line) : "Other";
  if (key === "color") {
    const letters = String(c.colors ?? "").replace(/[, /]/g, "");
    return letters.length > 1 ? "M" : letters.length === 1 ? letters : "C";
  }
  if (key === "mv") return c.cmc == null ? "–" : String(Math.min(7, Math.trunc(c.cmc)));
  if (key === "lang") return String(c.lang ?? "").toLowerCase() || "en";
  if (key === "price") return priceBand(price_(c));
  return null;
}

// the chain as far as "All cards" can follow it (a finish level from My Collection ends it)
const sqlChain = chain => { const out = []; for (const k of chain) { if (k === "foil") break; out.push(k); } return out; };

// filter for the grid: the cards of the chosen branch (sql_where) – null = everything, else card -> bool
export function keepAll(chain, path, game) {
  const g = gameOf(game), steps = sqlChain(chain).slice(0, path.length).map((k, i) => [k, path[i]]);
  if (!steps.length) return null;
  return c => steps.every(([k, v]) => cardValue(c, k, g) === v);
}

// carddb.group_counts in memory: [[value, prints, sum of prices, set name, released]] for the cards that lie on `path`
// (steps = [[key, v]]), grouped by `key`
export function countOver(cardRows, key, game, steps = []) {
  const g = gameOf(game), by = new Map();
  for (const c of cardRows) {
    if (!steps.every(([k, v]) => cardValue(c, k, g) === v)) continue;
    const v = cardValue(c, key, g);
    let e = by.get(v);
    if (!e) by.set(v, e = { n: 0, w: [], name: null, rel: null });
    e.n++;
    e.w.push(price_(c));
    if (c.set_name != null && (e.name === null || c.set_name > e.name)) e.name = c.set_name;   // MAX(): NULLs don't count
    if (c.released != null && (e.rel === null || c.released > e.rel)) e.rel = c.released;
  }
  return [...by].map(([v, e]) => [v, e.n, pySum(e.w), e.name, e.rel]);
}

// carddb.distinct_counts in memory: how many branches each key would have among the cards on `path`
export function distinctOver(cardRows, keyList, game, steps = []) {
  const g = gameOf(game), on = cardRows.filter(c => steps.every(([k, v]) => cardValue(c, k, g) === v));
  return keyList.map(k => new Set(on.map(c => cardValue(c, k, g))).size);
}

// tree() for "All cards": count(key, steps) -> [[v, prints, value, set name, released]] and distinct(keys, steps) -> [n, …]
// (steps = [[key, v]] of the path so far). Same result as tree() – the numbers are prints, not copies.
export function treeSql(count, distinct, chain, path, game, { more = [], by = "natural", tr = ident } = {}) {
  const g = gameOf(game), mo = moreSet(more), ch = sqlChain(chain);
  const total = count(null, []);
  const root = { cards: total.reduce((n, r) => n + r[1], 0), value: pySum(total.map(r => r[2] || 0)) };
  const out = { root, cols: [], next: [], path: [], here: { ...root } };
  let steps = [];
  for (let d = 0; d < ch.length; d++) {
    const key = ch[d], res = count(key, steps);
    if (!res.length) break;
    const rowsOf = Object.create(null), nums = Object.create(null);
    for (const [v, n, w, sn, rel] of res) { rowsOf[String(v)] = [{ db: { set_name: sn, released: rel } }]; nums[String(v)] = [n, w || 0]; }
    const kids = natural(g, key, Object.keys(rowsOf), rowsOf).map(v => ({ v, label: branchLabel(g, key, v, rowsOf[v], tr), cards: nums[v][0], value: nums[v][1] }));
    if (by === "count") kids.sort((a, b) => b.cards - a.cards);
    else if (by === "value") kids.sort((a, b) => b.value - a.value);
    let pick = d < path.length ? path[d] : null;
    if (pick !== null && !kids.some(b => b.v === pick)) pick = null;
    out.cols.push(column(g, key, kids, pick, mo.has(d), tr));
    if (pick === null) break;
    out.path.push(pick);
    out.here = { cards: nums[pick][0], value: nums[pick][1] };
    steps = steps.concat([[key, pick]]);
  }
  if (out.path.length === ch.length) {
    const used = new Set(chain), rest = keys(g, { allCards: true, tr }).filter(([k]) => !used.has(k));
    const ns = distinct(rest.map(([k]) => k), steps);
    out.next = rest.map(([k, name], i) => ({ key: k, label: name, branches: ns[i] })).filter(x => x.branches > 1);
  }
  return out;
}

// tree for "All cards" straight from the card rows (already filtered by the Library's search and filters)
export function treeAll(cardRows, chain, path, game, opts = {}) {
  const g = gameOf(game);
  // count(null) is the desktop's count("'all'", [], []): one row with everything
  const count = (key, steps) => {
    if (key !== null) return countOver(cardRows, key, g, steps);
    const all = countOver(cardRows, "set", g, steps);
    return [["all", all.reduce((n, r) => n + r[1], 0), pySum(all.map(r => r[2])), null, null]];
  };
  return treeSql(count, (ks, steps) => distinctOver(cardRows, ks, g, steps), chain, path, g, opts);
}
