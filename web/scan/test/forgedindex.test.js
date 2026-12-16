// A14 (scanner's review 10.11.): a forged SCAN° index under the right path – the bytes don't match the signed
// manifest's sha256 -> „file check failed“, nothing used, the cached copy dropped; checked once per sha256; over http
// (no crypto.subtle) as before, said once in the log.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import * as R from "../recog/scanner.js";

const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
function env(body) {
  const calls = [], ls = new Map();
  def("localStorage", { getItem: k => ls.get(k) ?? null, setItem: (k, v) => ls.set(k, v), removeItem: k => ls.delete(k) });
  def("caches", { keys: async () => ["bc-scan-data"], open: async () => ({ delete: async u => calls.push("delete " + u) }), match: async () => null });
  def("fetch", async () => new Response(body, { status: 200, headers: { "content-length": String(body.length) } }));
  return calls;
}
const sha = b => createHash("sha256").update(b).digest("hex");
const real = randomBytes(4096), URL0 = "https://bc.test/dl/web/pokemon/index.";

test("a forged index: refused with „file check failed“, dropped from the cache", async () => {
  const calls = env(randomBytes(4096));
  const url = URL0 + sha(real).slice(0, 8) + ".bin";
  await assert.rejects(R._fetchChecked(url, sha(real)), /file check failed/);
  assert.ok(calls.includes("delete " + url), calls.join());
});

test("the real one passes and is noted – not checked again (only on the way in)", async () => {
  env(real);
  const url = URL0 + sha(real).slice(0, 8) + ".bin";
  assert.deepEqual(new Uint8Array(await R._fetchChecked(url, sha(real))), new Uint8Array(real));
  assert.ok(JSON.parse(localStorage.getItem("bc-scan-checked")).includes(sha(real)));
});

test("over http (no crypto.subtle): no check, as before – never a failed start", async () => {
  const c = globalThis.crypto;
  env(randomBytes(4096));
  def("crypto", {});
  try {
    const out = await R._fetchChecked(URL0 + "00000000.bin", "f".repeat(64));
    assert.equal(out.length, 4096);
  } finally { def("crypto", c); }
});
