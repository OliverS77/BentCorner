// The protection code's state from /v1/poll (08.11.): a device whose join request waits doesn't exchange – „Your ID“
// (foreign device) must still know whether the ID has a code to offer „Take over with protection code“.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as P from "../logic/pollrun.js";

globalThis.addEventListener ??= () => {};
globalThis.dispatchEvent ??= () => true;
globalThis.document ??= { visibilityState: "visible", addEventListener() {} };

test("poll says guard set -> settings sync_guard {set: true}", async () => {
  const m = new Map([["sync_seed", { id: "sync_seed", v: "00".repeat(32) }], ["sync_ver", { id: "sync_ver", v: 3 }]]);
  const G = { get: async (s, id) => m.get(id) || null, put: async (s, d) => { m.set(d.id, d); }, del: async (s, id) => { m.delete(id); } };
  const client = { poll: async () => ({ vault_version: 3, box_n: 0, guard: { set: true }, guard_request: null }) };
  const parts = async () => ({ G, R: { status: () => ({ on: true }), now() {}, quiet() {} },
    U: { relayOn: async () => false, pollNow() {}, quiet() {}, autoDue: () => false } });
  P._reset(); P._setDeps({ parts, client }, true);
  await P._tick();
  assert.deepEqual(m.get("sync_guard")?.v, { set: true, request: null, salt: null });
  P._reset(); P._setDeps(null, false);
});
