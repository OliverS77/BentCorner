// logic/account.js – „Koppeln neu“ (Oliver via Gordon 08.12.2026, KOPPELN-NEU.md 46312a05 + legal's conditions): one
// generated code, kept on this device only; a new code / deleting online without the old code and without sig_main
// (the new box no longer checks it there); removed / deleted elsewhere: the answers.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Acc from "../logic/account.js";
import * as A from "../logic/syncaccount.js";
import { normRescue, isGenerated, rescueId } from "../logic/rescue.js";
import { deviceOnly } from "../logic/backupplan.js";
import { memStore } from "./fakes.js";
import { readFileSync } from "node:fs";

// the word list (codestrength.loadWords fetches it – the own code of before): Node's fetch has no file://
const fetch0 = globalThis.fetch;
globalThis.fetch = async (u, ...a) => (String(u).startsWith("file:") ? new Response(readFileSync(new URL(String(u)))) : fetch0(u, ...a));

// the box after Gordon's S1–S3/S7 (08.12.): guard/set, rescue/put, vault/del, rescue/del without sig_main
function server({ oldBox = false } = {}) {
  const calls = [], envelopes = new Map();
  return {
    calls, envelopes, mains: [],
    async register() { calls.push("register"); return { ok: true }; },
    async rescuePut(seed, rid, data, main = null) {
      calls.push("rescue_put");
      if (this.taken?.has(rid)) throw Object.assign(new Error("409"), { status: 409 });
      for (const [k, v] of envelopes) if (v.seed === seed) envelopes.delete(k);
      envelopes.set(rid, { seed, data });
      return { ok: true };
    },
    async rescueDel(seed, main = null) { calls.push("rescue_del"); this.mains.push(main); for (const [k, v] of envelopes) if (v.seed === seed) envelopes.delete(k); return { ok: true }; },
    async rescueGet(rid) {
      calls.push("rescue_get");
      if (!envelopes.has(rid)) throw Object.assign(new Error("404"), { status: 404, kind: "other" });
      return { data: envelopes.get(rid).data };
    },
    async del(seed, main = null) { calls.push("vault_del"); this.mains.push(main); return { ok: true }; },
    t: () => 1_794_000_000,
    guard: null,
    async post(path, body) {
      assert.equal(path, "/v1/guard/set");
      if (oldBox && this.guard && !body.sig_main) throw Object.assign(new Error("403"), { status: 403, body: { main_required: true } });
      calls.push("guard_set");
      this.mains.push(body.sig_main ?? null);
      this.guard = body.main_pk;
      this.salt = body.salt || this.salt;
      return { ok: true };
    },
    async get() { calls.push("vault_get"); return { version: 0, items: [], guard: this.guard ? { set: true, salt: this.salt } : null, guard_request: null }; },
  };
}
const store = () => ({ on: null, async setSync(v) { this.on = v; return v; } });
const full = async G => { await G.put("settings", { id: "orbit", level: "full" }); await G.put("settings", { id: "orbit_age", v: { ok: true, t: 1 } }); };
const phone = (G2, calls = []) => ({
  async backup() { return { docs: [] }; },
  async setAside() { calls.push("aside"); }, async dropSynced() { calls.push("drop"); },
  async setSync(v) { calls.push("sync " + v); await G2.put("settings", { id: "sync_on", v }); return v; },
});

test("create: a generated code in one step (legal 08.12.: no last 5), kept on this device only, never in a file", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  assert.equal((await Acc.state({ G })).account, "none");
  const { code } = await Acc.create({ G, S, net });
  assert.match(code, /^[2-9A-HJKMNP-Z]{5}( [2-9A-HJKMNP-Z]{5}){4}$/);
  assert.equal(isGenerated(code), true);
  assert.equal(await Acc.code({ G }), code, "shown again at any time (blurred until tapped – the page)");
  const st = await Acc.state({ G });
  assert.equal(st.account, "on");
  assert.equal(st.code, true);
  assert.equal(st.askBeforeEmpty, true, "legal 08.12.: asking before emptying is a must");
  assert.equal(st.askLast5, false);
  assert.equal(deviceOnly({ g: "*", c: "settings", _k: Acc.CODE }), true, "never in a backup file or a restore");
  assert.equal(S.on, true);
});

test("create: a taken envelope (409) -> silently a new code; three taken -> error, nothing kept", async () => {
  A._retry(1);
  const G = memStore(), net = server(), S = store();
  await full(G);
  let n = 0;
  const put0 = net.rescuePut.bind(net);
  net.rescuePut = async (...a) => { if (n++ < 1) throw Object.assign(new Error("409"), { status: 409 }); return put0(...a); };
  const { code } = await Acc.create({ G, S, net });
  assert.equal(net.envelopes.has(await rescueId(normRescue(code))), true, "the code kept is the one whose envelope is up");
  const G2 = memStore(), net2 = server();
  await full(G2);
  net2.rescuePut = async () => { throw Object.assign(new Error("409"), { status: 409 }); };
  await assert.rejects(Acc.create({ G: G2, S: store(), net: net2 }), e => e.kind === "error");
  assert.equal(await Acc.code({ G: G2 }), "");
  A._retry(1000);
});

