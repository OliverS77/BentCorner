// Bug from Oliver (13.12.2026, web-beta.md "Fehler von Oliver"): after two devices synced, the library's grid (3 in a
// row) on the phone did not load the card images. Copies synced in carry an image only when that game's card data was
// on the phone at the exchange (syncrunner cardOf) – the others came without one, and the tile kept "no image" for good.
// Now a tile without an image takes the card data's image, also later when the card data arrives ("bc-pack").
// Red without the fix (no cardImage/lookAgain, tileOf never looks again), green with it.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as View from "../logic/libview.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8").replace(/\r\n/g, "\n");
const lib = src("../lib.js"), runner = src("../logic/syncrunner.js");

// ui.cards as the phone has it: empty until the game's card data arrives
function fakeCards() {
  const data = new Map();
  return {
    get: id => data.get(id) || null,
    image: c => `https://img.example/${c.id}.jpg`,
    arrive(cards) { for (const c of cards) data.set(c.id, c); },
  };
}

describe("grid images of synced copies (Oliver 13.12.2026)", () => {
  test("the cause: a synced copy without an image is a row without an image", () => {
    const row = View.rowOf({ id: "abc", name: "Bolt", set: "lea", number: "1" });   // came from the PC, no img
    assert.equal(row.img, "");
    assert.ok(runner.includes("if (game !== GD.activeGame?.()?.key) return null;"), "only the open game's card data at the exchange");
  });

  test("card data first: the tile takes the card data's image when it is made", () => {
    const cards = fakeCards();
    cards.arrive([{ id: "abc" }]);
    assert.equal(View.cardImage(cards, "abc"), "https://img.example/abc.jpg");
    cards.arrive([{ id: "def", img_en: "https://img.example/def-en.jpg" }]);
    assert.equal(View.cardImage(cards, "def"), "https://img.example/def-en.jpg", "the English image first, like the sync");
  });

  test("sync first, card data after: the tile made without an image gets it on the next draw", () => {
    const cards = fakeCards();
    const tile = { _img: View.cardImage(cards, "abc"), _pid: "abc" };   // made right after the exchange: nothing yet
    assert.equal(tile._img, "");
    assert.equal(View.lookAgain(tile, cards), "", "still no card data: nothing to load");
    cards.arrive([{ id: "abc" }]);                                       // bc-pack: the game's card data is there
    assert.equal(View.lookAgain(tile, cards), "https://img.example/abc.jpg");
    assert.equal(tile._img, "https://img.example/abc.jpg");
    assert.equal(View.lookAgain(tile, cards), "", "has its image now: left alone");
  });

  test("tileOf uses both: a new tile falls back to the card data, a kept one without an image looks again", () => {
    assert.ok(lib.includes("|| p.img || View.cardImage(ui.cards, p.id);"));
    assert.ok(lib.includes("b._pid = p.id;"));
    const i = lib.indexOf("} else if (!b._img) {");
    assert.ok(i > 0, "the look-again branch");
    const part = lib.slice(i, lib.indexOf("return b;", i));
    assert.ok(part.includes("const url = View.lookAgain(b, ui.cards);"));
    assert.ok(part.includes('if (b.isConnected) ui.setThumb(im, url); else im.classList.remove("none");'));
    assert.ok(lib.includes('addEventListener("bc-pack", () => { if (!$("lib").hidden) renderLib(); });'), "the card data's arrival draws again");
  });
});
