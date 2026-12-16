// legal 12.12.2026 (condition for 0.9.14): the two ways that enrolled this device at the box without Full Orbit and the
// age answer – „Take the ID“ (Settings › Load backup, a file with another ID) and the frame „Your ID“ with the account
// key – check orbit.isJoined first, the same check as „Create account“. Without it: no call to the box at all (also no
// dev/leave for the old ID), nothing here changes, the page leads to „Full Orbit“ and coming back starts nothing.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as BP from "../logic/backupplan.js";
import * as R from "../logic/syncrunner.js";
import * as DK from "../logic/devkeys.js";
import * as Id from "../logic/identity.js";

const src = p => readFileSync(new URL("../" + p, import.meta.url), "utf-8");
const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
function fakeG(init) {
  const m = new Map(Object.entries(init).map(([k, v]) => [`settings|${k}`, k === "orbit" ? { id: k, ...v } : { id: k, v }]));
  return { m, writes: 0,
    get: async (c, id) => m.get(`${c}|${id}`) || null,
    put: async function (c, d) { this.writes++; m.set(`${c}|${d.id}`, d); },
    del: async function (c, id) { this.writes++; m.delete(`${c}|${id}`); },
    all: async () => [] };
}
const net = () => { const sent = []; return { sent, t: () => 1_800_000_000, post: async p => { sent.push(p); return { ok: true }; } }; };
// the three states that must stay shut, and the open one
const SHUT = {
  "Near Orbit, age answered": { orbit: { level: "near" }, orbit_age: { ok: true, t: 1 } },
  "Core, no age": { orbit: { level: "core" } },
  "Full Orbit without the age answer (a backup file brings the level, never the age)": { orbit: { level: "full" } },
};
const OPEN = { orbit: { level: "full" }, orbit_age: { ok: true, t: 1 } };

test("„Take the ID“: without Full Orbit or the age answer nothing reaches the box and nothing here changes", async () => {
  const file = { docs: [{ g: "*", c: "settings", _k: "sync_seed", v: "THEIRS" }] };
  assert.equal(BP.identityOf(file), "THEIRS");
  for (const [name, st] of Object.entries(SHUT)) {
    const G = fakeG({ ...st, sync_seed: "MINE" }), calls = [], n = net();
    const S = { setSync: async v => calls.push(`sync:${v}`), setAside: async () => calls.push("aside") };
    await assert.rejects(BP.takeIdentity({ G, S, net: n, file, restore: async () => { calls.push("restore"); return {}; },
      ensureDevice: async () => { calls.push("b5"); return "ok"; }, leave: async () => { calls.push("leave"); } }),
      e => e.kind === "orbit", name);
    assert.deepEqual(calls, [], name + ": not set aside, the old ID not signed off, nothing restored, no dev/add");
    assert.deepEqual(n.sent, [], name + ": no call to the box");
    assert.equal(G.writes, 0, name + ": nothing written");
  }
});

test("takeIdentity checks before dev/leave and before the data is set aside (legal: else the device hangs signed off)", () => {
  const s = src("logic/backupplan.js"), f = s.slice(s.indexOf("export async function takeIdentity"));
  const gate = f.indexOf("isJoined(G)");
  assert.ok(gate > 0 && gate < f.indexOf("S.setSync(false)") && gate < f.indexOf("S.setAside()") && gate < f.indexOf("leave({ net, seed: old })"));
});

test("ensureDevice: without Full Orbit or the age answer no /v1/dev/add; with both it enrols as before", async () => {
  for (const [name, st] of Object.entries(SHUT)) {
    DK._setDefault(kvMem());
    const G = fakeG(st), n = net();
    assert.equal(await R.ensureDevice({ G, net: n, seed: await Id.newSeed() }), "orbit", name);
    assert.deepEqual(n.sent, [], name + ": no call to the box");
    assert.equal(G.writes, 0, name);
  }
  DK._setDefault(kvMem());
  const G = fakeG(OPEN), n = net();
  await R.ensureDevice({ G, net: n, seed: await Id.newSeed() });
  assert.deepEqual(n.sent, ["/v1/dev/add"]);
});

test("the frame „Your ID“ with the key (joinWithCode): without Full Orbit or the age answer no call to the box", async () => {
  const A = await import("../logic/syncaccount.js"), Rs = await import("../logic/rescue.js");
  for (const [name, st] of Object.entries(SHUT)) {
    DK._setDefault(kvMem());
    const G = fakeG({ ...st, sync_seed: await Id.newSeed(), sync_guard: { set: true, request: null, salt: await Rs.newSalt() }, sync_join_wait: { need_code: true } });
    const n = net();
    await assert.rejects(A.joinWithCode({ G, net: n, code: "Leuchtturm Kirschblüte Ahornblatt 7391 Seegras" }), e => e.kind === "orbit", name);
    assert.deepEqual(n.sent, [], name + ": no call to the box");
    assert.equal(G.writes, 0, name);
  }
});

test("the two keys lead to the page „Full Orbit“ first – before anything else, with the one shared check", () => {
  const st = src("pages/settings.js"), take = st.slice(st.indexOf("async function takeId(file)"));
  assert.ok(take.indexOf("O.isJoined(ctx.store.global)") > 0 && take.indexOf("O.isJoined(ctx.store.global)") < take.indexOf("busy(t(\"loading\"))"));
  assert.match(take.slice(0, take.indexOf("busy(")), /return ctx\.nav\.go\(O\.FULL_ORBIT_PAGE_ID\)/);
  const dv = src("pages/devices.js"), fx = dv.slice(dv.indexOf("async function fxTake(code)"));
  assert.ok(fx.indexOf("O.isJoined(G())") > 0 && fx.indexOf("O.isJoined(G())") < fx.indexOf('fx = { step: "busy" }'));
  assert.match(fx.slice(0, fx.indexOf('fx = { step: "busy" }')), /return ctx\.nav\.go\(O\.FULL_ORBIT_PAGE_ID\)/);
  // „Only load the data“ stays free: it never goes online (doLoad -> restore(file, {withIdentity: false}))
  assert.match(st, /\[data-id="data"\]'\)\.addEventListener\("click", \(\) => \{ end\(\); doLoad\(file, false\); \}\)/);
});
