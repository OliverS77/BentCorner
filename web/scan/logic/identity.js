// Identity and signatures – 1:1 port of the desktop's net/identity.py (checked against its vectors,
// test/identity.fixture.json = docs/web/identity-vectors.json). No DOM, no network, no storage: the relay client
// (legal) builds its requests from line() + sign() and keeps the seed itself.
//
// - identity: a 32-byte seed (base64) -> Ed25519 signing key; address = SHA-256(public key) hex, first 16, upper case;
//   the encryption key pair (Curve25519) is derived from the same key – it never leaves this module
// - request signatures: Ed25519 over a "|"-joined line (UTF-8), e.g. "send|FROM|TO|<digest of data>|t" – data hashed
//   as its base64 TEXT, never the decoded bytes
// - parcel (mailbox): envelope JSON (compact) -> zlib -> signed (signature + message) -> sealed box for the
//   recipient -> base64. Opening checks size, signature and that "from" is the address of the sender's key
// - board (posted lists/binders): JSON -> zlib -> secretbox with a random key (nonce + box) -> base64
//
// Everything in and out is base64 text (standard alphabet, padding) or JSON values – no Uint8Array outside. All
// functions are async except line(). parcelOpen/boardOpen throw an Error with .code: "size" (too big, also unpacked),
// "decrypt" (not readable with this key, broken), "sig" (not signed by the sender's key), "sender" ("from" is someone
// else). Crypto: libsodium.js 0.7.15 (ISC, vendor/), loaded on first use; zlib via (De)CompressionStream.

import { lib } from "./sodium.js";   // one libsodium build for the app (bloat B1)
export const ADDRESS_LEN = 16;
export const MAX_PLAIN = 60 * 1024;              // compressed parcel (the server takes 64 KB)
export const MAX_UNPACKED = 4 * 1024 * 1024;     // decompressed parcel at most 4 MB (zip bombs)
export const MAX_BOARD = MAX_UNPACKED * 8;       // decompressed board content


