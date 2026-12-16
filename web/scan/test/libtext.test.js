// logic/libquery.js's search-word cache (TEXT_SLOT, warmText): filled ahead in bites it finds exactly what a search
// without it finds; a row whose texts differ from its slot's never gets the slot's words.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Q from "../logic/libquery.js";

const slots = [{}, {}];
const rows = [
  { name: "Goblin Guide", type_line: "Creature — Goblin Scout", oracle_text: "Haste", keywords: "Haste", [Q.TEXT_SLOT]: slots[0] },
  { name: "Goblin Guide", type_line: "Creature — Goblin Scout", oracle_text: "Haste", keywords: "Haste", [Q.TEXT_SLOT]: slots[0] },
  { name: "Lightning Bolt", type_line: "Instant", oracle_text: "Placeholder text: deals 3 damage.", [Q.TEXT_SLOT]: slots[1] },
  { name: "Ætherize", type_line: "Instant", oracle_text: "Placeholder text about attacking creatures." },
];
const hits = (rs, text) => rs.filter(Q.matcher({}, text)).map(r => r.name);

test("warmText fills in bites and goes on where it stopped", () => {
  let at = 0, calls = 0;
  while (at < rows.length) { at = Q.warmText(rows, 0, at); calls++; }
  assert.equal(at, rows.length);
  assert.ok(calls >= 1);
  assert.ok(slots.every(s => typeof s.text === "string"));
});

test("with and without the cache: the same hits", () => {
  const bare = rows.map(r => ({ ...r, [Q.TEXT_SLOT]: undefined }));
  for (const q of ["goblin", "gob", "goblin scout", "scout goblin", "3 damage", "deals 3", "aether", "haste", "bolt deals", "creature goblin"])
    assert.deepEqual(hits(rows, q), hits(bare, q), q);
});

test("a row with other texts than its slot: its own words, the slot is not used", () => {
  const other = { ...rows[0], name: "Goblin Lackey" };
  assert.deepEqual(hits([other], "lackey"), ["Goblin Lackey"]);
  assert.deepEqual(hits([rows[0]], "lackey"), []);
});
