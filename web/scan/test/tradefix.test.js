// Received cards that never arrived (logic/tradefix.js): added later, once, on any number of devices.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "../logic/tradefix.js";
import { lineOf } from "../pages/tradefixnote.js";
import { setLang } from "../i18n.js";
import * as BK from "../logic/bookings.js";
import { tradeOf } from "../logic/logactions.js";
import { State } from "../logic/syncops.js";
import { device, oldTrade, store, want, row, knows } from "./tradefix-dev.js";

const opts = async (d, ...ns) => {
  d.global ??= store();
  d.backups ??= 0;
  return { store: d.st, global: d.global, coll: await d.coll(), cardsDb: knows(...ns), game: "mtg", title: "Trade with Mika",
           backup: async () => { d.backups++; } };
};
const open = async (d, ...ns) => (await F.find(await opts(d, ...ns))).map(x => [x.name, x.cards.map(c => c.name + (c.known ? "" : "?") + (c.dup ? "!" : ""))]);
const add = async (d, ns, how) => F.add(await opts(d, ...ns), (await d.booking()).id, how);

// A booked the trade in an older version, B has it through the sync
async function pair(get, known) {
  const P = { t: 1.8e12, v: new State() };
  P.A = device("aaaa", () => P.t); P.B = device("bbbb", () => P.t);
  P.b = await oldTrade(P.A, get, known);
  P.sync = async (...order) => {
    for (const d of order) { P.t += 1000; await d.send(P.v); }
    for (const d of order) await d.receive(P.v);
  };
  await P.sync(P.A, P.B); await P.sync(P.B, P.A);
  assert.deepEqual(await P.B.library(), await P.A.library());
  return P;
}
const settled = async P => { await P.sync(P.A, P.B); await P.sync(P.B, P.A); assert.deepEqual(await P.A.library(), await P.B.library()); assert.deepEqual(await P.A.logs(), await P.B.logs()); };

test("found, added into the trade's own log, found no more; a backup before it", async () => {
  const d = device("aaaa", () => 1.8e12), b = await oldTrade(d, [want(1), want(2, 2)], [1]);
  assert.deepEqual(await open(d, 1, 2), [["Mika", ["Card 2"]]]);
  assert.deepEqual(await add(d, [1, 2]), { added: ["2× Card 2"], ask: [] });
  assert.deepEqual(await d.library(), { "Card 1": 1, "Card 2": 2 });
  assert.deepEqual(await d.logs(), ["scan1", b.session]);
  assert.equal(d.backups, 1);
  assert.deepEqual(await open(d, 1, 2), []);
  assert.deepEqual(await add(d, [1, 2]), { added: [], ask: [] }, "a second tap");
  assert.deepEqual(await d.library(), { "Card 1": 1, "Card 2": 2 });
});

test("no log of its own (the only received card was missing): a log named after the booking; undoing the trade takes it along", async () => {
  const d = device("aaaa", () => 1.8e12), b = await oldTrade(d, [want(1)], []);
  assert.equal(b.session, null);
  await add(d, [1]);
  assert.deepEqual(await d.logs(), ["repair-" + b.id, "scan1"]);
  assert.deepEqual(await d.library(), { "Card 1": 1 });
  assert.equal((await tradeOf(d.st, "repair-" + b.id)).id, b.id, "the log knows its trade");
  await BK.cancel(d.st, await d.coll(), b.id);
  assert.deepEqual(await d.library(), { "Card 9": 1 });
  assert.deepEqual(await d.logs(), ["scan1"]);
});

test("still unknown: stays, says so, nothing written; one of two known: only that one", async () => {
  const d = device("aaaa", () => 1.8e12);
  await oldTrade(d, [want(1), want(2)], []);
  assert.deepEqual(await open(d), [["Mika", ["Card 1?", "Card 2?"]]]);
  assert.deepEqual(await add(d, []), { added: [], ask: [] });
  assert.equal(d.backups, 0);
  assert.deepEqual((await add(d, [2])).added, ["Card 2"]);
  assert.deepEqual(await open(d), [["Mika", ["Card 1?"]]]);
});

