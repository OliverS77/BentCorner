// The Library's advanced search as plain state, without a window – 1:1 from the desktop: ui/searchbox.py (the sections
// Section/TypeSection/FormatSection/ListSection/RangeSection/CountSection/SetSection/ColorSection/TextSection/OptionSection,
// SearchBox.__init__ + _game_sections [which sections, which order, per game], SearchBox.filters(live=False),
// commit_syntax, refresh_chips, set_groups, remove_sets, clear_all, update_adv_btn, rebuild_for_game, _sec_get/_sec_set).
// Immutable, JSON-able state; every change returns a NEW state (the old one stays = "Undo" is just keeping it).
//
//   empty(game, kind = "library") -> state           game = key ("mtg") or a libquery GAMES entry; kind "library" | "deck"
//   sections(game, {kind, order, vocab}) -> [{key, title, kind, hidden, items|modes|labels|columns|defaultOff|placeholder}]
//   set(state, key, change) -> state                 change = {op, …}; apply(state, {sec: key, op, …}) is the same
//   apply(state, op) -> state                        the one interpreter (also for chip ops); {sec:"search"} ops are the page's
//   toAdv(state, game) -> adv                        for libquery.filters(text, adv, game, ctx) = SearchBox.filters without syntax
//   display(state) -> {langs, langMode, foil, ownLang, missing, markOwned, altOnly} | {ident}   the Display / Deck options
//   chips(state, game, searchText, vocab) -> [{kind: "group"|"clear", title, values: [{text, op}], off: op|null}]
//   clearAll(state) -> state                         "Clear all filters"      switchGame(state, game) -> state (rebuild_for_game)
//   commit(state, text, game, ctx) -> {state, text}  Enter in the search field: syntax -> chips, the rest stays
//   isActive(state, game), activeCount(state, game)  the number in "Advanced search (n)"
//   save(state) -> obj, load(obj, game, kind) -> state   _sec_get/_sec_set (sanitized: unknown values dropped, missing ones default)
//
// Ops (JSON; sec = section key sets colors opts range count text types super sub kw rarity format reg):
//   any section   {op:"on", on}  {op:"reset"}                     (reset keeps "on", like Section.reset)
//   types/super/rarity/format/reg   {op:"value", value, state: 0|1|2}  {op:"toggle", value}  {op:"solo", value, cycle, prev}  {op:"drop", value}
//   sub/kw        {op:"value", value: name, state: 0|1|2}  {op:"mode", mode: "any"|"all"}
//   sets          {op:"add", codes}  {op:"set", code, on}  {op:"remove", codes}  {op:"mode", mode: "or"|"and"}
//   colors        {op:"color", code, on}  {op:"colors", colors, mode}  {op:"mode", mode: "any"|"exact"|"atmost"}
//   range         {op:"range", key, lo, hi} (null = open)         count  {op:"count", n}  {op:"mode", mode: "min"|"exact"}
//   text          {op:"add"|"remove", field, text, neg}
//   opts          {op:"lang", code, on}  {op:"langMode", mode}  {op:"langsReset"}  {op:"foil", mode: "any"|"only"|"none"}
//                 {op:"ownLang"|"missing"|"markOwned"|"altOnly"|"ident", on}
//   whole box     {op:"clearAll"}                                 the search field   {sec:"search", op:"clear"} (state unchanged)
// Texts are the desktop's English ones (tr() input); the page translates them.
//
// Not ported: Qt (signals, timers, the 250 ms batching), the undo hold / grey chips / fading (page: keep the old state; the
// ops are reversible by construction), drag order of the sections (sections() takes `order`), the double click memory
// (Tri.prev: the page passes `prev` to solo), the suggestions while typing in the list sections (qadvsearch.listSuggest; the
// page filters vocab.sub / vocab.kw), "present" languages (counts) of LangChips, extra_chips (deck builder: alternatives /
// upgrades), regulation marks from the card database (the game's list is used), the column STRETCH widths. Not carried over:
// the desktop's crashes (set_range with a value the game has no field for, a text chip of a field the game does not list).

import { GAMES, parseQuery, applyCriterion, splitYear, splitPrintQuery, colorLetters } from "./libquery.js";
import { eur as euro } from "./deckshare.js";

