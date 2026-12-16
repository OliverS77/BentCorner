// Pairing (Koppeln) and the vault key – 1:1 port of the desktop's net/pairing.py (docs/web/PAIRING.md v2, SYNC-PLAN §1),
// checked against docs/web/pairing-vectors.json (test/pairing.fixture.json). Sync W1 (lead 03.11.): no DOM, no network,
// no storage and not wired into any page – the caller (W2/W4) sends pid + sealed and shows the code.
//
// - code: 10 characters of ALPHABET, shown as "XXXXX XXXXX" (library 13.11.: a space, was a dash); typed with dash/spaces/small letters as you like
//   (the transport is the 3D sphere, SYNC-PLAN: the picture bytes below are what it carries)
// - slow = Argon2id(norm code as ASCII, salt "bentcorner-pair2", ops 2, mem 64 MiB, 32 bytes)
//   pid = keyed BLAKE2b-128(key = slow, "bentcorner-pair-id-v2") as 32 hex · key = keyed BLAKE2b-256(key = slow, "bentcorner-pair-v2")
// - sealed = base64(nonce(24) + secretbox(payload JSON: sorted keys, no spaces)) – payload {v: 1, code, seed, extra?}
// - vault: key = keyed BLAKE2b-256(key = seed, "bentcorner-vault-v1"), items sealed the same way
// Errors: an Error with .code – "format" (not a code), "picture" (not a Bent°Corner picture code or a newer version),
// "size" (payload too big), "decrypt" (wrong code / damaged), "payload" (not pairing data), "address" (seed ≠ address).

import { address } from "./identity.js";
import { lib } from "./sodium.js";   // one libsodium build for the app (bloat B1)

export const VERSION = 2;
export const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";   // no 0 O 1 I L
export const CODE_LEN = 10;
export const MAX_PAYLOAD = 48 * 1024;
const SALT = "bentcorner-pair2", KEY_INFO = "bentcorner-pair-v2", ID_INFO = "bentcorner-pair-id-v2", VAULT_INFO = "bentcorner-vault-v1";
const OPS = 2, MEM = 64 * 1024 * 1024;   // libsodium OPSLIMIT/MEMLIMIT_INTERACTIVE – fixed per version
// the "sumo" build: only it has crypto_pwhash (Argon2id) – loaded only when pairing, never at start (tools/vendor_sodium.py --sumo)

function fail(code, message) { const e = new Error(message); e.code = code; return e; }
const ascii = s => new TextEncoder().encode(s);
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

