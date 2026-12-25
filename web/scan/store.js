// Bent°Corner Web – the phone's storage (IndexedDB). One object store "docs", keyed [game, coll, key] – key = the
// object's "uid" when it has one (the desktop's items: their "id" is the card), else its "id": every page keeps
// its collections there (PAGES.md), the backup file and later the sync carry all of it the same way. Games apart:
// store(game) only sees that game, store("*") the things across games (profile, friends, settings).
// Moved in once from localStorage (the library before the foundation) – checked, the old copy stays as a fallback.
// Undo (logic/undo.js, the desktop's system/undo.py): before a write to the personal data the old document is read in
// the same transaction and reported (undo.note); undo writes the old state back through write() below, quietly.
import * as Undo from "./logic/undo.js";
import { ownOnly, restorable, ticketsOf, withoutTicket } from "./logic/aside.js";   // never a friend's shared data aside (legal 07.11.)
import { SUFFIX } from "./logic/synclogs.js";
import * as Hooks from "./logic/testhooks.js";
const Q = Hooks.query();   // ?fresh only on localhost (review H3-5)
const NS = Q.get("fresh") ? `-test-${Q.get("fresh")}` : "";
const DB = "bc-web" + NS;
const FORMAT = "bentcorner-web-backup";
export const GLOBAL = "*";

let dbp = null;
function db() {
  if (dbp) return dbp;
  const p = dbp = new Promise((ok, no) => {
    const r = indexedDB.open(DB, 1);
    // an open waits without any event while a delete of the same name hangs (L4b): after a few seconds the page says why
    const slow = setTimeout(() => waitOn("open"), OPEN_WAIT_MS);
    const settle = () => { clearTimeout(slow); waitOff("open"); };
    r.onupgradeneeded = () => {
      const s = r.result.createObjectStore("docs", { keyPath: ["g", "c", "_k"] });
      s.createIndex("gc", ["g", "c"]);
    };
    r.onsuccess = () => {
      settle();
      // a newer page wants to upgrade, or a delete wants the name (this or another tab, L4b): let go – the next use opens again
      r.result.onversionchange = () => { r.result.close(); if (dbp === p) dbp = null; };
      ok(r.result);
    };
    r.onerror = () => { settle(); no(r.error); };
    r.onblocked = () => { settle(); no(new Error("storage blocked by another tab")); };
  });
  return p;
}

// ---------- deleting a database for real (L4b, lead 12.12.2026) ----------
// A delete that another connection still holds fires „blocked“ and stays queued: every later open of that name waits
// behind it without a word, after a reload too. Taking „blocked“ for „done“ (as before) left the page empty and hanging.
// Now only success counts. Every connection of the app lets go on „versionchange“ (the browser's own message to all
// tabs – also the lab and helper pages, which don't load this file); while one still holds, the page shows the
// „another tab“ line (onDbWait → app.js) until the delete is through.
//   wait: true only for the database itself and the device keys – the start waits for them. The small side databases
//   (set aside, removed copy, lab photos, helper videos) never hold anything up: not awaited, noted, tried again at the
//   next start (retryDrops) – a rest that hangs must not turn into a new hang.
export const OPEN_WAIT_MS = 5000;
const waits = new Set(), waitFns = new Set();
const waitSay = () => { for (const fn of waitFns) { try { fn(waits.size > 0); } catch (e) { console.error(e); } } };
function waitOn(key) { if (!waits.has(key)) { waits.add(key); waitSay(); } }
function waitOff(key) { if (waits.delete(key)) waitSay(); }
// the page's hook: fn(true) while a delete or the start's open hangs, fn(false) once it is through
export function onDbWait(fn) { waitFns.add(fn); if (waits.size) fn(true); return () => waitFns.delete(fn); }
const PEND = "bc-drop-later" + NS;
const later = () => { try { return JSON.parse(localStorage.getItem(PEND) || "[]"); } catch (e) { return []; } };
function noteLater(name, on) {
  try {
    const s = new Set(later());
    if (on) s.add(name); else s.delete(name);
    if (s.size) localStorage.setItem(PEND, JSON.stringify([...s])); else localStorage.removeItem(PEND);
  } catch (e) { /* private mode: tried again only if it comes up again */ }
}
export function dropDb(name, { wait = true } = {}) {
  if (!wait) noteLater(name, true);
  const done = new Promise((ok, no) => {
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = () => { if (wait) waitOff("drop:" + name); else noteLater(name, false); ok(); };
    r.onerror = () => { if (wait) waitOff("drop:" + name); no(r.error || new Error("could not delete " + name)); };
    r.onblocked = () => { if (wait) waitOn("drop:" + name); else console.warn("delete held by another tab, later:", name); };
  });
  if (wait) return done;
  done.catch(e => console.warn(e));
  return Promise.resolve();
}
// at the start: the side databases whose delete didn't get through last time – once more, not awaited
export function retryDrops() { for (const n of later()) dropDb(n, { wait: false }); }

async function run(mode, fn) {
  const d = await db();
  return new Promise((ok, no) => {
    const tx = d.transaction("docs", mode);
    let out;
    Promise.resolve(fn(tx.objectStore("docs"))).then(v => { out = v; });
    tx.oncomplete = () => ok(out);
    tx.onerror = () => no(tx.error);
    tx.onabort = () => no(tx.error || new Error("aborted"));
  });
}
const req = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
// g, c: where it lies; _t: when it was last changed (the store's own – a page's "t" stays the page's)
const strip = d => { if (!d) return null; const { g, c, _k, ...o } = d; return o; };
const keyOf = o => o.uid != null && o.uid !== "" ? String(o.uid) : o.id != null && o.id !== "" ? String(o.id) : null;

// ---------- change listeners (this page; other tabs of the app through a BroadcastChannel) ----------
const listeners = new Map();   // "game|coll" -> Set(fn)
const bc = "BroadcastChannel" in globalThis ? new BroadcastChannel(DB) : null;
function changed(g, c, remote = false) {
  for (const fn of listeners.get(`${g}|${c}`) || []) { try { fn(); } catch (e) { console.error(e); } }
  if (!remote) bc?.postMessage({ g, c });
}
if (bc) bc.onmessage = e => changed(e.data.g, e.data.c, true);

