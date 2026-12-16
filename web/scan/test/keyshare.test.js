// logic/keyshare.js – D „one account key“ (Oliver/legal 09.12.2026, PC = web: performance's tests/test_key_shared.py):
// the key travels only sealed for each device of the vault's device list; taken only when it opens, t = the entry's t
// = the box's guard.t and newer than this device's own.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as KS from "../logic/keyshare.js";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import * as Acc from "../logic/account.js";
import { State, Clock, op } from "../logic/syncops.js";
import { newRescueCode, normRescue } from "../logic/rescue.js";
import { memStore } from "./fakes.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
const GT = 1_794_000_000;

// one box: who registered (dev_id, box_pk) – dev/list answers the rows like the box
function box() {
  const rows = [];
  return {
    rows, t: () => GT + 50, address: s => Id.address(s),
    async post(path, body) {
      if (path === "/v1/dev/list") return { list: rows.map(r => ({ ...r })), reg_version: rows.length };
      if (path === "/v1/dev/add") return { ok: true, fwd: null };
      return { ok: true };
    },
  };
}
async function device(net, seed, { inBox = true } = {}) {
  const kv = kvMem(), G = memStore();
  DK._setDefault(kv);
  const me = await DK.mine(kv);
  await DK.register({ net, seed, kv });
  if (inBox) net.rows.push({ dev_id: me.dev_id, box_pk: me.box_pk });
  let n = 0;
  const io = { async ops(fn) { const ops = fn(new Clock(me.dev_id, GT * 1000 + (++n))); return ops.length; } };
  return { kv, G, me, io, use: () => DK._setDefault(kv) };
}
const put = (G, id, v) => G.put("settings", { id, v });
const val = async (G, id) => (await G.get("settings", id))?.v;
// the vault's device list (*/devices): rid = the box's dev_id
function vault(...devs) {
  const st = new State(), c = new Clock("v0", GT * 1000);
  for (const d of devs) st.apply(op(c, "*/devices", d.me.dev_id, { s: { name: "x", rid: d.me.dev_id }, create: true }));
  return st;
}
const run = (d, st, net, seed) => (d.use(), KS.beforeSend({ io: d.io, state: st, G: d.G, net, seed }));

test("A writes the key sealed for every vault device; B takes it (t = guard.t), C (not in the vault) gets nothing", async () => {
  const net = box(), seed = await Id.newSeed();
  const A = await device(net, seed), B = await device(net, seed), C = await device(net, seed);
  const st = vault(A, B);   // C is in the box's list, not in the vault's
  const key = newRescueCode();
  await put(A.G, Acc.CODE, normRescue(key)); await put(A.G, Acc.CODE_T, GT); await put(A.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await run(A, st, net, seed), "wrote");
  const e = KS.entry(st);
  assert.equal(e.t, GT); assert.equal(e.by, A.me.dev_id);
  assert.deepEqual(Object.keys(e.for).sort(), [A.me.dev_id, B.me.dev_id].sort(), "legal (4): only the vault's devices");
  assert.ok(!JSON.stringify(e).includes(normRescue(key)), "never in clear");
  // B: an older key, the box says GT
  await put(B.G, Acc.CODE, normRescue(newRescueCode())); await put(B.G, Acc.CODE_T, GT - 100); await put(B.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await run(B, st, net, seed), "took");
  assert.equal(await val(B.G, Acc.CODE), normRescue(key));
  assert.equal(await val(B.G, Acc.CODE_T), GT);
  assert.equal((await val(B.G, KS.RENEWED)).by, A.me.dev_id, "legal f: „New account key from A“");
  // C: no entry for it – nothing taken, nothing written (it has no key)
  await put(C.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await run(C, st, net, seed), null);
  assert.equal(await val(C.G, Acc.CODE), undefined);
  // A again: up to date for every device – no new op
  assert.equal(await run(A, st, net, seed), null);
});

