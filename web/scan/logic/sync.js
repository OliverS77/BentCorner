// Sync W2: one exchange with the vault (SYNC-PLAN §3 "Ablauf") – fetch, apply, send the own ops. The page's Takt
// (logic/synctakt.js) calls exchange(); the transport is logic/vaultnet.js, the packages logic/syncpack.js, the merge
// performance's State (logic/syncops.js). Only in Full Orbit with the switch on (store.js setSync) – never otherwise.
//
// Kept in store("*") (all local, never recorded – not in synclog's GLOBAL):
//   settings  sync_seed {v}   the identity whose vault this is (made on opt-in or brought by pairing, W3/W4)
//             sync_ver {v}    the vault version this device has read up to
//   sync_state "state"        the State: {kinds, top, base, ids} – everything applied so far (own and foreign)
//   sync_ops                  the own ops not sent yet ({id, op}) and snap markers ({id: "snap|…"}) – store.js writes them
//
// seedNow (store.js syncSeedFrom): called with the State after fetching – the first exchange after switching on seeds.
// logsNow / logsBack (store.js + logic/synclogsrun.js): the collection per game – ops before sending, written back at
// the end (the logs are one unit per game, not recorded per write).
// storeOf (store.js store): the changed kinds are written back into this device's documents afterwards
// (logic/syncapply.js around performance's implode) – the own ops written meanwhile are put onto the State first, so
// a change made during the exchange is never overwritten. Not here yet: healing (§3.4: same top, other sum ->
// report.heal, nothing done).
//
// An emptied or deleted vault (SYNC-PLAN §6, performance's rule 06.11. – the desktop does the same):
//   get answers {"deleted": t}    the backup was deleted on purpose on another device -> report.deleted = t, nothing
//                                 sent (the page turns the sync off and says so) – no question
//   get's version < our version   once more from 0: a snap there -> taken (own unsent ops on top), no question;
//                                 really empty -> report.emptied, nothing sent (the page asks "back it up again?")
//   settings sync_restore {v}     the user said "back it up again" (or turned the sync on again after "deleted"): the
//                                 next exchange sends this device's whole state as a snap from 0 – {"deleted"} and
//                                 "empty" count as empty this once; a 409 meanwhile = another device was first: its
//                                 snap is taken, no second snap, only the own open ops go
//   backed up anew elsewhere      (the vault older than ours, a snap there – legal way a, performance 3975e483): a
//                                 device already set up (sync_seeded) whose state differs from the new backup in any
//                                 kind sets its own state aside FIRST (asideNow("takeover") – the line of „keep this
//                                 device's state“, no device name), then takes the snap, its unsent ops on top; the
//                                 same state: nothing aside, no line
import { State, PURGE, TOMB_DAYS } from "./syncops.js";
import { unpack, addPackages, checkAdd, snapPackage, loadSnap, PackError } from "./syncpack.js";
import { vaultOpenBytes, vaultSealBytes } from "./pairing.js";
import { applyView } from "./syncapply.js";

const OPS = "sync_ops", STATE = "sync_state", RESTORE = "sync_restore", TOMBS = "sync_tombs", LAST_SNAP = "sync_last_snap";
export const DAY_MS = 86400 * 1000;   // a compacting snap after deletes at most once a day (legal 06.11.)

// legal (Datenschutz 5a, 06.11.; the desktop's syncrun._snap_due): what this device deleted must leave the vault too –
// its old add packages hold the values until a snap replaces them. A deleted friend entry, trade or waiting trade part
// (a purge kind, Weg a): a snap now; any other delete: a compacting snap at most once a day (24 h after the last).
async function snapDue(G, ops, nowMs) {
  const dels = ops.filter(o => "x" in o);
  let due = false;
  if (dels.length) {
    await G.put("settings", { id: TOMBS, v: true });
    if (dels.some(o => PURGE.has(o.c.slice(o.c.lastIndexOf("/") + 1)))) due = true;
  }
  if ((await G.get("settings", TOMBS))?.v && nowMs - Number((await G.get("settings", LAST_SNAP))?.v || 0) >= DAY_MS) due = true;
  return due;
}

