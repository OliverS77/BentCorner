// scansession.js – the scan screen's running log. The bug (scanner's inventory 02.11.): the Log page changed the running
// log's title/paid/kind straight in the store, but the scan screen holds the log in memory and saves it after every
// card – the next card wrote the old state back. Changes to the running log now go through scansession.
// Also: the scan screen counts with the real finishes and conditions (the desktop's keys), and "Delete" on the running
// log puts it into the trash instead of letting the next card bring it back.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Sess from "../scansession.js";
import * as S from "../logic/sessions.js";
import * as conditions from "../logic/conditions.js";
import { memStore } from "./fakes.js";

conditions.bind({});

// the store as the app has it (store.js): items are keyed by uid, putMany for the collection
function appStore() {
  const st = memStore();
  const put = st.put.bind(st);
  st.put = (c, o) => put(c, { ...o, id: c === "items" ? o.uid : o.id });   // store.js keys items by uid
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, o); };
  return st;
}

const CARDS = new Map([
  ["mtg-1_0", { id: "mtg-1_0", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil", "foil"], eur: 1, eur_foil: 5, img: "" }],
  ["poke-1_0", { id: "poke-1_0", name: "Pikachu", set: "sv1", number: "1", finishes: ["nonfoil", "foil"], eur: 1, eur_foil: 2,
                 rarity: "Common", img: "" }],
]);
const cardsApi = { get: id => CARDS.get(id) || null };
const scanned = id => ({ id, name: CARDS.get(id).name, set: CARDS.get(id).set, number: CARDS.get(id).number });

async function open(game = "mtg") {
  const store = appStore();
  await Sess.openSession(store, game, cardsApi, { defaultLang: () => "en" });
  return store;
}

test("bug before: a change written into the store past the scan screen is lost with the next card", async () => {
  const store = await open();
  Sess.count(scanned("mtg-1_0")); await Sess.saved();
  const sid = Sess.session().id;
  const d = await S.load(store, sid);             // what the Log page did until now
  const page = new S.Session([], d, { game: "mtg" });
  page.setInfo({ title: "Friday booster" });
  await S.save(store, page.toDict());
  Sess.count(scanned("mtg-1_0")); await Sess.saved();          // the next card
  assert.equal((await S.load(store, sid)).info.title, "", "the old way loses the title – that was the bug");
});

test("fixed: title, paid and kind of the running log go through scansession and survive the next card", async () => {
  const store = await open();
  Sess.count(scanned("mtg-1_0")); await Sess.saved();
  const sid = Sess.session().id;
  assert.equal(Sess.isRunning(sid), true);
  assert.equal(Sess.isRunning("other"), false);
  await Sess.editInfo({ title: "Friday booster" });
  await Sess.editInfo({ paid: 4.5 });
  assert.equal(await Sess.setKind("packs"), true);
  Sess.count(scanned("mtg-1_0")); await Sess.saved();
  const d = await S.load(store, sid);
  assert.equal(d.info.title, "Friday booster");
  assert.equal(d.info.paid, 4.5);
  assert.equal(d.info.kind, "packs");
  assert.equal(d.packs.flatMap(p => p.cards).length, 2);
});

test("Delete on the running log: into the trash, cards kept, a fresh log begins, the next card doesn't bring it back", async () => {
  const store = await open();
  Sess.count(scanned("mtg-1_0")); await Sess.saved();
  const sid = Sess.session().id;
  const hidden = await Sess.hideRunning();
  assert.deepEqual(hidden.hidden.kept, true);
  assert.notEqual(Sess.session().id, sid, "a fresh log");
  Sess.count(scanned("mtg-1_0")); await Sess.saved();
  const old = await S.load(store, sid);
  assert.ok(old.hidden, "still in the trash");
  assert.ok(old.ended, "ended");
  assert.deepEqual((await S.loadAll(store)).map(x => x.id), [Sess.session().id]);
});

test("the scan screen counts with the desktop's finish keys and the condition default", async () => {
  await open("pokemon");
  Sess.count(scanned("poke-1_0")); await Sess.saved();
  const e = Sess.session().current;
  assert.equal(e.finish, "normal", "Pokémon: normal, not the stand-in nonfoil");
  assert.equal(e.cond, "near_mint");
  Sess.session().toggleFoil();
  assert.equal(Sess.session().current.finish, "reverse");
});
