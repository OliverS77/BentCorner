// A4 (legal 07.11.): the protection code field – the logic's answers map to the page's state, never to an error line;
// the field carries no code (no value, autocomplete off, no form) – ports' T3 checks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardHtml, guardState, GUARD_TEXTS } from "../pages/guardfield.js";
import TEXTS from "../i18n/shared.js";

test("the logic's answers -> need / wrong / wait, anything else -> null", () => {
  assert.deepEqual(guardState({ kind: "need_code" }), { need: "need" });
  assert.deepEqual(guardState({ kind: "code_wrong" }), { need: "wrong" });
  assert.deepEqual(guardState({ kind: "code_wait", retryAfter: 125 }), { need: "wait", wait: 125 });
  assert.deepEqual(guardState({ kind: "code_wait" }), { need: "wait", wait: 1 });
  assert.equal(guardState({ kind: "net" }), null);
  assert.equal(guardState(new Error("offline")), null);
});

test("the field never carries a code and saves no password", () => {
  for (const st of [{ need: "need" }, { need: "wrong" }, { need: "wait", wait: 90 }]) {
    const h = guardHtml(st, "Delete");
    assert.match(h, /type="password" autocomplete="off"/);
    assert.doesNotMatch(h, /value=|data-code|<form/);
    assert.match(h, /data-gf="go" disabled/);   // nothing typed yet: the key is locked (dimmed)
  }
  assert.match(guardHtml({ need: "wait", wait: 90 }), /2 min/);
  assert.match(guardHtml({ need: "wait", wait: 4 }), /4 sec/);   // legal: under a minute in seconds
});

test("every text has its German line", () => {
  // "{Key}": no text but the account key's word (i18n/account.js KEY, filled in per language – D, PC = web)
  for (const s of GUARD_TEXTS) assert.ok(TEXTS[s] || s === "Continue" || s === "{Key}", s);
});

test("the wait line: 59 s in seconds, 60 s is 1 min (lead 07.11.)", () => {
  assert.match(guardHtml({ need: "wait", wait: 59 }), /59 sec/);
  assert.match(guardHtml({ need: "wait", wait: 60 }), /1 min/);
  assert.match(guardHtml({ need: "wait", wait: 61 }), /2 min/);
});
