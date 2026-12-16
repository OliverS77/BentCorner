// The one gate in front of the box (logic/boxgate.js – Gordon / legal 12.12.2026, like the PC): outside Full Orbit or
// without the age answer neither sender makes a request, whatever the caller is; only leaving, deleting, reporting and blocking stay free.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import * as BG from "../logic/boxgate.js";
import * as O from "../logic/orbit.js";
import { vaultClient } from "../logic/vaultnet.js";
import { relayClient } from "../logic/relay.js";

const dir = p => new URL("../" + p, import.meta.url);
const src = p => readFileSync(dir(p), "utf-8").replace(/\r\n/g, "\n");   // a Windows checkout has CRLF
// every /v1 path the page code names, read from the source – a new one is covered by itself
const files = [...readdirSync(dir("logic/")).map(f => "logic/" + f), ...readdirSync(dir("pages/")).map(f => "pages/" + f), "app.js", "shell.js"].filter(f => f.endsWith(".js"));
const PATHS = [...new Set(files.flatMap(f => [...src(f).matchAll(/["'`](\/v1\/[a-z_\/]+)["'`?]/g)].map(m => m[1])))].sort();
const SHUT_PATHS = PATHS.filter(p => !BG.FREE.has(p));
const state = (level, age) => async () => O.joined(level ? { level } : null, age ? { v: { ok: true, t: 1 } } : null);
const STATES = { "Core": state("core", true), "Near Orbit": state("near", true), "no choice yet": state(null, false),
  "Full Orbit without the age answer": state("full", false) };
const fetcher = () => { const sent = []; const f = async u => { sent.push(String(u)); return { status: 200, json: async () => ({}), headers: { get: () => null } }; }; return { sent, f }; };

test("the source names the paths we expect – and the free list holds only leaving, deleting, reporting and blocking", () => {
  assert.ok(PATHS.length >= 25, "paths found: " + PATHS.length);
  for (const p of ["/v1/dev/add", "/v1/register", "/v1/poll", "/v1/vault/put", "/v1/guard/set", "/v1/send"]) assert.ok(SHUT_PATHS.includes(p), p);
  assert.deepEqual([...BG.FREE].sort(), ["/v1/block", "/v1/board/del", "/v1/dev/leave", "/v1/forget", "/v1/report", "/v1/rescue/del", "/v1/vault/del"]);
});

test("vaultClient: outside Full Orbit / without the age answer no request for any path; the free ones go", async () => {
  for (const [name, joined] of Object.entries(STATES)) {
    BG._setJoined(joined);
    const { sent, f } = fetcher(), c = vaultClient({ base: "https://box.test", fetch: f });
    for (const p of SHUT_PATHS) await assert.rejects(c.post(p, {}), e => e.kind === "orbit", `${name}: ${p}`);
    assert.deepEqual(sent, [], name + ": nothing sent");
    for (const p of BG.FREE) await c.post(p, {});
    assert.deepEqual(sent, [...BG.FREE].map(p => "https://box.test" + p), name + ": the free ones go");
  }
});

test("relayClient: the same, POST and GET", async () => {
  for (const [name, joined] of Object.entries(STATES)) {
    BG._setJoined(joined);
    const { sent, f } = fetcher(), c = relayClient({ base: "https://box.test", fetch: f });
    for (const p of SHUT_PATHS) {
      await assert.rejects(c.post(p, {}), e => e.kind === "orbit", `${name}: POST ${p}`);
      await assert.rejects(c.get(p + "?x=1"), e => e.kind === "orbit", `${name}: GET ${p}`);
    }
    assert.deepEqual(sent, [], name + ": nothing sent");
    await c.post("/v1/board/del", {});
    assert.deepEqual(sent, ["https://box.test/v1/board/del"]);
  }
});

test("Full Orbit with the age answered: everything goes as before", async () => {
  BG._setJoined(state("full", true));
  const { sent, f } = fetcher(), v = vaultClient({ base: "https://box.test", fetch: f }), r = relayClient({ base: "https://box.test", fetch: f });
  for (const p of PATHS) { await v.post(p, {}); await r.post(p, {}); }
  assert.equal(sent.length, PATHS.length * 2);
});

test("unreadable state = shut (the default reads the browser store – here there is none)", async () => {
  BG._setJoined(async () => { throw new Error("no store"); });
  await assert.rejects(BG.check("/v1/poll"));
  const fresh = await import("../logic/boxgate.js?fresh=" + Date.now());   // the module's own default, no browser store in node
  assert.equal(await fresh.allowed("/v1/poll"), false);
  assert.equal(await fresh.allowed("/v1/forget"), true);
});

test("there are only these two senders: no other fetch reaches /v1 (gateLogin: the sync test build's access code only)", () => {
  for (const f of files) {
    const s = src(f);
    if (f === "logic/vaultnet.js") {
      assert.equal((s.match(/await f\(/g) || []).length, 2, "vaultnet: post + gateLogin");
      assert.match(s, /async function post\(path, body\) \{\s*await gate\(path\);/);
      assert.match(s, /if \(test !== true\) return "net";/, "gateLogin sends nothing in the live build");
    } else if (f === "logic/relay.js") {
      assert.equal((s.match(/await f\(/g) || []).length, 1);
      assert.match(s, /async function call\(path, body = null\) \{\s*await gate\(path\);/);
    } else {
      for (const m of s.matchAll(/\bfetch\(([^)]{0,120})/g)) assert.doesNotMatch(m[1], /v1|SYNC_BASE|RELAY_BASE|\bbase\b/, `${f}: ${m[0]}`);
    }
  }
});

test("no second age question: the strip on every page with the nav (not under the camera, not on the Orbit page), the 13+ block only on the Orbit page", () => {
  const app = src("app.js"), html = src("index.html");
  assert.doesNotMatch(html, /id="age-hint"/, "no card on the start page (Oliver 12.12.2026)");
  assert.doesNotMatch(app, /ageLaterHtml/, "the start page asks no age");
  const fn = app.slice(app.indexOf("async function ageHint()"), app.indexOf("function placeStrip()"));
  assert.match(fn, /O\.needsAge\(/);
  assert.ok(fn.includes("(scan|life)"), "not under the camera, not in the life counter");
  assert.match(fn, /!h\.startsWith\(O\.FULL_ORBIT_PAGE\)/);
  assert.match(src("ui.css"), /body\.strip-on \.screen:not\(#scan\) \{ --nav: calc\(68px \+ var\(--safe-b\) \+ var\(--strip, 0px\)\); \}/);
  assert.equal(O.needsAge({ level: "full" }, null), true);
  assert.equal(O.needsAge({ level: "full" }, { v: { ok: true, t: 1 } }), false);
  assert.equal(O.needsAge({ level: "near" }, null), false);
});

test("a held-back request tells the page (onShut) with its path; what runs by itself is quiet", async () => {
  const seen = [];
  BG.onShut(p => seen.push(p));
  BG._setJoined(async () => false);
  await assert.rejects(BG.check("/v1/send?x=1"), e => e.kind === "orbit");
  await BG.check("/v1/report");   // free: goes, the page hears nothing
  assert.deepEqual(seen, ["/v1/send"]);
  BG.onShut(() => { throw new Error("the page's own trouble"); });
  await assert.rejects(BG.check("/v1/poll"), e => e.kind === "orbit");   // still held back
  BG.onShut(null);
  for (const p of ["/v1/poll", "/v1/register", "/v1/vault/put", "/v1/vault/get", "/v1/fetch", "/v1/key/abc"]) assert.equal(BG.quiet(p), true, p);
  for (const p of ["/v1/send", "/v1/dev/add", "/v1/guard/set", "/v1/board/put", "/v1/rekey"]) assert.equal(BG.quiet(p), false, p);
});

test("where a sync state stands: legal's sentence instead of „syncs“ (the account block, Data › Online backup), the page with the 13+ block alone", () => {
  const acc = src("pages/account-ui.js"), st = src("pages/settings.js"), app = src("app.js");
  assert.match(acc, /if \(paused\) h \+= \(await import\("\.\/orbitslider\.js"\)\)\.pausedLine\(\);/);
  assert.match(acc, /\$\{paused \? "" : ` · \$\{esc\(a\("ac_syncs"\)\)\}`\}/);
  assert.match(acc, /if \(devs\.length <= 1 && !paused\) h \+= p\(a\("ac_sync_line"\)\);/);
  assert.match(acc, /\$\{age \? "" : orbitTop\(id\)\}/);
  assert.match(st, /onlPaused = need \? \(await import\("\.\/orbitslider\.js"\)\)\.pausedLine\(\) : "";/);
  assert.equal(O.AGE_PAGE, "#/settings/full-orbit/age");
  // the tap's way: only with the browser's user activation, never for the quiet paths
  assert.match(app, /if \(Gate\.quiet\(path\) \|\| navigator\.userActivation\?\.isActive !== true\) return;/);
  assert.match(app, /el\.innerHTML = S\.gateHint\(ageNeeded \? "age" : "orbit"\);/);
  assert.doesNotMatch(app, /location\.hash = O\.AGE_PAGE/, "a line with a link, never a jump (Oliver 12.12.2026)");
  assert.ok(src("sw.js").includes('"./logic/boxgate.js"'), "the worker keeps the gate for offline starts");
});

test("a held-back request is no error on the page: failOf says orbit, the account page writes no line (the tap line speaks)", async () => {
  const SA = await import("../logic/syncaccount.js");
  assert.deepEqual(SA.failOf(new BG.GateError("/v1/rescue/get")), { reason: "orbit" });
  const acc = src("pages/account-ui.js");
  assert.match(acc, /: r\?\.reason === "orbit" \? ""   \/\/ the gate held it back/);
  assert.match(acc, /const errLine = e => e\?\.kind === "orbit" \|\| /);
});

test("_setJoined stays a test hook: no app file under web/scan calls it (only its definition in logic/boxgate.js)", () => {
  const all = readdirSync(dir(""), { recursive: true }).map(f => String(f).replaceAll("\\", "/"))
    .filter(f => f.endsWith(".js") && !f.startsWith("test/") && !f.includes("node_modules/"));
  assert.ok(all.includes("logic/boxgate.js") && all.includes("app.js"), "files found: " + all.length);
  const calls = all.flatMap(f => [...src(f).matchAll(/_setJoined\s*\(/g)].map(() => f));
  assert.deepEqual(calls, ["logic/boxgate.js"], "calls outside test/: " + calls.join(", "));
  assert.match(src("logic/boxgate.js"), /export function _setJoined\(fn\)/);
});

test("a wipe record not readable at the start (store.wipeHeld): NOTHING goes, the free paths neither (lead 13.12.)", async () => {
  BG._setJoined(state("full", true));
  BG._setHeld(async () => true);
  try {
    const { sent, f } = fetcher(), c = vaultClient({ base: "https://box.test", fetch: f });
    for (const p of [...SHUT_PATHS, ...BG.FREE]) await assert.rejects(c.post(p, {}), e => e.kind === "wipe" && e.status === 0, p);
    const r = fetcher(), rc = relayClient({ base: "https://box.test", fetch: r.f });
    await assert.rejects(rc.post("/v1/poll", {}), e => e.kind === "wipe");
    assert.deepEqual([...sent, ...r.sent], [], "nothing sent while the wipe is unknown");
    BG._setHeld(async () => false);   // the later look said „no record“ / finished it: the gate as before
    await c.post("/v1/poll", {});
    assert.deepEqual(sent, ["https://box.test/v1/poll"]);
  } finally { BG._setHeld(async () => false); }
});

test("store: a timed-out open is „unknown“ (OpenTimeout), never „no record“; the start's look holds the box and looks again", () => {
  const s = src("store.js");
  assert.match(s, /indexedDB\.databases\(\)\)\.some\(d => d\.name === name\)/, "a missing name is never opened (no open + abort)");
  assert.match(s, /if \(await exists\(name\) === false\) return null;/);
  assert.match(s, /name: "OpenTimeout"/);
  assert.match(s, /if \(late\) \{ r\.result\.close\(\); return; \}/, "a late answer is closed again");
  const fw = s.slice(s.indexOf("export async function finishWipe"), s.indexOf("function lookAgain"));
  assert.match(fw, /wipeUnsure = true;/);
  assert.doesNotMatch(fw, /catch\(\(\) => null\)/, "a failed read is not taken for „no record“");
  const la = s.slice(s.indexOf("function lookAgain"), s.indexOf("function lookAgain") + 700);
  assert.match(la, /if \(!job\) \{ wipeUnsure = false; return; \}/);
  assert.match(la, /await wipeRemoved\(\);[\s\S]*wipeUnsure = false;[\s\S]*location\.reload\(\)/, "found later: finished, then the start again");
  assert.match(src("logic/boxgate.js"), /if \(\(await heldFn\(\)\) === true\) throw new HoldError/);
});
