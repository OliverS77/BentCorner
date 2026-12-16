// logic/decks.js + logic/deckgames.js – the same cases as the desktop's tests/test_deck_rules.py and the deck-list
// cases of tests/test_import_export.py (DeckRoundTrip).
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as decks from "../logic/decks.js";
import { deckGame } from "../logic/deckgames.js";
import * as deckimport from "../logic/deckimport.js";
import * as deckshare from "../logic/deckshare.js";

let ids = 0;
// A card database row as decks expects it (legalities: JSON of the legal formats only, like carddb)
function card(name, typeLine, legal = [], kw = {}) {
  const leg = Array.isArray(legal) ? Object.fromEntries(legal.map(f => [f, "legal"])) : legal;
  return { id: `c${++ids}`, name, type_line: typeLine, oracle_text: "", cmc: 0, mana_cost: "", keywords: "",
           color_identity: "", colors: "", legalities: JSON.stringify(leg), ...kw };
}

// entries: [[row, count, board?]] -> [deck, rows]
function deck(fmt, entries, commanders = []) {
  const rows = {};
  for (const [r] of entries) rows[r.id] = r;
  for (const r of commanders) rows[r.id] = r;
  return [{ format: fmt, commanders: commanders.map(r => r.id),
            cards: entries.map(([r, n, b]) => ({ sid: r.id, count: n, board: b || "main" })) }, rows];
}

// ---------- Magic ----------
const CMD = ["commander"];
const STD = ["standard", "pioneer", "modern", "legacy", "vintage", "commander"];
const basic = (name = "Forest") => card(name, "Basic Land — " + name, STD);
const spell = (name, ident = "G", legal = STD, kw = {}) => card(name, "Instant", legal, { color_identity: ident, ...kw });
const warnMtg = (d, rows) => decks.analyze(d, rows).warnings;

describe("MagicRules", () => {
  const commanderDeck = (nSpells = 60, extra = []) => {
    const cmd = card("Omnath, Locus of Mana", "Legendary Creature — Elemental", CMD, { color_identity: "G" });
    const entries = [...Array(nSpells).keys()].map(i => [spell(`Green Spell ${i}`), 1]).concat([[basic(), 99 - nSpells]]);
    return deck("commander", entries.concat(extra), [cmd]);
  };

  test("commander legal", () => assert.deepEqual(warnMtg(...commanderDeck()), []));

  test("commander size", () => {
    const [d, rows] = commanderDeck();
    d.cards[d.cards.length - 1].count -= 1;
    assert.ok(warnMtg(d, rows).includes("99 of 100 cards"));
  });

  test("commander singleton and exceptions", () => {
    let [d, rows] = commanderDeck(58, [[spell("Llanowar Elves"), 2]]);
    const w = warnMtg(d, rows);
    assert.ok(w.includes("Llanowar Elves appears 2× (Commander: each card only once)"));
    assert.ok(!w.some(x => x.includes("Forest")));
    const rats = spell("Relentless Rats", "B", STD, { oracle_text: "A deck can have any number of cards named Relentless Rats." });
    [d, rows] = commanderDeck(58, [[rats, 2]]);
    assert.ok(!warnMtg(d, rows).some(x => x.includes("Relentless Rats appears")));
  });

  test("commander color identity", () => {
    const [d, rows] = commanderDeck(59, [[spell("Lightning Bolt", "R"), 1]]);
    assert.ok(warnMtg(d, rows).includes("Lightning Bolt doesn't match the color identity"));
  });

  test("commander must be legendary and legal", () => {
    const [d, rows] = commanderDeck();
    const bad = card("Grizzly Bears", "Creature — Bear", ["standard"], { color_identity: "G" });
    rows[bad.id] = bad;
    d.commanders = [bad.id];
    const w = warnMtg(d, rows);
    assert.ok(w.includes("Grizzly Bears is not a legendary creature"));
    assert.ok(w.includes("Grizzly Bears is not legal in Commander"));
    d.commanders = [];
    assert.ok(warnMtg(d, rows).some(x => x.startsWith("No commander chosen yet")));
  });

  test("standard legal and violations", () => {
    const [d, rows] = deck("standard", [...Array(10).keys()].map(i => [spell(`Spell ${i}`), 4]).concat([[basic(), 20]]));
    assert.deepEqual(warnMtg(d, rows), []);
    d.cards[0].count = 5;
    assert.ok(warnMtg(d, rows).includes("Spell 0 appears 5× (at most 4)"));
    d.cards[0].count = 3;
    assert.ok(warnMtg(d, rows).includes("59 of at least 60 cards"));
  });

  test("standard illegal card and sideboard not counted", () => {
    const old = spell("Black Lotus", "", ["vintage"]);
    const [d, rows] = deck("standard", [...Array(10).keys()].map(i => [spell(`Spell ${i}`), 4])
      .concat([[basic(), 19], [old, 1], [spell("Side"), 15, "side"]]));
    const w = warnMtg(d, rows);
    assert.ok(w.includes("Black Lotus is not legal in Standard"));
    assert.ok(!w.some(x => x.includes("cards") && x.includes("of at least")));
    assert.equal(decks.analyze(d, rows).count, 60);
  });

  test("limited 40 and constructed 60 minimum", () => {
    const old = spell("Ancient Card", "G", []);
    for (const [fmt, least] of [["limited", 40], ["constructed", 60]]) {
      assert.deepEqual(warnMtg(...deck(fmt, [[old, 4], [basic(), least - 4]])), [], fmt);
      assert.ok(warnMtg(...deck(fmt, [[old, 4], [basic(), least - 5]])).includes(`${least - 1} of at least ${least} cards`));
    }
  });

  test("four copies, basic lands free", () => {
    assert.deepEqual(warnMtg(...deck("limited", [[spell("Bolt", "G", []), 5], [basic(), 35]])), ["Bolt appears 5× (at most 4)"]);
  });
});

