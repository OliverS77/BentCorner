// logic/syncpair.js – the phone joins the PC (Sync W4, lead 06.11.2026): the code fetches the identity once, the
// replace line counts only what syncs, coupling sets everything aside before it drops anything, bring back undoes it.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as SP from "../logic/syncpair.js";
import * as P from "../logic/pairing.js";
import { newSeed } from "../logic/identity.js";
import { memStore } from "./fakes.js";

const DOCS = [
  { g: "mtg", c: "decks", _k: "d1", id: "d1" }, { g: "mtg", c: "decks", _k: "d2", id: "d2" },
  { g: "pokemon", c: "decks", _k: "d3", id: "d3" },
  { g: "mtg", c: "lists", _k: "lists", id: "lists", wish: [{ id: "w" }], have: [{ id: "h1" }, { id: "h2" }], custom: [] },
  { g: "mtg", c: "lists", _k: "wishlist", id: "wishlist", items: [{ name: "A" }, { name: "B" }] },
  { g: "mtg", c: "friends", _k: "f1", id: "f1" }, { g: "pokemon", c: "friends", _k: "f1", id: "f1" },
  { g: "*", c: "settings", _k: "profile", id: "profile", v: { id: "x", name: "Olli" } },
  { g: "mtg", c: "items", _k: "u1", uid: "u1" },                       // the library: not synced in the first test
  { g: "*", c: "settings", _k: "orbit", id: "orbit", v: "full" },      // local
];

test("summary: only what syncs, friends once across games", () => {
  assert.deepEqual(SP.summary(DOCS), { decks: 3, lists: 3, wishes: 2, binders: 0, friends: 1, cards: 1, profile: true });
  assert.ok(SP.isEmpty(SP.summary(DOCS.slice(-2))));
  assert.ok(SP.isEmpty(SP.summary([])));
});

function stand(G, calls) {
  return {
    async setAside(s) { calls.push(["aside", s]); },
    async dropSynced(w) { calls.push(["drop", w("mtg", "decks", "d1"), w("mtg", "items", "u1"), w("mtg", "friends", "f1")]); },
    async setSync(on) { calls.push(["sync", on]); await G.put("settings", { id: "sync_on", v: on }); return on; },
    async takeBack(w) { calls.push(["back", typeof w]); return 7; },
  };
}

test("couple: set aside first, then drop, the PC's seed, a fresh sync state, the switch on", async () => {
  const G = memStore(), calls = [];
  await G.put("settings", { id: "orbit", level: "full" });   // coupling only in Full Orbit
  await G.put("sync_ops", { id: "o1", op: {} });
  await G.put("sync_state", { id: "state" });
  await G.put("settings", { id: "sync_ver", v: 9 });
  await G.put("settings", { id: "sync_seed", v: "old" });
  assert.equal(await SP.couple({ G, S: stand(G, calls), seed: "pc-seed", summary: { decks: 1 } }), true);
  assert.deepEqual(calls, [["aside", { decks: 1 }], ["drop", true, false, true], ["sync", true]]);   // friend files: the vault's
  assert.equal((await G.get("settings", "sync_seed")).v, "pc-seed");
  assert.deepEqual(await G.all("sync_ops"), []);
  assert.equal(await G.get("sync_state", "state"), null);
  assert.equal(await G.get("settings", "sync_ver"), null);
});

test("couple: the online backup counts as on afterwards (switch + asked; active via sync_paired – performance's T2 finding)", async () => {
  const G = memStore(), calls = [];
  await G.put("settings", { id: "orbit", level: "full" });   // coupling only in Full Orbit
  await G.put("settings", { id: "orbit", level: "full" });
  await SP.couple({ G, S: stand(G, calls), seed: await newSeed(), summary: {} });
  assert.equal((await G.get("settings", "sync_backup")).v, true);
  assert.equal((await G.get("settings", "sync_asked")).v, true);
  const A = await import("../logic/syncaccount.js");
  const st = await A.backupState({ G });
  assert.equal(st.on, true);
  assert.equal(st.active, true, "joined: active without knowing the code");
  assert.equal(st.confirmed, false);
});

test("couple refuses while this device syncs already – nothing set aside, nothing dropped", async () => {
  const G = memStore(), calls = [];
  await G.put("settings", { id: "orbit", level: "full" });   // coupling only in Full Orbit
  await G.put("settings", { id: "sync_on", v: true });
  await assert.rejects(SP.couple({ G, S: stand(G, calls), seed: "s" }), e => e.code === "on");
  assert.deepEqual(calls, []);
});

test("bring back („Web = Desktop“, lead 07.11.): switch off, the identity and clock STAY, the sync bookkeeping and the logs marks go", async () => {
  const G = memStore(), calls = [];
  await G.put("settings", { id: "orbit", level: "full" });   // coupling only in Full Orbit
  await SP.couple({ G, S: stand(G, calls), seed: "pc-seed" });
  await G.put("sync_ops", { id: "o2", op: {} });
  await G.put("settings", { id: "sync_clock", v: [1, 0] });
  await G.put("settings", { id: "sync_ver", v: 5 });
  for (const id of ["logs_seeded:mtg", "logs_backup:mtg", "logs_shadow:mtg|u1", "logs_ready:mtg"]) await G.put("sync_meta", { id, v: 1 });
  assert.equal(await SP.bringBack({ G, S: stand(G, calls) }), 7);
  assert.deepEqual(calls.slice(-2), [["sync", false], ["back", "function"]]);
  assert.equal((await G.get("settings", "sync_seed")).v, "pc-seed", "no silent uncoupling");
  assert.deepEqual((await G.get("settings", "sync_clock")).v, [1, 0], "the clock never goes back");
  assert.equal(await G.get("settings", "sync_ver"), null);
  assert.equal((await G.get("settings", "sync_seeded")).v, false, "turning it on again seeds against the backup");
  assert.deepEqual(await G.all("sync_ops"), []);
  assert.deepEqual((await G.all("sync_meta")).map(d => d.id), ["logs_ready:mtg"]);
});

