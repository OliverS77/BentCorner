// Strict check of the fingerprint data (lead 30.11.2026 – before Gordon's first data-key set): dim 384, count, cards / fp,
// scale = 384 finite values > 0 (1536 bytes), index = rows × 384 bytes – BEFORE any access. A malformed file: nothing is
// taken over (the state before stays), the error says „file check failed“ like a wrong sha256 (Magic then falls back to the
// page's own data – pageRetry, step "cards").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
const scale = (f = () => 0.2) => { const a = new Float32Array(384); for (let i = 0; i < 384; i++) a[i] = f(i); return new Uint8Array(a.buffer); };
const index = rows => new Uint8Array(rows * 384);
const meta = (o = {}) => ({ meta: M, dim: 384, count: 3, cards: [["a", "Alpha Card", "AAA", "1", 0], ["b", "Beta Card", "AAA", "2", 0], ["c", "Gamma Card", "AAA", "3", 0]], ...o });

test("well-formed: no reason (also a game without a fingerprint: cards only)", () => {
  assert.equal(R.binCheck(meta(), scale(), index(3)), null);
  assert.equal(R.binCheck(meta(), scale(), null), null, "init: the scale, the index comes later");
  assert.equal(R.binCheck({ meta: M, count: 2, cards: [["x", "X", "S", "1", 0], ["y", "Y", "S", "2", 0]] }), null, "no fingerprint");
  assert.equal(R.binCheck(meta({ count: 4, fp: [0, 1, 2, 2] }), scale(), index(4)), null, "one row per image (fp)");
  const five = [...meta().cards, ["d", "Delta Card", "BBB", "1", 0], ["e", "Epsilon Card", "BBB", "2", 0]];
  assert.equal(R.binCheck(meta({ count: 5, cards: five }), scale(), index(3), 3), null, "with an FP-ADD: the main index has its own rows");
  assert.equal(R.binCheck(meta(), scale(), index(3), null, 384), null, "the real start: exactly 384");
  const toy = { meta: M, dim: 4, count: 3, cards: meta().cards };
  assert.equal(R.binCheck(toy, new Uint8Array(new Float32Array([0.1, 0.2, 0.3, 0.4]).buffer), new Uint8Array(12)), null, "a toy fingerprint (tests): shape fits its dim");
  assert.match(String(R.binCheck(toy, null, null, null, 384)), /dim 4/, "but never at the real start");
});

test("malformed: each one has its reason", () => {
  const cases = [
    [meta({ dim: 0 }), scale(), null, /dim 0/],
    [meta({ dim: "384" }), scale(), null, /dim/],
    [meta({ count: 0 }), scale(), null, /count/],
    [meta({ count: 2.5 }), scale(), null, /count/],
    [meta({ count: 4 }), scale(), null, /cards 3 != count 4/],
    [meta({ count: 3, fp: [0, 1] }), scale(), null, /fp length/],
    [meta({ count: 3, fp: [0, 1, 3] }), scale(), null, /fp range/],
    [meta({ count: 3, fp: [0, -1, 2] }), scale(), null, /fp range/],
    [meta(), scale().subarray(0, 1532), null, /scale 1532 bytes/],
    [meta(), new Uint8Array(1540), null, /scale 1540 bytes/],
    [meta(), scale(i => (i === 7 ? NaN : 0.2)), null, /scale value 7/],
    [meta(), scale(i => (i === 383 ? Infinity : 0.2)), null, /scale value 383/],
    [meta(), scale(i => (i === 0 ? 0 : 0.2)), null, /scale value 0/],
    [meta(), scale(i => (i === 5 ? -0.1 : 0.2)), null, /scale value 5/],
    [meta(), scale(), index(2), /index 768 bytes/],
    [meta(), scale(), new Uint8Array(3 * 384 + 1), /index 1153 bytes/],
    [{ meta: M, cards: "x" }, null, null, /meta/],
    [null, null, null, /meta/],
  ];
  for (const [m, sc, ix, why] of cases) assert.match(String(R.binCheck(m, sc, ix)), why, JSON.stringify(m)?.slice(0, 80));
});

test("load(): a malformed file throws „file check failed“ and takes NOTHING over – the cards before stay", () => {
  R.load(null, scale(), meta(), "mtg");
  assert.notEqual(R.nameOf("Alpha Card"), null, "the good state is in");
  const bad = meta({ cards: [["z", "Zeta Card", "ZZZ", "9", 0]], count: 1, dim: 383 });
  assert.throws(() => R.load(null, scale(), bad, "mtg"), /file check failed \(scale 1536 bytes\)/, "dim 383 with a 384-scale: the shape doesn't fit");
  assert.throws(() => R.load(null, scale(i => (i === 1 ? NaN : 0.2)), meta({ cards: [["z", "Zeta Card", "ZZZ", "9", 0]], count: 1 }), "mtg"), /file check failed \(scale value 1\)/);
  assert.notEqual(R.nameOf("Zeta Card"), "Zeta Card", "nothing of the malformed file (nameOf is fuzzy: it may answer a near name of the state before)");
  assert.notEqual(R.nameOf("Alpha Card"), null, "the state before stays");
});

test("the check comes before every access (source): loading() first, init before the cards, loadFp before the first view", () => {
  const src = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf-8");
  const ld = src.slice(src.indexOf("function* loading("), src.indexOf("function* loading(") + 400);
  assert.ok(ld.indexOf("binCheck(m, sc, index)") < ld.indexOf("dim = m.dim"), "loading(): the check before anything is taken over");
  const fp = src.slice(src.indexOf("async function loadFp()"), src.indexOf("async function loadFp()") + 2600);
  assert.ok(fp.indexOf("index.byteLength !== want * FP_DIM") > 0 && fp.indexOf("index.byteLength !== want * FP_DIM") < fp.indexOf("new Int8Array(index.buffer"), "loadFp(): the length before the first Int8Array");
  const init = src.slice(src.indexOf("await loadSliced(null, sc, meta);") - 700, src.indexOf("await loadSliced(null, sc, meta);"));
  assert.match(init, /at !== rowsWant \* FP_DIM/, "init: the index's listed size before the cards");
  assert.match(init, /binCheck\(meta, sc, null, null, FP_DIM\)/, "init: exactly 384 at the real start");
  assert.match(fp, /dim !== FP_DIM/, "loadFp: exactly 384");
  assert.doesNotMatch(src.slice(src.indexOf("export function binCheck("), src.indexOf("const binFail")), /\.slice\(|new Int8Array|new Float32Array|for \(let i = 0; i < index/, "no copy of a big buffer, the index never value by value");
  assert.equal(R.pageRetry("mtg", {}, "cards", new Error("mtg cards: file check failed (dim 383)")), true, "Magic: the page's own data next");
});