// ---------- Pokémon ----------
const STD_PK = ["standard", "expanded"];
const PK = deckGame("pokemon");
const pkBasic = (name, legal = STD_PK, kw = {}) => card(name, "Pokémon — Basic", legal, kw);
const pkTrainer = (name, legal = STD_PK, kw = {}) => card(name, "Trainer — Item", legal, kw);
const energy = (name = "Basic Lightning Energy") => card(name, "Energy — Normal", STD_PK);

describe("PokemonRules", () => {
  const warn = (d, rows, legalNames = null) => {
    const names = legalNames ?? new Set(Object.values(rows).filter(r => r.legalities.includes(`"${d.format}"`)).map(r => r.name));
    const db = { legalNames: (n) => n.filter(x => names.has(x)) };
    return decks.ruleWarnings(d, rows, PK.deckRules[d.format], PK, db);
  };
  const legal60 = () => [[pkBasic("Pikachu ex"), 4], [pkBasic("Raichu"), 4]]
    .concat([...Array(8).keys()].map(i => [pkTrainer(`Trainer ${i}`), 4])).concat([[energy(), 20]]);

  test("legal", () => assert.deepEqual(warn(...deck("standard", legal60())), []));

  test("exact 60", () => {
    const e = legal60();
    e[e.length - 1] = [e[e.length - 1][0], 19];
    assert.ok(warn(...deck("standard", e)).includes("59 of 60 cards"));
    e[e.length - 1] = [e[e.length - 1][0], 21];
    assert.ok(warn(...deck("standard", e)).includes("61 of 60 cards"));
  });

  test("copies and basic energy unlimited", () => {
    const e = legal60();
    e[0] = [e[0][0], 5];
    e[e.length - 1] = [e[e.length - 1][0], 19];
    const w = warn(...deck("standard", e));
    assert.ok(w.includes("Pikachu ex appears 5× (at most 4)"));
    assert.ok(!w.some(x => x.includes("Energy")));
    assert.equal(PK.deckUnlimited(card("Lightning Energy", "Energy", STD_PK)), true);
    assert.equal(PK.deckUnlimited(card("Double Turbo Energy", "Energy — Special", STD_PK)), false);
  });

  test("ACE SPEC and Radiant", () => {
    const e = legal60().slice(0, -1).concat([[energy(), 18], [pkTrainer("Prime Catcher", STD_PK, { keywords: "ACE SPEC" }), 1],
                                             [pkTrainer("Hero's Cape", STD_PK, { keywords: "ACE SPEC" }), 1]]);
    assert.ok(warn(...deck("standard", e)).includes("2 ACE SPEC cards (at most 1 in the deck)"));
  });

  test("needs a Basic Pokémon", () => {
    const e = [...Array(10).keys()].map(i => [pkTrainer(`Trainer ${i}`), 4]).concat([[energy(), 20]]);
    assert.ok(warn(...deck("standard", e)).includes("Kein Basis-Pokémon im Deck"));
  });

  test("legal by name (reprint)", () => {
    const old = pkTrainer("Professor's Research", []);
    const [d, rows] = deck("standard", legal60().slice(0, -1).concat([[energy(), 16], [old, 4]]));
    const all = new Set(Object.values(rows).map(r => r.name));
    assert.deepEqual(warn(d, rows, all), []);
    all.delete("Professor's Research");
    assert.ok(warn(d, rows, all).includes("Professor's Research is not legal in Standard"));
  });

  test("casual: minimum only", () => {
    assert.deepEqual(warn(...deck("casual", legal60().concat([[pkBasic("Extra"), 2]]))), []);
  });
});

