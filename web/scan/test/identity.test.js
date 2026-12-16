// logic/identity.js against the desktop's net/identity.py (identity.fixture.json = docs/web/identity-vectors.json, made
// by tools/make_identity_vectors.py): keys and addresses, digests, signatures byte for byte, opening Python's parcel
// and board, round trips, and every way opening must fail (with its .code).
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import * as id from "../logic/identity.js";
import sodium from "../vendor/sodium-sumo-0.7.15.mjs";   // the one build of the app (bloat B1)

const ref = JSON.parse(readFileSync(new URL("./identity.fixture.json", import.meta.url), "utf-8"));
const [A, B] = ref.ids;
const SEED = { A: A.seed_b64, B: B.seed_b64 };
const b64 = bytes => Buffer.from(bytes).toString("base64");
const code = c => e => (assert.equal(e.code, c, `${e.code} ≠ ${c}: ${e.message}`), true);

describe("Identity: keys and lines", () => {
  test("the bundled C core is libsodium 1.0.20 (its licence text in LICENSES.txt is that tag's)", async () => {
    await sodium.ready;
    assert.equal(sodium.sodium_version_string(), "1.0.20");
  });

  test("public key and address from the seed", async () => {
    for (const x of ref.ids) {
      assert.equal(await id.signPk(x.seed_b64), x.sign_pk_b64);
      assert.equal(await id.address(x.seed_b64), x.address);
      assert.equal(await id.addressOfKey(x.sign_pk_b64), x.address);
    }
  });

  test("a seed that isn't 32 bytes is refused", async () => {
    await assert.rejects(id.signPk(b64(new Uint8Array(31))), code("seed"));
    await assert.rejects(id.sign("not base64 !", "x"), code("seed"));
  });

  test("new seeds and board keys: 32 random bytes", async () => {
    const [a, b] = [await id.newSeed(), await id.newSeed()];
    assert.equal(Buffer.from(a, "base64").length, 32);
    assert.notEqual(a, b);
    assert.equal(Buffer.from(await id.newBoardKey(), "base64").length, 32);
    assert.match(await id.address(a), /^[0-9A-F]{16}$/);
  });

  test("digest over the base64 text", async () => {
    assert.equal(await id.digest(ref.digest.data_b64), ref.digest.sha256);
  });

  test("line joins with |", () => {
    assert.equal(id.line("fetch", A.address, 1793600000), `fetch|${A.address}|1793600000`);
    assert.equal(id.line(), "");
  });
});

describe("Identity: signatures", () => {
  test("the same signatures as Python, and they verify", async () => {
    for (const s of ref.signatures) {
      assert.equal(await id.sign(SEED[s.seed], s.line), s.sig_b64, s.line);
      assert.equal(await id.verify(A.sign_pk_b64, s.line, s.sig_b64), true, s.line);
    }
  });

  test("verify says false and never throws", async () => {
    const bad = ref.bad_signature;
    assert.equal(await id.verify(A.sign_pk_b64, bad.line, bad.sig_b64), false);
    assert.equal(await id.verify(B.sign_pk_b64, ref.signatures[0].line, ref.signatures[0].sig_b64), false);
    for (const [pk, sig] of [["", ""], ["!!", "??"], [A.sign_pk_b64, "AAAA"], [b64(new Uint8Array(5)), bad.sig_b64]])
      assert.equal(await id.verify(pk, bad.line, sig), false);
  });
});

describe("Identity: parcels", () => {
  test("opens Python's parcel", async () => {
    assert.deepEqual(await id.parcelOpen(SEED.B, ref.parcel.data_b64, A.sign_pk_b64), ref.parcel.env);
  });

  test("round trip, a fresh box every time", async () => {
    const env = { ...ref.parcel.env, body: { name: "Bo ° ü", n: [1, 2, 3] } };
    const [x, y] = [await id.parcelSeal(SEED.A, B.sign_pk_b64, env), await id.parcelSeal(SEED.A, B.sign_pk_b64, env)];
    assert.notEqual(x, y);
    assert.deepEqual(await id.parcelOpen(SEED.B, x, A.sign_pk_b64), env);
  });

  test("wrong recipient: decrypt; wrong sender key: sig; another 'from': sender", async () => {
    await assert.rejects(id.parcelOpen(SEED.A, ref.parcel.data_b64, A.sign_pk_b64), code("decrypt"));
    await assert.rejects(id.parcelOpen(SEED.B, "AAAA", A.sign_pk_b64), code("decrypt"));
    await assert.rejects(id.parcelOpen(SEED.B, ref.parcel.data_b64, B.sign_pk_b64), code("sig"));
    const liar = await id.parcelSeal(SEED.A, B.sign_pk_b64, { ...ref.parcel.env, from: B.address });
    await assert.rejects(id.parcelOpen(SEED.B, liar, A.sign_pk_b64), code("sender"));
    const list = await id.parcelSeal(SEED.A, B.sign_pk_b64, [A.address]);
    await assert.rejects(id.parcelOpen(SEED.B, list, A.sign_pk_b64), code("sender"));
  });

  test("too big: on sealing and when unpacked (zip bomb)", async () => {
    const noise = b64(randomBytes(70000));
    await assert.rejects(id.parcelSeal(SEED.A, B.sign_pk_b64, { from: A.address, x: noise }), code("size"));
    const bomb = await id.parcelSeal(SEED.A, B.sign_pk_b64, { from: A.address, x: "a".repeat(id.MAX_UNPACKED) });
    await assert.rejects(id.parcelOpen(SEED.B, bomb, A.sign_pk_b64), code("size"));
  });
});

describe("Identity: board", () => {
  const nonce = b64(Buffer.from(ref.board.nonce_hex, "hex"));

  test("opens Python's board content", async () => {
    assert.deepEqual(await id.boardOpen(ref.board.key_b64, ref.board.data_b64), ref.board.payload);
  });

  test("round trip (fixed and random nonce), the nonce leads", async () => {
    const fixed = await id.boardSeal(ref.board.key_b64, ref.board.payload, nonce);
    assert.equal(Buffer.from(fixed, "base64").subarray(0, 24).toString("hex"), ref.board.nonce_hex);
    assert.deepEqual(await id.boardOpen(ref.board.key_b64, fixed), ref.board.payload);
    const key = await id.newBoardKey();
    assert.deepEqual(await id.boardOpen(key, await id.boardSeal(key, { a: "ä" })), { a: "ä" });
  });

  test("wrong key or broken: decrypt; too big unpacked: size", async () => {
    await assert.rejects(id.boardOpen(await id.newBoardKey(), ref.board.data_b64), code("decrypt"));
    await assert.rejects(id.boardOpen(ref.board.key_b64, "AAAA"), code("decrypt"));
    const big = await id.boardSeal(ref.board.key_b64, { x: "a".repeat(2000) });
    await assert.rejects(id.boardOpen(ref.board.key_b64, big, 1000), code("size"));
  });
});
