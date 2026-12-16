// The web app's settings (Gordon, lead 03.11.) – one record per key in store.global "settings" ({id: key, v}), the
// defaults as app.py DEFAULTS. Pure functions, no DOM; app.js loads them, binds conditions and offers ctx.prefs.
// Only settings that do something in the web live here; scan/display switches are listed but stay hidden on the
// settings page until the page that reads them is merged (SHOWN). Older records keep their own field: collection_auto
// {on}, export_format {fmt} – both are still written, so code reading them keeps working.

export const DEFAULTS = {
  // collection & prices (conditions.js, shoplinks, money)
  currency: "EUR", main_shop: "auto", shops_off: [], cond_scale: "auto", cond_default: "near_mint",
  card_lang: "en", printed_names: true, collection_auto: true, export_format: "manabox", show_tix: false,
  // scanning (scanner reads them – hidden until then)
  hit: 0.5, hold: 10, hold_forever: true, scan_sounds: true, scan_hints: false,
  // presentation (legal's library: lib.js) – display = the desktop's settings["display"], as libview.DISPLAY_DEFAULTS
  rarity_colors: false, cond_chip: true,
  display: { group_prints: true, group_sets: false, chips: "lang", chip_max: 3, set_line: "set", show_lang: "en" },
  // general
  reduce_motion: false,
};

// web: only the currencies the price file has columns for (lead 03.11.: no exchange rate fetched by the phone)
export const CURRENCIES = ["EUR", "USD"];
export const SHOPS = ["cardmarket", "tcgplayer", "ebay", "kleinanzeigen"];
const LEGACY = { collection_auto: "on", export_format: "fmt" };   // the field older code reads

// which switches the settings page shows – a key appears once the page reading it is in web-all (lead 03.11.)
// Shown now: what the web already reads (conditions.js: scale/default/main shop; app.js: collection_auto; import.js:
// export_format; ui.css html.calm: reduce_motion; scanner's web-prefs: shops_off, card_lang, hit, scan_sounds).
// Hidden: currency (lead 03.11.: logs store euros – only with an exchange rate from our price file), hold,
// hold_forever, scan_hints (no overlay/hints in the web), printed_names, show_tix. legal's library: rarity_colors,
// cond_chip, display.
export const SHOWN = new Set(["main_shop", "shops_off", "cond_scale", "cond_default", "card_lang", "collection_auto",
                              "export_format", "reduce_motion", "hit", "scan_sounds", "rarity_colors", "cond_chip", "display"]);

function valid(key, v) {
  const d = DEFAULTS[key];
  if (v === undefined || v === null) return false;
  if (Array.isArray(d)) return Array.isArray(v);
  if (typeof d === "object") return typeof v === "object" && !Array.isArray(v);   // display: libview.display keeps known keys
  if (typeof d === "boolean") return typeof v === "boolean";
  if (typeof d === "number") return typeof v === "number" && Number.isFinite(v);
  if (key === "currency") return CURRENCIES.includes(v);
  return typeof v === "string";
}

// the stored records ([{id, v | on | fmt}]) -> the full prefs object (defaults where nothing valid is stored)
export function fromRecords(records = []) {
  const out = structuredClone(DEFAULTS);
  for (const r of records) {
    if (!r || !(r.id in DEFAULTS)) continue;
    const v = "v" in r ? r.v : r[LEGACY[r.id]];
    if (valid(r.id, v)) out[r.id] = v;
  }
  return out;
}

// key + value -> the record to store (null for an unknown key or a wrong type)
export function record(key, v) {
  if (!(key in DEFAULTS) || !valid(key, v)) return null;
  const r = { id: key, v };
  if (LEGACY[key]) r[LEGACY[key]] = v;
  return r;
}

// the price of a card in the chosen currency from what the price file has ({eur, usd, eur_foil, usd_foil …}); null if none
export function priceIn(p, currency = "EUR", foil = false) {
  if (!p) return null;
  const col = (currency === "USD" ? "usd" : "eur") + (foil ? "_foil" : "");
  const v = p[col] ?? (foil ? null : p[currency === "USD" ? "usd" : "eur"]);
  return typeof v === "number" ? v : null;
}
