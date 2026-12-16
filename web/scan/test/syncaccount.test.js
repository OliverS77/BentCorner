// logic/syncaccount.js – "Back up data online, encrypted" (Oliver/lead/legal 06.11.2026): prepare is local only,
// nothing on the server before the last 5 characters are confirmed; switching off deletes vault and envelope; a new
// code replaces the envelope (the old code no longer opens anything); restoring never tells whether a backup exists.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as A from "../logic/syncaccount.js";
import { normRescue, rescueId, rescueOpen } from "../logic/rescue.js";
import { memStore } from "./fakes.js";
import { mainOf } from "../logic/guard.js";
import { readFileSync } from "node:fs";

// the word list (codestrength.loadWords fetches it): Node's fetch has no file:// – served from the file here
const fetch0 = globalThis.fetch;
globalThis.fetch = async (u, ...a) => (String(u).startsWith("file:") ? new Response(readFileSync(new URL(String(u)))) : fetch0(u, ...a));

function server() {
  const calls = [], envelopes = new Map();
  return {
    calls, envelopes,
    async register() { calls.push("register"); return { ok: true }; },
    async rescuePut(seed, rid, data, main = null) { calls.push("rescue_put"); this.putMain = main?.pk ?? null; for (const [k, v] of envelopes) if (v.seed === seed) envelopes.delete(k); envelopes.set(rid, { seed, data }); return { ok: true }; },
    async rescueDel(seed) { calls.push("rescue_del"); for (const [k, v] of envelopes) if (v.seed === seed) envelopes.delete(k); return { ok: true }; },
    async rescueGet(rid) {
      calls.push("rescue_get");
      if (!envelopes.has(rid)) throw Object.assign(new Error("404"), { status: 404, kind: "other" });
      return { data: envelopes.get(rid).data };
    },
    async del() { calls.push("vault_del"); return { ok: true }; },
    t: () => 1_794_000_000,
    guard: null,
    async post(path, body) {   // the protection code (guard.js): only /v1/guard/set here
      assert.equal(path, "/v1/guard/set");
      // set already: a change only with the previous code (box.py _need_main; the signature itself is checked in the
      // real-box run labs/web-synctest/ownsetup-box.mjs)
      if (this.guard && !body.sig_main) throw Object.assign(new Error("403"), { status: 403, body: { main_required: true } });
      calls.push("guard_set");
      this.guard = body.main_pk;
      this.salt = body.salt || this.salt;   // S5 (box 8597915): the ID's salt, set with the first code, kept after
      return { ok: true };
    },
    async get() { calls.push("vault_get"); return { version: 0, items: [], guard: this.guard ? { set: true, salt: this.salt } : null, guard_request: null }; },
  };
}
const store = () => ({ on: null, async setSync(v) { this.on = v; return v; } });
const full = async G => G.put("settings", { id: "orbit", level: "full" });

test("prepare is local only; a wrong last-5 changes nothing; the right one uploads and turns on", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await A.prepare({ G });
  assert.deepEqual(net.calls, []);
  assert.equal(await A.seed(G), null);   // not stored before the confirmation
  assert.equal(await A.confirm({ G, S, net, last5: "ZZZZZ" }), false);
  assert.deepEqual(net.calls, []);
  const last5 = normRescue(code).slice(-5).toLowerCase();
  assert.equal(await A.confirm({ G, S, net, last5 }), true);
  assert.deepEqual(net.calls, ["register", "vault_get", "rescue_put", "guard_set"], "one code (bug 1, lead 12.11.): the FIRST code puts its envelope first, then the protection code");
  assert.equal(net.putMain, null, "the first code's envelope goes up before any code is set: signed by the ID only (box: sig_main only once a code is set)");
  assert.equal(S.on, true);
  assert.deepEqual(await A.backupState({ G }), { full: true, on: true, asked: true, seed: true, confirmed: true, nocode: false, guard: true, active: true });
});

