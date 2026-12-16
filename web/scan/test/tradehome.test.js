// The Lists page's home boxes (logic/tradehome.js): the folders open, the grey "Price alerts" box behind the switch
// ALERTS_BOX (Gordon 30.11.2026: off in the live package) – when on, a picture only: no button, no focus, no tap.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { homeHtml, ALERTS_BOX } from "../logic/tradehome.js";

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const OV = [{ kind: "wish", title: "Wishlists", lists: [1, 2] }, { kind: "have", title: "Trade lists", lists: [] },
            { kind: "custom", title: "Own lists", lists: [3] }, { kind: "binders", title: "Binders", lists: [] }];
const opt = alerts => ({ icons: { wish: "<path/>", alerts: "<path/>" }, esc, num: n => String(n), alertsTitle: "Price alerts", alerts });

test("the live package's default: no price alerts box", () => {
  assert.equal(ALERTS_BOX, false);
  const h = homeHtml(OV, opt(undefined));
  assert.doesNotMatch(h, /Price alerts/);
  assert.doesNotMatch(h, /tr-box off/);
});

test("the folders: one box each, it opens its folder", () => {
  for (const alerts of [false, true]) {
    const h = homeHtml(OV, opt(alerts));
    assert.deepEqual([...h.matchAll(/data-open="(\w+)"/g)].map(m => m[1]), ["wish", "have", "custom", "binders"]);
    assert.match(h, /<b>Wishlists<\/b><small>2<\/small>/);
  }
});

test("switched on: the grey box is a picture – no button, no focus, no tap, nothing read out", () => {
  const h = homeHtml(OV, opt(true));
  const m = h.match(/<div class="tr-box off"[^>]*>.*?<\/div>/);
  assert.ok(m, "the box is there");
  assert.match(m[0], /aria-hidden="true"/);
  assert.doesNotMatch(m[0], /<button|data-open|tabindex|href|role=/);
  assert.match(m[0], /<b>Price alerts<\/b>/);
  assert.equal((h.match(/<button/g) || []).length, OV.length);
});
