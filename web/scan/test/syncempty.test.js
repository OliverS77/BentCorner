// logic/sync.js – an emptied or deleted vault (SYNC-PLAN §6, performance's rule 06.11.2026, the desktop the same): a
// fake vault like box.py 040ed43 – del clears everything (version 0) and leaves "deleted": t on get until a put.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import { Clock, op } from "../logic/syncops.js";
import { newSeed } from "../logic/identity.js";
import { memStore } from "./fakes.js";

function vault() {
  let version = 0, items = [], gone = 0;
  const err = (status, body) => Object.assign(new Error(String(status)), { status, body, kind: status === 409 ? "conflict" : "other" });
  return {
    puts: [],
    async get(seed, since) {
      return { version, items: since < version ? items.filter(i => i.seq > since) : [], ...(gone && !version ? { deleted: gone } : {}) };
    },
    async put(seed, kind, base, data) {
      if (base !== version) throw err(409, { version });
      this.puts.push(kind);
      version += 1; gone = 0;
      if (kind === "snap") items = [];
      items.push({ seq: version, kind, data, t: 0 });
      return { ok: true, version };
    },
    del(t = 1_793_000_000) { version = 0; items = []; gone = t; },   // "delete online backup" on some device
    empty() { version = 0; items = []; },                             // the test instance emptied (no marker)
  };
}
function device(dev, t0 = 1_793_600_000_000) {
  const G = memStore();
  let t = t0;
  const clock = new Clock(dev, 0, 0, () => t++);
  return {
    dev, G,
    async own(key, name) { const o = op(clock, "mtg/decks", key, { s: { name }, create: true }); await G.put("sync_ops", { id: o.o, op: o }); },
    asides: [],
    x(seed, net) { return S.exchange({ G, net, seed, dev, asideNow: async why => { this.asides.push([why, ...(await this.names())]); } }); },
    async names() { return Object.values((await S.loadState(G)).view("mtg/decks")).map(d => d.name).sort(); },
  };
}
async function twoInSync() {
  const seed = await newSeed(), net = vault(), A = device("aaaa"), B = device("bbbb", 1_793_700_000_000);
  await A.own("d1", "Elfen"); await A.x(seed, net);
  await B.own("d2", "Goblins"); await B.x(seed, net); await A.x(seed, net);
  return { seed, net, A, B };
}

test("deleted on purpose elsewhere: report.deleted, nothing sent, no question – also for a new device", async () => {
  const { seed, net, A } = await twoInSync();
  net.del(1_793_111_111);
  await A.own("d3", "after");
  const r = await A.x(seed, net);
  assert.equal(r.deleted, 1_793_111_111);
  assert.equal(r.emptied, false);
  assert.equal(net.puts.length, 2);   // nothing new (twoInSync sent 2)
  assert.equal((await A.G.all("sync_ops")).length, 1);   // the own change stays on this device
  const N = device("nnnn");
  assert.equal((await N.x(seed, net)).deleted, 1_793_111_111);
});

test("emptied without a marker: report.emptied, nothing sent – the page asks", async () => {
  const { seed, net, B } = await twoInSync();
  net.empty();
  const r = await B.x(seed, net);
  assert.equal(r.emptied, true);
  assert.equal(r.deleted, 0);
  assert.equal(net.puts.length, 2);
});

test("back it up again: this device's whole state as a snap from 0; the other device takes it without a question", async () => {
  const { seed, net, A, B } = await twoInSync();
  net.empty();
  await B.G.put("settings", { id: "sync_restore", v: true });
  const rb = await B.x(seed, net);
  assert.equal(rb.snap, true);
  assert.deepEqual(net.puts.slice(-1), ["snap"]);
  assert.equal(await B.G.get("settings", "sync_restore"), null);
  await A.own("d4", "A meanwhile");   // A had version 3 – the vault is at 1 now: older, but a snap is there
  const ra = await A.x(seed, net);
  assert.equal(ra.emptied, false);
  assert.equal(ra.deleted, 0);
  assert.equal(ra.sent, 1);
  assert.deepEqual(await A.names(), ["A meanwhile", "Elfen", "Goblins"]);
  await B.x(seed, net);
  assert.deepEqual(await B.names(), ["A meanwhile", "Elfen", "Goblins"]);
});

test("turned on again after 'deleted': the marker counts as empty this once – the snap goes, the marker is gone", async () => {
  const { seed, net, A, B } = await twoInSync();
  net.del();
  assert.ok((await A.x(seed, net)).deleted);
  await A.G.put("settings", { id: "sync_restore", v: true });
  const r = await A.x(seed, net);
  assert.equal(r.snap, true);
  assert.equal(r.deleted, 0);
  assert.ok(!(await net.get(seed, 0)).deleted);
  const rb = await B.x(seed, net);   // B: older version, a snap there -> taken
  assert.equal(rb.deleted, 0);
  assert.deepEqual(await B.names(), ["Elfen", "Goblins"]);
});

