// logic/seed.js – the one identity made once (library 07.11.2026: the Orbit card and the first poll made two)
import { test } from "node:test";
import assert from "node:assert/strict";
import { ensureSeed, seedOf } from "../logic/seed.js";
import { myCode } from "../logic/relay.js";
import { prepare } from "../logic/syncaccount.js";
import { memStore } from "./fakes.js";

test("ten callers at the same moment: one seed, stored once; the mailbox ID is that seed's", async () => {
  const G = memStore();
  let puts = 0;
  const put = G.put.bind(G);
  G.put = async (c, d) => { if (d.id === "sync_seed") puts++; return put(c, d); };
  const got = await Promise.all([...Array(10)].map(() => ensureSeed(G)));
  assert.equal(new Set(got).size, 1);
  assert.equal(puts, 1);
  assert.equal(await seedOf(G), got[0]);
  const [a, b] = await Promise.all([myCode({ G }), myCode({ G })]);
  assert.equal(a, b);
});

test("the vault's opt-in takes the mailbox's identity – never a second one (also if the mailbox made it after prepare)", async () => {
  const { confirm } = await import("../logic/syncaccount.js");
  const net = { register: async () => ({ ok: true }), rescuePut: async () => ({ ok: true }), t: () => 1_794_000_000, post: async () => ({ ok: true }), get: async () => ({ version: 0, guard: null }) };
  const S = { setSync: async v => v };
  for (const early of [true, false]) {
    const G = memStore();
    await G.put("settings", { id: "orbit", level: "full" });
    if (early) await myCode({ G });
    const { code: rc } = await prepare({ G });
    assert.equal(!!(await seedOf(G)), early, "prepare stores nothing");
    const id = await myCode({ G });   // the mailbox (now) has its identity
    assert.equal(await confirm({ G, S, net, last5: rc.replace(/-/g, "").slice(-5) }), true);
    assert.equal(await myCode({ G }), id);
  }
});

test("two stores (two test devices) never share a creation", async () => {
  const [A, B] = [memStore(), memStore()];
  const [a, b] = await Promise.all([ensureSeed(A), ensureSeed(B)]);
  assert.notEqual(a, b);
});