// ---------- the games (read from the real sections by tools/web_advsearch_fixture.py: titles, labels, items) ----------
// (regenerate: node scripts reading the fixture's "desc"; the test checks this table against the desktop)
export const GAME_DESC = {
  lorcana: {
    titles: {"colors":"Ink","format":"Format","kw":"Keywords","range":"Values","rarity":"Rarity","reg":"Reg. mark","sub":"Classifications","super":"Traits","types":"Card type"},
    chipKw: "Keywords",
    colors: [["A","Amber",true],["M","Amethyst",true],["E","Emerald",true],["R","Ruby",true],["S","Sapphire",true],["T","Steel",true]],
    types: [["Character","Character"],["Action","Action"],["Item","Item"],["Location","Location"]],
    typesOff: [],
    super: [["Storyborn","Storyborn"],["Dreamborn","Dreamborn"],["Floodborn","Floodborn"],["Song","Song"],["Inkable","Inkable"]],
    superColumns: 1,
    rarity: [["common","Common"],["uncommon","Uncommon"],["rare","Rare"],["super rare","Super Rare"],["legendary","Legendary"],["epic","Epic"],["enchanted","Enchanted"],["iconic","Iconic"],["special","Special / Promo"]],
    format: [["core","Core"],["infinity","Infinity"]],
    reg: [["-","none"]],
    ranges: [["mv","Cost",0],["pow","Strength",0],["tou","Willpower",0],["loy","Lore",0],["move","Movement",0],["price","Price (€)",2]],
    fields: [["oracle","Card text"],["name","Name"],["type","Type line"],["keyword","Keywords"],["flavor","Flavor text"],["artist","Artist"]],
    hints: {"kw":"e.g. Evasive, Shift, Ward","sub":"e.g. Hero, Princess, Pirate"},
    hidden: ["reg"],
    langs: ["en","de","fr","it","ja"],
  },
  mtg: {
    titles: {"colors":"Colors","format":"Legal in","kw":"Keywords","range":"Values","rarity":"Rarity","reg":"Reg. mark","sub":"Subtype","super":"Supertype","types":"Card type"},
    chipKw: "Keyword",
    colors: [["W","Color W",true],["U","Color U",true],["B","Color B",true],["R","Color R",true],["G","Color G",true],["C","colorless",false],["M","multicolored",false]],
    types: [["Creature","Creature"],["Land","Land"],["Artifact","Artifact"],["Enchantment","Enchantment"],["Planeswalker","Planeswalker"],["Instant","Instant"],["Sorcery","Sorcery"],["Battle","Battle"],["Kindred","Kindred"]],
    typesOff: ["Land"],
    super: [["Legendary","Legendary"],["Basic","Basic"],["Snow","Snow"],["World","World"],["-","no supertype"]],
    superColumns: 1,
    rarity: [["common","Common"],["uncommon","Uncommon"],["rare","Rare"],["mythic","Mythic"],["special","Special"]],
    format: [["standard","Standard"],["pioneer","Pioneer"],["modern","Modern"],["legacy","Legacy"],["vintage","Vintage"],["commander","Commander"],["pauper","Pauper"]],
    reg: [["-","none"]],
    ranges: [["mv","Mana value",0],["pow","Power",0],["tou","Toughness",0],["price","Price (€)",2]],
    fields: [["oracle","Rules text"],["name","Name"],["type","Type line"],["keyword","Keyword text"],["flavor","Flavor text"],["artist","Artist"]],
    hints: {"kw":"e.g. Flying, Trample","sub":"e.g. Elf, Human, Dragon"},
    hidden: ["reg"],
    langs: ["en","de","fr","it","es","pt","ja","ko","ru","zhs","zht"],
  },
  pokemon: {
    titles: {"colors":"Energy type","format":"Legal in","kw":"Traits","range":"Values","rarity":"Rarity","reg":"Reg. mark","sub":"Subtype","super":"Stage / kind","types":"Card type"},
    chipKw: "Traits",
    colors: [["G","Grass",true],["R","Fire",true],["W","Water",true],["L","Lightning",true],["P","Psychic",true],["F","Fighting",true],["D","Dark",true],["M","Metal",true],["N","Dragon",true],["Y","Fairy",true],["C","Colorless",true]],
    types: [["Pokémon","Pokémon"],["Trainer","Trainer"],["Energy","Energy"]],
    typesOff: [],
    super: [["Basic","Basic"],["Stage1","Stage 1"],["Stage2","Stage 2"],["VMAX","VMAX"],["VSTAR","VSTAR"],["MEGA","Mega"],["BREAK","BREAK"],["Item","Item"],["Supporter","Supporter"],["Stadium","Stadium"],["Tool","Tool"],["Normal","Basic Energy"],["Special","Special Energy"]],
    superColumns: 2,
    rarity: [["common","Common"],["uncommon","Uncommon"],["rare","Rare"],["rare holo","Rare Holo"],["holo rare","Holo Rare"],["double rare","Double Rare"],["ultra rare","Ultra Rare"],["illustration rare","Illustration Rare"],["special illustration rare","Special Illustration Rare"],["hyper rare","Hyper Rare"],["mega hyper rare","Mega Hyper Rare"],["secret rare","Secret Rare"],["ace spec rare","ACE SPEC Rare"],["shiny rare","Shiny Rare"],["shiny ultra rare","Shiny Ultra Rare"],["radiant rare","Radiant Rare"],["amazing rare","Amazing Rare"],["holo rare v","Holo Rare V"],["holo rare vmax","Holo Rare VMAX"],["holo rare vstar","Holo Rare VSTAR"],["character rare","Character Rare"],["character super rare","Character Super Rare"],["promo","Promo"],["none","–"]],
    format: [["standard","Standard"],["expanded","Expanded"]],
    reg: [["A","A"],["B","B"],["C","C"],["D","D"],["E","E"],["F","F"],["G","G"],["H","H"],["I","I"],["J","J"],["-","none"]],
    ranges: [["pow","HP",0],["mv","Retreat",0],["price","Price (€)",2]],
    fields: [["oracle","Attacks & abilities"],["name","Name"],["type","Type line"],["keyword","Traits"],["flavor","Pokédex text"],["artist","Illustrator"]],
    hints: {"kw":"e.g. ex, ACE SPEC, Ability","sub":"e.g. Elf, Human, Dragon"},
    hidden: ["sub"],
    langs: ["en","de","fr","it","es","pt","ja","ko","zhs","zht","th","id"],
  },
  yugioh: {
    titles: {"colors":"Attribute","format":"Banlist","kw":"Archetype","range":"Values","rarity":"Rarity","reg":"Reg. mark","sub":"Type","super":"Monster kind","types":"Card type"},
    chipKw: "Archetype",
    colors: [["D","Dark",true],["L","Light",true],["E","Earth",true],["W","Water",true],["F","Fire",true],["A","Wind",true],["V","Divine",true]],
    types: [["Monster","Monster"],["Spell","Spell"],["Trap","Trap"]],
    typesOff: [],
    super: [["Normal","Normal"],["Effect","Effect"],["Fusion","Fusion"],["Ritual","Ritual"],["Synchro","Synchro"],["XYZ","Xyz"],["Link","Link"],["Pendulum","Pendulum"],["Tuner","Tuner"]],
    superColumns: 2,
    rarity: [["common","Common"],["short print","Short Print"],["rare","Rare"],["super rare","Super Rare"],["ultra rare","Ultra Rare"],["ultimate rare","Ultimate Rare"],["secret rare","Secret Rare"],["ghost rare","Ghost Rare"],["gold rare","Gold Rare"],["premium gold rare","Premium Gold Rare"],["starlight rare","Starlight Rare"],["quarter century secret rare","Quarter Century Secret Rare"],["platinum secret rare","Platinum Secret Rare"],["prismatic secret rare","Prismatic Secret Rare"],["collector's rare","Collector's Rare"]],
    format: [["tcg_ok","Erlaubt (3)"],["tcg_semi","Semi-Limitiert (2)"],["tcg_limited","Limitiert (1)"],["tcg_banned","Verboten"]],
    reg: [["-","none"]],
    ranges: [["pow","ATK",0],["tou","DEF",0],["mv","Level / Rank / Link",0],["loy","Pendulum scale",0],["price","Price (€)",2]],
    fields: [["oracle","Card text"],["name","Name"],["type","Type line"],["keyword","Archetype"]],
    hints: {"kw":"e.g. Blue-Eyes, Sky Striker","sub":"e.g. Dragon, Spellcaster, Quick-Play"},
    hidden: ["reg"],
    langs: ["en","de","fr","it","es","pt","ja","ko","zhs"],
  },
};

