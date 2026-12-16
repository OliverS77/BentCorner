// logic/py.js against reference values from Python 3.12 (py.fixture.json): round(), sum(), repr(float).
//     node --test web/scan/test/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pyRound, pySum, pyReprFloat, stamp, hexId } from "../logic/py.js";

const ref = JSON.parse(readFileSync(new URL("./py.fixture.json", import.meta.url), "utf-8"));

test("round(x, 2) and round(x, 0) as in Python (ties to even, exact binary value)", () => {
  for (const [x, r2, r0] of ref.round) {
    assert.ok(pyRound(x, 2) == r2, `round(${x}, 2) = ${r2}, got ${pyRound(x, 2)}`);
    assert.ok(pyRound(x, 0) == r0, `round(${x}, 0) = ${r0}, got ${pyRound(x, 0)}`);
  }
});

test("sum() as in Python 3.12 (compensated)", () => {
  for (const [xs, s] of ref.sum) assert.equal(pySum(xs), s, `sum(${JSON.stringify(xs)})`);
});

test("repr(float) as in Python", () => {
  for (const [x, s] of ref.repr) assert.equal(pyReprFloat(x), s);
  assert.equal(pyReprFloat(0), "0.0");
});

test("stamp is time.strftime('%Y-%m-%d_%H-%M-%S') in local time", () => {
  const t = new Date(2026, 9, 28, 7, 5, 9).getTime() / 1000;
  assert.equal(stamp(t), "2026-10-28_07-05-09");
});

test("hexId is lowercase hex of the asked length", () => {
  assert.match(hexId(10), /^[0-9a-f]{10}$/);
  assert.match(hexId(12), /^[0-9a-f]{12}$/);
});