// ---------- undo: the old document before a write; writing back ----------
const undoKey = (g, c, k) => `${g}|${c}|${k}`;
async function noteOld(s, g, c, keys) {
  if (!Undo.watches(c)) return;
  for (const k of keys) {
    const old = await req(s.get([g, c, k]));
    Undo.note(undoKey(g, c, k), old ? strip(old) : null, Undo.labelOf(c, k));
  }
}
// ---------- the sync's recorder (SYNC-PLAN §3, W1) – behind the switch, off by default ----------
// {id: "sync_on", v: true} in "*"/settings turns it on (setSync; the Orbit page later). Off: logic/synclog.js is never
// loaded and nothing is recorded. On: every write the sync watches (decks, lists/wishlist/binders, friends, the profile
// and friend notes/folders) reads the old document in its transaction, and the ops of the difference go to
// "*"/sync_ops in the SAME transaction, with the clock ("*"/settings sync_clock) – the vault client (W2) sends them.
// Not recorded: restore()/moveIn()/wipe() (a backup brought in is a snap – SYNC-PLAN §4, W2).
let syncp = null;
function sync() { return syncp ||= syncInit().catch(e => { console.error(e); return null; }); }
async function syncInit() {
  const on = await run("readonly", s => req(s.get([GLOBAL, "settings", "sync_on"])));
  SUFFIX[0] = "";   // new logs carry this device's id only while the sync is on (SYNC-LOGS §2)
  if (on?.v !== true) return null;
  const L = await import("./logic/synclog.js");
  let dev = null;
  await run("readwrite", async s => {   // this installation's device id, made once
    dev = L.deviceOf(strip(await req(s.get([GLOBAL, "settings", "sync_dev"]))));
    if (dev) return;
    const r = L.withDevice();
    dev = r.v;
    await req(s.put({ ...r, _k: r.id, _t: Date.now(), g: GLOBAL, c: "settings" }));
  });
  SUFFIX[0] = "_" + dev;
  return { L, dev };
}
// in the write's transaction, before it: the old documents of what the sync watches (null: nothing)
async function syncOld(s, rec, g, c, keys) {
  if (!rec) return null;
  const ks = keys.filter(k => rec.L.watches(g, c, k));
  if (!ks.length) return null;
  const old = new Map();
  for (const k of ks) old.set(k, strip(await req(s.get([g, c, k]))));
  return old;
}
// after it, same transaction: the ops and the clock (now: key -> the new document, missing = deleted)
async function syncWrite(s, rec, g, c, old, now) {
  if (!old) return;
  // not seeded yet (switched on, the first exchange still to come): nothing recorded – the seed reads the documents as
  // they are then, in one transaction with this flag, so no change is lost and none counted twice
  if ((await req(s.get([GLOBAL, "settings", "sync_seeded"])))?.v !== true) return;
  const clock = strip(await req(s.get([GLOBAL, "settings", "sync_clock"])));
  const r = rec.L.recordWrite(rec.dev, clock, g, c, [...old].map(([k, o]) => [k, o, now.get(k) ?? null]));
  if (!r) return;
  const t = Date.now();
  for (const d of r.put) s.put({ ...d, _k: d.id, _t: t, g: GLOBAL, c: rec.L.OPS });
  await req(s.put({ ...r.clock, _k: r.clock.id, _t: t, g: GLOBAL, c: "settings" }));
  if (r.put.length && typeof dispatchEvent === "function") setTimeout(() => dispatchEvent(new Event("bc-syncop")));   // the Takt (logic/syncrunner.js)
}
// the switch (W3's Orbit page): true -> recording from the next write on; returns whether it is on
export async function setSync(on) {
  const was = (await store(GLOBAL).get("settings", "sync_on"))?.v === true;
  if (on && !was) await store(GLOBAL).put("settings", { id: "sync_seeded", v: false });   // the first exchange seeds
  await store(GLOBAL).put("settings", { id: "sync_on", v: !!on });
  syncp = null;
  return !!(await sync());
}
// at start (logic/syncrunner.js): the switch read once – new log ids get the device suffix from the first one on
export const syncReady = async () => !!(await sync());
// the first exchange after switching on (logic/sync.js, after it fetched the vault): everything already here becomes
// "created" ops – only the entries the vault (state) doesn't know (performance's seed_ops: a deck card both devices
// have is not counted twice). One transaction with the flag that starts the recording. -> the number of ops
export async function syncSeedFrom(state) {
  const rec = await sync();
  if (!rec) return 0;
  let n = 0;
  // loaded here, before the transaction (an import inside would end it) – not at start (the service worker's start files)
  const { joinedProfile } = await import("./logic/friends.js");
  await run("readwrite", async s => {
    if ((await req(s.get([GLOBAL, "settings", "sync_seeded"])))?.v === true) return;
    const groups = new Map();   // "g|c" -> [[key, doc]]
    for (let d of await req(s.getAll())) {
      if (!rec.L.watches(d.g, d.c, d._k)) continue;
      // what nobody chose here never goes over the profile the others have: no back (null) or a first install's
      // Sternennacht, an empty name (lead 04.12.2026)
      if (d.g === GLOBAL && d.c === "settings" && d._k === "profile" && d.v) {
        const v = joinedProfile(d.v, state?.present("*/profile", "me") ? state.value("*/profile", "me") : null);
        if (v !== d.v) { d = { ...d, v }; s.put(d); }
      }
      const k = `${d.g}|${d.c}`;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push([d._k, strip(d)]);
    }
    let clock = strip(await req(s.get([GLOBAL, "settings", "sync_clock"])));
    const t = Date.now();
    for (const [gc, docs] of groups) {
      const i = gc.indexOf("|");
      const r = rec.L.seedWrite(rec.dev, clock, gc.slice(0, i), gc.slice(i + 1), docs, state);
      if (!r) continue;
      for (const d of r.put) s.put({ ...d, _k: d.id, _t: t, g: GLOBAL, c: rec.L.OPS });
      n += r.put.length;
      clock = r.clock;
    }
    if (clock) s.put({ ...clock, _k: clock.id, _t: t, g: GLOBAL, c: "settings" });
    await req(s.put({ id: "sync_seeded", v: true, _k: "sync_seeded", _t: t, g: GLOBAL, c: "settings" }));
  });
  return n;
}