test("the last 5 switched back on (one place): two steps, a wrong tail changes nothing", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await G.put("settings", { id: Acc.LAST5, v: true });
  await assert.rejects(Acc.create({ G, S, net }), e => e.kind === "need_last5");
  const { code } = await Acc.createStart({ G });
  assert.equal(await Acc.create({ G, S, net, last5: "ZZZZZ" }), false);
  assert.deepEqual(net.calls, []);
  assert.deepEqual(await Acc.create({ G, S, net, last5: normRescue(code).slice(-5) }), { code });
});

test("signin on a new device: the code opens it and is kept; anything else is only „wrong“", async () => {
  const G = memStore(), net = server();
  await full(G);
  const { code } = await Acc.create({ G, S: store(), net });
  const G2 = memStore();
  await full(G2);
  assert.deepEqual(await Acc.signin({ G: G2, S: phone(G2), net, code: "nonsense" }), { result: "wrong" });
  assert.deepEqual(await Acc.signin({ G: G2, S: phone(G2), net, code: "2222 2222 2222 2222 2222 2" }), { result: "wrong" });
  assert.deepEqual(await Acc.signin({ G: G2, S: phone(G2), net, code: code.toLowerCase().replaceAll(" ", "-") }), { result: "ok" });
  assert.equal(await Acc.code({ G: G2 }), code);
  assert.equal(await A.seed(G2), await A.seed(G));
  const net3 = server();
  net3.rescueGet = async () => { throw Object.assign(new Error("offline"), { kind: "net" }); };
  const G5 = memStore(); await full(G5);
  assert.deepEqual(await Acc.signin({ G: G5, S: phone(G5), net: net3, code }), { result: "error", reason: "net" });   // .144: the reason for the page
});

test("signin: never to the box without Full Orbit and the age answer (legal 12.12.) – not even with a right key", async () => {
  const G = memStore(), net = server();
  await full(G);
  const { code } = await Acc.create({ G, S: store(), net });
  const calls = [];
  const spy = new Proxy(net, { get: (o, k) => typeof o[k] === "function" ? (...x) => { calls.push(String(k)); return o[k](...x); } : o[k] });
  for (const set of [[], [{ id: "orbit", level: "full" }], [{ id: "orbit_age", v: { ok: true, t: 1 } }], [{ id: "orbit", level: "near" }, { id: "orbit_age", v: { ok: true, t: 1 } }]]) {
    const G2 = memStore();
    for (const r of set) await G2.put("settings", r);
    assert.deepEqual(await Acc.signin({ G: G2, S: phone(G2), net: spy, code }), { result: "error", reason: "orbit" }, JSON.stringify(set));
  }
  assert.deepEqual(calls, [], "no box call");
});

test("an own code of before: signing in works once, then a generated code is set at once and the line shows", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const own = "Zwölf graue Kraniche über dem stillen Moor";
  await A.confirmOwn({ G, S, net, code: own });
  const G2 = memStore();
  await full(G2);
  assert.deepEqual(await Acc.signin({ G: G2, S: phone(G2), net, code: own }), { result: "ok" });
  const fresh = await Acc.code({ G: G2 });
  assert.equal(isGenerated(fresh), true);
  assert.equal((await Acc.state({ G: G2 })).ownDropped, true);
  assert.equal((await Acc.state({ G: G2 })).newNote, true, "the note „New code – only on this device“ (lead 08.12.)");
  assert.equal(net.envelopes.has(await rescueId(normRescue(own))), false, "the own code opens nothing any more");
  await Acc.ownCodeSeen({ G: G2 });
  assert.equal((await Acc.state({ G: G2 })).ownDropped, false);
});

test("keepCode: an existing user stores the code once; another account's or a wrong one: „wrong“", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S, net, last5: normRescue(code).slice(-5) });   // today: the code was shown once, not kept
  assert.equal(await Acc.code({ G }), "");
  assert.equal(await Acc.keepCode({ G, net, code: "ABCDE" }), "wrong");
  assert.equal(await Acc.keepCode({ G, net, code }), "ok");
  assert.equal(await Acc.code({ G }), normRescue(code).match(/.{5}/g).join(" "));
});

