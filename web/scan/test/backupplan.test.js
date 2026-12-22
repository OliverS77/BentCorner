// Review H2-2 (08.11.): loading a backup file never takes the ID silently, a time from the future can't win, and
// „Take the ID“ goes through B5 (legal's condition 2) – nothing of another installation's device marks comes along.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as BP from "../logic/backupplan.js";

const file = { format: "x", v: 1, docs: [
  { g: "*", c: "settings", _k: "sync_seed", v: "THEIRS", _t: 10 },
  { g: "*", c: "settings", _k: "relay", v: { friends: { X: {} } }, _t: 10 },
  { g: "*", c: "settings", _k: "sync_dev", v: "ab12", _t: 10 },
  { g: "*", c: "settings", _k: "sync_join_wait", v: { until: 1 }, _t: 10 },
  { g: "*", c: "sync_ops", _k: "o1", _t: 10 },
  { g: "*", c: "settings", _k: "profile", v: { name: "A" }, _t: 10 },
  { g: "mtg", c: "friends", _k: "f1", source: "relay", _t: 10 },
  { g: "mtg", c: "decks", _k: "d1", name: "Deck", _t: 9e15 },
] };

test("only the data: no ID, no mailbox state, no friends' data, no sync bookkeeping", () => {
  const { write, n } = BP.plan(file, new Map(), { now: 1000 });
  assert.deepEqual(write.map(d => d._k).sort(), ["d1", "profile"]);
  assert.equal(n.skipped, 6);   // seed, relay, sync_dev, sync_join_wait, o1, f1
});

test("with the ID: the seed and the friends – even over newer ones here – never the device marks or the sync log", () => {
  const have = new Map([["*|settings|sync_seed", 5000], ["*|settings|relay", 5000]]);
  const { write } = BP.plan(file, have, { withIdentity: true, now: 1000 });
  const ks = write.map(d => d._k);
  for (const k of ["sync_seed", "relay", "f1"]) assert.ok(ks.includes(k), k);   // f1 only as its shell (test below)
  for (const k of ["sync_dev", "sync_join_wait", "o1"]) assert.ok(!ks.includes(k), k);
});

// legal 04.12.2026: what friends shared (their lists, library – later decks) never into a backup file and never out of
// one – also not with „Take the ID“, also not from an older file that still carries it; the friend list and board keys stay
test("friends' shared content: never out of a file, only the friend's shell with the ID; board keys lose „fetched“", () => {
  const old = { format: "x", v: 1, docs: [
    { g: "*", c: "settings", _k: "relay", _t: 10, v: { me: 1, friends: {
      AAAA: { status: "ok", name: "Bo", pid: "p1", sign_pk: "k", boards: { "mtg/lists": { key: "K1", t: 5, title: "", until: 9, fetched: 7 },
                                                                         "mtg/binder-1": { key: "K2", fetched: 3 } } },
      BBBB: { status: "ok", name: "Cy" } } } },
    { g: "mtg", c: "friends", _k: "p1", id: "p1", source: "relay", name: "Bo", back: "b1", folder: "Club", cards: [["x"]],
      wants: [["w"]], library: [["y"]], what: "all", date: 5, imported: 6, previous: 3, extra: 1, _t: 10 },
    { g: "pkm", c: "friends", _k: "p2", id: "p2", source: "relay", cards: [["q"]], _t: 10 },
    { g: "mtg", c: "friends", _k: "own1", source: "bentcorner", name: "File friend", cards: [["z"]], _t: 10 },
  ] };
  const plain = BP.plan(old, new Map(), { now: 1000 }).write.map(d => d._k);
  assert.ok(!plain.includes("p1") && !plain.includes("p2"), "without the ID: no friend of another ID at all");
  assert.ok(plain.includes("own1"), "a friend file imported by hand is the user's own data – stays");
  const taken = BP.plan(old, new Map(), { withIdentity: true, now: 1000 }).write;
  assert.deepEqual(taken.find(d => d._k === "p1"),
    { g: "mtg", c: "friends", _k: "p1", _t: 10, id: "p1", source: "relay", name: "Bo", back: "b1", folder: "Club", cards: [], wants: [] },
    "only the friend list's part: name, back, folder – no cards, wants, library, dates");
  assert.deepEqual(taken.find(d => d._k === "p2").cards, []);
  const none = ["library", "what", "date", "imported", "previous", "extra"];
  for (const d of taken.filter(BP.friendData)) for (const k of none) assert.ok(!(k in d), k);
  assert.ok(taken.some(d => d._k === "own1"));
  // a friend's document this device already has (maybe with content fetched here) is never overwritten
  const kept = BP.plan(old, new Map([["mtg|friends|p1", 1]]), { withIdentity: true, now: 1000 });
  assert.equal(kept.write.find(d => d._k === "p1"), undefined);
  const relay = BP.plan(old, new Map(), { withIdentity: true, now: 1000 }).write.find(d => d._k === "relay");
  const a = relay.v.friends.AAAA;
  assert.deepEqual(a.boards["mtg/lists"], { key: "K1", t: 5, title: "", until: 9 }, "key kept, fetched gone");
  assert.deepEqual(a.boards["mtg/binder-1"], { key: "K2" });
  assert.equal(a.pid, "p1"); assert.equal(a.sign_pk, "k"); assert.equal(a.status, "ok");
  assert.deepEqual(relay.v.friends.BBBB, { status: "ok", name: "Cy" });
  assert.equal(relay.v.me, 1);
  assert.equal(old.docs[0].v.friends.AAAA.boards["mtg/lists"].fetched, 7, "the file itself is not changed");
  assert.equal(BP.friendData({ c: "friends", source: "relay" }), true);
  assert.equal(BP.friendData({ c: "friends", source: "bentcorner" }), false);
  assert.equal(BP.friendData(null), false);
});

