// Which line a failed call shows (lead 07.11., T3 point 5): "No connection" only for a real network error. A protection
// code answer (need_code / code_wrong / code_wait, also with the old code) shows the A4 field instead – never an error
// line; too many tries, a too weak code, a code that doesn't fit and anything else each have their own line.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { guardState, failKind } from "../pages/guardfield.js";
import { offErrKey } from "../pages/devices.js";
import { failLine } from "../pages/rescue-ui.js";
import { VaultError } from "../logic/vaultnet.js";
import TEXTS from "../i18n/shared.js";

const NO_NET = "No connection – try again later.";

test("protection code answers: the A4 field, no error line", () => {
  for (const kind of ["need_code", "need_old", "code_wrong", "old_wrong", "code_wait"]) {
    assert.ok(guardState({ kind, retryAfter: 4 }), kind);
  }
  assert.deepEqual(guardState({ kind: "code_wait", retryAfter: 4 }), { need: "wait", wait: 4 });   // waitsec's line
  assert.deepEqual(guardState({ kind: "code_wrong" }), { need: "wrong" });
});

test("each error type and its line – Your devices, turning off", () => {
  const cases = [
    [new VaultError(0, null), "dv_off_err"],                      // no answer: the only "no connection"
    [{ kind: "net" }, "dv_off_err"],
    [new VaultError(429, {}), "dv_off_busy"],                     // too many tries, not the code
    [new VaultError(403, {}), "dv_off_other"],                    // denied, but not main_required
    [new VaultError(503, {}), "dv_off_other"],
    [new VaultError(500, {}), "dv_off_other"],
    [new Error("something"), "dv_off_other"],
    [undefined, "dv_off_other"],
  ];
  for (const [e, key] of cases) assert.equal(offErrKey(e), key, String(e?.kind || e?.status || e));
});

test("each error type and its line – Settings → Online backup", () => {
  assert.equal(failLine(new VaultError(0, null)), NO_NET);
  assert.equal(failLine({ kind: "net" }), NO_NET);
  assert.equal(failLine({ reason: "net" }), NO_NET);                                  // restore's {ok: false, reason}
  assert.equal(failLine({ kind: "weak" }), "This code is too easy to guess. Use a longer one or have it generated.");
  assert.equal(failLine({ reason: "nomatch" }), "The code doesn't match.");
  assert.equal(failLine({ reason: "busy" }), "Too many tries – try again in a moment.");
  assert.equal(failLine(new VaultError(429, {})), "Too many tries – try again in a moment.");
  for (const e of [new VaultError(403, {}), new VaultError(507, {}), new Error("x"), undefined]) {
    assert.equal(failLine(e), "That didn't work – try again later.");
  }
});

test("no connection only for kind net", () => {
  for (const k of ["busy", "weak", "nomatch", "denied", "other", "closed", undefined]) assert.notEqual(failKind({ kind: k }), "net");
});

test("the new lines are in German", () => {
  for (const s of ["Too many tries – try again in a moment.", "That didn't work – try again later."]) assert.ok(TEXTS[s], s);
});
