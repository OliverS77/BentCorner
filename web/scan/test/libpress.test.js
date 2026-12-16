// W3 part 2 (lead 14.11.2026): a long press on a card starts choosing with it, the finger sliding on chooses more (or
// takes them out when the press began on a chosen card); a finger that moves first is a scroll. The real gestures run
// in the picture tour (touch events in Edge); here the rules in the code.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");
const sel = src("../lib-select.js"), lib = src("../lib.js"), binder = src("../pages/binder.js");

describe("long press + slide to choose (W3)", () => {
  test("the hold is the binder's: 450 ms and a light vibration", () => {
    assert.match(binder, /const HOLD_MS = 450;/);
    assert.match(sel, /const HOLD_MS = 450;/);
    assert.match(sel, /navigator\.vibrate\?\.\(12\)/);
  });

  test("moving 10 px before the hold is a scroll; the page only stops scrolling while sliding", () => {
    assert.match(sel, /Math\.hypot\(e\.clientX - start\[0\], e\.clientY - start\[1\]\) >= 10\) stop\(\)/);
    assert.match(sel, /addEventListener\("touchmove", e => \{ if \(swipe && e\.cancelable\) e\.preventDefault\(\); \}, \{ passive: false \}\)/);
  });

  test("the click after the hold does not undo it; the deck badge and list steppers keep their taps", () => {
    assert.match(sel, /if \(performance\.now\(\) < eatUntil\) \{ eatUntil = 0; return true; \}/);
    assert.match(sel, /swipe = null; eatUntil = performance\.now\(\) \+ 400;/);
    assert.match(sel, /e\.target\.closest\("\[data-dkb\], \.lsrow"\)\) return;/);
    assert.match(sel, /swipe = \{ add: !keys\.has\(k\), seen: new Set\(\) \};/);   // began on a chosen one: the slide takes out
  });

  test("lib.js hands the row on the tile and wires the grid; no image menu on the hold", () => {
    assert.match(lib, /b\._row = p0;/);
    assert.match(lib, /Sel\.initPress\(\$\("lib-grid"\), b => b\._row \|\| null\);/);
    assert.match(lib, /-webkit-touch-callout: none/);
  });
});
