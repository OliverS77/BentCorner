// The deck parts of the game descriptions – 1:1 from the desktop's games/base.py, mtg.py, pokemon.py, yugioh.py,
// lorcana.py (formats, card types, deck sizes, deck_rules, curve, roles, key figures, zones, limits).
// Texts stay as on the desktop (partly German, partly English – the desktop shows them through tr()); the page
// translates. deckGame(key) -> the description; db (optional) answers what the desktop asks its card database:
//   db.legalNames(names, fmt) -> Set of names with any printing legal in fmt (Pokémon, Lorcana: reprints)
//   db.copyLimit(name) -> maxCopiesInDeck (Lorcana; undefined = the usual 4, null = any number)

const typeByPrefix = order => row => {
  const front = row.type_line || "";
  for (const [key] of order) if (front.startsWith(key)) return key;
  return "Other";
};

const BASE = {
  formats: [],
  defaultFormat: "",
  openFormats: ["", "casual"],
  typeOrder: [],
  deckSize: {},
  palette: "WUBRG",
  deckRules: null,
  deckExtras: [],
  deckCostColumn: true,
  deckTagline: "Build Commander or other formats – with curve, bracket, tokens and ownership",
  deckSources: ["Moxfield", "Archidekt"],
  playtest: { hand: 7, mulligan: null },
  cardType() { return "Other"; },
  formatName(key) { const f = this.formats.find(([k]) => k === key); return f ? f[1] : (key || ""); },
  deckCurve() { return { title: "Kurve", sub: "", labels: [], inner: "", bin: () => [null, false] }; },
  deckRoles() { return {}; },
  deckKpis(a) { return [["Karten", a.count, ""]]; },
  deckUnlimited() { return false; },
  deckNameKey(row) { return row.name || ""; },
  deckZone() { return "main"; },
  deckCopyLimit() { return null; },
  deckBanLimit() { return null; },
  deckLegalNames() { return null; },
};

// without card data (no db – web app before the data pack): undefined = no legality check at all
const legalByName = (names, fmt, db) => {
  if (!db || !db.legalNames) return undefined;
  const want = [...new Set([...names].filter(Boolean))].sort();
  if (!want.length) return new Set();
  return new Set(db.legalNames(want, fmt));
};

const MTG_TYPES = [["Creature", "Kreaturen"], ["Planeswalker", "Planeswalker"], ["Battle", "Schlachten"],
                   ["Instant", "Spontanzauber"], ["Sorcery", "Hexereien"], ["Artifact", "Artefakte"],
                   ["Enchantment", "Verzauberungen"], ["Land", "Länder"]];
const mtg = {
  ...BASE,
  key: "mtg",
  formats: [["commander", "Commander"], ["standard", "Standard"], ["pioneer", "Pioneer"], ["modern", "Modern"],
            ["legacy", "Legacy"], ["vintage", "Vintage"], ["pauper", "Pauper"],
            ["constructed", "Constructed (60)"], ["limited", "Limited (40)"], ["casual", "Casual / free"]],
  defaultFormat: "commander",
  // simple formats without a legality list: Constructed (≥ 60) and Limited (≥ 40), each at most 4 per card
  openFormats: ["", "casual", "constructed", "limited"],
  playtest: { hand: 7, mulligan: "london" },
  deckSize: { commander: 100 },
  typeOrder: MTG_TYPES,
  deckExtras: ["commander", "brew", "tokens", "combos"],
  colorHex: { W: "#f4ecc8", U: "#4a90d9", B: "#8c7f86", R: "#e0553d", G: "#3f9b5a", C: "#b6b6b6", M: "#d7b46a" },
  cardType(row) {
    const front = (row.type_line || "").split("//")[0];
    for (const [key] of MTG_TYPES) if (front.includes(key)) return key;
    return "Other";
  },
};

const POKE_TYPES = [["Pokémon", "Pokémon"], ["Trainer", "Trainer"], ["Energy", "Energie"]];
const POKE_STAGES = ["Basic", "Stage1", "Stage2"];
const isBasicPokemon = r => (r.type_line || "").startsWith("Pokémon — Basic");
const POKE_RULES = fmt => ({ size: 60, exact: true, copies: 4, legal: fmt,
                             limits: [["ACE SPEC", 1, "ACE SPEC"], ["Radiant", 1, "Radiant"]],
                             require: [[isBasicPokemon, "Kein Basis-Pokémon im Deck"]] });
