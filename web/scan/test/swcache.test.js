// Review H3-3 / Gordon W7 (08.11.): the service worker keeps only the app's own files in the shell cache; card images
// in their own cache with a limit; /v1/ (the box) and no-store answers never kept.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function load() {
  const stores = new Map(), handlers = {};
  const cacheOf = name => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return { match: async r => m.get(typeof r === "string" ? r : r.url) || null, put: async (r, res) => { m.set(r.url || r, res); },
             delete: async r => m.delete(r.url || r), keys: async () => [...m.keys()].map(url => ({ url })), add: async () => {} };
  };
  const ctx = {
    self: { addEventListener: (k, f) => { handlers[k] = f; }, registration: { scope: "https://bc.test/testapp/" }, skipWaiting() {}, clients: { claim: async () => {} } },
    location: { origin: "https://bc.test" },
    caches: { open: async n => cacheOf(n), keys: async () => [...stores.keys()], delete: async n => stores.delete(n) },
    fetch: async r => new Response("x", { status: 200, headers: (r.url || r).includes("nostore") ? { "Cache-Control": "no-store" } : {} }),
    URL, Response, Set, Promise, Math, Object,
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf-8"), ctx);
  const fetchVia = async url => {
    let p = null;
    handlers.fetch({ request: { url, method: "GET" }, respondWith: x => { p = x; } });
    if (p) await p;
    return p !== null;   // handled by the service worker at all
  };
  return { stores, fetchVia };
}

test("own files in the shell; images in their own cache; /v1/, the website and no-store never kept", async () => {
  const { stores, fetchVia } = load();
  await fetchVia("https://bc.test/testapp/app.js");
  assert.equal(await fetchVia("https://bc.test/v1/key/ABC"), false, "the box: not even handled");
  assert.equal(await fetchVia("https://bc.test/testapp/box/v1/poll"), false);
  assert.equal(await fetchVia("https://bc.test/impressum.html"), false, "the website: not this app's cache");
  await fetchVia("https://bc.test/dl/tcgdex/sv1/1/low.jpg");
  await fetchVia("https://bc.test/dl/web/manifest.json");
  await fetchVia("https://bc.test/testapp/nostore.json");
  const shell = [...stores.entries()].find(([k]) => k.startsWith("bc-scan-shell-"))[1];
  assert.deepEqual([...shell.keys()], ["https://bc.test/testapp/app.js"]);
  assert.deepEqual([...stores.get("bc-scan-img").keys()], ["https://bc.test/dl/tcgdex/sv1/1/low.jpg"]);
  assert.deepEqual([...stores.get("bc-scan-dl").keys()], ["https://bc.test/dl/web/manifest.json"]);
});

test("the image cache stays within its limit – the oldest go first", async () => {
  const { stores, fetchVia } = load();
  for (let i = 0; i < 805; i++) await fetchVia(`https://bc.test/dl/packs/yugioh/img/${i}.jpg`);
  const keys = [...stores.get("bc-scan-img").keys()];
  assert.equal(keys.length, 800);
  assert.equal(keys[0], "https://bc.test/dl/packs/yugioh/img/5.jpg");
});