const ALL_LANGS = [["en", "EN", "English"], ["de", "DE", "Deutsch"], ["fr", "FR", "Français"], ["it", "IT", "Italiano"],
  ["es", "ES", "Español"], ["pt", "PT", "Português"], ["ja", "JP", "日本語"], ["ko", "KR", "한국어"], ["ru", "RU", "Русский"],
  ["zhs", "CS", "简体中文"], ["zht", "CT", "繁體中文"], ["th", "TH", "ไทย"], ["id", "ID", "Bahasa Indonesia"]];
const LANG_SHORT = Object.fromEntries(ALL_LANGS.map(([c, s]) => [c, s]));
const SET_MODES = [{ value: "or", label: "Sets: OR (in one of them)" }, { value: "and", label: "Sets: AND (in all)" }];
const COLOR_MODES = [{ value: "any", label: "includes" }, { value: "exact", label: "exactly" }, { value: "atmost", label: "at most" }];
const LIST_MODES = [{ value: "any", label: "at least one of them" }, { value: "all", label: "all at once" }];
const COUNT_MODES = [{ value: "min", label: "at least" }, { value: "exact", label: "exactly" }];
const COUNT_LABELS = ["1", "2", "3", "4", "4+"];
const COUNT_MORE = 5;
const OPT_TOGGLES = {   // the toggles of the Display section (library) – label, tooltip
  ownLang: ["images in own language", "Default: all cards in English. Checked: owned copies in their language (images are loaded when needed)."],
  missing: ["missing only", "Only cards that are not in the collection yet (e.g. with a set filter)"],
  markOwned: ["dim missing", ""],
  altOnly: ["alt-arts only", "Only alternative artworks by artists – they come via the Scan Studio (with the artists' permission)"],
};
const IDENT = ["matching color identity", "Only cards matching the commander's color identity"];
const NO_SUPERTYPE = "-";

export const KEYS = ["sets", "colors", "opts", "range", "count", "text", "types", "super", "sub", "kw", "rarity", "format", "reg"];
const KIND = { sets: "sets", colors: "colors", opts: "options", range: "range", count: "count", text: "text", types: "type",
  super: "type", sub: "list", kw: "list", rarity: "type", format: "format", reg: "type" };
const BOXES = ["types", "super", "rarity", "format", "reg"];   // TypeSection / FormatSection: every value on (1) or off (2)
const LISTS = ["sub", "kw"];
const KEEP_ACTIVE = new Set(BOXES);   // CheckSection.keep_active: active from the start and after "Clear all filters"

const gameKey = g => (typeof g === "string" ? g : g?.key);
const desc = g => {
  const d = GAME_DESC[gameKey(g)];
  if (!d) throw new Error(`advsearch: unknown game ${gameKey(g)}`);
  return d;
};
const clone = x => JSON.parse(JSON.stringify(x));
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const cap = s => s.slice(0, 1).toUpperCase() + s.slice(1).toLowerCase();

// the values of a box section, in the desktop's order
function boxItems(key, g) {
  const d = desc(g);
  if (key === "types") return d.types;
  if (key === "super") return d.super;
  if (key === "rarity") return d.rarity;
  if (key === "format") return d.format;
  return d.reg;
}
const boxValues = (key, g) => boxItems(key, g).map(x => x[0]);
const defaultOff = (kind, g) => {   // library: lib_types_off, only those that are card types; everything else: nothing
  const d = desc(g);
  return kind === "library" ? d.typesOff.filter(t => d.types.some(x => x[0] === t)) : [];
};
function defaultBoxes(key, kind, g) {
  const off = key === "types" ? defaultOff(kind, g) : [];
  return Object.fromEntries(boxValues(key, g).map(v => [v, off.includes(v) ? 2 : 1]));
}
const optsEmpty = kind => (kind === "library"
  ? { langs: [], langMode: "or", foil: "any", ownLang: false, missing: false, markOwned: false, altOnly: false }
  : { ident: true });

function freshSection(key, kind, g) {
  switch (key) {
    case "sets": return { on: false, codes: [], mode: "or" };
    case "colors": return { on: false, colors: "", mode: "any" };
    case "opts": return optsEmpty(kind);
    case "range": return { on: false, ranges: {} };
    case "count": return { on: false, n: 1, mode: "min" };
    case "text": return { on: false, texts: [] };
    case "sub": case "kw": return { on: false, mode: "any", states: [] };
    default: return { on: true, boxes: defaultBoxes(key, kind, g) };
  }
}

// -> state. The game is stored in it, so the other functions work without the `game` argument too.
export function empty(game, kind = "library") {
  const g = gameKey(game);
  desc(g);
  return { v: 1, game: g, kind, sections: Object.fromEntries(KEYS.map(k => [k, freshSection(k, kind, g)])) };
}