// kinds the web doesn't keep yet (lead 07.11.: the PC's data must never get lost through the phone). A normal snap is
// built from the whole State and carries them on anyway; „Stand von diesem Gerät behalten“ (a takeover snap of this
// device's own state) must take them from the vault – takeoverState() does that. The price alerts (alarms, listalarms)
// live on the web since web-preisalarme (16.12.2026): this device's own ones count, like every other kind.
export const WEB_KEEPS_NOT = ["inbox"];
const base = c => c.slice(c.indexOf("/") + 1);
// this device's state for a takeover snap, with the vault's entries of the kinds the web doesn't keep (as they are –
// clocks and all – so nothing of the PC's goes); everything else is this device's
export function takeoverState(mine, vaultSt) {
  const out = State.fromSnap(JSON.parse(JSON.stringify(mine.toSnap())));
  for (const [c, ents] of Object.entries(vaultSt.kinds)) {
    if (!WEB_KEEPS_NOT.includes(base(c))) continue;
    out.kinds[c] = JSON.parse(JSON.stringify(ents));
  }
  for (const [d, h] of Object.entries(vaultSt.top)) {   // the top must cover what the passed-on entries hold
    const cur = out.top[d];
    if (!cur || cur[0] < h[0] || (cur[0] === h[0] && cur[1] < h[1])) out.top[d] = [...h];
  }
  return out;
}

export async function loadState(G) {
  const d = await G.get(STATE, "state");
  if (!d) return new State();
  const st = State.fromSnap({ kinds: d.kinds || {}, top: d.top || {} });
  st.base = d.base || {};
  st.ids = new Set(d.ids || []);
  return st;
}
async function saveState(G, st, ver) {
  await G.put(STATE, { id: "state", kinds: st.kinds, top: st.top, base: st.base, ids: [...st.ids] });
  await G.put("settings", { id: "sync_ver", v: ver });
}

// Taking another device's state (SYNC-LOGS §4, legal 06.11.; the desktop's syncrun _foreign_takeover / keep_mine / _stale):
//   settings sync_takeover_out {at, device}  „Stand von diesem Gerät behalten“: the next exchange sends this device's
//                                            WHOLE state as a snap with takeover {dev, at, device} (takeoverState: the
//                                            kinds the web doesn't keep come from the vault) – the others take it 1:1
//   settings sync_takeover_seen {dev, at}    the newest takeover this device knows
//   a snap with a newer takeover from another device, or out of sync longer than tombstones live (sync_fetched_at older
//   than TOMB_DAYS – replaying would bring back what others deleted): own unsent ops dropped, the vault's state alone,
//   takeAll(st, why) sets this device's own data aside first; afterwards every kind is written back 1:1.
//   rep.aside = "takeover" | "offline"; rep.again = another device chose "keep mine" first (ours not sent)
// whether a protection code is set for this address (vault/get guard.set – the server never gives the key itself) and a
// running "code lost" request: settings sync_guard {set, request} – syncaccount.backupState reads it (library: ask for
// the previous code only then); written only when it changes
export async function noteGuard(G, r) {
  if (!r || !("guard" in r)) return;
  const v = { set: r.guard?.set === true, request: r.guard_request || null, salt: r.guard?.salt || null };   // S5: the ID's salt
  // who set the code and when (box guard-by, Oliver 13.11.: „Auf {Gerät} wurde ein Schutz-Code eingerichtet.“) – an old box
  // sends neither: then nothing is shown (logic/codeset.js)
  if (r.guard?.set === true && typeof r.guard.by === "string" && Number(r.guard.t) > 0) Object.assign(v, { t: Number(r.guard.t), by: r.guard.by });
  if (r.guard?.set === true && Number(r.guard.t) > 0) v.gt = Number(r.guard.t);   // when the code was set, also without by (account.upgradeCode)
  const old = (await G.get("settings", "sync_guard").catch(() => null))?.v;
  if (JSON.stringify(old) !== JSON.stringify(v)) await G.put("settings", { id: "sync_guard", v });
  await (await import("./codeset.js")).noteSeen(G, v);
  if (v.by) {   // Koppeln neu: a new code made on another device – this device's copy is stale (logic/account.js)
    try { await (await import("./account.js")).staleCheck({ G, guard: v, me: (await (await import("./devkeys.js")).mine())?.dev_id }); }
    catch (e) { /* no device keys here (tests, never registered): nothing to compare */ }
  }
}