test("taken only when t = the box's guard.t and newer than the own; never a key that doesn't open", async () => {
  const net = box(), seed = await Id.newSeed();
  const A = await device(net, seed), B = await device(net, seed);
  const st = vault(A, B), key = normRescue(newRescueCode());
  await put(A.G, Acc.CODE, key); await put(A.G, Acc.CODE_T, GT); await put(A.G, "sync_guard", { set: true, gt: GT });
  await run(A, st, net, seed);
  // the box says another t (a newer key elsewhere, not yet shared): not taken
  await put(B.G, "sync_guard", { set: true, gt: GT + 10 });
  assert.equal(await run(B, st, net, seed), null);
  assert.equal(await val(B.G, Acc.CODE), undefined);
  // the own one is as new: not taken
  await put(B.G, "sync_guard", { set: true, gt: GT }); await put(B.G, Acc.CODE_T, GT); await put(B.G, Acc.CODE, "OWN");
  assert.equal(await run(B, st, net, seed), null);
  assert.equal(await val(B.G, Acc.CODE), "OWN");
  // the inner t differs from the entry's (a replayed seal): not taken
  await put(B.G, Acc.CODE_T, 0);
  const forged = { ...KS.entry(st), t: GT + 20, for: { [B.me.dev_id]: await DK.sealFor(B.me.box_pk, { k: key, t: GT }) } };
  const st2 = new State(); st2.apply(op(new Clock("x", GT * 1000), KS.KIND, "me", { s: forged, create: true }));
  await put(B.G, "sync_guard", { set: true, gt: GT + 20 });
  assert.equal(await run(B, st2, net, seed), null);
  // sealed for another device: doesn't open here
  const other = { ...KS.entry(st), for: { [B.me.dev_id]: KS.entry(st).for[A.me.dev_id] } };
  const st3 = new State(); st3.apply(op(new Clock("x", GT * 1000), KS.KIND, "me", { s: other, create: true }));
  await put(B.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await run(B, st3, net, seed), null);
  assert.notEqual(await val(B.G, Acc.CODE), key);
});

test("the first key on a device: taken without the „new key from …“ note; a device not registered does nothing", async () => {
  const net = box(), seed = await Id.newSeed();
  const A = await device(net, seed), B = await device(net, seed);
  const st = vault(A, B), key = normRescue(newRescueCode());
  await put(A.G, Acc.CODE, key); await put(A.G, Acc.CODE_T, GT); await put(A.G, "sync_guard", { set: true, gt: GT });
  await run(A, st, net, seed);
  await put(B.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await run(B, st, net, seed), "took");
  assert.equal(await val(B.G, KS.RENEWED), undefined, "no older key here: no V2 note");
  // another identity's seed: B isn't registered there – nothing
  const D = await device(box(), await Id.newSeed());
  assert.equal(await run(D, st, net, seed), null);
});

test("a new vault device: A seals again for it, once per key and device set; nothing while a key is pending or stale", async () => {
  const net = box(), seed = await Id.newSeed();
  const A = await device(net, seed), B = await device(net, seed);
  const st = vault(A), key = normRescue(newRescueCode());
  await put(A.G, Acc.CODE, key); await put(A.G, Acc.CODE_T, GT); await put(A.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await run(A, st, net, seed), "wrote");
  assert.deepEqual(Object.keys(KS.entry(st).for), [A.me.dev_id]);
  st.apply(op(new Clock("v1", GT * 1000 + 5), "*/devices", B.me.dev_id, { s: { name: "B", rid: B.me.dev_id }, create: true }));
  assert.equal(await run(A, st, net, seed), "wrote");
  assert.ok(KS.entry(st).for[B.me.dev_id]);
  // pending or stale: never writes
  const st4 = vault(A, B);
  await put(A.G, "sync_rescue_pending", { pre: true });
  assert.equal(await run(A, st4, net, seed), null);
  await A.G.del("settings", "sync_rescue_pending"); await put(A.G, Acc.STALE, { by: "x" });
  assert.equal(await run(A, st4, net, seed), null);
  assert.equal(KS.entry(st4), null);
});

test("keepShared: the key and its t, the old lines go; the bookkeeping is device-only", async () => {
  const G = memStore();
  for (const id of [Acc.STALE, Acc.KEY_DUE, Acc.KEY_WAIT]) await put(G, id, { x: 1 });
  const key = newRescueCode();
  await Acc.keepShared(G, key, GT);
  assert.equal(await val(G, Acc.CODE), normRescue(key));
  assert.equal(await val(G, Acc.CODE_T), GT);
  for (const id of [Acc.STALE, Acc.KEY_DUE, Acc.KEY_WAIT]) assert.equal(await val(G, id), undefined, id);
  const { deviceOnly } = await import("../logic/backupplan.js");
  for (const id of [Acc.CODE, Acc.CODE_T, KS.SENT, KS.RENEWED, Acc.KEY_WAIT, Acc.KEY_DUE, Acc.KEY_NEW, Acc.SEEN_DEVS])
    assert.ok(deviceOnly({ g: "*", c: "settings", _k: id }), `legal (1): ${id} never in a backup file`);
});

