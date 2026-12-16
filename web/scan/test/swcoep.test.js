// What the service worker hands out of its data cache carries the isolation headers itself (ports 20.11.2026): a large
// file is cache first and keeps the headers of the day it came. ORT's worker script kept without COEP is refused by a
// page isolated with "require-corp" – the scan start failed, the page reset itself and fetched ~100 MB again (played back
// in Firefox and Edge, labs/_ports/slimtour/ffcoep.mjs). The stored entry stays as it is; the answer gets the two lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomBytes } from "node:crypto";
import vm from "node:vm";

// sw.js with a cache that keeps whole answers (body + headers) and a network that answers with `headers`
function load(body, headers) {
  const stores = new Map(), handlers = {};
  let fetched = 0;
  const cacheOf = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return { match: async r => m.get(typeof r === "string" ? r : r.url)?.clone() || null,
             put: async (r, res) => { m.set(r.url || r, res); },
             delete: async r => m.delete(r.url || r), keys: async () => [...m.keys()].map(url => ({ url })), add: async () => {} };
  };
  const ctx = {
    self: { addEventListener: (k, f) => { handlers[k] = f; }, registration: { scope: "https://bc.test/testapp/" }, skipWaiting() {}, clients: { claim: async () => {} } },
    location: { origin: "https://bc.test" },
    caches: { open: async n => cacheOf(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n) },
    fetch: async () => { fetched++; return new Response(body, { status: 200, headers }); },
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
  const stored = url => [...stores.values()].map(m => m.get(url)).find(Boolean) || null;
  return { get, stored, fetched: () => fetched };
}
const COEP = "Cross-Origin-Embedder-Policy", CORP = "Cross-Origin-Resource-Policy";

for (const [what, old] of [["without isolation headers", { "Content-Type": "text/javascript" }],
                           ["with COEP credentialless", { "Content-Type": "text/javascript", [COEP]: "credentialless", [CORP]: "same-origin" }]]) {
  test(`a large file kept ${what} leaves the cache with require-corp + CORP`, async () => {
    const body = randomBytes(4000), name = createHash("sha256").update(body).digest("hex").slice(0, 8);
    const url = `https://bc.test/testapp/vendor/ort-wasm-simd-threaded.${name}.mjs`;
    const s = load(body, old);
    const first = await s.get(url);   // from the network: as the server sent it
    assert.equal(first.headers.get(COEP), old[COEP] || null);
    assert.equal(s.fetched(), 1);
    const again = await s.get(url);   // from the cache
    assert.equal(s.fetched(), 1, "no second download");
    assert.equal(again.status, 200);
    assert.equal(again.headers.get(COEP), "require-corp");
    assert.equal(again.headers.get(CORP), "same-origin");
    assert.equal(again.headers.get("Content-Type"), "text/javascript", "the other headers stay");
    assert.deepEqual(new Uint8Array(await again.arrayBuffer()), new Uint8Array(body), "the bytes stay");
    assert.equal(s.stored(url).headers.get(COEP), old[COEP] || null, "the stored entry is not rewritten");
  });
}
