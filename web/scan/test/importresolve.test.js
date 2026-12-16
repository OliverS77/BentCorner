// logic/importresolve.js – the desktop's importview.resolve order on a small card pack.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Cards } from "../cards.js";
import { resolve, nameOk, guardItems } from "../logic/importresolve.js";

// prints: [id, oracle, set, number, lang, booster, released]
const PR = [
  ["aaaa", 0, "lea", "161", "en", 1, "1993-08-05"],    // Lightning Bolt (Alpha)
  ["bbbb", 0, "m10", "146", "en", 1, "2009-07-17"],    // Lightning Bolt (M10, newest English)
  ["cccc", 0, "m10", "146", "de", 1, "2009-07-17"],    // its German print
  ["dddd", 1, "dgm", "122", "en", 1, "2013-05-03"],    // Fire // Ice
  ["eeee", 2, "lea", "290", "en", 1, "1993-08-05"],    // Forest
  ["ffff", 2, "lea", "291", "en", 1, "1993-08-05"],    // Forest, second art
  ["gggg", 2, "sld", "2120", "en", 0, "2024-01-01"],   // Forest, Secret Lair (newer, not in boosters)
  ["hhhh", 3, "plst", "C18-222", "en", 1, "2019-11-07"],   // Sol Ring, The List (own date)
  ["iiii", 3, "cmm", "410", "en", 1, null],            // Sol Ring, Commander Masters (the set's date, 2023)
  ["is80", 4, "ecl", "280", "en", 1, null],            // Island ×3 in ECL: same set, date and booster – a tie
  ["is70", 4, "ecl", "270", "en", 1, null],
  ["is75", 4, "ecl", "275", "en", 1, null],
];
const NAMES = ["Lightning Bolt", "Fire // Ice", "Forest", "Sol Ring", "Island"];
const col = (f, n = NAMES.length) => Array.from({ length: n }, f);
const pack = {
  formats: [], sets: { sld: ["Secret Lair", "2024-01-01"], lea: ["Alpha", "1993-08-05"], m10: ["Magic 2010", "2009-07-17"], dgm: ["Dragon's Maze", "2013-05-03"],
          plst: ["The List", "2019-11-07"], cmm: ["Commander Masters", "2023-08-04"], ecl: ["Lorwyn Eclipsed", "2026-01-23"] },
  img: {},
  prints: {
    id: PR.map(p => p[0]), o: PR.map(p => p[1]), set_code: PR.map(p => p[2]), number: PR.map(p => p[3]), lang: PR.map(p => p[4]),
    booster: PR.map(p => p[5]), released: PR.map(p => p[6]), rarity: PR.map(() => "common"), finishes: PR.map(() => "nonfoil,foil"),
    promo_types: PR.map(() => ""), frame_effects: PR.map(() => ""), border_color: PR.map(() => "black"), full_art: PR.map(() => 0),
    img: PR.map(() => ""),
  },
  oracle: {
    name: NAMES, faces: col(() => null), type_line: col(() => ""), oracle_text: col(() => ""), mana_cost: col(() => ""),
    cmc: col(() => 0), colors: col(() => ""), color_identity: col(() => ""), keywords: col(() => ""), power: col(() => null),
    toughness: col(() => null), loyalty: col(() => null), layout: col(() => "normal"), legalities: col(() => null),
    edhrec_rank: col(() => null), reserved: col(() => 0), game_changer: col(() => 0),
  },
};
const cards = new Cards("mtg", pack);
const ids = res => res.ok.map(x => x.card.id);

test("exact print by ID, but only when the name fits", () => {
  assert.deepEqual(ids(resolve([["", "", "en", 0, 2, "Lightning Bolt", "aaaa"]], cards, { fits: true })), ["aaaa_0"]);
  // the ID belongs to another card: the name wins (newest English Lightning Bolt)
  assert.deepEqual(ids(resolve([["", "", "en", 0, 1, "Lightning Bolt", "eeee"]], cards, { fits: true })), ["bbbb_0"]);
});