function fail(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

const utf8 = new TextEncoder();
const b64 = (s, bytes) => s.to_base64(bytes, s.base64_variants.ORIGINAL);
function unb64(s, text) {
  return s.from_base64(String(text).replace(/\s+/g, ""), s.base64_variants.ORIGINAL);
}
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
const sha256 = async bytes => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
const toJson = v => JSON.stringify(v);   // compact like json.dumps(…, ensure_ascii=False, separators=(",", ":"))

function keys(s, seedB64) {
  let seed;
  try {
    seed = unb64(s, seedB64);
  } catch {
    seed = null;
  }
  if (!seed || seed.length !== 32) throw fail("seed", "seed must be 32 bytes");
  return s.crypto_sign_seed_keypair(seed);   // {publicKey, privateKey (64 bytes)}
}

async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

const deflate = bytes => pipe(bytes, new CompressionStream("deflate"));

// zlib -> bytes, at most `limit` of them (a zip bomb stops early with "size", broken data with "decrypt")
async function inflate(bytes, limit) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate")).getReader();
  const parts = [];
  let n = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.length;
      if (n > limit) {
        await reader.cancel().catch(() => {});
        throw fail("size", "too big when unpacked");
      }
      parts.push(value);
    }
  } catch (e) {
    if (e.code) throw e;
    throw fail("decrypt", "not readable");
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

function parse(bytes) {
  try {
    return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    throw fail("decrypt", "not readable");
  }
}

export async function newSeed() {
  const s = await lib();
  return b64(s, crypto.getRandomValues(new Uint8Array(32)));
}

export async function newBoardKey() {
  const s = await lib();
  return b64(s, crypto.getRandomValues(new Uint8Array(32)));
}

export async function signPk(seedB64) {
  const s = await lib();
  return b64(s, keys(s, seedB64).publicKey);
}

export async function addressOfKey(signPkB64) {
  const s = await lib();
  return hex(await sha256(unb64(s, signPkB64))).slice(0, ADDRESS_LEN).toUpperCase();
}

export async function address(seedB64) {
  return addressOfKey(await signPk(seedB64));
}

// sha256 hex of a data string as the server signs it: over the base64 TEXT (ASCII)
export async function digest(dataB64) {
  return hex(await sha256(utf8.encode(String(dataB64))));
}

// the signed line of a request: parts joined with "|" (e.g. line("fetch", address, t))
export function line(...parts) {
  return parts.map(String).join("|");
}

// detached Ed25519 signature of a line (UTF-8) -> base64; deterministic: same seed + text, same signature
export async function sign(seedB64, text) {
  const s = await lib();
  return b64(s, s.crypto_sign_detached(utf8.encode(String(text)), keys(s, seedB64).privateKey));
}

// true/false – never throws (a broken key or signature is simply false)
export async function verify(signPkB64, text, sigB64) {
  try {
    const s = await lib();
    return s.crypto_sign_verify_detached(unb64(s, sigB64), utf8.encode(String(text)), unb64(s, signPkB64));
  } catch {
    return false;
  }
}

// a parcel for the mailbox; sealed boxes use a fresh key each time, so the result differs every call
export async function parcelSeal(seedB64, toSignPkB64, env) {
  const s = await lib();
  const raw = await deflate(utf8.encode(toJson(env)));
  if (raw.length > MAX_PLAIN) throw fail("size", "parcel too big");
  const signed = s.crypto_sign(raw, keys(s, seedB64).privateKey);
  let pk;
  try {
    pk = s.crypto_sign_ed25519_pk_to_curve25519(unb64(s, toSignPkB64));
  } catch {
    throw fail("sender", "not a valid recipient key");
  }
  return b64(s, s.crypto_box_seal(signed, pk));
}

// -> the envelope (see the error codes above)
export async function parcelOpen(seedB64, dataB64, senderSignPkB64) {
  const s = await lib();
  const own = keys(s, seedB64);
  let signed, raw;
  try {
    signed = s.crypto_box_seal_open(unb64(s, dataB64), s.crypto_sign_ed25519_pk_to_curve25519(own.publicKey),
                                     s.crypto_sign_ed25519_sk_to_curve25519(own.privateKey));
  } catch {
    throw fail("decrypt", "parcel not readable with this key");
  }
  try {
    raw = s.crypto_sign_open(signed, unb64(s, senderSignPkB64));
  } catch {
    throw fail("sig", "parcel not signed by the sender");
  }
  const env = parse(await inflate(raw, MAX_UNPACKED));
  if (!env || typeof env !== "object" || Array.isArray(env) || env.from !== await addressOfKey(senderSignPkB64))
    throw fail("sender", "parcel claims another sender");
  return env;
}

// who a parcel claims to come from – opened with this identity, NOT verified (only to know whose key to verify it
// with: a friend's note from a new address, PAIRING §3). Then parcelOpen with that key. -> address or null
export async function parcelSender(seedB64, dataB64) {
  const s = await lib();
  const own = keys(s, seedB64);
  try {
    const signed = s.crypto_box_seal_open(unb64(s, dataB64), s.crypto_sign_ed25519_pk_to_curve25519(own.publicKey),
                                          s.crypto_sign_ed25519_sk_to_curve25519(own.privateKey));
    const env = parse(await inflate(signed.subarray(64), MAX_UNPACKED));
    return env && typeof env.from === "string" ? env.from : null;
  } catch {
    return null;
  }
}

// nonceB64 only for tests (fixed vectors) – otherwise random
export async function boardSeal(keyB64, payload, nonceB64 = null) {
  const s = await lib();
  const raw = await deflate(utf8.encode(toJson(payload)));
  const nonce = nonceB64 ? unb64(s, nonceB64) : crypto.getRandomValues(new Uint8Array(s.crypto_secretbox_NONCEBYTES));
  const box = s.crypto_secretbox_easy(raw, nonce, unb64(s, keyB64));
  const out = new Uint8Array(nonce.length + box.length);
  out.set(nonce);
  out.set(box, nonce.length);
  return b64(s, out);
}

export async function boardOpen(keyB64, dataB64, limit = MAX_BOARD) {
  const s = await lib();
  let raw;
  try {
    const data = unb64(s, dataB64), n = s.crypto_secretbox_NONCEBYTES;
    raw = s.crypto_secretbox_open_easy(data.subarray(n), data.subarray(0, n), unb64(s, keyB64));
  } catch {
    throw fail("decrypt", "posted content not readable with this key");
  }
  return parse(await inflate(raw, limit));
}
