// The watch on ORT (lead 23.11.2026): a step that doesn't come back is reported as stalled instead of standing still;
// no queue – two steps still run side by side (a reading isn't held up while a model is being created).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ortGuard } from "../recog/ocr.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

test("no queue: a long step and a short one run side by side", async () => {
  let busy = 0, most = 0;
  const job = (k, ms) => () => { busy++; most = Math.max(most, busy); return sleep(ms).then(() => { busy--; return k; }); };
  const t0 = performance.now();
  const r = await Promise.all([ortGuard(job("create", 60)), ortGuard(job("run", 5))]);
  assert.deepEqual(r, ["create", "run"]);
  assert.equal(most, 2);
  assert.ok(performance.now() - t0 < 200);
});

test("a step that never comes back: reported as stalled", async () => {
  await assert.rejects(ortGuard(() => new Promise(() => {}), { ms: 40, what: "ocr run" }),
    e => e.stalled === true && e.what === "ocr run" && /stalled/.test(e.message));
});

test("an error passes through as it is (not a stall)", async () => {
  await assert.rejects(ortGuard(() => { throw new Error("boom"); }), e => /boom/.test(e.message) && !e.stalled);
  assert.equal(await ortGuard(() => 7), 7);
});