// ---------- the collection in the sync (logic/synclogsrun.js, SYNC-LOGS §3b) ----------
// A game's logs, bookings, entries and hidden set are ONE unit: never recorded per write (no explode per scanned card) –
// a write only asks the Takt for a run soon; the exchange explodes the game against its shadow. Reading and writing
// back: one transaction each (the desktop's journal: all or nothing), a write back only if nothing changed since the
// read (else the next run). Bookkeeping in "*"/sync_meta (shadow, seeded, ready, backup) – never synced, never undone.
export const LOG_COLLS = ["sessions", "items", "hidden", "bookings"];
const META = "sync_meta";
function logsStamp(rows) {   // what the read saw: count, newest and sum of the store's own times
  let n = 0, max = 0, sum = 0;
  for (const d of rows) { n++; sum += d._t || 0; if ((d._t || 0) > max) max = d._t; }
  return `${n}|${max}|${sum}`;
}
const logsRows = async (s, g) => (await Promise.all(LOG_COLLS.map(c => req(s.index("gc").getAll([g, c]))))).flat();
export function logsIo() {
  const plain = d => { const { g, c, _k, _t, ...o } = d; return o; };
  return {
    async read(game) {
      const rows = await run("readonly", s => logsRows(s, game));
      const of = c => rows.filter(d => d.c === c).map(plain);
      return { logs: of("sessions"), bookings: of("bookings"), items: of("items"), hidden: new Set(of("hidden").map(h => h.id)),
               stamp: logsStamp(rows) };
    },
    async commit(game, puts, dels, stamp) {
      let ok = false;
      await run("readwrite", async s => {
        if (logsStamp(await logsRows(s, game)) !== stamp) return;   // changed meanwhile: nothing written
        const t = Date.now();
        for (const [c, d] of puts) s.put({ ...d, _k: keyOf(d), _t: t, g: game, c });
        for (const [c, k] of dels) s.delete([game, c, String(k)]);
        ok = true;
      });
      if (ok) {
        Undo.clear("sync");   // Ctrl+Z must not take back what came from another device
        for (const c of LOG_COLLS) changed(game, c);
      }
      return ok;
    },
    async ops(fn) {   // fn(clock) -> ops, in ONE transaction with the clock (like syncWrite)
      const rec = await sync();
      if (!rec) return 0;
      let n = 0;
      await run("readwrite", async s => {
        const clock = rec.L.clockOf(rec.dev, strip(await req(s.get([GLOBAL, "settings", "sync_clock"]))));
        const ops = fn(clock);
        const t = Date.now(), per = new Map();
        for (const o of ops) { s.put({ id: o.o, op: o, _k: o.o, _t: t, g: GLOBAL, c: rec.L.OPS }); per.set(o.c, (per.get(o.c) || 0) + 1); }
        for (const [c, k] of per) if (k > rec.L.SNAP_OPS) s.put({ id: `snap|${c}`, snap: c, _k: `snap|${c}`, _t: t, g: GLOBAL, c: rec.L.OPS });
        const cr = rec.L.withClock(clock);
        s.put({ ...cr, _k: cr.id, _t: t, g: GLOBAL, c: "settings" });
        n = ops.length;
      });
      return n;
    },
    async meta(key) { return (await store(GLOBAL).get(META, key))?.v ?? null; },
    async setMeta(key, v) { await store(GLOBAL).put(META, { id: key, v }, { fromSync: true }); },
    async backup(game, data) {   // the silent copy before the transition (once per game) – stays on this device
      await store(GLOBAL).put(META, { id: `logs_backup_data:${game}`, v: { at: Date.now(), ...data, hidden: [...data.hidden] } }, { fromSync: true });
    },
  };
}
// the games that have a collection unit here
export async function logGames() {
  const keys = await run("readonly", s => req(s.index("gc").getAllKeys()));
  return [...new Set(keys.filter(k => k[0] !== GLOBAL && LOG_COLLS.includes(k[1])).map(k => k[0]))].sort();
}
// a write to a game's logs/collection/bookings with the sync on: ask for a run soon (the exchange records the whole game)
function logsTouched(rec, g, c, opts = {}) {
  if (rec && !opts.fromSync && g !== GLOBAL && LOG_COLLS.includes(c) && typeof dispatchEvent === "function")
    setTimeout(() => dispatchEvent(new Event("bc-syncop")));
}

// undo/redo: put the document (null = delete it) and say what was there; the pages read again on the change events
Undo.configure({ write: async (key, doc) => {
  const i = key.indexOf("|"), j = key.indexOf("|", i + 1);
  const g = key.slice(0, i), c = key.slice(i + 1, j), k = key.slice(j + 1);
  let cur = null;
  const rec = await sync();
  await run("readwrite", async s => {
    const was = await req(s.get([g, c, k]));
    cur = was ? strip(was) : null;
    const old = await syncOld(s, rec, g, c, [k]);
    await req(doc === null ? s.delete([g, c, k]) : s.put({ ...doc, _k: k, _t: Date.now(), g, c }));
    return syncWrite(s, rec, g, c, old, new Map(doc === null ? [] : [[k, doc]]));
  });
  queueMicrotask(() => changed(g, c));
  return cur;
} });

// ---------- one game's view ----------
export function store(game) {
  const g = game;
  return {
    game: g,
    get: async (c, key) => strip(await run("readonly", s => req(s.get([g, c, String(key)])))),
    all: async c => (await run("readonly", s => req(s.index("gc").getAll([g, c])))).map(strip),
    keys: async c => (await run("readonly", s => req(s.index("gc").getAllKeys([g, c])))).map(k => String(k[2])),   // without reading the documents
    async each(c, fn) {
      await run("readonly", s => new Promise((ok, no) => {
        const r = s.index("gc").openCursor([g, c]);
        r.onsuccess = () => { const cur = r.result; if (!cur) return ok(); fn(strip(cur.value)); cur.continue(); };
        r.onerror = () => no(r.error);
      }));
    },
    // opts.fromSync: the sync writing another device's changes back (logic/syncapply.js) – neither recorded as own
    // ops (they would echo back) nor an undo step of this device
    async put(c, obj, opts = {}) {
      const k = obj && keyOf(obj);
      if (!k) throw new Error("store.put: uid/id missing");
      const doc = { ...obj, _k: k, _t: Date.now(), g, c };
      const rec = opts.fromSync ? null : await sync();
      await run("readwrite", async s => {
        if (!opts.fromSync) await noteOld(s, g, c, [k]);
        const old = await syncOld(s, rec, g, c, [k]);
        await req(s.put(doc));
        return syncWrite(s, rec, g, c, old, new Map([[k, strip(doc)]]));
      });
      changed(g, c);
      logsTouched(rec, g, c, opts);
      return strip(doc);
    },
    // several at once in one transaction (moving in, restoring, the library's batches)
    async putMany(c, list) {
      const now = Date.now();
      for (const o of list) if (!keyOf(o)) throw new Error("store.putMany: uid/id missing");
      const rec = await sync();
      await run("readwrite", async s => {
        await noteOld(s, g, c, list.map(keyOf));
        const old = await syncOld(s, rec, g, c, list.map(keyOf));
        await Promise.all(list.map(o => req(s.put({ ...o, _k: keyOf(o), _t: o._t || now, g, c }))));
        return syncWrite(s, rec, g, c, old, new Map(list.map(o => [keyOf(o), o])));
      });
      changed(g, c);
      logsTouched(rec, g, c);
    },
    async del(c, key, opts = {}) {
      const rec = opts.fromSync ? null : await sync();
      await run("readwrite", async s => {
        if (!opts.fromSync) await noteOld(s, g, c, [String(key)]);
        const old = await syncOld(s, rec, g, c, [String(key)]);
        await req(s.delete([g, c, String(key)]));
        return syncWrite(s, rec, g, c, old, new Map());
      });
      changed(g, c);
      logsTouched(rec, g, c, opts);
    },
    async clear(c) {
      const rec = await sync();
      await run("readwrite", async s => {
        const pks = await req(s.index("gc").getAllKeys([g, c]));
        const keys = pks.map(pk => pk[2]);
        if (Undo.watches(c)) await noteOld(s, g, c, keys);   // every document of it, before they go
        const old = await syncOld(s, rec, g, c, keys);
        await Promise.all(pks.map(pk => req(s.delete(pk))));
        return syncWrite(s, rec, g, c, old, new Map());
      });
      changed(g, c);
      logsTouched(rec, g, c);
    },
    on(c, fn) {
      const k = `${g}|${c}`;
      if (!listeners.has(k)) listeners.set(k, new Set());
      listeners.get(k).add(fn);
      return () => listeners.get(k).delete(fn);
    },
  };
}

