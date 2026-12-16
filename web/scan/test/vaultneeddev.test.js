// 0.9.15 (Gordon/bentcorner 14.12.2026, backlog i): vault/get and the minute question only for enrolled devices.
// An enrolled device signs both with its device key (dev_id + sig_dev over the same line); a box with VAULT_NEED_DEV
// refuses vault/get without it (403 dev_required) and answers poll only with the device + guard fields
// (dev_required: true). The page then neither exchanges nor fetches the mailbox. PC = web (tests/test_vault_needdev.py).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import * as P from "../logic/pollrun.js";
import { vaultClient } from "../logic/vaultnet.js";
import { _setJoined } from "../logic/boxgate.js";
_setJoined(async () => true);   // Full Orbit with the age answered – the gate itself: test/boxgate.test.js

globalThis.addEventListener ??= () => {};
globalThis.dispatchEvent ??= () => {};
globalThis.document ??= { visibilityState: "visible", addEventListener() {} };

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };

test("vault/get and poll: dev_id + sig_dev over the line once this device is registered, nothing before", async () => {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed(), sent = [];
  const fetch = async (url, o) => { sent.push([url.replace("http://box", ""), JSON.parse(o.body)]); return new Response("{\"version\":0}", { status: 200 }); };
  const c = vaultClient({ base: "http://box", fetch, test: false });
  await c.get(seed, 5);
  await c.poll(seed);
  for (const [p, b] of sent) { assert.equal(b.sig_dev, undefined, p); assert.equal(b.dev_id, undefined, p); }
  await DK.register({ net: { t: () => 1, post: async () => ({ ok: true }) }, seed, kv });
  const me = await DK.mine(kv), pk = await Id.signPk(seed);
  sent.length = 0;
  await c.get(seed, 5);
  await c.poll(seed);
  assert.deepEqual(sent.map(([p]) => p), ["/v1/vault/get", "/v1/poll"]);
  for (const [p, b] of sent) {
    const line = p === "/v1/poll" ? `poll|${b.code}|${b.t}` : `vault_get|${b.code}|5|${b.t}`;
    assert.equal(b.dev_id, me.dev_id, p);
    assert.equal(await Id.verify(pk, line, b.sig), true, p + " sig");
    assert.equal(await Id.verify(me.sign_pk, line, b.sig_dev), true, p + " sig_dev");
  }
  DK._setDefault(null);
});

// the page parts: the sync on, the mailbox on – what the poll answer sets off
const parts = seed => {
  const did = { now: 0, mail: 0 };
  const G = { get: async (store, id) => ({ sync_seed: { id, v: seed }, sync_ver: { id, v: 3 } })[id] || null, put: async () => {}, del: async () => {} };
  return { did, parts: async () => ({ G, R: { status: () => ({ on: true }), now: () => did.now++, quiet() {} },
    U: { relayOn: async () => true, pollNow: () => did.mail++, quiet() {}, autoDue: () => false } }) };
};
const answering = res => ({ poll: async () => res });
const DEV_ONLY = { now: 1, dev_required: true, devices: 2, guard: null, guard_request: null };

async function tickWith(res, registered) {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed();
  if (registered) await DK.register({ net: { t: () => 1, post: async () => ({ ok: true }) }, seed, kv });
  const p = parts(seed);
  P._reset(); P._setDeps({ parts: p.parts, client: answering(res) }, true);
  await P._tick();
  P._reset(); P._setDeps(null, false);
  DK._setDefault(null);
  return p.did;
}

test("not enrolled: dev_required -> no exchange, no mailbox fetch (both would only get 403)", async () => {
  assert.deepEqual(await tickWith({ ...DEV_ONLY }, false), { now: 0, mail: 0 });
});

test("enrolled but refused (dropped by „Delete online“) or a delete marker: the normal path (syncrunner lists first)", async () => {
  assert.equal((await tickWith({ ...DEV_ONLY }, true)).now, 1);
  assert.equal((await tickWith({ ...DEV_ONLY, deleted: 1700000000 }, false)).now, 1);
});

test("a normal answer is unchanged", async () => {
  assert.deepEqual(await tickWith({ vault_version: 4, box_n: 1 }, false), { now: 1, mail: 1 });
});