test("both said 'back it up again': the later one gets 409, sends no second snap, takes the first one's state", async () => {
  const { seed, net, A, B } = await twoInSync();
  net.empty();
  await A.G.put("settings", { id: "sync_restore", v: true });
  await B.G.put("settings", { id: "sync_restore", v: true });
  await B.own("d5", "B open");
  // A's get comes before B's snap, A's put after it -> 409 for A
  const realPut = net.put.bind(net);
  let first = true;
  net.put = async (...a) => {
    if (first) { first = false; await S.exchange({ G: B.G, net: { ...net, put: realPut }, seed, dev: "bbbb" }); }
    return realPut(...a);
  };
  const ra = await A.x(seed, net);
  net.put = realPut;
  assert.equal(net.puts.filter(k => k === "snap").length, 1);   // only B's
  assert.equal(await A.G.get("settings", "sync_restore"), null);
  assert.equal(ra.snap, false);
  assert.deepEqual(await A.names(), ["B open", "Elfen", "Goblins"]);
});

// legal way a (07.11., performance 3975e483): a device already set up never loses silently what the new backup lacks
test("backed up anew without what this device had: its state goes aside first (takeover line), then the new backup", async () => {
  const { seed, net, A, B } = await twoInSync();
  for (const D of [A, B]) await D.G.put("settings", { id: "sync_seeded", v: true });
  await B.own("d3", "Mono"); await B.x(seed, net);   // d3 in the vault – A doesn't fetch it
  net.empty();
  await A.G.put("settings", { id: "sync_restore", v: true });
  assert.equal((await A.x(seed, net)).snap, true);    // A backs up anew – without d3
  B.asides.length = 0;
  const rb = await B.x(seed, net);
  assert.deepEqual(B.asides, [["takeover", "Elfen", "Goblins", "Mono"]], "B's own state (still with Mono) went aside before it was replaced");
  assert.equal(rb.asideFirst, "takeover");
  assert.equal(rb.aside, "", "not the takeover path – B's unsent ops would go there");
  assert.deepEqual(await B.names(), ["Elfen", "Goblins"], "then the new backup");
});

test("backed up anew with the same state: nothing aside, no line; unsent ops still go on top", async () => {
  const { seed, net, A, B } = await twoInSync();
  for (const D of [A, B]) await D.G.put("settings", { id: "sync_seeded", v: true });
  net.empty();
  await B.G.put("settings", { id: "sync_restore", v: true });
  await B.x(seed, net);
  await A.own("d4", "A meanwhile");
  A.asides.length = 0;
  const ra = await A.x(seed, net);
  assert.deepEqual(A.asides, []);
  assert.equal(ra.asideFirst, "");
  assert.equal(ra.sent, 1);
  assert.deepEqual(await A.names(), ["A meanwhile", "Elfen", "Goblins"]);
});

test("not set up yet (sync_seeded not true): nothing aside – its data is seeded against the new backup instead", async () => {
  const { seed, net, A, B } = await twoInSync();
  await B.own("d3", "Mono"); await B.x(seed, net);
  net.empty();
  await A.G.put("settings", { id: "sync_restore", v: true });
  await A.x(seed, net);
  B.asides.length = 0;
  await B.x(seed, net);
  assert.deepEqual(B.asides, []);
});

test("only the device list (or other kinds a set-aside doesn't keep) differs: nothing aside (performance desk-asidekinds)", async () => {
  const { State, op: mk, Clock: C } = await import("../logic/syncops.js");
  const clock = new C("zzzz", 0, 0, (() => { let t = 1_793_900_000_000; return () => t++; })());
  const a = new State(), b = new State();
  for (const st of [a, b]) st.apply(mk(clock, "mtg/decks", "d1", { s: { name: "Elfen" }, create: true }));
  b.apply(mk(clock, "*/devices", "dev1", { s: { seen: 2 }, create: true }));
  b.apply(mk(clock, "*/friends", "f1", { s: { name: "x" }, create: true }));
  a.apply(mk(clock, "*/devices", "dev1", { s: { seen: 1 }, create: true }));
  a.apply(mk(clock, "*/friends", "f1", { s: { name: "y" }, create: true }));
  assert.equal(S.differs(a, b), false);
  b.apply(mk(clock, "mtg/decks", "d2", { s: { name: "Mono" }, create: true }));
  a.apply(mk(clock, "mtg/decks", "d2", { s: { name: "anders" }, create: true }));
  assert.equal(S.differs(a, b), true, "a deck that differs still counts");
});