test("a new code at any time: no previous code, no sig_main (S1/S7); the old one opens nothing", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code: c1 } = await Acc.create({ G, S, net });
  net.mains.length = 0;
  await G.del("settings", Acc.CODE);   // also when this device doesn't know the code
  const { code: c2 } = await Acc.newCode({ G, net });
  assert.notEqual(c2, c1);
  assert.equal(await Acc.code({ G }), c2);
  assert.deepEqual(net.mains, [null], "guard/set without sig_main");
  assert.equal(net.envelopes.has(await rescueId(normRescue(c1))), false);
  assert.equal(net.envelopes.has(await rescueId(normRescue(c2))), true);
});

test("delete online: one key, no code, no sig_main; this device keeps its data, the code goes", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  net.mains.length = 0;
  assert.deepEqual(await Acc.deleteOnline({ G, S, net }), { deleted: true });
  assert.deepEqual(net.mains, [null, null]);
  assert.equal(await Acc.code({ G }), "");
  assert.equal((await Acc.state({ G })).account, "none");
  assert.equal(S.on, false);
});

test("leaving Full Orbit keeps the backup (lead/legal 08.12.): state „kept“, „Delete online“ still there; deleted -> none", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  net.calls.length = 0;
  assert.deepEqual(await A.turnOff({ G, S, net, del: false }), { deleted: false });
  assert.deepEqual(net.calls, [], "nothing deleted on the server");
  await G.put("settings", { id: "orbit", level: "near" });
  assert.equal((await Acc.state({ G })).account, "kept", "Settings → Account offers „Delete online“ in Near Orbit too");
  assert.deepEqual(await Acc.deleteOnline({ G, S, net }), { deleted: true });
  assert.ok(net.calls.includes("vault_del") && net.calls.includes("rescue_del"));
  assert.equal((await Acc.state({ G })).account, "none");
});
test("the leave dialog: no „Online backup: [Delete] [Keep]“ any more, the two lines instead (web = PC)", () => {
  const s = readFileSync(new URL("../pages/orbitslider.js", import.meta.url), "utf8");
  assert.doesNotMatch(s, /data-os=(del|keep)|"Online backup:"/);
  assert.match(s, /acText\("ac_leave_stays"\).*acText\("ac_leave_del"\)/);
  const p = readFileSync(new URL("../pages/profile.js", import.meta.url), "utf8");
  assert.match(p, /turnOff\(\{ G: ctx\.store\.global, net: vaultClient\(\), setSync, del: false \}\)/);
});

test("turned off without ever backing up: no „kept“", async () => {
  const G = memStore(), S = store();
  await A.turnOff({ G, S, net: server(), del: false });
  assert.equal((await Acc.state({ G })).account, "none");
});

test("removed: the app asks; „Nein“ -> code field, the code is gone; „Ja“ -> copy, wipe, first start", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  await G.put("settings", { id: "identity_gone", v: { at: 1, by: "Laptop", removed: true, wipe: true } });
  let st = await Acc.state({ G });
  assert.deepEqual([st.account, st.by], ["removed", "Laptop"]);
  assert.deepEqual(await Acc.removedAnswer({ G, S, yes: false }), { next: "signin" });
  assert.equal(await Acc.code({ G }), "", "not to be seen on a removed device");
  assert.equal((await Acc.state({ G })).removedNo, true);
  const calls = [];
  // the store's contract since L4b part 2: the decision rides with the copy, wipeRemoved writes it after the data went
  let job = null;
  const S2 = { async makeRemovedCopy({ then }) { calls.push("copy"); job = then; return { id: "c", until: 2 }; }, async wipeRemoved() { calls.push("wipe"); for (const o of job.put) await G.put("settings", o); for (const id of job.del) await G.del("settings", id).catch(() => {}); } };
  await G.put("settings", { id: "setup", v: "done" });
  assert.deepEqual(await Acc.removedAnswer({ G, S: S2, yes: true }), { next: "setup" });
  assert.deepEqual(calls, ["copy", "wipe"]);
  assert.equal(await G.get("settings", "setup"), null, "the first start again");
  assert.notEqual((await Acc.state({ G })).account, "removed", "answered (the real wipe empties the rest)");
});

