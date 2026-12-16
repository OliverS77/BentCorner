// „Code verloren?“ – the request page (legal A4/A5 07.11., lead T3): the date only from the server, with the time; the
// new code only in the page's memory until it is sent, dropped on leaving Settings; the line under the A4 field.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Q from "../pages/guardreq.js";
import { guardHtml } from "../pages/guardfield.js";
import TEXTS from "../i18n/shared.js";

const src = f => readFileSync(new URL(f, import.meta.url), "utf8");

test("the date from the server with the time, local time (lead: the test waits 10 minutes)", () => {
  const until = Math.floor(new Date(2026, 10, 8, 14, 5).getTime() / 1000);
  assert.equal(Q.fmtWhen(until, "de"), "8.11., 14:05");
  assert.equal(Q.fmtWhen(until, "en"), "8 Nov, 14:05");
  assert.equal(Q.fmtWhen(0, "de"), "");
  assert.match(Q.mineLine(until), /14:05/);
});

test("never reckoned here: no 14-day sum in the page", () => {
  const s = src("../pages/guardreq.js");
  assert.doesNotMatch(s, /14\s*\*\s*(24|86400)|1209600/);
});

test("the page: the code once, confirm with the last 5, the key only then", () => {
  const st = { code: "AAAAA-BBBBB-CCCCC" };
  let h = Q.reqHtml(st);
  assert.ok(h.includes("AAAAA BBBBB CCCCC"), "groups with a wide gap, no dashes (library 13.11.)");
  assert.match(h, /data-gr="send" disabled/);
  st.typed = "ccccc";
  h = Q.reqHtml(st);
  assert.doesNotMatch(h, /data-gr="send" disabled/);
  // sent: only the requesting device's line (legal A5), the code is gone from the state and the page
  const done = { done: true, until: 1794146700 };
  h = Q.reqHtml(done);
  assert.doesNotMatch(h, /AAAAA/);
  assert.match(h, /Request made/);
});

test("the page keeps the code nowhere but its state – no storage, no log", () => {
  const s = src("../pages/guardreq.js");
  assert.doesNotMatch(s, /localStorage|sessionStorage|G\.put|console\.(log|info|warn)\([^)]*code/);
  const set = src("../pages/settings.js");
  assert.match(set, /hashchange[^\n]*leaveOnline/);   // leaving Settings drops it
  assert.match(set, /delete onlineUi\.req/);
});

test("A4 field: „Lost your code?“ – nowhere any more (Koppeln neu: no page reaches the 14-day way, LOST_WAY off)", () => {
  assert.equal(Q.LOST_WAY, false);
  assert.doesNotMatch(guardHtml({ need: "need" }), /data-gr="lost"/);
  assert.doesNotMatch(guardHtml({ need: "need" }, "Delete", { lost: true }), /data-gr="lost"/);
});

test("German for every new line", () => {
  for (const s of Q.GUARDREQ_TEXTS) assert.ok(TEXTS[s], s);
});

// B5 (legal A2 „later at any time“, lead/ports 07.11.) and the restore field only where this device doesn't sync (lead)
import * as R from "../pages/rescue-ui.js";
test("syncing without a code: „Set up code“; the restore field folded once a backup existed here, open only before (settingsHtml)", () => {
  const s = src("../pages/rescue-ui.js");
  assert.match(s, /if \(on && !s\.guard\) h \+= [^\n]*data-bk="setup"/);
  assert.match(s, /const syncing = \(await G\.get\("settings", "sync_on"\)/);
  // PLAN-EINFACH C + library 29af5ad7: folded once this device had an online backup, open only on one that never had
  assert.match(s, /if \(s\.full && had\) h \+= fold\("restore", t\("rs_restore_new"\), restore\);/);
  assert.match(s, /else if \(s\.full\) h \+= restore;/);
  assert.match(s, /const had = on \|\| syncing \|\| /);
  assert.match(s, /on\("setup", async \(\) => \{[^\n]*ui\.rescue = \{ later: true, others: await others\(\) \}/);
  assert.ok(TEXTS["Set up code"]);
});

test("the offer later: no „Without protection code“, no back note; Back from a page keeps it", () => {
  const h = R.rescueHtml({ later: true });
  assert.doesNotMatch(h, /data-rs="none"/);
  assert.doesNotMatch(h, /no backup, nothing is uploaded/);
  assert.match(R.rescueHtml({}), /data-rs="none"/);
  assert.match(src("../pages/rescue-ui.js"), /if \(k !== "later" && k !== "old"\) delete st\[k\]/);
});