// ---------- Yu-Gi-Oh! ----------
const YG = deckGame("yugioh");
const monster = (name, ban = null, kind = "Effect") => card(name, `Monster — ${kind}`, { advanced: "legal", ...(ban ? { [ban]: 1 } : {}) });
const spellYg = name => card(name, "Spell — Normal", { advanced: "legal" });

describe("YugiohRules", () => {
  const warn = (d, rows) => decks.ruleWarnings(d, rows, YG.deckRules[d.format], YG);
  const main40 = () => [...Array(8).keys()].map(i => [monster(`Monster ${i}`), 3])
    .concat([...Array(8).keys()].map(i => [spellYg(`Spell ${i}`), 2]));

  test("legal", () => {
    assert.deepEqual(warn(...deck("advanced", main40().concat([[monster("Fusion Boss", null, "Fusion"), 3],
                                                                [spellYg("Side Card"), 3, "side"]]))), []);
  });

  test("main size", () => {
    let e = main40();
    e[e.length - 1] = [e[e.length - 1][0], 1];
    assert.ok(warn(...deck("advanced", e)).includes("Main Deck: 39 cards (allowed: 40–60)"));
    e = main40().concat([...Array(7).keys()].map(i => [spellYg(`More ${i}`), 3]));
    assert.ok(warn(...deck("advanced", e)).includes("Main Deck: 61 cards (allowed: 40–60)"));
  });

  test("extra counted from the main board, side maximum", () => {
    const extra = [...Array(8).keys()].map(i => [monster(`Link ${i}`, null, "Link"), 2]);
    const side = [...Array(8).keys()].map(i => [spellYg(`Side ${i}`), 2, "side"]);
    const w = warn(...deck("advanced", main40().concat(extra, side)));
    assert.ok(w.includes("Extra Deck: 16 cards (at most 15)"));
    assert.ok(w.includes("Side Deck: 16 cards (at most 15)"));
    assert.ok(!w.some(x => x.startsWith("Main Deck")));
  });

  test("three copies across main and side", () => {
    const e = main40();
    e[0] = [e[0][0], 2];
    e.push([spellYg("Filler"), 1]);
    e.push([e[0][0], 2, "side"]);
    assert.ok(warn(...deck("advanced", e)).includes("Monster 0 appears 4× (at most 3)"));
  });

  test("banlist", () => {
    const e = main40().slice(0, -2).concat([[monster("Forbidden One", "tcg_banned"), 1], [monster("Limited One", "tcg_limited"), 2],
                                            [monster("Semi One", "tcg_semi"), 2], [spellYg("Filler"), 1]]);
    const [d, rows] = deck("advanced", e);
    const w = warn(d, rows);
    assert.ok(w.includes("Forbidden One is forbidden"));
    assert.ok(w.includes("Limited One appears 2× (banlist: at most 1)"));
    assert.ok(!w.some(x => x.includes("Semi One")));
    d.format = "casual";
    assert.ok(!warn(d, rows).some(x => x.includes("forbidden") || x.includes("banlist")));
  });
});

// ---------- Lorcana ----------
const LO = deckGame("lorcana");
const CORE_LO = ["core", "infinity"];
const lo = (name, ink = "A", legal = CORE_LO, typeLine = "Character — Storyborn · Hero") => card(name, typeLine, legal, { colors: ink });

