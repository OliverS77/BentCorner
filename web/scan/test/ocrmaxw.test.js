// P1a (lead 25.11.2026, "what a reading costs"): the reader's widest model input is the game's – Magic 480 instead of 640
// (measured: labs/scan-live/option4 – 7 benches, 378 pictures, not one result differs, a reading ~10 % cheaper), every
// other game keeps 640 until it is measured. ?ocrmaxw=<320…640> sets it for measuring and works on bentcorner.app.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { maxWidthOf } from "../recog/ocr.js";
import mtg from "../recog/games/mtg.js";
import yugioh from "../recog/games/yugioh.js";
import pokemon from "../recog/games/pokemon.js";
import lorcana from "../recog/games/lorcana.js";
import { HOOKS, query } from "../logic/testhooks.js";

const ocr = readFileSync(new URL("../recog/ocr.js", import.meta.url), "utf8");

test("Magic reads at most 480 wide, the other games 640 as before", () => {
  assert.equal(mtg.ocrMaxW, 480);
  assert.equal(maxWidthOf(mtg), 480);
  for (const g of [yugioh, pokemon, lorcana]) {
    assert.equal(g.ocrMaxW, undefined, g.key);
    assert.equal(maxWidthOf(g), 640, g.key);
  }
  assert.equal(maxWidthOf(null), 640);
  assert.equal(maxWidthOf({}), 640);
});

test("a game's own value stays inside what the model takes (320…640)", () => {
  assert.equal(maxWidthOf({ ocrMaxW: 100 }), 320);
  assert.equal(maxWidthOf({ ocrMaxW: 5000 }), 640);
  assert.equal(maxWidthOf({ ocrMaxW: "x" }), 640);
  assert.equal(maxWidthOf({ ocrMaxW: 560 }), 560);
});

test("the width is set per reading and used for the picture and for the log", () => {
  assert.match(ocr, /if \(!session\) return out;\s*maxW = maxWidthOf\(game\);/);
  assert.match(ocr, /const rw = Math\.max\(1, Math\.min\(maxW, Math\.ceil\(H \* w \/ h\)\)\);/);
  assert.match(ocr, /const widthOf = box => Math\.max\(MIN_W, Math\.max\(1, Math\.min\(maxW, Math\.ceil\(H \* box\[2\] \/ box\[3\]\)\)\)\);/);
  assert.equal((ocr.match(/Math\.min\(MAX_W, Math\.ceil/g) || []).length, 0);   // no place left that still takes 640 for the crop
});

test("?ocrmaxw is a measuring switch, no test hook: it works on bentcorner.app, only for 320…640", () => {
  assert.ok(!HOOKS.includes("ocrmaxw"));
  assert.equal(query("?ocrmaxw=640&fakecam=x", false).get("ocrmaxw"), "640");
  assert.match(ocr, /if \(query\(\)\.has\("ocrmaxw"\) && q >= 320 && q <= MAX_W\) askedMaxW = q;/);
  assert.match(ocr, /export const maxWidthOf = game => askedMaxW \|\| /);
});
