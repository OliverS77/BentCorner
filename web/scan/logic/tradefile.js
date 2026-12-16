// Collection files in and out – port of collection/trade.py (read_file, parse_csv, parse_text) and
// collection/collection.py (EXPORT_FORMATS, export_csv), so a file made on the phone opens in the desktop app and in
// ManaBox/Moxfield/Excel exactly as the desktop's own export, and the same files come in the same way. No DOM.
// Parity: test/tradefile.test.js against tools/web_tradefile_fixture.py (the Python functions themselves).
import * as conditions from "./conditions.js";
import * as ExportText from "./exporttext.js";
import { langShort, price } from "./collection.js";
import { parseText as deckLines } from "./decks.js";
import { pyRound } from "./py.js";

// ---------- csv as Python's csv module (dialect "excel") ----------
// csv.reader: quotes with doubled quotes inside, line breaks inside quotes, a blank line = an empty row
export function csvRows(text, delim = ",") {
  const rows = [];
  let row = [], field = "", quoted = false, inQuote = false, started = false, i = 0;
  const endField = () => { row.push(field); field = ""; quoted = false; };
  const endRow = () => { if (started || row.length) { endField(); rows.push(row); } else rows.push([]); row = []; started = false; };
  while (i < text.length) {
    const c = text[i];
    if (inQuote) {
      if (c === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 2; continue; }
        inQuote = false; i++; continue;
      }
      field += c; i++; continue;
    }
    if (c === '"' && !quoted && field === "") { inQuote = quoted = started = true; i++; continue; }
    if (c === delim) { started = true; endField(); i++; continue; }
    if (c === "\r" || c === "\n") {
      endRow();
      i += c === "\r" && text[i + 1] === "\n" ? 2 : 1;
      continue;
    }
    field += c; started = true; i++;
  }
  if (inQuote || started || row.length) endRow();
  return rows;
}

// csv.writer (QUOTE_MINIMAL, "\r\n"): quotes only fields with the delimiter, a quote or a line break
export function csvLine(fields, delim = ",") {
  return fields.map(v => {
    const s = v == null ? "" : String(v);
    return s.includes(delim) || s.includes('"') || s.includes("\r") || s.includes("\n") ? `"${s.replaceAll('"', '""')}"` : s;
  }).join(delim) + "\r\n";
}

const lines = text => text.split(/\r\n|\r|\n/);
// str.strip(): Python's whitespace – JS's \s also takes the BOM (U+FEFF), Python does not (a BOM header is no "name")
const STRIP = /^(?:(?!﻿)[\s\x1c-\x1f\x85])+|(?:(?!﻿)[\s\x1c-\x1f\x85])+$/gu;
const strip = s => s.replace(STRIP, "");

// ---------- import ----------
export const MAGIC = "BENTCORNER1\n";   // own friend files: MAGIC + zlib(JSON) – the page unpacks them (DecompressionStream)

const HEAD = {
  name: ["name", "card name", "card", "kartenname"],
  // order matters: "Edition Code" before "Edition" (in Deckbox, "Edition" holds the set name)
  set: ["set code", "edition code", "setcode", "set-code", "edition", "set"],
  number: ["collector number", "card number", "number", "collector_number", "cn", "nummer", "nr", "nr.",
           "kartennummer", "sammlernummer"],
  count: ["quantity", "count", "qty", "amount", "anzahl", "menge"],
  lang: ["language", "lang", "sprache"],
  foil: ["foil", "printing", "finish"],
  cond: ["condition", "zustand", "cond"],
  sid: ["scryfall id", "scryfall-id", "scryfall_id", "scryfallid", "scryfall"],
};
const LANG_NAMES = {
  english: "en", german: "de", deutsch: "de", french: "fr", italian: "it", spanish: "es", portuguese: "pt",
  japanese: "ja", korean: "ko", russian: "ru", chinese: "zhs", "chinese simplified": "zhs",
  "chinese traditional": "zht", "traditional chinese": "zht", jp: "ja", japanisch: "ja", englisch: "en",
  "französisch": "fr", italienisch: "it", spanisch: "es", kr: "ko", cn: "zhs", cs: "zhs", ct: "zht",
};
const FOIL_WORDS = ["foil", "etched", "true", "yes", "ja", "1", "x"];