// Game switched (rebuild_for_game): colors, types, supertypes, keywords, rarities, values, formats, reg. marks start over;
// sets, subtypes, owned, text and the display options stay.
export function switchGame(state, game) {
  const g = gameKey(game), s = clone(state);
  const fresh = empty(g, state.kind);
  for (const k of ["colors", "types", "super", "kw", "rarity", "range", "format", "reg"]) s.sections[k] = fresh.sections[k];
  s.game = g;
  if (s.kind === "library") s.sections.opts.langs = [];
  return s;
}

// ---------- the sections, for drawing ----------
const hiddenOf = g => new Set(desc(g).hidden);

export function sections(game, { kind = "library", order = null, vocab = null } = {}) {
  const g = gameKey(game), d = desc(g), hidden = hiddenOf(g);
  const keys = [...(order || []).filter(k => KEYS.includes(k)), ...KEYS.filter(k => !(order || []).includes(k))];
  return keys.map(key => {
    const o = { key, kind: KIND[key], title: sectionTitle(key, kind, g), hidden: hidden.has(key) };
    if (key === "sets") { o.modes = SET_MODES; if (vocab?.sets) o.sets = vocab.sets; }
    else if (key === "colors") {
      o.modes = COLOR_MODES;
      o.items = d.colors.map(([value, name, dbl]) => ({ value, name, dbl }));
    } else if (key === "opts") {
      o.items = kind === "library"
        ? [{ key: "langs", kind: "langs", items: ALL_LANGS.filter(([c]) => d.langs.includes(c)).map(([value, label, name]) => ({ value, label, name })) },
          { key: "foil", kind: "foil", modes: ["any", "only", "none"] },
          ...Object.entries(OPT_TOGGLES).map(([k, [label, tip]]) => ({ key: k, kind: "toggle", label, tip, default: false }))]
        : [{ key: "ident", kind: "toggle", label: IDENT[0], tip: IDENT[1], default: true }];
    } else if (key === "range") o.items = d.ranges.map(([value, label, decimals]) => ({ value, label, decimals }));
    else if (key === "count") { o.labels = COUNT_LABELS; o.modes = COUNT_MODES; }
    else if (key === "text") o.items = d.fields.map(([value, label]) => ({ value, label }));
    else if (LISTS.includes(key)) {
      o.modes = LIST_MODES;
      o.placeholder = d.hints[key];
      if (vocab?.[key]) o.vocab = vocab[key];
    } else {
      o.items = boxItems(key, g).map(([value, label]) => ({ value, label }));
      o.columns = key === "types" ? 2 : key === "super" ? d.superColumns : key === "reg" ? 3 : 1;
      o.defaultOff = key === "types" ? defaultOff(kind, g) : [];
    }
    return o;
  });
}

function sectionTitle(key, kind, g) {
  const d = desc(g);
  if (key === "sets") return "Sets";
  if (key === "opts") return kind === "library" ? "Display" : "Deck";
  if (key === "count") return "Owned";
  if (key === "text") return "Text contains";
  return d.titles[key];
}

// ---------- reading a state ----------
const boxState = (sec, v) => sec.boxes[v] ?? 1;
const excluded = (state, key) => boxValues(key, state.game).filter(v => boxState(state.sections[key], v) === 2);
const rangeOf = (sec, g) => {   // RangeSection.ranges(): {key: [lo, hi]} for the keys with a bound, in the game's order
  const out = {};
  for (const [k] of desc(g).ranges) {
    const [lo, hi] = sec.ranges[k] || [null, null];
    const a = lo != null && lo >= 0 ? lo : null, b = hi != null && hi >= 0 ? hi : null;
    if (a !== null || b !== null) out[k] = [a, b];
  }
  return out;
};
const colorCodes = g => desc(g).colors.map(c => c[0]);
const selectedLangs = (state, g) => desc(g).langs.filter(c => state.sections.opts.langs.includes(c));
const anyOf = state => {   // FormatSection.any_of()
  const vals = boxValues("format", state.game), on = vals.filter(v => boxState(state.sections.format, v) !== 2);
  return on.length === vals.length ? null : (on.length ? on : ["-"]);
};

function hasSelection(state, key) {
  const sec = state.sections[key];
  switch (key) {
    case "sets": return sec.codes.length > 0;
    case "colors": return sec.colors !== "";
    case "range": return Object.keys(rangeOf(sec, state.game)).length > 0;
    case "count": return true;
    case "text": return sec.texts.length > 0;
    case "sub": case "kw": return sec.states.length > 0;
    case "opts": return false;
    default: return excluded(state, key).length > 0;
  }
}
const active = (state, key) => key === "opts" || state.sections[key].on;

// How many sections filter right now: the number in "Advanced search (n)" (hidden sections count too, as on the desktop)
export function activeCount(state, game = state.game) {
  const s = withGame(state, game);
  return KEYS.filter(k => k !== "opts" && active(s, k) && hasSelection(s, k)).length;
}
export const isActive = (state, game = state.game) => activeCount(state, game) > 0;
const withGame = (state, game) => (gameKey(game) === state.game ? state : { ...state, game: gameKey(game) });

