// The card page's "Links" (ui/librarycore.py: Info · Buy & sell · Magic Online) – Magic only, built from the print
// without extra data columns (lead 03.11.): Scryfall from set + number, Gatherer from the name search, EDHREC from the
// name address. A plain link is no data source. Where an address doesn't follow cleanly from the name (double-faced
// "A // B", accents, other signs) that link is left out rather than guessed. "Buy & sell" stays at the prices;
// Cardhoarder (Magic Online) is left out – its search address couldn't be checked (it refuses automatic visits).
// z14 N2 (legal 16.12.2026, Auftrag web-legal-nachzug): a pure link source (we never fetch from it here – games/sources.json
// keys in LINK_SOURCES) that stands in sources_off loses its link too; the help page still says "off for now".
//   cardLinks(card, game, isOff?) -> [[label, url], …]   isOff(sourceKey) -> bool (logic/off.js sourceOff)
//   edhrecSlug(name) -> "urzas-saga" | null
export const LINK_SOURCES = ["spellbook", "edhtop16", "edhrec"];
export function edhrecSlug(name) {
  const n = String(name || "").trim();
  if (!n || n.includes("//") || /[^A-Za-z0-9 ,'-]/.test(n)) return null;
  return n.toLowerCase().replace(/[,']/g, "").replace(/\s+/g, "-");
}

export function cardLinks(card, game, isOff = () => false) {
  if (game !== "mtg" || !card) return [];
  const gone = key => LINK_SOURCES.includes(key) && !!isOff(key);
  const out = [], set = String(card.set || "").toLowerCase(), num = String(card.number || ""), name = String(card.name || "");
  if (/^[a-z0-9]+$/.test(set) && num) out.push(["Scryfall", `https://scryfall.com/card/${set}/${encodeURIComponent(num)}`]);
  if (name && !name.includes("//")) out.push(["Gatherer", `https://gatherer.wizards.com/search?searchTerm=${encodeURIComponent(name)}`]);
  const slug = edhrecSlug(name);
  if (slug && !gone("edhrec")) out.push(["EDHREC", `https://edhrec.com/cards/${slug}`]);
  return out;
}
