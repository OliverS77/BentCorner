// logic/prefs.js – settings records <-> prefs object, defaults as app.py DEFAULTS, older record fields still read.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULTS, fromRecords, record, priceIn, SHOWN, CURRENCIES } from "../logic/prefs.js";

test("defaults as the desktop's app.py DEFAULTS", () => {
  const p = fromRecords([]);
  assert.deepEqual([p.currency, p.main_shop, p.cond_scale, p.cond_default, p.card_lang, p.collection_auto, p.export_format, p.hit, p.hold, p.hold_forever],
                   ["EUR", "auto", "auto", "near_mint", "en", true, "manabox", 0.5, 10, true]);
  assert.notEqual(fromRecords([]).shops_off, fromRecords([]).shops_off);   // a fresh copy each time
});

test("older records keep working: collection_auto {on}, export_format {fmt}", () => {
  const p = fromRecords([{ id: "collection_auto", on: false }, { id: "export_format", fmt: "excel" }, { id: "game", key: "mtg" }]);
  assert.deepEqual([p.collection_auto, p.export_format], [false, "excel"]);
  assert.deepEqual(record("collection_auto", false), { id: "collection_auto", v: false, on: false });
  assert.deepEqual(record("export_format", "moxfield"), { id: "export_format", v: "moxfield", fmt: "moxfield" });
});

test("wrong types and unknown keys are ignored", () => {
  const p = fromRecords([{ id: "hold", v: "10" }, { id: "printed_names", v: 1 }, { id: "currency", v: "GBP" }, { id: "x", v: 1 }]);
  assert.deepEqual([p.hold, p.printed_names, p.currency], [10, true, "EUR"]);
  assert.equal(record("nope", 1), null);
  assert.equal(record("currency", "JPY"), null);   // only what the price file has (lead 03.11.)
  assert.deepEqual(record("shops_off", ["ebay"]), { id: "shops_off", v: ["ebay"] });
  assert.deepEqual(CURRENCIES, ["EUR", "USD"]);
});

test("price in the chosen currency from the price file's columns", () => {
  const p = { eur: 1.5, usd: 1.8, eur_foil: 4, usd_foil: null };
  assert.equal(priceIn(p, "EUR"), 1.5);
  assert.equal(priceIn(p, "USD"), 1.8);
  assert.equal(priceIn(p, "EUR", true), 4);
  assert.equal(priceIn(p, "USD", true), null);
  assert.equal(priceIn(null, "EUR"), null);
});

test("scan and display switches stay hidden until their pages read them", () => {
  // read by scanner's web-prefs: shown. currency stays hidden until an exchange rate comes with our price file (lead 03.11.)
  for (const k of ["hit", "scan_sounds", "shops_off", "card_lang"]) assert.ok(SHOWN.has(k), k);
  for (const k of ["rarity_colors", "cond_chip", "display"]) assert.ok(SHOWN.has(k), k);   // legal's library reads them
  for (const k of ["hold", "hold_forever", "scan_hints", "currency", "printed_names", "show_tix"]) assert.ok(!SHOWN.has(k), k);
  for (const k of SHOWN) assert.ok(k in DEFAULTS, k);
});

test("display is an object like the desktop's settings[\"display\"] – stored whole, wrong types fall back", () => {
  assert.deepEqual(fromRecords([]).display, DEFAULTS.display);
  const mine = { ...DEFAULTS.display, group_sets: true, chip_max: 5 };
  assert.deepEqual(fromRecords([record("display", mine)]).display, mine);
  assert.equal(record("display", null), null);
  assert.equal(record("display", ["x"]), null);
  assert.equal(record("display", "set"), null);
});
