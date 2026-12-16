// logic/synclogsrun.js – the collection in the web's sync run, like performance's tests/test_synclogs_run.py
// (desk-logsync 2f687530): two devices over one State (the vault), the documents in memory stores.
// The transition (doubled µs apart, „By hand“ logs with the device id) only at the first sync, a silent backup first,
// one write; a write that finds the documents changed meanwhile leaves them whole (the next run).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../logic/synclogs.js";
import * as Run from "../logic/synclogsrun.js";
import { Clock, State, SNAP_OPS } from "../logic/syncops.js";
import { pyReprFloat } from "../logic/py.js";
import { memStore } from "./fakes.js";

const T = 1793600000.0;
const card = (name, n = 1) => ({ id: `${name}-id_0`, name, set: "tst", number: String(n), rarity: "rare", eur: 1.25, eur_foil: 2.5 });
const scanLog = (sid, names, when = T) => ({ id: sid, started: when, ended: when + 100, collection: true,
  info: { kind: "cards", title: sid, active: false },
  packs: [{ opened: when, type: "booster", cards: names.map((n, i) => ({ ...card(n, i + 1), lang: "en", foil: false, cond: "near_mint", added: when + i, price: 1.25 })) }] });

// one device: its game store, its bookkeeping, the io store.js gives the runner (here in memory)
function device(dev, now) {
  const st = memStore(), meta = new Map(), backups = [], ops = [];
  let ver = 0, clock = new Clock(dev, 0, 0, now), failCommit = false;
  const io = {
    async read() {
      const strip = d => { const { _t, ...o } = d; return o; };
      return { logs: (await st.all("sessions")).map(strip), bookings: (await st.all("bookings")).map(strip),
               items: (await st.all("items")).map(strip), hidden: new Set((await st.all("hidden")).map(h => h.id)), stamp: ver };
    },
    async commit(game, puts, dels, stamp) {
      if (stamp !== ver || failCommit) return false;
      for (const [c, d] of puts) await st.put(c, d);
      for (const [c, k] of dels) await st.del(c, k);
      ver++;
      return true;
    },
    async ops(fn) { const o = fn(clock); ops.push(...o); return o.length; },
    async meta(k) { return meta.has(k) ? structuredClone(meta.get(k)) : null; },
    async setMeta(k, v) { meta.set(k, structuredClone(v)); },
    async backup(game, data) { backups.push(structuredClone({ ...data, hidden: [...data.hidden] })); },
  };
  const D = { dev, st, io, meta, backups, ops,
    touch: () => { ver++; },
    set failCommit(v) { failCommit = v; },
    async saveLog(d) { await st.put("sessions", d); ver++; },
    async saveItems(items) { for (const it of items) await st.put("items", it); ver++; },
    async data() { return io.read("mtg"); },
    async coll() { return L.itemsNow((await D.data()).items); },
    async library() { const d = await D.data(); return L.library(L.explode(d.logs, d.bookings, d.items)); },
    // one exchange: seed or record into the vault's State, then write back what the State says
    async sync(vault) {
      const before = ops.length;
      if (!(await io.meta("logs_seeded:mtg"))) await Run.seed(io, "mtg", vault, { dev });
      else await Run.record(io, "mtg");
      for (const o of ops.slice(before)) vault.apply(o);
      return Run.writeBack(io, "mtg", k => vault.view(k), { cardOf: id => ({ img: `${id}.jpg`, rarity: "rare" }) });
    },
  };
  return D;
}
async function scan(D, sid, names, when = T) {
  const log = scanLog(sid, names, when);
  await D.saveLog(log);
  await D.saveItems(log.packs[0].cards.map((e, i) => ({ ...card(e.name), uid: `${D.dev}${sid.slice(-2)}${i}`, lang: "en", foil: false,
    count: 1, added: e.added, src: `${sid}/${pyReprFloat(e.added)}`, cond: "near_mint" })));
  return log;
}
// old data: a scan log and a „By hand“ log whose lines share µs (written before freeAdded)
async function oldData(D) {
  await scan(D, "2026-11-07_10-00-00", ["A"]);
  const f = { ...card("F"), uid: "uf", lang: "en", foil: false, count: 3, added: T + 5, src: null, cond: "near_mint" };
  await D.saveItems([f]);
  await D.saveLog({ id: "manual_2026-11-07", started: T, ended: T + 6, collection: false, info: { kind: "manual", title: "" },
    packs: [{ opened: T, type: "manual", cards: [0, 0, 0].map(() => ({ ...card("F"), uid: "uf", delta: 1, lang: "en", foil: false,
      cond: "near_mint", added: T + 5, price: 1.0 })) }] });
}

