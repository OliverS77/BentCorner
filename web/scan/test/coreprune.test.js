// Orbit Core (legal, 20.12.2026): in Orbit Core no price is fetched – also not at the start. The service worker's clean-up
// ("prune", sent when scanning starts) read /dl/web/prices.json; in Core the page now says prices: false and the price
// index is never asked for (the day's price files in the cache stay, as when it can't be read).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function load(cache = {}) {
  const asked = [], handlers = {};
  const ctx = {
    self: { addEventListener: (k, f) => { handlers[k] = f; }, registration: { scope: "https://bc.test/testapp/" }, skipWaiting() {}, clients: { claim: async () => {} } },
    location: { origin: "https://bc.test" },
    caches: { open: async () => ({ match: async () => null, put: async () => {}, delete: async () => true, keys: async () => [], add: async () => {}, ...cache }),
              keys: async () => [], delete: async () => true },
    fetch: async r => { asked.push(String(r.url || r)); return new Response("{}", { status: 200 }); },
    URL, Response, Headers, Set, Promise, Math, Object,
  };
  vm.runInNewContext(readFileSync(new URL("../sw.js", import.meta.url), "utf-8"), ctx);
  const send = async data => { let p = null; handlers.message({ data, waitUntil: x => { p = x; }, ports: [] }); await p; };
  return { asked, send, handlers };
}

test("Core: the clean-up never asks for prices.json", async () => {
  const { asked, send } = load();
  await send({ prune: true, prices: false });
  assert.ok(asked.some(u => u.endsWith("/dl/web/manifest.json")), "the clean-up itself still runs");
  assert.equal(asked.filter(u => u.includes("prices.json")).length, 0);
});

test("with prices (Near / Full Orbit): prices.json as before", async () => {
  const { asked, send } = load();
  await send({ prune: true, prices: true });
  assert.ok(asked.some(u => u.endsWith("/dl/web/prices.json")));
});

test("the old message without the level (a page from before 0.9.14.135): the clean-up without prices.json", async () => {
  const { asked, send } = load();
  await send("prune");
  assert.ok(asked.some(u => u.endsWith("/dl/web/manifest.json")));
  assert.equal(asked.filter(u => u.includes("prices.json")).length, 0);
});

test("the page sends the Orbit level's answer, never a bare prune", () => {
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf-8");
  assert.doesNotMatch(app, /postMessage\("prune"\)/);
  assert.match(app, /postMessage\(\{ prune: true, prices: p \}\)/);
  assert.match(app, /get\("settings", "orbit"\)\.then\(r => pricesOn\(r\), \(\) => false\)/);
});

// 22.12.2026: only the page knows the Orbit level – what the worker does by itself never asks for the price index
test("the worker's own clean-up (new version, first open) never asks for prices.json", async () => {
  const { asked, handlers } = load();
  let p = null;
  handlers.activate({ waitUntil: x => { p = x; } });
  await p;
  assert.ok(asked.some(u => u.endsWith("/dl/web/manifest.json")), "the clean-up itself still runs");
  assert.equal(asked.filter(u => u.includes("prices.json")).length, 0);
});

test("storage full: the clean-up before the second try never asks for prices.json", async () => {
  let full = true;
  const { asked, handlers } = load({ put: async () => { if (full) { full = false; throw new Error("QuotaExceededError"); } } });
  let answer = null;
  const url = "https://bc.test/testapp/models/rec.3afdc8bc.onnx";
  handlers.fetch({ request: { url, method: "GET", headers: new Headers(), mode: "cors" }, respondWith: x => { answer = x; }, waitUntil() {} });
  assert.equal((await answer).status, 200);
  assert.equal(full, false, "the storage was full once");
  assert.ok(asked.some(u => u.endsWith("/dl/web/manifest.json")), "the clean-up ran");
  assert.equal(asked.filter(u => u.includes("prices.json")).length, 0);
});
