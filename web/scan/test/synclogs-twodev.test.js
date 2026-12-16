// logic/synclogs.js on this device's side – 1:1 performance's tests/test_synclogs.py TwoDevices + Rename (desk-logsync
// f7b8195a): what device A does arrives on B as ops; B writes it back (implode) and recomputes its collection
// (reconcile): B's collection is then exactly the library – and the same as A's; written back once, nothing differs.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../logic/synclogs.js";
import { Clock, State, diffOps } from "../logic/syncops.js";
import { pyReprFloat } from "../logic/py.js";

const T = 1793600000.0;
const card = (name, n = 1) => ({ id: `${name.toLowerCase()}-id_0`, name, set: "tst", number: String(n), rarity: "rare",
  eur: 1.25, eur_foil: 2.5, img: "x.jpg", url: "" });
function scanLog(sid, names, when, kw = {}) {
  const cards = names.map((n, i) => ({ ...card(n, i + 1), lang: "en", foil: false, cond: "near_mint", added: when + i, price: 1.25 }));
  return { id: sid, started: when, ended: when + 100, collection: true, info: { kind: "cards", title: sid, active: false },
           packs: [{ opened: when, type: "booster", cards }], ...kw };
}

function world() {
  const now = [Math.trunc(T * 1000)];
  const dev = id => ({ logs: [], bookings: [], items: [], hidden: new Set(), clock: new Clock(id, 0, 0, () => now[0]) });
  const W = { now, A: dev("aaaa"), B: dev("bbbb"), state: new State(), db: {} };
  for (const n of "ABCDEFG") W.db[card(n).id] = { ...card(n), img: `${n}.jpg` };
  const cardOf = id => W.db[id] ?? null;
  W.view = d => L.explode(d.logs, d.bookings, d.items);
  W.change = (d, fn) => {
    const old = W.view(d);
    fn(d);
    const neu = W.view(d);
    now[0] += 1000;
    for (const kind of L.KINDS) for (const o of diffOps(d.clock, `mtg/${kind}`, old[kind], neu[kind])) W.state.apply(o);
  };
  W.take = d => {   // d fetches: write back + recompute, then it must be exactly the library
    const view = Object.fromEntries(L.KINDS.map(k => [k, W.state.view(`mtg/${k}`)]));
    const r = L.implode(d.logs, d.bookings, d.items, view, { cardOf });
    const logs = new Map(d.logs.map(x => [x.id, x]));
    for (const [sid, doc] of Object.entries(r.changed)) logs.set(sid, doc);
    for (const sid of r.deleted) logs.delete(sid);
    d.logs = [...logs.values()];
    if (r.bookings !== null) d.bookings = r.bookings;
    const lib = L.library(view);
    L.reconcile(d.items, d.hidden, lib, view, d.logs, { cardOf });
    assert.deepEqual(L.itemsNow(d.items), lib);
    assert.deepEqual(L.implode(d.logs, d.bookings, d.items, view), { changed: {}, deleted: [], bookings: null },
      "written back once: nothing differs any more");
    return lib;
  };
  W.scanOnA = (sid, names) => {
    const log = scanLog(sid, names, T);
    W.change(W.A, d => {
      d.logs.push(log);
      log.packs[0].cards.forEach((e, i) => d.items.push({ ...card(e.name), uid: `${sid.slice(-4)}${i}`, lang: "en", foil: false,
        count: 1, added: e.added, src: `${sid}/${pyReprFloat(e.added)}`, cond: "near_mint" }));
    });
    return log;
  };
  return W;
}

test("a scan log arrives with its cards (images from B's own card data)", () => {
  const W = world();
  W.scanOnA("2026-11-07_10-00-00_aaaa", ["A", "B"]);
  const lib = W.take(W.B);
  assert.equal(W.B.logs.length, 1);
  assert.deepEqual(W.B.items.map(it => it.name).sort(), ["A", "B"]);
  assert.equal(W.B.items[0].img, "A.jpg");
  assert.deepEqual(lib, L.itemsNow(W.A.items));
});

test("by hand: add, edit, trade mark and a booking", () => {
  const W = world();
  W.scanOnA("2026-11-07_10-00-00_aaaa", ["A", "B"]);
  W.take(W.B);
  const f = { ...card("F"), uid: "uf", lang: "de", foil: false, count: 1, added: T + 5, src: null, cond: "near_mint" };
  const day = { id: "manual_2026-11-07_aaaa", started: T, ended: T + 6, collection: false, info: { kind: "manual", title: "" },
    packs: [{ opened: T, type: "manual", cards: [
      { ...card("F"), uid: "uf", delta: 1, lang: "de", foil: false, cond: "near_mint", added: T + 5, price: 1.0 },
      { ...card("F"), uid: "uf", delta: 0, lang: "fr", foil: false, cond: "near_mint", added: T + 6, price: 1.0, edit: { lang: ["de", "fr"] } }] }] };
  W.change(W.A, d => { d.logs.push(day); d.items.push({ ...f, lang: "fr" }); d.items[0].trade = 1; });
  const b = { ...W.A.items[1] };
  W.change(W.A, d => { d.bookings.push({ id: "bk", t: T + 9, taken: [{ uid: b.uid, n: 1, item: b }] }); d.items.splice(1, 1); d.hidden.add(b.src); });
  const lib = W.take(W.B);
  const names = Object.fromEntries(W.B.items.map(it => [it.name, it]));
  assert.deepEqual(Object.keys(names).sort(), ["A", "F"]);
  assert.deepEqual([names.F.lang, names.F.uid, names.A.trade], ["fr", "uf", 1]);
  assert.ok(W.B.hidden.has(L.srcOf(L.libKey(b), {})));
  assert.deepEqual(lib, L.itemsNow(W.A.items));
});

