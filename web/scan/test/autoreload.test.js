// update.js – reloading by itself when a newer worker is in place (0.9.9, lead 14.11.2026): only when the page runs an
// older shell than the worker, never twice for the same worker, never while a module says something would be lost
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { shouldReload, blockReload, blockedBy } from "../update.js";

const base = { ready: true, page: "v28", worker: "v29", marked: null, blocked: [] };

test("one reload when the worker is newer than the page's code – not otherwise", () => {
  assert.equal(shouldReload(base), true);
  assert.equal(shouldReload({ ...base, ready: false }), false, "no new worker");
  assert.equal(shouldReload({ ...base, worker: "v28" }), false, "the page runs the worker's shell already");
  assert.equal(shouldReload({ ...base, page: null }), false, "the page's shell unknown (first visit): never by itself");
  assert.equal(shouldReload({ ...base, worker: "" }), false, "no answer from the worker");
  assert.equal(shouldReload({ ...base, marked: "v29" }), false, "reloaded for this worker once already: never a loop");
  assert.equal(shouldReload({ ...base, marked: "v28" }), true, "an older mark doesn't count");
  assert.equal(shouldReload({ ...base, blocked: ["scan"] }), false, "something would be lost");
});

test("blocks: each module enters its own; one that throws counts as blocked (in doubt: no reload)", () => {
  let on = false;
  blockReload("t-flag", () => on);
  blockReload("t-throws", () => { throw new Error("x"); });
  assert.ok(blockedBy().includes("t-throws"));
  assert.ok(!blockedBy().includes("t-flag"));
  on = true;
  assert.ok(blockedBy().includes("t-flag"));
  blockReload("t-throws", () => false);
  blockReload("t-flag", () => false);
});

test("the modules enter their blocks: camera, signing in, an open wish undo, an unsaved life counter, fields/busy/import", () => {
  const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");
  assert.match(src("app.js"), /blockReload\("scan", \(\) => !!stream\)/);
  assert.match(src("pages/devices.js"), /blockReload\("devices", \(\) => !!addSignin\.busy\)/);   // D: signing in with the account key
  assert.match(src("wishbar.js"), /blockReload\("wish", \(\) => !!st\?\.token && tookIds\(\)\.some\(i => !st\.undone\.has\(i\)\)\)/);
  assert.match(src("pages/life.js"), /blockReload\("life", \(\) => !saved\)/);
  const up = src("update.js");
  for (const n of ["input", "busy", "import"]) assert.match(up, new RegExp(`blockReload\\("${n}"`));
  // the mark survives the reload (localStorage, else sessionStorage) – else no reload at all
  assert.match(up, /if \(!mark\(worker\)\) return false;/);
});
