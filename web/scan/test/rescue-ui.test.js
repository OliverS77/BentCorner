// The online backup's faces (pages/rescue-ui.js) only where the sync is built in (lead 06.11.): with the switch off
// (logic/buildflags.js) the setup has no switch and no rescue code step, Settings → Data has no block, the Orbit page
// no card – everything as before, no network call. And the small helpers of the rescue code page.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Flags from "../logic/buildflags.js";
import * as R from "../pages/rescue-ui.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");

test("the switch follows logic/buildflags.js SYNC (ports, lead 06.11.)", () => {
  assert.equal(R.syncBuilt(), Flags.SYNC === true);
});

test("switch off: no card, no block – nothing from the sync is loaded", async () => {
  if (R.syncBuilt()) return;   // a sync build: the faces show (the pictures)
  assert.equal(await R.cardHtml(null), "");   // returns before touching the store or the network
});

test("every face asks the switch first", () => {
  assert.match(src("../pages/setup.js"), /syncBuilt\(\) \? switchHtml/);
  // setup 0.9.8: the protection code page is a sub-page of the Orbit step – „Step n of 5“ doesn't count it (library)
  assert.match(src("../pages/setup.js"), /const c = S\.counter\(step, skip\);/);
  assert.match(src("../pages/setup.js"), /if \(syncBuilt\(\) && orbit\.level\(rec\) === "full"/);
  assert.match(src("../pages/settings.js"), /if \(!R\.syncBuilt\(\)\) \{ el\.innerHTML = ""; return; \}/);
  assert.match(src("../pages/rescue-ui.js"), /export async function cardHtml\(G\) \{\r?\n  if \(!syncBuilt\(\)\) return "";/);
});

test("the rescue code: shown in blocks, confirmed by its last 5 characters", () => {
  assert.equal(R.blocks("AB12C DE34F"), "AB12C DE34F", "a wide gap, no dash (library 13.11.)");
  assert.equal(R.blocks("AB12C-DE34F"), "AB12C DE34F", "an older code with dashes looks the same");
  assert.equal(R.last5("ab12c de34f"), "DE34F");
  assert.equal(R.last5("ab12c-de34f"), "DE34F");
  assert.equal(R.last5(""), "");
});
