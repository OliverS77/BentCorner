// .143 (lead 10.12., PC = web): Gordon's box signs every OTHER device out of the registry at „Delete online“; a device
// that was offline must not fetch from the address any more (a new account may be there). syncrunner.listedHere asks
// /v1/dev/list first: only a valid list (200, not empty) of a device registered here counts; regNote: the poll's
// reg_version moved -> list again before the next fetch.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import { listedHere, regNote } from "../logic/syncrunner.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
const netOf = answer => ({ t: () => 1_794_000_000, calls: 0, async post(path) { assert.equal(path, "/v1/dev/list"); this.calls++; return answer(); } });

test("listedHere: listed / missing (-> emptied) / unknown on an error, an empty list or not registered here", async () => {
  DK._setDefault(kvMem());
  const seed = await Id.newSeed(), me = (await DK.mine()).dev_id;
  assert.equal(await listedHere({ net: netOf(() => ({ list: [{ dev_id: me }] })), seed }), null, "not registered here: never asked");
  await DK.moved(await Id.address(seed));   // registered at this address
  assert.equal(await listedHere({ net: netOf(() => ({ list: [{ dev_id: me }, { dev_id: "d2" }], reg_version: 3 })), seed }), true);
  assert.equal(await listedHere({ net: netOf(() => ({ list: [{ dev_id: "d2" }], reg_version: 4 })), seed }), false, "signed out at the box");
  assert.equal(await listedHere({ net: netOf(() => ({ list: [], reg_version: 4 })), seed }), null, "an empty list: nothing");
  assert.equal(await listedHere({ net: netOf(() => { throw Object.assign(new Error("503"), { status: 503 }); }), seed }), null, "an error: nothing");
  assert.equal(await listedHere({ net: netOf(() => { throw Object.assign(new Error("no answer"), { status: 0, kind: "net" }); }), seed }), null, "no answer: nothing");
  assert.equal(await listedHere({ net: netOf(() => ({})), seed }), null, "no list: nothing");
});

test("regNote: the poll's reg_version against the last list's – moved -> list again", async () => {
  DK._setDefault(kvMem());
  const seed = await Id.newSeed(), me = (await DK.mine()).dev_id;
  await DK.moved(await Id.address(seed));
  await listedHere({ net: netOf(() => ({ list: [{ dev_id: me }], reg_version: 7 })), seed });
  assert.equal(regNote(7), false, "the same version: no list");
  assert.equal(regNote(null), false);
  assert.equal(regNote(8), true, "moved: list before the next fetch");
});
