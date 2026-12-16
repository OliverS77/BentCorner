// logic/pollrun.js – the must-have test (lead 07.11., the same as on the PC): the live build (sync flags off), outside
// Full Orbit, the online backup and the mailbox off -> not one question to /v1/poll, no network at all.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Flags from "../logic/buildflags.js";
import * as P from "../logic/pollrun.js";

// a counting fetch: any request at all fails the test
let requests = [];
globalThis.fetch = async (u, o) => { requests.push(String(u)); return new Response("{}", { status: 200 }); };
globalThis.addEventListener ??= () => {};
globalThis.document ??= { visibilityState: "visible", addEventListener() {} };
const settle = ms => new Promise(r => setTimeout(r, ms));

// the parts as the page has them: the sync runner's state, the mailbox switch, the settings
const parts = ({ sync = false, mail = false } = {}) => {
  const did = { now: 0, mail: 0 };
  const G = { get: async (store, id) => ({ sync_seed: { id, v: "00".repeat(32) }, sync_ver: { id, v: 3 } })[id] || null };
  return { did, parts: async () => ({ G, R: { status: () => ({ on: sync }), now: () => did.now++, quiet() {} },
    U: { relayOn: async () => mail, pollNow: () => did.mail++, quiet() {}, autoDue: () => false } }) };
};
const counting = () => { const c = { n: 0, poll: async () => { c.n++; return { vault_version: 3, box_n: 0 }; } }; return c; };

test("the live build: sync flags off – boot, ask, events, burst, a touch: not one request, no timer", async () => {
  assert.equal(Flags.SYNC, false); assert.equal(Flags.RELAY, false); assert.equal(Flags.SYNC_BASE, ""); assert.equal(Flags.RELAY_BASE, "");
  P._reset();
  assert.equal(P._state().built, false);
  requests = [];
  await P.boot();
  P.ask();
  await P.event();
  P.burst();
  await P._tick();
  await settle(50);
  assert.deepEqual(requests, []);
  assert.equal(P._state().timer, false);
});

test("the test build: outside Full Orbit / backup off and mailbox off – no question; on – one", async () => {
  const c = counting();
  // outside Full Orbit the sync runner reports on: false (paused "orbit"); the mailbox off too
  const off = parts({ sync: false, mail: false });
  P._reset(); P._setDeps({ parts: off.parts, client: c }, true);
  requests = [];
  await P._tick();
  await P.event();
  await settle(50);
  assert.equal(c.n, 0, "no /v1/poll");
  assert.deepEqual(requests, [], "no network at all");
  assert.deepEqual(off.did, { now: 0, mail: 0 });
  // the sanity check: coupled in Full Orbit -> the question goes
  const on = parts({ sync: true });
  P._reset(); P._setDeps({ parts: on.parts, client: c }, true);
  await P._tick();
  assert.equal(c.n, 1);
  assert.deepEqual(requests, [], "only through the client");
  P._reset(); P._setDeps(null, false);
});
