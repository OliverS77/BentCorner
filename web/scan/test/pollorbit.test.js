// logic/pollrun.js – the mailbox switched on later (lead 07.11.): the Orbit level changes on the profile page
// ("bc-orbit") and the minute question starts at once – not only at the next start of the app.
import { test } from "node:test";
import assert from "node:assert/strict";

const bus = new EventTarget();
globalThis.addEventListener = bus.addEventListener.bind(bus);
globalThis.dispatchEvent = bus.dispatchEvent.bind(bus);
globalThis.document = { visibilityState: "visible", addEventListener() {} };
globalThis.fetch = async () => { throw new Error("no network in this test"); };
const P = await import("../logic/pollrun.js");
const settle = ms => new Promise(r => setTimeout(r, ms));

test("Orbit up later (the mailbox on, no sync): the question starts at once", async () => {
  let mail = false, polls = 0;
  const G = { get: async (store, id) => ({ sync_seed: { id, v: "00".repeat(32) }, sync_ver: { id, v: 0 } })[id] || null, put: async () => {} };
  const parts = async () => ({ G, R: { status: () => ({ on: false }), now() {}, quiet() {} },
    U: { relayOn: async () => mail, pollNow() {}, quiet() {}, autoDue: () => false } });
  P._reset(); P._setDeps({ parts, client: { poll: async () => { polls++; return { vault_version: 0, box_n: 0 }; } } }, true);
  await P.boot();                 // the app's start: nothing wanted yet
  await settle(3200);             // boot asks after 3 s – nothing to ask for
  assert.equal(polls, 0);
  assert.equal(P._state().on, false);
  mail = true;                    // Near/Full Orbit: friends shown – the mailbox is on
  dispatchEvent(new Event("bc-orbit"));
  await settle(200);
  assert.equal(polls, 1, "asked at once");
  assert.equal(P._state().on, true);
  P._reset(); P._setDeps(null, false);
});
