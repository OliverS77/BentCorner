// Review H3-5 (08.11.): the test hooks only on this PC's test server – a link to bentcorner.app with ?reset&autostart,
// ?fakecam=…, ?hangthreads or ?fresh does nothing there.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import * as H from "../logic/testhooks.js";

test("off the PC the hooks are gone, the rest stays", () => {
  const q = H.query("?reset&autostart&fakecam=/dl/x.jpg&fresh=a&hangthreads&download&screen=list&lang=de&debug", false);
  for (const k of ["reset", "autostart", "fakecam", "fresh", "hangthreads", "download", "screen"]) assert.equal(q.has(k), false, k);
  assert.equal(q.get("lang"), "de");
  assert.equal(q.has("debug"), true);
  assert.equal(H.query("?fresh=a", true).get("fresh"), "a");
});

test("only localhost counts as the test server", () => {
  for (const h of ["localhost", "127.0.0.1", "[::1]"]) assert.ok(H.isLocal(h), h);
  for (const h of ["bentcorner.app", "192.168.1.5", "localhost.evil.app", ""]) assert.ok(!H.isLocal(h), h);
});

test("no shipped file reads the URL or the tours' globals around it", () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const files = [];
  const walk = d => { for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) { if (!["test", "dev", "vendor", "node_modules"].includes(n)) walk(p); }
    else if (n.endsWith(".js") && n !== "scanner.stub.js" && n !== "testhooks.js") files.push(p);
  } };
  walk(root);
  const bad = files.filter(f => /new URLSearchParams\(location\.search\)|globalThis\.BC_FAKE|window\.BC_FAKE_IMG;/.test(readFileSync(f, "utf-8")));
  assert.deepEqual(bad, []);
});