test("0.9.15 k (legal 10.12., PC = web): removed -> the age answer goes, the next start asks again; deleted elsewhere keeps it", async () => {
  const age = { id: "orbit_age", v: { ok: true, t: 1 } };
  // a store like the real one: wipeRemoved keeps KEEP_SETTINGS (setup, orbit, orbit_age), then applies the record
  const mk = G => { let job = null; return { async makeRemovedCopy({ then }) { job = then; return { id: "c", until: 2 }; },
    async wipeRemoved() { const keep = []; for (const k of ["setup", "orbit", "orbit_age"]) { const d = await G.get("settings", k); if (d) keep.push(d); }
      for (const d of await G.all("settings")) await G.del("settings", d.id);
      for (const d of keep) await G.put("settings", d);
      for (const o of job.put) await G.put("settings", o); for (const id of job.del) await G.del("settings", id).catch(() => {}); } }; };
  const O = await import("../logic/orbit.js");
  let G = memStore();
  await full(G); await G.put("settings", age);
  await G.put("settings", { id: "identity_gone", v: { at: 1, by: "Laptop", removed: true, wipe: true } });
  await Acc.removedAnswer({ G, S: mk(G), yes: true });
  assert.equal(await G.get("settings", "orbit_age"), null, "removed: asked again");
  assert.equal(O.ageOk(await G.get("settings", "orbit_age")), false);
  G = memStore();
  await full(G); await G.put("settings", age);
  await G.put("settings", { id: "sync_deleted", v: { at: 1, by: "rid-1" } });
  await Acc.emptyAfterDelete({ G, S: mk(G), byName: "Handy" });
  assert.deepEqual((await G.get("settings", "orbit_age"))?.v, age.v, "deleted elsewhere: the answer stays");
  G = memStore();
  await full(G); await G.put("settings", age);
  await G.put("settings", { id: "sync_deleted", v: { at: 1 } });
  await Acc.emptiedAnswer({ G, S: mk(G), empty: true });
  assert.deepEqual((await G.get("settings", "orbit_age"))?.v, age.v, "emptied after „deleted“: the answer stays");
});

test("deleted on another device (legal: always asked): keep here apart, or empty", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  await G.put("settings", { id: "sync_deleted", v: { at: 1, by: "Handy" } });
  assert.deepEqual([(await Acc.state({ G })).account, (await Acc.state({ G })).by], ["deleted_elsewhere", "Handy"]);
  assert.deepEqual(await Acc.emptiedAnswer({ G, S, empty: false }), { emptied: false });
  assert.equal(await Acc.code({ G }), "");
  assert.notEqual((await Acc.state({ G })).account, "deleted_elsewhere");
  const calls = [];
  await G.put("settings", { id: "sync_deleted", v: { at: 2, by: "Handy" } });
  await Acc.emptiedAnswer({ G, S: { async makeRemovedCopy() { calls.push("copy"); return { until: 2 }; }, async wipeRemoved() { calls.push("wipe"); } }, empty: true });
  assert.deepEqual(calls, ["copy", "wipe"]);
});

// .143 (Oliver 10.12., phone): set up -> delete online -> set up said „No connection“ – a local need_old: the box keeps
// the old key's guard row (Gordon: + guard_free, the next key once free); the enrolled device sets the new one freely
test(".143 set up again after „Delete online“: no previous key needed, the wait stays", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  await G.put("settings", { id: Acc.KEY_WAIT, v: { until: 4_000_000_000 } });
  await G.put("settings", { id: Acc.KEY_DUE, v: { at: 1 } });
  await Acc.deleteOnline({ G, S, net });
  assert.ok(net.guard, "the box still has the guard row (vault/del keeps it)");
  for (const id of [Acc.KEY_DUE, Acc.KEY_NEW, Acc.UNNOTED]) assert.equal(await G.get("settings", id), null, id);
  // Oliver 10.12.: delete + set up once an hour – the stored wait stays, the box's 429 decides
  assert.equal((await G.get("settings", Acc.KEY_WAIT))?.v?.until, 4_000_000_000, "the wait stays");
  assert.equal((await Acc.state({ G })).account, "none");
  await G.del("settings", Acc.KEY_WAIT);   // the hour is over
  net.mains.length = 0;
  const { code } = await Acc.create({ G, S, net });
  assert.equal(isGenerated(code), true);
  assert.equal((await Acc.state({ G })).account, "on");
  assert.deepEqual(net.mains.filter(Boolean), [], "no sig_main (free)");
  // tour b3e733d: the box keeps the deletion mark (by = this device) until the next vault/put – backed up again, not emptied
  assert.equal((await G.get("settings", "sync_restore"))?.v, true, "back it up again");
});

test(".143 the box's hourly lock on „Create“ (429 code_wait): key_wait, the time kept for the page", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  await Acc.deleteOnline({ G, S, net });
  const post = net.post;
  net.post = async () => { throw Object.assign(new Error("429"), { status: 429, body: { code_wait: true, until: 4_000_000_000, retry_after: 600 } }); };
  await assert.rejects(Acc.create({ G, S, net }), e => e.kind === "key_wait");
  assert.equal((await Acc.state({ G })).waitUntil, 4_000_000_000);
  net.post = post;
});