test("the file: fileOf keeps friends only as their shell; the page saves fileOf(backup())", () => {
  const data = { format: "x", v: 1, created: "c", app: "web", count: 3, docs: [
    { g: "*", c: "settings", _k: "relay", v: { friends: { A: { boards: { "mtg/lists": { key: "K" } } } } } },
    { g: "mtg", c: "friends", _k: "p1", source: "relay", cards: [["LISTCARD"]], wants: [["WISHCARD"]], library: [["LIBCARD"]] },
    { g: "mtg", c: "decks", _k: "d1" } ] };
  const out = BP.fileOf(data);
  assert.deepEqual(out.docs.map(d => d._k), ["relay", "p1", "d1"]);
  assert.deepEqual(out.docs[1], { g: "mtg", c: "friends", _k: "p1", source: "relay", cards: [], wants: [] }, "the shell, no content");
  for (const m of ["LISTCARD", "WISHCARD", "LIBCARD"]) assert.ok(!JSON.stringify(out).includes(m), `no shared content in the file: ${m}`);
  assert.equal(out.count, 3);
  assert.equal(out.app, "web");
  assert.deepEqual(data.docs[1].cards, [["LISTCARD"]], "store.backup()'s result is not changed (the coupling counts from it)");
  const page = readFileSync(new URL("../pages/backupfile.js", import.meta.url), "utf-8");
  assert.match(page, /const data = fileOf\(await backup\(\)\);/);
});

test("a time from the future is capped at now – it can't win every later comparison", () => {
  const { write } = BP.plan(file, new Map(), { now: 1000 });
  assert.equal(write.find(d => d._k === "d1")._t, 1000);
  const again = BP.plan(file, new Map([["mtg|decks|d1", 2000]]), { now: 1000 });
  assert.equal(again.write.find(d => d._k === "d1"), undefined, "the device's newer entry stays");
});

function fakeG(init) {
  const m = new Map(Object.entries(init).map(([k, v]) => [`settings|${k}`, { id: k, v }]));
  m.set("sync_ops|x", { id: "x" }); m.set("sync_state|state", { id: "state" }); m.set("sync_meta|m", { id: "m" });
  return {
    m,
    // Full Orbit + the age answered (legal 12.12.2026: takeIdentity checks it first – test/idgate.test.js)
    get: async (c, id) => c === "settings" && id === "orbit" ? { id, level: "full" } : c === "settings" && id === "orbit_age" ? { id, v: { ok: true, t: 1 } } : m.get(`${c}|${id}`) || null,
    put: async (c, d) => { m.set(`${c}|${d.id}`, d); },
    del: async (c, id) => { m.delete(`${c}|${id}`); },
    all: async c => [...m.entries()].filter(([k]) => k.startsWith(c + "|")).map(([, v]) => v),
  };
}