test("the same print came in after the trade: asked, not guessed; before the trade or another language: no question", async () => {
  const d = device("aaaa", () => 1.8e12), b = await oldTrade(d, [want(1), want(2)], []);
  const c = await d.coll();
  c.add(row(1), "en", false, 1);
  c.items.at(-1).added = b.t + 60;
  c.add(row(2), "de", false, 1);
  c.items.at(-1).added = b.t + 60;
  c.add(row(2), "en", false, 1);
  c.items.at(-1).added = b.t - 60;
  await c.save(d.st);
  const before = await d.library();
  const r = await add(d, [1, 2]);
  assert.deepEqual([r.added, r.ask.map(x => [x.i, x.name])], [[], [[0, "Card 1"]]]);
  assert.deepEqual(await d.library(), before, "nothing written");
  assert.equal(d.backups, 0);
  assert.deepEqual((await add(d, [1, 2], { skip: [0] })).added, ["Card 2"], "I have Card 1: only the other one");
  assert.deepEqual(await d.library(), { ...before, "Card 2": before["Card 2"] + 1 });
  assert.deepEqual(await open(d, 1, 2), []);
});

test("„I already added them“: gone for good, no card and no booking changed", async () => {
  const d = device("aaaa", () => 1.8e12), b = await oldTrade(d, [want(1)], []);
  const before = JSON.stringify([await d.library(), await d.logs(), await d.booking()]);
  await F.have(await opts(d, 1), b.id);
  assert.deepEqual(await open(d, 1), []);
  assert.equal(JSON.stringify([await d.library(), await d.logs(), await d.booking()]), before);
});

for (const known of [[1], []]) test(`two devices add at the same time, then sync: one card (${known.length ? "the trade's log" : "a new log"})`, async () => {
  const P = await pair([want(1), want(2)], known);
  await add(P.A, [1, 2]); await add(P.B, [1, 2]);
  await settled(P);
  assert.deepEqual(await P.A.library(), { "Card 1": 1, "Card 2": 1 });
  assert.deepEqual(await open(P.A, 1, 2), []); assert.deepEqual(await open(P.B, 1, 2), []);
});

test("A adds one card, B the other one, then sync: both are there, nothing is missing, adding again doubles nothing", async () => {
  const P = await pair([want(1), want(2)], []);
  await add(P.A, [1]); await add(P.B, [2]);
  await settled(P);
  assert.deepEqual(await P.A.library(), { "Card 1": 1, "Card 2": 1 });
  assert.deepEqual(await open(P.A, 1, 2), []); assert.deepEqual(await open(P.B, 1, 2), []);
  await add(P.A, [1, 2], { ask: false }); await add(P.B, [1, 2], { ask: false });
  await settled(P);
  assert.deepEqual(await P.A.library(), { "Card 1": 1, "Card 2": 1 });
});

for (const known of [[1], []]) for (const first of ["A", "B"])
  test(`A adds, B undoes the trade, ${first} syncs first: the trade is undone everywhere, no card left (${known.length ? "the trade's log" : "a new log"})`, async () => {
    const P = await pair([want(1), want(2)], known);
    await add(P.A, [1, 2]);
    await BK.cancel(P.B.st, await P.B.coll(), P.b.id);
    if (first === "A") await P.sync(P.A, P.B); else await P.sync(P.B, P.A);
    for (const d of [P.A, P.B]) await F.sweep({ ...(await opts(d, 1, 2)), deleted: () => id => P.v.deleted("mtg/bookings", id) });
    await settled(P);
    assert.deepEqual(await P.A.library(), { "Card 9": 1 });
    assert.deepEqual(await P.A.logs(), ["scan1"]);
    assert.equal(await P.A.booking(), null); assert.equal(await P.B.booking(), null);
  });

test("Undo right after adding brings the line back; seen at a start, a card taken out of the log later doesn't", async () => {
  const d = device("aaaa", () => 1.8e12), b = await oldTrade(d, [want(1)], []), id = "repair-" + b.id;
  const out = async () => { const c = await d.coll(); c.remove_session(id); await c.save(d.st); await d.st.del("sessions", id); };
  await add(d, [1]);
  await out();
  assert.deepEqual(await open(d, 1), [["Mika", ["Card 1"]]]);
  await add(d, [1]);
  assert.deepEqual(await F.find({ ...(await opts(d, 1)), settle: true }), []);
  await out();
  assert.deepEqual(await open(d, 1), []);
});

