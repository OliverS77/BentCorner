// logic/tradefile.js against the desktop's collection/trade.py + collection.export_csv (fixture from
// tools/web_tradefile_fixture.py): the same files read the same way, the same export byte for byte.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readText, parseCsv, parseText, exportCsv, localStamp, csvRows, csvLine, NoNameColumn } from "../logic/tradefile.js";
import * as conditions from "../logic/conditions.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./tradefile.fixture.json", import.meta.url), "utf8"));
conditions.bind({});

for (const c of FIX.csv) {
  test(`parse_csv parity: ${c.name}`, () => {
    if (c.out?.error) assert.throws(() => parseCsv(c.input), NoNameColumn);
    else assert.deepEqual(parseCsv(c.input), c.out);
  });
}

for (const c of FIX.text) {
  test(`parse_text parity: ${c.name}`, () => assert.deepEqual(parseText(c.input), c.out));
}

for (const c of FIX.read) {
  test(`read_file parity: ${c.name}`, () => {
    if (c.out.error) assert.throws(() => readText(c.input));
    else assert.deepEqual(readText(c.input), c.out);
  });
}

const sameZone = FIX.export.groups.every(g => localStamp(g.last) === FIX.export.local[String(g.last)]);
for (const r of FIX.export.runs) {
  test(`export_csv parity: ${r.fmt}`, { skip: r.fmt === "moxfield" && !sameZone && "other time zone than the fixture" }, () => {
    assert.equal(exportCsv(FIX.export.groups, r.fmt, FIX.export.set_names), r.text);
  });
}

test("csv round trip: what csvLine writes, csvRows reads back", () => {
  const rows = [["a", "b,c", 'say "hi"', "two\nlines", ""], ["x", "", "", "", "end"]];
  assert.deepEqual(csvRows(rows.map(r => csvLine(r)).join("")), rows);
});
