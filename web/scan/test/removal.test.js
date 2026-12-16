// D (Oliver/lead/legal 12.11.2026, PC = web): removed from the group -> a copy (30 days, no codes or keys), then the
// data goes. Only „removed / signed out while others stay“ – never the group deleted elsewhere, never an older mark.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as RM from "../logic/removal.js";
import { memStore } from "./fakes.js";

const S = (c, _k, extra = {}) => ({ g: "*", c, _k, ...extra });
const M = (c, _k, extra = {}) => ({ g: "mtg", c, _k, ...extra });

test("the copy: the content and the page's settings – never the ID, codes, keys or friends' shared data", () => {
  const yes = [M("items", "u1"), M("decks", "d1"), M("lists", "wishlist"), M("lists", "binders"), M("sessions", "s1"),
    S("settings", "profile"), S("settings", "device_name_x"), S("settings", "orbit"), S("settings", "game_best"), S("offers", "o1"),
    S("pending_trades", "t1"), M("friends", "f1", { source: "file" })];
  const no = [S("settings", "sync_seed"), S("settings", "sync_guard"), S("settings", "sync_rescue_ok"), S("settings", "relay"),
    S("settings", "identity_gone"), S("settings", "forget_pending"), S("sync_ops", "1"), S("sync_state", "state"), S("sync_meta", "m"),
    M("friends", "f2", { source: "relay" }), S("settings", "board_key"), S("settings", "secret_x")];
  for (const d of yes) assert.equal(RM.keepInCopy(d), true, `${d.c}/${d._k} goes into the copy`);
  for (const d of no) assert.equal(RM.keepInCopy(d), false, `${d.c}/${d._k} never`);
});

test("which marks delete: removed (per_device) and signed out by a named device – only with the 0.9.7 mark, once", () => {
  assert.equal(RM.wipes({ removed: true, wipe: true }), true);
  assert.equal(RM.wipes({ by: "PC 1", wipe: true }), true);
  assert.equal(RM.wipes({ by: null }), false, "the group / online backup deleted elsewhere (plain gone): everything stays");
  assert.equal(RM.wipes({ removed: true }), false, "an older mark (data stayed back then) never deletes later");
  assert.equal(RM.wipes({ removed: true, wipe: true, wiped: true }), false, "done once");
  assert.equal(RM.wipes(null), false);
});

test("wipeHere: the copy first, then the data goes, then the note; a copy that fails deletes nothing", async () => {
  const G = memStore(), calls = [];
  let job = null;   // L4b part 2: the note rides with the copy (one record), wipeRemoved writes it after the data went
  const St = { REMOVED_DAYS: 30,
    async makeRemovedCopy({ kind, keep, then }) { calls.push(["copy", kind, keep === RM.keepInCopy]); job = then; return { id: "r-1", until: 99 }; },
    async wipeRemoved() { calls.push(["wipe"]); for (const o of job.put) await G.put("settings", o); for (const id of job.del) await G.del("settings", id).catch(() => {}); },
  };
  await RM.wipeHere({ S: St, G, kind: "removed", gone: { removed: true, wipe: true, at: 5 } });
  assert.deepEqual(calls, [["copy", "removed", true], ["wipe"]]);
  assert.deepEqual((await G.get("settings", "identity_gone")).v, { removed: true, wipe: true, at: 5, wiped: true });
  await RM.wipeHere({ S: St, G, kind: "off", now: 7 });
  assert.deepEqual((await G.get("settings", "removed_note")).v, { at: 7, until: 7 + 30 * 86400 * 1000 });
  const bad = { async makeRemovedCopy() { throw new Error("full"); }, async wipeRemoved() { calls.push(["WIPED"]); } };
  await assert.rejects(RM.wipeHere({ S: bad, G, kind: "off" }));
  assert.equal(calls.some(c => c[0] === "WIPED"), false, "no copy, no wipe");
});