test("own code: too weak -> {kind: \"weak\"}, nothing sent; strong -> protection code + envelope, the same key as the generated way", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await assert.rejects(A.confirmOwn({ G, S, net, code: "passwort123" }), e => e.kind === "weak");
  assert.deepEqual(net.calls, []);
  assert.equal(S.on, null);
  const own = "Kupfer Möwe tanzt leise über 7 Dächer";
  assert.equal(await A.confirmOwn({ G, S, net, code: own }), true);
  assert.deepEqual(net.calls, ["register", "vault_get", "rescue_put", "guard_set"]);
  assert.equal(net.guard, (await mainOf(own, net.salt)).pk);
  assert.equal(await A.seedOf({ net, code: own }), await A.seed(G), "the code opens its envelope");
  const st = await A.backupState({ G });
  assert.equal(st.active, true);
  assert.equal(st.confirmed, true);
});

test("without a code: on, no envelope, no protection code; a code set later clears the mark; off clears it too", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  assert.equal(await A.startWithout({ G, S, net }), true);
  assert.deepEqual(net.calls, ["register"]);
  assert.equal(S.on, true);
  let st = await A.backupState({ G });
  assert.deepEqual([st.active, st.confirmed, st.nocode], [true, false, true]);
  await A.confirmOwn({ G, S, net, code: "Kupfer Möwe tanzt leise über 7 Dächer" });
  st = await A.backupState({ G });
  assert.deepEqual([st.active, st.confirmed, st.nocode], [true, true, false]);
  await A.turnOff({ G, S, net, code: "Kupfer Möwe tanzt leise über 7 Dächer" });   // a code is set: deleting needs it
  st = await A.backupState({ G });
  assert.deepEqual([st.active, st.confirmed, st.nocode], [false, false, false]);
});

test("without a code, no connection: it throws, nothing switched on", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  net.register = async () => { throw Object.assign(new Error("net"), { kind: "net" }); };
  await assert.rejects(A.startWithout({ G, S, net }));
  assert.equal(S.on, null);
  assert.equal((await A.backupState({ G })).active, false);
});

test("no protection code yet (started without): a new code sets the first one without a previous code; backupState.guard", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await A.startWithout({ G, S, net });
  assert.equal((await A.backupState({ G })).guard, false);
  const own = "Kupfer Möwe tanzt leise über 7 Dächer";
  await assert.rejects(A.renewCode({ G, net, own: "kurz1" }), e => e.kind === "weak");
  const { code } = await A.renewCode({ G, net, own });
  assert.equal(code, own);
  assert.equal(net.guard, (await mainOf(own, net.salt)).pk);
  const st = await A.backupState({ G });
  assert.deepEqual([st.guard, st.confirmed, st.nocode], [true, true, false]);
  // confirmOwn on an address whose code is set elsewhere (the PC): need_old, nothing sent
  const n0 = net.calls.length;
  await assert.rejects(A.confirmOwn({ G, S, net, code: "noch ein ganz anderer langer Code 99" }), e => e.kind === "need_old");
  assert.deepEqual(net.calls.slice(n0), ["register", "vault_get"]);
});

test("deleting with a protection code set (faf6385): none given -> need_code before anything is sent; given -> signed; without a code as before", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S, net, last5: normRescue(code).slice(-5) });
  const n0 = net.calls.length;
  await assert.rejects(A.turnOff({ G, S, net }), e => e.kind === "need_code");
  assert.deepEqual(net.calls.slice(n0), [], "nothing sent");
  assert.equal(S.on, true);
  const mains = [];
  net.del = async (seed, main) => { mains.push(main); net.calls.push("vault_del"); return { ok: true }; };
  const rd = net.rescueDel.bind(net);
  net.rescueDel = async (seed, main) => { mains.push(main); return rd(seed); };
  assert.deepEqual(await A.turnOff({ G, S, net, code }), { deleted: true });
  assert.equal(mains.length, 2);
  assert.ok(mains.every(m => m && m.pk === net.guard), "both deletions signed with the code's key");
  // without a protection code: no key, exactly as before
  const G2 = memStore(), net2 = server(), S2 = store();
  await full(G2);
  await A.startWithout({ G: G2, S: S2, net: net2 });
  const m2 = [];
  net2.del = async (seed, main) => { m2.push(main); return { ok: true }; };
  assert.deepEqual(await A.turnOff({ G: G2, S: S2, net: net2 }), { deleted: true });
  assert.deepEqual(m2, [null]);
});

