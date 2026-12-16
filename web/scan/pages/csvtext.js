// „Mit Kartentext“ under the CSV export of the collection (pages/import.js) and of decks (pages/deckio.js) – the desktop's
// ui/qimport.py _card_text (Oliver 05.11., legal's conditions, logic/exporttext.js): a switch right under the export (no
// pop-up), the hint line only while it is on; a game without a card text export: no switch. The setting is kept like the
// export format (settings "export_text").
//     ctOn(ctx)            -> is it switched on (the stored setting)
//     ctSet(ctx, on)       store it
//     ctHtml(ctx, csvOn, on)  the switch + its line (csvOn: our own CSV is the chosen format)
//     ctText(ctx, rows)    -> the text option for exportCsv / toCsv, or null (off, other game rules)
import * as ExportText from "../logic/exporttext.js";
import { esc, t, addTexts } from "../i18n.js";

addTexts({
  ct_with_text: ["With card text (type, cost, values, rules text)", "Mit Kartentext (Typ, Kosten, Werte, Regeltext)"],
  ct_with_cost: ["With colour and cost", "Mit Farbe und Kosten"],
  ct_excel_only: ["Card text only in the Excel spreadsheet (CSV).", "Kartentext nur in der Excel-Tabelle (CSV)."],
  // legal's wording 05.11., word for word
  ct_hint: ["Card texts belong to the game publishers. The file is for your own use; if you share it, keep the ‘Source’ column.",
            "Kartentexte gehören den Spieleverlagen. Die Datei ist für deinen eigenen Gebrauch; gibst du sie weiter, lass die Spalte ‚Quelle‘ drin."],
});

const KEY = "export_text";
const game = ctx => ctx.game?.key || "mtg";

export async function ctOn(ctx) {
  return !!(await ctx.store.global.get("settings", KEY).catch(() => null))?.on;
}
export async function ctSet(ctx, on) {
  await ctx.store.global.put("settings", { id: KEY, on: !!on });
}

export function ctHtml(ctx, csvOn, on) {
  const g = game(ctx);
  if (!ExportText.allowed(g)) return "";
  const lit = on && csvOn;
  const label = t(ExportText.SOURCE[g] ? "ct_with_text" : "ct_with_cost");
  let h = `<button type="button" class="lrow ct-sw${lit ? " on" : ""}" data-ctext role="switch" aria-checked="${lit}"${csvOn ? "" : " disabled"}>` +
          `<span class="lamp${lit ? " on" : ""}"></span><span>${esc(label)}</span></button>`;
  if (!csvOn) h += `<p class="io-note ct-line">${esc(t("ct_excel_only"))}</p>`;
  else if (lit && ExportText.SOURCE[g]) h += `<p class="io-note ct-line ct-hint">${esc(t("ct_hint"))}</p>`;
  return h;
}

// rows: {sid: card} – the web has no ygo-locale prints, so no row needs the YGOJSON licence (locale stays empty)
export function ctText(ctx, on, rows = null) {
  const g = game(ctx);
  if (!on || !ExportText.allowed(g)) return null;
  return { game: g, rows: rows || {}, locale: new Set() };
}