const BASIC_ENERGY = /^(?:Basic )?(?:Grass|Fire|Water|Lightning|Psychic|Fighting|Darkness|Metal|Fairy) Energy$/;
const pokemon = {
  ...BASE,
  key: "pokemon",
  formats: [["standard", "Standard"], ["expanded", "Expanded"], ["casual", "Casual / free"]],
  defaultFormat: "standard",
  deckSize: { standard: 60, expanded: 60 },
  typeOrder: POKE_TYPES,
  palette: "GRWLPFDMNYC",
  deckTagline: "Build Standard or Expanded decks – with evolution lines, rules check and ownership",
  deckSources: ["Pokémon TCG Live", "Limitless"],
  // official rules: 60 cards, at most 4 per name (except basic Energy), at most 1 ACE SPEC and 1 Radiant Pokémon,
  // at least one Basic Pokémon
  deckRules: { standard: POKE_RULES("standard"), expanded: POKE_RULES("expanded"),
               casual: { size: 60, exact: false, copies: 4 } },
  deckCostColumn: false,
  playtest: { hand: 7, mulligan: "basic", prizes: 6, draw_first: true, bench: 5 },
  cardType: typeByPrefix(POKE_TYPES),
  // Evolution lines instead of a mana curve – highlighted: Pokémon with a rule box (ex, V, GX …)
  deckCurve() {
    const bin = r => {
      const tl = r.type_line || "";
      if (!tl.startsWith("Pokémon")) return [null, false];
      const stage = tl.includes(" — ") ? tl.split(" — ")[1] : "";
      const i = POKE_STAGES.includes(stage) ? POKE_STAGES.indexOf(stage) : 3;
      const kw = (r.keywords || "").split(",").map(x => x.trim());
      return [i, ["ex", "EX", "V", "GX", "TAG TEAM-GX", "VMAX", "VSTAR", "MEGA"].some(k => kw.includes(k))];
    };
    return { title: "Entwicklungen", sub: "nur Pokémon", labels: ["Basis", "Ph. 1", "Ph. 2", "Mega+"],
             inner: "mit Regelbox", bin };
  },
  deckRoles() {
    return {
      "Karten ziehen": [/\bdraws? (?:\d+|a|an|that many|cards?)|draw cards until/i,
                        "zieht Karten nach (z. B. Professors Forschung, Iono)"],
      "Suche": [/search your deck for/i, "holt bestimmte Karten aus dem Deck (Pokémon, Energie, Trainer)"],
      "Energie anlegen": [/attach (?:up to )?(?:a|an|\d+|that|any number of)[^.]*energy/i,
                          "legt zusätzlich Energie an (Energiebeschleunigung)"],
      "Wechseln": [/switch (?:your|this|1 of your|in 1 of)|switch it with/i, "tauscht das Aktive Pokémon aus"],
      "Heilung": [/\bheal\b/i, "entfernt Schadensmarken"],
      "Stören": [/your opponent (?:shuffles|discards|reveals) (?:their|his or her) hand|opponent's (?:hand|deck)/i,
                 "greift Hand oder Deck des Gegners an"],
    };
  },
  deckKpis(a) {
    const t = a.types;
    return [["Karten", a.count, a.size ? `von ${a.size}` : ""], ["Pokémon", t["Pokémon"] || 0, ""],
            ["Trainer", t.Trainer || 0, ""], ["Energie", t.Energy || 0, ""]];
  },
  // Basic Energy: type line "Energy — Normal" – older prints only have "Energy" (then by the name)
  deckUnlimited(row) {
    const tl = row.type_line || "";
    if (tl.startsWith("Energy — Normal")) return true;
    if (tl.trim() === "Energy") return BASIC_ENERGY.test(row.name || "");
    return false;
  },
  playtestBasic: isBasicPokemon,
  deckLegalNames: legalByName,
};

const YGO_TYPES = [["Monster", "Monster"], ["Spell", "Zauber"], ["Trap", "Fallen"]];
const YGO_EXTRA = ["Fusion", "Synchro", "XYZ", "Link"];
const yugioh = {
  ...BASE,
  key: "yugioh",
  formats: [["advanced", "Advanced"], ["casual", "Casual / free"]],
  defaultFormat: "advanced",
  typeOrder: YGO_TYPES,
  palette: "DLEWFAV",
  deckTagline: "Build Advanced decks – Main, Extra and Side Deck with banlist and ownership",
  deckSources: ["YGOPRODeck", "Master Duel"],
  // Main Deck 40–60, Extra and Side Deck at most 15, at most 3 copies across all of them, TCG banlist. The Extra Deck
  // isn't a board of its own: Fusion/Synchro/Xyz/Link monsters on the main board count as Extra Deck (deckZone)
  deckRules: {
    advanced: { size_main: [40, 60], max_extra: 15, max_side: 15, copies: 3, copies_all: true, banlist: true },
    casual: { size_main: [40, 60], max_extra: 15, max_side: 15, copies: 3, copies_all: true },
  },
  deckCostColumn: false,
  playtest: { hand: 5, mulligan: null },
  cardType: typeByPrefix(YGO_TYPES),
  deckZone(row) {
    const parts = (row.type_line || "").split("—").map(p => p.trim());
    return parts.length > 1 && parts[0] === "Monster" && YGO_EXTRA.includes(parts[1]) ? "extra" : "main";
  },
  deckBanLimit(row) {
    const leg = row.legalities || "";
    if (leg.includes('"tcg_banned"')) return 0;
    if (leg.includes('"tcg_limited"')) return 1;
    if (leg.includes('"tcg_semi"')) return 2;
    return null;
  },
  // Levels of the Main Deck monsters: 1–4 (no tribute), 5–6 (one), 7+ (two) – highlighted: Tuners
  deckCurve() {
    const bin = r => {
      const tl = r.type_line || "";
      if (!tl.startsWith("Monster") || this.deckZone(r) === "extra" || r.cmc == null) return [null, false];
      const lv = r.cmc || 0;
      return [lv <= 4 ? 0 : lv <= 6 ? 1 : 2, tl.includes("Tuner")];
    };
    return { title: "Levels", sub: "Main Deck monsters", labels: ["1–4", "5–6", "7+"], inner: "Tuner", bin };
  },
  deckRoles() {
    return {
      Draw: [/\bdraw (?:\d+|a|an|one|two|three) cards?|\bdraw cards?/i, "draws extra cards"],
      Search: [/add (?:1|one|up to \d+|2|two)\b[^.]*?from your (?:Deck|GY)[^.]*?to your hand/i,
               "adds cards from the Deck or GY to the hand"],
      "Special Summon": [/special summon/i, "Special Summons monsters"],
      Negation: [/\bnegate/i, "negates effects, Summons or activations"],
      Removal: [/\b(?:destroy|banish)\b[^.]*?(?:card|monster)/i, "destroys or banishes cards"],
    };
  },
  deckKpis(a) {
    const z = a.zones || {}, t = a.types;
    return [["Main Deck", z.main || 0, "40–60"], ["Extra Deck", z.extra || 0, "at most 15"],
            ["Side Deck", z.side || 0, "at most 15"], ["Monsters", t.Monster || 0, ""]];
  },
};

