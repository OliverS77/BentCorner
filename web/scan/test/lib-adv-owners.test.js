// lib-adv.js with several owners (the library and scanner's deck editor): each draws its own chips into its own row, a
// tap changes only its own state, its undo (↺) and "Clear all filters" stay its own.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";

// the little of the browser lib-adv.js (and i18n.js / ui.js) touch
const el = () => {
  const ls = [];
  return { innerHTML: "", hidden: false, scrollLeft: 0, scrollWidth: 0, ls,
           addEventListener(ev, fn) { if (ev === "click") ls.push(fn); }, classList: { add() {}, remove() {}, toggle() {} } };
};
globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "en", classList: { contains: () => false } }, getElementById: () => null,
                          querySelector: () => true, querySelectorAll: () => [], addEventListener() {}, head: { appendChild() {} } };
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "", search: "" };
globalThis.addEventListener ??= () => {};

const A = await import("../lib-adv.js");
const Adv = await import("../logic/advsearch.js");

function owner(kind, name) {
  // the library starts with its type chip "≠ Land", the deck editor without – it gets "≠ Creature"
  let state = Adv.empty("mtg", kind);
  if (kind === "deck") state = Adv.apply(state, { sec: "types", op: "toggle", value: "Creature" });
  const o = { name, chipsEl: el(), sets: 0, game: () => "mtg", state: () => state, set: s => { state = s; o.sets++; },
              query: () => "", setQuery() {}, cards: () => null, mode: () => "mine", openSheet() {} };
  return o;
}
// a tap on chip group gi, value vi (null = the title) as the browser would deliver it
function tap(o, gi, vi) {
  const b = { disabled: false, dataset: { g: String(gi), ...(vi == null ? {} : { v: String(vi) }) } };
  b.closest = () => b;
  for (const fn of o.chipsEl.ls) fn({ target: b });
}

test("two owners: own chips, own changes, own undo", () => {
  const lib = owner("library", "lib"), deck = owner("deck", "deck");
  A.initAdv(lib);   // the library is the default owner (lib.js)
  A.drawChips(lib);
  A.drawChips(deck);
  assert.match(lib.chipsEl.innerHTML, /Land/);
  assert.match(deck.chipsEl.innerHTML, /Creature/);
  assert.doesNotMatch(lib.chipsEl.innerHTML, /Creature/, "each row shows its own state");

  // a tap in the deck editor's row: only its state changes, only its row gets the ↺
  tap(deck, 0, null);
  assert.equal(deck.sets, 1);
  assert.equal(lib.sets, 0);
  assert.match(deck.chipsEl.innerHTML, /↺/);
  A.drawChips(lib);
  assert.doesNotMatch(lib.chipsEl.innerHTML, /↺/, "the library's row has no undo of the deck editor");

  // its ↺ brings back its own state
  const undoAt = [...deck.chipsEl.innerHTML.matchAll(/data-g="(\d+)"[^>]*>↺/g)][0];
  tap(deck, +undoAt[1], null);
  assert.equal(deck.sets, 2);
  assert.match(deck.chipsEl.innerHTML, /Creature/);
  assert.doesNotMatch(deck.chipsEl.innerHTML, /↺/);

  // without an owner: the library (lib.js calls drawChips() / resetUndo() like before)
  tap(lib, 0, null);
  assert.equal(lib.sets, 1);
  A.resetUndo(deck);
  A.drawChips();
  assert.match(lib.chipsEl.innerHTML, /↺/, "resetting the deck editor leaves the library's undo alone");
  A.resetUndo();
  A.drawChips();
  assert.doesNotMatch(lib.chipsEl.innerHTML, /↺/);
});
