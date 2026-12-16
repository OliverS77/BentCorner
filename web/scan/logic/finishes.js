// cards/finishes.py 1:1 + the games' finish_options/editions (games/base.py, pokemon.py, yugioh.py) – finishes (Foil,
// Holo, Reverse Holo, Etched …) and editions (1st Edition), per game. The same keys as the desktop, so a log scanned on
// the phone says "reverse" where the desktop says "reverse" (they travel between both via sync).
//
// Every copy carries "foil" (price switch: eur_foil yes/no), "finish" (the game's key; missing on old entries: derived
// from "foil") and "edition" (e.g. "1st", only where the print has one).
//
// forGame(key, data) -> the object the Session takes as opts.finishes. data: what the desktop reads from its card
// database – variantsOf(sid) -> TCGdex variants of a Pokémon print ([] unknown), patterns {key: name} (Pokémon special
// patterns, cm_fix.json), rarityOf(card) -> a Yu-Gi-Oh! print's rarity when the card row lacks it. Without them the
// rules fall back exactly like the desktop's do on an older database.
import { scryfallId } from "./collection.js";

const BASE = [["nonfoil", "Non-Foil", "N", false], ["foil", "Foil", "F", true], ["etched", "Etched", "E", true]];
const LORCANA = [["nonfoil", "Normal", "N", false], ["foil", "Cold Foil", "F", true]];   // games/lorcana.py FINISHES
const POKE = [["normal", "Normal", "N"], ["holo", "Holo", "H"], ["reverse", "Reverse Holo", "RH"]];
const PATTERN_SHORT = { "pat:pokeball": "PB", "pat:masterball": "MB", "pat:energysymbol": "ES", "pat:cosmos": "CO",
                        "pat:crackedice": "CI" };
const YGO_RARITIES = new Map([["common", "Common"], ["short print", "Short Print"], ["rare", "Rare"],
  ["super rare", "Super Rare"], ["ultra rare", "Ultra Rare"], ["ultimate rare", "Ultimate Rare"],
  ["secret rare", "Secret Rare"], ["ghost rare", "Ghost Rare"], ["gold rare", "Gold Rare"],
  ["premium gold rare", "Premium Gold Rare"], ["starlight rare", "Starlight Rare"],
  ["quarter century secret rare", "Quarter Century Secret Rare"], ["platinum secret rare", "Platinum Secret Rare"],
  ["prismatic secret rare", "Prismatic Secret Rare"], ["collector's rare", "Collector's Rare"]]);
const YGO_SHORT = { "Secret Rare": "ScR", "Ultimate Rare": "UtR", "Collector's Rare": "CR", "Short Print": "SP",
                    "Quarter Century Secret Rare": "QCSR", "Platinum Secret Rare": "PlScR",
                    "Prismatic Secret Rare": "PScR", "Premium Gold Rare": "PGR", "Starlight Rare": "StR" };
const FIRST = [{ key: "1st", label: "1st Edition", short: "1st" }];

// str.title() as in Python: a letter after a non-letter goes up, the others down ("collector's" -> "Collector'S")
export const pyTitle = s => s.replace(/\p{L}+/gu, w => w[0].toUpperCase() + w.slice(1).toLowerCase());