test(".143 deleted on another device: emptied without a question, the note until OK", async () => {
  const G = memStore(), net = server(), calls = [];
  await full(G);
  await Acc.create({ G, S: store(), net });
  await G.put("settings", { id: "sync_deleted", v: { at: 1, by: "rid-1" } });
  assert.equal((await Acc.state({ G })).account, "deleted_elsewhere");
  let job = null;   // L4b part 2: the note and „first start“ go with the copy, before anything is deleted
  const S = { async makeRemovedCopy({ kind, then }) { calls.push("copy " + kind); job = then; return { until: 2 }; }, async wipeRemoved() { calls.push("wipe"); for (const o of job.put) await G.put("settings", o); for (const id of job.del) await G.del("settings", id).catch(() => {}); } };
  await Acc.emptyAfterDelete({ G, S, byName: "Handy" });
  assert.deepEqual(job.del, ["setup"]);
  assert.deepEqual(job.put.map(o => o.id), ["identity_gone", "sync_deleted"], "the note is in the record before the wipe");
  assert.deepEqual(calls, ["copy removed", "wipe"], "the copy first, then the data goes");
  assert.equal(await Acc.code({ G }), "");
  assert.equal(await G.get("settings", "setup"), null, "the next start is a first start");
  const st = await Acc.state({ G });
  assert.deepEqual([st.account, st.by], ["deleted_note", "rid-1"]);
  assert.equal(await Acc.deletedByName(G), "Handy");
  await Acc.deletedNoteSeen(G);
  assert.notEqual((await Acc.state({ G })).account, "deleted_note", "OK: the window goes (the real wipe empties the rest)");
});

test("backed up without a code (legal 08.12.): the state says so – never lost silently", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await A.startWithout({ G, S, net });
  const st = await Acc.state({ G });
  assert.deepEqual([st.account, st.nocode, st.code], ["on", true, false]);
  await Acc.newCode({ G, net });
  assert.equal((await Acc.state({ G })).nocode, false);
});

test("a new code made on another device: this device's copy goes, the page asks once (guard.by / guard.t)", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  const t0 = (await G.get("settings", Acc.CODE_T)).v;
  assert.equal(await Acc.staleCheck({ G, guard: { set: true, by: "me", t: t0 + 50 }, me: "me" }), false, "my own new code");
  assert.equal(await Acc.staleCheck({ G, guard: { set: true, by: "other", t: t0 - 5 }, me: "me" }), false, "older than my copy");
  assert.equal(await Acc.staleCheck({ G, guard: { set: true, by: "other", t: t0 + 50 }, me: "me" }), true);
  assert.equal(await Acc.code({ G }), "");
  assert.equal((await Acc.state({ G })).staleBy, "other");
});

// box fcb433d (if_t): a box that keeps guard.t and answers 409 guard_changed when the t read before doesn't fit
function ifBox() {
  const net = server();
  net.gt = 0; net.ifs = []; net.by = "me";
  const post0 = net.post.bind(net), put0 = net.rescuePut.bind(net), get0 = net.get.bind(net);
  const check = ift => {
    net.ifs.push(ift);
    if (ift != null && ift !== net.gt) throw Object.assign(new Error("409"), { status: 409, body: { guard_changed: true, guard: { set: true, t: net.gt, by: net.by } } });
  };
  net.post = async (path, body) => { check(body.if_t); await post0(path, body); net.gt = Math.max(net.gt + 1, 1_800_000_000); net.by = "me"; return { ok: true, t: net.gt }; };
  net.rescuePut = async (seed, rid, data, main = null, ifT = null) => { check(ifT); return put0(seed, rid, data, main); };
  net.get = async (...a) => { const r = await get0(...a); if (r.guard) Object.assign(r.guard, { t: net.gt, by: net.by }); return r; };
  return net;
}

