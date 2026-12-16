// 0.9.11.135 (lead 26.11.2026): a round in which nothing was read gives itself up between its steps when the picture is
// no longer the one it started on – it used to compute model and image match to the end while the next card lay there
// already. The one promise that must hold: nothing of the old picture reaches the new card. Giving up writes no state.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { changed } from "../recog/findgate.js";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fn = name => { const i = sc.indexOf(`function ${name}(`); assert.ok(i > 0, name); return sc.slice(i, sc.indexOf("\n}\n", i) + 2); };

test("giving up writes no state: its whole body is a counter and the answer „looking“", () => {
  // THE test of 135. Whatever is assigned here – a result, a card, history, counted – would belong to the old picture.
  assert.equal(fn("gaveUp"), `function gaveUp(t0) {
  givenUp++;
  return {status: "none", code: "looking", how: "looking … (the picture changed – starting over)", ms: performance.now() - t0, gaveUp: true};
}`);
});

test("every look at the picture leaves the round at once – no statement between the check and the return", () => {
  const body = fn("scanOnce");
  const looks = body.match(/^.*viewMoved\(.*$/gm) || [];
  assert.deepEqual(looks.map(l => l.trim()), [
    "if (unread && viewMoved(video0, onCheck)) return gaveUp(t0);",
    "if (unread && viewMoved(video0, onCheck)) return gaveUp(t0);",
    "if (unread && viewMoved(video0, onCheck)) return gaveUp(t0);",
    "const p = await byPatches(first.patches(0), res.cands, unread ? () => viewMoved(video0, onCheck) : null);",
  ]);
  // the image match's own stop is taken before its result is: STOP never becomes res
  assert.match(body, /const p = await byPatches\([^\n]*\);\n\s*if \(p === STOP\) return gaveUp\(t0\);\n\s*res = p \|\| res;/);
  assert.equal((sc.match(/return gaveUp\(t0\)/g) || []).length, 4);
  assert.equal((sc.match(/gaveUp\(/g) || []).length, 5);   // + its definition: no other caller
});

test("only a round in which nothing was read gives itself up; one that read a name or the line decides as before", () => {
  const body = fn("scanOnce");
  assert.match(body, /const unread = !res && !name && !lineOk\(line\);/);
  assert.equal((body.match(/const unread = /g) || []).length, 1);
  // set after everything the lines can decide, before the model
  assert.ok(body.indexOf("const unread = ") > body.indexOf("if (!res && !needFp()) {"));
  assert.ok(body.indexOf("const unread = ") < body.indexOf("await fingerprints(video, all.slice(0, 1))"));
});

test("between steps only: never inside a model run, and before each further candidate of the image match", () => {
  const m = fn("byPatches");
  assert.match(m, /for \(const c of cands\.slice\(0, PATCH_CANDS\)\) \{\n\s*if \(scored\.length && stop\?\.\(\)\) return STOP;/);
  assert.doesNotMatch(fn("fingerprints"), /viewMoved|stop/);
  assert.doesNotMatch(fn("refPatches"), /viewMoved|stop/);
});

// viewMoved and gaveUp as they stand, with a thumbnail we set
function parts(thumbNow) {
  const src = `${fn("viewMoved")}\n${fn("gaveUp")}`;
  const i = sc.indexOf("export const GIVEUP_MAX = 3;");
  assert.ok(i > 0);
  return new Function("viewChanged", "grey", "performance", "GATE_W", "GATE_H",
    `const GIVEUP_MAX = 3; let givenUp = 0, viewThumb = null; ${src}
     return { start: t => { viewThumb = t; }, moved: cb => viewMoved({ width: 4, height: 4 }, cb), up: () => gaveUp(0), reset: () => { givenUp = 0; }, n: () => givenUp };`)(
    changed, () => thumbNow.t, { now: () => 0 }, 32, 32);
}

test("the picture is the whole view's thumbnail against the round's first, by findgate's measure", () => {
  const a = new Uint8Array(1024).fill(40), b = new Uint8Array(1024).fill(40);
  for (let i = 300; i < 600; i++) b[i] = 200;
  const now = { t: a }, p = parts(now);
  p.start(a);
  assert.equal(p.moved(), false);                       // the same picture
  now.t = a.map((v, i) => v + (i % 2));
  assert.equal(p.moved(), false);                       // camera noise
  now.t = b;
  assert.equal(p.moved(), true);                        // a card laid meanwhile
  let asked = 0;
  p.moved(() => asked++);
  assert.equal(asked, 1);                               // the bench's camera is moved on before the look
  assert.match(fn("viewMoved"), /^function viewMoved\(video0, onCheck\) \{\n  onCheck\?\.\(\);\n/);
});

test("a picture that never rests: after GIVEUP_MAX rounds given up in a row the next one computes to its end", () => {
  assert.match(sc, /export const GIVEUP_MAX = 3;/);
  const i = sc.indexOf("// 135 (lead"), j = sc.indexOf("export const GIVEUP_MAX");
  assert.ok(i > 0 && j > i);
  assert.match(sc.slice(i, j), /GIVEUP_MAX: a picture that never rests/);
  const a = new Uint8Array(1024).fill(40), b = new Uint8Array(1024).fill(200);
  const now = { t: b }, p = parts(now);
  p.start(a);
  for (let k = 0; k < 3; k++) { assert.equal(p.moved(), true, `round ${k + 1}`); assert.equal(p.up().gaveUp, true); }
  assert.equal(p.moved(), false);                       // the fourth round is let through
  p.reset();
  assert.equal(p.moved(), true);
  // the count starts again only after a round that ran or decided – not after a round that merely held or looked
  assert.match(sc, /if \(!r\.gaveUp && \(r\.status !== "none" \|\| r\.code === "counted"\)\) givenUp = 0;/);
  assert.ok(sc.includes("\n  if (unread) givenUp = 0;   // 135: this round computed to its end\n"));
  assert.equal((sc.match(/givenUp = 0/g) || []).length, 3);   // the declaration and those two places
});

test("a round given up is no resting round and does not count for the brake", () => {
  assert.doesNotMatch(fn("gaveUp"), /rest|blankHit/);
  assert.doesNotMatch(fn("viewMoved"), /blank/);
});
