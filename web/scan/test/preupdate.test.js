// 0.9.15 d (Oliver 10.12.2026, PC = web: tests/test_preupdate.py): the copy before an update – made at the first start
// of a new version with a checksum per database, the line after errors in the first starts, going back only after the
// checksums, the state now saved first, an error halfway puts it back. The browser side: tools/web-tests/preupdate.mjs.
//     node --test web/scan/test/preupdate.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as P from "../logic/preupdate.js";

const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8").replace(/\r\n/g, "\n");
const clone = x => structuredClone(x);
const MAIN = "bc-web", ASIDE = "bc-web-aside";
const doc = (g, c, k, more = {}) => ({ g, c, _k: k, _t: 1, ...more });
const mainDump = docs => ({ version: 1, stores: { docs: { keyPath: ["g", "c", "_k"], autoIncrement: false,
  indexes: [{ name: "gc", keyPath: ["g", "c"], unique: false, multiEntry: false }], rows: docs.map(d => [[d.g, d.c, d._k], d]) } } });
const asideDump = recs => ({ version: 1, stores: { aside: { keyPath: null, autoIncrement: false, indexes: [], rows: recs } } });

// the io of store.preIo() in memory
function memIo(dbs) {
  const io = {
    dbs: [MAIN, ASIDE], main: MAIN, db: dbs, copy: null, meta0: null, calls: [], failOn: null, flip: null,
    async dump(n) { return io.db[n] ? clone(io.db[n]) : null; },
    async replace(n, d) { io.calls.push("replace " + n); if (io.failOn === n) throw new Error("disk full"); if (d) io.db[n] = clone(d); else delete io.db[n]; },
    async putCopy(meta, rec) { io.meta0 = clone(meta); io.copy = clone(rec); if (io.flip) io.flip(io.copy); },
    async getCopy() { return io.copy ? clone(io.copy) : null; },
    async meta() { return io.meta0 ? clone(io.meta0) : null; },
    async dropCopy() { io.calls.push("drop"); io.copy = null; io.meta0 = null; },
    async hasData() { return (io.db[MAIN]?.stores.docs.rows || []).some(([, v]) => !(v.g === "*" && v.c === "settings")); },
    async aside30() { io.calls.push("aside30"); if (io.asideFails) throw new Error("no room"); },
  };
  return io;
}
const rowsOf = (io, n = MAIN) => io.db[n].stores[Object.keys(io.db[n].stores)[0]].rows.map(([, v]) => v);
const keysOf = (io, n = MAIN) => rowsOf(io, n).map(v => `${v.g}|${v.c}|${v._k}`).sort();

// ---------- a) when a copy is made ----------
test("the first start of a new version makes the copy; the same version again does not", () => {
  let r = P.decide({ version: "0.9.14.110", starts: 5, copy: 1 }, "0.9.14.111", false);
  assert.deepEqual(r.copy, { from: "0.9.14.110", to: "0.9.14.111" });
  assert.equal(r.st.version, "0.9.14.111"); assert.equal(r.st.starts, 1); assert.equal(r.st.from, "0.9.14.110");
  r = P.decide(r.st, "0.9.14.111", false);
  assert.equal(r.copy, null); assert.equal(r.st.starts, 2);
});
test("every change counts, also back to an older version (PC: the same)", () => {
  assert.deepEqual(P.decide({ version: "0.9.15.3" }, "0.9.15.2", false).copy, { from: "0.9.15.3", to: "0.9.15.2" });
});
test("a new installation: nothing to go back to; with data but no state (an update from before this): a copy from „“", () => {
  assert.equal(P.decide({}, "0.9.15.1", false).copy, null);
  assert.deepEqual(P.decide({}, "0.9.15.1", true).copy, { from: "", to: "0.9.15.1" });
});
test("a work state (no number) never makes a copy and never writes a state", () => {
  assert.equal(P.decide({ version: "0.9.15.1" }, "", true).skip, true);
});

