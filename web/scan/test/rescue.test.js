// logic/rescue.js against the rescue part of the desktop's net/pairing.py (rescue.fixture.json =
// docs/web/rescue-vectors.json, made by tools/make_rescue_vectors.py): check character, typing, keys, the envelope
// byte for byte (fixed nonce), opening, and every way it must fail (with its .code).
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as r from "../logic/rescue.js";

const ref = JSON.parse(readFileSync(new URL("./rescue.fixture.json", import.meta.url), "utf-8"));
const code = c => e => (assert.equal(e.code, c, `${e.code} ≠ ${c}: ${e.message}`), true);

describe("Rescue code: the code", () => {
  test("alphabet and check character as in Python", () => {
    assert.equal(r.ALPHABET, ref.alphabet);
    assert.equal(r.checkChar(ref.code.slice(0, -1)), ref.code.slice(-1));
  });

  test("typed with spaces, dashes, small letters -> the 25 characters", () => {
    for (const t of [ref.code, ref.code_shown, ref.code_typed]) assert.equal(r.normRescue(t), ref.code);
  });

  test("a typo or two swapped neighbours: typo; no code at all: format; anything else is the user's own code", () => {
    assert.throws(() => r.normRescue(ref.typo_rejected), code("typo"));
    assert.throws(() => r.normRescue(ref.swap_rejected), code("typo"));
    for (const t of ["", null, "   ", "\t \n"]) assert.throws(() => r.normRescue(t), code("format"));
    // not the generated format (wrong length / characters): an own code – NFKC, spaces collapsed, case counts
    for (const t of [ref.code.slice(1), ref.code + "2", ref.code.slice(0, -1) + "0", ref.code.replace("A", "Ä")])
      assert.equal(r.normRescue(t), t);
    assert.equal(r.normRescue("  Mein   Code  Zwei "), "Mein Code Zwei");
    assert.equal(r.normRescue("ｆｕｌｌ"), "full");   // NFKC: full-width letters
    assert.equal(r.isGenerated(ref.code_typed), true);
    assert.equal(r.isGenerated("Mein Code"), false);
  });

  test("new codes: 5 groups of 5, valid, all different", () => {
    const seen = new Set();
    for (let i = 0; i < 200; i++) {
      const c = r.newRescueCode();
      assert.match(c, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}( [23456789ABCDEFGHJKMNPQRSTUVWXYZ]{5}){4}$/, "single spaces (library 13.11.)");
      assert.equal(r.normRescue(c.replaceAll(" ", "-")), r.normRescue(c), "the old dashes still type the same code");
      assert.equal(r.normRescue(c).length, 25);
      seen.add(c);
    }
    assert.equal(seen.size, 200);
  });
});

// S5 = b (08.11.): the envelope is v2 (salt per ID, test/codev2.test.js checks it byte for byte against the shared
// vectors); here the round trip and the refusals
describe("Rescue code: the envelope (v2)", () => {
  const salt = "oKGio6SlpqeoqaqrrK2urw==";
  test("round trip with a random nonce; the head carries the salt", async () => {
    const data = await r.rescueSeal(ref.code, ref.seed_b64, salt);
    assert.equal(await r.saltOfEnvelope(data), salt);
    assert.deepEqual(await r.rescueOpenFull(ref.code_typed, data), { seed: ref.seed_b64, salt });
  });

  test("another code, broken data or the old v1 envelope: decrypt; a typo: typo; no salt: nosalt", async () => {
    const data = await r.rescueSeal(ref.code, ref.seed_b64, salt);
    await assert.rejects(r.rescueOpen(r.newRescueCode(), data), code("decrypt"));
    await assert.rejects(r.rescueOpen(ref.code, "AAAA"), code("decrypt"));
    // an envelope in the old v1 form (base64 of nonce + box, no JSON head): never read the old way
    await assert.rejects(r.rescueOpen(ref.code, Buffer.alloc(80, 9).toString("base64")), code("decrypt"), "v1 is never read");
    await assert.rejects(r.rescueOpen(ref.typo_rejected, data), code("typo"));
    await assert.rejects(r.rescueSeal(ref.code, ref.seed_b64, null), code("nosalt"));
  });
});
