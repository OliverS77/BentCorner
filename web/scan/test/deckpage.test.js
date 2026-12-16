// logic/deckpage.js: the chances against the desktop's collection/playtest.py (fixture from tools/web_deckpage_fixture.py),
// the rest of collection/deckcore.py (folders, order, versions, ownership marks, the deck list, commander, printings)
// with small decks worked out by hand from the Python code.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as P from "../logic/deckpage.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./deckpage.fixture.json", import.meta.url), "utf8"));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-12, `${what}: ${a} vs ${b}`);

test("p_at_least, chances, seen_by_turn and pct as playtest.py", () => {
  for (const c of FIX.p) {
    const p = P.pAtLeast(c.n, c.hits, c.seen, c.k);
    near(p, c.p, JSON.stringify(c));
    assert.equal(P.pct(p), c.pct, JSON.stringify(c));
  }
  for (const c of FIX.chances) P.chances(c.n, c.k, c.rules).forEach((p, i) => near(p, c.p[i], JSON.stringify(c)));
  for (const c of FIX.seen) assert.equal(P.seenByTurn(c.rules, c.turn), c.seen);
});

const row = (id, name, type_line = "Creature — Elf", extra = {}) => ({ id, name, type_line, cmc: 1, oracle_text: "", ...extra });

test("ownedMaps: by print, by name, the print you have most of", () => {
  const o = P.ownedMaps([{ id: "a_0", name: "Bolt", count: 1 }, { id: "b_0", name: "Bolt", count: 3 }, { id: "a_0", name: "Bolt" }]);
  assert.deepEqual(o.id, { a: 2, b: 3 });
  assert.deepEqual(o.name, { Bolt: 5 });
  assert.equal(o.pref.Bolt, "b");
});

test("folders: init once, add with the next free colour, rename, delete keeps the decks", () => {
  const decks = [{ id: "1", format: "commander" }, { id: "2", format: "modern" }, { id: "3", format: "standard", folder: "Mine" }];
  let { st, moved } = P.initFolders({}, decks);
  assert.deepEqual(st.deck_folders, ["Commander", "Standard"]);
  assert.deepEqual(moved.map(d => d.id), ["1"]);
  assert.equal(decks[0].folder, "Commander");
  assert.equal(P.initFolders(st, decks).moved.length, 0);
  assert.deepEqual(P.folders(st, decks), ["Commander", "Mine", "Standard"]);
  assert.deepEqual(P.folders(st, decks.slice(1), "pokemon"), ["Mine", "Standard"]);   // no Commander format, no deck in it
  assert.deepEqual(P.folders(st, decks, "pokemon"), ["Commander", "Mine", "Standard"]);   // a deck is in it: stays
  st = P.addFolder(st, "Pauper");
  assert.equal(st.deck_folder_colors.Pauper, "#ff5bd6");   // Cyan and Bernstein taken
  st.deck_folder = "Pauper";
  ({ st } = P.renameFolder(st, decks, "Pauper", "Pauper EDH"));
  assert.equal(st.deck_folder, "Pauper EDH");
  assert.equal(st.deck_folder_colors["Pauper EDH"], "#ff5bd6");
  const r = P.deleteFolder(st, decks, "Commander");
  assert.equal(decks[0].folder, undefined);
  assert.deepEqual(r.changed.map(d => d.id), ["1"]);
  assert.ok(!r.st.deck_folders.includes("Commander"));
});

test("shown decks: own order first, then last edited; moving keeps the hidden ones behind", () => {
  const decks = [{ id: "a", updated: 1 }, { id: "b", updated: 3, folder: "F" }, { id: "c", updated: 2 }];
  assert.deepEqual(P.shownDecks(decks, null, []).map(d => d.id), ["b", "c", "a"]);
  assert.deepEqual(P.shownDecks(decks, null, ["a"]).map(d => d.id), ["a", "b", "c"]);
  assert.deepEqual(P.shownDecks(decks, "", []).map(d => d.id), ["c", "a"]);
  assert.deepEqual(P.shownDecks(decks, "F", []).map(d => d.id), ["b"]);
  assert.deepEqual(P.moveBy(["c", "a"], ["x"], "a", -1), ["a", "c", "x"]);
  assert.equal(P.moveBy(["c", "a"], [], "c", -1), null);
  assert.deepEqual(P.reorder(["b", "c", "a"], [], "a", "b"), ["a", "b", "c"]);
});

test("duplicate_version: v2, then the next free number, version_of the first", () => {
  const d = { id: "x", name: "Elves", cards: [{ sid: "a", count: 1 }] };
  const v2 = P.duplicateVersion(d, [d]);
  assert.equal(v2.name, "Elves v2");
  assert.equal(v2.version_of, "x");
  assert.notEqual(v2.id, "x");
  const v3 = P.duplicateVersion(v2, [d, v2, { name: "Elves v3" }]);
  assert.equal(v3.name, "Elves v4");
  assert.equal(v3.version_of, "x");
  v3.cards[0].count = 9;
  assert.equal(d.cards[0].count, 1);   // a deep copy
});

