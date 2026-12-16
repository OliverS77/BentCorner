// logic/pollpace.js – the minute question's pace and what its answer triggers (PC = web: performance's net/poll.py,
// net/poll_ctl.py, tests/test_poll.py); logic/synctakt.js quiet + hiding (lead 07.11. „einfacher“).
import { test } from "node:test";
import assert from "node:assert/strict";
import { Pace, wants, seconds, EVERY, IDLE_EVERY, JITTER, MAX_BACKOFF } from "../logic/pollpace.js";
import { Takt, AFTER_CHANGE, VISIBLE } from "../logic/synctakt.js";

test("pace: 60 s used, 15 min idle, ± 10 s, never under 50 s", () => {
  const p = new Pace();
  assert.equal(p.next(true, 0, 0), EVERY);
  assert.equal(p.next(false, 0, 0), IDLE_EVERY);
  assert.equal(p.next(true, 1, 0), EVERY + JITTER);
  assert.equal(p.next(true, -1, 0), EVERY - JITTER);
  assert.equal(p.next(true, -5, 0), EVERY - JITTER);
});

test("pace: errors double up to 15 min, Retry-After and the slow hint hold at least that long, ok resets", () => {
  const p = new Pace();
  p.failed(0, 0); assert.equal(p.next(true, 0, 0), 60);
  p.failed(0, 0); assert.equal(p.next(true, 0, 0), 120);
  p.failed(0, 0); assert.equal(p.next(true, 0, 0), 240);
  for (let i = 0; i < 10; i++) p.failed(0, 0);
  assert.equal(p.next(true, 0, 0), MAX_BACKOFF);
  p.ok(0, 0); assert.equal(p.next(true, 0, 0), 60);
  p.failed(600, 0); assert.equal(p.next(true, 0, 0), 600);   // Retry-After over the doubling
  p.ok(900, 0); assert.equal(p.next(true, 0, 0), 900);       // every (vault-langsam): at least 15 min
  assert.equal(p.next(true, 0, 850), 60);                    // … counted from when it came
});

test("wants: the vault only on a change, never while closed; the mailbox while parcels wait", () => {
  const same = { vault_version: 7, box_n: 0, guard: { set: true }, guard_request: null };
  const mine = { version: 7, guard: { set: true, request: null }, sync: true, mail: true };
  assert.deepEqual(wants(same, mine), { sync: false, mail: false });
  assert.equal(wants({ ...same, vault_version: 8 }, mine).sync, true);
  assert.equal(wants({ ...same, deleted: 123 }, mine).sync, true);
  assert.equal(wants({ ...same, guard: null }, mine).sync, true);
  assert.equal(wants({ ...same, guard_request: { since: 1, until: 2, n: 1 } }, mine).sync, true);
  assert.equal(wants({ ...same, vault_version: 8, closed: true }, mine).sync, false);
  assert.equal(wants({ ...same, vault_version: 8 }, { ...mine, sync: false }).sync, false);   // off / not Full Orbit
  assert.equal(wants({ ...same, box_n: 2 }, mine).mail, true);
  assert.equal(wants({ ...same, box_n: 2 }, { ...mine, mail: false }).mail, false);
  assert.equal(wants(null, mine).sync, true);   // no answer read: version 0 ≠ 7 – but only ever called with an answer
  assert.equal(seconds("30"), 30); assert.equal(seconds(undefined), 0); assert.equal(seconds(-4), 0);
});

// a fake clock for the Takt (as in synctakt.test.js)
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
  w.takt = () => new Takt(async () => { w.runs.push(t); return {}; }, w);
  return w;
}

test("Takt quiet: no own steps any more – open, own change (20 s) and the kick still go", async () => {
  const w = world(), k = w.takt();
  k.quiet(true);
  k.start();
  await w.advance(10);
  assert.equal(w.runs.length, 1, "open");
  await w.advance(VISIBLE * 5);
  assert.equal(w.runs.length, 1, "no 3-min step while quiet");
  k.changed();
  await w.advance(AFTER_CHANGE + 10);
  assert.equal(w.runs.length, 2, "own change after 20 s");
  k.kick();
  await w.advance(10);
  assert.equal(w.runs.length, 3, "the kick (the poll saw a change)");
  k.quiet(false);
  await w.advance(VISIBLE + 10);
  assert.equal(w.runs.length, 4, "back to the old steps (no /v1/poll)");
});

test("Takt hiding: own unsent changes go at once when the page hides – nothing without a change", async () => {
  const w = world(), k = w.takt();
  k.start();
  await w.advance(10);
  assert.equal(w.runs.length, 1);
  assert.equal(k.hiding(), null, "no change waiting: nothing");
  k.changed();
  const done = k.hiding();
  k.show(false);
  await done;
  assert.equal(w.runs.length, 2, "the change went out right away");
  await w.advance(VISIBLE * 3);
  assert.equal(w.runs.length, 2, "hidden: nothing more");
});
