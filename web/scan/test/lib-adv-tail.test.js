// lib-adv.js: the owner's tailChips (the library's Group by) are always the last chips of the row – after the filters,
// the List chip, "Clear all filters" and every ↺ (Oliver 05.11., like the desktop's ChipBar tail).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";

const el = () => {
  const ls = [];
  return { innerHTML: "", hidden: false, scrollLeft: 0, scrollWidth: 0, ls, querySelector: () => null,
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

// the library with "≠ Land" plus a colour, a picked list and a grouping (two picked levels)
function library() {
  let state = Adv.apply(Adv.empty("mtg", "library"), { sec: "colors", op: "color", code: "W", on: true });
  let path = ["Creatures", "Uncommon"];
  let list = true;
  const o = { chipsEl: el(), game: () => "mtg", state: () => state, set: s => { state = s; }, query: () => "", setQuery() {},
              cards: () => null, mode: () => "mine", openSheet() {},
              extraChips: () => (list ? [{ title: "List", values: [{ shown: "Wishes", take: () => { list = false; return () => { list = true; }; } }],
                                           offTake: () => { list = false; return () => { list = true; }; } }] : []),
              tailChips: () => (path.length ? [{ title: "Group by", grey: false,
                                                 values: path.map((p, i) => ({ shown: p, take: () => { const b = path; path = path.slice(0, i); return () => { path = b; }; } })),
                                                 offTake: () => { const b = path; path = []; return () => { path = b; }; } }] : []) };
  return o;
}
// the row as [title or first value, …] in drawing order
const row = o => [...o.chipsEl.innerHTML.matchAll(/<span class="fg([^"]*)">(.*?)<\/span>/g)]
  .map(m => (m[1].includes("fclear") ? "CLEAR" : (m[2].match(/class="ft[^"]*"[^>]*>([^<]*)</)?.[1] || "").replace("↺ ", "↺")));
function tap(o, gi, vi) {
  const b = { disabled: false, dataset: { g: String(gi), ...(vi == null ? {} : { v: String(vi) }) } };
  b.closest = () => b;
  for (const fn of o.chipsEl.ls) fn({ target: b });
}
const at = (o, title) => row(o).indexOf(title);

test("Group by is the last chip – after the filters, the List chip and Clear all filters", () => {
  const o = library();
  A.drawChips(o);
  const r = row(o);
  assert.equal(r.at(-1), "Group by", r.join(" | "));
  assert.equal(r.at(-2), "CLEAR");
  assert.ok(r.indexOf("List") < r.indexOf("CLEAR"));
});

test("a filter's ↺ comes before Group by, Group by's own ↺ stays at the end", () => {
  const o = library();
  A.drawChips(o);
  tap(o, 0, null);   // the first filter group off: grey with ↺ at its place
  let r = row(o);
  assert.ok(r.some(x => x.startsWith("↺")), r.join(" | "));
  assert.equal(r.at(-1), "Group by");
  // Group by's title: the grouping's branch off – its ↺ stays the last chip
  tap(o, at(o, "Group by"), null);
  r = row(o);
  assert.equal(r.at(-1), "↺Group by", r.join(" | "));
  tap(o, r.length - 1, null);   // ↺: back
  assert.equal(row(o).at(-1), "Group by");
});

test("a Group by value out: the group stays last with its ↺ inside", () => {
  const o = library();
  A.drawChips(o);
  tap(o, at(o, "Group by"), 1);   // "Uncommon" out
  assert.equal(row(o).at(-1), "Group by");
  assert.match(o.chipsEl.innerHTML.split('class="fg').at(-1), /↺ Uncommon/);
});

test("Clear all filters keeps Group by (it doesn't touch the grouping) – still last", () => {
  const o = library();
  A.drawChips(o);
  tap(o, at(o, "CLEAR"), 0);
  const r = row(o);
  assert.equal(r.at(-1), "Group by", r.join(" | "));
  assert.equal(r.at(-2), "CLEAR");
});
