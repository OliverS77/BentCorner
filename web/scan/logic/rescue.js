// Rescue code of the sync (docs/SYNC-PLAN.md §2) – 1:1 port of the rescue part of the desktop's net/pairing.py,
// checked against docs/web/rescue-vectors.json (test/rescue.fixture.json, tools/make_rescue_vectors.py).
// No DOM, no network, no storage: the caller shows the code once and sends the envelope (signed line, see below).
//
// - code: 24 characters of ALPHABET + a check character ALPHABET[(Σ (i+1)·index) mod 31] (any single wrong character
//   and any two neighbours swapped change it), shown as 5 groups of 5
// - the code (= the protect code, Oliver/lead/legal 07.11.): in the generated format -> its 25 characters (typo -> error);
//   anything else is a code the user chose: Unicode NFKC, outer spaces away, inner runs of spaces as one, case counts
// - keys: ONE slow Argon2id run per code (salt "bentcorner-code1", ops 3, 128 MiB, 32 B – desk-duties 73b2579d), then
//   keyed BLAKE2b (key = that output): rid = 16 bytes of "bentcorner-rescue-id-v1" as 32 lowercase hex (the
//   envelope's number on the server), rk = 32 bytes of "bentcorner-rescue-v1", main = 32 bytes of
//   "bentcorner-main-v1" (the protect key's Ed25519 seed, logic/guard.js)
// - envelope: base64(nonce(24) + secretbox(JSON {"code": address, "seed", "v": 1}, sorted, no spaces)), ≤ 4096 chars
// - the server lines (signed with identity.sign): "rescue_put|<address>|<rid>|<digest of data>|<t>",
//   "rescue_del|<address>|<t>"
// Errors: an Error with .code – "format" (no code at all), "typo" (check character), "decrypt" (not readable
// with this code), "address" (the seed doesn't belong to the address inside), "size" (envelope too big).

import { address } from "./identity.js";
import { lib } from "./sodium.js";   // one libsodium build for the app (bloat B1)

export const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";   // no 0 O 1 I L
export const RESCUE_LEN = 24;
export const MAX_RESCUE = 4096;
const RESCUE_INFO = "bentcorner-rescue-v1";
const RESCUE_ID_INFO = "bentcorner-rescue-id-v1";


function fail(code, message) {
  const e = new Error(message);
  e.code = code;
  return e;
}

const ascii = s => new TextEncoder().encode(s);
const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");

export function checkChar(chars) {
  let sum = 0;
  for (let i = 0; i < chars.length; i++) sum += (i + 1) * ALPHABET.indexOf(chars[i]);
  return ALPHABET[sum % 31];
}

// a new code, as "XXXXX XXXXX XXXXX XXXXX XXXXX" (library 13.11.: spaces, was dashes; uniform: random bytes ≥ 248 are drawn again)
export function newRescueCode() {
  let c = "";
  while (c.length < RESCUE_LEN) {
    for (const b of crypto.getRandomValues(new Uint8Array(32))) {
      if (b < 248 && c.length < RESCUE_LEN) c += ALPHABET[b % 31];
    }
  }
  c += checkChar(c);
  return c.match(/.{5}/g).join(" ");
}

// Python's str.split() whitespace (JS \s plus the separators \x1c-\x1f)
const WS = /[\s\x1c-\x1f]+/;
// typed code -> the text the keys come from: the generated format -> its 25 characters (spaces, dashes and case
// don't matter; a typo -> "typo"); anything else -> the user's own code (NFKC, spaces collapsed, case counts)
export function normRescue(code) {
  const raw = String(code ?? "");
  const c = raw.toUpperCase().split(WS).join("").replaceAll("-", "");
  if (c.length === RESCUE_LEN + 1 && [...c].every(ch => ALPHABET.includes(ch))) {
    if (checkChar(c.slice(0, -1)) !== c.slice(-1)) throw fail("typo", "the protection code has a typo");
    return c;
  }
  const own = raw.normalize("NFKC").split(WS).filter(Boolean).join(" ");
  if (!own) throw fail("format", "no code");
  return own;
}
// is it in the generated format (then it is random by construction)?
export function isGenerated(code) {
  const c = String(code ?? "").toUpperCase().split(WS).join("").replaceAll("-", "");
  return c.length === RESCUE_LEN + 1 && [...c].every(ch => ALPHABET.includes(ch));
}

// S5 = b (Oliver 08.11.2026, PC = web, performance's docs/web/PAIRING.md §4a, vectors docs/web/code-vectors-v2.json):
// TWO stages – finding the envelope stays a matter of the code alone, the keys need the ID's own salt:
//   stage 1 (finding)  s1 = Argon2id(norm, "bentcorner-code2", ops 3, 64 MiB) -> rid = BLAKE2b-128(key s1,
//                      "bentcorner-rescue-id-v2") as 32 lowercase hex
//   stage 2 (keys)     s2 = Argon2id(norm, the ID's 16 random salt bytes, ops 3, 128 MiB) -> rk = BLAKE2b-256(key s2,
//                      "bentcorner-rescue-v2"), main = BLAKE2b-256(key s2, "bentcorner-main-v2") (the Ed25519 seed)   gitleaks:allow (a fixed public derivation label, no secret)
// The salt: 16 random bytes made by the device that sets the ID's FIRST code (newSalt), standard base64 with padding;
// the box serves it as guard.salt (vault/get, board/get, poll), the envelope carries it in its plain head.
// Without a salt nothing is computed (no silent v1 – 0.9.7 has never shipped v1): fail("nosalt").
export const STAGE1 = { salt: "bentcorner-code2", ops: 3, mem: 64 * 1024 * 1024, len: 32 };
export const STAGE2 = { ops: 3, mem: 128 * 1024 * 1024, len: 32 };
export const CODE_ARGON = STAGE2;   // (guard.js re-exports it)
const RID_INFO = "bentcorner-rescue-id-v2", RK_INFO = "bentcorner-rescue-v2", MAIN_INFO = "bentcorner-main-v2";
const SALT_RE = /^[A-Za-z0-9+/]{22}==$/;
export const isSalt = v => typeof v === "string" && SALT_RE.test(v);