// SearchBox.filters(live=False) as the `adv` object of libquery.filters()
export function toAdv(state, game = state.game) {
  const s = withGame(state, game), g = s.game, S = s.sections, adv = {};
  const lists = {}, nots = {};
  if (S.sets.on && S.sets.codes.length) { adv.set_codes = [...S.sets.codes]; adv.sets_mode = S.sets.mode; }
  if (S.colors.on && S.colors.colors) { adv.colors = S.colors.colors; adv.color_mode = S.colors.mode; }
  for (const k of LISTS) {
    const names = S[k].states.filter(([, st]) => st === 1).map(([n]) => n);
    lists[k] = names;
    nots[k] = S[k].states.filter(([, st]) => st === 2).map(([n]) => n);
    if (S[k].on && names.length) { adv[k === "sub" ? "subtypes" : "keywords"] = names; adv[`${k === "sub" ? "subtypes" : "keywords"}_mode`] = S[k].mode; }
  }
  if (S.format.on && anyOf(s) !== null) adv.formats_any = anyOf(s);
  if (S.reg.on && !hiddenOf(g).has("reg") && excluded(s, "reg").length) adv.not_regulation = excluded(s, "reg");
  const not = (key, list) => { if (list.length) adv[`not_${key}`] = list; };
  if (S.types.on) not("types", excluded(s, "types"));
  if (S.super.on) not("supertypes", excluded(s, "super"));
  if (S.sub.on) not("subtypes", nots.sub);
  if (S.kw.on) not("keywords", nots.kw);
  if (S.rarity.on) not("rarities", excluded(s, "rarity"));
  // (FormatSection.excluded() is always empty)
  if (S.range.on) { const r = rangeOf(S.range, g); if (Object.keys(r).length) adv.ranges = r; }
  if (S.text.on && S.text.texts.length) adv.texts = S.text.texts.map(t => [...t]);
  if (S.count.on) adv.owned = [S.count.n, S.count.mode];
  return adv;
}

// The Display (library) / Deck options
export function display(state) {
  const o = state.sections.opts;
  if (state.kind !== "library") return { ident: o.ident };
  return { langs: selectedLangs(state, state.game), langMode: o.langMode, foil: o.foil, ownLang: o.ownLang, missing: o.missing,
    markOwned: o.markOwned, altOnly: o.altOnly };
}

// ---------- changing a state ----------
const touch = (s, key) => { if (hasSelection(s, key) && !s.sections[key].on) s.sections[key].on = true; };
const modeOf = (modes, v) => (modes.some(m => m.value === v) ? v : modes[0].value);

function resetBoxes(s, key) { s.sections[key].boxes = defaultBoxes(key, s.kind, s.game); }
function setBox(s, key, value, st) {   // TypeSection.set_value: 1 = on, 2 = off, 0 = on again
  const sec = s.sections[key];
  if (!boxValues(key, s.game).includes(value)) return;
  const n = Number(st) === 2 ? 2 : 1;
  if (boxState(sec, value) !== n) { sec.boxes[value] = n; touch(s, key); }
}
function setList(s, key, name, st) {   // ListSection.set_value
  const sec = s.sections[key], i = sec.states.findIndex(([n]) => n === name);
  st = Math.trunc(Number(st)) || 0;
  if (st) { if (i >= 0) sec.states[i][1] = st; else sec.states.push([name, st]); }
  else if (i >= 0) sec.states.splice(i, 1);
  touch(s, key);
}
function setRange(s, key, lo, hi) {   // RangeSection.set_range: a negative number is "not set"
  const g = s.game;
  if (!desc(g).ranges.some(r => r[0] === key)) return;
  const fix = v => (v == null || v < 0 ? null : Number(v));
  const a = fix(lo), b = fix(hi);
  if (a === null && b === null) delete s.sections.range.ranges[key];
  else s.sections.range.ranges[key] = [a, b];
  const cur = s.sections.range.ranges;   // keep the game's order of the fields
  s.sections.range.ranges = Object.fromEntries(desc(g).ranges.filter(([k]) => k in cur).map(([k]) => [k, cur[k]]));
  touch(s, "range");
}
const colorString = (g, letters) => colorCodes(g).filter(c => letters.includes(c)).join("");

