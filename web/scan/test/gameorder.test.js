// logic/gameorder.js = ui/quickshell.py gameChoices' sort + reorderGames
import test from "node:test";
import assert from "node:assert/strict";
import { gameOrder, moveGame } from "../logic/gameorder.js";
import { terms, matches } from "../logic/setfind.js";

const G = (key, status = "ready") => ({ key, status });
const keys = l => l.map(g => g.key);

test("ready first, then by card count (most first), the others keep their place", () => {
  const list = [G("mtg"), G("pokemon"), G("riftbound", "soon"), G("yugioh"), G("lorcana", "off")];
  assert.deepEqual(keys(gameOrder(list, [], { mtg: 10, pokemon: 300, yugioh: 0 })), ["pokemon", "mtg", "yugioh", "riftbound", "lorcana"]);
  assert.deepEqual(keys(gameOrder(list)), ["mtg", "pokemon", "yugioh", "riftbound", "lorcana"]);   // no cards: as listed
});

test("the user's order wins; games not in it come after, by card count", () => {
  const list = [G("mtg"), G("pokemon"), G("yugioh"), G("lorcana")];
  assert.deepEqual(keys(gameOrder(list, ["yugioh", "mtg"], { pokemon: 5, lorcana: 50, mtg: 900 })), ["yugioh", "mtg", "lorcana", "pokemon"]);
  // a game that is not ready keeps its place behind even when it is in the order
  assert.deepEqual(keys(gameOrder([G("mtg"), G("pokemon", "off")], ["pokemon", "mtg"])), ["mtg", "pokemon"]);
  assert.deepEqual(keys(gameOrder([G("mtg")], "broken")), ["mtg"]);
});

test("moveGame: one place up or down, the edges stay", () => {
  assert.deepEqual(moveGame(["a", "b", "c"], "c", true), ["a", "c", "b"]);
  assert.deepEqual(moveGame(["a", "b", "c"], "a", false), ["b", "a", "c"]);
  assert.deepEqual(moveGame(["a", "b", "c"], "a", true), ["a", "b", "c"]);
  assert.deepEqual(moveGame(["a", "b", "c"], "c", false), ["a", "b", "c"]);
  assert.deepEqual(moveGame(["a", "b"], "x", true), ["a", "b"]);
});

test("settings search: the text and its synonyms, lower case", () => {
  assert.deepEqual(terms("  Backup "), ["backup", "sicherung"]);
  assert.deepEqual(terms(""), []);
  assert.deepEqual(terms("Währung"), ["währung"]);
  assert.ok(matches("Sicherung speichern", terms("backup")));
  assert.ok(matches("Aussehen", terms("dunkel")));
  assert.ok(!matches("Sprache", terms("backup")));
  assert.ok(!terms("ki").includes("scan"));   // never "KI" -> SCAN°
});
