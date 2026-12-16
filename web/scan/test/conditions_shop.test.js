// logic/conditions.js primaryShop = cards/shoplinks.py primary/_german: German app OR euro – no currency set counts as
// euro (the desktop's default), so the condition scale is Cardmarket's unless the user says otherwise (Gordon's export
// parity test found the web taking TCGplayer for an English user without a currency).
import { test } from "node:test";
import assert from "node:assert/strict";
import { primaryShop, scaleKey } from "../logic/conditions.js";

test("no currency: euro, Cardmarket – whatever the language", () => {
  assert.equal(primaryShop({}), "cardmarket");
  assert.equal(primaryShop({ lang: "en" }), "cardmarket");
});
test("dollar and English: TCGplayer; dollar but German app: Cardmarket", () => {
  assert.equal(primaryShop({ currency: "USD", lang: "en" }), "tcgplayer");
  assert.equal(primaryShop({ currency: "USD", lang: "de" }), "cardmarket");
});
test("the main shop setting wins; a shop switched off is never the main one", () => {
  assert.equal(primaryShop({ main_shop: "tcgplayer" }), "tcgplayer");
  assert.equal(primaryShop({ shops_off: ["cardmarket"] }), "tcgplayer");
  assert.equal(primaryShop({ main_shop: "cardmarket", shops_off: ["cardmarket"], currency: "USD" }), "tcgplayer");
});
test("the scale follows: Cardmarket without settings", () => {
  assert.equal(scaleKey({}), "cardmarket");
});
