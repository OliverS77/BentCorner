// „friend_gone“ (lead/Gordon 07.12.2026, the desktop's desk-friendgone format): who removes or blocks a friend sends
// board_gone for each post they had, then friend_gone {}; that app drops the sender entirely (entry, name, card back,
// copies), quietly, like removing them – only from a friend that is ok, out or in. Owed while offline; lapses after ~6 months.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../logic/relay.js";
import * as DF from "../logic/deckfriends.js";
import * as Id from "../logic/identity.js";
import { memStore } from "./fakes.js";

async function world(status = "ok") {
  const kimSeed = await Id.newSeed(), KIM = await Id.address(kimSeed);
  const G = memStore(), games = new Map([["mtg", memStore()], ["pokemon", memStore()]]);
  const storeOf = g => games.get(g); storeOf.games = () => ["mtg", "pokemon"];
  await G.put("settings", { id: "relay", v: { friends: { [KIM]: { status, name: "Kim", back: "starry", pid: "k".repeat(32),
    sign_pk: await Id.signPk(kimSeed), boards: { "mtg/lists": { key: "L" } } } } } });
  await DF.keepFriendDecks(storeOf, "mtg", KIM, [{ id: "d1", name: "Atraxa", format: "commander", commanders: [], cards: [] }], 1);
  return { G, KIM, storeOf, env: { kind: R.FRIEND_GONE, from: KIM, body: {}, _sign_pk: await Id.signPk(kimSeed) } };
}

test("friend_gone from a friend (ok, out, in): an event that removes them; blocked or unknown: nothing", async () => {
  for (const st of ["ok", "out", "in"]) {
    const w = await world(st);
    assert.deepEqual(await R.apply({ G: w.G }, w.env), { kind: R.FRIEND_GONE, code: w.KIM, name: "Kim" }, st);
  }
  for (const st of ["blocked", "no"]) assert.equal(await R.apply({ G: (await world(st)).G }, (await world(st)).env), null, st);
  const w = await world();
  assert.equal(await R.apply({ G: memStore() }, w.env), null, "not a friend here");
});

test("cutOffPlan: board_gone for each post first, friend_gone last; none without their key", async () => {
  const G = memStore(), A = "a".repeat(16).toUpperCase();
  await G.put("settings", { id: "relay", v: { friends: { [A]: { status: "ok", sign_pk: "pk" } }, audience: { mode: "only", codes: [A] },
    posted: { "mtg/lists": { to: [A] }, "mtg/decks": { to: [A] } } } });
  const plan = await R.cutOffPlan({ G }, A, 1000);
  assert.equal(plan.at(-1).kind, R.FRIEND_GONE);
  assert.deepEqual(plan.at(-1), { to: A, kind: R.FRIEND_GONE, pk: "pk", t: 1000 });
  assert.ok(plan.slice(0, -1).every(g => !g.kind && g.game && g.slot));
  const G2 = memStore();
  await G2.put("settings", { id: "relay", v: { friends: { [A]: { status: "ok" } } } });
  assert.deepEqual(await R.cutOffPlan({ G: G2 }, A), []);
  for (const status of ["blocked", "no"]) {
    const G3 = memStore();
    await G3.put("settings", { id: "relay", v: { friends: { [A]: { status, sign_pk: "pk" } } } });
    assert.deepEqual(await R.cutOffPlan({ G: G3 }, A), [], status + ": nothing, as the desktop");
  }
});

test("owed friend_gone: kept while no connection, sent once there is; older than half a year: dropped unsent", async () => {
  const G = memStore(), A = "b".repeat(16).toUpperCase(), now = 1_800_000_000;
  await G.put("settings", { id: "relay", v: { friends: {} } });
  const sent = [];
  const off = { t: () => now, post: async () => { throw Object.assign(new R.RelayError("net", "x", 0), {}); } };
  await R.cutOff({ G, net: off }, [{ to: A, kind: R.FRIEND_GONE, pk: "pk", t: now - 10 }]).catch(() => {});
  assert.equal((await G.get("settings", "relay")).v.gone_out.length, 1, "kept");
  await R.cutOff({ G, net: off }, [{ to: A, kind: R.FRIEND_GONE, pk: "pk", t: now - 5 }]).catch(() => {});
  assert.equal((await G.get("settings", "relay")).v.gone_out.length, 1, "once per friend");
  const old = { t: () => now + 184 * 86400, post: async p => { sent.push(p); return {}; } };
  assert.equal(await R.goneRetry({ G, net: old }), 0);
  assert.equal((await G.get("settings", "relay")).v.gone_out, undefined, "lapsed");
  assert.deepEqual(sent, []);
});
