// The protection/rescue code is never stored or logged (legal 07.11.: not even locally; lead 07.11. – like
// performance's desktop check): through every way that takes a typed code (confirm, confirmOwn, renewCode with the
// previous code, a "code lost" request and declining it, turnOff with the code, a wrong one) nothing written to the store, to localStorage / sessionStorage,
// to the console or sent to the server contains the code – in any spelling (as typed, normalized, without dashes,
// lower case). Only derived values leave the device (rid, signatures, main_pk). In memory: the code lives in the call;
// rescue.codeKeys keeps the DERIVED keys (not the code) for at most a minute, prepare() the generated code until
// confirm() (then dropped).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as A from "../logic/syncaccount.js";
import { normRescue } from "../logic/rescue.js";
import { memStore } from "./fakes.js";

const fetch0 = globalThis.fetch;   // the word list for the strength check (Node's fetch has no file://)
globalThis.fetch = async (u, ...a) => (String(u).startsWith("file:") ? new Response(readFileSync(new URL(String(u)))) : fetch0(u, ...a));

const seen = [];   // everything that left a function: store writes, storage, console, requests
const note = (where, v) => seen.push([where, JSON.stringify(v ?? null)]);

function recordingStore() {
  const G = memStore(), put = G.put.bind(G);
  G.put = async (coll, doc) => { note("store:" + coll, doc); return put(coll, doc); };
  return G;
}
function storage(name) {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { note(name, [k, v]); m.set(k, String(v)); },
           removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } };
}
function server() {
  let guard = null, salt = null;   // S5: the box keeps the ID's salt with the first code
  const envelopes = new Map(), req = (path, body) => note("net:" + path, body);
  return {
    t: () => 1_794_000_000,
    async register(seed) { req("register", { seed: "(the device's own key)" }); return { ok: true }; },
    async get() { return { version: 0, items: [], guard: guard ? { set: true, salt } : null, guard_request: null }; },
    async post(path, body) {
      req(path, body);
      if (path === "/v1/guard/request") return { ok: true, until: 1_795_209_600 };   // any own device, no code
      if (guard && !body.sig_main) throw Object.assign(new Error("403"), { status: 403, body: { main_required: true } });
      guard = body.main_pk;
      salt = body.salt || salt;
      return { ok: true };
    },
    async rescuePut(seed, rid, data) { req("rescue_put", { rid, data }); envelopes.set(rid, data); return { ok: true }; },
    async rescueGet(rid) { req("rescue_get", { rid }); if (!envelopes.has(rid)) throw Object.assign(new Error("404"), { status: 404 }); return { data: envelopes.get(rid) }; },
    async rescueDel(seed, main) { req("rescue_del", { main: !!main }); return { ok: true }; },
    async del(seed, main) {
      req("vault_del", { main: !!main });
      if (guard && !main) throw Object.assign(new Error("403"), { status: 403, body: { main_required: true } });
      return { ok: true };
    },
  };
}
const spellings = code => {
  const n = normRescue(code), out = new Set([code, n, n.toLowerCase(), code.replace(/[\s-]/g, ""), code.replace(/[\s-]/g, "").toLowerCase()]);
  return [...out].filter(s => s.length >= 8);
};

test("a typed code is never stored, put in localStorage/sessionStorage, logged or sent", async () => {
  globalThis.localStorage = storage("localStorage");
  globalThis.sessionStorage = storage("sessionStorage");
  const logs = ["log", "info", "warn", "error", "debug"].map(k => [k, console[k]]);
  for (const [k] of logs) console[k] = (...a) => note("console." + k, a.map(String));
  const codes = [];
  try {
    const G = recordingStore(), net = server(), S = { async setSync() {} };
    await G.put("settings", { id: "orbit", level: "full" });
    // 1. generated code, confirmed with its last 5
    const { code } = await A.prepare({ G });
    codes.push(code);
    assert.equal(await A.confirm({ G, S, net, last5: normRescue(code).slice(-5) }), true);
    // 2. a new own code: without the previous one (refused), with a wrong one, with the right one
    const own = "Kupfer Möwe tanzt leise über 7 Dächer";
    codes.push(own);
    await assert.rejects(A.renewCode({ G, net, own }), e => e.kind === "need_old");
    await A.renewCode({ G, net, own, old: code });
    // 2b. code lost: a new one requested (key + envelope go up), declined with the current one
    const { code: asked } = await A.prepareRequest({ G });
    codes.push(asked);
    await A.confirmRequest({ G, net, last5: normRescue(asked).slice(-5) });
    await A.declineRequest({ G, net, code: own });
    // 3. deleting: without the code (refused before sending), a wrong one, the right one
    await assert.rejects(A.turnOff({ G, S, net }), e => e.kind === "need_code");
    const wrong = "ein falscher Schutz-Code 4711";
    codes.push(wrong);
    await A.turnOff({ G, S, net, code: wrong });   // the fake server checks only that a key came – fine here
    await A.turnOff({ G, S, net, code: own });
    // 4. restoring with the code on another device
    const G2 = recordingStore();
    await A.seedOf({ net, code: own });
  } finally {
    for (const [k, f] of logs) console[k] = f;
    delete globalThis.localStorage;
    delete globalThis.sessionStorage;
  }
  assert.ok(seen.some(([w]) => w.startsWith("store:")) && seen.some(([w]) => w.startsWith("net:")), "the recorder saw the calls");
  // Koppeln neu (legal 08.12.) / D 1a (legal 09.12.): the account key is KEPT on this device – in its device-only
  // settings (never synced, never in a file: backupplan.deviceOnly), also as the mark before guard/set. Nowhere else.
  const { deviceOnly } = await import("../logic/backupplan.js");
  const onDevice = ([w, v]) => w === "store:settings" && deviceOnly({ g: "*", c: "settings", _k: JSON.parse(v)?.id });
  for (const c of codes) {
    for (const s of spellings(c)) {
      const hit = seen.find(e => !onDevice(e) && e[1].includes(JSON.stringify(s).slice(1, -1)));
      assert.equal(hit, undefined, `the code (${s.slice(0, 3)}…) turned up in ${hit?.[0]}`);
    }
  }
});
