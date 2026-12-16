// Device keys (B5, docs/web/DEVICE-KEYS.md; Gordon's box 84c2b58; PC = web: performance's net/devkeys.py, qtquick
// 297eefda): besides the shared identity every own device has its OWN key pair – Ed25519 to sign, X25519 to open what is
// sealed for it alone. Removing ONE device then works: the new seed is sealed for each remaining device's box key; the
// removed one gets no envelope (/v1/dev/fwd) and cannot read on.
//
// The keys live in their own small database („bc-devkey“) – NOT in the stores the backup file takes, not in the vault,
// not in the rescue envelope. A seed from a backup file alone therefore cannot act as one of the devices.
//
//   mine(kv?)                         this device's keys (made on first use) -> {dev_id, sign_pk, box_pk}
//   attach({net, seed, kv}, payload, msg)   dev_id + sig_dev for a device write (rekey, vault/del, guard … – 403 dev_required)
//   invite({net, seed, kv})           the signed invitation for a joining device (in the sealed pairing payload) | null
//   register({net, seed, kv, invite, main})   /v1/dev/add -> "ok" | {pending: true, until}
//   listing({net, seed}) · decide({net, seed, kv, about, ok, main}) · leave({net, seed, kv})
//   chain(rows, devId)                the device and every device it added (added_by, recursively)
//   sealFor(boxPk, data) · openFwd(sealed, kv) · fetchFwd({net, oldCode, kv}) · moved(newCode, kv) · forget(kv)
// main: the protection code's signer (guard.mainOf(code) – {sign(text)}), only where the code is asked.
import * as Id from "./identity.js";
import { lib } from "./sodium.js";   // one libsodium build for the app (bloat B1)

const utf8 = new TextEncoder();
const b64 = (s, bytes) => s.to_base64(bytes, s.base64_variants.ORIGINAL);
const unb64 = (s, text) => s.from_base64(String(text).replace(/\s+/g, ""), s.base64_variants.ORIGINAL);
const KEY = "devkey";

