// „Mit Kartentext“ (logic/exporttext.js, exportCsv's text, logic/deckcsv.js) against the desktop's
// collection/exporttext.py + collection.export_csv + decks.to_csv – byte for byte (fixture from
// tools/web_tradefile_fixture.py, section export_text); the plain export's parity stays in tradefile.test.js.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { exportCsv } from "../logic/tradefile.js";
import { toCsv } from "../logic/deckcsv.js";
import * as ExportText from "../logic/exporttext.js";
import { exportCustom } from "../logic/trade.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./tradefile.fixture.json", import.meta.url), "utf8"));
const X = FIX.export_text;

for (const r of X.runs) {
  test(`export_csv with card text: ${r.game} (${r.fmt})`, () => {
    const text = { game: r.game, rows: X.rows[r.game], locale: new Set(X.locale[r.game] || []) };
    assert.equal(exportCsv(FIX.export.groups, r.fmt, FIX.export.set_names, undefined, text), r.text);
  });
}

for (const d of X.decks) {
  test(`deck as CSV: ${d.game}${d.with_text ? " with card text" : ""}`, () => {
    const text = d.with_text ? { game: d.game, locale: new Set(X.locale[d.game] || []) } : null;
    assert.equal(toCsv(d.deck, d.rows, text), d.text);
  });
}

test("the plain export is the same with the option off, for foreign formats and for a game without card text", () => {
  const plain = exportCsv(FIX.export.groups, "excel", FIX.export.set_names);
  assert.equal(exportCsv(FIX.export.groups, "excel", FIX.export.set_names, undefined, null), plain);
  assert.equal(exportCsv(FIX.export.groups, "excel", FIX.export.set_names, undefined,
                         { game: "riftbound", rows: {} }), plain);
  assert.equal(FIX.export.runs.find(r => r.fmt === "excel").text, plain);
});

test("legal's rules: Quelle last, Lorcana without text and source, an unknown game off", () => {
  assert.equal(ExportText.headers("mtg").at(-1), "Quelle");
  assert.deepEqual(ExportText.headers("lorcana"), ["Farbe", "Kosten"]);
  assert.equal(ExportText.allowed("riftbound"), false);
  assert.ok(!X.runs.find(r => r.game === "lorcana").text.includes("secret"));
  const ygo = X.runs.find(r => r.game === "yugioh").text;
  assert.ok(ygo.includes("YGOJSON"), "the locale print carries the CC BY-SA licence");
});

for (const c of X.custom) {
  test(`"Share collection" with type and rules text: ${c.game}`, () => {
    assert.equal(exportCustom(c.groups, c.cols, X.rows[c.game], c.game, new Set(X.locale[c.game] || [])), c.text);
  });
}

test("a wish list row in \"Share collection\" carries only count, name and set; a Link monster no level", () => {
  const mtg = X.custom.find(c => c.game === "mtg").text.trim().split("\r\n");
  assert.ok(mtg.at(-1).endsWith(";;;;"), mtg.at(-1));   // cols count, name, type, text, mv: type/text/mv and Quelle empty
  const ygo = X.runs.find(r => r.game === "yugioh").text;
  assert.ok(ygo.includes("Monster — Link — Cyberse;Finsternis;;2300"), "Link: empty level");
});
