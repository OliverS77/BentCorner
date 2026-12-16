// 0.9.11.127 (lead 25.11.2026, phone: "Pause" stopped SCAN° but the camera ran on – camera service ~166 % CPU, 43 °C):
// after 20 s of Pause the scan page releases the camera, the last picture stays as a still (the video's poster),
// "Resume" opens it again. The flow itself runs in the browser with the test camera:
// labs/scan-live/pause/pausecam.mjs (basic flow, quick taps, Resume at the release, background, a standing question).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
const part = (from, n = 900) => { const i = app.indexOf(from); assert.ok(i > 0, from); return app.slice(i, i + n); };

test("the pause time is 20 s; the test switch works on localhost only", () => {
  assert.match(app, /const PAUSE_CAM_MS = Hooks\.ON && Q\.has\("pausecam"\) \? Number\(Q\.get\("pausecam"\)\) \|\| 20000 : 20000;/);
});

test("Pause arms the release only while the camera runs; Resume disarms it and brings a released camera back", () => {
  const p = part("function setPaused(on) {");
  assert.match(p, /if \(stream\) armPauseCam\(\);/);
  assert.match(p, /clearTimeout\(pauseCamTimer\); pauseCamTimer = null;\s*stage\("empty"\);\s*unparkCamera\(\);/);
});

test("the release keeps a still first, and only happens while still paused", () => {
  const p = part("function parkCamera() {", 400);
  assert.match(p, /if \(!paused \|\| !stream\) return;\s*keepStill\(\);\s*closeCamera\(\);\s*camParked = true;/);
  assert.match(part("function keepStill() {", 500), /v\.poster = c\.toDataURL\("image\/jpeg", 0\.8\);/);
});

test("an opened camera is no longer parked, drops the still and – opened while paused – is released again later", () => {
  const i = app.indexOf("async function openCamera() {"), p = app.slice(i, app.indexOf("\n}", i));   // the whole function
  assert.match(p, /camParked = false;/);
  assert.match(p, /v\.removeAttribute\("poster"\);/);
  assert.match(p, /if \(paused\) armPauseCam\(\);/);
});

test("a camera that fails to come back goes the way of the background path (start screen, \"no camera\")", () => {
  assert.match(part("async function unparkCamera() {", 500), /catch \(e\) \{ console\.error\(e\); closeCamera\(\); nav\.replace\("#\/start"\); showError\(\(\) => t\("no_camera"\)\); \}/);
});

test("the torch key is off once the camera is closed", () => {
  assert.match(part("function closeCamera() {", 400), /\$\("torch"\)\.classList\.remove\("on"\);/);
});

test("hidden while paused: a still, parked – and back in view the camera stays off until Resume", () => {
  const p = part('document.addEventListener("visibilitychange", async () => {', 1200);
  assert.match(p, /if \(paused && stream\) \{ keepStill\(\); camParked = true; \}/);
  assert.match(p, /if \(camParked && paused\) return;/);
});

test("the question's hold is not touched by the camera (125)", () => {
  for (const fn of ["function parkCamera() {", "async function unparkCamera() {", "function armPauseCam() {", "function keepStill() {"]) {
    const i = app.indexOf(fn), j = app.indexOf("\n}", i);
    assert.doesNotMatch(app.slice(i, j), /asking/);
  }
});
