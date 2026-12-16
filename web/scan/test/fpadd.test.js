// FP-ADD (docs/FP-ADD-FORMAT.md, logic/fpadd.js): an add-on after the main index – it belongs to exactly this main
// index (base sha256, model/batch/versions), its rows come after the base rows, its cards after the base cards; regroup,
// aliases; an id already in the base: the add-on wins, the base row is dropped. Anything that doesn't fit: ignored.
// A tiny index (4 dimensions) through the real scanner (load + search) at the end.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../logic/fpadd.js";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
const SHA = "a".repeat(64);
const magicBase = () => ({ meta: M, dim: 4, count: 3, cards: [["a1", "Bolt", "LEA", "1", 0], ["b1", "Elf", "LEA", "2", 0], ["c1", "Elf", "M10", "3", 5]] });
const magicAdd = (o = {}) => ({ base: SHA, dim: 4, count: 2, meta: { ...M, created: "2026-11-14" },
  cards: [["d1", "Bolt", "NEW", "1", 6], ["e1", "Ox", "NEW", "2", 0]], regroup: [[0, 6]], ...o });
const ygoBase = () => ({ meta: M, dim: 4, count: 2, fp: [0, 1],
  cards: [["p1", "One", "S1", "001", 0, "i1", ""], ["p2", "Two", "S1", "002", 3, "i2", ""], ["p3", "Two", "S2", "002", 3, "i2", ""]] });
const ygoAdd = (o = {}) => ({ base: SHA, dim: 4, count: 1, meta: M, fp: [4],
  cards: [["p4", "One", "S3", "001", 4, "i1", ""], ["p5", "Five", "S3", "005", 0, "i5", ""]], regroup: [[0, 4]], ...o });

test("FP-ADD: it belongs to this main index – or it is ignored (and says why)", () => {
  assert.equal(A.check(magicBase(), magicAdd(), SHA), null);
  assert.equal(A.check(ygoBase(), ygoAdd(), SHA), null);
  assert.match(A.check(magicBase(), magicAdd(), "b".repeat(64)), /base/);
  assert.match(A.check(magicBase(), magicAdd(), null), /base/);                       // no sha256 in the listing
  assert.match(A.check(magicBase(), magicAdd({ meta: { ...M, model: "m2" } }), SHA), /model/);
  assert.match(A.check(magicBase(), magicAdd({ meta: { ...M, versions: { fp: 4 } } }), SHA), /versions/);
  assert.match(A.check(magicBase(), magicAdd({ dim: 8 }), SHA), /dim/);
  assert.match(A.check(magicBase(), magicAdd({ count: 3 }), SHA), /one per row/);     // Magic: one card per row
  assert.match(A.check(magicBase(), magicAdd({ fp: [3, 4] }), SHA), /one per row/);
  assert.match(A.check(ygoBase(), ygoAdd({ fp: [9] }), SHA), /fp/);                    // past base + add cards
  assert.match(A.check(ygoBase(), ygoAdd({ fp: [] }), SHA), /fp/);
  assert.match(A.check(ygoBase(), ygoAdd({ fp: [3], cards: [["p4", "One", "S3", "001", 4]] }), SHA), /7 fields/);
  assert.match(A.check(magicBase(), magicAdd({ regroup: [[3, 1]] }), SHA), /regroup/);  // past the base rows
  assert.match(A.check(magicBase(), null, SHA), /no meta-add/);
});

test("FP-ADD Magic: rows and cards after the base, regroup; the base stays as it was", () => {
  const base = magicBase();
  const { meta, dead } = A.mergeMeta(base, magicAdd());
  assert.equal(meta.count, 5);
  assert.deepEqual(meta.cards.map(c => c[0]), ["a1", "b1", "c1", "d1", "e1"]);
  assert.equal(meta.cards[0][4], 6, "a1 (alone before) joins the new reprint's group");
  assert.equal(base.cards[0][4], 0, "the base object is not changed");
  assert.deepEqual(dead, []);
  assert.equal(meta.fp, undefined);
});

test("FP-ADD Yu-Gi-Oh!: only the new prints, fp over base + add cards; regroup by card", () => {
  const { meta } = A.mergeMeta(ygoBase(), ygoAdd({ aliases: [["A Case", "\"A Case\""]] }));
  assert.equal(meta.count, 3);
  assert.deepEqual(meta.fp, [0, 1, 4]);
  assert.equal(meta.cards[meta.fp[2]][0], "p5");
  assert.equal(meta.cards[0][4], 4);
  assert.deepEqual(meta.aliases, [["A Case", "\"A Case\""]]);
});

