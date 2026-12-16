// The Library's card search without Qt and without a database – 1:1 from the desktop: ui/searchbox.py (search syntax:
// parse_query, apply_criterion, split_year, split_print_query, color_letters, SearchBox.filters(live=True),
// CountSection.matches), cards/carddb.py (_filters = the SQL conditions, fts_terms/FTS match, name_rank, SORTS,
// flip_order), ui/librarycore.py (SORT_NATURAL, sort_reverse, how "mine" filters and sorts). Pure functions: the page
// hands in the card rows (Cards.get(): colors/keywords are STRINGS like the desktop's – "WU", "Flying, Trample"; empty
// = null in the pack = "" here) and what the desktop reads from its card database (opts / ctx below).
//
//   parseQuery(text) -> [[kind, value, exclude, op], …], rest
//   applyCriterion(f, key, value, neg, op, game)      splitYear(text, ctx) -> [year|null, rest]
//   splitPrintQuery(text, ctx) -> [code|null, number|null, rest]      colorLetters(value, game)
//   filters(text, adv, game, ctx, live = true) -> {f, text}          SearchBox.filters(): advanced search + syntax
//   matcher(f, text, opts) -> row => bool                             carddb._filters + the full-text search
//   sortRows(rows, sort, opts) -> new array                           carddb.SORTS / relevance / "new" / "count"
//   sortReverse(sort, dir), ownedMatches(count, n, mode), ctxFrom(cards), GAMES, SORT_NATURAL, SORTS
//
// game = a GAMES entry (games/<game>.py: palette, color_specials, color_words, card_types, supertypes, flag_terms,
// variant_numbers, regulation_marks, ranges, text_fields, rarities – the same for every game, no Magic in the code).
// ctx (the desktop asks its card database): {codes: Set of lower-case set codes | null (no data), setNames: Map(normalized
// set name -> code), nameStarts(text) -> bool, isCardName(text) -> bool, year: this year}; ctxFrom(cards) makes one.
// opts of matcher/sortRows: price(row) -> € | null (COALESCE(eur, eur_foil); null = no price like SQL NULL: a price range
// leaves such cards out), count(row) -> copies owned (the "Besitz" filter, sort "count"), added(row) -> time (sort "new"
// in the collection), cond(row) -> rank (sort "cond"), onlyIds/excludeIds (Set), noTokens, setsOf(row) -> set codes of
// the card across all its prints (sets_mode "and"), altNames (Set of card names found by their printed name), game, text,
// reverse.
//
// Not ported (the web's card pack has no such field / no database):
// - artist, flavor_text, flavor_name: the pack has none – lib.js loads the details file when "a:"/"ft:" asks and the rows
//   carry them from then on; before that (and in the free text) a row without the field is not ruled out. The full-text
//   rank bm25 (sort "relevance" ends on released DESC instead).
// - printed names in other languages (names_by_printed): pass them as opts.altNames; set_name_index' other-language
//   names (setnames.json): pass ctx.setNames; one_per_name, where_sql (Group by), the old free "type" text is kept.
// - sets_mode "and" needs opts.setsOf (else it filters like "or"); owned needs opts.count (else it is ignored).
// - legalities: the desktop stores only the formats a card is legal in – the web pack has every format with its status;
//   here a format counts when its status is "legal" (or 1/true as Yu-Gi-Oh!'s banlist keys). Restricted/banned = not legal.
// - FTS5 tokenizer (unicode61, remove_diacritics 2) is imitated: letters/digits, accents off, every word is a prefix.
// - "mine"-only Python shortcuts (rows filtered by name words when the card is not in the database) are not needed here.