export function apply(state, op) {
  const s = clone(state), key = op.sec, o = op.op, g = s.game;
  if (o === "clearAll") return clearAll(state);
  if (key === "search" || !key) return s;
  const sec = s.sections[key];
  if (!sec) return s;
  if (key === "opts") {
    const t = sec;
    if (o === "lang") {
      if (desc(g).langs.includes(op.code)) {   // kept in the game's language order
        const on = new Set(t.langs); if (op.on) on.add(op.code); else on.delete(op.code);
        t.langs = desc(g).langs.filter(c => on.has(c));
      }
    } else if (o === "langMode") t.langMode = op.mode === "and" ? "and" : "or";
    else if (o === "langsReset") t.langs = [];
    else if (o === "foil") t.foil = ["any", "only", "none"].includes(op.mode) ? op.mode : "any";
    else if (o in OPT_TOGGLES || o === "ident") { if (o in t) t[o] = !!op.on; }
    else if (o === "reset") {   // OptionSection.reset: every toggle off (even the deck's color identity), languages and foil cleared
      if (s.kind === "library") Object.assign(t, { langs: [], foil: "any", ownLang: false, missing: false, markOwned: false, altOnly: false });
      else t.ident = false;
    }
    return s;
  }
  if (o === "on") { sec.on = !!op.on; return s; }
  if (o === "reset") { resetSection(s, key); return s; }
  if (BOXES.includes(key)) {
    if (o === "value") setBox(s, key, op.value, op.state);
    else if (o === "toggle") { if (boxValues(key, g).includes(op.value)) setBox(s, key, op.value, boxState(sec, op.value) === 1 ? 2 : 1); }
    else if (o === "solo") {
      if (!boxValues(key, g).includes(op.value)) return s;
      const others = boxValues(key, g).filter(v => v !== op.value);
      const only = !!op.cycle && op.prev === 1 && others.every(v => boxState(sec, v) === 2);   // again: all except this one
      sec.boxes[op.value] = only ? 2 : 1;
      for (const v of others) sec.boxes[v] = only ? 1 : 2;
      touch(s, key);
    } else if (o === "drop") {   // chip of a mostly-off list: take this value out; the last one -> everything again
      if (boxValues(key, g).filter(v => boxState(sec, v) !== 2).length <= 1) resetBoxes(s, key);
      else setBox(s, key, op.value, 2);
    }
  } else if (LISTS.includes(key)) {
    if (o === "value") setList(s, key, op.value, op.state);
    else if (o === "mode") sec.mode = modeOf(LIST_MODES, op.mode);
  } else if (key === "sets") {
    if (o === "add") { for (const c of op.codes) if (!sec.codes.includes(c)) sec.codes.push(c); touch(s, key); }
    else if (o === "set") {
      const c = String(op.code).toLowerCase();
      if (op.on && !sec.codes.includes(c)) sec.codes.push(c);
      else if (!op.on && sec.codes.includes(c)) sec.codes.splice(sec.codes.indexOf(c), 1);
      touch(s, key);
    } else if (o === "remove") { sec.codes = sec.codes.filter(c => !op.codes.includes(c)); touch(s, key); }
    else if (o === "mode") sec.mode = modeOf(SET_MODES, op.mode);
  } else if (key === "colors") {
    if (o === "color") {
      if (colorCodes(g).includes(op.code)) {
        const on = new Set(sec.colors); if (op.on) on.add(op.code); else on.delete(op.code);
        const c = colorString(g, [...on].join(""));
        if (c !== sec.colors) { sec.colors = c; touch(s, key); }
      }
    } else if (o === "colors") { sec.colors = colorString(g, op.colors || ""); sec.mode = modeOf(COLOR_MODES, op.mode ?? "any"); touch(s, key); }
    else if (o === "mode") sec.mode = modeOf(COLOR_MODES, op.mode);
  } else if (key === "range") { if (o === "range") setRange(s, op.key, op.lo, op.hi); }
  else if (key === "count") {
    const before = JSON.stringify([sec.n, sec.mode]);
    if (o === "count") sec.n = Math.max(1, Math.min(COUNT_MORE, Math.trunc(Number(op.n)) || 0));
    else if (o === "mode") sec.mode = modeOf(COUNT_MODES, op.mode);
    if (JSON.stringify([sec.n, sec.mode]) !== before) sec.on = true;   // CountSection._touch
  } else if (key === "text") {
    const e = [op.field, op.text, !!op.neg], same = t => t[0] === e[0] && t[1] === e[1] && !!t[2] === e[2];
    if (o === "add") { if (!sec.texts.some(same)) sec.texts.push(e); touch(s, key); }
    else if (o === "remove") { const i = sec.texts.findIndex(same); if (i >= 0) sec.texts.splice(i, 1); touch(s, key); }
  }
  return s;
}

function resetSection(s, key) {
  const sec = s.sections[key];
  if (BOXES.includes(key)) resetBoxes(s, key);
  else if (LISTS.includes(key)) sec.states = [];
  else if (key === "sets") sec.codes = [];
  else if (key === "colors") sec.colors = "";
  else if (key === "range") sec.ranges = {};
  else if (key === "count") { sec.n = 1; sec.mode = "min"; }
  else if (key === "text") sec.texts = [];
}

export const set = (state, key, change) => apply(state, { ...change, sec: key });

// "Clear all filters": every section is reset and switched off (the box sections stay on); the languages are cleared;
// foil, own language, missing, dim and alt-arts (display options) stay.
export function clearAll(state) {
  const s = clone(state);
  for (const k of KEYS) {
    if (k === "opts") continue;
    resetSection(s, k);
    s.sections[k].on = KEEP_ACTIVE.has(k);
  }
  if (s.kind === "library") s.sections.opts.langs = [];
  return s;
}

// ---------- save / load (_sec_get / _sec_set) ----------
export const save = state => clone(state);

export function load(obj, game, kind) {
  const g = gameKey(game ?? obj?.game), k = kind ?? obj?.kind ?? "library", s = empty(g, k), src = obj?.sections || {};
  for (const key of KEYS) {
    const o = src[key], t = s.sections[key];
    if (!o || typeof o !== "object") continue;
    if (key === "opts") {
      if (k === "library") {
        t.langs = desc(g).langs.filter(c => Array.isArray(o.langs) && o.langs.includes(c));
        if (o.langMode === "and") t.langMode = "and";
        if (["any", "only", "none"].includes(o.foil)) t.foil = o.foil;
        for (const f of Object.keys(OPT_TOGGLES)) if (typeof o[f] === "boolean") t[f] = o[f];
      } else if (typeof o.ident === "boolean") t.ident = o.ident;
      continue;
    }
    if (typeof o.on === "boolean") t.on = o.on;
    if (BOXES.includes(key)) {
      for (const v of boxValues(key, g)) if (o.boxes && (o.boxes[v] === 1 || o.boxes[v] === 2)) t.boxes[v] = o.boxes[v];
    } else if (LISTS.includes(key)) {
      t.mode = modeOf(LIST_MODES, o.mode);
      t.states = (Array.isArray(o.states) ? o.states : []).filter(p => Array.isArray(p) && typeof p[0] === "string" && (p[1] === 1 || p[1] === 2)).map(p => [p[0], p[1]]);
    } else if (key === "sets") {
      t.mode = modeOf(SET_MODES, o.mode);
      t.codes = (Array.isArray(o.codes) ? o.codes : []).filter(c => typeof c === "string");
    } else if (key === "colors") {
      t.mode = modeOf(COLOR_MODES, o.mode);
      t.colors = colorString(g, typeof o.colors === "string" ? o.colors : "");
    } else if (key === "range") {
      for (const [rk] of desc(g).ranges) {
        const p = o.ranges?.[rk];
        if (Array.isArray(p)) { const [a, b] = p.map(v => (typeof v === "number" && v >= 0 ? v : null)); if (a !== null || b !== null) t.ranges[rk] = [a, b]; }
      }
    } else if (key === "count") {
      t.n = Math.max(1, Math.min(COUNT_MORE, Math.trunc(Number(o.n)) || 1));
      t.mode = modeOf(COUNT_MODES, o.mode);
    } else if (key === "text") {
      t.texts = (Array.isArray(o.texts) ? o.texts : []).filter(p => Array.isArray(p) && typeof p[0] === "string" && typeof p[1] === "string").map(p => [p[0], p[1], !!p[2]]);
    }
  }
  return s;
}