test("first sync: doubles move apart, the „By hand“ log gets the device id, one silent backup; once is enough", async () => {
  const now = () => Math.trunc(T * 1000), vault = new State(), A = device("aaaa", now);
  await oldData(A);
  const collBefore = await A.coll();
  await A.sync(vault);
  const ids = (await A.data()).logs.map(d => d.id).sort();
  assert.deepEqual(ids, ["2026-11-07_10-00-00", "manual_2026-11-07_aaaa"]);
  const man = (await A.data()).logs.find(d => d.id.startsWith("manual_"));
  assert.equal(new Set(man.packs[0].cards.map(c => L.us(c.added))).size, 3);
  assert.equal(A.backups.length, 1);
  assert.equal(A.backups[0].logs.find(d => d.id.startsWith("manual_")).id, "manual_2026-11-07", "the backup is the old state");
  assert.deepEqual(await A.coll(), collBefore);
  assert.deepEqual(await A.library(), await A.coll());
  assert.ok(man.stats, "a log written carries its figures");
  const snap = JSON.stringify(await A.data());
  await A.sync(vault);
  assert.equal(JSON.stringify(await A.data()), snap);
  assert.equal(A.backups.length, 1);
});

test("changed meanwhile: the write leaves the documents whole, nothing counts as done – the next run does it", async () => {
  const now = () => Math.trunc(T * 1000), vault = new State(), A = device("aaaa", now);
  await oldData(A);
  const before = JSON.stringify(await A.data());
  A.failCommit = true;
  assert.equal(await Run.seed(A.io, "mtg", vault, { dev: "aaaa" }), null);
  assert.equal(JSON.stringify(await A.data()), before);
  assert.equal(await A.io.meta("logs_ready:mtg"), null);
  assert.equal(await A.io.meta("logs_seeded:mtg"), null);
  A.failCommit = false;
  await A.sync(vault);
  assert.ok((await A.data()).logs.some(d => d.id === "manual_2026-11-07_aaaa"));
});

test("no backup, no change", async () => {
  const now = () => Math.trunc(T * 1000), vault = new State(), A = device("aaaa", now);
  await oldData(A);
  const before = JSON.stringify(await A.data());
  A.io.backup = async () => { throw new Error("no room"); };
  await assert.rejects(A.sync(vault));
  assert.equal(JSON.stringify(await A.data()), before);
});

test("a scan reaches B: same collection, B's own images and figures, every card's price", async () => {
  let t = Math.trunc(T * 1000);
  const now = () => t, vault = new State(), A = device("aaaa", now), B = device("bbbb", now);
  await scan(A, "2026-11-07_10-00-00", ["A", "B"]);
  await A.sync(vault);
  t += 1000;
  await B.sync(vault);
  assert.deepEqual(await B.coll(), await A.coll());
  assert.deepEqual(await B.library(), await B.coll());
  assert.deepEqual(new Set((await B.data()).items.map(it => it.img)), new Set(["A-id_0.jpg", "B-id_0.jpg"]));
  for (const d of (await B.data()).logs) {
    assert.ok(d.stats);
    assert.ok(d.packs.every(p => p.cards.every(e => "price" in e)));
  }
});

