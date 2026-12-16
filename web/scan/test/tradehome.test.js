// The Lists page's home boxes (logic/tradehome.js): every folder opens – "Price alerts" too since web-preisalarme
// (16.12.2026; before: a grey picture behind ALERTS_BOX). Its count is the desktop's "triggered/all".
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import * as H from "../logic/tradehome.js";

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const OV = [{ kind: "wish", title: "Wishlists", lists: [1, 2] }, { kind: "have", title: "Trade lists", lists: [] },
            { kind: "custom", title: "Own lists", lists: [3] }, { kind: "alerts", title: "Price alerts", lists: { length: null }, count: "1/3" },
            { kind: "binders", title: "Binders", lists: [] }];
const opt = { icons: { wish: "<path/>", alerts: "<path/>" }, esc, num: n => String(n) };

test("the folders: one box each, it opens its folder – the price alerts between the lists and the binders", () => {
  const h = H.homeHtml(OV, opt);
  assert.deepEqual([...h.matchAll(/data-open="(\w+)"/g)].map(m => m[1]), ["wish", "have", "custom", "alerts", "binders"]);
  assert.match(h, /<b>Wishlists<\/b><small>2<\/small>/);
  assert.equal((h.match(/<button/g) || []).length, OV.length);
});

test("the price alerts' box: a button like the others with „triggered/all“, no grey picture any more", () => {
  const h = H.homeHtml(OV, opt);
  assert.match(h, /<button type="button" class="tr-box" data-open="alerts"><svg[^>]*><path\/><\/svg><b>Price alerts<\/b><small>1\/3<\/small><\/button>/);
  assert.doesNotMatch(h, /tr-box off|aria-hidden="true"><b>/);
  assert.equal(H.ALERTS_BOX, undefined, "the switch is gone");
});
