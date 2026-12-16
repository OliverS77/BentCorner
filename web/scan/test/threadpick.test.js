// The thread buttons in the debug display (lead 22.11.2026): a pick is stored under the key the scanner reads at its
// start (the same as ?threads=…), auto removes it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as TP from "../logic/threadpick.js";

const mem = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; };

test("1 and 2 are stored, auto removes the value", () => {
  const s = mem();
  assert.equal(TP.picked(s), "auto");
  assert.equal(TP.pick("1", s), true);
  assert.equal(s.getItem(TP.KEY), "1");
  assert.equal(TP.picked(s), "1");
  assert.equal(TP.pick("2", s), true);
  assert.equal(TP.picked(s), "2");
  assert.equal(TP.pick("auto", s), true);
  assert.equal(s.getItem(TP.KEY), null);
  assert.equal(TP.picked(s), "auto");
});

test("nothing else is stored; a broken storage keeps the scanner's own choice", () => {
  const s = mem();
  assert.equal(TP.pick("8", s), false);
  assert.equal(TP.pick("", s), false);
  assert.equal(s.m.size, 0);
  const broken = { getItem() { throw new Error("private"); }, setItem() { throw new Error("private"); }, removeItem() { throw new Error("private"); } };
  assert.equal(TP.pick("1", broken), false);
  assert.equal(TP.picked(broken), "auto");
});

test("the same key the scanner reads at its start (and ?threads writes)", () => {
  const src = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf-8");
  assert.match(src, new RegExp(`const THREADS_PICK = "${TP.KEY}"`));
});