const LOR_TYPES = [["Character", "Characters"], ["Action", "Actions"], ["Item", "Items"], ["Location", "Locations"]];
const INKS = [["Amber", "A"], ["Amethyst", "M"], ["Emerald", "E"], ["Ruby", "R"], ["Sapphire", "S"], ["Steel", "T"]];
const LOR_RULES = legal => ({ size: 60, exact: false, copies: 4, ...(legal ? { legal } : {}), max_colors: 2,
                              colors_word: "inks" });
const lorLimit = (row, db) => {   // maxCopiesInDeck: missing = the usual 4, null = any number
  const k = db && db.copyLimit ? db.copyLimit(row.name) : undefined;
  return k === undefined ? 4 : k;
};
const lorcana = {
  ...BASE,
  key: "lorcana",
  formats: [["core", "Core"], ["infinity", "Infinity"], ["casual", "Casual / free"]],
  defaultFormat: "core",
  typeOrder: LOR_TYPES,
  palette: INKS.map(([, k]) => k).join(""),
  deckTagline: "Build Core or Infinity decks – with ink curve, rules check and ownership",
  deckSources: ["Dreamborn", "Inkdecks"],
  // official rules: at least 60 cards, at most 4 per full name (exceptions: maxCopiesInDeck), at most 2 inks
  deckRules: { core: LOR_RULES("core"), infinity: LOR_RULES("infinity"), casual: LOR_RULES(null) },
  deckCostColumn: false,
  playtest: { hand: 7, mulligan: "bottom_any", inkwell: true },
  cardType: typeByPrefix(LOR_TYPES),
  // Ink cost 1 … 7+ – highlighted: the inkable cards
  deckCurve() {
    const bin = r => r.cmc == null ? [null, false]
      : [Math.max(0, Math.min(6, Math.trunc(r.cmc) - 1)), (r.frame_effects || "").includes("inkable")];
    return { title: "Ink cost", sub: "", labels: ["1", "2", "3", "4", "5", "6", "7+"], inner: "Inkable", bin };
  },
  deckRoles() {
    return {
      Draw: [/\bdraws? (?:a|an|\d+|that many|cards?)/i, "draws extra cards"],
      Removal: [/\b(?:banish|return (?:chosen|an?|that|all) [^.]*?(?:character|item|location)s? to (?:their|its) (?:player's|owner's) hand)/i,
                "banishes cards or returns them to the hand"],
      Ramp: [/into (?:your|their) inkwell|additional (?:ink|card into your inkwell)/i, "puts extra cards into the inkwell"],
      Lore: [/gains? \d+ lore|\+\d+ \{L\}/i, "gains lore or gives more lore"],
    };
  },
  deckKpis(a) {
    const t = a.types;
    return [["Cards", a.count, "at least 60"], ["Characters", t.Character || 0, ""], ["Actions", t.Action || 0, ""],
            ["Items", t.Item || 0, ""], ["Locations", t.Location || 0, ""]];
  },
  deckUnlimited(row, db) { return lorLimit(row, db) === null; },   // e.g. Microbots
  deckCopyLimit(row, db) { const k = lorLimit(row, db); return k === null || k === 4 ? null : k; },   // Puppy 99
  deckLegalNames: legalByName,
};


export const DECK_GAMES = { mtg, pokemon, yugioh, lorcana };

export function deckGame(key) {
  return DECK_GAMES[key] || mtg;
}
