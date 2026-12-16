// logic/accswitch.js – switching to another account (Oliver 10.12.2026, docs\entscheidungen\konto-wechseln.md):
// what „merge“ keeps, and check(): wrong / no connection / same account / ask (only device or not).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as W from "../logic/accswitch.js";
import * as DK from "../logic/devkeys.js";
import { newRescueCode, newSalt, rescueSeal, rescueId, normRescue } from "../logic/rescue.js";
import { memStore } from "./fakes.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
const seed = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64");

test("merge keeps collection lists, decks, binders – friends, trades, profile, mailbox go", () => {
  for (const [c, k] of [["decks", "x"], ["lists", "lists"], ["lists", "wishlist"], ["lists", "binders"]]) {
    assert.equal(W.keeps("mtg", c), true, c + "/" + k);
    assert.equal(W.drops("mtg", c, k), false, c + "/" + k);
  }
  assert.equal(W.drops("mtg", "friends", "u1"), true);
  for (const k of ["profile", "friend_notes", "friend_folders", "relay"]) assert.equal(W.drops("*", "settings", k), true, k);
  for (const c of ["offers", "pending_trades"]) assert.equal(W.drops("*", c, "t1"), true, c);
  assert.equal(W.drops("mtg", "logs", "x"), false);   // not a sync document: stays as it is
});

// one box with the other account's envelope and the old account's registry
async function box({ others = [], listFails = null } = {}) {
  const code = newRescueCode(), salt = await newSalt(), s = seed();
  const env = new Map([[await rescueId(normRescue(code)), await rescueSeal(normRescue(code), s, salt)]]);
  const net = {
    t: () => 1_794_000_000,
    async rescueGet(rid) {
      if (net.down) throw Object.assign(new Error("net"), { kind: "net" });
      if (!env.has(rid)) throw Object.assign(new Error("404"), { status: 404, kind: "other" });
      return { data: env.get(rid) };
    },
    async post(path) {
      assert.equal(path, "/v1/dev/list");
      if (listFails) throw listFails;
      const me = (await DK.mine()).dev_id;
      return { list: [{ dev_id: me }, ...others.map(d => ({ dev_id: d }))] };
    },
  };
  return { code, seed: s, net };
}

test("check: a wrong key, no connection, the own account – nothing held", async () => {
  DK._setDefault(kvMem());
  const G = memStore(), b = await box();
  await G.put("settings", { id: "sync_seed", v: seed() });
  assert.equal((await W.check({ G, net: b.net, code: "nonsense" })).result, "wrong");
  assert.equal((await W.check({ G, net: b.net, code: newRescueCode() })).result, "wrong");
  b.net.down = true;
  assert.equal((await W.check({ G, net: b.net, code: b.code })).result, "offline");
  b.net.down = false;
  await G.put("settings", { id: "sync_seed", v: b.seed });
  assert.equal((await W.check({ G, net: b.net, code: b.code })).result, "same");
  assert.equal(W.pending(), null);
  assert.deepEqual(await W.go({ G, S: null, net: b.net, kind: "merge" }), { result: "none" });
});

test("check: only device vs. other devices; the registry unreachable = no switch", async () => {
  DK._setDefault(kvMem());
  const G = memStore();
  await G.put("settings", { id: "sync_seed", v: seed() });
  let b = await box();
  assert.deepEqual(await W.check({ G, net: b.net, code: b.code }), { result: "ask", only: true });
  assert.deepEqual(W.pending(), { only: true });
  b = await box({ others: ["d00000000000000aa"] });
  assert.deepEqual(await W.check({ G, net: b.net, code: b.code }), { result: "ask", only: false });
  W.cancel();
  assert.equal(W.pending(), null);
  b = await box({ listFails: Object.assign(new Error("net"), { kind: "net" }) });
  assert.equal((await W.check({ G, net: b.net, code: b.code })).result, "offline");
  assert.equal(W.pending(), null);
  b = await box({ listFails: Object.assign(new Error("500"), { status: 500 }) });
  assert.equal((await W.check({ G, net: b.net, code: b.code })).result, "error");
  b = await box({ listFails: Object.assign(new Error("404"), { status: 404 }) });
  assert.deepEqual(await W.check({ G, net: b.net, code: b.code }), { result: "ask", only: true });
  W.cancel();
});
