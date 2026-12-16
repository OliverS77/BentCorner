// The camera's size (lead 22.11.2026): less than 1920 on the long side -> once more with a minimum; a browser that
// can't keeps the track as it was (the fallback). A stand-in track: applyConstraints takes what `can` allows, else throws.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as CamRes from "../logic/camres.js";

function fakeTrack({ w, h, can = () => false, caps = {} }) {
  const t = { s: { width: w, height: h, frameRate: 30 }, asked: [] };
  t.getSettings = () => ({ ...t.s });
  t.getCapabilities = () => caps;
  t.applyConstraints = async c => {
    t.asked.push(`${c.width.min}x${c.height.min}`);
    if (!can(c.width.min, c.height.min)) throw Object.assign(new Error("over"), { name: "OverconstrainedError" });
    t.s = { ...t.s, width: c.width.min, height: c.height.min };
  };
  return t;
}

test("1080p or more: nothing to do", async () => {
  const t = fakeTrack({ w: 1080, h: 1920 });
  assert.equal(await CamRes.raise(t), "");
  assert.deepEqual(t.asked, []);
});

test("720p given, 1080p possible: taken", async () => {
  const t = fakeTrack({ w: 1280, h: 720, can: () => true });
  assert.equal(await CamRes.raise(t), "1920×1080 ok");
  assert.equal(t.getSettings().width, 1920);
});

test("a browser counting width along the picture (portrait): the turned size", async () => {
  const t = fakeTrack({ w: 720, h: 1280, can: (w, h) => w < h });
  assert.equal(await CamRes.raise(t), "1080×1920 ok");
  assert.deepEqual(t.asked, ["1920x1080", "1080x1920"]);
});

test("480p given, only 720p possible: 720p", async () => {
  const t = fakeTrack({ w: 640, h: 480, can: (w, h) => Math.max(w, h) <= 1280 });
  assert.equal(await CamRes.raise(t), "1280×720 ok");
});

test("fallback: nothing more possible -> the camera stays as it came", async () => {
  const t = fakeTrack({ w: 640, h: 480 });
  assert.equal(await CamRes.raise(t), "no");
  assert.deepEqual(t.getSettings(), { width: 640, height: 480, frameRate: 30 });
  assert.equal(t.asked.length, 4);
});

test("the camera says it can at most 1280: no 1080p asked", async () => {
  const t = fakeTrack({ w: 640, h: 480, can: () => true, caps: { width: { max: 1280 }, height: { max: 720 } } });
  assert.equal(await CamRes.raise(t), "1280×720 ok");
  assert.deepEqual(t.asked, ["1280x720"]);
});

test("no applyConstraints (an old browser): nothing", async () => {
  assert.equal(await CamRes.raise({ getSettings: () => ({ width: 640, height: 480 }) }), "");
});

test("the debug line", () => {
  const t = fakeTrack({ w: 1280, h: 720, caps: { width: { max: 4000 }, height: { max: 3000 }, zoom: { max: 8 } } });
  const line = CamRes.line(CamRes.info(t, { videoWidth: 720, videoHeight: 1280 }));
  assert.match(line, /^720×1280 · 30 fps · max 4000×3000 · zoom 8× · asked 1920×1080/);
  assert.equal(CamRes.line(CamRes.info({}, null)), "");
});

test("the debug line in the page's language (P8: no English word in the German field)", () => {
  const t = fakeTrack({ w: 1280, h: 720 });
  t.applyConstraints = undefined;
  const line = CamRes.line(CamRes.info(t, { videoWidth: 720, videoHeight: 1280 }), { asked: "angefragt", second: "2. Versuch" });
  assert.match(line, /angefragt 1920×1080/);
  assert.doesNotMatch(line, /asked/);
});