test("a log deleted for good keeps its cards on B (lines by hand, no src)", () => {
  const W = world();
  const log = W.scanOnA("2026-11-07_10-00-00_aaaa", ["A", "B"]);
  W.take(W.B);
  W.change(W.A, d => {
    d.logs.splice(d.logs.indexOf(log), 1);
    for (const it of d.items) it.src = null;
    d.logs.push({ id: "manual_2026-11-07_aaaa", started: T, ended: T + 50, collection: false, info: { kind: "manual", title: "" },
      packs: [{ opened: T, type: "manual", cards: d.items.map((it, i) => ({ ...card(it.name), uid: it.uid, delta: 1, lang: "en",
        foil: false, cond: "near_mint", added: T + 50 + i * 1e-6, price: 1.0 })) }] });
  });
  const lib = W.take(W.B);
  assert.deepEqual(W.B.logs.map(d => d.id), ["manual_2026-11-07_aaaa"]);
  assert.deepEqual(Object.keys(lib).sort(), W.A.items.map(it => "uid:" + it.uid).sort());
  assert.ok(W.B.items.every(it => it.src === null));
});

test("unchanged documents stay untouched; the running log is never written back; local info and images stay", () => {
  const log = scanLog("s1", ["A"], T);
  log.info.active = true;
  const items = [{ ...card("A"), uid: "u", lang: "en", foil: false, count: 1, added: T, src: `s1/${pyReprFloat(T)}` }];
  const view = L.explode([log], [], items);
  assert.deepEqual(L.implode([log], [], items, view), { changed: {}, deleted: [], bookings: null });
  view.logrows[L.rowKey("s1", T)].lang = "de";
  assert.deepEqual(L.implode([log], [], items, view, { skip: ["s1"] }).changed, {});
  const { changed } = L.implode([log], [], items, view);
  assert.equal(changed.s1.packs[0].cards[0].lang, "de");
  assert.equal(changed.s1.info.active, true);
  assert.equal(changed.s1.packs[0].cards[0].img, "x.jpg");
  assert.equal(log.packs[0].cards[0].lang, "en", "the given documents are not changed");
});

test("Python's texts (1.0) against ours (1) are the same content – no write-back", () => {
  const log = scanLog("s1", ["A"], T);
  const view = L.explode([log], [], []);
  view.logs.s1 = { ...view.logs.s1, info: view.logs.s1.info.replace("}", ',"migrated":1793600000.0}') };
  log.info.migrated = 1793600000;
  assert.deepEqual(L.implode([log], [], [], view).changed, {});
});

test("renameLog moves every reference", () => {
  const log = scanLog("2026-11-07_10-00-00", ["A", "B"], T);
  const src = `2026-11-07_10-00-00/${pyReprFloat(log.packs[0].cards[0].added)}`;
  const day = { id: "manual_x", info: { kind: "manual" }, gone: [src], packs: [{ cards: [{ uid: "u", delta: -1, src, item: { src } }] }] };
  const items = [{ uid: "u1", src }, { uid: "u2", src: null, from_session: "2026-11-07_10-00-00" }];
  const hidden = new Set([src]);
  const book = [{ session: "2026-11-07_10-00-00", taken: [{ item: { src } }] }];
  L.renameLog([log, day], items, hidden, book, "2026-11-07_10-00-00", "2026-11-07_10-00-00_aaaa");
  const neu = "2026-11-07_10-00-00_aaaa/" + src.split("/")[1];
  assert.deepEqual([log.id, day.gone, day.packs[0].cards[0].src, day.packs[0].cards[0].item.src, items[0].src, items[1].from_session,
    [...hidden], book[0].session, book[0].taken[0].item.src],
  ["2026-11-07_10-00-00_aaaa", [neu], neu, neu, neu, "2026-11-07_10-00-00_aaaa", [neu], "2026-11-07_10-00-00_aaaa", neu]);
});

test("newId: the device suffix only while the sync is on", () => {
  assert.equal(L.newId("manual_2026-11-07"), "manual_2026-11-07");
  L.SUFFIX[0] = "_aaaa";
  try { assert.equal(L.newId("2026-11-07_10-00-00"), "2026-11-07_10-00-00_aaaa"); } finally { L.SUFFIX[0] = ""; }
});

test("Python's ops (the vectors) written back into an empty web device: its collection is the library, nothing differs after", async () => {
  const { readFileSync } = await import("node:fs");
  const V = JSON.parse(readFileSync(new URL("./synclogs.fixture.json", import.meta.url), "utf-8"));
  for (const c of V.ops) {
    const st = new State();
    for (const o of c.ops) st.apply(o);
    const view = Object.fromEntries(L.KINDS.map(k => [k, st.view(`mtg/${k}`)]));
    const r = L.implode([], [], [], view);
    const logs = Object.values(r.changed), bookings = r.bookings || [], items = [], hidden = new Set();
    L.reconcile(items, hidden, L.library(view), view, logs);
    assert.deepEqual(L.itemsNow(items), c.library, c.name);
    assert.deepEqual(L.implode(logs, bookings, items, view), { changed: {}, deleted: [], bookings: null }, c.name);
    assert.deepEqual(L.library(L.explode(logs, bookings, items)), c.library, c.name);
  }
});
