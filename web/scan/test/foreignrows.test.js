// A mixed trade's cards of other games in the log (ui/qsessions.py _pack_rows, lead 03.11.): sorted by game, "+n Name"
// for what you got, "−n Name" for what you gave, "PKM · sv1 #25 · Foil" below – the desktop's rows.
import { test } from "node:test";
import assert from "node:assert/strict";
import { foreignRows } from "../logic/sessions.js";

test("rows as the desktop builds them", () => {
  const info = { foreign: [
    { g: "yugioh", dir: "give", count: 2, name: "Dark Magician", set: "LOB", number: "005", foil: false },
    { g: "pokemon", dir: "get", count: 1, name: "Pikachu", set: "sv1", number: "25", foil: true },
  ] };
  assert.deepEqual(foreignRows(info), [
    { g: "pokemon", name: "+1  Pikachu", sub: "PKM · sv1 #25 · Foil" },
    { g: "yugioh", name: "−2  Dark Magician", sub: "YGO · LOB #005" },
  ]);
});

test("nothing there, or odd entries: no rows, no crash", () => {
  assert.deepEqual(foreignRows({}), []);
  assert.deepEqual(foreignRows(null), []);
  assert.deepEqual(foreignRows({ foreign: "x" }), []);
  assert.deepEqual(foreignRows({ foreign: [{ g: "zz", name: "", count: 0 }] }),
                   [{ g: "zz", name: "−1  ?", sub: "ZZ" }]);
});
