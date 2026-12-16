// Coupling with data on both sides (Oliver 06.11., the desktop's syncrun join/keep_mine/_foreign_takeover/_stale):
// „keep this device's state“ sends this device's whole state as ONE snap with takeover (the kinds the web doesn't keep
// pass through from the vault); another device that sees a newer takeover drops its unsent changes, sets its own data
// aside (takeAll) and takes the vault 1:1; out of sync longer than TOMB_DAYS: the same, reason "offline".
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import * as SP from "../logic/syncpair.js";
import { Clock, op, TOMB_DAYS } from "../logic/syncops.js";
import { unpack } from "../logic/syncpack.js";
import { vaultOpenBytes } from "../logic/pairing.js";
import { newSeed } from "../logic/identity.js";
import { memStore } from "./fakes.js";

function vault() {
  let version = 0, items = [];
  return {
    async get(seed, since) { return { version, items: since < version ? items.filter(i => i.seq > since) : [] }; },
    async put(seed, kind, base, data) {
      if (base !== version) throw Object.assign(new Error("409"), { status: 409, kind: "conflict" });
      version += 1;
      if (kind === "snap") items = [];
      items.push({ seq: version, kind, data, t: 0 });
      return { ok: true, version };
    },
    get items() { return items; },
  };
}
let T = 1_793_600_000_000;
const clockOf = dev => new Clock(dev, 0, 0, () => (T += 1000));
function device(dev) {
  const G = memStore(), clock = clockOf(dev), took = [];
  const own = async (kind, key, fields, opts = {}) => { const o = op(clock, kind, key, { s: fields, create: true, ...opts }); await G.put("sync_ops", { id: o.o, op: o }); return o; };
  const ex = (net, seed, extra = {}) => S.exchange({ G, net, seed, dev, now: () => T, takeAll: async (st, why) => { took.push(why); }, ...extra });
  return { dev, G, own, ex, took };
}
const decks = async G => Object.keys((await S.loadState(G)).view("mtg/decks")).sort();

test("„keep mine“ on the phone: one snap with takeover – its decks and alarms, the PC's team messages passed through; the PC takes it 1:1", async () => {
  const seed = await newSeed(), net = vault(), PC = device("pcpc"), PH = device("phph");
  await PC.own("mtg/decks", "pc-deck", { name: "PC" });
  await PC.own("*/alarms", "mtg|card|Bolt|m10|s1|0|", { below: 150, src: "cm", basis: "trend" });
  await PC.own("*/inbox", "n1", { t: 1793600000000, title: "Hallo", text: "Team", via: "news", read: false });
  await PC.ex(net, seed);
  // the phone chose „keep this device's state“: its documents are seeded against nothing at the first exchange
  await PH.G.put("settings", { id: "sync_takeover_out", v: { at: T, device: "phone" } });
  const seedNow = async () => { await PH.own("mtg/decks", "phone-deck", { name: "Handy" }); };
  const r = await PH.ex(net, seed, { seedNow });
  assert.equal(r.snap, true);
  const snap = await unpack(await vaultOpenBytes(seed, net.items[0].data));
  assert.equal(snap.takeover.dev, "phph");
  assert.equal(snap.takeover.device, "phone");
  assert.deepEqual(Object.keys(snap.kinds["mtg/decks"]), ["phone-deck"], "only the phone's decks");
  assert.ok(snap.kinds["*/inbox"]["n1"], "the PC's team message passed through (the web keeps no inbox)");
  assert.equal(snap.kinds["*/alarms"]?.["mtg|card|Bolt|m10|s1|0|"], undefined, "alarms: the phone's own state (web-preisalarme 16.12.)");
  assert.equal(await PH.G.get("settings", "sync_takeover_out"), null);
  // the PC: an unsent change of its own, then it sees the takeover -> own aside, the vault 1:1, its change dropped
  await PC.own("mtg/decks", "pc-deck-2", { name: "PC 2" });
  const rp = await PC.ex(net, seed);
  assert.equal(rp.aside, "takeover");
  assert.deepEqual(PC.took, ["takeover"]);
  assert.deepEqual(await decks(PC.G), ["phone-deck"]);
  assert.deepEqual(await PC.G.all("sync_ops"), [], "its unsent change is in what was set aside, not sent");
  assert.ok(rp.changed.includes("mtg/decks"));
  const again = await PC.ex(net, seed);
  assert.equal(again.aside, "", "the same takeover only once");
});

test("out of sync longer than tombstones live: the vault's state, own data aside (\"offline\")", async () => {
  const seed = await newSeed(), net = vault(), A = device("aaaa"), B = device("bbbb");
  await A.own("mtg/decks", "a1", { name: "A" });
  await A.ex(net, seed);
  await B.ex(net, seed);
  await B.own("mtg/decks", "b-late", { name: "B nach langer Zeit" });   // made offline, long ago
  T += (TOMB_DAYS + 1) * 86400 * 1000;
  const r = await B.ex(net, seed);
  assert.equal(r.aside, "offline");
  assert.deepEqual(B.took, ["offline"]);
  assert.deepEqual(await decks(B.G), ["a1"]);
});

test("both chose „keep mine“: the later one sees the first one's takeover – takes it, doesn't send its own (again)", async () => {
  const seed = await newSeed(), net = vault(), A = device("aaaa"), B = device("bbbb");
  await A.G.put("settings", { id: "sync_takeover_out", v: { at: T, device: "pc" } });
  await A.ex(net, seed, { seedNow: async () => { await A.own("mtg/decks", "a", { name: "A" }); } });
  // B chose „keep mine“ too, before it ever saw A's choice – its first exchange finds A's takeover in the vault
  await B.G.put("settings", { id: "sync_takeover_out", v: { at: T + 5, device: "phone" } });
  const r = await B.ex(net, seed, { seedNow: async () => { await B.own("mtg/decks", "b", { name: "B" }); } });
  assert.equal(r.again, true);
  assert.equal(r.aside, "takeover");
  assert.equal(await B.G.get("settings", "sync_takeover_out"), null);
  assert.deepEqual(await decks(B.G), ["a"]);
});

test("the question: only when both have data; otherwise automatic", () => {
  const none = { decks: 0, lists: 0, wishes: 0, binders: 0, friends: 0, cards: 0 }, some = { ...none, decks: 2, cards: 40 };
  assert.deepEqual(SP.joinQuestion(some, none), { ask: false, mode: "mine" });
  assert.deepEqual(SP.joinQuestion(none, some), { ask: false, mode: "merge" }, "a new device without data: merged, no question (Oliver 11.11.)");
  assert.equal(SP.joinQuestion(some, { ...none, friends: 1 }).ask, true);
  // U6 (lead 11.11.): the same state on both sides – no question, merged; one card more on one side – asked
  assert.deepEqual(SP.joinQuestion({ ...some }, { ...some }), { ask: false, mode: "merge" });
  assert.equal(SP.joinQuestion({ ...some, cards: 41 }, some).ask, true);
  assert.equal(SP.joinQuestion({ ...some, wishes: 0 }, { ...some, wishes: 1 }).ask, true);
  const docs = [{ g: "mtg", c: "decks", _k: "d1" }, { g: "mtg", c: "items", _k: "u1", count: 3 }, { g: "mtg", c: "items", _k: "u2" },
                { g: "*", c: "settings", _k: "relay", v: { friends: { A: { status: "ok" }, B: { status: "in" } } } }];
  assert.deepEqual(SP.hereCounts(docs), { decks: 1, lists: 0, wishes: 0, binders: 0, friends: 1, cards: 4 });
});