test("not Full Orbit: never active, even with the switch on", async () => {
  const G = memStore();
  await G.put("settings", { id: "sync_backup", v: true });
  const st = await A.backupState({ G });
  assert.equal(st.full, false);
  assert.equal(st.active, false);
});

test("a new code: the old one no longer opens anything (legal)", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S, net, last5: normRescue(code).slice(-5) });
  // a protection code is set: without the previous code nothing is sent (performance's desk-needold)
  const n0 = net.calls.length;
  await assert.rejects(A.renewCode({ G, net }), e => e.kind === "need_old");
  assert.deepEqual(net.calls.slice(n0), ["vault_get"], "only asked, nothing sent");
  assert.equal(await A.seedOf({ net, code }), await A.seed(G), "the old code still opens");
  const { code: code2 } = await A.renewCode({ G, net, old: code });
  assert.equal(net.guard, (await mainOf(code2, net.salt)).pk, "the protection code moved with the envelope");
  assert.ok(!net.envelopes.has(await rescueId(normRescue(code))));
  assert.ok(net.envelopes.has(await rescueId(normRescue(code2))));
  assert.equal(await A.seedOf({ net, code }), null);
  assert.equal(await A.seedOf({ net, code: code2 }), await A.seed(G));
});

test("switching off deletes vault AND envelope, the switch goes off, Full Orbit stays", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S, net, last5: normRescue(code).slice(-5) });
  assert.deepEqual(await A.turnOff({ G, S, net, code }), { deleted: true });
  assert.ok(net.calls.includes("vault_del") && net.calls.includes("rescue_del"));
  assert.equal(net.envelopes.size, 0);
  const st = await A.backupState({ G });
  assert.equal(st.on, false);
  assert.equal(st.full, true);
  assert.equal(S.on, false);
});

test("switching off with no connection: it throws and nothing changed here – sync and the switch still on (ports 07.11.)", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S, net, last5: normRescue(code).slice(-5) });
  net.del = async () => { throw Object.assign(new Error("net"), { kind: "net" }); };
  await assert.rejects(A.turnOff({ G, S, net }));
  assert.equal(S.on, true);
  assert.equal((await A.backupState({ G })).active, true);
});

test("restore: anything that doesn't fit is only 'nomatch' (never whether a backup exists)", async () => {
  const G = memStore(), net = server(), S = store();
  assert.deepEqual(await A.restore({ G, S, net, code: "nonsense" }), { ok: false, reason: "nomatch" });
  const { code } = await A.prepare({ G });   // a valid code nobody uploaded
  assert.deepEqual(await A.restore({ G, S, net, code }), { ok: false, reason: "nomatch" });
});

test("the existing user says no: asked, switch off, nothing on the server", async () => {
  const G = memStore();
  await full(G);
  await A.declineAsk({ G });
  assert.deepEqual(await A.backupState({ G }), { full: true, on: false, asked: true, seed: false, confirmed: false, nocode: false, guard: false, active: false });
});

test("restore with the right code: own state set aside first, the identity taken, switch on, sync on", async () => {
  const G = memStore(), net = server(), S0 = store();
  await full(G);
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S: S0, net, last5: normRescue(code).slice(-5) });
  const original = await A.seed(G);
  const G2 = memStore(), calls = [];   // a new phone
  await full(G2);   // restoring is offered in Full Orbit only (rescue-ui) – coupling only there
  const S2 = {
    async backup() { return { docs: [] }; },
    async setAside() { calls.push("aside"); }, async dropSynced() { calls.push("drop"); },
    async setSync(v) { calls.push("sync " + v); await G2.put("settings", { id: "sync_on", v }); return v; },
  };
  assert.deepEqual(await A.restore({ G: G2, S: S2, net, code }), { ok: true });
  assert.deepEqual(calls, ["aside", "drop", "sync true"]);
  assert.equal(await A.seed(G2), original);
  assert.equal((await A.backupState({ G: G2 })).confirmed, true);
});