const TAKE_OUT = "sync_takeover_out", TAKE_SEEN = "sync_takeover_seen", FETCHED = "sync_fetched_at";
// web-preisalarme (16.12.2026): the price alerts this device's State already held before the web kept them are written
// into its documents once (afterwards only when they change) – this device's mark that it happened (stays here)
export const ALARMS_IN = "sync_alarms_in";
const newerTake = (a, b) => !!a && (!b || Number(a.at || 0) > Number(b.at || 0) || (Number(a.at || 0) === Number(b.at || 0) && String(a.dev) > String(b.dev || "")));

// -> {got, sent, snap, heal, newer, every, closed, deleted, emptied, aside, asideFirst, again, changed: [kinds]}; throws
// VaultError for what the Takt retries later
export async function exchange({ G, net, seed, dev, now = () => Date.now(), tries = 3, onChanged = null, storeOf = null, seedNow = null,
                                 logsNow = null, logsBack = null, deviceNow = null, takeAll = null, asideNow = null }) {
  let st = await loadState(G);
  const old0 = st;   // what this device had – compared when another device backed up anew
  let ver = (await G.get("settings", "sync_ver"))?.v || 0;
  const rep = { got: 0, sent: 0, snap: false, heal: false, newer: false, every: 0, closed: false, deleted: 0, emptied: false,
                aside: "", asideFirst: "", again: false, changed: new Set() };
  let takeOut = (await G.get("settings", TAKE_OUT))?.v || null;
  const seen0 = (await G.get("settings", TAKE_SEEN))?.v || null;
  const fetchedAt = Number((await G.get("settings", FETCHED))?.v || 0);
  // out of sync too long: the vault's state is taken whole (this device's own aside, "offline")
  let stale = ver > 0 && fetchedAt > 0 && now() - fetchedAt > TOMB_DAYS * 86400 * 1000;
  let wantSnap = false, restoring = (await G.get("settings", RESTORE))?.v === true;
  const restored = async () => { restoring = false; await G.del("settings", RESTORE); };
  const finish = async () => {
    if (storeOf && !rep.deleted && !rep.emptied && !rep.newer && (await G.get("settings", ALARMS_IN))?.v !== true) {
      for (const k of ["*/alarms", "*/listalarms"]) if (st.kinds[k] && Object.keys(st.view(k)).length) rep.changed.add(k);
      await G.put("settings", { id: ALARMS_IN, v: true });
    }
    const out = done(rep, onChanged);
    if (storeOf && out.changed.length) {
      for (const d of await G.all(OPS)) if (d.op) st.apply(d.op);   // changes made meanwhile win over nothing
      out.written = await applyView({ storeOf, view: k => st.view(k), kinds: out.changed });
    }
    // the collection (logs, SYNC-LOGS §3b): every run – the same content is a quick "nothing" (logic/synclogsrun.js)
    if (logsBack && !out.deleted && !out.emptied && !out.newer) out.logs = await logsBack(k => st.view(k), st);
    return out;
  };
  for (let attempt = 0; attempt < tries; attempt++) {
    // 1. fetch everything after our version: a snap replaces the state, adds are applied op by op
    if (stale) { st = new State(); ver = 0; }
    let r = await net.get(seed, ver), again = false, reSnap = false;
    await noteGuard(G, r);
    // older than what we read: emptied or backed up again elsewhere – once more from 0
    if (r.deleted == null && r.version < ver) { r = await net.get(seed, 0); again = true; }
    if (r.deleted != null || (again && !(r.items || []).length)) {
      if (!restoring) {   // deleted on purpose / really empty: nothing sent, nothing overwritten – the page decides
        if (r.deleted != null) { rep.deleted = r.deleted; rep.deletedBy = r.deleted_by || null; } else rep.emptied = true;
        return finish();
      }
      ver = 0; wantSnap = true;   // "back it up again": this device's whole state as a snap from 0
      r = { version: 0, items: [], every: r.every, closed: r.closed };
    } else {
      if (again) ver = 0;
      if (restoring) await restored();   // the vault isn't empty (any more): another device was first – take its state
    }
    if (r.every) rep.every = r.every;
    if (r.closed) rep.closed = true;
    for (const it of r.items || []) {
      let pkg;
      try {
        pkg = await unpack(await vaultOpenBytes(seed, it.data));
      } catch (e) {
        if (e instanceof PackError && e.newer) { rep.newer = true; await saveState(G, st, ver); return finish(); }
        console.warn("sync: an unreadable vault item was skipped", it.seq, e?.message);
        continue;
      }
      if (pkg.t !== it.kind) { console.warn("sync: a package labelled otherwise was dropped", it.seq); continue; }
      if (pkg.t === "snap") {
        try { st = await loadSnap(pkg); } catch (e) { console.warn("sync: a snap with a wrong checksum was not taken", e.message); continue; }
        for (const k of Object.keys(st.kinds)) rep.changed.add(k);
        if (again && !restoring) reSnap = true;   // backed up anew on another device
        const tk = pkg.takeover;   // another device kept its own state: this one takes it 1:1, own data aside first
        if (tk && tk.dev !== dev && newerTake(tk, (await G.get("settings", TAKE_SEEN))?.v || seen0)) {
          await G.put("settings", { id: TAKE_SEEN, v: { dev: String(tk.dev), at: Number(tk.at) || 0, device: tk.device || "" } });
          rep.aside = "takeover";
          if (takeOut) { takeOut = null; await G.del("settings", TAKE_OUT); rep.again = true; }   // they chose first
        }
      } else {
        if (pkg.dev === dev) continue;   // our own package (sent before a restart): its ops are in the state already
        for (const o of pkg.ops || []) if (st.apply(o)) { rep.got++; rep.changed.add(o.c); }
        if ((await checkAdd(st, pkg)) === false) rep.heal = true;
      }
    }
    ver = r.version;
    await G.put("settings", { id: FETCHED, v: now() });
    if (stale && !rep.aside) rep.aside = "offline";
    stale = false;
    // legal way a: never replaced silently – the own state aside before the new backup is written back (not for a
    // takeover/offline: that path sets aside itself)
    if (reSnap && !rep.aside && !rep.asideFirst && asideNow && (await G.get("settings", "sync_seeded"))?.v === true
        && differs(old0, st)) {
      await asideNow("takeover");
      rep.asideFirst = "takeover";
    }
    if (rep.aside) {   // the vault's state alone: own unsent ops go (they are in what is set aside), nothing is seeded
      for (const d of await G.all(OPS)) await G.del(OPS, d.id);
      if (takeAll) await takeAll(st, rep.aside);
      for (const k of Object.keys(st.kinds)) rep.changed.add(k);
      await saveState(G, st, ver);
      return finish();
    }
    if (takeOut) {   // „keep this device's state“: everything here goes up as ONE snap with takeover
      const vaultSt = st, mine = new State();
      if (seedNow) await seedNow(mine, { ver });   // against nothing: every entry here is a create
      if (logsNow) await logsNow(mine);
      if (deviceNow) await deviceNow(mine);   // its number from sync_my_n (syncdevices.record)
      const pend = await G.all(OPS);
      for (const d of pend) if (d.op) mine.apply(d.op);
      const snapSt = takeoverState(mine, vaultSt);
      const marker = { dev, at: Number(takeOut.at) || now(), device: takeOut.device || "" };
      try {
        const res = await net.put(seed, "snap", ver, await vaultSealBytes(seed, await snapPackage(dev, snapSt, now(), marker)));
        ver = res.version; rep.snap = true;
      } catch (e) {
        if (e?.kind === "conflict") { await saveState(G, st, ver); continue; }   // fetch again: maybe they chose first
        throw e;
      }
      st = snapSt;
      st.takeover = { dev: marker.dev, at: marker.at, device: marker.device };
      await G.put("settings", { id: TAKE_SEEN, v: marker });
      await G.del("settings", TAKE_OUT);
      takeOut = null;
      for (const d of pend) await G.del(OPS, d.id);
      rep.sent += pend.filter(d => d.op).length;
      await G.put("settings", { id: LAST_SNAP, v: now() });
      await saveState(G, st, ver);
      return finish();
    }
    // the first exchange after switching on: what was here before becomes ops now – only what the vault (st, just
    // fetched) doesn't know (store.syncSeedFrom; performance's seed_ops). Once – the store's flag says when it's done.
    if (seedNow) await seedNow(st, { ver });   // ver: the vault's version as fetched (> 0: an account with data)
    // the collection: the first run of a game seeds it against the vault, later its changes since the shadow → ops
    if (logsNow) await logsNow(st);
    // this device in the device list (*/devices): name/kind when changed, "seen" at most once a day (syncdevices.js)
    if (deviceNow) await deviceNow(st);
    // 2. our own ops: onto the state (again after a snap – the heal path), then send them
    const pending = await G.all(OPS);
    const ops = pending.filter(d => d.op).map(d => d.op);
    for (const o of ops) st.apply(o);
    wantSnap ||= pending.some(d => d.snap);
    wantSnap ||= await snapDue(G, ops, now());
    if (!ops.length && !wantSnap) { await saveState(G, st, ver); return finish(); }
    try {
      if (wantSnap) {
        const res = await net.put(seed, "snap", ver, await vaultSealBytes(seed, await snapPackage(dev, st, now())));
        ver = res.version; rep.snap = true;
        await G.put("settings", { id: LAST_SNAP, v: now() });   // the vault holds no deleted values any more
        await G.del("settings", TOMBS);
        if (restoring) await restored();
      } else {
        for (const raw of await addPackages(dev, ops, st)) {
          const res = await net.put(seed, "add", ver, await vaultSealBytes(seed, raw));
          ver = res.version;
        }
      }
    } catch (e) {
      if (e?.kind === "conflict") {   // someone was faster: fetch again (backing up again: no second snap – take theirs)
        if (restoring) { await restored(); wantSnap = false; }
        await saveState(G, st, ver); continue;
      }
      if (e?.kind === "compact" && !wantSnap) { wantSnap = true; await saveState(G, st, ver); continue; }
      await saveState(G, st, ver);
      throw e;
    }
    rep.sent += ops.length;
    await saveState(G, st, ver);
    for (const d of pending) await G.del(OPS, d.id);   // only what was sent – new ops written meanwhile stay
    return finish();
  }
  await saveState(G, st, ver);
  return finish();   // still conflicting after tries: the Takt comes back
}

