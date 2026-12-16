// Pack types (Play Booster, Collector Booster, Commander deck, promo …) – 1:1 from the desktop's cards/packtypes.py.
// Every pack in a log has a type. Per type you can set whether it "counts as a pack" in the statistics (Ø value per
// pack, pack values, number of packs) – the card value always counts toward the total. Custom types can be created
// (settings "pack_types", the same list as the desktop's settings["pack_types"]). Names are the desktop's keys: the
// built-in ones are translated (trw), custom ones stay as typed.
import BUILTIN, { DEFAULT_TYPES, NAMES, SINGLES as SINGLE_KEYS } from "./packtypes-data.js";

export const DEFAULT = "booster";
export const SINGLES = SINGLE_KEYS;   // trade, purchase – single-card logs

// all types: the game's built-in ones (with any changed settings) + custom ones, in a fixed order.
// saved: settings "pack_types" ([{key, name, counts}] or null)
export function types(saved, game = "mtg") {
  const left = new Map((saved || []).map(t => [t.key, t]));
  const out = [];
  for (const t of BUILTIN[game] || DEFAULT_TYPES) {
    const s = left.get(t.key) || {};
    left.delete(t.key);
    out.push({ key: t.key, name: s.name || t.name, counts: "counts" in s ? s.counts : t.counts, builtin: true });
  }
  // don't show other games' built-in types as "custom"
  const elsewhere = new Set(Object.values(BUILTIN).flatMap(list => list.map(t => t.key)).concat(DEFAULT_TYPES.map(t => t.key)));
  for (const t of left.values()) {
    if (t.name && !elsewhere.has(t.key)) out.push({ key: t.key, name: t.name, counts: "counts" in t ? !!t.counts : true, builtin: false });
  }
  return out;
}

// what goes into the settings (save_types)
export const toSaved = items => items.map(t => ({ key: t.key, name: t.name, counts: !!t.counts }));

export const byKey = (saved, game) => new Map(types(saved, game).map(t => [t.key, t]));

// the name of a type (key "import": the word "Import" – the page trs it)
export function name(saved, key, game) {
  if (key === "import") return "Import";
  const t = byKey(saved, game).get(key || DEFAULT);
  return t ? t.name : (key || DEFAULT);
}

export function counts(saved, key, game) {
  const t = byKey(saved, game).get(key || DEFAULT);
  return t === undefined ? true : t.counts;
}

// key for a custom type, built from its name (Python's re.sub(r"[^a-z0-9]+", "_", label.lower()).strip("_"))
export function newKey(saved, label, game) {
  const slug = String(label).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  const base = "u_" + (slug || "typ");
  const keys = new Set(types(saved, game).map(t => t.key));
  let key = base, n = 2;
  while (keys.has(key)) { key = `${base}_${n}`; n += 1; }
  return key;
}

// a type's name in the language as the desktop shows it (tr(name)): built-in names word for word, custom ones as typed
export const label = (n, lang = "en") => NAMES[n]?.[lang === "de" ? 1 : 0] ?? n;