test("if_t: the first code sends 0, a new code the t it read; the envelope the t guard/set gave", async () => {
  const G = memStore(), net = ifBox(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  assert.deepEqual(net.ifs, [0, 0], "envelope first, then the code – both „no code yet“");
  const t1 = net.gt;
  net.ifs.length = 0;
  await Acc.newCode({ G, net });
  assert.deepEqual(net.ifs, [t1, net.gt], "guard/set with the t read, rescue/put with the new t");
  assert.equal(await G.get("settings", A.PENDING).catch(() => null), null);
});

test("if_t: another device set a code in between -> nothing written, the copy goes, „Your new code is on …“", async () => {
  const G = memStore(), net = ifBox(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  const get1 = net.get;
  net.get = async (...a) => { const r = await get1(...a); net.gt += 5; net.by = "other"; return r; };   // changed right after the read
  await assert.rejects(Acc.newCode({ G, net }), e => e.kind === "guard_changed");
  assert.equal(await Acc.code({ G }), "");
  const st = await Acc.state({ G });
  assert.equal(st.stale, true);
  assert.equal(st.staleBy, "other");
});

test("the tab closed between guard/set and rescue/put: the next round puts the envelope (if_t = its t)", async () => {
  const G = memStore(), net = ifBox(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  A._retry(1);
  const put1 = net.rescuePut;
  net.rescuePut = async () => { throw Object.assign(new Error("offline"), { kind: "net" }); };
  const before = await Acc.code({ G });
  await assert.rejects(Acc.newCode({ G, net }));
  const p = (await G.get("settings", A.PENDING)).v;
  assert.equal(p.t, net.gt);
  assert.notEqual(await Acc.code({ G }), before, "the box has the new code: it is kept here at once");
  assert.equal(await Acc.code({ G }), p.code.match(/.{1,5}/g).join(" "));
  assert.equal(deviceOnly({ g: "*", c: "settings", _k: A.PENDING }), true);
  await G.del("settings", Acc.CODE);   // as if the tab closed before keeping it
  net.rescuePut = put1;
  net.ifs.length = 0;
  await Acc.afterExchange({ G, net });
  assert.deepEqual(net.ifs, [net.gt]);
  assert.equal(await G.get("settings", A.PENDING).catch(() => null), null);
  assert.equal(await Acc.code({ G }), p.code.match(/.{1,5}/g).join(" "), "the next start keeps the code the box has");
});

test("new code after the update: a code from before the day -> silently a new one + the note until „Got it“; newer: nothing", async () => {
  const G = memStore(), net = ifBox(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  const old = await Acc.code({ G });
  await G.del("settings", Acc.CODE);   // the old app kept no code on the device
  net.gt = Acc.CODE_CUTOFF - 100;   // as if set by 0.9.13
  await (await import("../logic/sync.js")).noteGuard(G, await net.get("x", 0));
  let now = 1e12;
  assert.equal(await Acc.afterExchange({ G, net, now: () => now }), true);
  assert.notEqual(await Acc.code({ G }), old);
  assert.equal((await Acc.state({ G })).newNote, true);
  assert.equal(deviceOnly({ g: "*", c: "settings", _k: Acc.NEW_NOTE }), true);
  await Acc.noteSeen(G);
  assert.equal((await Acc.state({ G })).newNote, false);
  now += 3600_000;
  await (await import("../logic/sync.js")).noteGuard(G, await net.get("x", 0));
  assert.equal(await Acc.afterExchange({ G, net, now: () => now }), false, "the new code is past the day");
});

test("new code after the update: two devices at once – the second gets 409 and the line, no note", async () => {
  const G = memStore(), net = ifBox(), S = store();
  await full(G);
  await Acc.create({ G, S, net });
  await G.del("settings", Acc.CODE);
  net.gt = Acc.CODE_CUTOFF - 100;
  await (await import("../logic/sync.js")).noteGuard(G, await net.get("x", 0));
  net.gt = Acc.CODE_CUTOFF + 7; net.by = "other";   // the other device was first
  assert.equal(await Acc.afterExchange({ G, net, now: () => 2e12 }), false);
  const st = await Acc.state({ G });
  assert.deepEqual([st.newNote, st.stale, st.staleBy], [false, true, "other"]);
});

test("the code page stays until „I've noted it“ (legal 09.12.): a mark on this device, never in a file; also after a new code", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await Acc.create({ G, S, net });
  let st = await Acc.state({ G });
  assert.equal(st.unnoted, true, "after Create: not confirmed yet – a reload shows the page again");
  assert.equal(st.unnotedNew, false);
  const mark = (await G.get("settings", Acc.UNNOTED)).v;
  assert.equal(JSON.stringify(mark).includes(code.replace(/ /g, "")), false, "the mark holds no code");
  assert.equal(deviceOnly({ g: "*", c: "settings", _k: Acc.UNNOTED }), true, "never in a backup file or a restore");
  await Acc.noted(G);
  assert.equal((await Acc.state({ G })).unnoted, false, "confirmed: gone");
  await Acc.newCode({ G, net });
  st = await Acc.state({ G });
  assert.equal(st.unnoted, true, "a new code: the page again");
  assert.equal(st.unnotedNew, true, "with „This is your new code …“");
  await Acc.noted(G);
  assert.equal((await Acc.state({ G })).unnoted, false);
});

test("the code page (legal 09.12.): four lines in this order, the key „I've noted it“, after a reload the code behind „Show“", () => {
  const T = readFileSync(new URL("../i18n/account.js", import.meta.url), "utf8");
  assert.ok(T.includes(`"Keep this {key} outside this device – on paper or in a password manager."`));
  assert.ok(T.includes(`"Bewahre den {Key} außerhalb dieses Geräts auf – auf Papier oder im Passwort-Manager."`));
  assert.ok(T.includes(`"If no device is left, only this {key} gets your online backup back."`));
  assert.ok(T.includes(`"Ist kein Gerät mehr da, holt nur dieser {Key} deine Online-Sicherung zurück."`));
  assert.ok(T.includes(`ac_red_we: ["We don't know it and can't send it to you.", "Wir kennen ihn nicht und können ihn dir nicht schicken."]`));
  assert.ok(T.includes(`ac_noted: ["I've noted it", "Ich habe ihn notiert"]`));
  assert.equal(T.includes("Then only your own backup is left."), false, "the old red line 2 is gone");
  const U = readFileSync(new URL("../pages/account-ui.js", import.meta.url), "utf8");
  assert.ok(U.includes('${p(a("ac_red1"), "ac-redl")}${p(a("ac_red2"), "ac-redl")}${p(a("ac_red_we"), "ac-redl")}${p(a("ac_red3"), "ac-redl")}'), "order 1, 2, 3 (a must), 183 days");
  assert.ok(U.includes("codeBox(ui.made || again, !!ui.made || !!ui.shown)"), "just made: shown; after a reload: behind „Show“");
  assert.ok(U.includes('key("done", a("ac_noted"), "on")'));
  assert.ok(U.includes('if (k === "done") { await A.noted(g);'), "the mark goes only on the key");
});

// D (Oliver/legal 09.12.2026, box c1219d8): a new key by hand at most once an hour; after removing a device it comes by itself
test("the hourly lock: 429 code_wait -> key_wait with the box's time, „again from“ in the state, nothing else changes", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code: c1 } = await Acc.create({ G, S, net });
  await Acc.noted(G);
  const until = Math.trunc(Date.now() / 1000) + 1800;
  const post0 = net.post;
  net.post = async () => { throw Object.assign(new Error("429"), { status: 429, kind: "key_wait", until, body: { code_wait: true, until, retry_after: 1800 } }); };
  await assert.rejects(Acc.newCode({ G, net }), e => e.kind === "key_wait" && e.until === until);
  assert.equal(await Acc.code({ G }), c1, "the old key stays");
  assert.equal((await Acc.state({ G })).waitUntil, until);
  assert.ok(!(await G.get("settings", "sync_rescue_pending")), "nothing pending: the box said no");
  net.post = post0;
  const { code: c2 } = await Acc.newCode({ G, net });
  assert.notEqual(c2, c1);
  assert.equal((await Acc.state({ G })).waitUntil, 0, "the line goes with the new key");
});

test("the key due after removing (legal c1/c2): afterExchange makes it when due – then the note page until noted", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code: c1 } = await Acc.create({ G, S, net });
  await Acc.noted(G);
  const at = Date.now() + 60_000;
  await G.put("settings", { id: Acc.KEY_DUE, v: { at } });
  assert.equal((await Acc.state({ G })).keyDue, at, "„New account key comes at hh:mm“");
  assert.equal(await Acc.afterExchange({ G, net, now: () => at - 1 }), false, "not yet");
  assert.equal(await Acc.code({ G }), c1);
  assert.equal(await Acc.afterExchange({ G, net, now: () => at + 1 }), true);
  const st = await Acc.state({ G });
  assert.notEqual(await Acc.code({ G }), c1);
  assert.equal(st.keyDue, 0);
  assert.equal(st.keyNew, true, "„Your account key is new now …“");
  assert.equal(st.unnoted, true); assert.equal(st.unnotedNew, true, "PC = web (legal r3): the note page");
});