test("set + number, the name must fit; else the same name in the set", () => {
  assert.deepEqual(ids(resolve([["lea", "291", "en", 0, 1, "Forest"]], cards, { fits: true })), ["ffff_0"]);
  assert.deepEqual(ids(resolve([["m10", "146", "de", 1, 3, "Lightning Bolt"]], cards, { fits: true })), ["bbbb_0"]);   // English print of set+number
  assert.deepEqual(ids(resolve([["lea", "999", "en", 0, 1, "Lightning Bolt"]], cards, { fits: true })), ["aaaa_0"]);   // wrong number
  const r = resolve([["m10", "146", "de", 1, 3, "Lightning Bolt", "", "excellent"]], cards, { fits: true }).ok[0];
  assert.deepEqual([r.lang, r.foil, r.count, r.cond, r.named], ["de", true, 3, "excellent", false]);
});

test("double-faced names: either face or the full name", () => {
  assert.ok(nameOk("Fire // Ice", "ice") && nameOk("Fire // Ice", "Fire // Ice") && !nameOk("Fire // Ice", "Fir"));
  assert.deepEqual(ids(resolve([["dgm", "122", "en", 0, 1, "Fire"]], cards, { fits: true })), ["dddd_0"]);
  assert.deepEqual(ids(resolve([["", "", "en", 0, 1, "Ice"]], cards, { fits: true })), ["dddd_0"]);
});

test("name only: newest English print, marked as named", () => {
  const r = resolve([["", "", "en", 0, 1, "lightning bolt"]], cards, { fits: true });
  assert.deepEqual([ids(r), r.ok[0].named], [["bbbb_0"], true]);
});

test("a set of another game never resolves by name; unknown set and unknown name say why", () => {
  // the file as a whole doesn't fit (fits false) and the set is foreign -> other game
  const r = resolve([["lob", "001", "en", 0, 1, "Forest"]], cards, { fits: false });
  assert.deepEqual([r.ok.length, r.missing[0].why, r.missing[0].set], [0, "other", "LOB"]);
  // the file is this game's (fits): a brand-new set by name is fine, an unknown name says "name" or "set"
  assert.deepEqual(ids(resolve([["new", "1", "en", 0, 1, "Forest"]], cards, { fits: true })), ["eeee_0"]);
  assert.equal(resolve([["new", "1", "en", 0, 1, "Nope"]], cards, { fits: true }).missing[0].why, "set");
  assert.equal(resolve([["", "", "en", 0, 1, "Nope"]], cards, { fits: true }).missing[0].why, "name");
});

test("without card data everything is missing (nodb); guardItems shape", () => {
  assert.equal(resolve([["lea", "1", "en", 0, 1, "X"]], new Cards("mtg", null, { cards: [] })).missing[0].why, "nodb");
  assert.deepEqual(guardItems([["lea", "161", "en", 0, 1, "Lightning Bolt", "aaaa"], ["", "", "en", 0, 1, "Forest"]]),
                   [["Lightning Bolt", "lea", "161", "aaaa"], ["Forest", "", "", ""]]);
});

test("verdict is computed when fits isn't given", () => {
  const rows = [["lea", "161", "en", 0, 1, "Lightning Bolt"], ["lea", "290", "en", 0, 1, "Forest"]];
  assert.deepEqual(ids(resolve(rows, cards)), ["aaaa_0", "eeee_0"]);
});

test("name only prefers booster prints over a newer special print (carddb.by_names: booster DESC, released DESC)", () => {
  assert.deepEqual(ids(resolve([["", "", "en", 0, 1, "Forest"]], cards, { fits: true })), ["eeee_0"]);
  assert.deepEqual(ids(resolve([["sld", "2120", "en", 0, 1, "Forest"]], cards, { fits: true })), ["gggg_0"]);   // asked for exactly: fine
});

test("name only: a print without its own date counts with its set's date (desktop picks CMM Sol Ring, not The List)", () => {
  assert.deepEqual(ids(resolve([["", "", "en", 0, 1, "Sol Ring"]], cards, { fits: true })), ["iiii_0"]);
});

test("a tie (same set, date, booster) takes the lower collector number – not the pack's order (carddb._NAME_ORDER, lead 03.11.)", () => {
  assert.deepEqual(ids(resolve([["", "", "en", 0, 1, "Island"]], cards, { fits: true })), ["is70_0"]);
});
