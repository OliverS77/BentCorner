// The protect code (Oliver 07.11.2026: voluntary, the same code as the rescue code – made by the device, never chosen):
// with it set, removing a device / a new code / deleting everything online need it (sig_main); a lost code: a request
// that only counts after 14 days, shown on every device, declined only with the old code. The web's counterpart of the
// desktop's net/guard.py (performance, desk-duties a6a18c4b), checked against docs/web/guard-vectors.json.
//
// main key = Ed25519 from BLAKE2b-256(key = Argon2id(norm(code), "bentcorner-code1", ops 3, 128 MiB, 32 B),
//                                      msg = "bentcorner-main-v1") – the same slow run as the rescue envelope (rescue.js)
// The code is never stored, not even here (legal 07.11.): mainOf(code) makes the key for the one request, in memory.
//
//   mainOf(code)                    -> {pk, sign(msg) -> sig}  (slow: Argon2id, like the rescue code)
//   guardSet({G, net, main, old?})  the code for this address (changing it: old = the previous code's main)
//   guardRequest({G, net, main, rid, data}) "I lost the code": the new one counts after the wait (14 days live) unless
//                                   declined; rid/data = the new code's envelope, part of the signed line (Gordon 07.11.:
//                                   "guard_req|code|new_pk|rid|sha256hex(data)|t" – the server keeps it pending, not
//                                   fetchable, until the switch; gone on decline/guard set/forget/deletes/rekey)
//   guardDecline({G, net, main})    decline a request – only with the current code
import * as Id from "./identity.js";
import { codeKeys, CODE_ARGON } from "./rescue.js";
import { lib } from "./sodium.js";   // one libsodium build for the app (bloat B1)

export const ARGON = CODE_ARGON;
export const INFO = "bentcorner-main-v2";
const ascii = t => new TextEncoder().encode(t);

// S5 (08.11.): the key needs the ID's salt (stage 2, rescue.js) – without one: fail("nosalt"), never a v1 key
export async function mainOf(code, salt) {
  const s = await lib();
  let main;
  try { ({ main } = await codeKeys(code, salt)); }
  catch (e) {
    // a typo in a generated code (wrong check character) or no code at all: the same as the box's answer to a wrong one
    // (403 {main_required, guard_wrong}) – every page says „This protection code isn't right.“, nothing sent (PC = web,
    // performance desk-joinwrong 7742011b); a missing salt stays its own error
    if (e?.code === "typo" || e?.code === "format") {
      throw Object.assign(new Error("the protection code isn't right"), { status: 403, body: { main_required: true, guard_wrong: true }, kind: "code_wrong", local: true });
    }
    throw e;
  }
  if (!main) throw Object.assign(new Error("no salt for this ID"), { code: "nosalt", kind: "nosalt" });
  const kp = s.crypto_sign_seed_keypair(main);   // the same slow run as the envelope (rescue.js)
  const b64 = u8 => s.to_base64(u8, s.base64_variants.ORIGINAL);
  return { pk: b64(kp.publicKey), sign: async msg => b64(s.crypto_sign_detached(ascii(String(msg)), kp.privateKey)) };
}

const seedOf = async G => (await G.get("settings", "sync_seed").catch(() => null))?.v;

// salt (S5): signed along AFTER t – "guard_set|code|main_pk|t|salt", "guard_req|code|new_pk|rid|sha256(data)|t|salt"
async function post(G, net, path, line, extra, main, salt = null) {
  const seed = await seedOf(G), code = await Id.address(seed), t = net.t();
  const msg = Id.line(line[0], code, ...line.slice(1).map(x => (typeof x === "function" ? x() : x)), t) + (salt ? "|" + salt : "");
  const body = { code, t, ...extra, ...(salt ? { salt } : {}), sig: await Id.sign(seed, msg) };
  if (main) body.sig_main = await main.sign(msg);
  return net.post(path, await (await import("./devkeys.js")).attach({ net, seed }, body, msg));   // B5: + dev_id, sig_dev
}

// set the code for this address (the first time only with this identity's seed; changing it also with the old code)
// ifT (box fcb433d): the guard.t read before (0 = no code); the box answers {ok, t} – that t goes to rescue/put as if_t
export const guardSet = ({ G, net, main, old = null, salt, ifT = null }) =>
  post(G, net, "/v1/guard/set", ["guard_set", main.pk], { main_pk: main.pk, ...(ifT != null ? { if_t: ifT } : {}) }, old, salt);
// a lost code: the new one counts after 14 days (every device shows the request until then)
export const guardRequest = async ({ G, net, main, rid, data, salt }) =>
  post(G, net, "/v1/guard/request", ["guard_req", main.pk, rid, await Id.digest(data)], { new_pk: main.pk, rid, data }, null, salt);
// decline a running request – only with the current code
export const guardDecline = ({ G, net, main }) => post(G, net, "/v1/guard/decline", ["guard_decline"], {}, main);

// how hard a code the user chose is to guess (logic/codestrength.js – one rule with the desktop): {bits, score 0..3, ok}
// – the word list loads on first use (only the code page needs it)
export async function strength(text) {
  const C = await import("./codestrength.js");
  return C.strength(text, await C.loadWords());
}