test("new devices (legal e): the first look takes the list as seen; a new one shows until „OK“", async () => {
  const G = memStore();
  const devs = [{ me: true, rid: "d1" }, { rid: "d2" }];
  assert.deepEqual(await Acc.newDevices({ G, devices: devs }), []);
  const more = [...devs, { rid: "d3", name: "Tablet" }];
  assert.deepEqual((await Acc.newDevices({ G, devices: more })).map(d => d.rid), ["d3"]);
  await Acc.newDevicesSeen({ G, devices: more });
  assert.deepEqual(await Acc.newDevices({ G, devices: more }), []);
});

// D, PC = web (lead 09.12., PC d337c8f7 join_hold, Fassung A 30.11.): signing in with data on both sides asks first
async function vaultWithDeck(seed) {
  const SY = await import("../logic/sync.js"), { Clock, op } = await import("../logic/syncops.js");
  let version = 0, items = [], T = 1_793_600_000_000;
  const v = {
    async get(s, since) { return { version, items: since < version ? items.filter(i => i.seq > since) : [] }; },
    async put(s, kind, base, data) { version += 1; if (kind === "snap") items = []; items.push({ seq: version, kind, data, t: 0 }); return { ok: true, version }; },
  };
  const G = memStore(), clock = new Clock("pcpc", 0, 0, () => (T += 1000));
  const o = op(clock, "mtg/decks", "pc-deck", { s: { name: "PC" }, create: true });
  await G.put("sync_ops", { id: o.o, op: o });
  await SY.exchange({ G, net: v, seed, dev: "pcpc", now: () => T, takeAll: async () => {} });
  return v;
}
const phoneWith = (G2, docs, calls = []) => ({ ...phone(G2, calls), async backup() { return { docs }; },
  async setAside(sum, why) { calls.push("aside " + why); return { id: "as1" }; } });

