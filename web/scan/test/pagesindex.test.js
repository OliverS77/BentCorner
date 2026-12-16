// pages/index.js – the sync's "Your devices" page exists only with the switch SYNC (lead 06.11.2026); in web-all the
// switch is off, so #/devices is no page at all (the router sends an unknown address to the library).
import { test } from "node:test";
import assert from "node:assert/strict";
import BUILT from "../pages/index.js";
import { SYNC } from "../logic/buildflags.js";

test("without SYNC there is no devices page; the other pages are all there", () => {
  assert.equal(SYNC, false);
  assert.ok(!BUILT.includes("devices"));
  for (const k of ["sessions", "help", "profile", "settings", "trade", "setup"]) assert.ok(BUILT.includes(k), k);
});
