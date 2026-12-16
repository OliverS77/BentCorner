// logic/backs.sharedBack – the card back on pictures that leave the app (trade ticket, log and deck image; lead
// 03.11.2026, the desktop's userprofile.shared_back): only a back the person chose, never the default back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sharedBack, DEFAULT_BACK, PRESETS, normalize } from "../logic/backs.js";

test("the default back and nothing readable: no back on the picture", () => {
  assert.equal(sharedBack(null), null);
  assert.equal(sharedBack(""), null);
  assert.equal(sharedBack("v3;broken"), null);
  assert.equal(sharedBack(DEFAULT_BACK), null);
  assert.equal(sharedBack(normalize(DEFAULT_BACK)), null);
});

test("an own back comes along – a game's preset other than the default too", () => {
  const nacht = PRESETS.find(p => p.key === "nacht").data;
  assert.equal(sharedBack(nacht), nacht);
});
