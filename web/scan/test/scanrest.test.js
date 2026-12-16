// Web scan, the rest of the desktop's scan page (lead 03.11.): the log's tags split like ui/scantiles.py
// setSessionField("tags"), and the biggest hit the scan screen shows (ScanTiles "Biggest hit" = stats.biggest_hit:
// only a card with a price).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Sess from "../scansession.js";
import { parseTags } from "../logic/sessions.js";
import * as conditions from "../logic/conditions.js";
import { memStore } from "./fakes.js";

conditions.bind({});

test("tags: comma or · between them, blanks dropped – as the desktop", () => {
  assert.deepEqual(parseTags("Friday, draft · LGS"), ["Friday", "draft", "LGS"]);
  assert.deepEqual(parseTags(" a ,, ·b· "), ["a", "b"]);
  assert.deepEqual(parseTags(""), []);
  assert.deepEqual(parseTags(null), []);
});

const CARDS = new Map([
  ["c1", { id: "c1", name: "Bolt", set: "lea", number: "1", finishes: ["nonfoil"], eur: 2, img: "" }],
  ["c2", { id: "c2", name: "Ring", set: "lea", number: "2", finishes: ["nonfoil"], eur: 9, img: "" }],
  ["c3", { id: "c3", name: "Nopr", set: "lea", number: "3", finishes: ["nonfoil"], eur: null, img: "" }],
]);
const cardsApi = { get: id => CARDS.get(id) || null };
const scanned = id => ({ id, name: CARDS.get(id).name, set: "lea", number: CARDS.get(id).number });

async function open() {
  const st = memStore();
  st.putMany = async (c, list) => { for (const o of list) await st.put(c, { ...o, id: c === "items" ? o.uid : o.id }); };
  await Sess.openSession(st, "mtg", cardsApi, { defaultLang: () => "en" });
  return st;
}

test("biggest hit: none without a priced card, then the most valuable one", async () => {
  await open();
  assert.equal(Sess.figures().hit, null);
  Sess.count(scanned("c3"));
  assert.equal(Sess.figures().hit, null);            // no price: no hit (the desktop's tile stays empty)
  Sess.count(scanned("c1"));
  assert.equal(Sess.figures().hit.name, "Bolt");
  Sess.count(scanned("c2"));
  Sess.count(scanned("c1"));
  assert.equal(Sess.figures().hit.name, "Ring");      // the most valuable stays, a cheaper one after it doesn't take over
  await Sess.saved();
});

test("tags reach the running log", async () => {
  await open();
  await Sess.editInfo({ tags: parseTags("a · b") });
  assert.deepEqual(Sess.figures().info.tags, ["a", "b"]);
});
