// Why the waiting deletion („Alles löschen, auch online“ offline) can't hang on a protection code (ports/lead 10.11.,
// box 8597915; against the real box: labs/web-synctest/forgetchain.mjs):
//   - with a code set nothing waits: needNet, no mark (legal A7 (3))
//   - without one the mark waits; a FIRST code needs the setting device alone in the list (A2: 409
//     guard_first_only_alone) – this device stays listed, and a second device only joins with a code
//   - removed there with ✕ the ID moves: the retry gets 410 = done, the mark goes, the next start is fresh
// So retry() never meets main_required; forget.abandon and the runner's mainRequired went as ballast.
// LIVE ONLY WITH A2 ON THE PRODUCTION BOX (lead/Gordon 10.11.: A2 is on the test box now, production gets it with the
// 0.9.7 ship) – web-after must not go live before; without A2 the hang could come back (then lead's way A: web-forgetcode).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "../logic/forget.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

const err = (status, body = {}) => Object.assign(new Error(String(status)), { status, body });
const net = fail => ({ t: () => 1_794_000_000, async post() { if (fail) throw fail; return { ok: true }; } });
async function phone(guard = null) {
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: await Id.newSeed() });
  if (guard) await G.put("settings", { id: "sync_guard", v: guard });
  let wiped = 0;
  return { G, wipe: async () => { wiped++; await G.del("settings", "sync_seed"); await G.del("settings", "forget_pending"); }, wiped: () => wiped };
}

test("with a code set: offline -> needNet, nothing deleted, no mark (nothing can wait for a code)", async () => {
  const p = await phone({ set: true, salt: "oKGio6SlpqeoqaqrrK2urw==" });
  assert.deepEqual(await F.everything({ G: p.G, net: net(err(0)), wipe: p.wipe }), { needNet: true });
  assert.equal(p.wiped(), 0);
  assert.equal(await F.pending(p.G), null);
});

test("without a code: the mark waits; removed with ✕ elsewhere the address answers 410 -> done, the mark gone", async () => {
  const p = await phone();
  const keep = [];
  p.wipe = async o => { keep.push(o); };   // the offline wipe keeps the seed and sets the mark
  assert.deepEqual(await F.everything({ G: p.G, net: net(err(0)), wipe: p.wipe }), { offline: true });
  assert.ok(await F.pending(p.G));
  let n = 0;
  const done = async () => { n++; await p.G.del("settings", "sync_seed"); await p.G.del("settings", "forget_pending"); };
  assert.deepEqual(await F.retry({ G: p.G, net: net(err(410, { gone: true })), wipe: done }), { ok: true });
  assert.equal(n, 1);
  assert.equal(await F.pending(p.G), null);
  assert.deepEqual(await F.retry({ G: p.G, net: net(err(410)), wipe: done }), { ok: true, nothing: true }, "nothing left to do");
});

test("the ballast is gone: no abandon (nothing could call it)", () => {
  assert.equal(F.abandon, undefined);
});
