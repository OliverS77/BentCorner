// logic/binders.orderTiles = qprofile.binderTiles' sort over all games
import test from "node:test";
import assert from "node:assert/strict";
import { orderTiles } from "../logic/binders.js";

const R = (g, id, updated) => ({ g, b: { id, updated } });
const keys = l => l.map(r => `${r.g}:${r.b.id}`);

test("own order first, the rest newest first – across games", () => {
  const rows = [R("mtg", "a", 10), R("pokemon", "b", 50), R("mtg", "c", 30), R("yugioh", "d", 20)];
  assert.deepEqual(keys(orderTiles(rows)), ["pokemon:b", "mtg:c", "yugioh:d", "mtg:a"]);
  assert.deepEqual(keys(orderTiles(rows, ["yugioh:d", "mtg:a"])), ["yugioh:d", "mtg:a", "pokemon:b", "mtg:c"]);
  assert.deepEqual(keys(orderTiles(rows, ["pokemon:a"])), ["pokemon:b", "mtg:c", "yugioh:d", "mtg:a"]);   // same id, other game: not it
  assert.deepEqual(keys(orderTiles(rows, "x")), ["pokemon:b", "mtg:c", "yugioh:d", "mtg:a"]);
});
