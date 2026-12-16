// test/estimates.js (z18, 16.12.2026): the desktop's est/day fields leave the parity fixtures only while they are off.
import test from "node:test";
import assert from "node:assert/strict";
import { noEstimates } from "./estimates.js";

test("off estimate fields go, at any depth; everything else stays", () => {
  const fix = { day: 1762084800, rows: [{ value: 2, est: false, day: null, kids: [{ total_est: false, missing_est: false, n: 1 }] }],
                summary: { value: 3, value_est: false, value_day: null }, stats: { est: false, est_day: null, total: 4 } };
  assert.deepEqual(noEstimates(fix), { day: 1762084800, rows: [{ value: 2, kids: [{ n: 1 }] }], summary: { value: 3 },
                                       stats: { total: 4 } });
});

test("a real estimate stays – the parity check then goes red on purpose", () => {
  assert.deepEqual(noEstimates({ est: true, day: 1762000000, est_day: 1762000000 }), { est: true, day: 1762000000, est_day: 1762000000 });
});

test("the fixture itself is not changed", () => {
  const fix = { est: false, a: [1, { day: null }] };
  noEstimates(fix);
  assert.deepEqual(fix, { est: false, a: [1, { day: null }] });
});
