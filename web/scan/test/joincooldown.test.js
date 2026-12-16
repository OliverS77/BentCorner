// A3 (box 01e8440, PC = web): after a declined join request the box answers 429 {cooldown_until} for 7 days – the
// device keeps the server's date, asks nothing new before it and shows legal's line with that date.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";
import * as R from "../logic/syncrunner.js";

const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
const fakeG = () => { const m = new Map([["settings|orbit", { id: "orbit", level: "full" }], ["settings|orbit_age", { id: "orbit_age", v: { ok: true, t: 1 } }]]); return { m, get: async (c, id) => m.get(`${c}|${id}`) || null, put: async (c, d) => { m.set(`${c}|${d.id}`, d); } }; };

test("429 cooldown_until -> declined until the server's date; no new request before it", async () => {
  const kv = kvMem(); DK._setDefault(kv);
  const seed = await Id.newSeed(), G = fakeG();
  let posts = 0;
  const net = { t: () => 1_800_000_000, post: async () => { posts++; throw Object.assign(new Error("429"), { status: 429, body: { cooldown_until: 1_800_600_000 } }); } };
  assert.equal(await R.ensureDevice({ G, net, seed }), "declined");
  assert.deepEqual(G.m.get("settings|sync_join_wait").v, { declined: true, cooldown_until: 1_800_600_000 });
  assert.equal(await R.ensureDevice({ G, net, seed }), "declined");
  assert.equal(posts, 1, "nothing asked again before the date");
  // a 429 without the field is no cooldown: it stays an error
  await assert.rejects(DK.register({ net: { t: () => 1, post: async () => { throw Object.assign(new Error("429"), { status: 429, body: {} }); } }, seed, kv }));
  DK._setDefault(null);
});

test("legal's line with the server's date", () => {
  const s = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf-8");
  assert.match(s, /jw_declined_until", \{ date: dayOf\(jw\.cooldown_until \* 1000\) \}/);
  const T = readFileSync(new URL("../pages/devlist-ui.js", import.meta.url), "utf-8");
  assert.ok(T.includes("Eines deiner Geräte hat abgelehnt. Dieses Gerät gleicht nicht ab; deine Daten hier bleiben. Einen neuen Antrag kannst du ab {date} stellen."));
});
