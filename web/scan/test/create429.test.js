// .148: „Create“ cut off half way (the box's 429 / no connection at one of its calls) – never an account „on“ here
// without the key page: either nothing changed here, or the key page with the key (sync_code_unnoted + the key)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Acc from "../logic/account.js";
import { memStore } from "./fakes.js";
import { readFileSync } from "node:fs";

const fetch0 = globalThis.fetch;
globalThis.fetch = async (u, ...a) => (String(u).startsWith("file:") ? new Response(readFileSync(new URL(String(u)))) : fetch0(u, ...a));

const busy = () => Object.assign(new Error("429"), { status: 429, kind: "busy", retryAfter: 60 });
function server(failAt) {
  const calls = [];
  const hit = n => { calls.push(n); if (n === failAt) throw busy(); };
  return {
    calls,
    async register() { hit("register"); return { ok: true }; },
    async rescuePut() { hit("rescue_put"); return { ok: true }; },
    async rescueDel() { hit("rescue_del"); return { ok: true }; },
    async rescueGet() { throw Object.assign(new Error("404"), { status: 404 }); },
    async del() { hit("vault_del"); return { ok: true }; },
    t: () => 1_794_000_000, guard: null,
    async post(path) { hit(path); return { ok: true }; },
    async get() { hit("vault_get"); return { version: 0, items: [], guard: null, guard_request: null }; },
  };
}
const store = () => ({ on: null, async setSync(v) { this.on = v; return v; } });

for (const at of ["register", "/v1/guard/set", "rescue_put", "vault_get"]) {
  test(`create, 429 at ${at}: nothing half made – no account here, or the key page`, async () => {
    const G = memStore(), net = server(at);
    await G.put("settings", { id: "orbit", level: "full" });
    let r = null, err = null;
    try { r = await Acc.create({ G, S: store(), net }); } catch (e) { err = e; }
    const st = await Acc.state({ G });
    console.log(at, "calls:", net.calls.join(","), "| result:", r ? "code" : err?.kind ?? err?.message, "| state:", st.account, "unnoted:", st.unnoted, "code:", st.code);
    if (st.account === "on") assert.ok(st.unnoted && st.code, "on here → the key page (unnoted + the key)");
  });
}
