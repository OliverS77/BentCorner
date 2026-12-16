// The collection through the whole exchange (logic/sync.js with logsNow/logsBack → logic/synclogsrun.js): two devices
// of one identity over the in-memory vault (packed, sealed, version counter like box.py). The io here is store.js's
// logsIo in memory: ops into "*"/sync_ops with the clock, the game's documents in its own store.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/sync.js";
import * as Run from "../logic/synclogsrun.js";
import * as L from "../logic/synclogs.js";
import { clockOf, withClock } from "../logic/synclog.js";
import { newSeed } from "../logic/identity.js";
import { pyReprFloat } from "../logic/py.js";
import { memStore } from "./fakes.js";

const T = 1793600000.0;
let WALL = Math.trunc(T * 1000);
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
  };
}
function device(dev) {
  const G = memStore(), M = memStore();
  let ver = 0;
  const strip = d => { const { _t, ...o } = d; return o; };
  const io = {
    async read() {
      return { logs: (await M.all("sessions")).map(strip), bookings: (await M.all("bookings")).map(strip), items: (await M.all("items")).map(strip),
               hidden: new Set((await M.all("hidden")).map(h => h.id)), stamp: ver };
    },
    async commit(g, puts, dels, stamp) {
      if (stamp !== ver) return false;
      for (const [c, d] of puts) await M.put(c, d);
      for (const [c, k] of dels) await M.del(c, k);
      ver++;
      return true;
    },
    async ops(fn) {
      const clock = clockOf(dev, await G.get("settings", "sync_clock"), () => (WALL += 1000));   // one wall clock for both devices
      const ops = fn(clock);
      for (const o of ops) await G.put("sync_ops", { id: o.o, op: o });
      await G.put("settings", withClock(clock));
      return ops.length;
    },
    async meta(k) { return (await G.get("sync_meta", k))?.v ?? null; },
    async setMeta(k, v) { await G.put("sync_meta", { id: k, v }); },
    async backup() {},
  };
  return {
    dev, G, M, io,
    async scan(sid, names) {
      const cards = names.map((n, i) => ({ id: `${n}-id_0`, name: n, set: "tst", number: String(i + 1), lang: "en", foil: false, cond: "near_mint", added: T + i, price: 1.25 }));
      await M.put("sessions", { id: sid, started: T, ended: T + 100, collection: true, info: { kind: "cards", title: sid }, packs: [{ opened: T, type: "booster", cards }] });
      for (const [i, e] of cards.entries()) await M.put("items", { id: e.id, name: e.name, set: "tst", number: e.number, uid: `${dev}${i}`, lang: "en", foil: false, count: 1, added: e.added, src: `${sid}/${pyReprFloat(e.added)}`, cond: "near_mint" });
      ver++;
    },
    async coll() { return L.itemsNow((await io.read()).items); },
    exchange(net, seed) {
      return S.exchange({ G, net, seed, dev,
        logsNow: st => Run.beforeSend(io, ["mtg"], st, { dev }),
        logsBack: view => Run.afterExchange(io, ["mtg"], view) });
    },
  };
}

test("through the exchange: A's scan reaches B, B's change reaches A, then everything is quiet", async () => {
  const seed = await newSeed(), net = vault(), A = device("aaaa"), B = device("bbbb");
  await A.scan("2026-11-07_10-00-00", ["A", "B"]);
  const ra = await A.exchange(net, seed);
  assert.ok(ra.sent > 0);
  const rb = await B.exchange(net, seed);
  assert.deepEqual(rb.logs, ["mtg"]);
  assert.deepEqual(await B.coll(), await A.coll());
  // B changes a card's language in the log and the collection, like the card page does
  const log = (await B.M.all("sessions"))[0];
  log.packs[0].cards[0].lang = "de";
  await B.M.put("sessions", log);
  const it = (await B.M.all("items")).find(x => x.name === "A");
  await B.M.put("items", { ...it, lang: "de" });
  const rb2 = await B.exchange(net, seed);
  assert.ok(rb2.sent > 0);
  const ra2 = await A.exchange(net, seed);
  assert.deepEqual(ra2.logs, ["mtg"]);
  assert.equal((await A.M.all("items")).find(x => x.name === "A").lang, "de");
  assert.deepEqual(await A.coll(), await B.coll());
  const quiet = [await A.exchange(net, seed), await B.exchange(net, seed)];
  assert.deepEqual(quiet.map(r => [r.sent, r.logs]), [[0, []], [0, []]]);
});

test("a phone that just coupled (no logs of its own): the PC's collection still arrives (gamesOf includes the vault's games)", async () => {
  const Run2 = await import("../logic/synclogsrun.js");
  const seed = await newSeed(), net = vault(), A = device("aaaa"), B = device("bbbb");
  await A.scan("2026-11-07_10-00-00", ["A", "B"]);
  await A.exchange(net, seed);
  // B the way the runner calls it: its own games (none) + the vault's
  const r = await S.exchange({ G: B.G, net, seed, dev: "bbbb",
    logsNow: st => Run2.beforeSend(B.io, Run2.gamesOf([], st), st, { dev: "bbbb" }),
    logsBack: (view, st) => Run2.afterExchange(B.io, Run2.gamesOf([], st), view) });
  assert.deepEqual(r.logs, ["mtg"]);
  assert.deepEqual(await B.coll(), await A.coll());
  assert.deepEqual(Run2.gamesOf(["pokemon"], { kinds: { "mtg/logrows": {}, "*/profile": {}, "mtg/decks": {} } }), ["mtg", "pokemon"]);
});