test("couple writes the joined identity's protection code state (library 07.11.): set -> no „Set up code“; unknown -> nothing invented", async () => {
  const A = await import("../logic/syncaccount.js");
  const G = memStore(), calls = [];
  await G.put("settings", { id: "orbit", level: "full" });   // coupling only in Full Orbit
  await G.put("settings", { id: "orbit", level: "full" });
  await G.put("settings", { id: "sync_guard_mine", v: { until: 1 } });   // the old identity's own request
  await SP.couple({ G, S: stand(G, calls), seed: await newSeed(), guard: { set: true, request: null, salt: "oKGio6SlpqeoqaqrrK2urw==" } });
  assert.deepEqual((await G.get("settings", "sync_guard")).v, { set: true, request: null, salt: "oKGio6SlpqeoqaqrrK2urw==" }, "S5: the ID's salt too");
  assert.equal(await G.get("settings", "sync_guard_mine"), null);
  assert.equal((await A.backupState({ G })).guard, true, "the pages show no „Set up code“");
  const G2 = memStore();
  await G2.put("settings", { id: "orbit", level: "full" });
  await G2.put("settings", { id: "sync_guard", v: { set: true, request: null } });   // left from another identity
  await SP.couple({ G: G2, S: stand(G2, []), seed: await newSeed() });
  assert.equal(await G2.get("settings", "sync_guard"), null, "unknown: the first exchange says it");
});

test("coupling only in Full Orbit (lead 07.11.): outside it neither joining nor showing a code – nothing changed", async () => {
  for (const level of ["core", "near", null]) {
    const G = memStore(), calls = [] ;
    if (level) await G.put("settings", { id: "orbit", level });
    await G.put("settings", { id: "sync_seed", v: "mine" });
    await assert.rejects(SP.couple({ G, S: stand(G, calls), seed: "pc-seed" }), e => e.code === "orbit", String(level));
    assert.deepEqual(calls, [], "nothing set aside, nothing dropped");
    assert.equal((await G.get("settings", "sync_seed")).v, "mine");
  }
});

test("F2 b (lead 11.11., PC = web): joining forgets the number/date of an earlier sync – it takes join_n, not „Device 1“", async () => {
  const G = memStore(), calls = [];
  await G.put("settings", { id: "orbit", level: "full" });
  await G.put("settings", { id: "sync_my_n", v: 1 });
  await G.put("settings", { id: "sync_my_added", v: 1700000000000 });
  await G.put("settings", { id: "sync_join_n", v: 3 });
  await SP.couple({ G, S: stand(G, calls), seed: await newSeed(), summary: {} });
  assert.equal(await G.get("settings", "sync_my_n"), null);
  assert.equal(await G.get("settings", "sync_my_added"), null);
  assert.equal((await G.get("settings", "sync_join_n")).v, 3, "the number from the pairing stays");
  // the device entry it then writes: number 3, next to the PC's 1 and 2 – nobody's number moves
  const SD = await import("../logic/syncdevices.js");
  const view = { pc1: { n: 1, added: 1 }, pc2: { n: 2, added: 2 } };
  const { Clock } = await import("../logic/syncops.js");
  const state = { view: () => view, present: () => false, value: () => null, apply: () => {} };
  await SD.record({ io: { ops: async f => f(new Clock("me", 0, 0)).length }, state, dev: "me", G });
  assert.equal((await G.get("settings", "sync_my_n")).v, 3);
});

test("U5 cancel after the protection code: the device takes itself out (dev/leave); offline the mark stays and the next try finishes it", async () => {
  const G = memStore();
  const calls = [];
  let online = false, registered = true;
  const DK = {
    leave: async ({ seed }) => { calls.push(["leave", seed]); if (!online) throw Object.assign(new Error("offline"), { status: 0, kind: "net" }); const r = registered; registered = false; return r; },
    forget: async () => { calls.push(["forget"]); },
  };
  assert.equal(await SP.leaveJoined({ G, net: {}, seed: "joined-seed", DK }), "later");
  assert.equal((await G.get("settings", SP.LEAVE_MARK)).v.seed, "joined-seed", "offline: the mark stays");
  online = true;
  assert.equal(await SP.retryLeave({ G, net: {}, DK }), "done");
  assert.equal(await G.get("settings", SP.LEAVE_MARK), null);
  assert.deepEqual(calls, [["leave", "joined-seed"], ["leave", "joined-seed"], ["forget"]]);
  assert.equal(await SP.retryLeave({ G, net: {}, DK }), "none");
});

test("U5 cancel: the box says „not in the list“ (403/404/410) -> done without forgetting; another error -> later", async () => {
  for (const [status, want] of [[403, "done"], [404, "done"], [410, "done"], [500, "later"]]) {
    const G = memStore(), calls = [];
    const DK = { leave: async () => { throw Object.assign(new Error("x"), { status }); }, forget: async () => calls.push("forget") };
    assert.equal(await SP.leaveJoined({ G, net: {}, seed: "s", DK }), want, String(status));
    assert.equal(!!(await G.get("settings", SP.LEAVE_MARK)), want === "later");
    assert.deepEqual(calls, []);
  }
  // not registered there any more (joined elsewhere meanwhile): DK.leave says false -> the mark goes, the keys stay
  const G = memStore(), calls = [];
  assert.equal(await SP.leaveJoined({ G, net: {}, seed: "s", DK: { leave: async () => false, forget: async () => calls.push("forget") } }), "done");
  assert.deepEqual(calls, []);
});
