// cards/conditions.py 1:1 – condition of a copy, as on Cardmarket or TCGplayer, the same for all games.
// Every copy carries "cond" (key of the fine Cardmarket scale, or "graded" / "other"; missing = Near Mint),
// "grade_by" + "grade" (graded), "cond_note" (other). The shown scale is the user's marketplace (settings
// cond_scale; "auto" = like the main shop: Cardmarket for euro/German, otherwise TCGplayer).
export const KEYS = ["mint", "near_mint", "excellent", "good", "light_played", "played", "poor"];   // best → worst
export const DEFAULT = "near_mint";
export const GRADERS = ["PSA", "BGS", "CGC", "SGC", "TAG", "ACE", "Beckett"];

export const CARDMARKET = [["mint", "MT", "Mint"], ["near_mint", "NM", "Near Mint"], ["excellent", "EX", "Excellent"],
                           ["good", "GD", "Good"], ["light_played", "LP", "Light Played"], ["played", "PL", "Played"],
                           ["poor", "PO", "Poor"]];
export const TCGPLAYER = [["near_mint", "NM", "Near Mint"], ["excellent", "LP", "Lightly Played"],
                          ["light_played", "MP", "Moderately Played"], ["played", "HP", "Heavily Played"],
                          ["poor", "DMG", "Damaged"]];
const TO_TCG = { mint: "near_mint", near_mint: "near_mint", excellent: "excellent", good: "excellent",
                 light_played: "light_played", played: "played", poor: "poor" };

let settings = {};
// the app settings (scale, default when scanning, main shop) – the web keeps them in store.global "settings"
export function bind(s) { settings = s || {}; }

// shoplinks.primary: main shop from the settings, otherwise Cardmarket for euro/German, else TCGplayer
export function primaryShop(s = settings) {
  const off = new Set(s.shops_off || []);
  const want = s.main_shop || "auto";
  if ((want === "cardmarket" || want === "tcgplayer") && !off.has(want)) return want;
  // shoplinks._german: the app in German OR the currency euro – no currency set counts as euro (the desktop's default)
  const german = (s.lang || "").startsWith("de") || (s.currency || "EUR") === "EUR";
  return german && !off.has("cardmarket") ? "cardmarket" : "tcgplayer";
}

export function scaleKey(s = settings) {
  const want = s?.cond_scale || "auto";
  return want === "cardmarket" || want === "tcgplayer" ? want : primaryShop(s);
}
export const scale = (s = settings) => scaleKey(s) === "cardmarket" ? CARDMARKET : TCGPLAYER;

export function deflt() {
  const d = settings.cond_default || DEFAULT;
  return KEYS.includes(d) ? d : DEFAULT;
}

export function of(entry) {
  const c = entry?.cond || DEFAULT;
  return KEYS.includes(c) || c === "graded" || c === "other" ? c : DEFAULT;
}
const shown = c => scaleKey() === "tcgplayer" ? (TO_TCG[c] || c) : c;

export function short(entry) {
  const c = of(entry);
  if (c === "graded") return [entry.grade_by || "Graded", String(entry.grade ?? "")].filter(Boolean).join(" ");
  if (c === "other") { const note = (entry.cond_note || "").trim(); return note ? note.slice(0, 12) : "Other"; }
  const k = shown(c);
  return scale().find(([key]) => key === k)?.[1] || "NM";
}

export function name(entry) {
  const c = of(entry);
  if (c === "graded" || c === "other") return short(entry);
  const k = shown(c);
  return scale().find(([key]) => key === k)?.[2] || "Near Mint";
}

export function rank(entry) {
  const c = of(entry);
  if (c === "graded") return -1;
  if (c === "other") return 9;
  return KEYS.indexOf(c);
}

export function isPlain(entry) {
  const c = of(entry);
  return KEYS.includes(c) && shown(c) === shown(DEFAULT) && (c !== "mint" || scaleKey() === "tcgplayer");
}

