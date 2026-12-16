// logic/deckimport.js buildDeck – the desktop's DeckPage.import_from on a small card pack (the one of
// importresolve.test.js): exact print, set, name (newest normal print), your own print, Pokémon TCG Live's
// "Name SET NR", a bare card ID, sections (Commander, Sideboard), missing lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Cards } from "../cards.js";
import { buildDeck } from "../logic/deckimport.js";
import { ownedMaps } from "../logic/deckpage.js";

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
];
const NAMES = ["Lightning Bolt", "Fire // Ice", "Forest", "Sol Ring"];
const col = (f, n = NAMES.length) => Array.from({ length: n }, f);
const pack = {
  formats: [], sets: { sld: ["Secret Lair", "2024-01-01"], lea: ["Alpha", "1993-08-05"], m10: ["Magic 2010", "2009-07-17"], dgm: ["Dragon's Maze", "2013-05-03"],
          plst: ["The List", "2019-11-07"], cmm: ["Commander Masters", "2023-08-04"] },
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

const build = (text, own = null) => buildDeck({ name: "Test", format: "commander", text, cards, own });

test("exact print, name only, commander and sideboard sections", () => {
  const { deck, missing } = build(`4 Lightning Bolt (LEA) 161
1 Sol Ring
Sideboard
2 Forest (LEA) 291
Commander
1 Fire // Ice`);
  assert.deepEqual(missing, []);
  assert.deepEqual(deck.commanders, ["dddd"]);
  assert.deepEqual(deck.cards.map(c => [c.sid, c.count, c.board]), [["aaaa", 4, "main"], ["iiii", 1, "main"], ["ffff", 2, "side"]]);
  assert.equal(deck.name, "Test");
  assert.equal(deck.format, "commander");
});

test("without an exact print your own printing goes in", () => {
  const own = ownedMaps([{ id: "hhhh_0", name: "Sol Ring", count: 1 }]);
  assert.deepEqual(build("1 Sol Ring", own).deck.cards.map(c => c.sid), ["hhhh"]);
  assert.deepEqual(build("1 Sol Ring (CMM) 410", own).deck.cards.map(c => c.sid), ["iiii"]);   // exact print stays
});

test("TCG Live name + set + number, a bare ID, missing lines, empty name = the title", () => {
  const { deck, missing } = buildDeck({ name: " ", format: null, text: `2 Forest XYZ 999
1 aaaa
3 Nonexistent Card`, cards, title: "Imported deck" });
  assert.deepEqual(deck.cards.map(c => [rowName(c.sid), c.count]), [["Forest", 2], ["Lightning Bolt", 1]]);
  assert.deepEqual(missing, ["Nonexistent Card"]);
  assert.equal(deck.name, "Imported deck");
});
const rowName = sid => cards.get(sid + "_0")?.name;