// ---------- b) the line after errors in the first starts ----------
const after = (run, starts = 1, extra = {}) => ({ version: "v2", from: "v1", starts, copy: 77, run: { version: "v2", errors: 0, hung: false, ...run }, ...extra });
test("a run with an error in the first 3 starts brings the line at the next start; so does a start that hung", () => {
  assert.equal(P.decide(after({ errors: 1 }), "v2").st.offer, true);
  assert.equal(P.decide(after({ hung: true }, 3), "v2").st.offer, true);
});
test("no line: a clean run, after the 3rd start, without a copy, after going back", () => {
  assert.equal(P.decide(after({}), "v2").st.offer, undefined);
  assert.equal(P.decide(after({ errors: 2 }, 4), "v2").st.offer, undefined);
  assert.equal(P.decide(after({ errors: 2 }, 1, { copy: 0 }), "v2").st.offer, undefined);
  assert.equal(P.decide(after({ errors: 2 }, 1, { done: true }), "v2").st.offer, undefined);
});
test("✕ closes it for this update – a new error in the first starts brings it back (PC: the same)", () => {
  const st = P.decide(after({ errors: 1 }, 2, { offer: true, closed: true }), "v2").st;
  assert.equal(st.offer, true); assert.equal(st.closed, undefined);
  assert.equal(P.due({ ...st, closed: true }, { made: 77 }), false);
  assert.equal(P.due(st, { made: 77 }), true);
  assert.equal(P.due(st, { made: 78 }), false, "another copy than the one of this update");
  assert.equal(P.due(st, null), false, "the copy is gone");
});
test("each start begins a fresh run record", () => {
  assert.deepEqual(P.decide(after({ errors: 3, hung: true }), "v2").st.run, { version: "v2", errors: 0, hung: false, booted: false });
});
test("which errors count: the app's own – not another site's script, not offline, not ResizeObserver", () => {
  const O = "https://bentcorner.app";
  assert.equal(P.counts({ type: "error", message: "x is not a function", filename: O + "/webapp/lib.js" }, O), true);
  assert.equal(P.counts({ type: "error", message: "Script error.", filename: "" }, O), false);
  assert.equal(P.counts({ type: "error", message: "boom", filename: "chrome-extension://abc/x.js" }, O), false);
  assert.equal(P.counts({ type: "error", message: "ResizeObserver loop completed with undelivered notifications." }, O), false);
  assert.equal(P.counts({ type: "unhandledrejection", reason: new TypeError("Failed to fetch") }, O), false);
  assert.equal(P.counts({ type: "unhandledrejection", reason: Object.assign(new Error("x"), { name: "AbortError" }) }, O), false);
  assert.equal(P.counts({ type: "unhandledrejection", reason: new Error("store broken") }, O), true);
});

// ---------- the copy and its checksum ----------
const start = () => memIo({
  [MAIN]: mainDump([doc("mtg", "items", "u1", { count: 1 }), doc("*", "settings", "sync_seed", { v: "OLD-ID" }), doc("*", "settings", "orbit_age", { v: "old" }),
    doc("*", "settings", "theme", { v: "dark" })]),
  [ASIDE]: asideDump([["a-1", { at: 1, file: { docs: [] } }]]),
});
test("make: every database with its SHA-256, read back and compared", async () => {
  const io = start();
  const m = await P.make(io, { from: "v1", to: "v2", now: 77 });
  assert.deepEqual(Object.keys(m.sums), [MAIN, ASIDE]);
  assert.match(m.sums[MAIN], /^[0-9a-f]{64}$/);
  assert.equal(m.sums[MAIN], await P.sha256(P.canon(io.db[MAIN])));
  assert.deepEqual(await P.check(io.copy), []);
  assert.equal(io.meta0.made, 77); assert.equal(io.meta0.from, "v1"); assert.equal(io.meta0.dbs, undefined, "the list reads no dumps");
});
test("make: nothing personal – no copy", async () => {
  const io = memIo({ [MAIN]: mainDump([doc("*", "settings", "theme", { v: 1 })]) });
  assert.equal(await P.make(io, { from: "v1", to: "v2" }), null);
  assert.equal(io.copy, null);
});
test("make: what was read back differs – the copy is thrown away (no copy that only looks good)", async () => {
  const io = start();
  io.flip = rec => { rec.dbs[MAIN].stores.docs.rows[0][1].count = 9; };
  await assert.rejects(P.make(io, { from: "v1", to: "v2" }));
  assert.ok(io.calls.includes("drop")); assert.equal(io.copy, null);
});
test("check: a changed or missing part is found", async () => {
  const io = start();
  await P.make(io, { from: "v1", to: "v2" });
  const bad = clone(io.copy); bad.dbs[ASIDE].stores.aside.rows[0][1].at = 2;
  assert.deepEqual(await P.check(bad), [ASIDE]);
  const gone = clone(io.copy); delete gone.dbs[MAIN];
  assert.deepEqual(await P.check(gone), [MAIN]);
  assert.deepEqual(await P.check(null), ["copy"]);
});