// ---------- Enter in the search field (commit_syntax) ----------
const RAR = { c: "common", u: "uncommon", r: "rare", m: "mythic", s: "special" };
const COLOR_OPS = { "=": "exact", "<=": "atmost", "<": "atmost" };

export function commit(state, text, game = state.game, ctx = {}) {
  const gk = gameKey(game), G = GAMES[gk];
  if (!G) throw new Error(`advsearch: unknown game ${gk}`);
  let s = state.game === gk ? state : { ...state, game: gk };
  const [crit, found] = parseQuery(text);
  let rest = found;
  const [code, num] = splitPrintQuery(splitYear(rest, ctx)[1], ctx);
  if (code) {   // "sos" / "sos 123": the set goes into the advanced search, the number stays in the field
    s = apply(s, { sec: "sets", op: "set", code, on: true });
    rest = num || "";
  }
  const keep = crit.filter(c => c[0] === "year").map(([, value, neg, op]) => `${neg ? "-" : ""}year${op}${value}`);
  if (keep.length) rest = [rest, ...keep].join(" ").trim();   // the year has no chip: it stays in the field
  const solo = (sec, v) => apply(s, { sec, op: "solo", value: v, cycle: false, prev: 0 });
  for (const [key, value, neg, op] of crit) {
    if (key === "oracle" || key === "name" || key === "artist" || key === "flavor") s = apply(s, { sec: "text", op: "add", field: key, text: value, neg });
    else if (key === "type") {   // -t:land = red cross; t:creature = creatures only
      const v = cap(value), sec = G.cardTypes.includes(v) ? "types" : G.supertypes.includes(v) ? "super" : null;
      s = sec ? (neg ? apply(s, { sec, op: "value", value: v, state: 2 }) : solo(sec, v)) : apply(s, { sec: "sub", op: "value", value: v, state: neg ? 2 : 1 });
    } else if (key === "kw") s = apply(s, { sec: "kw", op: "value", value: cap(value), state: neg ? 2 : 1 });
    else if (key === "rarity") {
      const rar = value.length === 1 ? (own(RAR, value.toLowerCase().slice(0, 1)) ? RAR[value.toLowerCase().slice(0, 1)] : undefined) : value.toLowerCase();
      if (rar !== undefined) s = neg ? apply(s, { sec: "rarity", op: "value", value: rar, state: 2 }) : solo("rarity", rar);
    } else if (key === "format") s = neg ? apply(s, { sec: "format", op: "value", value: value.toLowerCase(), state: 2 }) : solo("format", value.toLowerCase());
    else if (key === "set") s = apply(s, { sec: "sets", op: "set", code: value.toLowerCase(), on: true });
    else if (key === "color") s = apply(s, { sec: "colors", op: "colors", colors: colorLetters(value, G), mode: COLOR_OPS[op] || "any" });
    else if (key === "mv" || key === "pow" || key === "tou" || key === "price") {
      const tmp = {};
      applyCriterion(tmp, key, value, neg, op, G);
      if (tmp.ranges) s = apply(s, { sec: "range", op: "range", key, lo: tmp.ranges[key][0], hi: tmp.ranges[key][1] });
    }
  }
  return { state: s, text: crit.length || code ? rest : text };
}

// ---------- the chips of the active filters (refresh_chips) ----------
const eur = v => (v == null ? "–" : euro(v));
function pyG(v) {   // Python's f"{v:g}"
  if (v === 0) return "0";
  const [m, e] = v.toExponential(5).split("e"), x = parseInt(e, 10);
  if (x < -4 || x >= 6) return `${m.replace(/\.?0+$/, "")}e${x < 0 ? "-" : "+"}${String(Math.abs(x)).padStart(2, "0")}`;
  const f = v.toFixed(5 - x);
  return f.includes(".") ? f.replace(/\.?0+$/, "") : f;
}
const partition = (t, sep) => { const i = t.indexOf(sep); return i < 0 ? [t, "", ""] : [t.slice(0, i), sep, t.slice(i + sep.length)]; };

// selected sets by family: [[main set, [selected codes], size of the family]]
function setGroups(codes, sets) {
  const byCode = new Map((sets || []).map(x => [x.code, x]));
  const root = code => {
    const seen = new Set();
    for (;;) {
      const parent = byCode.get(code)?.parent;
      if (parent == null || !byCode.has(parent) || seen.has(code)) return code;
      seen.add(code);
      code = parent;
    }
  };
  const out = new Map(), size = new Map();
  for (const c of codes) { const r = root(c); if (!out.has(r)) out.set(r, []); out.get(r).push(c); }
  for (const c of byCode.keys()) { const r = root(c); if (out.has(r)) size.set(r, (size.get(r) || 0) + 1); }
  return [...out].map(([r, members]) => [r, members, size.get(r) ?? members.length]);
}

// TypeSection.chips / FormatSection.chips: [{text, op}]
function boxChips(s, key) {
  const vals = boxItems(key, s.game), sec = s.sections[key];
  const off = vals.filter(([v]) => boxState(sec, v) === 2), on = vals.filter(([v]) => boxState(sec, v) !== 2);
  if (key === "format") {
    const any = anyOf(s);
    if (any === null) return [];
    const labels = Object.fromEntries(vals);
    const out = any.filter(v => own(labels, v)).map(v => ({ text: labels[v], op: { sec: key, op: "drop", value: v } }));
    return out.length ? out : [{ text: "none", op: { sec: key, op: "reset" } }];
  }
  if (off.length && off.length > vals.length / 2 && on.length) return on.map(([v, label]) => ({ text: label, op: { sec: key, op: "drop", value: v } }));
  return off.map(([v, label]) => ({ text: `≠ ${label}`, op: { sec: key, op: "value", value: v, state: 1 } }));
}

