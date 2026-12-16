// W3 part 3 (lead 14.11.2026): the card page – swipe left/right = next/previous card of the library order (only when
// opened from the library grid), swipe down = back, never from the outer 24 px (iOS Safari's back swipe); Pin = the
// desktop's DetailView pin: the pinned card small at the top, every other card opens with the comparison to it.
// The gestures themselves run in the picture tour (touch events in Edge); here the rules in the code.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");
const card = src("../pages/card.js"), lib = src("../lib.js"), texts = src("../i18n/card.js");

describe("card page: swipe + pin (W3)", () => {
  test("no swipe starts at the edges or on what scrolls sideways itself", () => {
    assert.match(card, /const EDGE = 24;/);
    assert.match(card, /tch\.clientX < EDGE \|\| tch\.clientX > innerWidth - EDGE\) return;/);
    assert.match(card, /e\.target\.closest\("\.pstrip, \.cd-langs, input, textarea, select, \.cd-pinbar"\)\) return;/);
  });

  test("sideways = next/previous by replacing the address; down only from the top = back", () => {
    assert.match(card, /Math\.abs\(dx\) > 70 && Math\.abs\(dx\) > 2 \* Math\.abs\(dy\)/);
    assert.match(card, /cardNext\(cardId, dx < 0 \? 1 : -1\)/);
    assert.match(card, /ctx\.nav\.replace\("#\/card\/" \+ encodeURIComponent\(next\)\)/);
    assert.match(card, /dy > 110 && dy > 2 \* Math\.abs\(dx\) && top <= 0\) \{\s*ctx\.nav\.back\(\);/);
  });

  test("the order is the library's – only after a card was opened from the grid", () => {
    // 29.11.2026: the tap also notes its tile for the card zoom (shell.js) before it opens the card
    assert.match(lib, /\{ seqOn = true; (window\.__bcZoom = \{ el: b, id: p\.id \}; )?openCard\(p\.id\); \}/);
    assert.match(lib, /if \(!h\.startsWith\("#\/card\/"\) && !h\.startsWith\("#\/lib"\)\) seqOn = false;/);
    // cardNext's walk: the shown rows' ids, one per run, the neighbour or null
    const body = lib.slice(lib.indexOf("export function cardNext"), lib.indexOf("export function searchArtist"));
    const cardNext = new Function("view", "seqOn", body.replace("export function cardNext", "return function") )
    const walk = (shown, on) => cardNext({ shown }, on);
    const shown = [{ id: "a" }, { id: "b" }, { id: "b" }, { id: "c" }];
    assert.equal(walk(shown, true)("b", 1), "c");
    assert.equal(walk(shown, true)("b", -1), "a");
    assert.equal(walk(shown, true)("c", 1), null);
    assert.equal(walk(shown, true)("x", 1), null);
    assert.equal(walk(shown, false)("a", 1), null);
  });

  test("pin: the comparison opens with the pinned card; texts EN + DE", () => {
    assert.match(card, /cmp = \{ id: pinned && pinned !== id \? pinned : null, swapped: false \};/);
    assert.match(card, /const pin = pinned && pinned !== cardId \? ctx\.cards\.get\(pinned\) : null;/);
    for (const k of ["cd_pin", "cd_unpin", "cd_pinned"]) assert.match(texts, new RegExp(`${k}: \\["[^"]+", "[^"]+"\\]`), k);
  });
});