test("a vault device not yet in the box's list (after a key change): sealed later – asked again after RETRY_MS; offline: nothing noted", async () => {
  const net = box(), seed = await Id.newSeed();
  const A = await device(net, seed), B = await device(net, seed, { inBox: false });
  const st = vault(A, B), key = normRescue(newRescueCode());
  let t = 1_000_000;
  const at = (d, now) => (d.use(), KS.beforeSend({ io: d.io, state: st, G: d.G, net, seed, now: () => now }));
  await put(A.G, Acc.CODE, key); await put(A.G, Acc.CODE_T, GT); await put(A.G, "sync_guard", { set: true, gt: GT });
  // offline: no list – nothing written, nothing noted
  const post0 = net.post; net.post = async () => { throw Object.assign(new Error("net"), { kind: "net" }); };
  assert.equal(await at(A, t), null);
  assert.equal(await val(A.G, KS.SENT), undefined);
  net.post = post0;
  assert.equal(await at(A, t), "wrote");
  assert.deepEqual(Object.keys(KS.entry(st).for), [A.me.dev_id], "B isn't in the box's list yet");
  net.rows.push({ dev_id: B.me.dev_id, box_pk: B.me.box_pk });
  assert.equal(await at(A, t + 60_000), null, "the same key and set: not asked again at once");
  assert.equal(await at(A, t + KS.RETRY_MS + 1), "wrote", "asked again later: B now");
  assert.ok(KS.entry(st).for[B.me.dev_id]);
  await put(B.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await at(B, t), "took");
  assert.equal(await at(A, t + 3 * KS.RETRY_MS), null, "everyone sealed: nothing new written");
});

test("legal b: the backup file has neither the key nor the sealed entry (sync state/ops out); the 30-day copy neither", async () => {
  const { fileOf } = await import("../logic/backupplan.js");
  const { keepInCopy } = await import("../logic/removal.js");
  const key = normRescue(newRescueCode()), MARK = "SEALED-ENTRY-MARK";
  const docs = [
    { g: "*", c: "settings", _k: "sync_code", id: "sync_code", v: key },
    { g: "*", c: "settings", _k: "sync_code_t", id: "sync_code_t", v: GT },
    { g: "*", c: "sync_state", _k: "state", id: "state", kinds: { "*/codeshared": { me: MARK } } },
    { g: "*", c: "sync_ops", _k: "o1", id: "o1", op: { c: "*/codeshared", s: { for: { d1: MARK } } } },
    { g: "*", c: "sync_meta", _k: "m", id: "m" },
    { g: "mtg", c: "decks", _k: "d1", id: "d1", name: "Deck" },
  ];
  const { deviceOnly } = await import("../logic/backupplan.js");
  const file = JSON.stringify(fileOf({ docs: docs.filter(d => !deviceOnly(d)) }));   // store.backup() drops deviceOnly
  assert.ok(!file.includes(key) && !file.includes(MARK), "the file");
  assert.ok(file.includes("Deck"), "the data is in it");
  const copy = JSON.stringify(docs.filter(d => !deviceOnly(d)).filter(keepInCopy));   // store.makeRemovedCopy
  assert.ok(!copy.includes(key) && !copy.includes(MARK), "the 30-day copy");
  assert.ok(copy.includes("Deck"));
});

test("the poll's reg_version changed (PC = web b67d578b): the marker goes, the next exchange seals for the new device at once", async () => {
  const net = box(), seed = await Id.newSeed();
  const A = await device(net, seed), B = await device(net, seed, { inBox: false });
  const st = vault(A, B), key = normRescue(newRescueCode()), t = 5_000_000;
  const at = (d, now) => (d.use(), KS.beforeSend({ io: d.io, state: st, G: d.G, net, seed, now: () => now }));
  await put(A.G, Acc.CODE, key); await put(A.G, Acc.CODE_T, GT); await put(A.G, "sync_guard", { set: true, gt: GT });
  assert.equal(await at(A, t), "wrote");
  assert.equal(await KS.regSeen(A.G, 1), false, "the same list: the marker stays");
  net.rows.push({ dev_id: B.me.dev_id, box_pk: B.me.box_pk });
  assert.equal(await KS.regSeen(A.G, 2), true, "a new list: the marker goes");
  assert.equal(await at(A, t + 1000), "wrote", "sealed for B at once, not after 30 min");
  assert.ok(KS.entry(st).for[B.me.dev_id]);
});