// ---------- the backup file (Import/Export shows it; the format lives here) ----------
// { format, v: 1, created, app, docs: [{g, c, _k, _t, …}] } – everything of every game, as stored
export async function backup() {
  const { deviceOnly } = await import("./logic/backupplan.js");   // the age answer stays on the device (legal 30.11.2026)
  const docs = (await run("readonly", s => req(s.getAll()))).filter(d => !deviceOnly(d));
  return { format: FORMAT, v: 1, created: new Date().toISOString(), app: "web", count: docs.length, docs };
}

// restore: checks the file first, then puts every doc that is newer than (or missing from) the phone's – nothing is
// deleted; returns {added, updated, kept}
export async function restore(file, { withIdentity = false } = {}) {
  if (!file || file.format !== FORMAT || file.v !== 1 || !Array.isArray(file.docs)) throw new Error("not a Bent°Corner backup");
  for (const d of file.docs) {
    if (!d || typeof d.g !== "string" || typeof d.c !== "string" || typeof d._k !== "string") throw new Error("backup damaged");
  }
  // what the phone has (key -> t), then one write transaction without waiting in between (IndexedDB commits on idle)
  const have = new Map();
  let ageHere = false;   // 0.9.15 p: Full Orbit comes from a file only where this device answered the age question
  await run("readonly", s => new Promise((ok, no) => {
    const r = s.openCursor();
    r.onsuccess = () => {
      const cur = r.result;
      if (!cur) return ok();
      const k = cur.primaryKey.join("|");
      have.set(k, cur.value._t || 0);
      if (k === `${GLOBAL}|settings|orbit_age` && cur.value?.v?.ok === true) ageHere = true;
      cur.continue();
    };
    r.onerror = () => no(r.error);
  }));
  // review H2-2 (08.11.): the identity (seed, mailbox state, sync bookkeeping) only when asked for; times capped at now
  const { write, n } = (await import("./logic/backupplan.js")).plan(file, have, { withIdentity, ageHere });
  const touched = new Set(write.map(d => `${d.g}|${d.c}`));
  if (write.length) await run("readwrite", s => Promise.all(write.map(d => req(s.put(d)))));
  // bib-teilen (legal 16.12.): a file is an existing user's – a first install's untouched library default (orbit.js
  // NEW_USER_LIBRARY, marked "auto") gives way to the file's choice: on only if the file says on, else off (PC: the
  // backup's settings.json replaces the settings – missing = off). Never switched on over a choice made here.
  const g = store(GLOBAL);
  if ((await g.get("settings", "share_library_auto").catch(() => null))?.v === true) {
    const { libraryFromFile } = await import("./logic/backupplan.js");
    await g.put("settings", { id: "share_library", v: libraryFromFile(file) });
    await g.del("settings", "share_library_auto");
    touched.add(`${GLOBAL}|settings`);
  }
  Undo.clear();   // the data changed beneath the history: nothing of it fits any more
  for (const k of touched) { const [g, c] = k.split("|"); changed(g, c); }
  return n;
}

// how much each game keeps (Settings → storage)
export async function counts() {
  const out = {};
  await run("readonly", s => new Promise((ok, no) => {
    const r = s.openKeyCursor();
    r.onsuccess = () => {
      const cur = r.result;
      if (!cur) return ok();
      const [g, c] = cur.primaryKey;
      (out[g] ||= {})[c] = (out[g][c] || 0) + 1;
      cur.continue();
    };
    r.onerror = () => no(r.error);
  }));
  return out;
}

// the personal data's latest change (the backup lamp, logic/backup.js; "is this a first visit?" for #/setup): every
// document but the global settings records (Orbit level, profile, the setup step, the lamp's own records)
// -> {any: bool, newest: ms}
export async function personal() {
  let any = false, newest = 0;
  await run("readonly", s => new Promise((ok, no) => {
    const r = s.openCursor();
    r.onsuccess = () => {
      const cur = r.result;
      if (!cur) return ok();
      const [g, c] = cur.primaryKey;
      if (!(g === GLOBAL && c === "settings")) { any = true; newest = Math.max(newest, cur.value._t || 0); }
      cur.continue();
    };
    r.onerror = () => no(r.error);
  }));
  return { any, newest };
}

// ---------- moving in from localStorage (the library before the foundation) ----------
// the library (lib.js, "bc-scan-lib"): Magic items, from now on in the desktop's format (collection/collection.py:
// uid, id = card id, added in seconds, cond = conditions.py key, src = None for cards not from a session).
// Written, read back, compared – only then marked as moved; the localStorage copy stays untouched (a fallback)
const CONDS = { MT: "mint", NM: "near_mint", EX: "excellent", GD: "good", LP: "light_played", PL: "played", PO: "poor" };
export async function moveIn() {
  const g = store(GLOBAL);
  const done = await g.get("settings", "moved-in");
  if (done) return done;
  let old = [];
  try { old = JSON.parse(localStorage.getItem("bc-scan-lib" + NS) || "[]"); } catch (e) { old = []; }
  const mtg = store("mtg");
  const items = old.filter(x => x && x.uid && x.id).map(x => {
    const it = { uid: x.uid, id: x.id, name: x.name, set: x.set, number: x.number, lang: x.lang || "en",
                 foil: !!x.foil, count: x.count || 1, added: (x.added || Date.now()) / 1000, src: null, img: x.img || "" };
    if (CONDS[x.cond]) it.cond = CONDS[x.cond];
    return it;
  });
  if (items.length) {
    await mtg.putMany("items", items);
    const back = await mtg.all("items");
    const have = new Map(back.map(x => [x.uid, x.count]));
    const lost = items.filter(x => have.get(x.uid) !== x.count);
    if (lost.length) throw new Error(`moving the library in lost ${lost.length} entries`);
  }
  const mark = { id: "moved-in", items: items.length, at: Date.now() };
  await g.put("settings", mark);
  return mark;
}