test("signin, data on both sides with other counts: „join“, nothing changed until the answer; merge sets aside first", async () => {
  const G = memStore(), net = server();
  await full(G);
  const { code } = await Acc.create({ G, S: store(), net });
  const v = await vaultWithDeck(await A.seed(G));
  net.get = v.get;
  const G2 = memStore(), calls = [];
  await full(G2);
  const S2 = phoneWith(G2, [{ g: "mtg", c: "decks", _k: "a" }, { g: "mtg", c: "decks", _k: "b" }], calls);
  net.calls.length = 0;
  assert.deepEqual(await Acc.signin({ G: G2, S: S2, net, code }), { result: "join" });
  assert.equal(await A.seed(G2), null, "not signed in yet");
  assert.ok(!net.calls.includes("register"), "nothing at the box");
  assert.deepEqual(calls, []);
  const h = await Acc.joinHold({ G: G2 });
  assert.equal(h.here.decks, 2); assert.equal(h.there.decks, 1); assert.equal(h.other, null);
  assert.equal(deviceOnly({ g: "*", c: "settings", _k: Acc.JOIN_HOLD }), true, "the hold (with the key) stays on this device");
  // the hold survives a reload: it is in G; the answer
  assert.deepEqual(await Acc.joinAnswer({ G: G2, S: S2, net, kind: "merge" }), { result: "ok" });
  assert.equal(calls[0], "aside merge", "set aside FIRST (Undo)");
  assert.ok(!calls.includes("drop"), "merged: nothing dropped");
  assert.equal(await A.seed(G2), await A.seed(G));
  assert.equal(await Acc.joinHold({ G: G2 }), null);
  assert.deepEqual((await G2.get("settings", "sync_merged")).v.id, "as1");
  assert.equal(await Acc.code({ G: G2 }), code);
});

test("signin, „Don't merge“ › Cancel: the hold goes, nothing signed in, nothing set aside", async () => {
  const G = memStore(), net = server();
  await full(G);
  const { code } = await Acc.create({ G, S: store(), net });
  net.get = (await vaultWithDeck(await A.seed(G))).get;
  const G2 = memStore(), calls = [];
  await full(G2);
  const S2 = phoneWith(G2, [{ g: "mtg", c: "decks", _k: "a" }, { g: "mtg", c: "decks", _k: "b" }], calls);
  assert.deepEqual(await Acc.signin({ G: G2, S: S2, net, code }), { result: "join" });
  assert.deepEqual(await Acc.joinAnswer({ G: G2, S: S2, net, kind: "" }), { result: "cancelled" });
  assert.equal(await Acc.joinHold({ G: G2 }), null);
  assert.equal(await A.seed(G2), null);
  assert.deepEqual(calls, []);
  assert.deepEqual(await Acc.joinAnswer({ G: G2, S: S2, net, kind: "merge" }), { result: "none" });
});

test("signin without a question: this side empty or the same counts -> merged at once, nothing set aside", async () => {
  const G = memStore(), net = server();
  await full(G);
  const { code } = await Acc.create({ G, S: store(), net });
  net.get = (await vaultWithDeck(await A.seed(G))).get;
  for (const docs of [[], [{ g: "mtg", c: "decks", _k: "a" }]]) {
    const G2 = memStore(), calls = [];
    await full(G2);
    assert.deepEqual(await Acc.signin({ G: G2, S: phoneWith(G2, docs, calls), net, code }), { result: "ok" }, JSON.stringify(docs));
    assert.ok(!calls.some(c => c.startsWith("aside")) && !calls.includes("drop"), "nothing set aside or dropped");
    assert.equal(await Acc.joinHold({ G: G2 }), null);
    assert.equal((await G2.get("settings", "sync_takeover_out")), null, "merged, not „mine“");
  }
  // the vault without decks etc. (only the device list / the shared key): merged too – never a takeover („mine“)
  const G3 = memStore(), net3 = server();
  await full(G3);
  const { code: c3 } = await Acc.create({ G: G3, S: store(), net: net3 });
  const G4 = memStore();
  await full(G4);
  assert.deepEqual(await Acc.signin({ G: G4, S: phoneWith(G4, [{ g: "mtg", c: "decks", _k: "a" }]), net: net3, code: c3 }), { result: "ok" });
  assert.equal(await G4.get("settings", "sync_takeover_out"), null, "no takeover snap over the account's vault");
});