test("code lost: the request carries the new code's key AND its envelope; a wrong last-5 sends nothing; decline only with the current code", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  const { code: first } = await A.prepare({ G });
  await A.confirm({ G, S, net, last5: normRescue(first).slice(-5) });
  const sent = [];
  const post0 = net.post.bind(net);
  net.post = async (path, body) => {
    if (path === "/v1/guard/set") return post0(path, body);
    sent.push([path, body]);
    if (path === "/v1/guard/decline" && (!body.sig_main || net.wrong)) {
      throw Object.assign(new Error(net.wait ? "429" : "403"), { status: net.wait ? 429 : 403, body: { main_required: true, retry_after: 7 } });
    }
    return path === "/v1/guard/request" ? { ok: true, until: 1_795_209_600 } : { ok: true };
  };
  const { code } = await A.prepareRequest({ G });
  assert.notEqual(code, first);
  assert.equal(await A.confirmRequest({ G, net, last5: "ZZZZZ" }), false);
  assert.deepEqual(sent, [], "nothing sent before the last 5 fit");
  assert.deepEqual(await A.confirmRequest({ G, net, last5: normRescue(code).slice(-5) }), { until: 1_795_209_600 });
  const [[path, body]] = sent;
  assert.equal(path, "/v1/guard/request");
  assert.equal(body.new_pk, (await mainOf(code, net.salt)).pk);
  assert.equal(body.sig_main, undefined, "the request needs no code – any own device may ask");
  assert.equal(body.rid, await rescueId(code), "the envelope goes along, flat (Gordon 07.11.: pending at the server)");
  assert.equal(await rescueOpen(normRescue(code), body.data), await A.seed(G), "the new code opens it");
  const Id = await import("../logic/identity.js");
  const line = Id.line("guard_req", body.code, body.new_pk, body.rid, await Id.digest(body.data), body.t) + "|" + body.salt;   // S5: + salt
  assert.equal(body.salt, net.salt, "the ID keeps its salt");
  const ok = (await import("../vendor/sodium-sumo-0.7.15.mjs")).default;
  await ok.ready;
  const b64 = x => ok.from_base64(x, ok.base64_variants.ORIGINAL);
  assert.ok(ok.crypto_sign_verify_detached(b64(body.sig), new TextEncoder().encode(line), b64(await Id.signPk(await A.seed(G)))),
    "signed: guard_req|code|new_pk|rid|sha256hex(data)|t");
  const g = (await G.get("settings", "sync_guard")).v;
  assert.equal(g.set, true);
  assert.equal(g.request.until, 1_795_209_600);
  assert.equal(await A.confirmRequest({ G, net, last5: normRescue(code).slice(-5) }), false, "once only");
  // decline: wrong code -> code_wrong, too many -> code_wait; the request stays shown; the right one clears it
  net.wrong = true;
  await assert.rejects(A.declineRequest({ G, net, code: "ein ganz falscher Code 4711" }), e => e.kind === "code_wrong");
  net.wait = true;
  await assert.rejects(A.declineRequest({ G, net, code: "ein ganz falscher Code 4711" }), e => e.kind === "code_wait" && e.retryAfter === 7);
  assert.ok((await G.get("settings", "sync_guard")).v.request, "still shown");
  net.wrong = net.wait = false;
  assert.equal(await A.declineRequest({ G, net, code: first }), true);
  assert.equal(sent.at(-1)[0], "/v1/guard/decline");
  assert.deepEqual((await G.get("settings", "sync_guard")).v, { set: true, request: null, salt: net.salt });
});

test("code lost without a protection code set: the server's 409 -> {kind: \"no_code\"}", async () => {
  const G = memStore(), net = server(), S = store();
  await full(G);
  await A.startWithout({ G, S, net });
  net.post = async () => { throw Object.assign(new Error("409"), { status: 409 }); };
  const { code } = await A.prepareRequest({ G });
  await assert.rejects(A.confirmRequest({ G, net, last5: normRescue(code).slice(-5) }), e => e.kind === "no_code");
  assert.equal((await G.get("settings", "sync_guard").catch(() => null))?.v?.request ?? null, null);
});

