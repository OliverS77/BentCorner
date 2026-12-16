// logic/printrank.js against the desktop's carddb.print_likeliness and panels.CardPanel.confusion (fixture from
// tools/web_printrank_fixture.py: random prints – finishes, boosters, promos, prices, dates, numbers like "97s"/"AKH-97").
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as PR from "../logic/printrank.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./printrank.fixture.json", import.meta.url), "utf8"));
const norm = k => k.map(v => (typeof v === "boolean" ? Number(v) : v));   // Python's False/True vs 0/1

test("likeliness as carddb.print_likeliness", () => {
  for (const [n, c] of FIX.cases.entries()) {
    c.rows.forEach((r, i) => assert.deepEqual(norm(PR.likeliness(r, { pick: c.pick, foil: !!c.edited.foil, game: c.game })),
      norm(c.likes[i]), `case ${n} row ${i}`));
  }
});

test("the other versions in the desktop's order (panels.open_edit / confusion)", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const got = PR.otherVersions(c.rows, c.edited, new Set(c.twins), c.game).map(r => c.rows.indexOf(r));
    assert.deepEqual(got, c.order, `case ${n}`);
  }
});
