// 150 C (Gordon/lead 28.11.2026): the measuring switch ?onegrab=1 – a round takes the camera picture once and every stage
// reads from that copy. Off by default, and off the round is the one of 149: the camera itself goes to every stage as
// before. What it gains only a phone can show (labs/scan-live/waerme) – here the switch as written, and its two helpers run.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { query, HOOKS } from "../logic/testhooks.js";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fn = (head, end = "\n}\n") => { const i = sc.indexOf(head); assert.ok(i > 0, head); return sc.slice(i, sc.indexOf(end, i) + end.length); };

test("off unless the address says onegrab=1; no test hook; the debug display names it", () => {
  assert.match(sc, /\nconst ONE_GRAB = \(\(\) => \{ try \{ return !!globalThis\.location && query\(\)\.get\("onegrab"\) === "1"; \} catch \(e\) \{ return false; \} \}\)\(\);\n/);
  assert.ok(!HOOKS.includes("onegrab"));
  assert.equal(query("?onegrab=1&fakecam=x", false).get("onegrab"), "1");
  assert.equal(query("?fakecam=x", false).get("onegrab"), null);
  assert.match(app, /const MEASURE = \[[^\]]*"onegrab"\];/);
});

test("off, a round is the round of 149: one line decides it, nothing else in the scanner knows the switch", () => {
  const scan = fn("export async function scan(video, frameRect, opts) {");
  assert.match(scan, /^export async function scan\(video, frameRect, opts\) \{\n  const tScan = performance\.now\(\);\n  T = \{runs: 0\};\n  if \(ONE_GRAB\) \[video, opts\] = oneGrab\(video, opts\);/);
  assert.equal((sc.match(/\bONE_GRAB\b/g) || []).length, 2, "declared, and asked once");
  assert.equal((sc.match(/\boneGrab\(/g) || []).length, 2, "defined once, called once");
  // every stage of the round is handed „video“ – with the switch that is the copy
  for (const use of ["grey(video, ", "Quad.find(video, ", "gone(video, ", "scanOnce(video, "]) assert.ok(scan.includes(use), use);
});

// grab and oneGrab as they stand, with a canvas and a clock we set
function parts() {
  const drawn = [];
  const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: (...a) => drawn.push(a) }) };
  const made = [];
  const f = new Function("document", "performance", "lap",
    `let grabC = null, grabX = null; ${fn("function grab(video) {")}\n${fn("function oneGrab(camera, opts) {")}\nreturn { grab, oneGrab };`)(
    { createElement: tag => { made.push(tag); return canvas; } }, { now: () => 0 }, () => {});
  return { ...f, drawn, made, canvas };
}

test("on, the copy is one surface the size of the camera picture, drawn once per fetch", () => {
  const p = parts(), cam = { videoWidth: 1080, videoHeight: 1920 };
  const copy = p.grab(cam);
  assert.equal(copy, p.canvas);
  assert.deepEqual([copy.width, copy.height, copy.videoWidth, copy.videoHeight], [1080, 1920, 1080, 1920]);
  assert.deepEqual(p.drawn, [[cam, 0, 0, 1080, 1920]]);
  p.grab(cam); p.grab({ width: 720, height: 1280 });   // a canvas as the camera (the bench): its own size
  assert.deepEqual(p.made, ["canvas"], "one surface for the session");
  assert.deepEqual([copy.width, copy.height], [720, 1280]);
  assert.equal(p.drawn.length, 3);
  assert.match(fn("function grab(video) {"), /getContext\("2d", \{willReadFrequently: true\}\)/);
  assert.match(fn("function grab(video) {"), /lap\("grab", t0\);/);
});

test("on, „did the picture change?“ sees the camera's newest picture: the page's onCheck first, then the copy anew", () => {
  const p = parts(), cam = { videoWidth: 4, videoHeight: 4 }, order = [];
  const [copy, opts] = p.oneGrab(cam, { onStage: "kept", onCheck: () => order.push("page") });
  assert.equal(copy, p.canvas);
  assert.equal(opts.onStage, "kept");
  assert.equal(p.drawn.length, 1);
  opts.onCheck(); order.push(`drawn ${p.drawn.length}`);
  assert.deepEqual(order, ["page", "drawn 2"]);
  const [, bare] = p.oneGrab(cam, undefined);   // no options from the page: still works
  bare.onCheck();
  assert.equal(p.drawn.length, 4);
  // viewMoved itself is untouched: it asks onCheck and then looks at what it was given (test/abbruch.test.js runs it)
  assert.match(fn("function viewMoved(video0, onCheck) {"), /^function viewMoved\(video0, onCheck\) \{\n  onCheck\?\.\(\);\n/);
  assert.match(fn("function viewMoved(video0, onCheck) {"), /return viewChanged\(grey\(video0, \{x: 0, y: 0, w: vw, h: vh\}, GATE_W, GATE_H\), viewThumb\);/);
});