// "Delete everything on this device" (Settings → Storage): the database, the lab's photos, the cached files (shell, SCAN°, card data)
// and the page's own small settings – afterwards the page starts like the first time
// keepKeys: only forget.everything's offline way – its later retry still needs this device's key for /v1/forget
export async function wipe({ keepKeys = false } = {}) {
  Undo.clear();
  if (dbp) { try { (await dbp).close(); } catch (e) { /* not open */ } dbp = null; }
  await dropDb(DB);   // only success counts (L4b): a delete another tab holds shows the „another tab“ line meanwhile
  dropDb(ASIDE, { wait: false });   // the state set aside when coupling (it is this device's data too)
  dropDb(PRE, { wait: false });   // the copy before an update (0.9.15 d) – this device's data too
  if (!NS) {   // a test page (?fresh=) only takes its own database
    dropDb("bc-lab", { wait: false });   // the lab page's photos (lab.js) – they are camera pictures, they go too
    dropDb("bc-helfer", { wait: false });   // the helper page's video pieces (review W1, Gordon 08.11.)
    if (!keepKeys) await dropDb("bc-devkey");   // this device's own keys (review H1-3/W1) – never left behind
    for (const k of await caches.keys().catch(() => [])) if (k.startsWith("bc-scan-")) await caches.delete(k).catch(() => {});
    try { for (const k of Object.keys(localStorage)) if (k.startsWith("bc-")) localStorage.removeItem(k); } catch (e) { /* private mode */ }
  }
}