export function chips(state, game = state.game, searchText = "", vocab = {}) {
  const s = withGame(state, game), g = s.game, d = desc(g), S = s.sections, G = GAMES[g], hidden = hiddenOf(g);
  const groups = [], add = (title, items, off) => { if (items.length) groups.push({ title, items, off }); };
  const text = String(searchText || "").trim();
  if (text) add("Search", [{ text, op: { sec: "search", op: "clear" } }], { sec: "search", op: "clear" });
  const offOf = sec => ({ sec, op: "on", on: false });
  if (S.sets.on) {
    const items = [], names = Object.fromEntries((vocab.sets || []).map(x => [x.code, x.name || ""]));
    for (const [root, members, size] of setGroups(S.sets.codes, vocab.sets)) {
      if (members.length > 1 && members.length === size) items.push({ text: `${names[root] || root.toUpperCase()} – Complete bundle (${size})`, op: { sec: "sets", op: "remove", codes: members } });
      else for (const c of members) items.push({ text: c.toUpperCase(), op: { sec: "sets", op: "set", code: c, on: false } });
    }
    add(`Sets${items.length > 1 ? ` (${S.sets.mode === "and" ? "AND" : "OR"})` : ""}`, items, offOf("sets"));
  }
  if (S.colors.on && S.colors.colors) {
    const cols = S.colors.colors, pal = G.palette, wubrg = [...cols].filter(c => pal.includes(c)).join("");
    const reset = { sec: "colors", op: "reset" };
    if (S.colors.mode === "atmost" && wubrg.length === pal.length - 1 && !cols.includes("M"))
      add(d.titles.colors, [{ text: `without ${[...pal].find(c => !wubrg.includes(c))}`, op: reset }], offOf("colors"));
    else add(`${d.titles.colors} ${COLOR_MODES.find(m => m.value === S.colors.mode).label}`, [{ text: cols, op: reset }], offOf("colors"));
  }
  if (s.kind === "library") {
    const sel = selectedLangs(s, g), o = S.opts;
    if (sel.length) add(`Language${sel.length > 1 ? ` (${o.langMode === "and" ? "AND" : "OR"})` : ""}`,
      sel.map(c => ({ text: LANG_SHORT[c] || c.toUpperCase(), op: { sec: "opts", op: "lang", code: c, on: false } })), { sec: "opts", op: "langsReset" });
    if (o.altOnly) add("Alt-arts", [{ text: "only", op: { sec: "opts", op: "altOnly", on: false } }], { sec: "opts", op: "altOnly", on: false });
    if (o.foil !== "any") add("Foil", [{ text: o.foil === "only" ? "only" : "none", op: { sec: "opts", op: "foil", mode: "any" } }], { sec: "opts", op: "foil", mode: "any" });
  }
  for (const [key, prefix] of [["types", "Type"], ["super", d.titles.super], ["sub", "Subtype"], ["kw", d.chipKw], ["rarity", "Rarity"], ["format", "Legal"], ["reg", d.titles.reg]]) {
    if (!S[key].on || (key === "sub" && hidden.has("sub")) || (key === "reg" && hidden.has("reg"))) continue;
    let its, title = prefix;
    if (LISTS.includes(key)) {
      its = S[key].states.map(([n, st]) => ({ text: st === 2 ? `≠ ${n}` : n, op: { sec: key, op: "value", value: n, state: 0 } }));
      if (its.filter(i => !i.text.startsWith("≠")).length > 1) title += ` (${S[key].mode === "all" ? "AND" : "OR"})`;
    } else its = boxChips(s, key);
    add(title, its, offOf(key));
  }
  if (S.range.on) {
    for (const [k, r] of Object.entries(rangeOf(S.range, g))) {
      const label = d.ranges.find(x => x[0] === k)[1].replace(" (€)", ""), fmt = k === "price" ? eur : pyG, [lo, hi] = r;
      const t = lo !== null && hi !== null ? (lo === hi ? `${label} ${fmt(lo)}` : `${label} ${fmt(lo)}–${fmt(hi)}`)
        : lo !== null ? `${label} ≥ ${fmt(lo)}` : `${label} ≤ ${fmt(hi)}`;
      add(null, [{ text: t, op: { sec: "range", op: "range", key: k, lo: null, hi: null } }], offOf("range"));
    }
  }
  if (S.count.on) {
    const { n, mode } = S.count, t = n >= COUNT_MORE ? "Owned > 4×" : `Owned ${mode === "exact" ? "=" : "≥"} ${n}×`;
    add(null, [{ text: t, op: offOf("count") }], offOf("count"));
  }
  if (S.text.on) {
    const labels = Object.fromEntries(d.fields);
    for (const [field, t, neg] of S.text.texts) {
      const full = `${neg ? "without " : ""}${labels[field] ?? field}: „${t}“`, [title, sep, val] = partition(full, ": ");
      add(sep ? title : null, [{ text: sep ? val : full, op: { sec: "text", op: "remove", field, text: t, neg: !!neg } }], offOf("text"));
    }
  }
  // neighbours with the same title become one box
  const merged = [];
  for (const gp of groups) {
    if (gp.title !== null && merged.length && merged[merged.length - 1].title === gp.title) merged[merged.length - 1].items.push(...gp.items);
    else merged.push({ title: gp.title, items: [...gp.items], off: gp.off });
  }
  const plan = merged.map(gp => ({ kind: "group", title: gp.title, values: gp.items, off: gp.off }));
  const n = merged.reduce((a, gp) => a + gp.items.length, 0);
  if (n > 1) plan.push({ kind: "clear", title: null, values: [{ text: "Clear all filters", op: { op: "clearAll" } }], off: null });
  return plan;
}
