// z17 (16.12.2026, from z2): a module that didn't load once (a dead spot on the phone) failed for good in that page – the
// page stayed empty without a word (shell.js dropped the error inside the page change). Now a quiet line at the top with
// „Reload“ (logic/loadfail.js), no pop-up – from the page change, the transition and any later import.
//     node --test --test-force-exit web/scan/test/loadfail.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isLoadFail, loadFailLine } from "../logic/loadfail.js";
import { esc } from "../i18n.js";

const read = f => readFileSync(new URL(`../${f}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("a module that didn't load – in every browser's wording; other errors are not", () => {
  for (const m of ["Failed to fetch dynamically imported module: http://localhost/testapp/pages/setup.js",   // Chrome, Edge
                   "error loading dynamically imported module: http://x/pages/devices.js",                   // Firefox
                   "Importing a module script failed.",                                                       // Safari
                   "Failed to load module script: Expected a JavaScript module script"]) {
    assert.equal(isLoadFail(new TypeError(m)), true, m);
  }
  for (const e of [new Error("x is not a function"), new TypeError("Failed to fetch"), { name: "AbortError", message: "Transition was skipped" }, null, undefined]) {
    assert.equal(isLoadFail(e), false, String(e?.message));
  }
});

function fakeDoc() {
  const els = new Map(), body = [];
  const mk = () => {
    const btn = { clicks: [], addEventListener(ev, fn) { this.clicks.push(fn); } };
    const el = { hidden: true, attrs: {}, html: "", setAttribute(k, v) { this.attrs[k] = v; },
      set innerHTML(h) { this.html = h; btn.clicks = []; }, get innerHTML() { return this.html; },
      querySelector: s => (s === "button" ? btn : null), btn, offsetHeight: 61 };
    return el;
  };
  const cls = new Set(), vars = {};
  return { body: { append(el) { body.push(el); els.set(el.id, el); }, classList: { add: c => cls.add(c) },
    style: { setProperty: (k, v) => { vars[k] = v; } } }, bodyKids: body, cls, vars,
    getElementById: id => els.get(id) || null, createElement: () => mk() };
}
const T = { load_part_failed: "Part of the app didn't load – check the connection, then reload.", db_reload: "Reload" };

test("the line: once, in the flow under the game bar, the text and „Reload“ beside it, its key reloads; no pop-up", () => {
  const doc = fakeDoc(), t = k => T[k];
  let reloads = 0;
  const el = loadFailLine(doc, t, esc, () => { reloads++; });
  assert.equal(el.id, "load-fail");
  assert.equal(el.hidden, false);
  assert.equal(el.attrs.role, "status", "a quiet status line, not an alert");
  assert.equal(el.className, "loadfail", "its own band – not the floating strip (agestrip/dbwait)");
  assert.ok(doc.cls.has("loadfail-on"), "the screens move down (ui.css body.loadfail-on)");
  assert.equal(doc.vars["--lf"], "61px", "by the band's height");
  assert.match(el.innerHTML, /Part of the app didn&#39;t load|Part of the app didn't load/);
  assert.match(el.innerHTML, /<button type="button" class="dbwait-go">Reload<\/button>/);
  el.btn.clicks.forEach(f => f());
  assert.equal(reloads, 1);
  loadFailLine(doc, t, esc, () => { reloads++; });   // a second failure: still one line
  assert.equal(doc.bodyKids.length, 1);
});

test("the shell: the page change, the transition and later imports all lead to the line", () => {
  const s = read("shell.js");
  assert.match(s, /import \{ isLoadFail, loadFailLine \} from "\.\/logic\/loadfail\.js";/);
  assert.match(s, /function loadFailed\(e\) \{\n\s*if \(!isLoadFail\(e\)\) return false;[\s\S]{0,160}loadFailLine\(document, t, esc\);/);
  assert.match(s, /startRouter\(routeSafe, fallback\);/);
  assert.match(s, /const routeSafe = r => route\(r\)\.catch\(e => \{ if \(!loadFailed\(e\)\) throw e; \}\);/);
  assert.match(s, /vt\.updateCallbackDone\.catch\(e => \{ loadFailed\(e\); \}\)/, "inside a view transition the error was dropped");
  assert.match(s, /addEventListener\("unhandledrejection", e => \{ loadFailed\(e\.reason\); \}\);/);
});

test("ui.css: the band lies in the flow – the screens start below it, no shadow, no rounded floating card", () => {
  const c = read("ui.css"), band = c.slice(c.indexOf(".loadfail {"), c.indexOf("body.loadfail-on"));
  assert.match(c, /body\.loadfail-on \{ --tabs: calc\(var\(--safe-t\) \+ var\(--gbar\) \+ var\(--lf, 0px\)\); \}/);
  assert.match(band, /top: calc\(var\(--safe-t\) \+ var\(--gbar\)\)/);
  assert.doesNotMatch(band, /box-shadow|border-radius/);
});

test("the text in English and German, and the module in the offline shell (sw.js)", () => {
  const src = read("i18n.js");
  const m = src.match(/load_part_failed: \["([^"]+)", "([^"]+)"\]/);
  assert.ok(m, "load_part_failed in i18n.js");
  assert.ok(m[1].includes("reload") && m[2].includes("neu laden"));
  assert.ok(!/KI|AI\b/.test(m[1] + m[2]));
  assert.match(read("sw.js"), /"\.\/logic\/loadfail\.js"/, "a start file: in SHELL_FILES (works offline)");
});
