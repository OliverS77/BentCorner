// Sync W2: the vault client – the requests of the server's /v1/register and /v1/vault/* (box.py, Gordon's sync-server;
// docs/web/PAIRING.md §4, limits SYNC-PLAN §5). Only transport: what the encrypted data holds is the sync's business
// (logic/sync.js). No DOM, no storage; fetch and the clock come in from outside (tests, the lab against a local box.py).
//
//   base      logic/buildflags.js SYNC_BASE (the test version: Gordon's test instance, same origin – the gate cookie
//             comes along; the big 0.9.7: the real server). Empty = the sync is off in this version: no client at all.
//             Requests go to base + "/v1/…".
//   t         seconds, the server checks ±SKEW: our clock corrected by the server's time (the answer's "now", else
//             the HTTP Date header) – SYNC-PLAN §3 "Uhrzeit"; the sync's HLC reads serverNow() too
//   put       "add": one part, at most PART raw bytes; "snap": split into ≤ PARTS parts with one sid (the server joins
//             the base64 TEXT in part order, answers {"waiting": n} until the last one)
//   errors    VaultError with .status and .kind: "conflict" (409, .body.version), "compact" (413, the vault is full),
//             "toobig" (413 otherwise), "busy" (429), "key_wait" (429 code_wait: a new account key at most once an hour –
//             .until = box time in s, .retryAfter s; never „busy“, lead 09.12.), "closed" (503, emergency switch – fetching still works),
//             "full" (507, the server's disk), "moved" (410), "denied" (403), "bad" (400), "net" (no answer), "other",
//             "gate" (403 of the test instance: its access code – the cookie bc_gate – is missing). ONLY the test version
//             (SYNC_TEST, lead 07.11.): in the live build a 403 stays "denied", the access-code field never shows
import * as Id from "./identity.js";
import { SYNC_BASE, SYNC_TEST } from "./buildflags.js";
import { check as gate } from "./boxgate.js";

export const PART = 1024 * 1024;                 // raw bytes per part (box.py VAULT_PART)
export const PARTS = 20;
export const REREGISTER = 15 * 60_000;            // at most this often a new registration after "unknown"                         // parts of one snap (VAULT_PARTS, sync-server 956e5a5)
const CHUNK = Math.floor(PART / 3) * 4;          // base64 characters that decode to at most PART bytes

export class VaultError extends Error {
  constructor(status, body, test = SYNC_TEST) {
    const kind = status === 0 ? "net" : status === 409 ? "conflict" : status === 413 ? (body?.compact ? "compact" : "toobig")
      : status === 429 ? (body?.code_wait ? "key_wait" : "busy") : status === 503 ? "closed" : status === 507 ? "full" : status === 410 ? "moved"
      : status === 403 ? (test === true && /Zugangscode fehlt/.test(String(body?.error || "")) ? "gate" : "denied") : status === 400 ? "bad" : "other";
    super(body?.error || `vault ${status || "unreachable"}`);
    Object.assign(this, { status, body: body || {}, kind }, kind === "key_wait" ? { until: Number(body.until) || 0 } : {});
  }
}

// raw bytes of a base64 text (as the server counts them)
export const rawSize = b64 => Math.floor(b64.length * 3 / 4) - (b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0);
// a snap's base64 text in parts of at most PART raw bytes (cut on 4-character boundaries)
export function split(b64) {
  const out = [];
  for (let i = 0; i < b64.length; i += CHUNK) out.push(b64.slice(i, i + CHUNK));
  return out.length ? out : [""];
}
const newSid = () => (crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, "0")).join("")).replace(/[^A-Za-z0-9_:-]/g, "").slice(0, 40);

