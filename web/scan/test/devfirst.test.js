// B5 first (08.11.): with box 4110f5a every write needs sig_dev once a registry exists – an unlisted device's exchange
// only got 403 and never reached ensureDevice (it ran after a successful exchange). Now the device registers before
// the exchange and doesn't sync while its join request waits or was declined.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import * as R from "../logic/syncrunner.js";
import { memStore } from "./fakes.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };

test("waiting: a join request open or declined -> no exchange; registered -> exchange", async () => {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed(), G = memStore();
  assert.equal(await R.waitingDevice(G, seed), false, "nothing known: the exchange runs (a box without registry)");
  await G.put("settings", { id: "sync_join_wait", v: { until: 9 } });
  assert.equal(await R.waitingDevice(G, seed), true);
  await G.put("settings", { id: "sync_join_wait", v: { declined: true } });
  assert.equal(await R.waitingDevice(G, seed), true);
  await DK.register({ net: { t: () => 1, post: async () => ({ ok: true }) }, seed, kv });
  assert.equal(await R.waitingDevice(G, seed), false, "registered: syncs");
  DK._setDefault(null);
});

test("the run registers BEFORE the exchange", () => {
  const s = readFileSync(new URL("../logic/syncrunner.js", import.meta.url), "utf-8");
  const run = s.slice(s.indexOf("const run = async () => {"));
  assert.ok(run.indexOf("await ensureDevice(") > 0 && run.indexOf("await ensureDevice(") < run.indexOf("await exchange("));
  assert.ok(run.indexOf("waitingDevice(") < run.indexOf("await exchange("));
});
