// Orbit Core (legal, 20.12.2026): in Orbit Core no price is fetched – also not at the start. The service worker's clean-up
// ("prune", sent when scanning starts) read /dl/web/prices.json; in Core the page now says prices: false and the price
// index is never asked for (the day's price files in the cache stay, as when it can't be read).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function load() {
  const asked = [], handlers = {};
  const ctx = {
    self: { addEventListener: (k, f) => { handlers[k] = f; }, registration: { scope: "https://bc.test/testapp/" }, skipWaiting() {}, clients: { claim: async () => {} } },
    location: { origin: "https://bc.test" },
    caches: { open: async () => ({ match: async () => null, put: async () => {}, delete: async () => true, keys: async () => [], add: async () => {} }),
              keys: async () => [], delete: async () => true },
    fetch: async r => { asked.push(String(r.url || r)); return new Response("{}", { status: 200 }); },
    URL, Response, Set, Promise, Math, Object,
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf-8"), ctx);
  const send = async data => { let p = null; handlers.message({ data, waitUntil: x => { p = x; }, ports: [] }); await p; };
  return { asked, send };
}

test("Core: the clean-up never asks for prices.json", async () => {
  const { asked, send } = load();
  await send({ prune: true, prices: false });
  assert.ok(asked.some(u => u.endsWith("/dl/web/manifest.json")), "the clean-up itself still runs");
  assert.equal(asked.filter(u => u.includes("prices.json")).length, 0);
});

test("with prices (Near / Full Orbit) and the old message: prices.json as before", async () => {
  for (const msg of [{ prune: true, prices: true }, "prune"]) {
    const { asked, send } = load();
    await send(msg);
    assert.ok(asked.some(u => u.endsWith("/dl/web/prices.json")), JSON.stringify(msg));
  }
});

test("the page sends the Orbit level's answer, never a bare prune", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf-8");
  assert.doesNotMatch(app, /postMessage\("prune"\)/);
  assert.match(app, /postMessage\(\{ prune: true, prices: p \}\)/);
  assert.match(app, /get\("settings", "orbit"\)\.then\(r => pricesOn\(r\), \(\) => false\)/);
});
