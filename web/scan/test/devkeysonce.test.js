// Review H1-2 (08.11.): the device key pair is made once – side by side first calls share it, a failed read never makes
// a new pair over the existing one.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as DK from "../logic/devkeys.js";

const slowKv = (fail = false) => {
  const m = new Map(); let reads = 0;
  return { m, get: async k => { reads++; await new Promise(r => setTimeout(r, 15)); if (fail && reads === 1) throw new Error("idb blocked"); return m.get(k); },
           put: async (k, v) => { await new Promise(r => setTimeout(r, 15)); m.set(k, v); }, del: async k => { m.delete(k); } };
};

test("two first calls at once: one pair", async () => {
  const kv = slowKv();
  const [a, b] = await Promise.all([DK.mine(kv), DK.mine(kv)]);
  assert.equal(a.dev_id, b.dev_id);
  assert.equal((await DK.mine(kv)).dev_id, a.dev_id);
});

test("a failed read: an error, never a new pair over the stored one", async () => {
  const kv = slowKv();
  const first = await DK.mine(kv);
  const flaky = { ...kv, get: (() => { let n = 0; return async k => { if (n++ === 0) throw new Error("idb blocked"); return kv.m.get(k); }; })() };
  await assert.rejects(DK.mine(flaky));
  assert.equal((await DK.mine(kv)).dev_id, first.dev_id, "the stored pair is untouched");
});