// the test instance's access code typed in again (lead 07.11., PC = web: the cookie gone, e.g. cleared site data): the
// same request as the browser's code.html – /v1/gate on this origin answers with the cookie bc_gate (HttpOnly, path
// /testapp/). The code goes only into this one request – never stored, never logged. -> "ok" | "wrong" | "busy" | "net"
export async function gateLogin(code, { f = (...a) => globalThis.fetch(...a), url = "/v1/gate", test = SYNC_TEST } = {}) {
  if (test !== true) return "net";   // the live build: no access code, nothing sent
  let r;
  try {
    r = await f(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: String(code || "").trim() }),
                       credentials: "same-origin", cache: "no-store" });
  } catch (e) { return "net"; }
  return r.status === 200 ? "ok" : r.status === 429 ? "busy" : r.status === 403 ? "wrong" : "net";
}

export function vaultClient({ base = SYNC_BASE, fetch: f = (...a) => globalThis.fetch(...a), now = () => Date.now(), test = SYNC_TEST } = {}) {
  if (!base) throw new VaultError(0, { error: "sync is off in this version" });   // never a request without a server
  let skew = 0;   // server time - our time (ms), from the last answer
  const serverNow = () => now() + skew;
  const t = () => Math.trunc(serverNow() / 1000);

  async function post(path, body) {
    await gate(path);   // logic/boxgate.js: outside Full Orbit / without the age answer nothing is sent (GateError, kind „orbit“)
    let r;
    try {
      r = await f(base + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
                                credentials: "same-origin", cache: "no-store" });
    } catch (e) {
      throw new VaultError(0, null);
    }
    let j = null;
    try { j = await r.json(); } catch (e) { /* no JSON */ }
    const srv = Number.isFinite(j?.now) ? j.now * 1000 : Date.parse(r.headers?.get?.("Date") || "");
    if (Number.isFinite(srv)) skew = srv - now();
    if (r.status < 200 || r.status > 299) {   // 2xx = ok (B5: 202 = a join request taken)
      const e = new VaultError(r.status, j, test);
      e.retryAfter = Math.max(0, Math.trunc(Number(r.headers?.get?.("Retry-After")) || Number(j?.retry_after) || 0));   // the server asks to wait (s)
      throw e;
    }
    return j || {};
  }

  // B5 (box 84c2b58): with a device registry a device write needs this device's own signature too (dev_id + sig_dev over
  // the same line – logic/devkeys.js; before this device is registered nothing is added, the box doesn't ask then)
  const devSigned = async (seed, body, msg) => (await import("./devkeys.js")).attach({ net: { t }, seed }, body, msg);
  // the address and key of a seed (cached: Ed25519 + SHA-256 once per seed)
  let me = null;
  async function who(seed) {
    if (me?.seed !== seed) { const pk = await Id.signPk(seed); me = { seed, pk, code: await Id.addressOfKey(pk) }; }
    return me;
  }

  const c = {
    serverNow,
    // the plain transport (server time + POST) for the signed calls of other modules on the same server – guard.js
    // (the protection code) and forget.js take it like the mailbox's client
    t,
    post,
    async address(seed) { return (await who(seed)).code; },
    // the address on the server (again is fine: the server ignores a known one)
    async register(seed) {
      const { pk, code } = await who(seed), tt = t();
      return post("/v1/register", { code, sign_pk: pk, t: tt, sig: await Id.sign(seed, Id.line("register", code, tt)) });
    },
    // the minute question (logic/pollrun.js, box 7c3bbb7): only counters, no content ->
    // {vault_version, box_n, now, guard, guard_request, deleted?, every?, closed?}
    // 0.9.15: an enrolled device signs too; a box with VAULT_NEED_DEV answers others only with the device + guard
    // fields and dev_required: true (no vault_version, no box_n) – the same as the PC (net/poll.py)
    async poll(seed) {
      const { code } = await who(seed), tt = t(), msg = Id.line("poll", code, tt);
      return post("/v1/poll", await devSigned(seed, { code, t: tt, sig: await Id.sign(seed, msg) }, msg));
    },
    // -> {version, snap, size, max, items: [{seq, kind, data, t}], every?, closed?, rescued_at}
    // 0.9.15: an enrolled device signs too – a box with VAULT_NEED_DEV hands the vault only to enrolled devices
    // (403 dev_required otherwise: the sync asks to join first, as for vault/put)
    async get(seed, since = 0) {
      const { code } = await who(seed), tt = t(), s = Math.trunc(since) || 0, msg = Id.line("vault_get", code, s, tt);
      return post("/v1/vault/get", await devSigned(seed, { code, since: s, t: tt, sig: await Id.sign(seed, msg) }, msg));
    },
    // kind "add" | "snap", base = the version we hold, data = base64 text -> the last answer {ok, version, size, max}
    async put(seed, kind, base, data) {
      const { code } = await who(seed);
      if (kind === "add" && rawSize(data) > PART) throw new VaultError(413, { error: "add too big – split it" });
      const parts = kind === "snap" ? split(data) : [data];
      if (parts.length > PARTS) throw new VaultError(413, { error: "snap too big" });
      const sid = parts.length > 1 ? newSid() : "";
      let out = null;
      for (let i = 0; i < parts.length; i++) {
        const tt = t(), dg = await Id.digest(parts[i]);
        const msg = Id.line("vault_put", code, kind, base, sid, i, parts.length, dg, tt);
        const body = { code, kind, base, data: parts[i], t: tt, sig: await Id.sign(seed, msg) };
        if (parts.length > 1) Object.assign(body, { sid, part: i, parts: parts.length });
        out = await post("/v1/vault/put", await devSigned(seed, body, msg));   // box 4110f5a
      }
      return out;
    },
    // main: the protection code's key (guard.mainOf) – with a code set the server deletes only with it (box.py
    // faf6385, lead/legal 07.11.: sig_main over the same line; without it 403 {main_required})
    async del(seed, main = null) {
      const { code } = await who(seed), tt = t(), msg = Id.line("vault_del", code, tt);
      const body = { code, t: tt, sig: await Id.sign(seed, msg) };
      if (main) body.sig_main = await main.sign(msg);
      return post("/v1/vault/del", await devSigned(seed, body, msg));
    },
    // the rescue envelope (SYNC-PLAN §2, logic/rescue.js seals it): one per address, replaces the old one
    // with a protection code set the server wants the line signed with it too (main; Gordon 07.11.)
    // ifT (box fcb433d, 08.12.2026): the guard.t read before (0 = no code) – changed in between -> 409 guard_changed
    async rescuePut(seed, rid, data, main = null, ifT = null) {
      const { code } = await who(seed), tt = t(), msg = Id.line("rescue_put", code, rid, await Id.digest(data), tt);
      const body = { code, rid, data, t: tt, sig: await Id.sign(seed, msg) };
      if (ifT != null) body.if_t = ifT;
      if (main) body.sig_main = await main.sign(msg);
      return post("/v1/rescue/put", await devSigned(seed, body, msg));   // box 4110f5a: a seed from a ZIP alone can't replace it
    },
    async rescueDel(seed, main = null) {
      const { code } = await who(seed), tt = t(), msg = Id.line("rescue_del", code, tt);
      const body = { code, t: tt, sig: await Id.sign(seed, msg) };
      if (main) body.sig_main = await main.sign(msg);
      return post("/v1/rescue/del", await devSigned(seed, body, msg));
    },
    // without a device, only the code's rid -> {data}; unknown -> 404 (the page says only "Code doesn't match")
    async rescueGet(rid) { return post("/v1/rescue/get", { rid }); },
  };
  // The server doesn't know the address (any more): 403 {"unknown"} – removed after a year unused, or the test
  // instance emptied. Then register once and try the request again – at most every REREGISTER ms, never a loop
  // (performance's net/vault.py does the same, 06.11.2026).
  let reregistered = -Infinity;
  for (const name of ["get", "put", "del", "rescuePut", "rescueDel", "poll"]) {
    const call = c[name];
    c[name] = async (seed, ...rest) => {
      try { return await call(seed, ...rest); }
      catch (e) {
        if (!(e instanceof VaultError && e.status === 403 && e.body?.unknown) || now() - reregistered < REREGISTER) throw e;
        reregistered = now();
        await c.register(seed);
        return call(seed, ...rest);
      }
    };
  }
  return c;
}