test("a language changed on B arrives on A (recorded from the shadow, written back on A)", async () => {
  let t = Math.trunc(T * 1000);
  const now = () => t, vault = new State(), A = device("aaaa", now), B = device("bbbb", now);
  const log = await scan(A, "2026-11-07_10-00-00", ["A"]);
  await A.sync(vault);
  t += 1000;
  await B.sync(vault);
  t += 1000;
  const bl = (await B.data()).logs.find(d => d.id === log.id);
  bl.packs[0].cards[0].lang = "de";
  await B.saveLog(bl);
  const items = (await B.data()).items;
  items[0].lang = "de";
  await B.saveItems(items);
  await B.sync(vault);
  t += 1000;
  await A.sync(vault);
  assert.deepEqual((await A.data()).items.map(it => it.lang), ["de"]);
  assert.deepEqual(await A.library(), await A.coll());
});

test("the same second on both devices: the later one's log gets its device id, both have both cards", async () => {
  let t = Math.trunc(T * 1000);
  const now = () => t, vault = new State(), A = device("aaaa", now), B = device("bbbb", now);
  await scan(A, "2026-11-07_10-00-00", ["A"]);
  await scan(B, "2026-11-07_10-00-00", ["B"], T + 0.5);
  await A.sync(vault);
  t += 1000;
  await B.sync(vault);
  t += 1000;
  await A.sync(vault);
  const names = async D => (await D.data()).items.map(it => it.name).sort();
  assert.deepEqual(await names(A), ["A", "B"]);
  assert.deepEqual(await names(B), ["A", "B"]);
  assert.deepEqual(await A.coll(), await B.coll());
  assert.ok((await B.data()).logs.some(d => d.id === "2026-11-07_10-00-00_bbbb"));
});

test("a running log is never written back (the scanner writes it)", async () => {
  let t = Math.trunc(T * 1000);
  const now = () => t, vault = new State(), A = device("aaaa", now), B = device("bbbb", now);
  const log = await scan(A, "2026-11-07_10-00-00", ["A"]);
  await A.sync(vault);
  t += 1000;
  await B.sync(vault);
  const running = (await A.data()).logs.find(d => d.id === log.id);
  running.ended = null;   // A opened it again
  await A.saveLog(running);
  const bl = (await B.data()).logs.find(d => d.id === log.id);
  bl.packs[0].cards[0].lang = "fr";
  await B.saveLog(bl);
  t += 1000;
  await B.sync(vault);
  t += 1000;
  await A.sync(vault);
  assert.equal((await A.data()).logs.find(d => d.id === log.id).packs[0].cards[0].lang, "en");
});

test("isLogKind: only the four kinds of a game", () => {
  assert.ok(Run.isLogKind("mtg/logrows"));
  assert.ok(!Run.isLogKind("mtg/decks"));
  assert.ok(!Run.isLogKind("*/profile"));
  assert.ok(SNAP_OPS > 0);
});

test("after an undo with the sync on: changed fields become lines (hand: edit line, log card: its value)", () => {
  const log = scanLog("s1", ["A"]);
  const items = [{ ...card("A"), uid: "u1", lang: "de", foil: false, count: 1, added: T, src: `s1/${pyReprFloat(T)}`, cond: "near_mint" },
                 { ...card("F"), uid: "uf", lang: "fr", foil: false, count: 1, added: T + 5, src: null, cond: "near_mint" }];
  const day = { id: "manual_x", started: T, ended: T + 5, collection: false, info: { kind: "manual" },
    packs: [{ cards: [{ ...card("F"), uid: "uf", delta: 1, lang: "en", foil: false, cond: "near_mint", added: T + 5 }] }] };
  const { hand, cards } = Run.undoneFields(items, [log, day], []);
  assert.deepEqual(hand.map(([it, d]) => [it.uid, d]), [["uf", { lang: ["en", "fr"] }]]);
  assert.deepEqual(cards, [["s1", L.us(T), { lang: "de" }]]);
  assert.deepEqual(Run.undoneFields([{ ...items[0], lang: "en" }], [log], []), { hand: [], cards: [] });
});