// ---------- coupling to the PC (Sync W4, lead 06.11.2026): what syncs is replaced, set aside first ----------
// Coupling replaces this device's synced documents (decks, lists, wishlist, binders, friends, profile – what
// synclog.watches) with the PC's. Nothing is dropped silently: before, the whole database goes as one backup (backup()
// format) into its own small database; "bring back" puts the synced part of it back.
// SEVERAL set-aside states (lead/legal 07.11.2026, „verloren geht dabei nichts“): each with its date, each to view,
// bring back or delete on its own; none is ever replaced or deleted by itself (not even after 90 days). Bringing an
// older one back sets the current state aside first – no silent loss either way.
const ASIDE = "bc-web-aside" + NS;
// create = false (only looking): no database is made for it – null when there is none
function asideDb(create = true) {
  return new Promise((ok, no) => {
    const r = indexedDB.open(ASIDE, 1);
    r.onupgradeneeded = e => { if (!create && e.oldVersion === 0) r.transaction.abort(); else r.result.createObjectStore("aside"); };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };   // a delete wants it: let go (L4b)
    r.onerror = () => (create ? no(r.error) : ok(null));
  });
}
async function asideRun(mode, fn) {
  const d = await asideDb(mode === "readwrite");
  if (!d) return null;
  try {
    return await new Promise((ok, no) => {
      const tx = d.transaction("aside", mode), s = tx.objectStore("aside");
      let out;
      Promise.resolve(fn(s)).then(v => { out = v; }, no);
      tx.oncomplete = () => ok(out);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { d.close(); }
}
// the whole database now, with what the page says about it (summary; none: counted here) -> {id, at}. A new entry
// every time – the older ones stay ("last" from before 07.11. stays too: it is listed like the others)
// why (Fassung A, PC syncaside WHY): "merge" = before merging on joining – kept with the state (null: as before)
export async function setAside(summary = null, why = null) {
  const b = await backup(), at = Date.now();
  // review W2a (Gordon 08.11.): never the ID (seed, mailbox state, sync bookkeeping) in a state set aside
  const { isIdentity } = await import("./logic/backupplan.js");
  const file = { ...b, docs: ownOnly(b.docs).filter(d => !isIdentity(d)) };
  file.count = file.docs.length;
  // the line counts what is really in it (no friend data any more – a caller's count of all documents would say more)
  summary = (await import("./logic/syncpair.js")).summary(file.docs);
  let id = null;
  await asideRun("readwrite", async s => {
    id = `a-${at}`;
    for (let k = 1; await req(s.get(id)); k++) id = `a-${at}-${k}`;
    await req(s.put(why ? { at, summary, file, why } : { at, summary, file }, id));
  });
  return { id, at };
}
// -> [{id, at, summary}] newest first – without the documents (the page lists them)
export async function asides() {
  const out = await asideRun("readonly", async s => {
    const [keys, vals] = await Promise.all([req(s.getAllKeys()), req(s.getAll())]);
    return keys.map((k, i) => ({ id: String(k), at: vals[i]?.at || 0, summary: vals[i]?.summary ?? null }));
  });
  return (out || []).sort((x, y) => y.at - x.at || (x.id < y.id ? 1 : -1));
}
// -> {id, at, summary, file} of that state (no id: the newest) or null
export async function aside(id = null) {
  if (id === null) id = (await asides())[0]?.id ?? null;
  if (id === null) return null;
  const a = await asideRun("readonly", s => req(s.get(id)));
  return a ? { id, ...a } : null;
}
// the open tickets of a set-aside state – only to look at (legal 07.11.; library's view) – and deleting one of them
export async function asideTickets(id) {
  const a = await aside(id);
  return a ? ticketsOf(a.file) : [];
}
export async function dropAsideTicket(id, ticketId) {
  if (!id || ticketId == null) return false;   // never without both: one ticket of one state
  let done = false;
  await asideRun("readwrite", async s => {
    const a = await req(s.get(id));
    if (!a?.file) return;
    const file = withoutTicket(a.file, ticketId);
    done = file.docs.length !== a.file.docs.length;
    if (done) await req(s.put({ ...a, file }, id));
  });
  return done;
}
// "Delete" one set-aside state (legal 06.11.: asked once on the page); no id: all of them (the small database goes)
export async function dropAside(id = null) {
  if (id !== null) {
    await asideRun("readwrite", s => req(s.delete(id)));
    if ((await asides()).length) return;
  }
  await dropDb(ASIDE, { wait: false });
}
// every document watches(g, c, k) says the sync carries – deleted quietly (no ops, no undo step); -> how many
export async function dropSynced(watches) {
  const gone = [], touched = new Set();
  await run("readwrite", s => new Promise((ok, no) => {
    const r = s.openCursor();
    r.onsuccess = () => {
      const cur = r.result;
      if (!cur) return ok();
      const [g, c, k] = cur.primaryKey;
      if (watches(g, c, k)) { gone.push(cur.primaryKey); touched.add(`${g}|${c}`); cur.delete(); }
      cur.continue();
    };
    r.onerror = () => no(r.error);
  }));
  Undo.clear();
  for (const k of touched) { const [g, c] = k.split("|"); changed(g, c); }
  return gone.length;
}
// bring a set-aside state back (id; none: the newest): the current synced documents are set aside first (no silent
// loss), then replaced by those (the rest – library, logs, settings – stays as it is); the brought-back state stays in
// the list too, until the user deletes it -> {n: how many came back, aside: the id of the state set aside now}
export async function takeBack(watched, id = null) {
  const watches = restorable(watched);   // never the mailbox state (current board keys stay)
  const a = await aside(id);
  if (!a?.file?.docs) return { n: 0, aside: null };
  const now = await setAside();   // the current state: kept, like every other
  const back = ownOnly(a.file.docs).filter(d => d && watches(d.g, d.c, d._k));   // never a friend's shared data
  // what friends share right now stays as it is (it is theirs, valid while they share it)
  const shared = (await run("readonly", s => req(s.getAll()))).filter(d => d.c === "friends" && d.source === "relay");
  await dropSynced(watches);
  const put = [...back, ...shared];
  if (put.length) await run("readwrite", s => Promise.all(put.map(d => req(s.put(d)))));
  Undo.clear();
  for (const k of new Set(back.map(d => `${d.g}|${d.c}`))) { const [g, c] = k.split("|"); changed(g, c); }
  return { n: back.length, aside: now.id };
}

// ---------- D: removed from the group -> the data here goes, a copy stays 30 days (Oliver/lead/legal 12.11.2026) ----------
// Only „this device signed out / removed while other devices stay in the group“ (logic/removal.js decides). Before the
// data goes, ONE copy of everything that goes – the database's own documents (collection, decks, lists, settings …),
// the states set aside, the lab's photos and the helper's recordings – into its own small database, never codes or keys
// (the ID, the mailbox keys, friends' shared data, the device keys: removal.keepInCopy). Each copy deletes itself after
// 30 days (removedCopies, at every look); „Bring back“ puts it back (the state here set aside first, like takeBack).
const REMOVED = "bc-web-removed" + NS;
export const REMOVED_DAYS = 30;
const OWN_DBS = NS ? [] : ["bc-lab", "bc-helfer"];   // the lab's photos, the helper's recordings (a test page: none)
const KEEP_SETTINGS = ["setup", "orbit", "orbit_age"];   // the page's own first-run steps – no content, so it doesn't start over
// an existing database or null (never makes one)
// 13.12.2026 (idgateshots, start hang): opening a missing database and aborting its creation – at EVERY start since
// finishWipe – sometimes left that name stuck after a quick reload: the next open got no event at all and the page stood
// on the loading card. So: ask the browser's list first and never open a name that isn't there; and never wait longer
// than OPEN_IF_MS (a late answer is closed again) – a side database must not hold up the start. Running out of time is
// „unknown“, never „not there“: openIf throws OpenTimeout (finishWipe then holds the box back, lead 13.12.).
export const OPEN_IF_MS = 3000;
async function exists(name) {
  if (typeof indexedDB.databases !== "function") return null;   // older browsers: unknown, open as before
  try { return (await indexedDB.databases()).some(d => d.name === name); } catch (e) { return null; }
}
async function openIf(name) {
  if (await exists(name) === false) return null;
  return new Promise((ok, no) => {
    let late = false;
    const to = setTimeout(() => { late = true; no(Object.assign(new Error("open timed out: " + name), { name: "OpenTimeout" })); }, OPEN_IF_MS);
    const r = indexedDB.open(name);
    r.onupgradeneeded = e => { if (e.oldVersion === 0) r.transaction.abort(); };
    r.onsuccess = () => {
      clearTimeout(to);
      if (late) { r.result.close(); return; }
      r.result.onversionchange = () => r.result.close();   // a delete wants it: let go (L4b)
      ok(r.result);
    };
    r.onerror = () => { clearTimeout(to); ok(null); };
  });
}
// every store of a database as it is: its shape and [key, value] pairs (photos stay Blobs) – null when there is none
async function dumpDb(name) {
  const d = await openIf(name);
  if (!d) return null;
  try {
    const out = { version: d.version, stores: {} };
    for (const sn of [...d.objectStoreNames]) {
      out.stores[sn] = await new Promise((ok, no) => {
        const tx = d.transaction(sn, "readonly"), s = tx.objectStore(sn);
        const shape = { keyPath: s.keyPath, autoIncrement: s.autoIncrement,
          indexes: [...s.indexNames].map(n => { const i = s.index(n); return { name: n, keyPath: i.keyPath, unique: i.unique, multiEntry: i.multiEntry }; }) };
        Promise.all([req(s.getAllKeys()), req(s.getAll())]).then(([k, v]) => ok({ ...shape, rows: k.map((x, i) => [x, v[i]]) }), no);
      });
    }
    return out;
  } finally { d.close(); }
}
// put a dump back (a missing database is made in its shape; one there keeps what it has, same keys are replaced)
async function loadDb(name, dump) {
  if (!dump?.stores) return;
  const d = await new Promise((ok, no) => {
    const r = indexedDB.open(name, dump.version || 1);
    r.onupgradeneeded = () => {
      for (const [sn, sh] of Object.entries(dump.stores)) {
        if (r.result.objectStoreNames.contains(sn)) continue;
        const s = r.result.createObjectStore(sn, sh.keyPath === null ? { autoIncrement: !!sh.autoIncrement } : { keyPath: sh.keyPath, autoIncrement: !!sh.autoIncrement });
        for (const i of sh.indexes || []) s.createIndex(i.name, i.keyPath, { unique: !!i.unique, multiEntry: !!i.multiEntry });
      }
    };
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };   // a delete wants it: let go (L4b)
    r.onerror = () => no(r.error);
  });
  try {
    for (const [sn, sh] of Object.entries(dump.stores)) {
      if (!d.objectStoreNames.contains(sn) || !sh.rows?.length) continue;
      await new Promise((ok, no) => {
        const tx = d.transaction(sn, "readwrite"), s = tx.objectStore(sn);
        for (const [k, v] of sh.rows) { if (sh.keyPath === null) s.put(v, k); else s.put(v); }
        tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error);
      });
    }
  } finally { d.close(); }
}
function removedDb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(REMOVED, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("copy");
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };   // a delete wants it: let go (L4b)
    r.onerror = () => no(r.error);
  });
}
async function removedRun(mode, fn) {
  const d = mode === "readonly" ? await openIf(REMOVED) : await removedDb();
  if (!d) return null;
  try {
    if (!d.objectStoreNames.contains("copy")) return null;
    return await new Promise((ok, no) => {
      const tx = d.transaction("copy", mode), s = tx.objectStore("copy");
      let out;
      Promise.resolve(fn(s)).then(v => { out = v; }, no);
      tx.oncomplete = () => ok(out);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { d.close(); }
}
// the copy before the data goes -> {id, at, until}. keep(doc) says what may go into it (removal.keepInCopy: no codes,
// no keys). Written and read back – only then may anything be deleted (throws otherwise: nothing is deleted)
// L4b part 2 (live 12.12.2026, scanner + lead): the note for the window (sync_deleted / identity_gone / removed_note) and
// „the next start is a first start“ were written only AFTER the database went – a reload in between lost both, and the
// page started half emptied without its window. Now the whole decision goes in ONE record "__wipe" next to the copy, in
// the same transaction (both or neither); it survives the delete. wipeRemoved works from it and drops it at the very end;
// a start that finds it (finishWipe) does the rest. Only what was decided goes in – a question (legal: ask first) is
// never answered by it. Never in a copy list, a backup or an export (backup() reads only the main database).
//   then: { put: [settings objects], del: [settings ids] } – written after the delete, in this order
export const WIPE_ID = "__wipe";
const LS_KEEP = ["bc-scan-lang", "bc-scan-theme"];   // the page's language and look: the window comes in the right ones
const isCopyId = k => String(k) !== WIPE_ID;
export async function makeRemovedCopy({ kind = "off", keep, now = Date.now(), then = null } = {}) {
  const b = await backup();
  const docs = b.docs.filter(d => keep(d));
  const file = { ...b, docs, count: docs.length };
  const asides = await dumpDb(ASIDE);
  const own = {};
  for (const n of OWN_DBS) { const x = await dumpDb(n); if (x) own[n] = x; }
  const summary = (await import("./logic/syncpair.js")).summary(docs);
  const at = now, until = at + REMOVED_DAYS * 86400 * 1000;
  let id = `r-${at}`;
  const keepNow = (await run("readonly", s => req(s.getAll()))).filter(d => d.g === GLOBAL && d.c === "settings" && KEEP_SETTINGS.includes(d._k));
  const ls = {};
  for (const k of LS_KEEP) { try { const v = localStorage.getItem(k); if (v != null) ls[k] = v; } catch (e) { /* private mode */ } }
  await removedRun("readwrite", async s => {
    for (let k = 1; await req(s.get(id)); k++) id = `r-${at}-${k}`;
    await req(s.put({ at, until, kind, summary, file, asides, own }, id));
    if (then) await req(s.put({ at, copy: id, keep: keepNow, ls, then: { put: then.put || [], del: then.del || [] } }, WIPE_ID));
  });
  const back = await removedRun("readonly", s => req(s.get(id)));
  if (!back || back.file?.docs?.length !== docs.length) throw new Error("the copy before removal couldn't be written");
  return { id, at, until };
}
// -> [{id, at, until, kind, summary}] newest first; copies older than 30 days are deleted right here
export async function removedCopies(now = Date.now()) {
  const all = await removedRun("readonly", async s => {
    const [keys, vals] = await Promise.all([req(s.getAllKeys()), req(s.getAll())]);
    return keys.map((k, i) => ({ id: String(k), at: vals[i]?.at || 0, until: vals[i]?.until || 0, kind: vals[i]?.kind || "off", summary: vals[i]?.summary ?? null }));
  }) || [];
  const copies = all.filter(c => isCopyId(c.id));   // the "__wipe" record is no copy (L4b)
  for (const c of copies.filter(x => !(x.until > now))) await dropRemovedCopy(c.id);
  return copies.filter(c => c.until > now).sort((x, y) => y.at - x.at);
}
// delete one copy (the last one: its small database goes)
export async function dropRemovedCopy(id) {
  if (!isCopyId(id)) return;
  await removedRun("readwrite", s => req(s.delete(id)));
  if (await removedRun("readonly", s => req(s.count()))) return;   // more copies – or a "__wipe" still to finish: it stays
  await dropDb(REMOVED, { wait: false });
}
// bring a copy back: what is here now is set aside first (nothing lost either way), then the copy's documents, its
// states set aside and its photos come back. The copy stays until it is deleted or 30 days are over -> {n}
export async function takeBackRemoved(id) {
  if (!isCopyId(id)) return { n: 0 };
  const c = await removedRun("readonly", s => req(s.get(id)));
  if (!c?.file?.docs) return { n: 0 };
  const here = await backup();
  if (here.docs.some(d => !(d.g === GLOBAL && d.c === "settings"))) await setAside();
  const docs = c.file.docs;
  if (docs.length) await run("readwrite", s => Promise.all(docs.map(d => req(s.put(d)))));
  if (c.asides) await loadDb(ASIDE, c.asides);
  for (const [n, x] of Object.entries(c.own || {})) await loadDb(n, x);
  Undo.clear();
  for (const k of new Set(docs.map(d => `${d.g}|${d.c}`))) { const [g, cc] = k.split("|"); changed(g, cc); }
  return { n: docs.length };
}
// the data here goes (after makeRemovedCopy): the database, the states set aside, the photos, the device keys – the
// cached files (shell, SCAN°, card data) and the page's small settings stay; the first-run steps too (no content)
export async function wipeRemoved() {
  // the decision written with the copy (L4b part 2) – else (an older caller) the first-run steps as they are now
  const job = await removedRun("readonly", s => req(s.get(WIPE_ID))).catch(() => null);
  const keep = job?.keep || (await run("readonly", s => req(s.getAll()))).filter(d => d.g === GLOBAL && d.c === "settings" && KEEP_SETTINGS.includes(d._k));
  Undo.clear();
  if (dbp) { try { (await dbp).close(); } catch (e) { /* not open */ } dbp = null; }
  await dropDb(DB);   // L4b: before, „blocked“ counted as done – the keep below then opened behind the hanging delete
  dropDb(ASIDE, { wait: false });
  dropDb(PRE, { wait: false });   // the copy before an update holds the data that goes (0.9.15 d)
  try { localStorage.removeItem(PRE_STATE); } catch (e) { /* private mode */ }
  for (const n of OWN_DBS) dropDb(n, { wait: false });
  if (!NS) await dropDb("bc-devkey");   // this device's keys for the group it left – never left behind
  if (keep.length) await run("readwrite", s => Promise.all(keep.map(d => req(s.put(d)))));
  if (job) {
    const G = store(GLOBAL);
    for (const o of job.then?.put || []) await G.put("settings", o);
    for (const id of job.then?.del || []) await G.del("settings", id).catch(() => {});
    for (const [k, v] of Object.entries(job.ls || {})) { try { if (localStorage.getItem(k) == null) localStorage.setItem(k, v); } catch (e) { /* private mode */ } }
    await removedRun("readwrite", s => req(s.delete(WIPE_ID)));   // the very last step: done
  }
}
// at the start, before anything reads the settings: a wipe a closed tab or a reload cut off – done now (the page that
// started meanwhile may have made a fresh database: it goes again, the kept steps and the note come from the record).
// -> true when there was one (the caller reloads its view of the settings)
// 13.12.2026 (lead): if the record can't be read in time, the start goes on, but nothing goes to the box (boxgate asks
// wipeHeld) until a later look says „no record“ or has finished the wipe – a cut-off wipe is never skipped while the
// old account syncs on. The later look tries every few seconds; finding a record it finishes it and reloads the page.
let wipeUnsure = false;
export const wipeHeld = () => wipeUnsure;
export const WIPE_RETRY_MS = 5000;
async function readWipe() { return removedRun("readonly", s => req(s.get(WIPE_ID))); }
export async function finishWipe() {
  let job;
  try { job = await readWipe(); } catch (e) {
    if (e?.name !== "OpenTimeout") return false;   // unreadable otherwise (no store, broken): as before
    wipeUnsure = true;
    console.warn("wipe record not readable in time – the box waits until it is");
    lookAgain(1);
    return false;
  }
  if (!job) return false;
  await wipeRemoved();
  return true;
}
function lookAgain(n) {
  setTimeout(async () => {
    let job;
    try { job = await readWipe(); } catch (e) {
      if (e?.name === "OpenTimeout" && n < 60) lookAgain(n + 1);   // ~5 min, then the box stays held in this start
      return;
    }
    if (!job) { wipeUnsure = false; return; }
    try { await wipeRemoved(); } catch (e) { console.error("finish wipe (later):", e); return; }
    wipeUnsure = false;
    location.reload();   // the start again, now with the note for the window in place
  }, WIPE_RETRY_MS);
}

// ---------- the copy before an update (0.9.15 d, Oliver 10.12.2026 – PC = web; the rules: logic/preupdate.js) ----------
// ONE copy of the main database and the states set aside, in its own small database: "meta" ({v, from, to, made,
// sums}) for the lists, "copy" (the same + the dumps) – both in one transaction. Not one of the 30-day copies, never
// in a backup file (backup() reads only the main database). The lab's photos and the helper's videos stay out (room in
// the browser; they are no collection data); the device keys and the 30-day copies never go in.
const PRE = "bc-web-preupdate" + NS;
export const PRE_STATE = "bc-preupdate" + NS;
function preDb() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(PRE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("copy");
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };   // a delete wants it: let go (L4b)
    r.onerror = () => no(r.error);
  });
}
async function preRun(mode, fn) {
  const d = mode === "readonly" ? await openIf(PRE) : await preDb();
  if (!d) return null;
  try {
    if (!d.objectStoreNames.contains("copy")) return null;
    return await new Promise((ok, no) => {
      const tx = d.transaction("copy", mode), s = tx.objectStore("copy");
      let out;
      Promise.resolve(fn(s)).then(v => { out = v; }, no);
      tx.oncomplete = () => ok(out);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally { d.close(); }
}
// a database becomes exactly the dump: every store emptied and filled in ONE transaction (all or nothing); a missing
// database is made in the dump's shape; null empties what is there (a missing one stays missing)
async function replaceDb(name, dump) {
  if (name === DB && dbp) { try { (await dbp).close(); } catch (e) { /* not open */ } dbp = null; }   // the next use opens again
  if (!dump?.stores) {
    const d = await openIf(name);
    if (!d) return;
    try { await fillAll(d, {}); } finally { d.close(); }
    return;
  }
  await loadDb(name, { ...dump, stores: Object.fromEntries(Object.entries(dump.stores).map(([k, v]) => [k, { ...v, rows: [] }])) });   // the shape
  const d = await new Promise((ok, no) => {
    const r = indexedDB.open(name);
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };
    r.onerror = () => no(r.error);
  });
  try { await fillAll(d, dump.stores); } finally { d.close(); }
}
function fillAll(d, stores) {
  const names = [...d.objectStoreNames];
  if (!names.length) return Promise.resolve();
  return new Promise((ok, no) => {
    const tx = d.transaction(names, "readwrite");
    for (const sn of names) {
      const s = tx.objectStore(sn), sh = stores[sn];
      s.clear();
      for (const [k, v] of sh?.rows || []) { if (s.keyPath === null) s.put(v, k); else s.put(v); }
    }
    tx.oncomplete = () => ok(); tx.onerror = tx.onabort = () => no(tx.error || new Error("aborted"));
  });
}
// the io logic/preupdate.js works with (its tests give a stand-in)
export function preIo() {
  return {
    dbs: [DB, ASIDE], main: DB,
    dump: dumpDb,
    async replace(name, dump) {
      await replaceDb(name, dump);
      if (name === DB) { Undo.clear(); syncp = null; }   // the data changed beneath the history; the page loads anew anyway
    },
    async putCopy(meta, rec) { await preRun("readwrite", async s => { await req(s.put(meta, "meta")); await req(s.put(rec, "copy")); }); },
    getCopy: () => preRun("readonly", s => req(s.get("copy"))),
    meta: () => preRun("readonly", s => req(s.get("meta"))),
    dropCopy: () => dropDb(PRE, { wait: false }),
    hasData: async () => (await personal()).any,
    async aside30() {   // the state now as a 30-day copy, like signing out (no codes, no keys – removal.keepInCopy)
      const { keepInCopy } = await import("./logic/removal.js");
      return makeRemovedCopy({ kind: "update", keep: keepInCopy });
    },
  };
}

// ask the browser to keep this page's data (installed apps usually get it)
export function persist() {
  return navigator.storage?.persist?.().catch(() => false) ?? Promise.resolve(false);
}
