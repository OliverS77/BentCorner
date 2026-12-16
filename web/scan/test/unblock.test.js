// A block through the mailbox can be lifted (lead 08.11., before the ship – the web had no way back): the server
// first (/v1/block on:0, signed like the block); without a connection nothing changes here; then the entry goes.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

const CODE = "AAAAAAAAAAAAAAAA";
async function world() {
  const G = memStore(), seed = await Id.newSeed();
  await G.put("settings", { id: "sync_seed", v: seed });
  await G.put("settings", { id: "relay", v: { registered: true, friends: { [CODE]: { status: "blocked", name: "Anna", hide_back: true, on_server: true } } } });
  return { G, seed };
}

test("blocked list, then unblock: on:0 to the server (signed), the entry gone", async () => {
  const { G, seed } = await world();
  assert.deepEqual(await R.blockedList({ G }), [{ code: CODE, name: "Anna", server: true }]);
  const sent = [];
  const net = { t: () => 1800000000, post: async (p, b) => { sent.push([p, b]); return { ok: true }; } };
  assert.equal(await R.unblock({ G, net, code: CODE }), true);
  const [path, body] = sent.find(([p]) => p === "/v1/block");
  assert.equal(path, "/v1/block");
  assert.equal(body.on, 0);
  assert.equal(body.about, CODE);
  assert.equal(await Id.verify(await Id.signPk(seed), `block|${await Id.address(seed)}|${CODE}|0|1800000000`, body.sig), true);
  assert.deepEqual(await R.blockedList({ G }), []);
});

test("no connection: it throws, the person stays blocked here", async () => {
  const { G } = await world();
  const net = { t: () => 1, post: async p => { if (p === "/v1/block") throw Object.assign(new Error("net"), { status: 0 }); return { ok: true }; } };
  await assert.rejects(R.unblock({ G, net, code: CODE }));
  assert.equal((await R.blockedList({ G })).length, 1);
});

// PC d46a4436 (lead 08.11.): which block may lie on the server – marked when the server took it; older ones count if the
// person came through the mailbox (sign key); only a block that never left this device is purely local
test("blockOnServer: the mark, the old ones with a sign key, the purely local ones", () => {
  assert.equal(R.blockOnServer({ on_server: true }), true);
  assert.equal(R.blockOnServer({ sign_pk: "x" }), true, "older block of a mailbox friend");
  assert.equal(R.blockOnServer({ sign_pk: "x", on_server: false }), false);
  assert.equal(R.blockOnServer({ status: "blocked" }), false, "never on the server");
});

test("a purely local block is lifted here at once (nothing sent); a server one never locally only", async () => {
  const G = memStore();
  await G.put("settings", { id: "relay", v: { friends: { [CODE]: { status: "blocked", name: "Anna" }, BBBBBBBBBBBBBBBB: { status: "blocked", sign_pk: "x" } } } });
  assert.equal(await R.unblock({ G, net: null, code: CODE, localOnly: true }), true);
  await assert.rejects(R.unblock({ G, net: null, code: "BBBBBBBBBBBBBBBB", localOnly: true }));
  assert.deepEqual((await R.blockedList({ G })).map(x => x.code), ["BBBBBBBBBBBBBBBB"]);
});

test("block marks on_server once the server took it", async () => {
  const G = memStore(), seed = await Id.newSeed();
  await G.put("settings", { id: "sync_seed", v: seed });
  await G.put("settings", { id: "relay", v: { registered: true, friends: { [CODE]: { status: "ok", name: "Anna" } } } });
  await R.block({ G, net: { t: () => 1, post: async () => ({ ok: true }) }, code: CODE });
  assert.equal((await R.blockedList({ G }))[0].server, true);
  const G2 = memStore();
  await G2.put("settings", { id: "sync_seed", v: seed });
  await G2.put("settings", { id: "relay", v: { registered: true, friends: { [CODE]: { status: "ok", name: "Anna" } } } });
  await R.block({ G: G2, net: { t: () => 1, post: async () => { throw Object.assign(new Error("net"), { status: 0 }); } }, code: CODE });
  assert.equal((await R.blockedList({ G: G2 }))[0].server, false, "the server didn't take it: purely local");
});
