// Gordon's A9 (performance 08.11., PC = web): no „new code“ that hands the new seed to everyone with the OLD seed – a
// 410 with a „fwd“ sealed by the old vault key is never followed (a seed thief could pull the devices onto its ID).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as K from "../logic/rekey.js";
import * as Id from "../logic/identity.js";
import { vaultSeal } from "../logic/pairing.js";
import { memStore } from "./fakes.js";

test("an old-key fwd is never followed: the device is signed out, not moved onto that seed", async () => {
  const old = await Id.newSeed(), theirs = await Id.newSeed();
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: old });
  const fwd = await vaultSeal(old, { v: 1, seed: theirs, code: await Id.address(theirs) });
  assert.equal(await K.movedAway({ G }, { fwd }), "gone");
  assert.notEqual((await G.get("settings", "sync_seed")).v, theirs);
});

test("rekey has no whole-ID change any more – neither „new“ nor „remove“; an ID moves only by removing one device", () => {
  assert.equal(K.change, undefined);   // lead 10.11.: ballast (A9 took „new“, B5's removeOne replaced „remove“)
  assert.equal(K.MODES, undefined);
  assert.equal(typeof K.removeOne, "function");
});