export class NoNameColumn extends Error {}

// CSV from other apps (ManaBox, Moxfield, Deckbox, Archidekt, Excel export) -> [[set, nr, lang, foil, n, name(, sid(, cond))]]
export function parseCsv(text) {
  let ls = lines(text);
  if (text === "") ls = [];
  let sep = "";
  if (ls.length && strip(ls[0]).toLowerCase().startsWith("sep=")) {   // Excel hint "sep=," (e.g. Dragon Shield)
    sep = strip(ls[0]).slice(4, 5);
    ls = ls.slice(1);
    text = ls.join("\n");
  }
  if (!ls.length) return [];
  const count = (s, ch) => s.split(ch).length - 1;
  const delim = sep || (count(ls[0], ";") > count(ls[0], ",") ? ";" : ",");
  const rows = csvRows(text, delim);
  if (!rows.length) return [];
  const head = rows[0].map(h => strip(h).toLowerCase());
  const col = {};
  for (const [key, names] of Object.entries(HEAD)) {
    for (const n of names) if (head.includes(n)) { col[key] = head.indexOf(n); break; }
  }
  if (!("name" in col)) throw new NoNameColumn("No “Name” column found");   // English key – the page translates (fr_no_name)
  // "LP" means Light Played on ManaBox/Cardmarket, Lightly Played on Moxfield/TCGplayer
  const source = head.includes("manabox id") ? "manabox"
    : head.includes("cardmarket id") || head.includes("idproduct") ? "cardmarket" : "";
  const out = [];
  for (const r of rows.slice(1)) {
    const val = k => { const i = col[k]; return i !== undefined && i < r.length ? strip(r[i]) : ""; };
    const name = val("name");
    if (!name) continue;
    let n = Number.parseFloat(val("count") || "1");
    n = /^\s*[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?\s*$/.test(val("count") || "1") ? Math.trunc(n) : 1;
    let lang = val("lang").toLowerCase();
    lang = LANG_NAMES[lang] ?? (lang.length <= 3 && lang ? lang : "en");
    const foil = FOIL_WORDS.includes(val("foil").toLowerCase());
    const row = [val("set").toLowerCase(), val("number"), lang || "en", foil ? 1 : 0, Math.max(1, n), name];
    const cond = conditions.fromText(val("cond"), source);
    if (val("sid") || cond) row.push(val("sid").toLowerCase());   // exact printing (e.g. from our own export)
    if (cond) row.push(cond);
    out.push(row);
  }
  return out;
}

const FOIL = /\*[FE]\*\s*$/;   // "*F*" foil, "*E*" etched (Moxfield/Arena)
const ID_LINE = /^(\d+)x([A-Za-z]{1,5}\d{0,2}-\d{2,4}(?:_[a-z]\d+)?)$/;   // as decks.js (simulator list "4xAB01-016")

// text list -> [[set, nr, lang, foil, n, name(, print ID)]]; only lines that start with a count are cards
export function parseText(text) {
  const out = [];
  for (const line of lines(text)) {
    if (!/^\s*\d/.test(line)) continue;   // headings ("Deck", "Sideboard"), titles, notes
    const parsed = deckLines(line);
    if (!parsed.length) continue;
    const [n, name, code, number] = parsed[0];
    const foil = FOIL.test(line) ? 1 : 0;
    if (ID_LINE.test(strip(line))) out.push(["", "", "en", foil, n, "", name]);   // exact print by its ID
    else out.push([code, number, "en", foil, n, name]);
  }
  return out;
}

// a file's text -> {kind: "csv"|"text", data}; throws for unknown formats (own .bentcorner files: see MAGIC)
export function readText(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);   // utf-8-sig
  const first = strip(text) ? lines(text)[0] : "";
  if (first.includes(",") || first.includes(";")) return { kind: "csv", data: parseCsv(text) };
  const cards = parseText(text);
  if (cards.length) return { kind: "text", data: cards };
  throw new Error("Format not recognized");
}