test("own_of: ✓ any printing unless pinned, ≈ other printing, have/need, ✗", () => {
  const rows = { a: row("a", "Elf"), b: row("b", "Elf") };
  const own = P.ownedMaps([{ id: "b_0", name: "Elf", count: 2 }]);
  const deck = { cards: [], pinned: [] };
  assert.equal(P.ownOf(deck, 2, "a", rows, own), "✓");
  assert.equal(P.ownOf(deck, 3, "a", rows, own), "2/3");
  deck.pinned = ["a"];
  assert.equal(P.ownOf(deck, 2, "a", rows, own), "≈");
  assert.equal(P.ownOf(deck, 2, "b", rows, own), "✓");
  assert.equal(P.ownOf(deck, 1, "a", rows, P.ownedMaps([])), "✗");
  assert.equal(P.ownOf(deck, 1, "b", rows, own, { Elf: [["Built", 2]] }, true), "⚑");
});

test("list rows: Commander, types in the game's order, sideboard, maybeboard; sorting by a column", () => {
  const rows = { c: row("c", "Lord", "Legendary Creature — Elf"), e: row("e", "Elf", "Creature — Elf", { cmc: 2, eur: 1 }),
                 f: row("f", "Forest", "Basic Land — Forest", { cmc: 0 }), z: row("z", "Zap", "Instant", { cmc: 1, eur: 5 }),
                 s: row("s", "Side", "Sorcery"), m: row("m", "Maybe", "Artifact") };
  const deck = { commanders: ["c"], cards: [{ sid: "e", count: 2, board: "main" }, { sid: "f", count: 30, board: "main" },
    { sid: "z", count: 1, board: "main" }, { sid: "s", count: 1, board: "side" }, { sid: "m", count: 1, board: "maybe" }] };
  const own = P.ownedMaps([{ id: "e_0", name: "Elf", count: 2 }]);
  const out = P.listRows(deck, rows, own);
  assert.deepEqual(out.filter(x => x.head).map(x => [x.label, x.n]),
    [["Commander", 1], ["Kreaturen", 2], ["Spontanzauber", 1], ["Länder", 30], ["Sideboard", 1], ["Maybeboard", 1]]);
  assert.equal(out.find(x => x.sid === "e").own, "✓");
  assert.equal(out.find(x => x.sid === "e").price, 2);
  const byPrice = P.listRows({ commanders: [], cards: [{ sid: "e", count: 2 }, { sid: "z", count: 1 }, { sid: "a2", count: 1 }] },
    { ...rows, z: row("z", "Zap", "Creature", { eur: 5 }), a2: row("a2", "Aaa", "Creature", { eur: 0.5 }) }, own,
    { sort: P.sortListBy(null, 3) });
  assert.deepEqual(byPrice.filter(x => !x.head).map(x => x.sid), ["z", "e", "a2"]);   // price × count, descending first
  assert.deepEqual(P.sortListBy([3, true], 3), [3, false]);
  assert.deepEqual(P.sortListBy([3, true], 1), [1, false]);
});

test("commander: out of the deck, a second only with Partner, format becomes Commander", () => {
  const rows = { a: row("a", "A", "Legendary Creature", { keywords: "Partner" }), b: row("b", "B", "Legendary Creature", { keywords: "Partner" }),
                 c: row("c", "C", "Legendary Creature") };
  const deck = { format: "modern", commanders: [], cards: [{ sid: "a", count: 1, board: "main" }] };
  assert.equal(P.setCommander(deck, rows, rows.a), true);
  assert.deepEqual(deck.commanders, ["a"]);
  assert.equal(deck.cards.length, 0);
  assert.equal(deck.format, "commander");
  P.setCommander(deck, rows, rows.b);
  assert.deepEqual(deck.commanders, ["a", "b"]);
  P.setCommander(deck, rows, rows.c);
  assert.deepEqual(deck.commanders, ["c"]);
  P.setCommander(deck, rows, rows.a);   // the desktop checks only the new card's Partner: a joins c
  assert.deepEqual(deck.commanders, ["c", "a"]);
});

