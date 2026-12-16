// logic/pairing.js against the desktop's net/pairing.py (pairing.fixture.json = docs/web/pairing-vectors.json, made by
// tools/make_pairing_vectors.py): code typing, the sphere's picture bytes, Argon2id, pid/key, the sealed payload byte
// for byte (fixed nonce), opening and its failures, the vault key and item. Python ↔ JS parity (lead 03.11.: required).
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as P from "../logic/pairing.js";

const ref = JSON.parse(readFileSync(new URL("./pairing.fixture.json", import.meta.url), "utf-8"));
const hex = b => Buffer.from(b).toString("hex");
const nonce = Buffer.from(ref.nonce_hex, "hex").toString("base64");
const code = c => e => (assert.equal(e.code, c, `${e.code} ≠ ${c}: ${e.message}`), true);

describe("Pairing code", () => {
  test("version, alphabet, typing", () => {
    assert.equal(P.VERSION, ref.version);
    assert.equal(P.normCode(ref.code), ref.code.replace("-", ""));
    assert.equal(P.normCode(" " + ref.code.toLowerCase().replace("-", " ") + " "), ref.code.replace("-", ""));
    for (const t of ["", null, "7K3M9-QXA4", "7K3M9-QXA4H2", "7K3M9-QXA0H", "7K3M9-QXAIH"]) assert.throws(() => P.normCode(t), code("format"));
    const n = P.newCode();
    assert.match(n, /^[2-9A-HJKMNP-Z]{5} [2-9A-HJKMNP-Z]{5}$/, "shown with a space (library 13.11.)");
    // the input takes the old dash, the new space or nothing – the keys come from normCode only (protocol unchanged)
    for (const typed of [n, n.replace(" ", "-"), n.replace(" ", ""), n.toLowerCase()]) assert.equal(P.normCode(typed), n.replace(" ", ""));
  });

  test("the sphere's bytes: VERSION + the code as a 7-byte number, and back", () => {
    assert.equal(hex(P.pictureBytes(ref.code)), ref.picture_hex);
    assert.equal(P.codeOfPicture(Buffer.from(ref.picture_hex, "hex")), ref.code.replace("-", " "), "the vectors keep the dash; shown with a space");
    assert.throws(() => P.codeOfPicture(Buffer.from("03" + ref.picture_hex.slice(2), "hex")), code("picture"));
    assert.throws(() => P.codeOfPicture(Buffer.from("02ffffffffffffff", "hex")), code("picture"));
    assert.throws(() => P.codeOfPicture(Buffer.from(ref.picture_hex.slice(0, 14), "hex")), code("picture"));
  });
});

describe("Pairing keys and payload (Argon2id 64 MiB – a few seconds in Node)", () => {
  test("Argon2id, pid and key as in Python", async () => {
    const slow = await P.slow(ref.code);
    assert.equal(hex(slow), ref.argon2id_hex);
    const { pid, key } = await P.slot(ref.code, slow);
    assert.equal(pid, ref.pid);
    assert.equal(hex(key), ref.key_hex);
  });

  test("payload and sealed text byte for byte; opening checks the address", async () => {
    const key = Buffer.from(ref.key_hex, "hex");
    const p = await P.payloadOf(ref.seed_b64, { friends: {} });
    assert.equal(P.canon(p), ref.payload_json);
    assert.equal(p.code, ref.code_of_seed);
    assert.equal(await P.seal(ref.code, p, nonce, key), ref.sealed_b64);
    assert.deepEqual(await P.openSealed(ref.code, ref.sealed_b64, key), JSON.parse(ref.payload_json));
  });

  test("wrong code, damaged data, a payload whose seed isn't its address", async () => {
    await assert.rejects(P.openSealed(ref.wrong_code, ref.sealed_b64), code("decrypt"));
    const key = Buffer.from(ref.key_hex, "hex");
    const bad = ref.sealed_b64.slice(0, -6) + "AAAAAA";
    await assert.rejects(P.openSealed(ref.code, bad, key), code("decrypt"));
    const lie = await P.seal(ref.code, { v: 1, code: "0000000000000000", seed: ref.seed_b64 }, nonce, key);
    await assert.rejects(P.openSealed(ref.code, lie, key), code("address"));
    const old = await P.seal(ref.code, { v: 2, code: ref.code_of_seed, seed: ref.seed_b64 }, nonce, key);
    await assert.rejects(P.openSealed(ref.code, old, key), code("payload"));
    await assert.rejects(P.seal(ref.code, { v: 1, seed: "x".repeat(P.MAX_PAYLOAD) }, nonce, key), code("size"));
  });
});

describe("Vault", () => {
  test("key and item as in Python, opened again; another identity can't read it", async () => {
    assert.equal(hex(await P.vaultKey(ref.seed_b64)), ref.vault_key_hex);
    const item = JSON.parse(ref.vault_item_json);
    assert.equal(await P.vaultSeal(ref.seed_b64, item, nonce), ref.vault_sealed_b64);
    assert.deepEqual(await P.vaultOpen(ref.seed_b64, ref.vault_sealed_b64), item);
    const other = Buffer.alloc(32, 7).toString("base64");
    await assert.rejects(P.vaultOpen(other, ref.vault_sealed_b64), code("decrypt"));
  });
});
