// logic/devkeys.js – the device keys (B5, PC = web: performance's net/devkeys.py): own Ed25519 + X25519 per device,
// never in a backup; the lines exactly as the box (84c2b58) checks them.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); }, m }; };
function fakeNet(seed) {
  const sent = [];
  return { sent, t: () => 1_800_000_000, address: s => Id.address(s),
    post: async (path, body) => { sent.push([path, body]); return path === "/v1/dev/add" && body.by === "full" ? { pending: true, until: 9 } : { ok: true, fwd: null }; } };
}

test("keys: made once, stable, never the identity's; forget drops them", async () => {
  const kv = kvMem();
  const a = await DK.mine(kv), b = await DK.mine(kv);
  assert.deepEqual(a, b);
  assert.match(a.dev_id, /^d[0-9a-f]{16}$/);
  const seed = await Id.newSeed();
  assert.notEqual(a.sign_pk, await Id.signPk(seed));
  const sig = await DK.signDev("dev_list|X|1", kv);
  assert.equal(await Id.verify(a.sign_pk, "dev_list|X|1", sig), true);
  await DK.forget(kv);
  assert.notEqual((await DK.mine(kv)).dev_id, a.dev_id, "new keys after forgetting");
});

test("dev/add: the line dev_add|code|dev_id|sign_pk|box_pk|by|nonce|t, signed by the identity AND the device key", async () => {
  const kv = kvMem(), seed = await Id.newSeed(), net = fakeNet(seed), me = await DK.mine(kv), code = await Id.address(seed);
  assert.equal(await DK.register({ net, seed, kv }), "ok");
  const [path, b] = net.sent[0];
  assert.equal(path, "/v1/dev/add");
  const line = `dev_add|${code}|${me.dev_id}|${me.sign_pk}|${me.box_pk}|${me.dev_id}||1800000000`;
  assert.equal(b.by, me.dev_id, "the first device: by = itself, nonce empty");
  assert.equal(await Id.verify(await Id.signPk(seed), line, b.sig_id), true);
  assert.equal(await Id.verify(me.sign_pk, line, b.sig_dev), true);
  assert.equal(await DK.registered({ net, seed, kv }), true);
  // with an invitation: by/nonce from it; with the protection code: both empty + sig_main
  const kv2 = kvMem(), inv = { by: "dAAA", nonce: "n1", t: 1, sig: "x" };
  await DK.register({ net, seed, kv: kv2, invite: inv });
  assert.equal(net.sent[1][1].by, "dAAA"); assert.deepEqual(net.sent[1][1].invite, inv);
  const me2 = await DK.mine(kv2);
  assert.equal(await Id.verify(me2.sign_pk, `dev_add|${code}|${me2.dev_id}|${me2.sign_pk}|${me2.box_pk}|dAAA|n1|1800000000`, net.sent[1][1].sig_dev), true);
  const kv3 = kvMem();
  await DK.register({ net, seed, kv: kv3, main: { sign: async m => "M:" + m } });
  assert.equal(net.sent[2][1].by, ""); assert.match(net.sent[2][1].sig_main, /^M:dev_add\|.*\|\|\|1800000000$/);
});

test("invitation only once registered; attach adds dev_id + sig_dev only then", async () => {
  const kv = kvMem(), seed = await Id.newSeed(), net = fakeNet(seed), code = await Id.address(seed);
  assert.equal(await DK.invite({ net, seed, kv }), null);
  assert.deepEqual(await DK.attach({ net, seed, kv }, { a: 1 }, "x"), { a: 1 });
  await DK.register({ net, seed, kv });
  const inv = await DK.invite({ net, seed, kv }), me = await DK.mine(kv);
  assert.equal(inv.by, me.dev_id);
  assert.equal(await Id.verify(me.sign_pk, `dev_invite|${code}|${me.dev_id}|${inv.nonce}|${inv.t}`, inv.sig), true);
  const p = await DK.attach({ net, seed, kv }, { a: 1 }, "vault_del|X|1");
  assert.equal(p.dev_id, me.dev_id); assert.equal(await Id.verify(me.sign_pk, "vault_del|X|1", p.sig_dev), true);
});

test("the envelope: sealed for one device's box key, opened only by it, only the signed v3 letter (S6)", async () => {
  const kvA = kvMem(), kvB = kvMem(), oldSeed = await Id.newSeed(), seed = await Id.newSeed(), code = await Id.address(seed);
  const a = await DK.mine(kvA), old = await Id.address(oldSeed);
  const K = await import("../logic/rekey.js");
  const letter = await K.fwdLetter(oldSeed, { seed, code, old, dev: a.dev_id, t: 1800000000 });
  const sealed = await DK.sealFor(a.box_pk, letter);
  assert.deepEqual(await DK.openFwd(sealed, kvA, oldSeed), letter);
  assert.equal(await DK.openFwd(sealed, kvB, oldSeed), null, "not for another device");
  assert.equal(await DK.openFwd(sealed, kvA), null, "never without the old seed to check against");
  assert.equal(await DK.openFwd(await DK.sealFor(a.box_pk, { v: 2, seed, code }), kvA, oldSeed), null, "the unsigned v2 never");
});

test("chain (added_by, recursively) and the compact sorted JSON the box hashes", () => {
  const rows = [{ dev_id: "a", added_by: "a" }, { dev_id: "b", added_by: "a" }, { dev_id: "c", added_by: "b" }, { dev_id: "d", added_by: "a" }];
  assert.deepEqual(DK.chain(rows, "b"), ["b", "c"]);
  assert.deepEqual(DK.chain(rows, "a"), ["a", "b", "d", "c"]);
  assert.equal(DK.canon({ z: 1, a: { y: [2, "x"], b: null } }), '{"a":{"b":null,"y":[2,"x"]},"z":1}');
  assert.equal(DK.canon(["b", "a"]), '["b","a"]');
});
