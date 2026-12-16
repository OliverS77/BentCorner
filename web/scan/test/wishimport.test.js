// logic/wishimport.js – the desktop's importview.do_wishlist / pick_wishlist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseWishText, wishRows, realNames, addWishes, fileToWishText } from "../logic/wishimport.js";

test("lines: count, 'x', set tail stripped, headers skipped", () => {
  const got = parseWishText("Commander\r\n1 Atraxa, Praetors' Voice\n\nDeck:\n2x Sol Ring (CMM) 410\n3 X Arcane Signet\nRhystic Study\n" +
                            "  4   Forest (SLD) 2120★  \n// Sideboard\n#maybeboard\n1 Fire // Ice (DGM) 122");
  assert.deepEqual(got, [
    { n: 1, name: "Atraxa, Praetors' Voice", set: "" },
    { n: 2, name: "Sol Ring", set: "CMM" },
    { n: 3, name: "Arcane Signet", set: "" },
    { n: 1, name: "Rhystic Study", set: "" },
    { n: 4, name: "Forest", set: "SLD" },
    { n: 1, name: "Fire // Ice", set: "DGM" },
  ]);
  assert.deepEqual(parseWishText("  \n\nDeck\n"), []);
  // a number without a space after it stays part of the name (_NUM needs the space)
  assert.deepEqual(parseWishText("1996 World Champion"), [{ n: 1996, name: "World Champion", set: "" }]);
  assert.deepEqual(parseWishText("Ach! Hans, Run!"), [{ n: 1, name: "Ach! Hans, Run!", set: "" }]);
});

test("rows for the guard / resolver", () => {
  assert.deepEqual(wishRows([{ n: 2, name: "Sol Ring", set: "CMM" }]), [["CMM", "", "en", 0, 2, "Sol Ring"]]);
});

test("real names: per line, null = not found; without card data the names as written", () => {
  const lines = parseWishText("2 sol ring\nFoobar\nDelver of Secrets");
  const db = { "sol ring": "Sol Ring", "delver of secrets": "Delver of Secrets // Insectile Aberration" };
  const one = r => { const n = db[r[5].toLowerCase()]; return n ? { ok: [{ card: { name: n }, count: r[4] }], missing: [] } : { ok: [], missing: [{}] }; };
  assert.deepEqual(realNames(lines, one), [{ n: 2, name: "Sol Ring" }, null, { n: 1, name: "Delver of Secrets // Insectile Aberration" }]);
  assert.deepEqual(realNames(lines, one, false), [{ n: 2, name: "sol ring" }, { n: 1, name: "Foobar" }, { n: 1, name: "Delver of Secrets" }]);
});

test("add: main wishlist only, an existing name gets max(count), others are added, input stays untouched", () => {
  const items = [{ name: "Sol Ring", count: 3, set: "cmm", number: "410" },
                 { name: "Arcane Signet", count: 1, list: "w2" },
                 { name: "Rhystic Study", count: "1", list: "main" }];
  const { items: out, added } = addWishes(items, [{ n: 2, name: "Sol Ring" }, null, { n: 2, name: "Arcane Signet" },
                                                  { n: 4, name: "Rhystic Study" }], 1000);
  assert.equal(added, 3);
  assert.equal(out[0].count, 3);          // max(3, 2)
  assert.equal(out[1].count, 1);          // another list: untouched
  assert.equal(out[2].count, 4);
  assert.deepEqual(out[3], { name: "Arcane Signet", count: 2, set: null, number: null, note: "", added: 1000 });
  assert.equal(items[0].count, 3);
  assert.equal(items.length, 3);
});

test("a file: Bent°Corner file's cards, else the rows", () => {
  assert.equal(fileToWishText({ kind: "bentcorner", data: { c: [["cmm", "410", "en", 0, 2, "Sol Ring"]] } }), "2 Sol Ring");
  assert.equal(fileToWishText({ kind: "bentcorner", data: {} }), "");
  assert.equal(fileToWishText({ kind: "csv", data: [["", "", "en", 0, 1, "Forest"], ["lea", "161", "en", 1, 4, "Lightning Bolt"]] }),
               "1 Forest\n4 Lightning Bolt");
});