test("take the ID: aside first, the old ID left, bookkeeping reset, then B5 (a registry there → join request)", async () => {
  const G = fakeG({ sync_seed: "MINE", sync_join_wait: { until: 9 }, sync_guard: { set: true }, identity_gone: { removed: true } });
  const calls = [];
  const S = { setSync: async v => calls.push(`sync:${v}`), setAside: async () => calls.push("aside") };
  const restore = async (f, o) => { calls.push(`restore:${o.withIdentity}`); await G.put("settings", { id: "sync_seed", v: "THEIRS" }); return { added: 1, updated: 0 }; };
  const leave = async ({ seed }) => calls.push(`leave:${seed}`);
  const ensureDevice = async ({ seed }) => { calls.push(`b5:${seed}`); return { pending: true, until: 5 }; };
  const r = await BP.takeIdentity({ G, S, net: {}, file, restore, ensureDevice, leave });
  assert.deepEqual(calls, ["sync:false", "aside", "leave:MINE", "restore:true", "b5:THEIRS"]);
  assert.equal(r.dev, "pending");
  for (const k of ["sync_join_wait", "sync_guard", "identity_gone"]) assert.equal(G.m.has(`settings|${k}`), false, k);
  assert.equal(G.m.has("sync_ops|x") || G.m.has("sync_state|state") || G.m.has("sync_meta|m"), false);
  // offline: nothing lost, the sync registers later
  const G2 = fakeG({ sync_seed: "MINE" });
  const r2 = await BP.takeIdentity({ G: G2, S, net: {}, file, restore, leave: async () => { throw new Error("net"); },
    ensureDevice: async () => { throw Object.assign(new Error("net"), { kind: "net" }); } });
  assert.equal(r2.dev, "later");
});