export const yugiohShort = name => YGO_SHORT[name]
  || name.replace(/'/g, "").split(/\s+/).filter(Boolean).map(w => w[0]).join("").toUpperCase() || "N";

// games/base.py finish_options: as in the card data, from the game's FINISHES
const fromData = list => ({
  options(card) {
    const fin = card.finishes || [];
    let keys = list.map(f => f[0]).filter(k => fin.includes(k));
    if (!keys.length) keys = ["nonfoil", "foil"];
    return list.filter(f => keys.includes(f[0])).map(([key, label, short, foil]) => ({ key, label, short, foil }));
  },
  editions: () => [],
});

const RULES = {
  base: fromData(BASE),         // Magic and the default
  lorcana: fromData(LORCANA),
  // games/pokemon.py – Normal / Holo / Reverse Holo after the print's TCGdex variants, plus special patterns
  pokemon: {
    options(card, data) {
      const all = data.variantsOf ? data.variantsOf(scryfallId(card.id || "")) || [] : [];
      const types = new Set(all);
      if (!["normal", "holo", "reverse"].some(t => types.has(t))) {   // no variants: from the finishes in the card data
        const fin = card.finishes || [];
        types.clear();
        if (fin.includes("nonfoil")) types.add("normal");
        if (fin.includes("foil")) types.add(fin.includes("nonfoil") ? "reverse" : "holo");
      }
      if ([...types].every(t => t === "normal") && (card.eur_foil != null || card.usd_foil != null))
        types.add((card.rarity || "").toLowerCase().includes("holo") ? "holo" : "reverse");
      let keys = POKE.map(p => p[0]).filter(k => types.has(k));
      if (!keys.length) keys = ["normal"];
      const out = POKE.filter(p => keys.includes(p[0])).map(([key, label, short]) => ({ key, label, short, foil: key !== keys[0] }));
      const names = data.patterns || {};
      for (const k of new Set(all.filter(t => t.startsWith("pat:"))))
        out.push({ key: k, label: names[k] || pyTitle(k.slice(4)), short: PATTERN_SHORT[k] || "SP", foil: true });
      return out;
    },
    editions(card, data) {
      const v = data.variantsOf ? data.variantsOf(scryfallId(card.id || "")) || [] : [];
      return v.includes("firstEdition") || (card.finishes || []).includes("firstedition") ? FIRST : [];
    },
  },
  // games/yugioh.py – one finish: the print's rarity; 1st Edition for almost every booster set
  yugioh: {
    options(card, data) {
      let rar = (card.rarity || "").toLowerCase();
      if (!rar && data.rarityOf) rar = (data.rarityOf(card) || "").toLowerCase();
      const name = YGO_RARITIES.get(rar) || pyTitle(rar) || "Normal";
      return [{ key: "nonfoil", label: name, short: yugiohShort(name), foil: false }];
    },
    editions: () => FIRST,
  },
};

const PLAIN = [{ key: "nonfoil", label: "Non-Foil", short: "N", foil: false },
               { key: "foil", label: "Foil", short: "F", foil: true }];

export function forGame(game = "mtg", data = {}) {
  const rules = RULES[game] || RULES.base;
  const cache = new Map();
  const ck = card => scryfallId(card.id || "") + "\u0000" + (card.finishes || []).join(",");
  const api = {
    game,
    // finishes of this print (cached – needed while painting)
    options(card) {
      const k = ck(card);
      let hit = cache.get(k);
      if (!hit) {
        try { hit = rules.options(card, data) || []; } catch { hit = []; }
        if (!hit.length) hit = PLAIN;
        cache.set(k, hit);
      }
      return hit;
    },
    editions(card) {
      const k = "ed\u0000" + ck(card);
      let hit = cache.get(k);
      if (!hit) {
        try { hit = rules.editions(card, data) || []; } catch { hit = []; }
        cache.set(k, hit);
      }
      return hit;
    },
    // finish key of this copy – stored or derived from "foil"
    current(e) {
      const opts = api.options(e), keys = opts.map(o => o.key);
      if (keys.includes(e.finish)) return e.finish;
      if (e.foil) {
        const foils = opts.filter(o => o.foil).map(o => o.key);
        for (const pref of ["reverse", "foil"]) if (foils.includes(pref)) return pref;   // old "Foil": Pokémon = Reverse
        return foils[0] || keys[0];
      }
      return opts.filter(o => !o.foil).map(o => o.key)[0] || keys[0];
    },
    option(e) { const key = api.current(e); return api.options(e).find(o => o.key === key); },
    // the finish as a word – "" for the plain one (Non-Foil, Normal). Yu-Gi-Oh!: the rarity.
    label(e) { const o = api.option(e); return o.label === "Non-Foil" || o.label === "Normal" ? "" : o.label; },
    short(e) { return api.option(e).short; },
    // set the finish (+ matching price switch); the print doesn't have it: nothing. -> changed?
    apply(e, key) {
      const o = api.options(e).find(x => x.key === key);
      if (!o) return false;
      e.finish = key; e.foil = !!o.foil;
      return true;
    },
    // next finish when cycling (F, the button in the list): Normal → Holo → Reverse Holo → Normal
    nextKey(e) { const keys = api.options(e).map(o => o.key); return keys[(keys.indexOf(api.current(e)) + 1) % keys.length]; },
    // finish of a newly counted card: foil null -> the base finish, else the first matching one
    defaultFor(card, foil = null) {
      return foil == null ? api.options(card)[0].key : api.current({ ...card, foil: !!foil, finish: null });
    },
    editionLabel(e) {
      if (!e.edition) return "";
      return (api.editions(e).find(x => x.key === e.edition) || {}).label || e.edition;
    },
    // "Reverse Holo · 1st Edition" – everything special about this copy ("" if nothing)
    fullLabel(e) { return [api.label(e), api.editionLabel(e)].filter(Boolean).join(" · "); },
    clearCache() { cache.clear(); },
  };
  return api;
}
