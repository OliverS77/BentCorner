// The trade scan (web S2, lead 03.11.): "I give this" in every trade log, and on "End" the copies given away leave the
// collection as one booking (app.end_trade_scan: lines per print/language/finish, partner = the log's title); the cards
// you get come in as always. "New log" sets what the log is (app.start_session).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Sess from "../scansession.js";
import * as S from "../logic/sessions.js";
import * as conditions from "../logic/conditions.js";
import { Collection } from "../logic/collection.js";
import { memStore } from "./fakes.js";

conditions.bind({});

function appStore() {
  const st = memStore();
  const put = st.put.bind(st);
  st.put = (c, o) => put(c, { ...o, id: c === "items" ? o.uid : o.id });
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  return st;
}
const CARDS = new Map([
  ["mtg-1_0", { id: "mtg-1_0", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil", "foil"], eur: 1, eur_foil: 5, img: "" }],
  ["mtg-2_0", { id: "mtg-2_0", name: "Island", set: "lea", number: "2", finishes: ["nonfoil"], eur: 0.1, img: "" }],
]);
const cardsApi = { get: id => CARDS.get(id) || null };
const scanned = id => ({ id, name: CARDS.get(id).name, set: CARDS.get(id).set, number: CARDS.get(id).number });
const counts = coll => { const o = {}; for (const it of coll.items) o[it.name] = (o[it.name] || 0) + it.count; return o; };

test("giveLines as app.end_trade_scan: one line per print, language and finish, the first copy's name", () => {
  const packs = [{ cards: [
    { name: "Bolt", set: "LEA", number: "1", lang: "en", out: true },
    { name: "Bolt", set: "lea", number: "1", lang: "en", out: true },
    { name: "Bolt", set: "lea", number: "1", lang: "de", out: true },
    { name: "Bolt", set: "lea", number: "1", foil: true, out: true },
    { name: "Island", set: "lea", number: "2" },
  ] }];
  assert.deepEqual(S.giveLines(packs), [["lea", "1", "en", 0, 2, "Bolt"], ["lea", "1", "de", 0, 1, "Bolt"], ["lea", "1", "en", 1, 1, "Bolt"]]);
  assert.deepEqual(S.giveLines([{ cards: [{ name: "X", set: "a", number: "1" }] }]), []);
});

test("a trade log however it was made; not a purchase, not boosters", () => {
  assert.ok(S.isTrade({ trade_scan: true, kind: "singles", pack_type: "trade" }));
  assert.ok(S.isTrade({ kind: "singles", pack_type: "trade" }));            // the kind "Trade" in the log settings
  assert.ok(!S.isTrade({ kind: "singles", pack_type: "purchase" }));
  assert.ok(!S.isTrade({ kind: "packs", pack_type: "booster" }));
});

test("New log → Scan a trade, I give a Bolt and get an Island: End books the Bolt out to the partner, the Island in", async () => {
  const store = appStore();
  await Sess.openSession(store, "mtg", cardsApi, { defaultLang: () => "en" });
  Sess.count(scanned("mtg-1_0")); Sess.count(scanned("mtg-1_0"));          // two Bolts from an earlier log
  await Sess.endNow("Earlier", true); await Sess.saved();
  assert.deepEqual(counts(await Collection.load(store)), { Bolt: 2 });

  await Sess.startLog({ kind: "trade", title: "Anna" });
  const info = Sess.session().info;
  assert.deepEqual([info.kind, info.pack_type, info.trade_scan, info.title], ["singles", "trade", true, "Anna"]);
  Sess.count(scanned("mtg-2_0"));                                          // I get this
  const bolt = Sess.count(scanned("mtg-1_0"));                             // I give this one
  assert.equal(Sess.toggleOut(bolt.added), true);
  assert.equal(Sess.outs(), 1);
  const r = await Sess.endNow("", true); await Sess.saved();
  assert.equal(r.given, 1);
  assert.deepEqual(counts(await Collection.load(store)), { Bolt: 1, Island: 1 });
  const b = await store.all("bookings");
  assert.deepEqual([b.length, b[0].partner, b[0].give, b[0].ticket], [1, ["", "Anna"], [["lea", "1", "en", 0, 1, "Bolt"]], `session-${r.sid}`]);
});

test("no 'I give this' outside a trade log (purchase, boosters)", async () => {
  const store = appStore();
  await Sess.openSession(store, "mtg", cardsApi, { defaultLang: () => "en" });
  await Sess.startLog({ kind: "purchase", paid: 3.5 });
  assert.deepEqual([Sess.session().info.pack_type, Sess.session().info.paid], ["purchase", 3.5]);
  const e = Sess.count(scanned("mtg-1_0"));
  assert.equal(Sess.toggleOut(e.added), null);
  const r = await Sess.endNow("", true);
  assert.equal(r.given, 0);
});
