// Hidden games are not in the game list and never the active game; only "ready" games can be picked; a game key the
// web doesn't know (old data) is no game at all. gamedata.js needs a browser (store, fetch), so this reads its source.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = f => fs.readFileSync(new URL(f, import.meta.url), "utf8");

test("hidden games are not listed, only ready games are pickable, unknown keys fall back", () => {
  const src = read("../gamedata.js");
  assert.match(src, /const g = GAMES\.find\(x => x\.key === key\);\r?\n  if \(!g\) return null;/);
  assert.match(src, /active = GAMES\.some\(g => g\.key === k\) && usable\(k\) \? k : firstOn\(\);/);
  // z14 stage 2: the fallback is the first game that is on (hidden ones never), Magic only when nothing is
  assert.match(src, /const firstOn = \(cur = DEFAULT\) => GAMES\.find\(g => !g\.hidden && usable\(g\.key\)\)\?\.key \|\| cur;/);
  assert.match(src, /export const list = \(\) => GAMES\.filter\(g => !g\.hidden\)/);
  assert.match(src, /const usable = key => game\(key\)\?\.status === "ready";/);
});