test("the page asks when the file's ID differs; „take“ goes through takeIdentity, never restore(…, true) directly", () => {
  assert.equal(BP.identityOf(file), "THEIRS");
  const s = readFileSync(new URL("../pages/settings.js", import.meta.url), "utf-8");
  assert.match(s, /if \(theirs && theirs !== mine\) return askIdentity\(file\);/);
  assert.match(s, /BP\.takeIdentity\(/);
  assert.doesNotMatch(s, /doLoad\(file, true\)/);
  const st = readFileSync(new URL("../store.js", import.meta.url), "utf-8");
  assert.match(st, /plan\(file, have, \{ withIdentity, ageHere \}\)/);   // 0.9.15 p: + this device's age answer
});
// legal 30.11.2026 (way a): the age answer belongs to the device – it never goes into a backup file and never comes out of
// one (also an older file that still has it), and the device's own answer stays
test("orbit_age: never out of a file, the device's own answer stays; never into a new file", () => {
  const f = { format: "x", v: 1, docs: [
    { g: "*", c: "settings", _k: "orbit_age", v: { ok: true, t: 5 }, _t: 9000 },
    { g: "*", c: "settings", _k: "profile", v: { name: "A" }, _t: 10 },
  ] };
  for (const withIdentity of [false, true]) {
    const none = BP.plan(f, new Map(), { withIdentity, now: 10000 });
    assert.deepEqual(none.write.map(d => d._k), ["profile"], "nothing here yet: still not taken");
    const mine = BP.plan(f, new Map([["*|settings|orbit_age", 1]]), { withIdentity, now: 10000 });
    assert.ok(!mine.write.some(d => d._k === "orbit_age"), "an older answer here is not overwritten (the file's is newer)");
  }
  assert.equal(BP.deviceOnly({ g: "*", c: "settings", _k: "orbit_age" }), true);
  assert.equal(BP.deviceOnly({ g: "*", c: "settings", _k: "orbit" }), false);
  assert.equal(BP.deviceOnly({ g: "mtg", c: "settings", _k: "orbit_age" }), false);
  // the file is written by store.backup(): it leaves out what deviceOnly names
  const store = readFileSync(new URL("../store.js", import.meta.url), "utf-8");
  assert.match(store, /export async function backup\(\) \{\s*const \{ deviceOnly \} = await import\("\.\/logic\/backupplan\.js"\);[^\n]*\s*const docs = \(await run\("readonly", s => req\(s\.getAll\(\)\)\)\)\.filter\(d => !deviceOnly\(d\)\);/);
});

test("0.9.15 p (legal 12.12., PC = web): a file brings Full Orbit only where this device has the age answer", () => {
  const f = { format: "x", v: 1, docs: [
    { g: "*", c: "settings", _k: "orbit", id: "orbit", level: "full", asked: true, _t: 50 },
    { g: "*", c: "settings", _k: "profile", v: { name: "A" }, _t: 50 },
  ] };
  const orb = r => r.write.find(d => d._k === "orbit");
  // no age answer here: Near Orbit, the rest as it is (the 13+ question comes when Full Orbit is turned on)
  assert.deepEqual(orb(BP.plan(f, new Map(), { now: 100 })), { g: "*", c: "settings", _k: "orbit", id: "orbit", level: "near", asked: true, _t: 50 });
  assert.equal(orb(BP.plan(f, new Map(), { now: 100, ageHere: false })).level, "near", "the default is the safe way");
  assert.ok(BP.plan(f, new Map(), { now: 100 }).write.some(d => d._k === "profile"));
  // the age answered on this device: Full Orbit comes along
  assert.equal(orb(BP.plan(f, new Map(), { now: 100, ageHere: true })).level, "full");
  // other levels pass unchanged, and the file's own record is never changed in place
  const near = { g: "*", c: "settings", _k: "orbit", id: "orbit", level: "core", _t: 1 };
  assert.equal(BP.orbitFromFile(near, false), near);
  assert.equal(f.docs[0].level, "full");
  // store.restore reads this device's answer from its own database and hands it on
  const S = readFileSync(new URL("../store.js", import.meta.url), "utf8");
  assert.ok(S.includes('if (k === `${GLOBAL}|settings|orbit_age` && cur.value?.v?.ok === true) ageHere = true;'));
  assert.ok(S.includes('.plan(file, have, { withIdentity, ageHere });'));
});

// 22.12.2026: number fields are numbers after loading – a wrong value is set to an allowed one, nothing is refused or lost
const docs1 = (...docs) => BP.plan({ format: "x", v: 1, docs }, new Map(), { now: 1000 });
test("number fields from a file: a wrong value becomes an allowed one, the rest of the document stays", () => {
  const { write, n } = docs1(
    { g: "mtg", c: "decks", _k: "d1", name: "Deck", _t: 1, tokens: { Treasure: "x", Clue: 2 },
      cards: [{ sid: "a", count: "<i>x</i>", board: "main" }, { sid: "b", count: "3", board: "main" }, { sid: "c", count: 4, board: "side" }, { sid: "d", board: "main" }] },
    { g: "mtg", c: "lists", _k: "binders", _t: 1, version: 1, binders: [
      { id: "b1", name: "A", cols: "x", rows: 400000, slots: [null, { sid: "a" }] }, { id: "b2", name: "B", cols: 4, rows: 3, slots: [] }] },
    { g: "mtg", c: "sessions", _k: "s1", _t: 1, id: "s1", info: { title: "Log", packs_planned: "x" }, packs: [] },
    { g: "mtg", c: "items", _k: "i1", _t: 1, id: "a_0", count: "x", trade: "2" });
  assert.equal(n.added, 4);
  const [d, b, s, i] = write;
  assert.deepEqual(d.cards.map(c => c.count), [1, 3, 4, undefined]);
  assert.deepEqual(d.cards.map(c => c.sid), ["a", "b", "c", "d"]);
  assert.deepEqual(d.tokens, { Treasure: 0, Clue: 2 });
  assert.deepEqual(b.binders.map(x => [x.cols, x.rows]), [[3, 10], [4, 3]]);
  assert.deepEqual(b.binders[0].slots, [null, { sid: "a" }]);
  assert.deepEqual(s.info, { title: "Log", packs_planned: 0 });
  assert.deepEqual([i.count, i.trade], [1, 2]);
});

test("an ordinary older backup arrives unchanged", () => {
  const docs = [
    { g: "mtg", c: "decks", _k: "d1", id: "d1", name: "Deck", format: "commander", commanders: ["z"], _t: 1, tokens: { Clue: 0 }, notes: "",
      cards: [{ sid: "a", count: 1, board: "main" }, { sid: "b", count: 37 }], built: true },
    { g: "mtg", c: "decks", _k: "d2", id: "d2", name: "Old", _t: 1 },
    { g: "mtg", c: "lists", _k: "binders", id: "binders", _t: 1, version: 1, binders: [{ id: "b", cols: 2, rows: 2, slots: [] }, { id: "o", slots: [null] }] },
    { g: "mtg", c: "lists", _k: "l1", id: "l1", _t: 1, name: "List", items: { u1: 2 } },
    { g: "mtg", c: "sessions", _k: "s1", id: "s1", _t: 1, info: { packs_planned: 10, paid: 12.5 }, packs: [{ cards: [] }] },
    { g: "mtg", c: "sessions", _k: "s2", id: "s2", _t: 1, packs: [] },
    { g: "mtg", c: "items", _k: "i1", id: "a_0", _t: 1, count: 3, trade: 0, price: 1.25 },
    { g: "mtg", c: "items", _k: "i2", id: "a_0", _t: 1 },
  ];
  const before = JSON.parse(JSON.stringify(docs));
  assert.deepEqual(docs1(...docs).write, before);
});

test("the deck page writes the card count as text", () => {
  const src = readFileSync(new URL("../pages/decks.js", import.meta.url), "utf-8");
  assert.equal(src.split("${esc(a.count)}").length - 1, 2);
  assert.doesNotMatch(src, />\$\{a\.count\}/);
});