// ---------- the games (games/*.py, via tools/web_libquery_fixture.py) ----------
const MTG_SUPER = ["Legendary", "Basic", "Snow", "World"];
const likeFlag = key => row => likeIn(row.frame_effects || "", `%${key}%`);
export const GAMES = {
  mtg: {
    key: "mtg", palette: "WUBRG", colorSpecials: "CM", colorWords: {}, flagTerms: {}, variantNumbers: false, regulationMarks: [],
    cardTypes: ["Creature", "Land", "Artifact", "Enchantment", "Planeswalker", "Instant", "Sorcery", "Battle", "Kindred"],
    supertypes: MTG_SUPER, supertypesMode: "all",
    rarities: ["common", "uncommon", "rare", "mythic", "special"],
    ranges: [["mv", "Manawert", 0], ["pow", "Stärke", 0], ["tou", "Widerstand", 0], ["price", "Preis (€)", 2]],
    textFields: ["oracle", "name", "type", "keyword", "flavor", "artist"],
  },
  pokemon: {
    key: "pokemon", palette: "GRWLPFDMNYC", colorSpecials: "", colorWords: {}, flagTerms: {}, variantNumbers: false,
    regulationMarks: "ABCDEFGHIJ".split(""),
    cardTypes: ["Pokémon", "Trainer", "Energy"],
    supertypes: ["Basic", "Stage1", "Stage2", "VMAX", "VSTAR", "MEGA", "BREAK", "Item", "Supporter", "Stadium", "Tool", "Normal", "Special"],
    supertypesMode: "any",
    rarities: ["common", "uncommon", "rare", "rare holo", "holo rare", "double rare", "ultra rare", "illustration rare",
      "special illustration rare", "hyper rare", "mega hyper rare", "secret rare", "ace spec rare", "shiny rare",
      "shiny ultra rare", "radiant rare", "amazing rare", "holo rare v", "holo rare vmax", "holo rare vstar",
      "character rare", "character super rare", "promo", "none"],
    ranges: [["pow", "KP", 0], ["mv", "Rückzug", 0], ["price", "Preis (€)", 2]],
    textFields: ["oracle", "name", "type", "keyword", "flavor", "artist"],
  },
  yugioh: {
    key: "yugioh", palette: "DLEWFAV", colorSpecials: "", colorWords: {}, flagTerms: {}, variantNumbers: true, regulationMarks: [],
    cardTypes: ["Monster", "Spell", "Trap"],
    supertypes: ["Normal", "Effect", "Fusion", "Ritual", "Synchro", "XYZ", "Link", "Pendulum", "Tuner"], supertypesMode: "any",
    rarities: ["common", "short print", "rare", "super rare", "ultra rare", "ultimate rare", "secret rare", "ghost rare",
      "gold rare", "premium gold rare", "starlight rare", "quarter century secret rare", "platinum secret rare",
      "prismatic secret rare", "collector's rare"],
    ranges: [["pow", "ATK", 0], ["tou", "DEF", 0], ["mv", "Stufe / Rang / Link", 0], ["loy", "Pendelbereich", 0], ["price", "Preis (€)", 2]],
    textFields: ["oracle", "name", "type", "keyword"],
  },
  lorcana: {   // held (no packs yet) – the description is here for the day it comes
    key: "lorcana", palette: "AMERST", colorSpecials: "", flagTerms: { Inkable: likeFlag("inkable") }, variantNumbers: false,
    regulationMarks: [],
    colorWords: { amber: "A", amethyst: "M", emerald: "E", ruby: "R", sapphire: "S", steel: "T", bernstein: "A", smaragd: "E",
      rubin: "R", saphir: "S", stahl: "T" },
    cardTypes: ["Character", "Action", "Item", "Location"], supertypes: ["Storyborn", "Dreamborn", "Floodborn", "Song", "Inkable"],
    supertypesMode: "all",
    rarities: ["common", "uncommon", "rare", "super rare", "legendary", "epic", "enchanted", "iconic", "special"],
    ranges: [["mv", "Cost", 0], ["pow", "Strength", 0], ["tou", "Willpower", 0], ["loy", "Lore", 0], ["move", "Movement", 0], ["price", "Price (€)", 2]],
    textFields: ["oracle", "name", "type", "keyword", "flavor", "artist"],
  },
};

// ---------- small Python / SQLite stand-ins ----------
const words = s => String(s ?? "").split(/\s+/).filter(Boolean);                       // str.split()
const sameWord = (w, v) => w === v;
// `w is not x` in the desktop: CPython hands out ONE object for every single latin-1 character, so a one-character word
// equal to x is dropped everywhere ("7 7" -> number 7 and both are gone); longer words only at their own place
const dropWord = (ws, i) => ws.filter((w, k) => k !== i && !(w.length === 1 && w.charCodeAt(0) < 256 && sameWord(w, ws[i])));
const asciiLower = s => String(s).replace(/[A-Z]/g, c => c.toLowerCase());               // SQLite LOWER()/LIKE: ASCII only
const cap = s => s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase();                  // _cap
const norm = s => words(String(s || "").toLowerCase().replace(/&/g, " ").replace(/[^\p{L}\p{N}_]+/gu, " ")).join(" ");   // _norm
const likeRes = new Map();
function likeRe(pat) {
  let re = likeRes.get(pat);
  if (!re) {
    re = new RegExp("^" + [...pat].map(c => c === "%" ? "[\\s\\S]*" : c === "_" ? "[\\s\\S]" : c.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")).join("") + "$", "u");
    likeRes.set(pat, re);
  }
  return re;
}
// SQL LIKE: % and _ are wildcards (also in what the user typed, as in the desktop), ASCII letters ignore case
const likeIn = (s, pat) => likeRe(asciiLower(pat)).test(asciiLower(s));
const sqlInt = v => { const m = /^\s*[+-]?\d+/.exec(String(v ?? "")); return m ? parseInt(m[0], 10) : 0; };   // CAST(x AS INTEGER)
const sqlReal = v => { const m = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(String(v ?? "")); return m ? parseFloat(m[0]) : 0; };
function toFloat(v) {                                                                      // _to_float: float(v.replace(",", "."))
  const s = v.replace(",", ".").trim();
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s);
  if (/^[+-]?(inf|infinity)$/i.test(s)) return s[0] === "-" ? -Infinity : Infinity;
  if (/^[+-]?nan$/i.test(s)) return NaN;
  return null;
}

// ---------- search syntax ----------
const TOKEN = /(-?)([a-zA-Z]+)(>=|<=|:|=|>|<)("([^"]*)"|\S+)/g;
const KEYS = { t: "type", type: "type", o: "oracle", oracle: "oracle", text: "oracle", k: "kw", kw: "kw", keyword: "kw",
  n: "name", name: "name", a: "artist", artist: "artist", ft: "flavor", flavor: "flavor", r: "rarity", rarity: "rarity",
  f: "format", format: "format", legal: "format", s: "set", e: "set", set: "set", c: "color", color: "color", i: "color",
  ink: "color", mv: "mv", cmc: "mv", pow: "pow", power: "pow", tou: "tou", toughness: "tou", eur: "price", preis: "price",
  price: "price", year: "year", jahr: "year" };
