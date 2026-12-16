// Review H1-1 (08.11.): a 410 is judged with the seed the failed request was signed with – if this device already holds
// another identity (a second tab followed first, a late request after a move), it only boots again; it never takes
// itself for removed and never drops its identity or device keys.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as K from "../logic/rekey.js";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

test("an old request's 410 after this device already moved on: nothing dropped, only a reboot", async () => {
  const kv = (() => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; })();
  DK._setDefault(kv);
  try {
    const G = memStore(), oldSeed = await Id.newSeed(), newSeed = await Id.newSeed();
    await G.put("settings", { id: "sync_seed", v: newSeed });   // already followed (another tab)
    const keys = await DK.mine();
    const net = { t: () => 1, post: async () => { throw Object.assign(new Error("404"), { status: 404 }); } };
    const r = await K.movedAway({ G, net, used: oldSeed }, { moved: true, per_device: true });
    assert.equal(r, "followed");
    assert.equal((await G.get("settings", "sync_seed")).v, newSeed, "identity kept");
    assert.equal(await G.get("settings", "identity_gone"), null, "not marked removed");
    assert.equal((await DK.mine()).dev_id, keys.dev_id, "device keys kept");
  } finally { DK._setDefault(null); }
});