// any kind this device had looks different now (the desktop's old.view(k) != state.view(k) for k in old.kinds) – only
// the kinds a set-aside keeps (performance desk-asidekinds, the desktop's NOT_ASIDE, compared on the part after „/“):
// the device list (a new „seen“), the friends' data and the mailbox never count; offers, open tickets and list alarms
// do since they go aside too (legal 07.11.)
export const NOT_ASIDE = new Set(["devices", "codeshared", "friends", "friendlibs", "friendnotes", "friendfolders", "friendboards", "inbox"]);
const stable = v => JSON.stringify(v, (k, x) => (x && typeof x === "object" && !Array.isArray(x)
  ? Object.fromEntries(Object.keys(x).sort().map(key => [key, x[key]])) : x));
export function differs(a, b) {
  return Object.keys(a.kinds).some(k => !NOT_ASIDE.has(k.split("/").pop()) && stable(a.view(k)) !== stable(b.view(k)));
}

function done(rep, onChanged) {
  const out = { ...rep, changed: [...rep.changed].sort() };
  if (out.changed.length && onChanged) onChanged(out.changed);
  return out;
}

// the vault's state, only READ (nothing sent, nothing stored here) – for the coupling question „both have data?“
export async function readVault({ net, seed }) {
  let st = new State();
  const r = await net.get(seed, 0);
  if (r.deleted != null) return st;
  for (const it of r.items || []) {
    let pkg;
    try { pkg = await unpack(await vaultOpenBytes(seed, it.data)); } catch (e) { continue; }
    if (pkg.t === "snap") { try { st = await loadSnap(pkg); } catch (e) { /* wrong checksum: not taken */ } }
    else for (const o of pkg.ops || []) st.apply(o);
  }
  return st;
}