// ---------- c) going back ----------
async function updated() {
  const io = start();
  await P.make(io, { from: "v1", to: "v2" });
  // the new version changed things: a card more, another theme, a new ID and age answer, the aside state emptied
  io.db[MAIN] = mainDump([doc("mtg", "items", "u1", { count: 1 }), doc("mtg", "items", "u2", { count: 4 }),
    doc("*", "settings", "sync_seed", { v: "NEW-ID" }), doc("*", "settings", "orbit_age", { v: "new" }), doc("*", "settings", "theme", { v: "light" }),
    doc("*", "sync_ops", "op1", {})]);
  delete io.db[ASIDE];
  return io;
}
test("going back: the state now saved first (30 days), then the copy – the ID, the sync's bookkeeping and the age answer stay as now", async () => {
  const io = await updated();
  await P.goBack(io);
  assert.equal(io.calls[0], "aside30", "saved before anything changes");
  assert.deepEqual(keysOf(io), ["*|settings|orbit_age", "*|settings|sync_seed", "*|settings|theme", "*|sync_ops|op1", "mtg|items|u1"]);
  const v = k => rowsOf(io).find(d => d._k === k);
  assert.equal(v("theme").v, "dark", "the copy's settings");
  assert.equal(v("sync_seed").v, "NEW-ID"); assert.equal(v("orbit_age").v, "new");
  assert.deepEqual(io.db[ASIDE], io.copy.dbs[ASIDE], "the states set aside come back too");
});
test("going back: a damaged copy changes nothing – not even the 30-day copy is made", async () => {
  const io = await updated();
  const before = clone(io.db);
  io.copy.dbs[MAIN].stores.docs.rows.pop();
  await assert.rejects(P.goBack(io), e => e.name === "Damaged");
  assert.deepEqual(io.db, before); assert.deepEqual(io.calls, []);
});
test("going back: the state now can't be saved – nothing changed", async () => {
  const io = await updated();
  const before = clone(io.db);
  io.asideFails = true;
  await assert.rejects(P.goBack(io), /no room/);
  assert.deepEqual(io.db, before);
});
test("going back: an error halfway puts the state from before back (the silent copy)", async () => {
  const io = await updated();
  const before = clone(io.db);
  io.failOn = ASIDE;
  await assert.rejects(P.goBack(io), /disk full/);
  io.failOn = null;
  assert.deepEqual(io.db[MAIN], before[MAIN]);
  assert.equal(io.db[ASIDE], undefined);
});

// ---------- the run (localStorage) ----------
function fakeLs() { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }; }
test("atStart → booted → errors → next start offers; ✕ closes; goBackNow marks it done", async () => {
  globalThis.localStorage = fakeLs();
  const io = start();
  const S = { PRE_STATE: "bc-preupdate-t", preIo: () => io };
  let st = await P.atStart({ version: "v1", S });
  assert.equal(io.meta0.from, "", "no state yet but data (an update from before this feature): a copy from „“");
  st = P.readState("bc-preupdate-t");
  assert.equal(st.version, "v1");
  st = await P.atStart({ version: "v2", S, now: 500 });
  assert.equal(io.meta0.from, "v1"); assert.equal(st.copy, 500);
  P.booted();
  const s2 = P.readState("bc-preupdate-t"); s2.run.errors = 1; P.writeState(s2, "bc-preupdate-t");   // an error of this run
  await P.atStart({ version: "v2", S });
  assert.deepEqual(await P.offered(S), io.meta0);
  P.closeOffer(S);
  assert.equal(await P.offered(S), null);
  await P.goBackNow(S);
  assert.equal(P.readState("bc-preupdate-t").done, true);
});
test("atStart never throws: no storage, a failing copy – the start goes on", async () => {
  globalThis.localStorage = undefined;
  assert.equal(await P.atStart({ version: "v2", S: { PRE_STATE: "k", preIo: () => start() } }), null);
  globalThis.localStorage = fakeLs();
  const io = start(); io.putCopy = async () => { throw new Error("quota"); };
  P.writeState({ version: "v1" }, "k2");
  const st = await P.atStart({ version: "v2", S: { PRE_STATE: "k2", preIo: () => io } });
  assert.equal(st.copy, 0); assert.equal(st.version, "v2");
});

