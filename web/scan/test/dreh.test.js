// 0.9.11.133 (lead 25./26.11.2026): the soft tilt rule. An outline leaning more than 30° on which nothing is read gets no
// model run and no image match – a tripod plate lay across where the cards are laid and cost ~4 s a card change. A leaning
// card is still read and counts as before. Measured: labs/scan-live/rahmen-p0 (one plate was the only counter-example).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8");
// tiltOf as it stands in scanner.js
const i0 = sc.indexOf("export const tiltOf = q => {"), i1 = sc.indexOf("};", i0) + 2;
const tiltOf = new Function(`${sc.slice(i0, i1).replace("export ", "")} return tiltOf;`)();
// a card w×h turned by deg around its middle: top-left, top-right, bottom-right, bottom-left as the card stands
const turned = (deg, w = 63, h = 88) => {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => [200 + x * c - y * s, 300 + x * s + y * c]);
};

test("the limit is a named number with its reason next to it", () => {
  assert.match(sc, /export const TILT_MAX = 30;/);
  const i = sc.indexOf("// 133 (lead"), j = sc.indexOf("export const TILT_MAX");
  assert.ok(i > 0 && j > i && j - i < 1400);
  assert.match(sc.slice(i, j), /One plate was the only counter-example measured/);
});

test("tiltOf: 0° upright, 90° across, the same to either side and upside down", () => {
  assert.ok(Math.abs(tiltOf(turned(0))) < 1e-9);
  for (const d of [5, 21, 30, 34.5, 45, 66, 90]) {
    assert.ok(Math.abs(tiltOf(turned(d)) - d) < 1e-6, `${d}`);
    assert.ok(Math.abs(tiltOf(turned(-d)) - d) < 1e-6, `-${d}`);
  }
  assert.ok(Math.abs(tiltOf(turned(180)) - 0) < 1e-6);
  assert.ok(Math.abs(tiltOf(turned(120)) - 60) < 1e-6);
});

test("the measured outlines: the plate's lean more than the limit, the cards' don't", () => {
  // Gordon's phone, 0.9.11.128 (#quad-p points): the plate between two cards, and a card being read
  const plate = [[130, 440], [199, 244], [422, 350], [361, 508]], card = [[124, 330], [378, 303], [404, 631], [173, 637]];
  assert.ok(tiltOf(plate) > 30, String(tiltOf(plate)));
  assert.ok(tiltOf(card) < 21, String(tiltOf(card)));
});

test("the rule: only when nothing was read and the outline leans – then no model, no image match", () => {
  const i = sc.indexOf("// 133: a leaning outline with nothing read on it");
  assert.ok(i > 0);
  const part = sc.slice(i, sc.indexOf("// still loading:", i));
  assert.match(part, /if \(!res && !name && !lineOk\(line\) && quad && tiltOf\(quad\) > TILT_MAX\) \{\s*blankHit\(\);\s*return \{status: "none", code: "looking", how: "looking … \(leaning outline, nothing read\)", ms: performance\.now\(\) - t0\};\s*\}/);
  // before the model is asked for, loaded or run
  assert.ok(i < sc.indexOf("if (!res && !needFp()) {"));
  assert.ok(i < sc.indexOf("await fingerprints(video, all.slice(0, 1))"));
  // after everything the lines can decide: a leaning card that is read never gets here (res or name is set)
  assert.ok(i > sc.indexOf("res = {...exact(row, 1, fits ?"));
  assert.ok(i > sc.indexOf("if (!res && !hasFp(game)) {"));
});
