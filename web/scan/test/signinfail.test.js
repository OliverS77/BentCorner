// .144 (lead 10.12., Oliver's finding 4): signing in said „No connection“ for every failure – also for an answer of
// the box (429, 410, 403). Now only a real network failure (no answer, 5xx) is "net"; a wait shows its time; the rest
// „That didn't work“. One case per status.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VaultError } from "../logic/vaultnet.js";
import { failOf, restoreCheck } from "../logic/syncaccount.js";
import { newRescueCode } from "../logic/rescue.js";

const err = (status, body = {}, extra = {}) => Object.assign(new VaultError(status, body, false), extra);

test("failOf: only no answer and 5xx are „net“", () => {
  assert.deepEqual(failOf(err(0, null)), { reason: "net" });
  assert.deepEqual(failOf(err(500)), { reason: "net" });
  assert.deepEqual(failOf(err(502)), { reason: "net" });
  assert.deepEqual(failOf(err(503, { closed: true })), { reason: "net" });
});
test("failOf: 429 is a wait with its time – busy (Retry-After) or key_wait (until)", () => {
  assert.deepEqual(failOf(err(429, {}, { retryAfter: 120 })), { reason: "busy", retryAfter: 120 });
  assert.deepEqual(failOf(err(429, { code_wait: true, until: 1_800_000_000 })), { reason: "key_wait", until: 1_800_000_000 });
});
test("failOf: 410 gone, 403 denied, the rest (400, a local error) error", () => {
  assert.deepEqual(failOf(err(410, { gone: true })), { reason: "gone" });
  assert.deepEqual(failOf(err(403)), { reason: "denied" });
  assert.deepEqual(failOf(err(400)), { reason: "error" });
  assert.deepEqual(failOf(new TypeError("x is undefined")), { reason: "error" });
});
test("restoreCheck: the box's 429 on rescue/get is „busy“ with its time, never „net“", async () => {
  const S = { async backup() { return { docs: [] }; } };
  const net = { async rescueGet() { throw err(429, {}, { retryAfter: 60 }); } };
  assert.deepEqual(await restoreCheck({ S, net, code: newRescueCode() }), { ok: false, reason: "busy", retryAfter: 60 });
  const off = { async rescueGet() { throw err(0, null); } };
  assert.deepEqual(await restoreCheck({ S, net: off, code: newRescueCode() }), { ok: false, reason: "net" });
});
test("the sign-in line: „No connection“ only for net, a wait with the time, otherwise „That didn't work“", () => {
  const U = readFileSync(new URL("../pages/account-ui.js", import.meta.url), "utf8");
  assert.ok(U.includes('const failLine = r => r?.reason === "net" ? a("ac_no_net")'));
  assert.ok(U.includes('? a("ac_wait", { time: hhmm('));
  assert.ok(U.includes('else st.err = failLine(r);'));
  assert.ok(!U.includes('else st.err = a("ac_no_net");'), "the old catch-all is gone");
});