test("the repair log is there, its booking isn't (yet): nothing goes, no backup; the booking comes: card there, no line", async () => {
  const P = await pair([want(1)], []);
  await add(P.A, [1]);
  await settled(P);
  const b = await P.B.booking(), before = await P.B.library();
  await P.B.st.del("bookings", b.id);   // not arrived / sorted out – no delete in the sync
  const sweep = async () => F.sweep({ ...(await opts(P.B, 1)), deleted: () => id => P.v.deleted("mtg/bookings", id) });
  assert.equal(await sweep(), 0);
  assert.equal(P.B.backups, 0);
  assert.ok((await P.B.logs()).includes("repair-" + b.id));
  assert.deepEqual(await P.B.library(), before);
  await P.B.st.put("bookings", b);
  assert.equal(await sweep(), 0);
  assert.deepEqual(await open(P.B, 1), []);
  assert.equal((await P.B.library())["Card 1"], 1);
});

test("two prints with the same name, one is there already: „I have it“ settles only that one, the other is added", async () => {
  const d = device("aaaa", () => 1.8e12), same = n => [...want(n).slice(0, 5), "Card"];
  const b = await oldTrade(d, [same(1), same(2)], []), c = await d.coll();
  c.add(row(1), "en", false, 1);
  c.items.at(-1).added = b.t + 60;
  await c.save(d.st);
  const { ask } = await add(d, [1, 2]);
  assert.deepEqual(ask.map(x => x.i), [0]);
  const x = (await F.find(await opts(d, 1, 2)))[0];
  assert.match(lineOf(x, ask).text, /^Card \(TST #1\) /);
  await add(d, [1, 2], { ask: false, skip: ask.map(y => y.i) });
  assert.deepEqual(await d.library(), { "Card 1": 1, "Card 2": 1 });
  assert.deepEqual(await open(d, 1, 2), []);
});

test("sweep leaves a repair log alone whose booking is there", async () => {
  const d = device("aaaa", () => 1.8e12);
  await oldTrade(d, [want(1)], []);
  await add(d, [1]);
  assert.equal(await F.sweep({ ...(await opts(d, 1)), deleted: () => () => true }), 0);
  assert.deepEqual(await d.library(), { "Card 1": 1 });
});

test("the same places and times as the desktop (tests/test_trade_fix.py has the same numbers)", () => {
  const b = { t: 1766650000.123456, get: [want(1), want(2), want(2)], missing: [want(2), want(2)] };
  assert.deepEqual(F.places(b).map(x => x.i), [1, 2]);
  assert.equal(F.slot(b, 2, 3), 1766650001.125459);
});

test("a waiting part with an unknown card is named; one that is known isn't", async () => {
  const g = store();
  await BK.addPending(g, "pokemon", { id: "t1" }, [], [want(1), want(2)], ["p", "Mika"], []);
  await BK.addPending(g, "mtg", { id: "t2" }, [], [want(1)], ["p", "Kim"], []);
  assert.deepEqual((await F.waiting({ global: g, game: "pokemon", cardsDb: knows(1) })).map(x => [x.name, x.cards]), [["Mika", ["Card 2"]]]);
  assert.deepEqual(await F.waiting({ global: g, game: "pokemon", cardsDb: knows(1, 2) }), []);
});

test("the line: what is missing, what is unknown, the question, the waiting part – and only the keys that work", () => {
  globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
  setLang("de");
  const c = (name, known = true, n = 1) => ({ name, known, c: ["tst", "1", "en", 0, n, name] });
  const x = (...cards) => ({ id: "b", name: "Mika", cards });
  const keys = l => l.keys.map(k => k[0]).join(",");
  let l = lineOf(x(c("Snivy", true, 2)));
  assert.equal(l.text, "Bei einem Tausch mit Mika fehlen erhaltene Karten: 2× Snivy."); assert.equal(keys(l), "add,have");
  l = lineOf(x(c("Newmon", false)));
  assert.equal(l.text, "Bei einem Tausch mit Mika fehlen erhaltene Karten: Newmon. Deine Kartendaten kennen sie noch nicht. Nachtragen geht, sobald sie da sind.");
  assert.equal(keys(l), "have");
  l = lineOf(x(c("Snivy"), c("Newmon", false)));
  assert.match(l.text, /Noch nicht in deinen Kartendaten: Newmon\.$/); assert.equal(keys(l), "add,have");
  l = lineOf(x(c("Snivy")), [c("Snivy")]);
  assert.equal(l.text, "Snivy ist schon in deiner Bibliothek. Trotzdem nachtragen?"); assert.equal(keys(l), "anyway,have");
  assert.equal(keys(lineOf({ waiting: true, name: "Mika", cards: ["Newmon"] })), "");
  assert.match(lineOf(x(c("A"), c("B"), c("C"), c("D"), c("E"))).text, /A, B, C und 2 weitere/);
  setLang("en");
});
