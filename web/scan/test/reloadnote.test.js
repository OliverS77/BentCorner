// The note "same card as before reloading" (lead 25.11.2026): only SCAN°'s first own count after the start, only the
// same print in the same language, only while the list is as it was loaded. The card is counted either way.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as RN from "../logic/reloadnote.js";

const A = { id: "a", lang: "en", added: 11 }, A2 = { id: "a", lang: "en", added: 12 };

test("the same print right after the start: the note", () => {
  assert.equal(RN.start(A).first(A, A2), true);
});

test("only once – the second count is a count like any other", () => {
  const n = RN.start(A);
  assert.equal(n.first(A, A2), true);
  assert.equal(n.first(A2, { id: "a", lang: "en", added: 13 }), false);
  const m = RN.start(A);
  assert.equal(m.first(A, { id: "b", lang: "en", added: 12 }), false);
  assert.equal(m.first(A, A2), false);   // the first count was another card: no note later either
});

test("another print or another language: no note", () => {
  assert.equal(RN.start(A).first(A, { id: "b", lang: "en", added: 12 }), false);
  assert.equal(RN.start(A).first(A, { id: "a", lang: "ja", added: 12 }), false);
  assert.equal(RN.start({ id: "a", added: 11 }).first({ id: "a", added: 11 }, { id: "a", lang: "", added: 12 }), true);
});

test("a new log started after the reload (the list is empty now): the note all the same", () => {
  assert.equal(RN.start(A).first(null, A2), true);
  assert.equal(RN.start(A).first(null, { id: "b", lang: "en", added: 12 }), false);
});

test("nothing in the list at the start, or a list changed since: no note", () => {
  assert.equal(RN.start(null).first(null, A2), false);
  assert.equal(RN.start(undefined).first(A, A2), false);
  assert.equal(RN.start(A).first({ id: "a", lang: "en", added: 20 }, { id: "a", lang: "en", added: 21 }), false);   // counted by hand in between
  assert.equal(RN.start(A).first(A, null), false);
});

test("wired: the page starts the note with the loaded list, asks at SCAN°'s own count, the file is in the offline list", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.match(app, /reloadNote = ReloadNote\.start\(/);
  assert.match(app, /reloadNote\.first\(/);
  assert.match(app, /t\("same_reload"\)/);
  assert.match(readFileSync(new URL("../sw.js", import.meta.url), "utf8"), /"\.\/logic\/reloadnote\.js"/);
  const i18n = readFileSync(new URL("../i18n.js", import.meta.url), "utf8");
  assert.match(i18n, /same_reload: \["Same card as before reloading", "Dieselbe Karte wie vor dem Neuladen"\]/);
});
