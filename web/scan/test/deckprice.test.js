// Deck prices (lead 09.12.2026): the decks page remembers card rows; when the day's prices arrive after the first
// drawing (gamedata.js "bc-prices"), it has to drop them and draw again – otherwise every tile shows 0,00 €.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../pages/decks.js", import.meta.url), "utf-8");
const gd = readFileSync(new URL("../gamedata.js", import.meta.url), "utf-8");

test("gamedata still announces late prices as bc-prices", () => {
  assert.match(gd, /dispatchEvent\(new CustomEvent\("bc-prices"/);
});

test("the decks page listens to bc-prices, drops its remembered rows and draws again when shown", () => {
  const m = /addEventListener\("bc-prices",\s*\(\)\s*=>\s*\{(.*)\}\);/.exec(src);
  assert.ok(m, "a bc-prices listener in pages/decks.js");
  assert.match(m[1], /rows\s*=\s*\{\}/, "the row cache is emptied");
  assert.match(m[1], /if\s*\(visible\(\)\)\s*draw\(\)/, "drawn again only while the page is shown");
});

test("the rows the tiles read come from that cache", () => {
  assert.match(src, /const rowOf = sid => rows\[sid\] \|\|/);
  assert.match(src, /const rs = rowsOf\(d\);/);
});
