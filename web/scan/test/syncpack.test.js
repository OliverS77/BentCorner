// logic/syncpack.js – the vault packages, against performance's vectors (docs/web/sync-vectors.json "vault",
// desk-syncpack 80b905e8): unpack(Python's zlib) == json and unpack(our pack) == json – never the bytes; the sealed add
// opens with pairing.vaultOpenBytes; split adds, the sum check, a snap roundtrip.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as P from "../logic/syncpack.js";
import { State, Clock, op, canonical } from "../logic/syncops.js";
import { vaultSealBytes, vaultOpenBytes } from "../logic/pairing.js";

const V = JSON.parse(readFileSync(new URL("./syncops.fixture.json", import.meta.url), "utf-8")).vault;
const PV = JSON.parse(readFileSync(new URL("./pairing.fixture.json", import.meta.url), "utf-8"));
const b64 = u8 => Buffer.from(u8).toString("base64");
const unb64 = s => new Uint8Array(Buffer.from(s, "base64"));
const nonceB64 = Buffer.from(PV.nonce_hex, "hex").toString("base64");

test("the constants are Python's", () => {
  assert.equal(P.PACK_V, V.pack_v);
  assert.equal(P.ADD_MAX, V.add_max);
  assert.equal(P.UNPACK_MAX, V.unpack_max);
});

for (const kind of ["add", "snap"]) {
  test(`${kind}: Python's zlib unpacks to the canonical JSON; ours too (bytes may differ)`, async () => {
    const want = JSON.parse(V[kind].json);
    assert.deepEqual(await P.unpack(unb64(V[kind].zlib_b64)), want);
    const mine = await P.pack(want);
    assert.equal(canonical(await P.unpack(mine)), V[kind].json);
  });
}

test("the sealed add (seed + nonce of pairing-vectors): opens and unpacks to the add; sealing ours gives the same", async () => {
  const raw = await vaultOpenBytes(PV.seed_b64, V.add.sealed_b64);
  assert.equal(canonical(await P.unpack(raw)), V.add.json);
  assert.equal(await vaultSealBytes(PV.seed_b64, unb64(V.add.zlib_b64), nonceB64), V.add.sealed_b64);
});

test("unpack refuses: damage (not newer), another version or type (newer – 'please update')", async () => {
  await assert.rejects(P.unpack(new Uint8Array([1, 2, 3, 4])), e => e instanceof P.PackError && !e.newer);
  const z = unb64(V.add.zlib_b64);
  await assert.rejects(P.unpack(z.subarray(0, z.length - 6)), e => e instanceof P.PackError && !e.newer);
  await assert.rejects(P.unpack(await P.pack({ v: 2, t: "add" })), e => e.newer);
  await assert.rejects(P.unpack(await P.pack({ v: 1, t: "merge" })), e => e.newer);
  await assert.rejects(P.unpack(await P.pack([1, 2])), e => e.newer);
});

// a state with own ops
function own(n, dev = "aaaa") {
  const clock = new Clock(dev, 0, 0, () => 1_793_600_000_000);
  const st = new State();
  const ops = [];
  for (let i = 0; i < n; i++) {
    const o = op(clock, "mtg/decks", `d${i}`, { s: { name: `Deck ${i} – ${"x".repeat(40)}` }, create: true });
    st.apply(o); ops.push(o);
  }
  return { st, ops };
}

test("addPackages: own applied ops only, ascending; top and sum only in the last part of a split add", async () => {
  const { st, ops } = own(400);
  const one = await P.addPackages("aaaa", [...ops].reverse(), st);
  assert.equal(one.length, 1);
  const pkg = await P.unpack(one[0]);
  assert.deepEqual(pkg.ops.map(o => o.o), ops.map(o => o.o));
  assert.deepEqual(Object.keys(pkg.sum), ["mtg/decks"]);
  const parts = await P.addPackages("aaaa", ops, st, 2000);
  assert.ok(parts.length > 2);
  const all = [];
  for (const [i, p] of parts.entries()) {
    assert.ok(p.length <= 2000 || (await P.unpack(p)).ops.length === 1);
    const u = await P.unpack(p);
    all.push(...u.ops.map(o => o.o));
    assert.equal("top" in u, i === parts.length - 1); assert.equal("sum" in u, i === parts.length - 1);
  }
  assert.deepEqual(all, ops.map(o => o.o));
  const foreign = own(1, "bbbb");
  await assert.rejects(P.addPackages("aaaa", foreign.ops, foreign.st), /not an own op/);
  await assert.rejects(P.addPackages("aaaa", own(1).ops, new State()), /not applied/);
});

test("checkAdd: same top -> compares the sums (true / false = heal); another top -> null; an earlier part -> null", async () => {
  const { st, ops } = own(3);
  const pkg = await P.unpack((await P.addPackages("aaaa", ops, st))[0]);
  const there = new State(); for (const o of pkg.ops) there.apply(o);
  assert.equal(await P.checkAdd(there, pkg), true);
  assert.equal(await P.checkAdd(there, { ...pkg, sum: { "mtg/decks": "0".repeat(64) } }), false);
  there.apply(own(1, "cccc").ops[0]);   // this device saw something else too
  assert.equal(await P.checkAdd(there, pkg), null);
  assert.equal(await P.checkAdd(there, { v: 1, t: "add", dev: "aaaa", ops: [] }), null);
});

test("snap: roundtrip through pack/unpack/loadSnap keeps the view; a wrong sum is refused", async () => {
  const { st } = own(5);
  const pkg = await P.unpack(await P.snapPackage("aaaa", st, 1_793_600_000_000));
  assert.equal(pkg.t, "snap");
  const back = await P.loadSnap(pkg);
  assert.equal(canonical(back.view("mtg/decks")), canonical(st.view("mtg/decks")));
  await assert.rejects(P.loadSnap({ ...pkg, sum: { "mtg/decks": "f".repeat(64) } }), e => e instanceof P.PackError);
});
