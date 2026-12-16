// The copy before an update (0.9.15 d, Oliver 10.12.2026 via Gordon – PC = web: system/preupdate.py, desk-preupdate).
// a) The first start of a new web version (logic/version.js VERSION – every package stamps a new one together with its
//    new SHELL line in sw.js) makes a checked copy of the app's own databases BEFORE the new code touches them – the
//    very first thing app.js main() does. Pages come network first, so this start is the first time the new code runs.
//      - one copy only (room in the browser): its own small database (store.js PRE), the next update replaces it
//      - not one of the 30-day copies, not a state set aside, never in a backup file
//      - SHA-256 per database over what was read; written, read back and compared – a copy that doesn't match is
//        thrown away (no copy is better than a copy that only looks good)
// b) Errors in the first starts: every run of the new version notes its uncaught errors (from the app's own scripts)
//    and a start that didn't finish within HANG_MS – at once, in this run (a phone that kills a hidden page sends no
//    pagehide; „the mark is still there“ alone would be no crash in the web). A run that had any, in the first
//    FIRST_STARTS starts of the new version, brings at the next start ONE line at the top (pages/expirynote.js, no
//    pop-up, ✕): „Go back to before the update?“ [Go back]. Nothing without the question.
// c) Going back: the checksums first (damaged: nothing is changed, the line says so), then the state now as a 30-day
//    copy (Settings › Data, like signing out) and in memory for an error halfway (then put back), then the copy goes in
//    – the main database in one transaction – and the page loads anew. The ID, the sync's bookkeeping and the age
//    answer stay as they are now (PC: sync/ isn't touched, the age answer stays the current one).
// The state lives in localStorage (bc-preupdate…) – private mode or blocked storage: nothing happens, the start goes on.
import { isIdentity, deviceOnly } from "./backupplan.js";

export const FIRST_STARTS = 3;   // PC: preupdate.FIRST_STARTS
export const HANG_MS = 30000;    // a start that isn't through by then counts as an error of this run

export class Damaged extends Error { constructor(m) { super(m); this.name = "Damaged"; } }

// ---------- the checksum ----------
export const canon = x => JSON.stringify(x ?? null);
export async function sha256(text) {
  const buf = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}
// -> the database names whose dump is missing or differs from its checksum ([] = all fine; ["copy"]: none readable)
export async function check(rec) {
  if (!rec || !rec.sums || typeof rec.sums !== "object" || !rec.dbs || typeof rec.dbs !== "object") return ["copy"];
  const bad = [];
  for (const [n, want] of Object.entries(rec.sums)) {
    if (!(n in rec.dbs) || await sha256(canon(rec.dbs[n])) !== want) bad.push(n);
  }
  return bad;
}

// ---------- the state (pure; the caller reads and writes it) ----------
// st: {version, from, starts, copy (ms of the copy or 0), offer, closed, done, run: {version, errors, hung, booted}}
// -> {st (new), copy: {from, to} | null}. hadData: anything personal on the device (no state yet + data = an update
// from a version before this one: the copy is made, from "" – nothing to say where it came from)
export function decide(st, version, hadData) {
  st = st && typeof st === "object" ? { ...st } : {};
  if (!version) return { st, copy: null, skip: true };   // a work state (no number): nothing – never a made-up one
  const last = st.version || "";
  const prev = st.run && st.run.version === version ? st.run : null;
  let copy = null;
  if (last && last !== version || !last && hadData) {   // the first start of a new version: the copy, before anything
    copy = { from: last, to: version };
    st = { version, from: last, starts: 0, copy: 0 };
  } else if (!last) {   // a new installation: nothing to go back to
    st = { version, from: "", starts: 0, copy: 0 };
  } else if (prev && (prev.errors > 0 || prev.hung) && (st.starts || 0) <= FIRST_STARTS && st.copy && !st.done) {
    st.offer = true;
    delete st.closed;
  }
  st.starts = (st.starts || 0) + 1;
  st.run = { version, errors: 0, hung: false, booted: false };
  return { st, copy };
}
// the line is due: errors in the first starts, not closed, not gone back yet, and the copy is still there (meta)
export const due = (st, meta) => !!(st && st.offer && !st.closed && !st.done && meta && st.copy && meta.made === st.copy);

// which errors count (this run of the new version): only the app's own – not another site's script („Script error.“,
// a browser add-on), not the ResizeObserver note, not a lost connection or a stopped request (offline is no crash)
const QUIET = /ResizeObserver loop|Failed to fetch|NetworkError|Load failed|network error|The operation was aborted/i;
const QUIET_NAMES = new Set(["AbortError", "NetworkError", "NotAllowedError", "NotFoundError", "NotReadableError", "OverconstrainedError", "QuotaExceededError"]);
export function counts(e, origin = globalThis.location?.origin || "") {
  if (!e) return false;
  if (e.type === "unhandledrejection") {
    const r = e.reason;
    if (r && QUIET_NAMES.has(r.name)) return false;
    return !QUIET.test(String(r && (r.message || r) || ""));
  }
  const msg = String(e.message || "");
  if (!msg || msg === "Script error." || QUIET.test(msg)) return false;
  const f = String(e.filename || "");
  return !f || !origin || f.startsWith(origin);
}