test("rekey.movedAway: removed / per_device / named -> the wipe mark, never „account deleted“; {gone, forgot} (box 57322b8) -> sync_deleted, emptied like „Delete online“; a bare {gone} -> never „account deleted“", async () => {
  const K = await import("../logic/rekey.js"), DK = await import("../logic/devkeys.js"), Id = await import("../logic/identity.js");
  const run = async (data, { registered }) => {
    const kv = (() => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; })();
    DK._setDefault(kv);
    try {
      const G = memStore(), seed = await Id.newSeed();
      await G.put("settings", { id: "sync_seed", v: seed });
      if (registered) await DK.moved(await Id.address(seed));   // this device's keys are listed at that address
      const net = { t: () => 1, post: async () => { throw Object.assign(new Error("410"), { status: 410, body: { gone: true } }); } };
      const r = await K.movedAway({ G, net, used: seed }, typeof data === "function" ? await data(seed) : data);
      return { r, gone: (await G.get("settings", "identity_gone"))?.v || null, deleted: (await G.get("settings", "sync_deleted"))?.v || null };
    } finally { DK._setDefault(null); }
  };
  for (const registered of [true, false]) {
    const rm = await run({ gone: true, removed: true }, { registered });
    assert.equal(rm.r, "gone");
    assert.equal(RM.wipes(rm.gone), true, `removed (registered ${registered}): the copy, then the data goes`);
    assert.equal(rm.gone.removed, true);
    assert.equal(rm.deleted, null, "removed is never „account deleted“");
    const fg = await run({ gone: true, forgot: true }, { registered });
    assert.equal(fg.r, "gone");
    assert.equal(RM.wipes(fg.gone), false, `forgot (registered ${registered}): not the removed way`);
    // .144 (Oliver via Gordon 10.12.): „Delete everything, online too“ elsewhere = the account deleted – the window empties
    assert.deepEqual([fg.deleted?.by, fg.deleted?.forgot], [null, true], `{gone, forgot} (registered ${registered}): the account deleted (no name)`);
    // lead 10.12.: a bare {gone} is no sure sign (moved address, an old removal, dev/fwd) – the old way, never emptied
    const bare = await run({ gone: true }, { registered });
    assert.equal(bare.r, "gone");
    assert.equal(bare.deleted, null, `bare gone (registered ${registered}): never „account deleted“`);
    assert.equal(RM.wipes(bare.gone), false);
  }
  const pd = await run({ moved: true, per_device: true }, { registered: true });
  assert.equal(RM.wipes(pd.gone), true, "per_device without an own envelope: removed");
  assert.equal(pd.deleted, null);
  // legal 10.12. (the counter-check, PC = performance's test): every „removed“ form is never „account deleted“
  const { vaultSeal } = await import("../logic/pairing.js");
  for (const registered of [true, false]) {
    const named = await run(async seed => ({ gone: true, by: await vaultSeal(seed, { name: "Handy" }) }), { registered });
    assert.equal(named.deleted, null, `signed out by a named device (registered ${registered}): never „account deleted“`);
    const both = await run({ gone: true, removed: true, per_device: true }, { registered });
    assert.equal(both.deleted, null, `gone + removed + per_device (registered ${registered})`);
  }
  const pdu = await run({ moved: true, per_device: true }, { registered: false });
  assert.equal(pdu.deleted, null, "per_device, not registered");
});

test("signing out: only „with other devices“ (off-leave) deletes; keep/delete the online backup (the last device) don't", () => {
  const src = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf-8");
  assert.match(src, /on\("off-leave", \(\) => offDo\(false, null, \{ wipe: true \}\)\)/);
  assert.match(src, /on\("off-keep", \(\) => offDo\(false\)\)/);
  assert.match(src, /on\("off-del", \(\) => offDo\(true\)\)/);
  // anything unsent first, then the copy, then the data
  assert.match(src, /if \(wipe\) \{[^]*?R\.flush\(\{ wait: 15_000 \}\)[^]*?DK\.leave[^]*?wipeHere\(\{ S, G: G\(\), kind: "off" \}\)/);
});