// ---------- export ----------
export const EXPORT_FORMATS = [["manabox", "ManaBox (CSV)"], ["moxfield", "Moxfield (CSV)"], ["excel", "Excel spreadsheet (CSV)"]];
export const MOXFIELD_LANG = { en: "English", de: "German", fr: "French", it: "Italian", es: "Spanish",
  pt: "Portuguese", ja: "Japanese", ko: "Korean", ru: "Russian", zhs: "Chinese Simplified", zht: "Chinese Traditional" };
const RARITY = { common: "common", uncommon: "uncommon", rare: "rare", mythic: "mythic" };

const money = p => pyRound(p, 2).toFixed(2);
const pad = n => String(n).padStart(2, "0");
// time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(t))
export function localStamp(t) {
  const d = new Date(t * 1000);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// collection groups (groupsOf) -> the CSV text with BOM (utf-8-sig), as the desktop writes it
// text: "mit Kartentext" for the Excel format only – {game, rows: {sid: card}, locale: Set of sids} (logic/exporttext.js:
// the allowed columns per game, "Quelle" last); null = the plain export as always (byte for byte)
export function exportCsv(groups, fmt, setNames = {}, now = Date.now() / 1000, text = null) {
  let out = "﻿";
  if (text && !(fmt === "excel" && ExportText.allowed(text.game))) text = null;
  if (fmt === "excel") {   // German Excel: semicolon, comma as decimal separator
    out += csvLine(["Anzahl", "Name", "Set", "Setname", "Nummer", "Sprache", "Foil", "Seltenheit", "Zustand",
                    "Preis (€)", "Wert (€)", "Scryfall-ID", ...(text ? ExportText.headers(text.game) : [])], ";");
    for (const g of groups) {
      const p = price(g);
      const extra = text ? ExportText.values(text.game, text.rows?.[g.sid], !!text.locale?.has?.(g.sid)) : [];
      out += csvLine([g.count, g.name, g.set, setNames[g.set.toLowerCase()] ?? "", g.number, langShort(g.lang),
                      g.foil ? "ja" : "", g.rarity || "", conditions.name(g),
                      p == null ? "" : money(p).replace(".", ","), p == null ? "" : money(p * g.count).replace(".", ","),
                      g.sid, ...extra], ";");
    }
  } else if (fmt === "moxfield") {
    out += csvLine(["Count", "Tradelist Count", "Name", "Edition", "Condition", "Language", "Foil", "Tags",
                    "Last Modified", "Collector Number", "Alter", "Proxy", "Purchase Price"]);
    for (const g of groups) {
      out += csvLine([g.count, 0, g.name, g.set.toLowerCase(), conditions.moxfield(g), MOXFIELD_LANG[g.lang] ?? "English",
                      g.foil ? "foil" : "", "", localStamp(g.last || now), g.number, "False", "False", ""]);
    }
  } else {   // ManaBox: matched unambiguously via the Scryfall ID
    out += csvLine(["Name", "Set code", "Set name", "Collector number", "Foil", "Rarity", "Quantity", "ManaBox ID",
                    "Scryfall ID", "Purchase price", "Misprint", "Altered", "Condition", "Language", "Purchase price currency"]);
    for (const g of groups) {
      const p = price(g);
      out += csvLine([g.name, g.set, setNames[g.set.toLowerCase()] ?? "", g.number, g.foil ? "foil" : "normal",
                      RARITY[g.rarity] ?? (g.rarity || ""), g.count, "", g.sid, p == null ? "" : money(p), "false", "false",
                      conditions.manabox(g), g.lang, "EUR"]);
    }
  }
  return out;
}