// Python's json.dumps(sort_keys=True, separators=(",", ":"), ensure_ascii=False)
export function canon(v) {
  if (Array.isArray(v)) return `[${v.map(canon).join(",")}]`;
  if (v && typeof v === "object") return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}`;
  return JSON.stringify(v);
}

export function newCode() {
  let c = "";
  while (c.length < CODE_LEN) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && c.length < CODE_LEN) c += ALPHABET[b % 31];
  return c.slice(0, 5) + " " + c.slice(5);
}

export function normCode(code) {
  const c = String(code ?? "").toUpperCase().replace(/\s+/g, "").replaceAll("-", "");
  if (c.length !== CODE_LEN || [...c].some(ch => !ALPHABET.includes(ch))) throw fail("format", "the code has 10 characters (letters and digits)");
  return c;
}

// what the sphere carries: VERSION + the code as a number (31^10 < 2^56: 7 bytes, big-endian)
export function pictureBytes(code) {
  let n = 0n;
  for (const ch of normCode(code)) n = n * 31n + BigInt(ALPHABET.indexOf(ch));
  const out = new Uint8Array(8);
  out[0] = VERSION;
  for (let i = 7; i >= 1; i--) { out[i] = Number(n & 0xffn); n >>= 8n; }
  return out;
}

export function codeOfPicture(data) {
  const d = Uint8Array.from(data);
  if (d.length !== 8 || d[0] !== VERSION) throw fail("picture", "not a Bent°Corner pairing code (or from a newer version)");
  let n = 0n;
  for (let i = 1; i < 8; i++) n = (n << 8n) | BigInt(d[i]);
  if (n >= 31n ** BigInt(CODE_LEN)) throw fail("picture", "damaged pairing code");
  let out = "";
  for (let i = 0; i < CODE_LEN; i++) { out = ALPHABET[Number(n % 31n)] + out; n /= 31n; }
  return out.slice(0, 5) + " " + out.slice(5);
}

// the Argon2id step – the expensive part (measured on phones: labs/web-argon2)
export async function slow(code) {
  const s = await lib();
  return s.crypto_pwhash(32, ascii(normCode(code)), ascii(SALT), OPS, MEM, s.crypto_pwhash_ALG_ARGON2ID13);
}

// -> {pid, key} with one Argon2id run (slow may be passed in when it is already known)
export async function slot(code, slowBytes = null) {
  const s = await lib(), k = slowBytes || await slow(code);
  return { pid: hex(s.crypto_generichash(16, ascii(ID_INFO), k)), key: s.crypto_generichash(32, ascii(KEY_INFO), k) };
}

async function sealWith(key, obj, nonceB64, limit = 0) {
  const s = await lib();
  const raw = ascii(canon(obj));
  if (limit && raw.length > limit) throw fail("size", "too much to pair at once");
  const nonce = nonceB64 ? s.from_base64(nonceB64, s.base64_variants.ORIGINAL) : crypto.getRandomValues(new Uint8Array(s.crypto_secretbox_NONCEBYTES));
  const box = s.crypto_secretbox_easy(raw, nonce, key);
  const all = new Uint8Array(nonce.length + box.length);
  all.set(nonce); all.set(box, nonce.length);
  return s.to_base64(all, s.base64_variants.ORIGINAL);
}
async function openWith(key, data) {
  const s = await lib(), n = s.crypto_secretbox_NONCEBYTES;
  const all = s.from_base64(String(data).replace(/\s+/g, ""), s.base64_variants.ORIGINAL);
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(s.crypto_secretbox_open_easy(all.subarray(n), all.subarray(0, n), key)));
}

// what the old device sends: {v: 1, code: address, seed, extra?}
export async function payloadOf(seedB64, extra = null) {
  const out = { v: 1, code: await address(seedB64), seed: seedB64 };
  if (extra) out.extra = extra;
  return out;
}

// payload -> sealed text for /v1/pair/put (nonceB64 only for tests)
export async function seal(code, payload, nonceB64 = null, key = null) {
  return sealWith(key || (await slot(code)).key, payload, nonceB64, MAX_PAYLOAD);
}

// sealed text from /v1/pair/get -> payload, checked (the server has deleted it already: on an error, pair again)
export async function openSealed(code, data, key = null) {
  let p;
  try { p = await openWith(key || (await slot(code)).key, data); }
  catch { throw fail("decrypt", "wrong code or damaged data"); }
  if (!p || typeof p !== "object" || Array.isArray(p) || p.v !== 1 || !p.seed) throw fail("payload", "unknown pairing data");
  let mine = null;
  try { mine = await address(p.seed); } catch { mine = null; }
  if (!mine || mine !== p.code) throw fail("address", "identity does not match its address");
  return p;
}

// ---------- the vault (/v1/vault): a key only the identity's devices have ----------
export async function vaultKey(seedB64) {
  const s = await lib();
  return s.crypto_generichash(32, ascii(VAULT_INFO), s.from_base64(seedB64, s.base64_variants.ORIGINAL));
}
export async function vaultSeal(seedB64, obj, nonceB64 = null) { return sealWith(await vaultKey(seedB64), obj, nonceB64); }
export async function vaultOpen(seedB64, data) {
  try { return await openWith(await vaultKey(seedB64), data); }
  catch { throw fail("decrypt", "vault item not readable with this identity"); }
}
// bytes in/out (pairing.vault_seal_bytes/vault_open_bytes): the sync packages (logic/syncpack.js pack = zlib of the
// canonical JSON) – base64(nonce(24) + crypto_secretbox)
export async function vaultSealBytes(seedB64, raw, nonceB64 = null) {
  const s = await lib(), key = await vaultKey(seedB64);
  const nonce = nonceB64 ? s.from_base64(nonceB64, s.base64_variants.ORIGINAL) : crypto.getRandomValues(new Uint8Array(s.crypto_secretbox_NONCEBYTES));
  const box = s.crypto_secretbox_easy(raw, nonce, key);
  const all = new Uint8Array(nonce.length + box.length);
  all.set(nonce); all.set(box, nonce.length);
  return s.to_base64(all, s.base64_variants.ORIGINAL);
}
export async function vaultOpenBytes(seedB64, data) {
  const s = await lib(), key = await vaultKey(seedB64), n = s.crypto_secretbox_NONCEBYTES;
  try {
    const all = s.from_base64(String(data).replace(/\s+/g, ""), s.base64_variants.ORIGINAL);
    return s.crypto_secretbox_open_easy(all.subarray(n), all.subarray(0, n), key);
  } catch { throw fail("decrypt", "vault item not readable with this identity"); }
}
