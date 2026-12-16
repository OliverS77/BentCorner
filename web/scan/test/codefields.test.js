// Code fields keep nothing persistent (ports' T3 check, lead 07.11.; rule changed by lead 11.11., U2): „Restore with
// protection code“ and the own code – password fields, no value attribute in the DOM, never in the page's HTML; while
// checked and after a wrong one the field keeps it in memory (pages/codehold.js, test/codehold.test.js), gone after.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../pages/rescue-ui.js";

const src = readFileSync(new URL("../pages/rescue-ui.js", import.meta.url), "utf8");

test("own code: typed values never rendered back into the page", () => {
  const h = R.rescueHtml({ mode: "own", a: "a-secret-typed", b: "a-secret-typed", strength: { score: 3, ok: true } });
  assert.doesNotMatch(h, /a-secret-typed/);
  assert.doesNotMatch(h, /rs-own-[ab][^>]*value=/);
  assert.match(h, /rs-own-a" type="password"/);
  // a failure asks to type again – no „Try again“ that would need the code kept
  assert.doesNotMatch(R.rescueHtml({ mode: "own", err: "net" }), /data-rs="again"/);
});

test("own code (U2, lead 11.11.): rows held in memory only, the page state drops the code before the call, cleared on success", () => {
  const i = src.indexOf("function wireOwn(");
  const body = src.slice(i, src.indexOf("\nfunction ", i + 10));
  assert.match(body, /hold\(b, "rs-own-b"\); hold\(a, "rs-own-a"\);/);
  assert.match(body, /const code = st\.a;[\s\S]*delete st\.a; delete st\.b;[\s\S]*sent\("rs-own-a", p\)[\s\S]*confirmOwn\(\{ G, S, net, code, old \}\)/);
  assert.match(body, /clearHeld\("rs-own-a"\); clearHeld\("rs-own-b"\);\s*onDone\(changed\)/);
});

test("restore (U2): a password field without value attribute, held in memory while checked (codehold)", () => {
  assert.match(src, /class="search rs-restore" type="password" autocomplete="off"/);
  assert.doesNotMatch(src, /ui\.restore/);
  assert.match(src, /hold\(rin, "rs-restore"\);[^\n]*\n(\s*enterGo\(rin, [^\n]*\n)?\s*on\("restore", \(\) => sent\("rs-restore", restoreNow\(\)\)\);/);
});

test("bug 1 (12.11.): the held rows put back after an answer never clear that answer's line (no silent page)", () => {
  const body = src.slice(src.indexOf("function wireOwn("), src.indexOf("function genHtml("));
  assert.match(body, /if \(!refill\) \{ st\.sent = false; st\.err = ""; \}/);
  assert.match(body, /\{ refill = true; f\.dispatchEvent\(new Event\("input"\)\); refill = false; \}/);
  assert.doesNotMatch(body, /st\.a = a\.value; st\.sent = false; st\.err = "";/);
});