describe("LorcanaRules", () => {
  const LIMITS = { "Dalmatian Puppy - Tail Wagger": 99, "The Glass Slipper": 2, Microbots: null };
  const warn = (d, rows) => {
    const names = new Set(Object.values(rows).filter(r => r.legalities.includes(`"${d.format || ""}"`)).map(r => r.name));
    const db = { legalNames: n => n.filter(x => names.has(x)), copyLimit: name => name in LIMITS ? LIMITS[name] : 4 };
    return decks.ruleWarnings(d, rows, LO.deckRules[d.format], LO, db);
  };
  const legal60 = () => [...Array(8).keys()].map(i => [lo(`Amber ${i}`, "A"), 4]).concat([...Array(7).keys()].map(i => [lo(`Steel ${i}`, "T"), 4]));

  test("legal", () => {
    assert.deepEqual(warn(...deck("core", legal60())), []);
    assert.deepEqual(warn(...deck("core", legal60().concat([[lo("Amber 99"), 4]]))), []);
  });

  test("at least 60", () => {
    const e = legal60();
    e[e.length - 1] = [e[e.length - 1][0], 3];
    assert.ok(warn(...deck("core", e)).includes("59 of at least 60 cards"));
  });

  test("four per full name across prints", () => {
    const hades = lo("Hades - King of Olympus");
    const e = legal60().concat([[hades, 3], [{ ...hades, id: "enchanted-hades" }, 2]]);
    assert.ok(warn(...deck("core", e)).includes("Hades - King of Olympus appears 5× (at most 4)"));
  });

  test("at most two inks, dual ink counts both", () => {
    let e = legal60();
    e[0] = [lo("Ruby One", "R"), 4];
    assert.ok(warn(...deck("core", e)).includes("3 inks in the deck (at most 2)"));
    e = legal60();
    e[0] = [lo("Amber-Ruby Card", "AR"), 4];
    assert.ok(warn(...deck("core", e)).includes("3 inks in the deck (at most 2)"));
  });

  test("card limits", () => {
    const e = legal60().concat([[lo("Dalmatian Puppy - Tail Wagger"), 20], [lo("The Glass Slipper", "T"), 3], [lo("Microbots", "T"), 12]]);
    const w = warn(...deck("core", e));
    assert.ok(w.includes("The Glass Slipper appears 3× (at most 2)"));
    assert.ok(!w.some(x => x.includes("Dalmatian") || x.includes("Microbots")), String(w));
  });

  test("core and infinity legality", () => {
    const e = legal60().slice(0, -1).concat([[lo("Rotated Card", "T", ["infinity"]), 4]]);
    assert.ok(warn(...deck("core", e)).includes("Rotated Card is not legal in Core"));
    assert.deepEqual(warn(...deck("infinity", e)), []);
    e[e.length - 1] = [lo("Banned Everywhere", "T", []), 4];
    assert.ok(warn(...deck("infinity", e)).includes("Banned Everywhere is not legal in Infinity"));
    assert.deepEqual(warn(...deck("casual", e)), []);
  });
});

// ---------- Deck lists (tests/test_import_export.py DeckRoundTrip) ----------
const ROWS = {
  cmd: { id: "cmd", name: "Atraxa, Praetors' Voice", set_code: "cm2", number: "10" },
  a: { id: "a", name: "Sol Ring", set_code: "c21", number: "263" },
  b: { id: "b", name: "Arcane Signet", set_code: "cmr", number: "297" },
  s: { id: "s", name: "Swords to Plowshares", set_code: "sta", number: "10" },
  m: { id: "m", name: "Cyclonic Rift", set_code: "rtr", number: "35" },
};
const DECK = { commanders: ["cmd"], cards: [{ sid: "a", count: 1, board: "main" }, { sid: "b", count: 1, board: "main" },
                                            { sid: "s", count: 2, board: "side" }, { sid: "m", count: 1, board: "maybe" }] };
const sortRows = list => list.map(x => JSON.stringify(x)).sort();

