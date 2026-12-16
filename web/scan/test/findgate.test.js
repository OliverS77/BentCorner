// W1 (scanner 10.11.2026): the card search in the picture only when the picture changed (recog/findgate.js) – the same
// picture gives the last search's quad again, a changed one (also a small part of it, also slowly) searches again, and
// the safety net searches after MAX_SKIP reused frames / after MAX_AGE ms. A card already counted is never counted twice
// because of it: the reused quad is the counted one's, so it has not moved away.
import { test } from "node:test";
import assert from "node:assert/strict";
import { FindGate, W, H, MAX_SKIP, MAX_AGE } from "../recog/findgate.js";
import { movedAway } from "../recog/scanner.js";

const table = (v = 60) => new Uint8Array(W * H).fill(v);
const QUAD = [[300, 400], [800, 400], [800, 1100], [300, 1100]];

function run(g, thumb, now, found) {   // what scanner.scan does: search only when needed
  if (g.need(thumb, now)) { g.store(found, now); return { searched: true, quad: found }; }
  return { searched: false, quad: g.quad };
}

test("the same picture: one search, then the last result again", () => {
  const g = new FindGate();
  assert.equal(run(g, table(), 0, QUAD).searched, true);
  for (let k = 1; k < MAX_SKIP; k++) {
    const r = run(g, table(), k * 30, null);
    assert.equal(r.searched, false);
    assert.deepEqual(r.quad, QUAD);
  }
});

test("a changed picture searches – a card laid in, a corner, a slow drift", () => {
  const g = new FindGate();
  run(g, table(), 0, null);
  const card = table(); for (let i = 0; i < 300; i++) card[i] = 200;
  assert.equal(run(g, card, 30, QUAD).searched, true);
  const corner = card.slice(); corner[700] = 0; corner[701] = 0; corner[702] = 0;   // three cells clearly different
  assert.equal(run(g, corner, 60, QUAD).searched, true);
  run(g, table(60), 90, null);
  assert.equal(run(g, table(61), 120, null).searched, false);   // camera noise
  assert.equal(run(g, table(62), 150, null).searched, false);
  assert.equal(run(g, table(63), 180, null).searched, true);    // added up against the last SEARCH: 3 > MEAN_DIFF
});

test("the safety net: every MAX_SKIP frames and after MAX_AGE ms", () => {
  const g = new FindGate();
  run(g, table(), 0, QUAD);
  let n = 0;
  for (let k = 1; k <= MAX_SKIP + 1; k++) if (run(g, table(), k, QUAD).searched) n = k;
  assert.equal(n, MAX_SKIP + 1);   // at most MAX_SKIP frames in a row reuse the result
  run(g, table(), 100, QUAD);
  assert.equal(run(g, table(), 100 + MAX_AGE, QUAD).searched, true);
});

test("same picture after a counted card: no second count", () => {
  const g = new FindGate();
  const { quad } = run(g, table(), 0, QUAD);
  const c = [quad.reduce((s, p) => s + p[0], 0) / 4, quad.reduce((s, p) => s + p[1], 0) / 4];
  const countedAt = [...c, 700];                     // where scanner.scan noted the counted card
  for (let k = 1; k < 2 * MAX_SKIP; k++) {
    const r = run(g, table(), k * 30, QUAD);         // a real search would find the same quad again
    assert.equal(movedAway(r.quad, countedAt), false);
  }
  const moved = QUAD.map(([x, y]) => [x + 400, y]);  // another card laid beside it: looked at again
  assert.equal(movedAway(moved, countedAt), true);
});

test("reset forgets the last picture", () => {
  const g = new FindGate();
  run(g, table(), 0, QUAD);
  g.reset();
  assert.equal(g.need(table(), 10), true);
});
