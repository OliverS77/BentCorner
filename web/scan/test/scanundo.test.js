// scansession on library's global undo (logic/undo.js, lead 03.11.): ending a log is one step "log" (the log + what its
// cards did to the library); library's Undo makes the ended log run again and the scan screen takes it up; the toast's
// Undo (reopen) takes the step out of the history; a trade's booking-out clears the history (can't be taken back).
// A store stand-in that reports writes to undo like store.js does (watches / note) and writes undo's restores back.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Sess from "../scansession.js";
import * as Undo from "../logic/undo.js";
import * as conditions from "../logic/conditions.js";
import { Collection } from "../logic/collection.js";
import { memStore } from "./fakes.js";

conditions.bind({});
const G = "mtg";

function undoStore() {
  const st = memStore(), listeners = new Map();
  const keyOf = (c, o) => c === "items" ? o.uid : o.id;
  const emit = c => queueMicrotask(() => { for (const fn of listeners.get(c) || []) fn(); });
  const put0 = st.put.bind(st), del0 = st.del.bind(st);
  st.put = async (c, o) => {
    const k = keyOf(c, o);
    if (Undo.watches(c)) Undo.note(`${G}|${c}|${k}`, await st.get(c, k), Undo.labelOf(c, k));
    await put0(c, { ...o, id: k });
    emit(c);
  };
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  st.del = async (c, k) => {
    if (Undo.watches(c)) Undo.note(`${G}|${c}|${k}`, await st.get(c, k), Undo.labelOf(c, k));
    await del0(c, k);
    emit(c);
  };
  st.on = (c, fn) => { (listeners.get(c) || listeners.set(c, new Set()).get(c)).add(fn); return () => listeners.get(c).delete(fn); };
  Undo.configure({ write: async (key, doc) => {
    const [, c, k] = key.split("|");
    const cur = await st.get(c, k);
    if (doc === null) await del0(c, k); else await put0(c, { ...doc, id: k });
    emit(c);
    return cur;
  } });
  return st;
}
const CARDS = new Map([["mtg-1_0", { id: "mtg-1_0", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil"], eur: 1, img: "" }],
                       ["mtg-2_0", { id: "mtg-2_0", name: "Island", set: "lea", number: "2", finishes: ["nonfoil"], eur: 0.1, img: "" }]]);
const cardsApi = { get: id => CARDS.get(id) || null };
const scanned = id => ({ id, name: CARDS.get(id).name, set: "lea", number: CARDS.get(id).number });
const settle = () => new Promise(r => setTimeout(r, 20));
const libCount = async st => (await Collection.load(st)).items.reduce((n, it) => n + it.count, 0);
let clock = 1000;
Undo.configure({ now: () => clock });   // the test moves the clock between actions (GROUP_S = 2 s)
const later = () => { clock += 10; };

async function open() {
  Undo._reset();
  const st = undoStore();
  await Sess.openSession(st, G, cardsApi, { defaultLang: () => "en" });
  return st;
}

test("End log is one step 'log'; library's Undo makes the log run again on the scan screen, Redo ends it again", async () => {
  const st = await open();
  Sess.count(scanned("mtg-1_0")); Sess.count(scanned("mtg-2_0"));
  await Sess.saved();
  assert.equal(Undo._state().steps.length, 0, "scanning writes no step");
  later();
  const r = await Sess.endNow("", true); await Sess.saved(); await settle();
  assert.equal(await libCount(st), 2);
  const steps = Undo._state().steps;
  assert.equal(steps.length, 1);
  assert.equal(steps[0].label, "log");
  assert.ok(steps[0].keys.some(k => k.startsWith("mtg|sessions|")) && steps[0].keys.some(k => k.startsWith("mtg|items|")));
  assert.equal(Sess.total(), 0);
  later();
  await Undo.undo(); await settle(); await Sess.saved(); await settle();
  assert.equal(await libCount(st), 0, "the cards left the library again");
  assert.equal(Sess.session().id, r.sid, "the scan screen runs the old log again");
  assert.equal(Sess.total(), 2);
  later();
  await Undo.redo(); await settle(); await Sess.saved(); await settle();
  assert.equal(await libCount(st), 2);
  assert.notEqual(Sess.session().id, r.sid, "ended again: a fresh log");
  assert.equal(Sess.total(), 0);
});

test("the toast's Undo (reopen) takes the step out of library's history", async () => {
  await open();
  Sess.count(scanned("mtg-1_0"));
  later();
  const r = await Sess.endNow("", true); await Sess.saved();
  assert.equal(Undo._state().steps.length, 1);
  assert.equal(await Sess.reopen(r.sid), true);
  assert.equal(Undo._state().steps.length, 0);
});

test("a trade log with a card given away: the history is cleared (the booking-out can't be taken back)", async () => {
  await open();
  Sess.count(scanned("mtg-1_0")); await Sess.endNow("", true); await Sess.saved();   // a Bolt in the library
  await Sess.startLog({ kind: "trade", title: "Anna" });
  Sess.count(scanned("mtg-2_0"));
  const give = Sess.count(scanned("mtg-1_0"));
  Sess.toggleOut(give.added);
  later();
  const r = await Sess.endNow("", true); await Sess.saved();
  assert.equal(r.given, 1);
  assert.equal(Undo._state().steps.length, 0);
  assert.equal(Undo.canUndo(), false);
});
