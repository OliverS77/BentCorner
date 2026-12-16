// review H3-2 (ports 10.11.): the service worker keeps a file with its checksum in the name only when its bytes hash
// to that name – checked after the answer, in the background (waitUntil), with the browser's own SHA-256.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import vm from "node:vm";

function load(body) {
  const stores = new Map(), handlers = {};
  const cacheOf = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return { match: async r => { const b = m.get(typeof r === "string" ? r : r.url); return b ? new Response(b) : null; },
             put: async (r, res) => { m.set(r.url || r, new Uint8Array(await res.arrayBuffer())); },
             delete: async r => m.delete(r.url || r), keys: async () => [...m.keys()].map(url => ({ url })), add: async () => {} };
  };
  const ctx = {
    self: { addEventListener: (k, f) => { handlers[k] = f; }, registration: { scope: "https://bc.test/testapp/" }, skipWaiting() {}, clients: { claim: async () => {} } },
    location: { origin: "https://bc.test" },
    caches: { open: async n => cacheOf(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n) },
    fetch: async () => new Response(body, { status: 200 }),
    URL, Response, Set, Promise, Math, Object, Uint8Array, Array, crypto: globalThis.crypto,
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf-8"), ctx);
  const get = async url => {
    let p = null; const later = [];
    handlers.fetch({ request: { url, method: "GET" }, respondWith: x => { p = x; }, waitUntil: x => later.push(x) });
    const res = p && (await p);
    await Promise.all(later);
    return res;
  };
  const kept = url => [...stores.values()].some(m => m.has(url));
  ctx.isBig = vm.runInContext("isBig", vm.createContext(ctx));
  return { ctx, get, kept };
}
const sha = b => createHash("sha256").update(b).digest("hex");

test("a named file is kept when it hashes to its name, dropped when not; a still-gzipped one is left to the page", async () => {
  const good = randomBytes(5000), name = sha(good).slice(0, 8);
  let s = load(good);
  const u1 = `https://bc.test/testapp/data/index.${name}.bin`;
  await s.get(u1);
  assert.equal(s.kept(u1), true);
  s = load(randomBytes(5000));
  const u2 = `https://bc.test/testapp/data/index.${name}.bin`;
  const res = await s.get(u2);
  assert.equal(res.status, 200, "it still arrives (as before)");
  assert.equal(s.kept(u2), false, "but isn't pinned");
  s = load(gzipSync(good));
  const u3 = `https://bc.test/dl/web/mtg/cards.${name}.json`;
  await s.get(u3);
  assert.equal(s.kept(u3), true);
});

test("H3-7: libsodium (no checksum in its name) goes the shell way – not into the data cache that prune clears", async () => {
  const s = load(randomBytes(100));
  const { ctx } = s;
  assert.equal(ctx.isBig("/testapp/vendor/sodium-sumo-0.7.15.mjs"), false);
  assert.equal(ctx.isBig("/testapp/vendor/ort-wasm-simd-threaded.3398c10d.wasm"), true);
  assert.equal(ctx.isBig("/testapp/data/index.bd577423.bin"), true);
  assert.equal(ctx.isBig("/dl/web/mtg/cards.4ee658af.json"), true);
});
