// the version line in Settings, on the home screen and in „Your devices“ (update.js): "0.9.14 · SCAN° c8252461" –
// the number is logic/version.js' VERSION, stamped by tools/web_dist.py --version (Oliver 12.12.2026); the worker's
// cache name (bc-scan-shell-vN, once shown as "0.24") is shown nowhere; missing parts drop out, nothing raw
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shortVersion, shownVersion, versionLine } from "../update.js";
import { VERSION, BETA } from "../logic/version.js";

const src = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");

test("the repo carries no number and no beta mark – only web_dist.py writes them", () => {
  assert.equal(VERSION, "");
  assert.equal(BETA, false);
  assert.match(src("logic/version.js"), /^export const VERSION = "";\r?$/m);
  assert.match(src("logic/version.js"), /^export const BETA = false;\r?$/m);
});

test("the number: a ship, a test package – anything else is no number", () => {
  assert.equal(shortVersion("0.9.14"), "0.9.14");
  assert.equal(shortVersion("0.9.14.153"), "0.9.14.153");
  assert.equal(shortVersion(""), "");
  assert.equal(shortVersion("v24"), "");
  assert.equal(shortVersion("<b>1.2.3</b>"), "");
});

test("for the eye: a work state says so, the beta carries its word", () => {
  assert.equal(shownVersion("0.9.14", false), "0.9.14");
  assert.equal(shownVersion("0.9.14", true), "0.9.14 Beta");
  assert.equal(shownVersion("", false), "work state");
  assert.equal(shownVersion("", true), "work state Beta");
});

test("a ship: number and SCAN° – no commit (built from the public export)", () => {
  assert.equal(versionLine({ code: "f68a3ff", version: "c8252461917b" }, "0.9.14", false), "0.9.14 · SCAN° c8252461");
  assert.equal(versionLine({ code: "f68a3ff", version: "c8252461917b" }, "0.9.14", true), "0.9.14 Beta · SCAN° c8252461");
});

test("a test package and a work state: with the commit, short", () => {
  assert.equal(versionLine({ code: "f68a3ff1234567890abc", version: "c8252461917b" }, "0.9.14.153", false), "0.9.14.153 · f68a3ff · SCAN° c8252461");
  assert.equal(versionLine({ code: "f68a3ff-dirty", version: "c8252461" }, "", false), "work state · f68a3ff-dirty · SCAN° c8252461");
});

test("missing parts drop out", () => {
  assert.equal(versionLine({ version: "c8252461917b" }, "0.9.14.153", false), "0.9.14.153 · SCAN° c8252461");
  assert.equal(versionLine({}, "0.9.14", false), "0.9.14");
  assert.equal(versionLine(undefined, "", false), "work state");
});

test("nothing raw from files.json", () => {
  assert.equal(versionLine({ code: "<b>x</b>", version: "c8252461" }, "0.9.14.153", false), "0.9.14.153 · SCAN° c8252461");
  assert.equal(versionLine({ code: "abc", version: "c8252461" }, "0.9.14.153", false), "0.9.14.153 · SCAN° c8252461");
});

test("the cache name is shown nowhere: no \"0.\" + SHELL left", () => {
  for (const f of ["update.js", "app.js", "shell.js", "pages/settings.js", "logic/syncrunner.js"])
    assert.doesNotMatch(src(f), /"0\." \+ v\.slice|versionLine\(shellVer|versionLine\(await shellVersion/, f);
  assert.match(src("sw.js"), /"\.\/logic\/version\.js"/, "offline too");
});

test("the beta line and the feedback row: About & legal; the mark in More only in a beta", () => {
  const st = src("pages/settings.js"), sh = src("shell.js");
  assert.match(st, /BETA \? `<p class="why st-why st-beta">\$\{esc\(t\("beta_short"\)\)\}<\/p>` : ""/);
  assert.match(st, /Feedback\.feedbackHref\(\{ subject: t\("feedback_subject", \{ v: shownVersion\(\) \}\)/);
  assert.match(st, /class="lrow st-fb" href="\$\{esc\(feedbackHref\(\)\)\}"><span>\$\{esc\(t\("feedback"\)\)\}<\/span><b class="chev">↗<\/b>/);
  assert.match(sh, /if \(BETA\) list\.insertAdjacentHTML\("beforeend", `<p class="mbeta"><span class="betaname">Bent°Corner <b class="betamark">Beta<\/b>/);
  assert.match(src("pages/setup.js"), /\(BETA \? `<p class="su-note su-beta">/, "the setup: a line above every page, no pop-up");
  assert.match(src("pages/setup.js"), /su-beta[^\n]*\n[^\n]*\n\s*`<div class="su-step" data-step="\$\{step\}">`/, "before the step, on every page");
  assert.match(src("pages/setup.js"), /\(step === S\.STEPS\[0\] \? `<br>\$\{esc\(t\("beta_line"\)\)\}` : ""\)/, "the full sentence only on the first page (Oliver 12.12.)");
});

test("legal's beta sentence, verbatim (12.12.2026)", () => {
  const i = src("i18n.js");
  assert.ok(i.includes('"Beta: bugs are possible. Your collection lives only in this browser. Save it as a file."'));
  assert.ok(i.includes('"Beta: Fehler sind möglich. Deine Sammlung liegt nur in diesem Browser. Sichere sie als Datei."'));
  assert.ok(i.includes('"Beta: bugs are possible. Save your collection as a file."'));
  assert.ok(i.includes('"Beta: Fehler sind möglich. Sichere deine Sammlung als Datei."'));
  assert.doesNotMatch(i, /PLACEHOLDER|PLATZHALTER/);
  // "lives only in this browser" only where it is true: the setup (legal 12.12.) – never at the lasting places
  assert.match(src("pages/setup.js"), /su-beta[^\n]*\n[^\n]*t\("beta_line"\)/);
  assert.doesNotMatch(src("pages/settings.js"), /beta_line/);
  assert.doesNotMatch(src("shell.js"), /beta_line/);
});