export function nextKey(entry) {
  const keys = scale().map(([k]) => k);
  let c = of(entry);
  c = KEYS.includes(c) ? shown(c) : null;
  if (!keys.includes(c)) return keys.includes(shown(deflt())) ? deflt() : keys[0];
  return keys[(keys.indexOf(c) + 1) % keys.length];
}

export function shownKey(entry) {
  const c = of(entry);
  return c === "graded" || c === "other" ? c : shown(c);
}

export function cycleKey(entry) {
  const keys = [...scale().map(([k]) => k), "graded", "other"];
  const c = shownKey(entry);
  return keys.includes(c) ? keys[(keys.indexOf(c) + 1) % keys.length] : keys[0];
}

// set the condition (clears the fields of the other kinds) -> changed?
export function apply(entry, key, gradeBy = null, grade = null, note = null) {
  const before = JSON.stringify([entry.cond, entry.grade_by, entry.grade, entry.cond_note]);
  for (const k of ["grade_by", "grade", "cond_note"]) delete entry[k];
  if (key === "graded") {
    entry.cond = "graded";
    entry.grade_by = (gradeBy || "PSA").trim().slice(0, 12);
    entry.grade = String(grade ?? "").trim().slice(0, 6);
  } else if (key === "other") {
    entry.cond = "other";
    entry.cond_note = (note || "").trim().slice(0, 40);
  } else entry.cond = KEYS.includes(key) ? key : DEFAULT;
  return before !== JSON.stringify([entry.cond, entry.grade_by, entry.grade, entry.cond_note]);
}

// the condition fields of an entry (session → collection); empty ones left out like Python's "not in (None, '')"
export function fields(entry) {
  const out = {};
  for (const k of ["cond", "grade_by", "grade", "cond_note"]) if (entry[k] != null && entry[k] !== "") out[k] = entry[k];
  return out;
}

export function ident(entry) {
  const c = of(entry);
  if (c === "graded") return `graded:${entry.grade_by || ""}:${entry.grade || ""}`;
  if (c === "other") return "other:" + (entry.cond_note || "").trim().toLowerCase();
  return c;
}

export function choices(includeSpecial = true) {
  const out = scale().map(([k, s, n]) => [k, `${s} · ${n}`]);
  if (includeSpecial) out.push(["graded", "Graded (PSA, BGS …)"], ["other", "Other"]);
  return out;
}

// ---------- import / export ----------
const IMPORT = { "mint": "mint", "mt": "mint", "m": "mint",
  "near mint": "near_mint", "near_mint": "near_mint", "nm": "near_mint", "nm/m": "near_mint",
  "excellent": "excellent", "ex": "excellent", "lightly played": "excellent", "slightly played": "excellent", "sp": "excellent",
  "good": "good", "gd": "good",
  "light played": "light_played", "light_played": "light_played", "moderately played": "light_played",
  "mp": "light_played", "played": "played", "pl": "played", "heavily played": "played", "hp": "played",
  "poor": "poor", "po": "poor", "damaged": "poor", "dmg": "poor", "dm": "poor" };

// "LP" is ambiguous: Lightly Played (= EX) on TCGplayer/Moxfield, Light Played on Cardmarket/ManaBox
export function fromText(text, source = "") {
  const t = (text || "").trim().toLowerCase().replaceAll("-", " ");
  if (!t) return null;
  if (t === "lp") return source === "cardmarket" || source === "manabox" ? "light_played" : "excellent";
  return IMPORT[t] ?? null;
}

export function manabox(entry) { const c = of(entry); return KEYS.includes(c) ? c : "near_mint"; }

const MOX = { mint: "Mint", near_mint: "Near Mint", excellent: "Lightly Played", good: "Lightly Played",
              light_played: "Moderately Played", played: "Heavily Played", poor: "Damaged" };
export const moxfield = entry => MOX[of(entry)] || "Near Mint";
