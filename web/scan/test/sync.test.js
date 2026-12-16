// logic/sync.js – one exchange: two devices of one identity share an in-memory vault that behaves like box.py
// (version counter, 409 on an old base, add appends, snap replaces). Against a real local box.py: labs/web-syncnet.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import { Clock, op, canonical } from "../logic/syncops.js";
import { newSeed } from "../logic/identity.js";
import { vaultOpenBytes } from "../logic/pairing.js";
import { unpack } from "../logic/syncpack.js";
import { memStore } from "./fakes.js";

function vault() {
  let version = 0, items = [];
  const err = (status, body) => Object.assign(new Error(String(status)), { status, body, kind: status === 409 ? "conflict" : "other" });
  return {
    puts: 0,
    async get(seed, since) { return { version, items: since < version ? items.filter(i => i.seq > since) : [] }; },
    async put(seed, kind, base, data) {
      this.puts++;
      if (base !== version) throw err(409, { version });
      version += 1;
      if (kind === "snap") items = [];
      items.push({ seq: version, kind, data, t: 0 });
      return { ok: true, version };
    },
    get items() { return items; },
  };
}
// a device: its store, its clock, a way to record own ops like store.js does
function device(dev, t0 = 1_793_600_000_000) {
  const G = memStore();
  let t = t0;
  const clock = new Clock(dev, 0, 0, () => t++);
  return {
    dev, G,
    async own(kind, key, fields, create = true) {
      const o = op(clock, kind, key, { s: fields, create });
      await G.put("sync_ops", { id: o.o, op: o });
      return o;
    },
  };
}

test("A sends its ops, B fetches them; nothing pending afterwards; a second exchange is quiet", async () => {
  const seed = await newSeed(), net = vault();
  const A = device("aaaa"), B = device("bbbb");
  await A.own("mtg/decks", "d1", { name: "Elfen" });
  await A.own("mtg/decks", "d2", { name: "Goblins" });
  const ra = await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  assert.equal(ra.sent, 2);
  assert.deepEqual(await A.G.all("sync_ops"), []);
  const pkg = await unpack(await vaultOpenBytes(seed, net.items[0].data));
  assert.equal(pkg.t, "add"); assert.equal(pkg.dev, "aaaa"); assert.equal(pkg.ops.length, 2);
  let changed = null;
  const rb = await S.exchange({ G: B.G, net, seed, dev: "bbbb", onChanged: c => { changed = c; } });
  assert.equal(rb.got, 2);
  assert.deepEqual(changed, ["mtg/decks"]);
  const sa = await S.loadState(A.G), sb = await S.loadState(B.G);
  assert.equal(canonical(sb.view("mtg/decks")), canonical(sa.view("mtg/decks")));
  const quiet = await S.exchange({ G: B.G, net, seed, dev: "bbbb" });
  assert.equal(quiet.got + quiet.sent, 0);
  assert.equal(net.puts, 1);
});

test("both changed the same deck: 409 for the later one -> it fetches, merges (last writer per field), sends", async () => {
  const seed = await newSeed(), net = vault();
  const A = device("aaaa", 1_000), B = device("bbbb", 2_000);   // B's change is later
  await A.own("mtg/decks", "d1", { name: "A-Name" });
  await B.own("mtg/decks", "d1", { name: "B-Name" });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  const rb = await S.exchange({ G: B.G, net, seed, dev: "bbbb" });
  assert.equal(rb.sent, 1);
  await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  const va = (await S.loadState(A.G)).view("mtg/decks"), vb = (await S.loadState(B.G)).view("mtg/decks");
  assert.equal(canonical(va), canonical(vb));
  assert.equal(va.d1.name, "B-Name");
  // B's put came on an old base once? B fetched first (its get comes before its put), so no 409 here:
  const C = device("cccc", 3_000);
  await C.own("mtg/decks", "d2", { name: "C" });
  const slow = { ...net, get: net.get.bind(net), put: net.put.bind(net) };
  let first = true;
  slow.get = async (s, since) => { const r = await net.get(s, since); if (first) { first = false; await A.own("mtg/decks", "d3", { name: "A2" }); await S.exchange({ G: A.G, net, seed, dev: "aaaa" }); } return r; };
  const rc = await S.exchange({ G: C.G, net: slow, seed, dev: "cccc" });
  assert.equal(rc.sent, 1, "after the 409 it fetched again and sent");
  assert.ok((await S.loadState(C.G)).view("mtg/decks").d3, "and has A's newer deck");
});

test("a snap marker sends one snap; a new device takes the snap and has everything", async () => {
  const seed = await newSeed(), net = vault();
  const A = device("aaaa");
  for (let i = 0; i < 5; i++) await A.own("mtg/decks", `d${i}`, { name: `D${i}` });
  await A.G.put("sync_ops", { id: "snap|mtg/decks", snap: "mtg/decks" });
  const ra = await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  assert.equal(ra.snap, true);
  assert.equal(net.items.length, 1); assert.equal(net.items[0].kind, "snap");
  const N = device("nnnn");
  const rn = await S.exchange({ G: N.G, net, seed, dev: "nnnn" });
  assert.deepEqual(rn.changed, ["mtg/decks"]);
  assert.equal(Object.keys((await S.loadState(N.G)).view("mtg/decks")).length, 5);
});

test("a newer format: stop, say so, apply nothing; own pending ops stay", async () => {
  const seed = await newSeed(), net = vault();
  const { vaultSealBytes } = await import("../logic/pairing.js");
  const { pack } = await import("../logic/syncpack.js");
  await net.put(seed, "add", 0, await vaultSealBytes(seed, await pack({ v: 2, t: "add", dev: "zzzz", ops: [] })));
  const A = device("aaaa");
  await A.own("mtg/decks", "d1", { name: "x" });
  const r = await S.exchange({ G: A.G, net, seed, dev: "aaaa" });
  assert.equal(r.newer, true);
  assert.equal((await A.G.all("sync_ops")).length, 1);
});

test("deletes leave the vault (legal 5a): a purge kind -> snap now; other deletes -> a compacting snap at most once a day", async () => {
  const seed = await newSeed(), net = vault(), A = device("aaaa");
  let t = 1_793_600_000_000;
  const now = () => t;
  await A.own("mtg/decks", "d1", { name: "Burn" });
  await A.own("mtg/offers", "x1", { status: "sent", versions: "[]" });
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, false);
  // the first delete ever (no snap yet): compacting snap
  const del = async (kind, key) => { const o = op(new Clock("aaaa", t, 50, () => t), kind, key, { del: true }); await A.G.put("sync_ops", { id: o.o, op: o }); };
  await del("mtg/decks", "d1");
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, true);
  // another ordinary delete within the day: no snap
  t += 60_000;
  await A.own("mtg/decks", "d2", { name: "Elves" });
  await S.exchange({ G: A.G, net, seed, dev: "aaaa", now });
  await del("mtg/decks", "d2");
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, false);
  // a trade deleted (purge kind): snap at once
  t += 60_000;
  await del("mtg/offers", "x1");
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, true);
  // an ordinary delete an hour after the trade's snap: waits; a day after that snap: compacted
  t += 3_600_000;
  await A.own("mtg/decks", "d3", { name: "Goblins" });
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, false, "no delete since the last snap");
  await del("mtg/decks", "d3");
  t += 1000;
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, false, "within 24 h of the trade's snap");
  t += 86_400_000;
  assert.equal((await S.exchange({ G: A.G, net, seed, dev: "aaaa", now })).snap, true, "the day is over: the leftover delete gets compacted");
});
