// Step 1 (scanning in the web app): the language rule (logic/scanlang.js – the desktop's order: read > only one > the
// log's > like the last cards > ask, never forced into a language the print lacks), and changing one copy of the scan
// list (finish/condition/language chips, ✕ with undo, another print, packs, "End log" with undo).
import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, orderLangs, noteLast, lastFor } from "../logic/scanlang.js";
import * as Sess from "../scansession.js";
import * as S from "../logic/sessions.js";
import * as conditions from "../logic/conditions.js";
import { memStore } from "./fakes.js";

conditions.bind({});

test("language: a clear reading always wins, also over the log's language", () => {
  assert.deepEqual(decide({ read: "fr", langs: ["en", "de"], logLang: "de", lastLang: "de" }), { lang: "fr", why: "read" });
});

test("language: one language or no data – no question", () => {
  assert.deepEqual(decide({ langs: ["ja"] }), { lang: "ja", why: "only" });
  assert.deepEqual(decide({ langs: [], defaultLang: "de" }), { lang: "de", why: "default" });
});

test("language: unclear -> the log's, then like the last cards, only where the print exists", () => {
  assert.deepEqual(decide({ langs: ["en", "de"], logLang: "de", lastLang: "en" }), { lang: "de", why: "log" });
  assert.deepEqual(decide({ langs: ["en", "fr"], logLang: "de", lastLang: "fr" }), { lang: "fr", why: "last" });
  assert.deepEqual(decide({ langs: ["en", "fr"], logLang: "de", lastLang: "it" }), { ask: ["en", "fr"] });
});

test("language: the question lists the default language first, then English", () => {
  assert.deepEqual(orderLangs(["ja", "en", "de", "fr"], "de"), ["de", "en", "ja", "fr"]);
  assert.deepEqual(decide({ langs: ["ja", "en", "de"], defaultLang: "de" }).ask, ["de", "en", "ja"]);
});

test("like the last cards: per log, set by what was decided, not by 'only'/'default'", () => {
  let last = noteLast(null, "s1", "read", "de");
  assert.equal(lastFor(last, "s1"), "de");
  assert.equal(lastFor(last, "s2"), null, "another log starts fresh");
  last = noteLast(last, "s1", "only", "ja");
  assert.equal(lastFor(last, "s1"), "de");
  last = noteLast(last, "s1", "answer", "fr");
  assert.equal(lastFor(last, "s1"), "fr");
});

