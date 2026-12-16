// Your devices – „Gerät entfernen“ (legal A8) and the „code lost“ notice (legal A5 without a device name, 07.11.):
// the lines when removing fails (the code answers are the A4 field), the server's date in local time with the time,
// and the asking device knows the request is its own (its line instead of the notice).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { rmErrKey } from "../pages/devices.js";
import * as RQ from "../pages/reqnote.js";
import { VaultError } from "../logic/vaultnet.js";
import * as A from "../logic/syncaccount.js";
import { normRescue } from "../logic/rescue.js";
import { memStore } from "./fakes.js";
import T from "../i18n/devices.js";

test("removing failed: no connection / too many tries / anything else – each its own line; nothing says „deleted“", () => {
  assert.equal(rmErrKey(new VaultError(0, null)), "dv_err_net");
  assert.equal(rmErrKey({ kind: "net" }), "dv_err_net");
  assert.equal(rmErrKey(new VaultError(429, {})), "dv_err_busy");   // e.g. once a day too often (rekey)
  assert.equal(rmErrKey(new VaultError(410, {})), "dv_rm_other");
  assert.equal(rmErrKey(new Error("x")), "dv_rm_other");
  for (const k of ["dv_rm_busy", "dv_rm_done", "dv_rm_other", "dv_req_other", "dv_req_mine", "dv_req_decline", "dv_picked"]) {
    assert.ok(T[k]?.[0] && T[k]?.[1], k);
  }
  assert.ok(T.dv_req_other[1].includes("mit ✕ in der Liste deiner Geräte") && T.dv_req_other[1].includes("{when}"), "legal: decline AND remove; the server's time");
});

test("the notice (reqnote.js): another device's request with the server's date (library's fmtWhen), the own line, nothing without", async () => {
  const G = memStore(), until = Math.floor(new Date(2026, 10, 8, 14, 5).getTime() / 1000);
  assert.equal(await RQ.noteHtml(G), "", "no request: nothing");
  await G.put("settings", { id: "sync_guard", v: { set: true, request: { since: until - 600, until, n: 1 } } });
  const h = await RQ.noteHtml(G);
  assert.match(h, /class="dv-req"/);
  assert.ok(h.includes("8.11., 14:05") || h.includes("8 Nov, 14:05"), h);
  assert.match(h, /data-rq="decline"/);
  assert.ok(!(await RQ.noteHtml(G, { guard: { need: "need" } })).includes('data-rq="decline"'), "the field instead of the key");
  assert.match(await RQ.noteHtml(G, { guard: { need: "need" } }, { here: false }), /data-rq="decline"/, "elsewhere only the key");
  await G.put("settings", { id: "sync_guard_mine", v: { until } });
  assert.ok(!(await RQ.noteHtml(G)).includes("data-rq"), "the asking device: its own line, no decline");
  assert.equal(await RQ.noteHtml(G, {}, { here: false }), "", "Settings shows library's own line there");
});

test("the asking device marks the request as its own (sync_guard_mine = the server's until)", async () => {
  const G = memStore();
  await G.put("settings", { id: "orbit", level: "full" });
  let guard = null;
  const net = {
    t: () => 1_794_000_000,
    async register() { return { ok: true }; },
    async post(path, body) { if (path === "/v1/guard/set") guard = body.main_pk; return path === "/v1/guard/request" ? { ok: true, until: 1_794_000_600 } : { ok: true }; },
    async get() { return { version: 0, items: [], guard: guard ? { set: true } : null, guard_request: guard ? { since: 1_794_000_000, until: 1_794_000_600, n: 1 } : null }; },
    async rescuePut() { return { ok: true }; },
  };
  const { code } = await A.prepare({ G });
  await A.confirm({ G, S: { async setSync() {} }, net, last5: normRescue(code).slice(-5) });
  const { code: asked } = await A.prepareRequest({ G });
  assert.deepEqual(await A.confirmRequest({ G, net, last5: normRescue(asked).slice(-5) }), { until: 1_794_000_600 });
  assert.deepEqual((await G.get("settings", "sync_guard_mine")).v, { until: 1_794_000_600 });
  assert.equal((await G.get("settings", "sync_guard")).v.request.until, 1_794_000_600, "from the server's vault/get");
});