// ---------- the copy (io: store.js preIo() – the tests give a stand-in) ----------
//   io.dbs                     the databases that go into it (the main one first)
//   io.main                    the main one's name (its ID, sync bookkeeping and age answer stay as they are now)
//   io.dump(name)              -> {version, stores: {name: {keyPath, …, rows: [[key, value]]}}} or null
//   io.replace(name, dump)     the database becomes exactly this (null: emptied); one transaction
//   io.putCopy(meta, rec)      one copy: replaces the one before;  io.getCopy() -> rec | null;  io.meta() -> meta | null
//   io.dropCopy()              io.hasData() -> bool;  io.aside30() the 30-day copy of the state now (throws: nothing done)
export async function make(io, { from, to, now = Date.now() }) {
  if (!(await io.hasData())) return null;
  const dbs = {}, sums = {};
  for (const n of io.dbs) {
    const d = await io.dump(n);
    if (!d) continue;
    dbs[n] = d;
    sums[n] = await sha256(canon(d));
  }
  const meta = { v: 1, from: String(from || ""), to: String(to), made: now, sums };
  await io.putCopy(meta, { ...meta, dbs });
  const back = await io.getCopy();   // read back: the copy is what was read
  if ((await check(back)).length || Object.keys(back.sums).length !== Object.keys(sums).length) {
    await io.dropCopy().catch(() => {});
    throw new Error("the copy before the update differs from what was read");
  }
  return meta;
}

// what stays as it is now in the main database: who this device is (ID, mailbox, sync bookkeeping) and its own answers
export const keepsNow = v => !!v && (isIdentity(v) || deviceOnly(v));
// the main database's target: the copy without what stays, plus what stays from now (pure)
export function mainTarget(copy, now) {
  if (!copy) return now;
  const out = { ...copy, stores: {} };
  for (const [sn, sh] of Object.entries(copy.stores || {})) {
    const nowRows = (now?.stores?.[sn]?.rows || []).filter(([, v]) => keepsNow(v));
    out.stores[sn] = { ...sh, rows: [...sh.rows.filter(([, v]) => !keepsNow(v)), ...nowRows] };
  }
  return out;
}

// -> nothing (the caller loads the page anew). Damaged: nothing changed. Any other error: the state from before is back.
export async function goBack(io) {
  const rec = await io.getCopy();
  const bad = await check(rec);
  if (bad.length) throw new Damaged(bad.join(", "));
  await io.aside30();   // the state now as a 30-day copy (Settings › Data) – throws: nothing changed
  const now = {};
  for (const n of io.dbs) now[n] = await io.dump(n);   // the silent copy for an error halfway
  const done = [];
  try {
    for (const n of io.dbs) {
      done.push(n);
      await io.replace(n, n === io.main ? mainTarget(rec.dbs[n] || null, now[n]) : rec.dbs[n] || null);
    }
  } catch (e) {
    for (const n of done) { try { await io.replace(n, now[n]); } catch (e2) { console.error("put back:", e2); } }
    throw e;
  }
}

// ---------- this run (app.js: atStart first in main(), booted() when the library is drawn) ----------
// S: store.js (preIo, PRE_STATE) – handed in, so this file stays loadable in the tests without a browser
let KEY = "bc-preupdate", hangTimer = null, watching = false;
const ls = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
export function readState(key = KEY) {
  try { const v = JSON.parse(ls()?.getItem(key) || "null"); return v && typeof v === "object" ? v : {}; } catch (e) { return {}; }
}
export function writeState(st, key = KEY) {
  try { const s = ls(); if (!s) return false; s.setItem(key, JSON.stringify(st)); return s.getItem(key) != null; } catch (e) { return false; }
}
// -> the state of this start, or null (a work state, no storage). Never throws: a copy that fails is noted, the start goes on
export async function atStart({ version, S, now = Date.now() }) {
  try {
    KEY = S.PRE_STATE || KEY;
    if (!version || !ls()) return null;
    const old = readState();
    const io = S.preIo();
    const hadData = old.version ? false : await io.hasData().catch(() => false);   // only asked without a state (it reads every document)
    const { st, copy } = decide(old, version, hadData);
    if (copy) {
      try { const m = await make(io, { ...copy, now }); st.copy = m ? m.made : 0; }
      catch (e) { console.error("copy before the update:", e); st.copy = 0; }
    }
    if (!writeState(st)) return null;
    watch(version);
    return st;
  } catch (e) { console.error("before the update:", e); return null; }
}
function bump(version, fn) {
  const st = readState();
  if (!st.run || st.run.version !== version) return;
  fn(st.run);
  writeState(st);
}
function watch(version) {
  if (watching || typeof addEventListener !== "function") return;
  watching = true;
  addEventListener("error", e => { if (counts(e)) bump(version, r => { r.errors = (r.errors || 0) + 1; }); });
  addEventListener("unhandledrejection", e => { if (counts(e)) bump(version, r => { r.errors = (r.errors || 0) + 1; }); });
  hangTimer = setTimeout(() => bump(version, r => { if (!r.booted) r.hung = true; }), HANG_MS);
}
// the start is through (the library is drawn)
export function booted() {
  clearTimeout(hangTimer);
  const st = readState();
  if (st.run && !st.run.booted) { st.run.booted = true; writeState(st); }
}
// the copy's line for Settings › Data and the notice: its meta ({from, to, made}) or null
export async function copyMeta(S) { try { return await S.preIo().meta(); } catch (e) { return null; } }
// the notice at the top is due -> the copy's meta or null
export async function offered(S) {
  const st = readState(S.PRE_STATE || KEY);
  if (!st.offer || st.closed || st.done) return null;
  const meta = await copyMeta(S);
  return due(st, meta) ? meta : null;
}
// ✕ on the line: gone for this update (the copy stays in Settings › Data)
export function closeOffer(S) {
  const key = S?.PRE_STATE || KEY, st = readState(key);
  st.closed = true;
  writeState(st, key);
}
// the answer to the question: back, then the caller loads the page anew. Damaged / other errors: thrown (nothing changed)
export async function goBackNow(S) {
  await goBack(S.preIo());
  const key = S.PRE_STATE || KEY, st = readState(key);
  st.done = true; st.offer = false;
  writeState(st, key);
}
