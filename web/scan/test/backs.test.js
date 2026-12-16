// logic/backs.js against the desktop (backs.fixture.json from system/userprofile.py via tools/web_backs_fixture.py):
// parse and normalize on old (v1, v2 at every size) and new (v3) backs, broken texts and every preset; the editor's
// painting (PixelEditor.qml) on its own; friends.withBack.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as B from "../logic/backs.js";
import * as F from "../logic/friends.js";

const ref = JSON.parse(readFileSync(new URL("./backs.fixture.json", import.meta.url), "utf-8"));

test("parse and normalize like the desktop", () => {
  assert.equal(ref.W, B.W);
  assert.equal(ref.H, B.H);
  for (const c of ref.cases) {
    assert.deepEqual(B.parse(c.back), c.parse, String(c.back).slice(0, 40));
    assert.equal(B.normalize(c.back), c.normalize, String(c.back).slice(0, 40));
  }
});

test("the presets: 15, the default among them, every one a valid v3 back", () => {
  assert.equal(B.PRESETS.length, 15);
  assert.ok(B.PRESETS.some(p => p.data === B.DEFAULT_BACK));
  for (const p of B.PRESETS) assert.ok(B.parse(p.data)?.w === B.W, p.key);
});

const blank = () => B.load("v3;28x40;c1;000000;" + "0".repeat(B.W * B.H));

const pixels = back => { const d = B.parse(back); return [...d.cells].map(ch => d.colors[B.DIGITS.indexOf(ch)]).join(); };

test("load + compact: the same picture; unused colours drop out, the characters renumbered", () => {
  for (const p of B.PRESETS) {
    const out = B.compact(B.load(p.data));
    assert.equal(pixels(out), pixels(p.data), p.key);
    assert.equal(B.compact(B.load(out)), out);   // stable
  }
  const st = blank();
  B.code(st, "#ff0000");                     // in the palette, not used
  const c = B.code(st, "#00ff00");
  B.put(st.cells, 3, 4, c);
  assert.equal(B.compact(st), "v3;28x40;c1;000000,00ff00;" + "0".repeat(4 * 28 + 3) + "1" + "0".repeat(B.W * B.H - 4 * 28 - 4));
});

test("put mirrors on the chosen axes", () => {
  const st = blank();
  B.put(st.cells, 1, 2, "1", { x: true, y: true });
  const at = (x, y) => st.cells[y * B.W + x];
  assert.deepEqual([at(1, 2), at(26, 2), at(1, 37), at(26, 37)], ["1", "1", "1", "1"]);
  assert.equal(st.cells.filter(ch => ch === "1").length, 4);
  B.put(st.cells, -1, 0, "1");   // outside: nothing
  B.put(st.cells, 28, 0, "1");
  assert.equal(st.cells.filter(ch => ch === "1").length, 4);
});

test("shapes: line, rectangle, filled rectangle, oval", () => {
  const n = arr => arr.filter(ch => ch !== "0").length;
  assert.equal(n(B.shape(blank(), "line", "#ffffff", 0, 0, 9, 0)), 10);
  assert.equal(n(B.shape(blank(), "line", "#ffffff", 0, 0, 5, 5)), 6);
  assert.equal(n(B.shape(blank(), "rect", "#ffffff", 2, 2, 6, 5)), 14);
  assert.equal(n(B.shape(blank(), "rectFill", "#ffffff", 2, 2, 6, 5)), 20);
  const ov = B.shape(blank(), "ellipse", "#ffffff", 4, 4, 14, 14);
  assert.ok(n(ov) > 20 && ov[9 * B.W + 9] === "0");   // a ring: the middle stays free
  assert.equal(n(B.shape(blank(), "rect", "#ffffff", 2, 2, 6, 5, { x: true })), 28);
});

test("fill: the contiguous area, mirrored also from the mirror positions", () => {
  const st = blank();
  st.cells = B.shape(st, "rect", "#ffffff", 5, 5, 10, 10);   // a frame splits inside from outside
  const inside = B.fill(st, "#ff0000", 7, 7);
  assert.equal(inside.filter(ch => ch === B.DIGITS[2]).length, 16);
  const outside = B.fill(st, "#ff0000", 0, 0);
  assert.equal(outside.filter(ch => ch === "0").length, 16);   // only the inside stays
  const st2 = blank();
  st2.cells = B.shape(st2, "rect", "#ffffff", 2, 2, 6, 6, { x: true });
  assert.equal(B.fill(st2, "#ff0000", 4, 4, { x: true }).filter(ch => ch === B.DIGITS[2]).length, 18);
});

test("code: new colours join the palette; at 62 the most similar one is taken", () => {
  const st = blank();
  for (let i = 1; i < 62; i++) B.code(st, "#" + (i * 4).toString(16).padStart(2, "0") + "0000");
  assert.equal(st.cols.length, 62);
  assert.equal(B.code(st, "#f30001"), B.DIGITS[61]);   // #f40000 is the closest
  assert.equal(st.cols.length, 62);
  assert.equal(B.colorAt(st, 0, 0), "#000000");
});

test("hsv: round trip and the wheel's corners", () => {
  assert.equal(B.hsv2hex(0, 1, 1), "#ff0000");
  assert.equal(B.hsv2hex(1 / 3, 1, 1), "#00ff00");
  assert.equal(B.hsv2hex(0, 0, 1), "#ffffff");
  assert.equal(B.hsv2hex(0.5, 1, 0), "#000000");
  for (const c of ["#ff004d", "#1d2b53", "#c2c3c7", "#000000", "#ffffff"]) {
    const { h, s, v } = B.hex2hsv(c);
    assert.equal(B.hsv2hex(h, s, v), c);
  }
});

test("friends.withBack: the ID stays, a missing profile is made, empty = the default (null)", () => {
  const r1 = F.withBack(null, B.DEFAULT_BACK, () => "a".repeat(32));
  assert.deepEqual(r1, { id: "profile", v: { id: "a".repeat(32), name: "", back: B.DEFAULT_BACK } });
  const r2 = F.withBack(F.withName(r1, "Oliver"), "v3;x", () => "b".repeat(32));
  assert.deepEqual(r2.v, { id: "a".repeat(32), name: "Oliver", back: "v3;x" });
  assert.equal(F.withBack(r2, "").v.back, null);
  assert.equal(F.withName(r2, "O").v.back, "v3;x");   // a new name keeps the back
});
