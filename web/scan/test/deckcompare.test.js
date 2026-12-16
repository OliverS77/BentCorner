// logic/deckcompare.js: collection/deckcore.py CompareView worked out by hand – the scores, the chance, the common cards,
// the lists' marks (only here · other count · same) and the default partner (another version first).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../logic/deckcompare.js";

const row = (id, name, type_line, extra = {}) => ({ id, name, type_line, cmc: 2, oracle_text: "", ...extra });

test("scores as CompareView.scores", () => {
  const a = { avg_mv: 3, roles: { Ramp: 8, Removal: 4, "Board Wipes": 2, Kartenziehen: 10, Tutoren: 2 }, bracket: 3, game_changers: ["x"] };
  const [t, i, adv, p] = C.scores(a, 1);
  assert.equal(t, Math.max(0, Math.min(10, 10 - 3 + 2)));
  assert.equal(i, Math.min(10, (4 + 4) * 0.35));
  assert.equal(adv, 4);
  assert.equal(p, Math.min(10, 3 * 1.6 + 0.6 + 1.2 + 0.8));
  assert.deepEqual(C.scores({ avg_mv: 2, roles: {} }), [10, 0, 0, 3.2]);   // other games: missing roles count 0
});

test("compare: common cards, marks, an even pair is 50 %", () => {
  const rows = { a: row("a", "Elf", "Creature — Elf"), b: row("b", "Bolt", "Instant"), c: row("c", "Forest", "Basic Land — Forest", { cmc: 0 }) };
  const own = { id: {}, name: {} };
  const A = { format: "modern", commanders: [], cards: [{ sid: "a", count: 4 }, { sid: "b", count: 2 }, { sid: "c", count: 20 }] };
  const B = { format: "modern", commanders: [], cards: [{ sid: "a", count: 4 }, { sid: "b", count: 4 }, { sid: "c", count: 18 }] };
  const r = C.compare(A, B, rows, own);
  assert.equal(r.same, 4 + 2 + 18);
  assert.equal(r.onlyA, 26 - 24);
  assert.equal(r.onlyB, 26 - 24);
  const marks = r.a.list.filter(x => !x.head).map(x => [x.name, x.kind, x.other]);
  assert.deepEqual(marks, [["Elf", "same", 4], ["Bolt", "diff", 4], ["Forest", "diff", 18]]);
  assert.deepEqual(r.a.list.filter(x => x.head).map(x => x.label), ["Kreaturen", "Spontanzauber", "Länder"]);
  const even = C.compare(A, A, rows, own);
  assert.equal(even.chance, 0.5);
});

test("default partner: another version of the same deck, else the last edited", () => {
  const a = { id: "1", name: "Elves", updated: 5 };
  const v2 = { id: "2", name: "Elves v2", version_of: "1", updated: 1 };
  const other = { id: "3", name: "Burn", updated: 9 };
  assert.equal(C.defaultPartner(a, [a, v2, other]).id, "2");
  assert.equal(C.defaultPartner(a, [a, other]).id, "3");
  assert.equal(C.defaultPartner(a, [a]).id, "1");
  assert.deepEqual(C.pickerOrder([{ name: "b", folder: "Z" }, { name: "a" }, { name: "c", folder: "A" }]).map(d => d.name), ["a", "c", "b"]);
});