export async function newSalt() {
  const s = await lib();
  return s.to_base64(crypto.getRandomValues(new Uint8Array(16)), s.base64_variants.ORIGINAL);
}

// the slow runs, kept for a minute in memory only (setting a code up needs rid, envelope and the protect key one after
// the other); never written anywhere (legal 07.11.: the code is never stored)
const cache = new Map();
async function slow(stage, norm, salt) {
  const s = await lib();
  const tag = stage + ":" + hex(s.crypto_generichash(16, new TextEncoder().encode(norm + "\u0000" + (salt || ""))));
  const hit = cache.get(tag);
  if (hit && Date.now() - hit.at < 60_000) return hit.out;
  const saltBytes = stage === 1 ? ascii(STAGE1.salt) : s.from_base64(salt, s.base64_variants.ORIGINAL);
  const p = stage === 1 ? STAGE1 : STAGE2;
  const out = s.crypto_pwhash(p.len, new TextEncoder().encode(norm), saltBytes, p.ops, p.mem, s.crypto_pwhash_ALG_ARGON2ID13);
  for (const [k, v] of cache) if (Date.now() - v.at >= 60_000) cache.delete(k);
  cache.set(tag, { at: Date.now(), out });
  return out;
}

// -> {s, rid, rk, main}: rid from stage 1; rk and main only with the ID's salt
export async function codeKeys(code, salt = null) {
  const s = await lib(), norm = normRescue(code);
  const rid = hex(s.crypto_generichash(16, ascii(RID_INFO), await slow(1, norm, null)));
  if (salt == null) return { s, rid, rk: null, main: null };
  if (!isSalt(salt)) throw fail("nosalt", "no valid salt for this ID");
  const s2 = await slow(2, norm, salt);
  return { s, rid, rk: s.crypto_generichash(32, ascii(RK_INFO), s2), main: s.crypto_generichash(32, ascii(MAIN_INFO), s2) };
}

// -> the envelope's number on the server (32 lowercase hex) – the code alone
export async function rescueId(code) {
  return (await codeKeys(code)).rid;
}

const sorted = o => JSON.stringify(Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]])));

// the envelope v2 for the server: base64(sorted JSON {box: b64(nonce24 + secretbox(inner)), salt, v: 2}); inner = sorted
// JSON {code: address, salt, seed, v: 2} – the salt inside again, bound to the head. nonceB64 only for tests
export async function rescueSeal(code, seedB64, salt, nonceB64 = null) {
  if (!isSalt(salt)) throw fail("nosalt", "no valid salt for this ID");
  const { s, rk } = await codeKeys(code, salt);
  const inner = new TextEncoder().encode(sorted({ code: await address(seedB64), salt, seed: seedB64, v: 2 }));
  const nonce = nonceB64 ? s.from_base64(nonceB64, s.base64_variants.ORIGINAL)
                         : crypto.getRandomValues(new Uint8Array(s.crypto_secretbox_NONCEBYTES));
  const box = s.crypto_secretbox_easy(inner, nonce, rk);
  const all = new Uint8Array(nonce.length + box.length);
  all.set(nonce);
  all.set(box, nonce.length);
  const head = sorted({ box: s.to_base64(all, s.base64_variants.ORIGINAL), salt, v: 2 });
  const out = s.to_base64(new TextEncoder().encode(head), s.base64_variants.ORIGINAL);
  if (out.length > MAX_RESCUE) throw fail("size", "rescue envelope too large");
  return out;
}

// the envelope's plain head -> its salt (a rescue without any device takes it from here) or null
export async function saltOfEnvelope(data) {
  const s = await lib();
  try {
    const head = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(s.from_base64(String(data).replace(/\s+/g, ""), s.base64_variants.ORIGINAL)));
    return head?.v === 2 && isSalt(head.salt) ? head.salt : null;
  } catch { return null; }
}

// -> {seed, salt}. Checked: v2, the box opens with this code and the head's salt, the salt inside is the head's, the
// seed belongs to the address inside. A v1 envelope or a head without salt: "decrypt" (never read the old way)
export async function rescueOpenFull(code, data) {
  const salt = await saltOfEnvelope(data);
  if (!salt) throw fail("decrypt", "rescue envelope not readable with this code");
  const { s, rk } = await codeKeys(code, salt);
  let d;
  try {
    const head = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(s.from_base64(String(data).replace(/\s+/g, ""), s.base64_variants.ORIGINAL)));
    const all = s.from_base64(head.box, s.base64_variants.ORIGINAL), n = s.crypto_secretbox_NONCEBYTES;
    d = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(s.crypto_secretbox_open_easy(all.subarray(n), all.subarray(0, n), rk)));
  } catch {
    throw fail("decrypt", "rescue envelope not readable with this code");
  }
  let mine = null;
  try { mine = await address(d?.seed || ""); } catch { mine = null; }
  if (!d || d.v !== 2 || d.salt !== salt || !mine || mine !== d.code) throw fail("address", "rescue envelope does not match its address");
  return { seed: d.seed, salt };
}
// -> the seed (base64) – rescueOpenFull without the salt
export async function rescueOpen(code, data) {
  return (await rescueOpenFull(code, data)).seed;
}