test("change, move, remove one", () => {
  const rows = { a: row("a", "Elf"), b: row("b", "Elf") };
  const deck = { commanders: ["x"], cards: [{ sid: "a", count: 2, board: "main" }, { sid: "b", count: 1, board: "main" }] };
  P.move(deck, "a", "main", "side");
  assert.deepEqual(deck.cards.map(c => [c.sid, c.count, c.board]), [["b", 1, "main"], ["a", 2, "side"]]);
  P.change(deck, "a", "side", -1);
  assert.equal(deck.cards.find(c => c.sid === "a").count, 1);
  P.change(deck, "x", "commander", -1);
  assert.deepEqual(deck.commanders, []);
  assert.equal(P.removeOne(deck, rows, rows.a), true);   // a isn't in the main deck: any Elf (b)
  assert.equal(deck.cards.some(c => c.sid === "b"), false);
  P.move(deck, "a", "side", "main");
  assert.equal(P.deckCount(deck, rows, "Elf"), 1);
});

test("printings: swappable, swap merges counts and moves pins, pin and unpin", () => {
  const rows = { a: row("a", "Elf"), b: row("b", "Elf"), c: row("c", "Bolt", "Instant") };
  const own = P.ownedMaps([{ id: "b_0", name: "Elf", count: 4 }]);
  const deck = { commanders: [], pinned: ["a"], cards: [{ sid: "a", count: 2, board: "main" }, { sid: "b", count: 1, board: "main" },
                                                         { sid: "c", count: 1, board: "main" }] };
  assert.deepEqual(P.swappable(deck, rows, own), { a: "b" });
  P.swap(deck, { a: "b" });
  assert.deepEqual(deck.cards.map(c => [c.sid, c.count]), [["b", 3], ["c", 1]]);
  assert.deepEqual(deck.pinned, ["b"]);
  P.pinPrint(deck, "b", "");
  assert.deepEqual(deck.pinned, []);
  P.pinPrint(deck, "b", "a");
  assert.deepEqual(deck.pinned, ["a"]);
  assert.deepEqual(deck.cards.map(c => c.sid), ["a", "c"]);
  assert.equal(P.ownedPrint(rows.a, own), "b");
  assert.equal(P.ownedPrint(rows.b, own), null);
});

test("history: five steps back, dirty against the saved state", () => {
  const h = new P.History({ n: 0 });
  for (let i = 1; i <= 7; i++) h.push({ n: i });
  assert.equal(h.list.length, 6);
  assert.equal(h.dirty, true);
  assert.deepEqual(h.step(-1), { n: 6 });
  h.markSaved();
  assert.equal(h.dirty, false);
  assert.deepEqual(h.step(1), { n: 7 });
  assert.equal(h.can(1), false);
});

test("chance table: groups, single cards, one row for a singleton's single copies; Pokémon mulligan", () => {
  const rows = { f: row("f", "Forest", "Basic Land — Forest"), e: row("e", "Elf", "Creature — Elf") };
  const cards = [{ sid: "f", count: 36, board: "main" }, { sid: "e", count: 4, board: "main" }];
  for (let i = 0; i < 59; i++) { rows["x" + i] = row("x" + i, "Card " + i, "Instant"); cards.push({ sid: "x" + i, count: 1, board: "main" }); }
  const t = P.chanceTable({ cards }, rows);
  assert.deepEqual(t.groups.map(g => [g[0], g[1]]), [["Kreaturen", 4], ["Spontanzauber", 59], ["Länder", 36]]);
  assert.deepEqual(t.cards.map(c => [c[0], c[1]]), [["Forest", 36], ["Elf", 4]]);
  assert.equal(t.others, 59);
  near(t.groups[0][2], P.pAtLeast(99, 4, 7), "hand");
  assert.equal(t.mulligan, null);
  const pk = { b: row("b", "Pichu", "Pokémon", { supertypes: "Basic", type_line: "Pokémon — Basic" }), t: row("t", "Ball", "Trainer — Item") };
  const tp = P.chanceTable({ cards: [{ sid: "b", count: 10, board: "main" }, { sid: "t", count: 50, board: "main" }] }, pk, "pokemon");
  assert.ok(tp.facts.some(([k]) => k === "{n} prize cards"));
  assert.equal(P.chanceTable({ cards: [] }, {}), null);
});

test("filterDecks and builtWord as deckcore.filter_decks (Oliver 05.12. + 08.12.: two switches, both on = all)", () => {
  const ds = [{ name: "Mardu-Krieger", built: true }, { name: "Boros-Test" }, { name: "mardu zwei", built: false }];
  const names = l => l.map(d => d.name);
  assert.deepEqual(names(P.filterDecks(ds, "  MARDU ")), ["Mardu-Krieger", "mardu zwei"]);
  assert.deepEqual(names(P.filterDecks(ds, "", P.builtWord(true, true))), names(ds));
  assert.deepEqual(names(P.filterDecks(ds, "", P.builtWord(true, false))), ["Mardu-Krieger"]);
  assert.deepEqual(names(P.filterDecks(ds, "mardu", P.builtWord(false, true))), ["mardu zwei"]);
  assert.deepEqual(P.filterDecks(ds, "", P.builtWord(false, false)), []);
});