describe("DeckRoundTrip", () => {
  test("text round trip", () => {
    const parsed = decks.parseText(decks.toText(DECK, ROWS));
    assert.deepEqual(sortRows(parsed.map(([n, name, , , b]) => [n, name, b])), sortRows([
      [1, "Atraxa, Praetors' Voice", "commander"], [1, "Sol Ring", "main"], [1, "Arcane Signet", "main"],
      [2, "Swords to Plowshares", "side"], [1, "Cyclonic Rift", "maybe"]]));
    assert.deepEqual(sortRows(parsed.filter(p => p[4] !== "commander").map(([, name, s, nr]) => [name, s, nr])),
                     sortRows([["Arcane Signet", "cmr", "297"], ["Cyclonic Rift", "rtr", "35"], ["Sol Ring", "c21", "263"],
                               ["Swords to Plowshares", "sta", "10"]]));
  });

  test("commander printing survives", () => {
    assert.ok(decks.parseText(decks.toText(DECK, ROWS)).some(p => JSON.stringify(p) === JSON.stringify([1, "Atraxa, Praetors' Voice", "cm2", "10", "commander"])));
  });

  test("Moxfield / Arena text", () => {
    const text = "Commander\n1 Atraxa, Praetors' Voice (CM2) 10\n\nDeck\n1x Sol Ring (C21) 263 *F*\n1 Arcane Signet\n" +
                 "\nSideboard\n2 Swords to Plowshares (STA) 10";
    assert.deepEqual(decks.parseText(text), [
      [1, "Atraxa, Praetors' Voice", "cm2", "10", "commander"], [1, "Sol Ring", "c21", "263", "main"],
      [1, "Arcane Signet", "", "", "main"], [2, "Swords to Plowshares", "sta", "10", "side"]]);
  });

  test("Archidekt tags", () => {
    const text = "1x Sol Ring (c21) 263 [Ramp] ^Have,#37d67a^\n1x Atraxa, Praetors' Voice (cm2) 10 [Commander{top}]\n" +
                 "1x Cyclonic Rift [Maybeboard{noDeck}]\n2x Swords to Plowshares [Sideboard]";
    const boards = Object.fromEntries(decks.parseText(text).map(([, name, , , b]) => [name, b]));
    assert.deepEqual(boards, { "Sol Ring": "main", "Atraxa, Praetors' Voice": "commander", "Cyclonic Rift": "maybe",
                               "Swords to Plowshares": "side" });
  });

  test("Pokémon TCG Live", () => {
    const text = "Pokémon: 8\n4 Pikachu ex OBF 63\n4 Raichu SVI 51\n\nTrainer: 32\n4 Professor's Research SVI 189\n" +
                 "\nEnergy: 20\n20 Basic Lightning Energy SVE 4\n\nTotal Cards: 60";
    const parsed = decks.parseText(text);
    assert.equal(parsed.reduce((s, [n]) => s + n, 0), 32);
    assert.deepEqual(parsed.map(([, n]) => decks.TRAILING_PRINT.exec(n)[1]), ["Pikachu ex", "Raichu", "Professor's Research", "Basic Lightning Energy"]);
    assert.deepEqual(parsed.slice(0, 2).map(([, n]) => decks.TRAILING_PRINT.exec(n).slice(2, 4)), [["OBF", "63"], ["SVI", "51"]]);
  });

  test("Yu-Gi-Oh! list", () => {
    const text = "Main Deck\n3 Ash Blossom & Joyous Spring\n2 Pot of Prosperity\n\nExtra Deck\n1 Accesscode Talker\n" +
                 "\nSide Deck\n2 Nibiru, the Primal Being";
    assert.deepEqual(decks.parseText(text), [
      [3, "Ash Blossom & Joyous Spring", "", "", "main"], [2, "Pot of Prosperity", "", "", "main"],
      [1, "Accesscode Talker", "", "", "main"], [2, "Nibiru, the Primal Being", "", "", "side"]]);
  });

  test("Lorcana: set codes of one character, Dreamborn lines", () => {
    const rows = { h: { name: "Hades - King of Olympus", set_code: "1", number: "5" }, p: { name: "Dalmatian Puppy - Tail Wagger", set_code: "3", number: "4a" } };
    const d = { cards: [{ sid: "h", count: 4 }, { sid: "p", count: 12, board: "side" }] };
    assert.deepEqual(decks.parseText(decks.toText(d, rows)), [[4, "Hades - King of Olympus", "1", "5", "main"],
                                                              [12, "Dalmatian Puppy - Tail Wagger", "3", "4a", "side"]]);
    assert.deepEqual(decks.parseText("4 Hades - King of Olympus\n10 Microbots\n").map(([n, name]) => [n, name]),
                     [[4, "Hades - King of Olympus"], [10, "Microbots"]]);
  });
});

