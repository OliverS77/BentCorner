// Review H1-3/W1, W2a, W4 (Gordon's check 08.11.): „only this device“ leaves the device list first and the device keys
// go with the wipe; a state set aside never keeps the ID; the helper page escapes card names.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../logic/forget.js";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import { missing } from "./skipprivate.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");

test("only this device: dev/leave first (signed by the ID and this device), then the wipe", async () => {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed(), order = [];
  const net = { t: () => 1_800_000_000, post: async (p, b) => { order.push(p); return { ok: true }; } };
  await DK.register({ net, seed, kv });
  order.length = 0;
  const G = { get: async (c, id) => (id === "sync_seed" ? { v: seed } : null) };
  await F.onlyThisDevice({ G, net, wipe: async () => order.push("wipe") });
  assert.deepEqual(order, ["/v1/dev/leave", "wipe"]);
  // offline: the wipe still happens
  order.length = 0;
  await F.onlyThisDevice({ G, net: { t: () => 1, post: async () => { throw new Error("offline"); } }, wipe: async () => order.push("wipe") });
  assert.deepEqual(order, ["wipe"]);
  DK._setDefault(null);
});

test("store.wipe drops the device keys (only the offline forget keeps them for its signed retry)", () => {
  const s = src("store.js");
  assert.match(s, /if \(!keepKeys\) await dropDb\("bc-devkey"\);/);   // L4b: waited for until it is really gone
  assert.match(s, /dropDb\("bc-helfer", \{ wait: false \}\);/);   // a side database: never holds the start (L4b)
  assert.match(src("logic/forget.js"), /await wipe\(\{ keepKeys: true \}\);/);
});

test("a state set aside never keeps the ID", () => {
  assert.match(src("store.js"), /ownOnly\(b\.docs\)\.filter\(d => !isIdentity\(d\)\)/);
});

test("the helper page escapes the card name and the quote", { skip: missing(new URL("../helfer.js", import.meta.url)) }, () => {
  const s = src("helfer.js");
  assert.match(s, /const label = e => e \? `\$\{esc\(e\.name\)\}`/);
  assert.match(s, /"'": "&#39;"/);
});
