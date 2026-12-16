// A typo'd generated protection code (wrong check character) is „this code isn't right“ like the box's 403 – not a
// general error, nothing sent (performance desk-joinwrong 7742011b, PC = web).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Gd from "../logic/guard.js";
import { guardState } from "../pages/guardfield.js";

test("ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ (check character wrong): 403 guard_wrong, the field's „wrong“ line", async () => {
  const salt = "oKGio6SlpqeoqaqrrK2urw==";
  let err = null;
  try { await Gd.mainOf("ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ", salt); } catch (e) { err = e; }
  assert.equal(err?.status, 403);
  assert.equal(err?.body?.guard_wrong, true);
  assert.equal(err?.body?.main_required, true);
  assert.deepEqual(guardState(err), { need: "wrong" });
  await assert.rejects(Gd.mainOf("", salt), e => e.status === 403);
  await assert.rejects(Gd.mainOf("Mein eigener langer Code 2026!", null), e => e.code === "nosalt", "no salt stays its own");
});
