// A14 (Gordon's review, lead 10.11.): /dl/web only through the WEB key – the manifest's signature (publish_web.py on
// Oliver's PC), each file's sha256. Fixture: the live manifest + signature of 10.11. (public: paths and checksums).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as M from "../logic/webmanifest.js";
import { missing } from "./skipprivate.js";

const fx = JSON.parse(readFileSync(new URL("./webmanifest.fixture.json", import.meta.url), "utf-8"));
const raw = Uint8Array.from(Buffer.from(fx.raw_b64, "base64"));
const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");

const PUBLISH = new URL("../../../tools/publish_web.py", import.meta.url);   // the server tool: private

test("the public key and the prefix are publish_web.py's, byte for byte (only the public key is in the web build)",
     { skip: missing(PUBLISH) }, () => {
  const py = readFileSync(PUBLISH, "utf-8");
  assert.equal(M.WEB_PUBLIC_KEY, py.match(/^WEB_PUBLIC_KEY = "([^"]+)"/m)[1]);
  assert.equal(M.PREFIX, py.match(/^SIGN_PREFIX = b"([^"]+)"/m)[1].replace("\\n", "\n"));
  assert.equal(Buffer.from(M.WEB_PUBLIC_KEY, "base64").length, 32);
  for (const f of ["logic/webmanifest.js", "gamedata.js", "logic/scanfiles.js"]) assert.doesNotMatch(src(f), /signing\.key|SigningKey|secret/i, f);
});

test("the live manifest's signature is valid; one changed byte, another signature, none -> not valid", async () => {
  assert.equal(await M.verifyManifest(raw, fx.sig), true);
  const bad = raw.slice(); bad[20] ^= 1;
  assert.equal(await M.verifyManifest(bad, fx.sig), false);
  const sig = Buffer.from(fx.sig, "base64"); sig[3] ^= 1;
  assert.equal(await M.verifyManifest(raw, sig.toString("base64")), false);
  assert.equal(await M.verifyManifest(raw, ""), false);
  assert.equal(await M.verifyManifest(raw, "not base64 !!"), false);
});

test("the libsodium way (older browsers without WebCrypto Ed25519) agrees with WebCrypto", async () => {
  const pre = new TextEncoder().encode(M.PREFIX), msg = new Uint8Array([...pre, ...raw]);
  const sig = Uint8Array.from(Buffer.from(fx.sig, "base64")), pk = Uint8Array.from(Buffer.from(M.WEB_PUBLIC_KEY, "base64"));
  assert.equal(await M._sodiumVerify(sig, msg, pk), true);
  msg[pre.length + 5] ^= 1;
  assert.equal(await M._sodiumVerify(sig, msg, pk), false);
});

const fake = (files) => async u => {
  const f = files[u.split("/").pop()];
  return f === undefined ? { ok: false, status: 404 } : { ok: true, arrayBuffer: async () => Buffer.from(f), text: async () => String(f) };
};

test("readManifest: only a signed manifest is used – unsigned, wrong signature, missing .sig -> null (as if none)", async () => {
  const m = await M.readManifest(fake({ "manifest.json": raw, "manifest.json.sig": fx.sig }));
  assert.equal(m.format, 1);
  assert.ok(m.files["mtg/cards"] || Object.keys(m.files).length > 5);
  const forged = Buffer.from(raw).toString("utf-8").replace('"format": 1', '"format": 1, "img": {"mtg": "https://evil.example/{id}.jpg"}');
  assert.equal(await M.readManifest(fake({ "manifest.json": forged, "manifest.json.sig": fx.sig })), null);
  assert.equal(await M.readManifest(fake({ "manifest.json": raw })), null);
  assert.equal(await M.readManifest(async () => { throw new Error("offline"); }), null);
});

test("checkBytes / sha256Hex: the entry's sha256; no sha256 (the page's own files) -> fine", async () => {
  const b = new TextEncoder().encode("hello");
  assert.equal(await M.sha256Hex(b), "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  assert.equal(await M.checkBytes(b, { sha256: "2CF24DBA5FB0A30E26E83B2AC5B9E29E1B161E5C1FA7425E73043362938B9824" }), true);
  assert.equal(await M.checkBytes(b, { sha256: "00".repeat(32) }), false);
  assert.equal(await M.checkBytes(b, { path: "x" }), true);
  assert.equal(await M.checkBytes(b, null), true);
});

test("readJson (gamedata's card files): checked against the entry (as it came, else unpacked); a mismatch is an error", async () => {
  const G = { gunzipJson: M.readJson };
  const json = new TextEncoder().encode('{"a":1}'), sha = await M.sha256Hex(json);
  const res = b => ({ arrayBuffer: async () => b });
  assert.deepEqual(await G.gunzipJson(res(json), { path: "mtg/cards.x.json", sha256: sha }), { a: 1 });
  const { gzipSync } = await import("node:zlib");
  assert.deepEqual(await G.gunzipJson(res(new Uint8Array(gzipSync(json))), { path: "p", sha256: sha }), { a: 1 }, "came packed: the unpacked bytes");
  await assert.rejects(G.gunzipJson(res(new TextEncoder().encode('{"a":2}')), { path: "mtg/cards.x.json", sha256: sha }), /file check failed/);
  assert.deepEqual(await G.gunzipJson(res(json)), { a: 1 }, "no entry: as before");
});

test("wired: gamedata and scanfiles read the manifest only signed; SCAN° checks /dl/web files once (scanner's OK)", () => {
  assert.match(src("gamedata.js"), /readAll\(\)/);
  assert.match(src("gamedata.js"), /return readJson\(res, f\);/);
  assert.doesNotMatch(src("gamedata.js"), /fetch\("\/dl\/web\/manifest\.json"/);
  assert.match(src("logic/scanfiles.js"), /M.readAll\(\)/);
  assert.doesNotMatch(src("logic/scanfiles.js"), /get\("\/dl\/web\/manifest\.json"\)/);
  const sc = src("recog/scanner.js");
  assert.match(sc, /u\.pathname\.startsWith\("\/dl\/web\/"\) \? e\.sha256/);
  assert.match(sc, /file check failed/);
  assert.match(sc, /noteChecked\(want\)/);
});

test("over http in the LAN (no crypto.subtle): the signature still checked (libsodium), file checks skipped – never a dead app", async () => {
  const c = globalThis.crypto;
  Object.defineProperty(globalThis, "crypto", { value: {}, configurable: true, writable: true });
  try {
    assert.equal(await M.verifyManifest(raw, fx.sig), true);
    const bad = raw.slice(); bad[20] ^= 1;
    assert.equal(await M.verifyManifest(bad, fx.sig), false, "a forged manifest still refused");
    assert.equal(await M.checkBytes(new Uint8Array([1]), { sha256: "00".repeat(32) }), true);
  } finally { Object.defineProperty(globalThis, "crypto", { value: c, configurable: true, writable: true }); }
});