// ---------- wiring (source checks) ----------
test("app.js: the copy is the very first thing main() does – before a cut-off wipe is finished", () => {
  const a = src("app.js");
  const body = a.slice(a.indexOf("async function main() {"));
  assert.ok(body.indexOf("PreUpdate.atStart(") > 0 && body.indexOf("PreUpdate.atStart(") < body.indexOf("finishWipe()"));
  assert.match(a, /bootHide\?\.\(\);\n  PreUpdate\.booted\(\);/);
});
test("one copy, its own database – it goes with „Delete everything“ and when the data goes (removed)", () => {
  const s = src("store.js");
  assert.match(s, /const PRE = "bc-web-preupdate" \+ NS;/);
  const wipe = s.slice(s.indexOf("export async function wipe("), s.indexOf("// ---------- coupling to the PC"));
  assert.match(wipe, /dropDb\(PRE, \{ wait: false \}\);/);
  const wr = s.slice(s.indexOf("export async function wipeRemoved("), s.indexOf("let wipeUnsure"));
  assert.match(wr, /dropDb\(PRE, \{ wait: false \}\);/);
  assert.match(wr, /localStorage\.removeItem\(PRE_STATE\)/);
  const backup = s.slice(s.indexOf("export async function backup("), s.indexOf("export async function restore("));
  assert.doesNotMatch(backup, /PRE/, "never in a backup file");
  assert.match(s, /makeRemovedCopy\(\{ kind: "update", keep: keepInCopy \}\)/, "the state now: a 30-day copy without codes or keys");
});
test("the service worker keeps the new start files", () => {
  const sw = src("sw.js");
  assert.ok(sw.includes('"./logic/preupdate.js"') && sw.includes('"./logic/backupplan.js"'));
});
test("the line at the top: before the expiry notice, also without the sync; no pop-up (the known notice box)", () => {
  const x = src("pages/expirynote.js");
  const show = x.slice(x.indexOf("async function show("));
  assert.ok(show.indexOf("preOffer()") < show.indexOf("if (!sync) return drop();"));
  assert.ok(show.indexOf("if (!sync) return drop();") < show.indexOf("E.noticeDue(G)"));
  assert.match(src("shell.js"), /X\.mountNotice\(S\.store\(S\.GLOBAL\), h => nav\.go\(h\), \{ sync: F\.SYNC === true \}\);/);
  assert.doesNotMatch(x + src("pages/preupdate-ui.js"), /confirm\(|alert\(|<dialog/);
});
test("the same words as the PC (backupui.UPDATE_* / UNDO_ASK, locales/de.py of desk-preupdate)", () => {
  const PC = [["Go back to before the update?", "Zurück zum Stand vor dem Update?"], ["Go back", "Zurückholen"],
    ["Before the update", "Vor dem Update"], ["Copy from {when} · {old} → {new}", "Kopie vom {when} · {old} → {new}"],
    ["Your current state is saved first. Bent°Corner restarts afterwards.", "Dein jetziger Stand wird vorher gesichert. Bent°Corner startet danach neu."],
    ["The copy from before the update is damaged – nothing was changed.", "Die Kopie vor dem Update ist beschädigt – nichts wurde geändert."],
    ["The data couldn't be restored – your current state is back.", "Die Daten konnten nicht zurückgeholt werden – dein aktueller Stand ist wieder da."],
    ["Bring back the state from before you went back to before the update? Your current state is saved first. Bent°Corner restarts afterwards.",
     "Den Stand zurückholen, den du vor dem Zurückholen hattest? Dein jetziger Stand wird vorher gesichert. Bent°Corner startet danach neu."]];
  const all = src("pages/expirynote.js") + src("pages/preupdate-ui.js") + src("pages/removed-ui.js");
  for (const [en, de] of PC) { assert.ok(all.includes(`"${en}"`), en); assert.ok(all.includes(`"${de}"`), de); }
});
test("Settings › Data: the copy before the update and, right below it, the state „Go back“ set aside – not under „removal“", () => {
  const s = src("pages/settings.js");
  assert.match(s, /<div class="st-preupdate"><\/div><div class="st-preback"><\/div>/);
  assert.match(s, /RU\.html\(preBackUi, \{ kind: "update" \}\)/);
  const r = src("pages/removed-ui.js");
  assert.match(r, /kind === "update" \? c\.kind === "update" : c\.kind !== "update"/);
  assert.match(r, /let h = kind === "update" \? "" : /);
});