test("bug 1 (lead 12.11.): another account's envelope under the same rid (409) – the FIRST code sets nothing; a change leaves „half“", async () => {
  A._retry(5);
  const G = memStore(), net = server(), S = store();
  await full(G);
  const put0 = net.rescuePut.bind(net);
  net.rescuePut = async () => { throw Object.assign(new Error("409"), { status: 409 }); };
  await assert.rejects(A.confirmOwn({ G, S, net, code: "Kupfer Möwe tanzt leise über 7 Dächer" }), e => e.kind === "code_taken");
  assert.equal(net.guard ?? null, null, "no protection code set");
  assert.equal(net.calls.includes("guard_set"), false);
  assert.equal((await A.backupState({ G })).confirmed, false);
  net.rescuePut = put0;
  await A.confirmOwn({ G, S, net, code: "Zwölf graue Kraniche über dem stillen Moor" });
  net.rescuePut = async () => { throw Object.assign(new Error("409"), { status: 409 }); };
  await assert.rejects(A.renewCode({ G, net, old: "Zwölf graue Kraniche über dem stillen Moor", own: "Kupfer Möwe tanzt leise über 7 Dächer" }), e => e.kind === "code_taken_half");
  assert.equal((await G.get("settings", A.MISSING))?.v, true, "half: the code is set, its envelope missing");
  net.rescuePut = put0;
  await A.renewCode({ G, net, old: "Kupfer Möwe tanzt leise über 7 Dächer", own: "Blaue Katze springt morgens drei Mal über den Zaun" });
  assert.equal(await G.get("settings", A.MISSING), null, "another code with the one just set as the previous: through");
  A._retry(1000);
});

test("protection code up, envelope not (Gordon's PC finding 07.11.): one more try, else the mark; the same code again without the previous one", async () => {
  A._retry(5);
  const G = memStore(), net = server(), S = store();
  await full(G);
  const own = "Kupfer Möwe tanzt leise über 7 Dächer";
  // the envelope fails once: the second try puts it, no mark
  let fails = 1;
  const put0 = net.rescuePut.bind(net);
  net.rescuePut = async (...a) => { if (fails-- > 0) throw Object.assign(new Error("net"), { kind: "net" }); return put0(...a); };
  await A.confirmOwn({ G, S, net, code: own });
  assert.equal(net.calls.filter(c => c === "rescue_put").length, 1);
  assert.equal(await G.get("settings", A.MISSING), null);
  // a new code, the envelope fails twice: protection code set, the mark, not confirmed, the error as it came
  const own2 = "Zwölf graue Kraniche über dem stillen Moor";
  fails = 2;
  await assert.rejects(A.renewCode({ G, net, old: own, own: own2 }), e => e.kind === "net");
  assert.equal(net.guard, (await mainOf(own2, net.salt)).pk, "the protection code is the new one");
  assert.equal((await G.get("settings", A.MISSING))?.v, true);
  assert.equal((await A.backupState({ G })).confirmed, false);
  // (that a DIFFERENT code without the previous one is refused – sig_main checked by the box – is the real-box run
  // labs/web-synctest/envmiss-box.mjs)
  // the same code again, no previous one: it goes through (sig_main from the code typed), the mark goes
  await A.renewCode({ G, net, own: own2 });
  assert.equal(await G.get("settings", A.MISSING), null);
  assert.equal((await A.backupState({ G })).confirmed, true);
  // without the mark the previous code is needed again
  await assert.rejects(A.renewCode({ G, net, own: own }), e => e.kind === "need_old");
  A._retry(1000);
});

test("library's fbbfd131 (12.11.): a fresh device not yet in the box's device list (403 dev_required) registers itself and tries once more", async () => {
  const DK = await import("../logic/devkeys.js");
  const kv = (() => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; })();
  DK._setDefault(kv);
  try {
    const G = memStore(), net = server(), S = store();
    await full(G);
    let added = 0, refused = 0;
    net.t = () => 1;
    const post0 = net.post?.bind(net);
    net.post = async (path, body) => { if (path === "/v1/dev/add") { added++; return { ok: true }; } return post0(path, body); };
    const put0 = net.rescuePut.bind(net);
    net.rescuePut = async (...a) => {
      if (!(await DK.registered({ net, seed: a[0] }))) { refused++; throw Object.assign(new Error("403"), { status: 403, body: { dev_required: true } }); }
      return put0(...a);
    };
    await A.confirmOwn({ G, S, net, code: "Kupfer Möwe tanzt leise über 7 Dächer" });
    assert.equal(refused, 1, "refused once");
    assert.equal(added, 1, "registered itself");
    assert.equal((await A.backupState({ G })).confirmed, true, "then the code went through");
  } finally { DK._setDefault(null); }
});
