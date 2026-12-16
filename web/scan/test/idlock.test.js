// S7 (performance's desk-s7-busy, lead 08.11., PC = web): an ID switch never overlaps a running job; it waits at most
// 60 s, else {kind: "sync_busy"} and nothing changed; jobs that come during the switch wait; nested jobs never hang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// a small LockManager (Web Locks semantics: FIFO, shared together, exclusive alone, a queued exclusive blocks later shared)
function fakeLocks() {
  const q = [], held = [];
  const pump = () => {
    while (q.length) {
      const r = q[0];
      const ok = r.mode === "shared" ? held.every(h => h.mode === "shared") : held.length === 0;
      if (!ok) return;
      q.shift(); held.push(r);
      Promise.resolve().then(() => r.cb()).then(r.ok, r.no).finally(() => { held.splice(held.indexOf(r), 1); pump(); });
    }
  };
  return { request(name, opts, cb) {
    return new Promise((ok, no) => {
      const r = { mode: opts.mode, cb, ok, no };
      opts.signal?.addEventListener("abort", () => { const i = q.indexOf(r); if (i >= 0) { q.splice(i, 1); no(Object.assign(new Error("aborted"), { name: "AbortError" })); } });
      q.push(r); pump();
    });
  } };
}
Object.defineProperty(globalThis, "navigator", { value: { locks: fakeLocks() }, configurable: true });
const L = await import("../logic/idlock.js");
const sleep = ms => new Promise(r => setTimeout(r, ms));

test("the switch waits for the running job; a job after the switch started waits for it; never both at once", async () => {
  const log = [];
  const j1 = L.job(async () => { log.push("job1 start"); await sleep(30); log.push("job1 end"); });
  await sleep(1);
  const sw = L.idSwitch(async () => { log.push("switch"); assert.equal(L.switching(), true); await sleep(20); log.push("switch end"); });
  await sleep(40);   // job1 done, the switch runs
  const j2 = L.job(async () => { log.push("job2"); });
  await Promise.all([j1, sw, j2]);
  assert.deepEqual(log, ["job1 start", "job1 end", "switch", "switch end", "job2"]);
  assert.equal(L.switching(), false);
});

test("a job of this tab while its other job holds the lock runs along (one lock per tab) – still before the switch", async () => {
  const log = [];
  let stop1;
  const j1 = L.job(async () => { await new Promise(r => { stop1 = r; }); log.push("job1"); });
  await sleep(1);
  const sw = L.idSwitch(async () => { log.push("switch"); });
  await sleep(1);
  const j2 = L.job(async () => { log.push("job2"); });
  await j2;
  stop1();
  await Promise.all([j1, sw, j2]);
  assert.deepEqual(log, ["job2", "job1", "switch"]);
});

test("a job running too long: sync_busy, the switch never ran", async () => {
  let ran = false, stop;
  const j = L.job(() => new Promise(r => { stop = r; }));
  await sleep(1);
  await assert.rejects(L.idSwitch(async () => { ran = true; }, { waitMs: 20 }), e => e.kind === "sync_busy");
  assert.equal(ran, false);
  stop(); await j;
});

test("nested and side-by-side jobs in one tab hold one lock and never hang behind a waiting switch", async () => {
  let stopOuter;
  const outer = L.job(async () => { await new Promise(r => { stopOuter = r; }); return L.job(async () => "inner"); });
  await sleep(1);
  const sw = L.idSwitch(async () => "switched");
  await sleep(1);
  stopOuter();
  assert.equal(await outer, "inner");
  assert.equal(await sw, "switched");
});

test("wired: the switch (removeOne – change() went, lead 10.11.), the three jobs, the 410 during a switch, the page's line", () => {
  const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");
  const rk = src("logic/rekey.js");
  assert.doesNotMatch(rk, /export async function change\(/);
  assert.match(rk, /export async function removeOne\(a\) \{ return \(await import\("\.\/idlock\.js"\)\)\.idSwitch\(/);
  assert.match(rk, /\.switching\(\)\) return null;/);
  assert.match(src("logic/syncrunner.js"), /new Takt\(\(\) => L\.job\(run\)\)/);
  assert.match(src("logic/relay.js"), /export async function poll\(a\) \{ return \(await import\("\.\/idlock\.js"\)\)\.job\(/);
  assert.match(src("logic/pollrun.js"), /\.job\(tickNow\)/);
  assert.ok(src("i18n/devices.js").includes("Deine Geräte gleichen gerade ab – es wurde nichts geändert. Versuch es in einer Minute noch einmal."));
});