describe("Deck store and editing", () => {
  test("add, take away, drop at zero", () => {
    const d = decks.newDeck("Test", null, "pokemon");
    assert.equal(d.format, "standard");
    assert.match(d.id, /^[0-9a-f]{12}$/);
    decks.addCard(d, "x", 2);
    decks.addCard(d, "x", 1, "side");
    decks.addCard(d, "x", -1);
    assert.deepEqual(d.cards, [{ sid: "x", count: 1, board: "main" }, { sid: "x", count: 1, board: "side" }]);
    decks.addCard(d, "x", -5);
    assert.deepEqual(d.cards, [{ sid: "x", count: 1, board: "side" }]);
    assert.deepEqual([...decks.allIds({ commanders: ["c"], cards: d.cards })].sort(), ["c", "x"]);
  });
});

describe("Deck import and share", () => {
  test("links and lines", () => {
    assert.equal(deckimport.isUrl("https://moxfield.com/decks/abc-1"), true);
    assert.equal(deckimport.isUrl("4 Sol Ring"), false);
    assert.equal(deckimport.site("www.archidekt.com/decks/123/x"), "Archidekt");
    assert.equal(deckimport.line(4, "Sol Ring", "c21", "263"), "4 Sol Ring (C21) 263");
    assert.equal(deckimport.text([["Commander", ["1 A"]], ["Deck", []], ["Sideboard", ["2 B"]]]), "Commander\n1 A\n\nSideboard\n2 B");
  });

  test("cover card: own choice, commander, most frequent then most expensive", () => {
    const rows = { a: { name: "A", type_line: "Creature", eur: 1 }, b: { name: "B", type_line: "Instant", eur: 5 },
                   l: { name: "L", type_line: "Basic Land", eur: 0 }, c: { name: "C", type_line: "Creature" } };
    const d = { cards: [{ sid: "a", count: 2 }, { sid: "b", count: 2 }, { sid: "l", count: 30 }] };
    assert.deepEqual(deckshare.coverRows(d, rows).map(r => r.name), ["B"]);
    assert.deepEqual(deckshare.coverRows({ ...d, commanders: ["c"] }, rows).map(r => r.name), ["C"]);
    assert.deepEqual(deckshare.coverRows({ ...d, cover: "a", commanders: ["c"] }, rows).map(r => r.name), ["A"]);
    assert.equal(deckshare.eur(1234.5), "1.234,50 €");
    assert.equal(deckshare.eur(0.125), "0,12 €");
  });
});

describe("Parity with Python", () => {
  test("analyze, toText and parseText give exactly what the desktop gave (decks.fixture.json)", async () => {
    const { readFileSync } = await import("node:fs");
    const ref = JSON.parse(readFileSync(new URL("./decks.fixture.json", import.meta.url), "utf-8"));
    const db = { legalNames: (names, fmt) => names.filter(n => ([...n].length + fmt.length) % 3 !== 0),
                 copyLimit: name => name in ref.limits ? ref.limits[name] : 4 };
    const ids = list => list.map(r => r.id);
    for (const [i, c] of ref.cases.entries()) {
      const a = decks.analyze(structuredClone(c.deck), c.rows, c.owned, c.owned_names, { game: c.game, online: c.online, db });
      for (const k of ["type_rows", "color_rows", "role_rows"]) a[k] = Object.fromEntries(Object.entries(a[k]).map(([x, v]) => [x, ids(v)]));
      a.curve_rows = a.curve_rows.map(ids);
      if (a.curve_meta) { const { bin, ...rest } = a.curve_meta; a.curve_meta = rest; }
      assert.deepEqual(JSON.parse(JSON.stringify(a)), c.analysis, `case ${i} (${c.game}, ${c.deck.format})`);
      assert.equal(decks.toText(c.deck, c.rows), c.text, `text ${i}`);
      assert.deepEqual(decks.parseText(c.text), c.parsed, `parsed ${i}`);
    }
    for (const [t, want] of ref.parse) assert.deepEqual(decks.parseText(t), want, JSON.stringify(t));
  });
});

describe("Without card data (web app before the data pack)", () => {
  test("no db: no legality warning by name, the other rules still count", () => {
    const [d, rows] = deck("standard", [[pkTrainer("Trainer A", []), 4]]);
    const w = decks.ruleWarnings(d, rows, PK.deckRules.standard, PK);
    assert.ok(!w.some(x => x.includes("not legal")), String(w));
    assert.ok(w.includes("4 of 60 cards") && w.includes("Kein Basis-Pokémon im Deck"));
  });
});