const RAR = { c: "common", u: "uncommon", r: "rare", m: "mythic", s: "special" };
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// Search text -> [criteria, remaining free text]. Criterion: [kind, value, exclude?, operator].
export function parseQuery(text) {
  const crit = [], rest = [];
  let pos = 0, m;
  TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(text))) {
    if (m[0] === "") { TOKEN.lastIndex++; continue; }
    const key = own(KEYS, m[2].toLowerCase()) ? KEYS[m[2].toLowerCase()] : null;
    if (key === null) continue;
    rest.push(text.slice(pos, m.index));
    pos = m.index + m[0].length;
    crit.push([key, m[5] !== undefined ? m[5] : m[4], m[1] === "-", m[3]]);
  }
  rest.push(text.slice(pos));
  return [crit, words(rest.join("")).join(" ")];
}

const NUM = /^#?(\d{1,4}[a-z★]?)(?:\/\d{1,4})?$/i;     // "7", "#7", "007/234" (as on the card)
const LNUM = /^#?([a-z]{1,4}\d{1,4}[a-z]?)$/i;         // "EN008", "TG12", "SWSH286" – only if the word is not a set code
function numOf(word, codes) {
  let m = NUM.exec(word);
  if (m) return m[1];
  m = LNUM.exec(word);
  if (m && !codes.has(word.toLowerCase().replace(/^#+/, ""))) return m[1];
  return null;
}
const lstrip = (s, chars) => { let i = 0; while (i < s.length && chars.includes(s[i])) i++; return s.slice(i); };

// "sonne mond 7", "final fantasy #7", "Welten im Wandel 076/236" -> [code, number|null, rest] or null
function splitSetName(text, ctx) {
  const ws = words(text);
  const ni = ws.findIndex(w => NUM.test(w));
  const num = ni >= 0 ? ws[ni] : null;
  const rem = words(norm((ni >= 0 ? dropWord(ws, ni) : ws).join(" ")));
  const names = rem.length && ctx.setNames ? ctx.setNames : new Map();
  const get = k => names instanceof Map ? names.get(k) : own(names, k) ? names[k] : undefined;
  for (let size = rem.length; size > 0; size--) {
    for (let i = 0; i + size <= rem.length; i++) {
      const code = get(rem.slice(i, i + size).join(" "));
      if (code === undefined) continue;
      const rest = [...rem.slice(0, i), ...rem.slice(i + size)];
      if (size === 1 && !num && rest.length && !isCardName(rest.join(" "), ctx)) continue;
      if (!rest.length && !num && isCardName(rem.join(" "), ctx)) return null;
      return [code, num ? NUM.exec(num)[1] : null, rest.join(" ")];
    }
  }
  return null;
}
const isCardName = (text, ctx) => !!(ctx.isCardName && ctx.isCardName(text));
const nameStarts = (text, ctx) => !!(ctx.nameStarts && ctx.nameStarts(text));

const YEAR = /^(19[89]\d|20\d\d)$/;
// "glurak 1999" -> [1999, "glurak"]; not if the text is (the start of) a card name or the year stands next to a set code
export function splitYear(text, ctx = {}) {
  const ws = words(text);
  const yi = ws.map((w, i) => YEAR.test(w) && parseInt(w, 10) <= (ctx.year ?? new Date().getFullYear()) + 1 ? i : -1).filter(i => i >= 0);
  if (yi.length !== 1) return [null, text];
  const rest = ws.filter((_, i) => i !== yi[0]);
  if (ctx.codes) {
    if (rest.some(w => ctx.codes.has(w.toLowerCase().replace(/^#+/, ""))) || nameStarts(text, ctx)) return [null, text];
  }
  return [parseInt(ws[yi[0]], 10), rest.join(" ")];
}

// -> [code|null, number|null, rest]
export function splitPrintQuery(text, ctx = {}) {
  const found = splitCode(text, ctx);
  if (found[0] === null && found[1] === null) {
    const named = splitSetName(text, ctx);
    if (named) return named;
    const mixed = splitNamePrint(text, ctx);
    if (mixed) return mixed;
  }
  return found;
}

// card name + number and/or set code in any order ("lucario 27", "pikachu sv8", "glurak sv3 6")
function splitNamePrint(text, ctx) {
  const ws = words(text);
  if (ws.length < 2 || !ctx.codes) return null;
  const codes = ctx.codes;
  let code = null, num = null;
  const rest = [], digits = [];
  for (const w of ws) {
    const lw = w.toLowerCase().replace(/^#+/, "");
    if (/^\d+$/.test(lw) && codes.has(lw)) digits.push(lw);
    else if (code === null && codes.has(lw)) code = lw;
    else if (num === null && NUM.test(w)) num = NUM.exec(w)[1];
    else rest.push(w);
  }
  if (digits.length) {   // one number alone = the card number; two = "5/204 • EN • 1": number, then set
    if (num === null && digits.length === 1 && code === null) num = digits[0];
    else if (num === null && code === null) { num = digits[0]; code = digits[1]; }
    else if (code === null) code = digits[0];
    else if (num === null) num = digits[0];
    rest.push(...digits.slice(2));
  }
  if (!rest.length || (code === null && num === null)) return null;
  const name = rest.join(" ");
  if (nameStarts(text, ctx) || !nameStarts(name, ctx)) return null;
  return [code, num, name];
}

function splitCode(text, ctx) {
  const ws = words(text);
  const codes = ctx.codes || new Set();
  if (ws.length === 1 && ctx.codes) {   // "fic#19", "fic19", "fic-0019": set and number in one word
    const w = ws[0].toLowerCase();
    for (let i = Math.min(w.length - 1, 6); i > 1; i--) {   // longest matching set code first ("m21" before "m2")
      const code = w.slice(0, i), rest = lstrip(w.slice(i), "#-.");
      if (codes.has(code) && rest && NUM.test(rest) && /\d/.test(rest[0])) return [code, NUM.exec(rest)[1], ""];
      if (codes.has(code) && rest && LNUM.test(rest)) return [code, LNUM.exec(rest)[1], ""];   // "ra01-en008"
    }
  }
  if (!ws.length || ws.length > 2) return [null, null, text];
  const ni = ws.findIndex(w => numOf(w, codes));
  const num = ni >= 0 ? ws[ni] : null;
  const other = ni >= 0 ? dropWord(ws, ni) : ws;
  if (other.length > 1) return [null, null, text];
  const code = other.length && codes.has(other[0].toLowerCase()) ? other[0].toLowerCase() : null;
  if (other.length && code === null) return [null, null, text];   // a number only counts together with a set
  return [code, num !== null ? numOf(num, codes) : null, ""];
}

// c:/i: value -> color letters: words of the game ("amber,steel") or letters as in Magic ("rg")
export function colorLetters(value, game = GAMES.mtg) {
  const ws = value.toLowerCase().split(/[,/+]/).filter(Boolean);
  const cw = game.colorWords || {};
  if (Object.keys(cw).length && ws.length && ws.every(w => own(cw, w))) return ws.map(w => cw[w]).join("");
  return [...value.toUpperCase()].filter(ch => (game.palette + game.colorSpecials).includes(ch)).join("");
}

const push = (f, k, v) => { (f[k] ||= []).push(v); };
const setdef = (f, k, v) => { if (!(k in f)) f[k] = v; };

// Apply a search-syntax criterion to the filter object (live, without chips). game: card types / supertypes / colors.
export function applyCriterion(f, key, value, neg, op, game = GAMES.mtg) {
  if (key === "oracle" || key === "name" || key === "artist" || key === "flavor") push(f, "texts", [key, value, neg]);
  else if (key === "type") {
    const v = cap(value);
    const k = game.cardTypes.includes(v) ? "types" : game.supertypes.includes(v) ? "supertypes" : "subtypes";
    if (neg) push(f, `not_${k}`, v);
    else { push(f, k, v); setdef(f, `${k}_mode`, "all"); }
  } else if (key === "kw") {
    if (neg) push(f, "not_keywords", cap(value));
    else { push(f, "keywords", cap(value)); setdef(f, "keywords_mode", "all"); }
  } else if (key === "rarity") {
    push(f, neg ? "not_rarities" : "rarities", value.length === 1 ? (own(RAR, value.toLowerCase().slice(0, 1)) ? RAR[value.toLowerCase().slice(0, 1)] : value.toLowerCase()) : value.toLowerCase());
  } else if (key === "format") push(f, neg ? "not_formats" : "formats", value.toLowerCase());
  else if (key === "set") f.set_codes = [...(f.set_codes || []), value.toLowerCase()];
  else if (key === "color") {
    f.colors = colorLetters(value, game);
    f.color_mode = { "=": "exact", "<=": "atmost", "<": "atmost" }[op] || "any";
  } else if (key === "mv" || key === "pow" || key === "tou" || key === "price" || key === "year") {
    const v = toFloat(value);
    if (v === null) return;
    const step = key === "price" ? 0.01 : 1;
    const [lo, hi] = { ">=": [v, null], ">": [v + step, null], "<=": [null, v], "<": [null, v - step] }[op] || [v, v];
    (f.ranges ||= {})[key] = [lo, hi];
  }
}

// SearchBox.filters(live): adv = the advanced search as a plain object (null values = section off / empty):
//   set_codes, sets_mode, colors, color_mode, supertypes, subtypes(+_mode), keywords(+_mode), rarities, formats_any,
//   regulation, not_regulation, not_types/not_supertypes/not_subtypes/not_keywords/not_rarities/not_formats,
//   ranges {key: [lo, hi]}, texts [[field, text, exclude]], owned [n, "min"|"exact"]; (types: allowed, the desktop's
//   type boxes only ever exclude)
// -> {f, text}  (text = the free rest, trimmed)
export function filters(text, adv = {}, game = GAMES.mtg, ctx = {}, live = true) {
  const f = {}, has = k => Array.isArray(adv[k]) && adv[k].length;
  if (has("set_codes")) { f.set_codes = [...adv.set_codes]; f.sets_mode = adv.sets_mode ?? null; }
  if (adv.colors) { f.colors = adv.colors; f.color_mode = adv.color_mode ?? null; }
  if (has("types")) { f.types = [...adv.types]; if (adv.types_mode) f.types_mode = adv.types_mode; }
  if (has("supertypes")) f.supertypes = [...adv.supertypes];
  for (const key of ["subtypes", "keywords"]) if (has(key)) { f[key] = [...adv[key]]; f[`${key}_mode`] = adv[`${key}_mode`] ?? null; }
  if (has("rarities")) f.rarities = [...adv.rarities];
  if (adv.formats_any != null) f.formats_any = [...adv.formats_any];
  if ((game.regulationMarks || []).length) {
    if (has("regulation")) f.regulation = [...adv.regulation];
    if (has("not_regulation")) f.not_regulation = [...adv.not_regulation];
  }
  for (const key of ["types", "supertypes", "subtypes", "keywords", "rarities", "formats"]) if (has(`not_${key}`)) f[`not_${key}`] = [...adv[`not_${key}`]];
  if (adv.ranges && Object.keys(adv.ranges).length) f.ranges = Object.fromEntries(Object.entries(adv.ranges).map(([k, v]) => [k, [...v]]));
  if (has("texts")) f.texts = adv.texts.map(t => [...t]);
  if (adv.owned) f.owned = [...adv.owned];
  if (live) {
    let crit;
    [crit, text] = parseQuery(text);
    for (const c of crit) applyCriterion(f, ...c, game);
    let year;
    [year, text] = splitYear(text, ctx);   // "glurak 1999"
    if (year) (f.ranges ||= {}).year = [year, year];
    let code, num;
    [code, num, text] = splitPrintQuery(text, ctx);   // "sos", "001", "sos 123"
    if (code) {
      f.set_codes = [...new Set([...(f.set_codes || []), code])].sort();
      setdef(f, "sets_mode", "or");
    }
    if (num) f.number = num;
  }
  return { f, text: text.trim() };
}

// ---------- the card data side of ctx ----------
// ctx for the syntax from the web's Cards (cards.js): set codes and English set names from the pack, card names from the
// oracle columns. (Other-language set names / printed names: add ctx.setNames / opts.altNames from the name files.)
export function ctxFrom(cards, year = new Date().getFullYear()) {
  const pack = cards?.pack;
  if (!pack) return { codes: null, setNames: new Map(), year };
  const codes = new Set(Object.keys(pack.sets || {}).map(c => c.toLowerCase()));
  const setNames = new Map();
  for (const [code, [name]] of Object.entries(pack.sets || {}).sort((a, b) => String(b[1][1] || "").localeCompare(String(a[1][1] || "")))) {
    const n = norm(name);
    if (n && !setNames.has(n)) setNames.set(n, code.toLowerCase());   // newest sets win on equal names
  }
  let lower = null;
  const names = () => lower ||= pack.oracle.name.map(n => asciiLower(String(n || "")));
  return {
    codes, setNames, year,
    nameStarts: text => { const p = asciiLower(text.replace(/[\\%_]/g, "")); return names().some(n => n.startsWith(p)); },
    isCardName: text => { const p = asciiLower(text); return names().some(n => n === p); },
  };
}

// ---------- the owned filter ----------
export const MORE = 5;   // slider step "4+"
export function ownedMatches(count, n, mode) {   // CountSection.matches
  if (n >= MORE) return count > 4;
  if (mode === "exact") return count === n;
  return count >= n;
}

// ---------- carddb._filters as a row test ----------
const NO_SUPERTYPE = "-";
const TOKENS = ["art_series", "token", "double_faced_token", "emblem"];
const str = v => v == null ? "" : String(v);
const colorsOf = r => Array.isArray(r.colors) ? r.colors.join("") : str(r.colors);
const keywordsOf = r => Array.isArray(r.keywords) ? r.keywords.join(", ") : str(r.keywords);
const setOf = r => str(r.set_code ?? r.set).toLowerCase();
const padded = r => r.type_line == null ? null : " " + String(r.type_line).replaceAll("—", " ").replaceAll("//", " ") + " ";
const dash = r => r.type_line == null ? -1 : String(r.type_line).indexOf("—");
const subOf = r => " " + String(r.type_line).slice(dash(r) + 1).replaceAll("//", " ") + " ";
const kwsOf = r => ", " + keywordsOf(r) + ", ";
const anyAll = (preds, mode) => mode === "all" ? r => preds.every(p => p(r)) : r => preds.some(p => p(r));
const legalCache = new Map();
function legalKeys(r) {   // formats a card is legal in (the desktop's JSON keeps only those; the web pack has all with a status)
  const s = r.legalities;
  if (s == null || s === "") return null;
  if (typeof s === "object") return legalKeys({ legalities: JSON.stringify(s) });
  let keys = legalCache.get(s);
  if (!keys) {
    keys = new Set();
    try { for (const [k, v] of Object.entries(JSON.parse(s))) if (v === "legal" || v === 1 || v === true) keys.add(asciiLower(k)); } catch (e) { /* not JSON */ }
    if (legalCache.size > 5000) legalCache.clear();
    legalCache.set(s, keys);
  }
  return keys;
}
const legalIn = (r, fmt) => { const k = legalKeys(r); return !!k && k.has(asciiLower(fmt)); };
const RANGE_VAL = {   // RANGE_COLS: the value the SQL compares (undefined/null = SQL NULL = no match)
  mv: r => r.cmc == null ? null : Number(r.cmc),
  loy: r => globNum(r.loyalty), pow: r => globNum(r.power), tou: r => globNum(r.toughness), move: r => globNum(r.mana_cost),
  year: r => r.released == null ? null : sqlInt(String(r.released).slice(0, 4)),
};
const globNum = v => v != null && /^[0-9]/.test(String(v)) ? sqlReal(v) : null;   // col GLOB '[0-9]*' AND CAST(col AS REAL)
const TEXT_COL = { oracle: r => r.oracle_text, name: r => r.flavor_name != null ? str(r.name) + " " + r.flavor_name : r.name,
  type: r => r.type_line, flavor: r => r.flavor_text, artist: r => r.artist, keyword: r => r.keywords == null ? r.keywords : keywordsOf(r) };

// SQL conditions -> list of tests. f: the filter object (filters()), opts as in the header.
function conditions(f, opts) {
  const g = opts.game || GAMES.mtg, flags = g.flagTerms || {}, where = [];
  const price = opts.price || (() => null);
  const term = t => own(flags, t) ? flags[t] : r => { const p = padded(r); return p !== null && likeIn(p, `% ${t} %`); };
  if (f.set_code) { const c = f.set_code.toLowerCase(); where.push(r => setOf(r) === c); }
  const codes = (f.set_codes || []).map(c => c.toLowerCase());
  if (codes.length) {
    where.push(r => codes.includes(setOf(r)));
    if (f.sets_mode === "and" && codes.length > 1 && opts.setsOf)   // printed in all selected sets
      where.push(r => { const s = new Set([...opts.setsOf(r)].map(x => String(x).toLowerCase())); return [...new Set(codes)].filter(c => s.has(c)).length === codes.length; });
  }
  if (f.rarity) where.push(r => r.rarity === f.rarity);
  if (f.rarities?.length) where.push(r => f.rarities.includes(r.rarity));

  // colors ("C" colorless and "M" multicolor only where the game has those buttons)
  const cols = f.colors || "", mode = f.color_mode || "any", pal = g.palette, spec = g.colorSpecials;
  let wubrg = [...cols].filter(c => pal.includes(c));
  if (cols.includes("C") && spec.includes("C")) {
    if (!wubrg.length || mode === "exact") where.push(r => colorsOf(r) === "");
    else { const ws = wubrg; where.push(r => colorsOf(r) === "" || ws.every(c => colorsOf(r).includes(c))); wubrg = []; }
  }
  if (cols.includes("M") && spec.includes("M")) where.push(r => [...colorsOf(r)].length >= 2);
  if (wubrg.length) {
    const ws = wubrg;
    if (mode === "atmost") { const outside = [...pal].filter(c => !ws.includes(c)); where.push(r => outside.every(c => !colorsOf(r).includes(c))); }
    else {
      where.push(r => ws.every(c => colorsOf(r).includes(c)));
      if (mode === "exact") where.push(r => [...colorsOf(r)].length === ws.length);
    }
  }

  if (f.type) for (const t of f.type.split(/\s+/).filter(Boolean)) where.push(r => r.type_line != null && likeIn(String(r.type_line), `%${t}%`));
  for (const key of ["types", "supertypes"]) {
    if (f[key]?.length) where.push(anyAll(f[key].map(term), f[`${key}_mode`] || (key === "supertypes" ? "all" : "any")));
  }
  if (f.subtypes?.length) {
    const p = anyAll(f.subtypes.map(t => r => likeIn(subOf(r), `% ${t} %`)), f.subtypes_mode);
    where.push(r => dash(r) > 0 && p(r));
  }
  if (f.keywords?.length) where.push(anyAll(f.keywords.map(k => r => likeIn(kwsOf(r), `%, ${k}, %`)), f.keywords_mode));
  for (const fmt of f.formats || []) where.push(r => legalIn(r, fmt));
  if (f.number) {   // collector number, leading zeros ignored; digits only also match a letter prefix ("EN013")
    const n = String(f.number), nz = n.replace(/^0+/, "");
    where.push(r => {
      const num = r.number == null ? null : String(r.number);
      if (num === null) return false;
      if (num.replace(/^0+/, "").toUpperCase() === nz.toUpperCase()) return true;
      return !/[^0-9]/.test(n) && /^[A-Za-z][\s\S]*[0-9]$/.test(num) && num.slice(num.replace(/[0-9]+$/, "").length).replace(/^0+/, "") === nz;
    });
  }
  const onlyIds = opts.onlyIds ?? f.only_ids, exclIds = opts.excludeIds ?? f.exclude_ids;
  const hasOnly = onlyIds != null && (onlyIds.size ?? onlyIds.length) > 0;
  if (g.variantNumbers && !hasOnly && !String(f.number || "").includes("-"))   // once per set number in search lists
    where.push(r => r.number != null && !String(r.number).includes("-"));
  for (const [key, neg] of [["regulation", false], ["not_regulation", true]]) {
    if (f[key]?.length) { const marks = f[key].map(m => m === "-" ? "" : m); where.push(r => marks.includes(str(r.promo_types)) !== neg); }
  }
  if (f.formats_any?.length) where.push(r => f.formats_any.some(fmt => legalIn(r, fmt)));
  // exclude (red cross): none of them may match
  for (const key of ["not_types", "not_supertypes"]) {
    for (const t of f[key] || []) {
      if (t === NO_SUPERTYPE) where.push(r => g.supertypes.some(s => { const p = padded(r); return p !== null && likeIn(p, `% ${s} %`); }));
      else if (own(flags, t)) where.push(r => !flags[t](r));
      else where.push(r => !likeIn(str(padded(r)), `% ${t} %`));
    }
  }
  for (const t of f.not_subtypes || []) where.push(r => dash(r) <= 0 || !likeIn(subOf(r), `% ${t} %`));
  for (const k of f.not_keywords || []) where.push(r => !likeIn(kwsOf(r), `%, ${k}, %`));
  if (f.not_rarities?.length) where.push(r => !f.not_rarities.includes(str(r.rarity)));
  for (const fmt of f.not_formats || []) where.push(r => !legalIn(r, fmt));
  for (const [key, range] of Object.entries(f.ranges || {})) {
    const [lo, hi] = range;
    const val = key === "price" ? r => { const p = price(r); return p == null ? null : p; } : own(RANGE_VAL, key) ? RANGE_VAL[key] : null;
    if (!val) continue;
    where.push(r => { const v = val(r); return v !== null && (lo == null || v >= lo) && (hi == null || v <= hi); });
  }
  for (const [field, text, negate] of f.texts || []) {
    const col = own(TEXT_COL, field) ? TEXT_COL[field] : null;
    if (!col) continue;
    where.push(r => { const v = col(r); return v === undefined || likeIn(str(v), `%${text}%`) !== !!negate; });   // no such field: ignored
  }
  if (onlyIds != null) { const s = new Set(onlyIds); where.push(r => s.has(r.id)); }
  if (exclIds != null) { const s = new Set(exclIds); where.push(r => !s.has(r.id)); }
  if (f.identity != null) {   // color identity within the commander's colors
    const out = [..."WUBRG"].filter(c => !f.identity.includes(c));   // the desktop checks WUBRG for every game
    where.push(r => out.every(c => !str(r.color_identity).includes(c)));
  }
  if (f.no_tokens || opts.noTokens) where.push(r => r.layout != null && !TOKENS.includes(r.layout));
  if (f.owned && opts.count) where.push(r => ownedMatches(opts.count(r) || 0, ...f.owned));
  return where;
}

// FTS5 (unicode61, remove_diacritics 2): words of letters/digits, accents and case off
const fold = s => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const tokens = s => fold(s).match(/[\p{L}\p{N}]+/gu) || [];
// fts_terms: every blank-separated term is a phrase whose last word is a prefix; all terms must hit (any column)
function ftsTerms(text) {
  return text.replace(/"/g, " ").split(/\s+/).filter(Boolean).map(tokens).filter(t => t.length);
}
// The searched words of a row: its columns folded into ONE text, " word word …" per column, the columns apart by a line
// break – a phrase [w1 … wn] (last word a prefix) is in a column exactly when " w1 … wn" is in that text (every word
// starts after a blank, a phrase never runs over a line break). Folded once per card face and kept in the face's slot:
// Cards.get() gives every row of one card face the same slot object under this symbol (a symbol survives {...row} and
// stays out of JSON); a new pack or game = a new Cards = new slots. The texts it was made from are kept with it – a row
// whose texts differ (another face, a field set by the page) makes its own, so the result is always that of the row.
export const TEXT_SLOT = Symbol.for("bentcorner.libquery.text");
const FTS_COLS = r => [r.name, r.type_line, r.oracle_text, keywordsOf(r), r.artist, r.flavor_text, r.flavor_name];
function ftsText(r) {
  const src = FTS_COLS(r), slot = r[TEXT_SLOT];
  if (slot?.src && slot.src.every((v, i) => v === src[i])) return slot.text;
  const text = src.map(c => " " + tokens(c).join(" ")).join("\n");
  if (slot) {
    slot.src = src;
    slot.text = text;
  }
  return text;
}

// Fill the search words ahead (idle time after "All cards" loaded), in bites: rows[from …] until budgetMs are used up.
// -> where to go on next time (rows.length = all done). Only rows with a slot keep anything (Cards.get() rows).
export function warmText(rows, budgetMs = 8, from = 0) {
  const end = performance.now() + budgetMs;
  let i = from;
  while (i < rows.length) {
    ftsText(rows[i++]);
    if ((i & 63) === 0 && performance.now() >= end) break;
  }
  return i;
}

// -> row => bool: the filters f (from filters()) and the free text. Rows: Cards.get() rows.
export function matcher(f, text = "", opts = {}) {
  const where = conditions(f || {}, opts);
  const t = String(text || "").trim();
  const terms = t ? ftsTerms(t) : null;
  const alt = opts.altNames;
  const phrases = terms && terms.map(p => " " + p.join(" "));
  const ftsOk = r => {
    const hay = ftsText(r);
    return phrases.every(p => hay.includes(p));
  };
  return r => {
    if (terms && !(terms.length ? ftsOk(r) : false) && !(alt && alt.has(r.name))) return false;
    return where.every(p => p(r));
  };
}

// ---------- sorting ----------
// natural direction per sorting (▲ ascending / ▼ descending in the selection list)
export const SORT_NATURAL = { relevance: "desc", name: "asc", price: "desc", set: "desc", new: "desc", type: "asc", mv: "asc",
  color: "asc", rarity: "desc", count: "desc", cond: "asc" };
export const SORTS = ["relevance", "count", "name", "price", "set", "new", "type", "mv", "color", "rarity", "cond"];
export const sortReverse = (sort, dir) => dir != null && dir !== (SORT_NATURAL[sort || "relevance"] || "asc");   // sort_reverse()

const cmp = (a, b) => a === b ? 0 : a === null || a === undefined ? (b == null ? 0 : -1) : b === null || b === undefined ? 1 : a < b ? -1 : 1;   // NULL first
const TYPE_RANK = ["Creature", "Planeswalker", "Instant", "Sorcery", "Artifact", "Enchantment", "Battle", "Land"];   // _TYPE_RANK
const TYPE_LOW = TYPE_RANK.map(asciiLower);   // LIKE '%Creature%' = the ASCII-lowered text contains it (no wildcards in these words)
const typeRank = r => { const t = asciiLower(str(r.type_line)); const i = TYPE_LOW.findIndex(k => t.includes(k)); return i < 0 ? 9 : i + 1; };
const colorRank = r => { const c = colorsOf(r); return c === "" ? 7 : [...c].length > 1 ? 6 : "WUBRG".indexOf(c) + 1; };
const RARITY_RANK = { mythic: 0, special: 1, rare: 2, uncommon: 3, common: 4 };
const rarityRank = r => own(RARITY_RANK, r.rarity) ? RARITY_RANK[r.rarity] : 5;
const lowName = r => str(r.name).toLowerCase();

// carddb.name_rank: 0 exactly, 1 starts with it, 2 has all its words, 3 only through other text
export function nameRank(row, text) {
  const t = words(String(text || "").toLowerCase()).join(" ");
  const names = ["name", "flavor_name"].filter(k => row[k]).map(k => String(row[k]).toLowerCase());
  if (!t || !names.length) return 3;
  if (names.includes(t)) return 0;
  if (names.some(n => n.startsWith(t))) return 1;
  const ws = t.split(" ");
  return names.some(n => ws.every(w => n.includes(w))) ? 2 : 3;
}

// Comparators in the order of carddb.SORTS (SQL ORDER BY); the collection's own sorts ("count", "new", "cond") as in
// ui/librarycore.py. opts: text, price, count, added, cond (see header).
// Each sorting as its ORDER BY: [value of a row, descending?] per column, compared with cmp (NULL first).
const ASC = false, DESC = true;
const byNameCol = [r => r.name, ASC];
const releasedDescCol = [r => r.released, DESC];
function columns(sort, opts) {
  const price = r => (opts.price ? opts.price(r) : null) ?? 0;
  const text = String(opts.text || "").trim();
  switch (sort) {
    case "price": return [[price, DESC], byNameCol];
    case "set": return [releasedDescCol, [setOf, ASC], [r => sqlInt(r.number), ASC], [r => r.number, ASC]];
    case "new":
      if (opts.added) return [[r => opts.added(r), DESC], [lowName, ASC], [setOf, ASC]];
      return [releasedDescCol, byNameCol];
    case "type": return [[typeRank, ASC], byNameCol];
    case "mv": return [[r => r.cmc == null ? null : Number(r.cmc), ASC], byNameCol];
    case "color": return [[colorRank, ASC], [colorsOf, ASC], byNameCol];
    case "rarity": return [[rarityRank, ASC], byNameCol];
    case "edhrec": return [[r => r.edhrec_rank ?? 9999999, ASC], byNameCol];
    case "count": {   // most copies first, then A–Z
      const n = r => (opts.count ? opts.count(r) : 0) || 0;
      return [[n, DESC], [lowName, ASC], [setOf, ASC]];
    }
    case "cond": {    // best condition first, then A–Z
      const n = r => opts.cond ? opts.cond(r) : 1;
      return [[n, ASC], [lowName, ASC], [setOf, ASC]];
    }
    case "name": return [byNameCol, releasedDescCol];
    default: {        // relevance
      if (!text) return [byNameCol, releasedDescCol];   // nothing searched: SORTS["name"]
      const lt = asciiLower(text), ws = text.split(/\s+/).filter(Boolean);
      const names = r => [r.name, r.flavor_name].filter(n => n != null).map(String);
      return [[r => names(r).some(n => asciiLower(n) === lt) ? 0 : 1, ASC], [r => names(r).some(n => likeIn(n, text + "%")) ? 0 : 1, ASC],
        [r => ws.every(w => names(r).some(n => likeIn(n, `%${w}%`))) ? 0 : 1, ASC],
        [r => r.layout == null ? -1 : TOKENS.includes(r.layout) ? 1 : 0, ASC],   // NULL sorts first in SQL
        releasedDescCol, byNameCol];
    }
  }
}

// Sorted copy of rows. reverse = the whole order flipped (carddb.flip_order); price(row) -> € | null.
// Every column is worked out ONCE per row (not per comparison, ~17 of them per row for 100 000 rows), then compared
// with cmp – the same values, the same stable sort, the same ties as comparing the rows themselves.
export function sortRows(rows, sort = "relevance", opts = {}) {
  const cols = columns(sort, opts).map(([f, desc]) => [rows.map(f), desc]);
  const c = (i, j) => {
    for (const [v, desc] of cols) {
      const d = desc ? cmp(v[j], v[i]) : cmp(v[i], v[j]);
      if (d) return d;
    }
    return 0;
  };
  const order = rows.map((_, i) => i).sort(opts.reverse ? (i, j) => c(j, i) : c);
  return order.map(i => rows[i]);
}
