// logic/synctakt.js – when the app talks to the vault (SYNC-PLAN §3 "Takt"): a fake clock and timers.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Takt, AFTER_CHANGE, VISIBLE, IDLE_AFTER, IDLE } from "../logic/synctakt.js";

// a fake world: time only moves with advance(); timers fire in order
function world() {
  let t = 1_000_000, id = 0;
  const timers = new Map();
  const w = {
    now: () => t,
    setTimer: (fn, ms) => { timers.set(++id, [t + ms, fn]); return id; },
    clearTimer: i => timers.delete(i),
    runs: [],
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        const next = [...timers].sort((a, b) => a[1][0] - b[1][0])[0];
        if (!next || next[1][0] > end) break;
        timers.delete(next[0]);
        t = next[1][0];
        await next[1][1]();
        await new Promise(r => setImmediate(r));
      }
      t = end;
    },
  };
  w.takt = (answer = () => ({})) => new Takt(async () => { w.runs.push(t); return answer(); }, w);
  return w;
}
const MIN = 60_000;

test("open: right away; then every 3 min while visible", async () => {
  const w = world(), k = w.takt();
  k.start();
  await w.advance(10 * MIN + 1);
  const t0 = w.runs[0];
  assert.deepEqual(w.runs.map(x => x - t0), [0, VISIBLE, 2 * VISIBLE, 3 * VISIBLE]);
});

test("own changes: one exchange 20 s after the last one, not one per change", async () => {
  const w = world(), k = w.takt();
  k.start(); await w.advance(1);
  const t0 = w.now();
  k.changed(); await w.advance(5000); k.changed(); await w.advance(5000); k.changed();
  await w.advance(AFTER_CHANGE + 1);
  assert.equal(w.runs.length, 2);
  assert.equal(w.runs[1] - t0, 10_000 + AFTER_CHANGE);
});

test("hidden: nothing at all; visible again after a long time: right away", async () => {
  const w = world(), k = w.takt();
  k.start(); await w.advance(1);
  k.show(false);
  k.changed();
  await w.advance(60 * MIN);
  assert.equal(w.runs.length, 1);
  k.show(true);
  await w.advance(1);
  assert.equal(w.runs.length, 2);
});

test("idle 30 min: every 15 min; a touch brings back the 3-min step", async () => {
  const w = world(), k = w.takt();
  k.start(); await w.advance(1);
  await w.advance(IDLE_AFTER + 2 * IDLE + 1);
  const gaps = w.runs.slice(1).map((x, i) => x - w.runs[i]);
  assert.ok(gaps.slice(-2).every(g => g === IDLE), JSON.stringify(gaps));
  const n = w.runs.length;
  k.touch(); k.show(true);   // the 3-min step is overdue by now: right away, then every 3 min again
  await w.advance(VISIBLE + 1);
  assert.equal(w.runs.length, n + 2);
  assert.equal(w.runs.at(-1) - w.runs.at(-2), VISIBLE);
});

test("the button: right away; the server's every holds even the button back", async () => {
  const w = world();
  let every = 0;
  const k = w.takt(() => (every ? { every } : {}));
  k.start(); await w.advance(1);
  k.kick(); await w.advance(1);
  assert.equal(w.runs.length, 2);
  every = 900;   // vault-langsam: 15 min
  k.kick(); await w.advance(1);
  assert.equal(w.runs.length, 3);
  k.kick(); k.changed(); await w.advance(10 * MIN);
  assert.equal(w.runs.length, 3, "nothing before 15 min");
  await w.advance(5 * MIN + 1);
  assert.equal(w.runs.length, 4);
});

test("errors: no loop – the next try after the normal step; a change during an exchange stays due", async () => {
  const w = world();
  let fail = true;
  const k = new Takt(async () => { w.runs.push(w.now()); if (fail) { const e = new Error("busy"); e.kind = "busy"; throw e; } return {}; }, w);
  k.start(); await w.advance(1);
  await w.advance(VISIBLE - 10);
  assert.equal(w.runs.length, 1);
  fail = false;
  await w.advance(20);
  assert.equal(w.runs.length, 2);
  // a change while busy
  let release;
  const slow = new Takt(() => { w.runs.push(w.now()); return new Promise(r => { release = r; }); }, w);
  w.runs.length = 0;
  slow.start(); await w.advance(1);
  slow.changed();
  release({}); await new Promise(r => setImmediate(r));
  await w.advance(AFTER_CHANGE + 1);
  assert.equal(w.runs.length, 2, "the change made during the exchange is sent too");
  k.stop(); slow.stop();
});
