// W3 part 4 (lead 14.11.2026): Set completion on the phone – the picked set lists its missing cards (qcompletion.missing:
// "#number  name  ·  price", the set code in a family, at most 3000), and tapping the sort that is on again reverses it
// (CompletionPanel: the column header, again = reversed). The page itself is drawn in the picture tour; here the rules.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Comp from "../logic/completion.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");
const sets = src("../lib-sets.js"), i18n = src("../i18n.js");

describe("set completion: missing cards + direction (W3)", () => {
  test("reversed = the own order turned round, for families and their sets", () => {
    const mk = (code, have, total) => ({ code, name: code, have, total, released: "2020-01-01", missing_value: 0 });
    const fams = [mk("a", 1, 10), mk("b", 9, 10), mk("c", 5, 10)];
    const own = Comp.sortSets([...fams], "progress").map(f => f.code);
    assert.deepEqual(own, ["b", "c", "a"]);   // progress: highest first
    assert.ok(sets.includes("if (pref.rev) { fams.reverse(); for (const f of fams) f.sets.reverse(); }"));
    assert.deepEqual(Comp.sortSets([...fams], "progress").reverse().map(f => f.code), ["a", "c", "b"]);
  });

  test("the sort that is on again flips the direction; another sort starts in its own order", () => {
    assert.match(sets, /if \(b\.classList\.contains\("on"\)\) pref\.rev = !pref\.rev; else \{ pref\.sort = b\.dataset\.v; pref\.rev = false; \}/);
    assert.match(sets, /const arrow = \(\) => pref\.rev \? "↑" : "↓";/);
    assert.match(sets, /pref\.rev = pref\.rev === true;/);   // a stored odd value is not a direction
  });

  test("the missing cards open below the picked row, at most 3000 like the desktop", () => {
    assert.match(sets, /const MISS_MAX = 3000;/);
    assert.match(sets, /pk\?\.node === node \? missHtml\(node, multi\) : ""/);
    assert.match(sets, /#\$\{esc\(m\.number\)\}/);
  });

  test("texts: the desktop's words, EN + DE", () => {
    for (const [k, en, de] of [["sets_missing_v", "{n} cards missing · {v}", "{n} Karten fehlen · {v}"],
                               ["sets_missing_n", "{n} cards missing", "{n} Karten fehlen"],
                               ["sets_missing_v1", "1 card missing · {v}", "1 Karte fehlt · {v}"],
                               ["sets_missing_n1", "1 card missing", "1 Karte fehlt"],
                               ["sets_complete_set", "(complete set: {v})", "(komplettes Set: {v})"],
                               ["sets_complete", "Complete! 🎉", "Komplett! 🎉"]]) {
      assert.ok(i18n.includes(`${k}: ["${en}", "${de}"]`), k);
    }
  });
});