test("FP-ADD: an id already in the main index – the add-on wins, the base row is dropped (all 0)", () => {
  const { dead } = A.mergeMeta(magicBase(), magicAdd({ cards: [["b1", "Elf", "LEA", "2", 0], ["e1", "Ox", "NEW", "2", 0]], regroup: [] }));
  assert.deepEqual(dead, [1]);
  const y = A.mergeMeta(ygoBase(), ygoAdd({ cards: [["p2", "Two", "S1", "002", 3, "i2", ""], ["p5", "Five", "S3", "005", 0, "i5", ""]], regroup: [] }));
  assert.deepEqual(y.dead, [1], "the base row of card p2");
  const rows = A.mergeRows(new Int8Array([1, 2, 3, 4, 5, 6, 7, 8]), new Int8Array([9, 9, 9, 9]), 4, [1]);
  assert.deepEqual([...rows], [1, 2, 3, 4, 0, 0, 0, 0, 9, 9, 9, 9]);
});

test("FP-ADD through the scanner: a new print is found, the dropped base row never wins", () => {
  const base = magicBase(), add = magicAdd({ cards: [["d1", "Bolt", "NEW", "1", 6], ["b1", "Elf", "LEA", "2", 0]], regroup: [] });
  const rows = new Int8Array([127, 0, 0, 0, /* b1 old */ 0, 127, 0, 0, 0, 0, 127, 0]);
  const more = new Int8Array([/* d1 */ 0, 0, 0, 127, /* b1 new */ 0, 120, 40, 0]);
  const { meta, dead } = A.mergeMeta(base, add);
  const sc = new Uint8Array(new Float32Array([1, 1, 1, 1].map(x => x / 127)).buffer);
  R.load(A.mergeRows(rows, more, 4, dead), sc, meta, "mtg");
  assert.equal(R.search([0, 0, 0, 1], 1)[0][0], 3, "d1 – a row of the add-on");
  const top = R.search([0, 1, 0, 0], 2).map(([i]) => i);
  assert.equal(top[0], 4, "b1: its add-on row, not the dropped base row");
  assert.ok(!top.includes(1) || R.search([0, 1, 0, 0], 2).find(([i]) => i === 1)[1] <= 0);
});

test("FP-ADD rows broken or missing (ports' point, Web c 15.11.): the main index keeps scanning, the add-on's rows never hit", () => {
  const base = new Int8Array([1, 2, 3, 4, 5, 6, 7, 8]);
  const ok = A.withRows(base, new Int8Array([9, 9, 9, 9]), 1, 4, [1]);
  assert.equal(ok.dropped, null);
  assert.deepEqual([...ok.rows], [1, 2, 3, 4, 0, 0, 0, 0, 9, 9, 9, 9], "as mergeRows");
  const short = A.withRows(base, new Int8Array([9, 9]), 1, 4, [1]);
  assert.match(short.dropped, /2 bytes for 1 rows/);
  assert.deepEqual([...short.rows], [1, 2, 3, 4, 5, 6, 7, 8, 0, 0, 0, 0], "base whole (also the row the add-on would replace), add-on 0");
  const gone = A.withRows(base, null, 1, 4, [1]);
  assert.equal(gone.dropped, "not read");
  assert.deepEqual([...gone.rows], [...short.rows]);
});

test("FP-ADD rows missing, through the scanner: the base print is still found, no add-on row wins", () => {
  const base = magicBase(), add = magicAdd({ cards: [["d1", "Bolt", "NEW", "1", 6], ["b1", "Elf", "LEA", "2", 0]], regroup: [] });
  const rows = new Int8Array([127, 0, 0, 0, /* b1 */ 0, 127, 0, 0, 0, 0, 127, 0]);
  const { meta, dead } = A.mergeMeta(base, add);
  const sc = new Uint8Array(new Float32Array([1, 1, 1, 1].map(x => x / 127)).buffer);
  R.load(A.withRows(rows, null, add.count, 4, dead).rows, sc, meta, "mtg");
  const [[i, s]] = R.search([0, 1, 0, 0], 1);
  assert.equal(i, 1, "b1 by its base row");
  assert.ok(s > 0, "a real hit (the add-on's rows score 0)");
  assert.ok(R.search([0, 0, 0, 1], 5).every(([j, t]) => j < 3 || t <= 0), "the add-on's rows are all 0");
});
