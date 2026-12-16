// A deck as our own CSV (Excel: semicolon, UTF-8 with BOM) – the twin of the desktop's decks.to_csv; loaded only when
// a deck is exported (not one of the start files). text: "mit Kartentext" {game, locale: Set} (logic/exporttext.js).
import * as ExportText from "./exporttext.js";
import { csvLine } from "./tradefile.js";
import { csvOrder } from "./decks.js";

// -> the file's text (one row per card, the sections as in the text export)
export function toCsv(deck, rows, text = null) {
  if (text && !ExportText.allowed(text.game)) text = null;
  let csv = "\ufeff" + csvLine(["Anzahl", "Bereich", "Name", "Set", "Setname", "Nummer", "Seltenheit", "Karten-ID",
                                ...(text ? ExportText.headers(text.game) : [])], ";");
  for (const [where, n, sid] of csvOrder(deck, rows)) {
    const r = rows[sid];
    const extra = text ? ExportText.values(text.game, r, !!text.locale?.has?.(sid)) : [];
    csv += csvLine([n, where, r.name, String(r.set_code || "").toUpperCase(), r.set_name || "", r.number || "",
                    r.rarity || "", sid, ...extra], ";");
  }
  return csv;
}
