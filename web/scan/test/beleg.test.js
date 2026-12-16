// 0.9.11.132 (Oliver over Gordon, 25.11.2026): no offer without evidence. A thing that is no card (a tripod plate) got
// „which card?“ with cards offered. Nothing read and no clear image -> no question, no candidates; and a brake, since
// nothing ends such a picture any more. The thresholds are the old ones (decide, byPatches) – none invented.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { changed } from "../recog/findgate.js";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8");

test("nothing read and no clear image: the round looks on – no question, no candidates", () => {
  const i = sc.indexOf("// 132: no offer without evidence"), j = sc.indexOf("const ask = (r, extra) =>", i);
  assert.ok(i > 0 && j > i);
  const part = sc.slice(i, j);
  assert.match(part, /if \(res\.status !== "ok" && !name && !lineOk\(line\)\) \{\s*blankHit\(\);\s*return \{status: "none", code: "looking", how: "looking … \(nothing read, no clear image\)", ms: performance\.now\(\) - t0\};\s*\}/);
  assert.doesNotMatch(part, /cands/);
});

test("it comes after both image stages and before any question is made", () => {
  const rule = sc.indexOf("// 132: no offer without evidence");
  assert.ok(sc.indexOf("if (!res) res = decide(lists);") < rule);
  assert.ok(sc.indexOf("res = (await byPatches(first.patches(0), res.cands)) || res;") < rule);
  assert.ok(rule < sc.indexOf('if (res.status === "ok" && !(name || lineOk(line))) res = ask(res);'));
  // a clear image with nothing read still asks, as before
  assert.match(sc, /if \(res\.status === "ok" && !\(name \|\| lineOk\(line\)\)\) res = ask\(res\);/);
});

test("the thresholds of a clear image are the old ones", () => {
  assert.match(sc, /const FP_NAME_GAP = 0\.12;/);
  assert.match(sc, /const PATCH_SURE = 0\.70;/);
  assert.match(sc, /const PATCH_GAP = 0\.03;/);
  assert.match(sc, /const PATCH_ALONE = 0\.74;/);
  assert.match(sc, /if \(other \? best < PATCH_SURE \|\| best - other\[0\] < PATCH_GAP : best < PATCH_ALONE\) return null;/);
});

// the brake's own lines, run here as they stand in scanner.js
function brake() {
  const i = sc.indexOf("const BLANK_N = 2,"), j = sc.indexOf("const blankRest = now =>", i), k = sc.indexOf("\n", j);
  assert.ok(i > 0 && j > i);
  return new Function("performance", "viewChanged", `${sc.slice(i, k)}
    return { hit: t => { viewThumb = t; blankHit(); }, see: t => { viewThumb = t; if (blankThumb && viewChanged(viewThumb, blankThumb)) blankClear(); },
             rest: now => !!blankRest(now), ms: () => blankMs, n: () => blank };`);
}

test("the brake: two rounds without evidence on the same picture rest 4 s, then one round, then 8 s, 16 s, no longer", () => {
  let now = 0;
  const b = brake()({ now: () => now }, changed);
  const a = new Uint8Array(1024).fill(40);
  assert.equal(b.rest(now), false);
  b.see(a); b.hit(a);
  assert.equal(b.rest(now), false);              // one round is not enough
  now = 500; b.see(a); b.hit(a);
  assert.equal(b.rest(now), true);
  assert.equal(b.rest(4499), true);
  assert.equal(b.rest(4500), false);             // 4 s over: one round looks again
  now = 4500; b.see(a); b.hit(a);
  assert.equal(b.ms(), 8000);
  assert.equal(b.rest(12499), true);
  assert.equal(b.rest(12500), false);
  now = 12500; b.see(a); b.hit(a);
  assert.equal(b.ms(), 16000);
  now = 28500; b.see(a); b.hit(a);
  assert.equal(b.ms(), 16000);                   // capped
});

test("the brake: any change of the picture ends it at once and starts from the beginning", () => {
  let now = 0;
  const b = brake()({ now: () => now }, changed);
  const a = new Uint8Array(1024).fill(40), card = new Uint8Array(1024).fill(40);
  for (let i = 300; i < 600; i++) card[i] = 200;  // a card laid into the picture
  b.see(a); b.hit(a); b.see(a); b.hit(a);
  assert.equal(b.rest(100), true);
  const noise = a.map((v, i) => v + (i % 2));     // camera noise is no change
  b.see(noise);
  assert.equal(b.rest(100), true);
  b.see(card);
  assert.equal(b.rest(100), false);
  assert.equal(b.n(), 0);
  assert.equal(b.ms(), 4000);
});

test("the resting round does nothing: no search, no reading, no model – and the page waits as for an empty table", () => {
  const i = sc.indexOf("if (blankRest(t1)) {"), j = sc.indexOf("} else if (gate.need(viewThumb, t1,", i);
  assert.ok(i > 0 && j > i);
  const part = sc.slice(i, j);
  assert.match(part, /r = \{status: "none", code: "looking", [^}]*rest: true\};/);
  assert.doesNotMatch(part, /Quad\.find|scanOnce|fingerprints/);
  assert.match(sc, /if \(!r\) r = await scanOnce\(video, frameRect, opts, quad\);/);
  assert.match(sc, /if \(blankThumb && viewChanged\(viewThumb, blankThumb\)\) blankClear\(\);/);
  // counted cards and the empty table rest by their own rules, untouched
  assert.match(sc, /const resting = restEmpty \|\| counted && settled;/);
});

test("forget() and only evidence-less rounds touch the brake", () => {
  assert.match(sc, /export function forget\(\) \{\s*settled = false; blankClear\(\);/);
  assert.equal((sc.match(/blankHit\(\);/g) || []).length, 3);   // 131's switch, 132's rule, 133's leaning outline
});