// ---------- the scan session ----------
function appStore() {
  const st = memStore();
  const put = st.put.bind(st);
  st.put = (c, o) => put(c, { ...o, id: c === "items" ? o.uid : o.id });
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  return st;
}
const CARDS = new Map([
  ["a_0", { id: "a_0", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil", "foil"], eur: 1, eur_foil: 5, img: "" }],
  ["b_0", { id: "b_0", name: "Bolt", set: "m10", number: "2", finishes: ["nonfoil"], eur: 0.5, eur_foil: null, img: "" }],
]);
const LANGS = { "lea\u00001": ["en", "de", "fr"], "m10\u00002": ["en"] };
const api = { get: id => CARDS.get(id) || null, langsOf: (s, n) => LANGS[s + "\u0000" + n] || [],
              lacksLanguage: (s, n, l) => { const a = LANGS[s + "\u0000" + n] || []; return a.length > 0 && !a.includes(l); } };
const scanned = (id, lang = "") => ({ id, name: CARDS.get(id).name, set: CARDS.get(id).set, number: CARDS.get(id).number, lang });
async function open() { const st = appStore(); await Sess.openSession(st, "mtg", api, { defaultLang: () => "en" }); return st; }

test("count: unclear language asks (counted in the default for now), the answer sets it and is remembered", async () => {
  await open();
  const r = Sess.count(scanned("a_0"));
  assert.deepEqual(r.ask, ["en", "de", "fr"]);
  assert.equal(Sess.entryOf(r.added).lang, "en");
  await Sess.answerLang(r.added, "de", { finish: "foil" });
  const e = Sess.entryOf(r.added);
  assert.deepEqual([e.lang, e.finish, e.foil, e.price], ["de", "foil", true, 5], "the finish chosen in the question stays");
  const r2 = Sess.count(scanned("a_0"));
  assert.equal(r2.ask, null);
  assert.equal(r2.why, "last");
  assert.equal(Sess.entryOf(r2.added).lang, "de", "like the last cards");
});

test("count: the log's language; a print without it keeps its only language; a read one wins", async () => {
  await open();
  await Sess.editInfo({ scan_lang: "fr" });
  assert.equal(Sess.entryOf(Sess.count(scanned("a_0")).added).lang, "fr");
  assert.equal(Sess.entryOf(Sess.count(scanned("b_0")).added).lang, "en", "m10 #2 exists only in English");
  assert.equal(Sess.entryOf(Sess.count(scanned("a_0", "de")).added).lang, "de");
});

test("count: the finish chosen in the print question is kept", async () => {
  await open();
  const r = Sess.count(scanned("a_0", "en"), { finish: "foil" });
  assert.deepEqual([Sess.entryOf(r.added).finish, Sess.entryOf(r.added).price], ["foil", 5]);
});

test("copy chips: finish and condition cycle, a changed copy becomes its own row", async () => {
  await open();
  const a = Sess.count(scanned("a_0", "en")).added;
  Sess.duplicate(a);
  assert.equal(Sess.rows().length, 1);
  assert.equal(Sess.rows()[0].qty, 2);
  assert.equal(Sess.cycleFinish(a).finish, "foil");
  assert.equal(Sess.rows().length, 2);
  assert.equal(Sess.cycleCond(a).cond, "excellent");
  assert.ok(Sess.setCard(a, { lang: "de", edition: "" }));
  assert.equal(Sess.entryOf(a).lang, "de");
});

test("✕ and Undo: the very copy back at its place; another print keeps finish and condition", async () => {
  await open();
  const a = Sess.count(scanned("a_0", "en")).added;
  const b = Sess.count(scanned("b_0", "en")).added;
  Sess.cycleCond(a);
  const tok = Sess.remove(a);
  assert.equal(Sess.entryOf(a), null);
  Sess.putBack(tok);
  assert.equal(Sess.session().packs[0].cards[0].added, a);
  const e = Sess.replace(b, CARDS.get("a_0"));
  assert.equal(e.id, "a_0");
  assert.equal(e.added, b, "the same copy");
});

test("packs: new pack and its undo, figures for the scan screen", async () => {
  await open();
  assert.equal(await Sess.setKind("packs"), true);
  Sess.count(scanned("a_0", "en"));
  await Sess.newPack();
  assert.equal(Sess.figures().pack, 2);
  assert.equal(Sess.undoNewPack(), true);
  const f = Sess.figures();
  assert.deepEqual([f.pack, f.cards, f.total, f.packTotal, f.kind], [1, 1, 1, 1, "packs"]);
});

test("End log with Undo: the ended log runs again while the new one is empty", async () => {
  const st = await open();
  Sess.count(scanned("a_0", "en"));
  const sid = Sess.session().id;
  await Sess.newSession();
  assert.notEqual(Sess.session().id, sid);
  assert.equal(await Sess.reopen(sid), true);
  assert.equal(Sess.session().id, sid);
  await Sess.saved();
  assert.equal((await S.load(st, sid)).ended, null);
  Sess.count(scanned("a_0", "en"));
  await Sess.saved();
  assert.equal((await S.load(st, sid)).packs[0].cards.length, 2);
});

// ---------- as on the desktop (Oliver 02.11.): cards into the library only when the log ends ----------
import * as logsum from "../logic/logsum.js";
const items = async st => (await st.all("items"));

test("a running log's cards are not in the library; End brings them in exactly once, logsum agrees", async () => {
  const st = await open();
  Sess.count(scanned("a_0", "en")); Sess.count(scanned("b_0", "en"));
  await Sess.saved();
  assert.equal((await items(st)).length, 0, "running: not in the library yet");
  const sid = await Sess.newSession();
  await Sess.saved();
  assert.ok(sid);
  assert.equal((await items(st)).length, 2);
  const logs = await S.loadAll(st, true);
  const its = (await items(st)).map(({ _t, _k, id, ...it }) => it);
  assert.equal(logsum.diff(its, logs, []).size, 0, "the library is the sum of its logs");
});

test("Undo of End: the cards leave the library again until the log ends", async () => {
  const st = await open();
  Sess.count(scanned("a_0", "en"));
  const sid = await Sess.newSession();
  await Sess.saved();
  assert.equal((await items(st)).length, 1);
  assert.equal(await Sess.reopen(sid), true);
  await Sess.saved();
  assert.equal((await items(st)).length, 0);
  await Sess.newSession();
  await Sess.saved();
  assert.equal((await items(st)).length, 1, "once, not twice");
});

test("a phone log from before (cards booked right away) is ended once with the update: its cards stay, once", async () => {
  const st = appStore();
  const sid = "2026-11-01_10-00-00";
  const card = { ...CARDS.get("a_0"), lang: "en", foil: false, added: 1762000000.5, cond: "near_mint", price: 1 };
  await S.save(st, { id: sid, started: 1762000000, ended: null, collection: true, info: { kind: "cards" },
                     packs: [{ opened: 1762000000, cards: [card, { ...card, added: 1762000001.5 }] }] });
  const { Collection } = await import("../logic/collection.js");
  const c = new Collection();
  c.sync_session(await S.load(st, sid));
  c.set_count(c.items[1].uid, 0);                     // one copy taken out of the library meanwhile
  await c.save(st);
  assert.equal((await items(st)).length, 1);
  await Sess.openSession(st, "mtg", api, { defaultLang: () => "en" });
  const d = await S.load(st, sid);
  assert.ok(d.ended, "ended once");
  assert.equal(d.collection, true);
  assert.match(d.info.title, /^SCAN° – Magic \d\d:\d\d$/, "the auto name");
  assert.notEqual(Sess.session().id, sid, "a fresh log runs");
  assert.equal(Sess.total(), 0);
  assert.equal((await items(st)).length, 1, "the library as the user knew it – the copy taken out stays out");
  const note = Sess.takeLegacyNote();
  assert.deepEqual([note.sid, note.cards], [sid, 2]);
  assert.equal(Sess.takeLegacyNote(), null, "said once");
  // the library is the sum of its logs – except the copy the old app took out without a line (v14 wrote none): that one
  // copy and nothing else, so the ended log itself counts exactly once
  const its = (await items(st)).map(({ _t, _k, id, ...it }) => it);
  const off = logsum.diff(its, await S.loadAll(st, true), []);
  assert.deepEqual([...off.values()], [[1, 0]]);
  assert.equal([...off.keys()][0], `${sid}/1762000001.5`);
  // the next start: nothing more to do, nothing counted twice
  await Sess.openSession(st, "mtg", api, { defaultLang: () => "en" });
  assert.equal(Sess.takeLegacyNote(), null);
  assert.equal((await items(st)).length, 1);
  Sess.count(scanned("b_0", "en"));
  await Sess.newSession();
  await Sess.saved();
  assert.equal((await items(st)).length, 2, "a new log after it counts as usual");
});

test("End = the desktop's end_session_now: no question, auto name, into the library, toast data; Undo takes it back", async () => {
  const st = await open();
  Sess.count(scanned("a_0", "en")); Sess.count(scanned("b_0", "en"));
  const name = Sess.autoName();
  assert.match(name, /^SCAN° – Magic \d\d:\d\d$/);
  const r = await Sess.endNow(name, true);
  await Sess.saved();
  assert.deepEqual([r.name, r.cards, r.total], [name, 2, 1.5]);
  assert.equal((await S.load(st, r.sid)).info.title, name);
  assert.equal((await items(st)).length, 2);
  assert.equal(await Sess.reopen(r.sid), true);
  await Sess.saved();
  assert.equal((await items(st)).length, 0);
});

test("End with a title keeps it; collection_auto off: the log keeps the cards, the library doesn't", async () => {
  const st = await open();
  await Sess.editInfo({ title: "Friday" });
  Sess.count(scanned("a_0", "en"));
  const r = await Sess.endNow("SCAN° – Magic 10:00", false);
  await Sess.saved();
  assert.equal(r.name, "Friday");
  const d = await S.load(st, r.sid);
  assert.deepEqual([d.collection, !!d.ended], [false, true]);
  assert.equal((await items(st)).length, 0);
  assert.equal(await Sess.reopen(r.sid), true, "Undo works here too");
});

test("End with nothing scanned: no log at all (one saved for its info goes)", async () => {
  const st = await open();
  await Sess.editInfo({ title: "empty" });
  await Sess.saved();
  const sid = Sess.session().id;
  assert.ok(await S.load(st, sid));
  assert.equal(await Sess.endNow("x", true), null);
  assert.equal(await S.load(st, sid), null);
  assert.notEqual(Sess.session().id, sid);
});
