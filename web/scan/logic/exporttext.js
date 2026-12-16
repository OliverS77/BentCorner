// „Mit Kartentext“ for our own CSV (Excel format) of the collection and of decks – the twin of the desktop's
// collection/exporttext.py (Oliver 05.11.2026, legal's conditions in Legal\bentcorner\2026-11-05-csv-export-kartentext.md):
//   only the user's own cards (collection, decks); per game the allowed columns; Lorcana only colour
//   and cost (no text, no "Quelle"); the attribution as the LAST column "Quelle" on every row; Yu-Gi-Oh! prints from
//   ygo-locale (YGOJSON) add that licence (the web has none of them today – the flag stays for parity).
// The same bytes as the desktop: test/exporttext.test.js against the fixture of tools/web_tradefile_fixture.py.

// per game: the extra columns [key, header] – null = no card text export at all
export const COLUMNS = {
  mtg: [["type", "Typ"], ["mana", "Manakosten"], ["mv", "Manawert"], ["colors", "Farben"],
        ["pt", "Stärke/Widerstand"], ["loy", "Loyalität"], ["text", "Kartentext"]],
  pokemon: [["type", "Kategorie/Typ"], ["hp", "KP"], ["colors", "Energietyp"], ["text", "Kartentext"]],
  yugioh: [["type", "Typ"], ["colors", "Attribut"], ["mv", "Stufe/Rang/Link"], ["atk", "ATK"], ["def", "DEF"],
           ["loy", "Pendelbereich"], ["text", "Kartentext"]],
  lorcana: [["colors", "Farbe"], ["mv", "Kosten"]],
};
export const SOURCE = {
  mtg: "Daten: Scryfall · Kartentext © Wizards of the Coast",
  pokemon: "Daten: TCGdex (MIT) · Kartentext © Pokémon/Nintendo/Creatures/GAME FREAK",
  yugioh: "Daten: YGOPRODeck · Kartentext © Konami",
};
export const YGOJSON = " · Yugipedia via YGOJSON, CC BY-SA 4.0, creativecommons.org/licenses/by-sa/4.0";
// the games' colour words (games/<game>.py color_names) – Magic keeps its letters (WUBRG)
const COLOR_NAMES = {
  pokemon: { G: "Pflanze", R: "Feuer", W: "Wasser", L: "Elektro", P: "Psycho", F: "Kampf", D: "Finsternis", M: "Metall",
             N: "Drache", Y: "Fee", C: "Farblos" },
  yugioh: { D: "Finsternis", L: "Licht", E: "Erde", W: "Wasser", F: "Feuer", A: "Wind", V: "Göttlich" },
  lorcana: { A: "Amber", M: "Amethyst", E: "Emerald", R: "Ruby", S: "Sapphire", T: "Steel" },
};

export const allowed = game => !!COLUMNS[game];

// the extra headers for this game, "Quelle" last where the game has a source line
export function headers(game) {
  return [...(COLUMNS[game] || []).map(([, h]) => h), ...(SOURCE[game] ? ["Quelle"] : [])];
}

// Python's f"{float(v):g}" for the numbers the tables hold (costs, levels): 1.0 -> "1", 2.5 -> "2.5"
function num(v) {
  if (v == null || v === "") return "";
  const f = Number(v);
  if (!Number.isFinite(f)) return String(v);
  return String(Number(f.toPrecision(6)));
}

function colors(game, letters) {
  const names = COLOR_NAMES[game];
  if (!letters) return "";
  if (!names) return letters;
  return [...letters].map(x => names[x] ?? x).join(", ");
}

const filled = v => v != null && v !== "";

// the extra cells for one card (row = the card as the pages see it, {} if unknown) – same order as headers()
export function values(game, row, locale = false) {
  row = row || {};
  const p = row.power, t = row.toughness;
  // Yu-Gi-Oh! Link monsters: the database has no link rating in cmc (it holds 0) – empty rather than a wrong 0
  const link = game === "yugioh" && (row.type_line || "").split(" — ").includes("Link");
  const v = { type: row.type_line || "", mana: row.mana_cost || "", mv: link ? "" : num(row.cmc), colors: colors(game, row.colors || ""),
              pt: filled(p) && filled(t) ? `${p}/${t}` : "", loy: row.loyalty || "", text: row.oracle_text || "",
              hp: row.power || "", atk: row.power || "", def: row.toughness || "" };
  const out = (COLUMNS[game] || []).map(([k]) => String(v[k]));
  if (SOURCE[game]) out.push(SOURCE[game] + (game === "yugioh" && locale ? YGOJSON : ""));
  return out;
}