// the default place: its own IndexedDB (name with the app's prefix – the test build renames it like every "bc-…")
function idb() {
  const open = () => new Promise((ok, bad) => {
    const r = indexedDB.open("bc-devkey", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("k");
    r.onsuccess = () => { r.result.onversionchange = () => r.result.close(); ok(r.result); };   // a delete wants it: let go (L4b)
    r.onerror = () => bad(r.error);
  });
  const run = async (mode, fn) => { const db = await open(); try { return await new Promise((ok, bad) => {
    const tx = db.transaction("k", mode), q = fn(tx.objectStore("k"));
    tx.oncomplete = () => ok(q?.result); tx.onerror = () => bad(tx.error);
  }); } finally { db.close(); } };
  return { get: k => run("readonly", s => s.get(k)), put: (k, v) => run("readwrite", s => s.put(v, k)), del: k => run("readwrite", s => s.delete(k)) };
}
let defaultKv = null;
const kvOf = kv => kv || (defaultKv ??= idb());
export function _setDefault(kv) { defaultKv = kv; }   // tests: another device's keys

// compact JSON with sorted keys (the box hashes the strings as they come; PC: json.dumps(sort_keys, separators))
export function canon(v) {
  if (Array.isArray(v)) return "[" + v.map(canon).join(",") + "]";
  if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(k => JSON.stringify(k) + ":" + canon(v[k])).join(",") + "}";
  return JSON.stringify(v);
}

// review H1-2 (08.11.): the pair is made ONCE – a failed read never makes a new one (it would overwrite the registered
// key: dev_required for good); making it runs under a lock over all tabs („read again – only write if still empty“, like
// seed.js) and side-by-side calls in this tab share the one making
const valid = k => !!(k?.dev_id && k.sign_sk && k.box_sk);
const making = new Map();   // kv -> the running making (this tab)
async function load(kv, create = true) {
  const store = kvOf(kv);
  if (!create) { const k = await store.get(KEY).catch(() => null); return valid(k) ? k : null; }
  const got = await store.get(KEY);   // a read error throws – never a new pair over one that may be there
  if (valid(got)) return got;
  if (making.has(store)) return making.get(store);
  const make = async () => {
    const again = await store.get(KEY);
    if (valid(again)) return again;
    const s = await lib(), rnd = n => crypto.getRandomValues(new Uint8Array(n));
    const k = { dev_id: "d" + Array.from(rnd(8), b => b.toString(16).padStart(2, "0")).join(""),
                sign_sk: b64(s, rnd(32)), box_sk: b64(s, rnd(32)), code: "", pending: "" };
    await store.put(KEY, k);
    return k;
  };
  const locks = globalThis.navigator?.locks;
  const p = (locks ? locks.request("bc-devkey-make", make) : make()).finally(() => making.delete(store));
  making.set(store, p);
  return p;
}
async function update(kv, patch) {
  const k = await load(kv, false);
  if (k) await kvOf(kv).put(KEY, { ...k, ...patch });
}
export async function forget(kv) { await kvOf(kv).del(KEY).catch(() => {}); }   // leaving / removed: the keys go (legal)

export async function mine(kv) {
  const k = await load(kv), s = await lib();
  const sk = s.crypto_sign_seed_keypair(unb64(s, k.sign_sk));
  return { dev_id: k.dev_id, sign_pk: b64(s, sk.publicKey), box_pk: b64(s, s.crypto_scalarmult_base(unb64(s, k.box_sk))) };
}
export async function signDev(text, kv) {
  const k = await load(kv), s = await lib();
  return b64(s, s.crypto_sign_detached(utf8.encode(String(text)), s.crypto_sign_seed_keypair(unb64(s, k.sign_sk)).privateKey));
}
// registered at this address (as far as this device knows)?
export async function registered({ net, seed, kv }) {
  const k = await load(kv, false);
  return !!(k?.code && k.code === await Id.address(seed));
}
export async function attach({ net, seed, kv }, payload, msg) {
  if (await registered({ net, seed, kv })) {
    const k = await load(kv);
    payload.dev_id = k.dev_id;
    payload.sig_dev = await signDev(msg, kv);
  }
  return payload;
}

export async function invite({ net, seed, kv }) {
  if (!(await registered({ net, seed, kv }))) return null;
  const k = await load(kv), code = await Id.address(seed), t = net.t();
  const nonce = b64url(crypto.getRandomValues(new Uint8Array(16)));
  return { by: k.dev_id, nonce, t, sig: await signDev(Id.line("dev_invite", code, k.dev_id, nonce, t), kv) };
}
const b64url = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

// self: the FIRST device of an address enrols itself (by = its own id) – with a code set it brings sig_main too (box
// 4e999ba, 08.12.2026: the seed alone may never enrol where a code is set). Coming with the code (main) to an address
// that has no device yet: the box answers 400 („the first device enrols itself“) -> once more as the first device
export async function register({ net, seed, kv, invite: inv = null, main = null, self = false }) {
  const me = await mine(kv), code = await Id.address(seed), t = net.t();
  const [by, nonce] = inv ? [String(inv.by || ""), String(inv.nonce || "")] : main && !self ? ["", ""] : [me.dev_id, ""];
  const msg = Id.line("dev_add", code, me.dev_id, me.sign_pk, me.box_pk, by, nonce, t);
  const body = { code, dev_id: me.dev_id, sign_pk: me.sign_pk, box_pk: me.box_pk, by, t, sig_id: await Id.sign(seed, msg), sig_dev: await signDev(msg, kv) };
  if (inv) body.invite = inv;
  if (main) body.sig_main = await main.sign(msg);
  let d;
  try { d = await net.post("/v1/dev/add", body); }
  catch (e) {
    if (e?.status === 400 && main && !inv && !self) return register({ net, seed, kv, main, self: true });
    // A3 (box 01e8440): a declined request -> 7 days no new one; the date only from the server
    const until = Math.trunc(Number(e?.body?.cooldown_until) || 0);
    if (e?.status === 429 && until) return { cooldown: true, until };
    throw e;
  }
  if (d?.pending) { await update(kv, { code: "", pending: code }); return { pending: true, until: Math.trunc(Number(d.until) || 0) }; }
  await update(kv, { code, pending: "" });
  return "ok";
}

export async function listing({ net, seed }) {
  const code = await Id.address(seed), t = net.t();
  return net.post("/v1/dev/list", { code, t, sig_id: await Id.sign(seed, Id.line("dev_list", code, t)) });
}
export async function decide({ net, seed, kv, about, ok, main = null }) {
  const code = await Id.address(seed), t = net.t(), o = ok ? 1 : 0;
  const msg = Id.line("dev_decide", code, about, o, t);
  const body = { code, about: String(about), ok: o, t, sig_id: await Id.sign(seed, msg) };
  if (ok && main) body.sig_main = await main.sign(msg);
  return net.post("/v1/dev/decide", await attach({ net, seed, kv }, body, msg));
}
export async function leave({ net, seed, kv }) {
  const k = await load(kv, false);
  if (!k || !(await registered({ net, seed, kv }))) return false;
  const code = await Id.address(seed), t = net.t(), msg = Id.line("dev_leave", code, k.dev_id, t);
  await net.post("/v1/dev/leave", { code, dev_id: k.dev_id, t, sig_id: await Id.sign(seed, msg), sig_dev: await signDev(msg, kv) });
  return true;
}

export function chain(rows, devId) {
  const by = {};
  for (const r of rows || []) if (r.added_by && r.added_by !== r.dev_id) (by[r.added_by] ||= []).push(r.dev_id);
  const out = [], todo = [devId];
  while (todo.length) { const d = todo.shift(); if (out.includes(d)) continue; out.push(d); todo.push(...(by[d] || [])); }
  return out;
}

export async function sealFor(boxPk, data) {
  const s = await lib();
  return b64(s, s.crypto_box_seal(utf8.encode(canon(data)), unb64(s, boxPk)));
}
// D (account key, keyshare.js): what was sealed for this device -> the parsed JSON | null (not for this device, no keys)
export async function openFor(sealed, kv) {
  const k = await load(kv, false);
  if (!k || !sealed) return null;
  try {
    const s = await lib(), sk = unb64(s, k.box_sk);
    return JSON.parse(new TextDecoder().decode(s.crypto_box_seal_open(unb64(s, sealed), s.crypto_scalarmult_base(sk), sk)));
  } catch (e) { return null; }
}
// S6 (08.11., PC = web): only the signed v3 letter - v === 3, old = this device's (old) address, dev = this device,
// the signature by the OLD identity, the new seed's address = code; anything else (the unsigned v2 too) is dropped
export async function openFwd(sealed, kv, oldSeed = null) {
  const k = await load(kv, false);
  if (!k || !sealed || !oldSeed) return null;
  try {
    const s = await lib(), sk = unb64(s, k.box_sk);
    const got = JSON.parse(new TextDecoder().decode(s.crypto_box_seal_open(unb64(s, sealed), s.crypto_scalarmult_base(sk), sk)));
    if (await checkFwd(got, { oldSeed, dev: k.dev_id })) return got;
  } catch (e) { /* not for this device */ }
  return null;
}
export async function checkFwd(got, { oldSeed, dev }) {
  if (!got || got.v !== 3 || typeof got.seed !== "string" || typeof got.sig !== "string" || !Number.isInteger(got.t)) return false;
  if (got.old !== await Id.address(oldSeed) || got.dev !== dev) return false;
  const line = Id.line("fwd3", got.old, got.code, got.dev, got.t, await Id.digest(got.seed));
  if (!(await Id.verify(await Id.signPk(oldSeed), line, got.sig))) return false;
  return (await Id.address(got.seed)) === got.code;
}
// after „remove one“ the old address answers 410 {moved, per_device}: this device's own envelope, opened
// -> {seed, code} | null (removed / not for this device); throws on no connection
export async function fetchFwd({ net, oldCode, kv, oldSeed = null }) {
  const k = await load(kv, false);
  if (!k) return null;
  const t = net.t();
  try {
    const d = await net.post("/v1/dev/fwd", { code: oldCode, dev_id: k.dev_id, t, sig_dev: await signDev(Id.line("dev_fwd", oldCode, k.dev_id, t), kv) });
    return openFwd(d?.fwd, kv, oldSeed);
  } catch (e) {
    if (e?.status === 404 || e?.status === 410) return null;
    throw e;
  }
}
// what this device's sync_join_wait says after register(): waiting {until} | declined until {declined, cooldown_until}
export function joinWait(r) {
  if (r?.cooldown) return { declined: true, cooldown_until: r.until };
  if (r?.pending) return { until: r.until };
  return null;
}
export async function moved(newCode, kv) { await update(kv, { code: newCode, pending: "" }); }
export async function pending(kv) { return (await load(kv, false))?.pending || ""; }
