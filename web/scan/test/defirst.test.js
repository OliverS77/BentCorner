// 0.9.11.121 (lead 23.11.2026): a German card as the first reading, the German names not loaded yet (0.9.11.118 loads them
// later) – exactly what the PC bench read from mkm-159 („Fanatische Starke“ / „C0159Story-Schlusselm“ / „MKM·DEDURION“).
// It must still lead to the card: the line alone (two frames), name + line once the list is in – and a reading whose
// language's names are still on their way waits for them (namesFor), so name + line settle it in that frame, as in 116.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as R from "../recog/scanner.js";

const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
function fresh() {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");
  R.load(null, null, { meta: M, dim: 4, count: 3, cards: [
    ["fs", "Fanatical Strength", "MKM", "159", 0], ["other", "Some Other Card", "MKM", "160", 0], ["x", "Fanatic Brute", "WOE", "1", 0]] }, "mtg");
}
const read = { name: "Fanatische Starke", num: "C0159Story-Schlusselm", set: "MKM·DEDURION" };

test("German list not loaded: the name doesn't resolve, the line alone points to the card (counts with its 2nd frame)", () => {
  fresh();
  assert.equal(R.nameOf(read.name), null);
  const line = R.parseLine(read.num, read.set);
  assert.equal(line.code, "MKM");
  assert.equal(line.lang, "de");
  assert.equal(R.card(R.lineAlone({ ...line })).id, "fs");
  assert.equal(R.nameClash(read.name, R.lineAlone({ ...line })), false, "an unknown name never blocks the line");
});

test("German list loaded (in slices) a round later: name + line settle it in one frame", async () => {
  fresh();
  await R.trackNames("de", Promise.resolve([["Fanatische Stärke", "Fanatical Strength"], ["Andere Karte", "Some Other Card"]]));
  const name = R.nameOf(read.name);
  assert.equal(name, "Fanatical Strength");
  const rows = R.lineRows(name, R.parseLine(read.num, read.set));
  assert.equal(rows.length, 1);
  assert.equal(R.card(rows[0]).id, "fs");
});

test("names still on their way: the reading waits for its language's names and then knows the name", async () => {
  fresh();
  let give;
  R.trackNames("de", new Promise(r => { give = r; }));
  setTimeout(() => give([["Fanatische Stärke", "Fanatical Strength"]]), 30);
  assert.equal(R.nameOf(read.name), null);
  const t0 = performance.now();
  assert.equal(await R.namesFor(read.name, "de"), "Fanatical Strength");
  assert.ok(performance.now() - t0 >= 20, "it did wait");
});

test("nothing on its way (or another language): no waiting", async () => {
  fresh();
  const t0 = performance.now();
  assert.equal(await R.namesFor(read.name, "de"), null);
  assert.equal(await R.namesFor("", "de"), null);
  await R.trackNames("de", Promise.resolve([["Andere Karte", "Some Other Card"]]));
  assert.equal(await R.namesFor(read.name, "de"), null, "the list is in – the name just isn't on it");
  assert.ok(performance.now() - t0 < 100);
});

test("a list that failed: no waiting either", async () => {
  fresh();
  R.trackNames("fr", Promise.reject(new Error("network")));
  const t0 = performance.now();
  assert.equal(await R.namesFor("Force fanatique", "fr"), null);
  assert.ok(performance.now() - t0 < 100);
});
