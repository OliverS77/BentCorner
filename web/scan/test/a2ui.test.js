// A2 (Oliver 08.11.) and its take-back (Oliver 13.11., PC = web): without a protection code devices are added like any
// other – „Show a code“ at once, the joining device straight on, a quiet hint; WITH a code the joining device types it
// (registered with it FIRST), as before.
globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");
const { setLang } = await import("../i18n.js");
const R = await import("../pages/rescue-ui.js");

test("ohne Schutz-Code (Oliver 13.11., A2 taken back) – D (09.12.2026): no coupling code; no setup box", () => {
  const s = src("pages/devices.js");
  // D (Oliver/legal 09.12.2026, PC = web): „Add a device“ has no halves any more – one line with an account, the
  // account key's sign-in without one
  assert.doesNotMatch(s, /html \+= `<div class="dl-halves">/);
  assert.match(s, /if \(backupOn\) html \+= sec\(t\("dl_add"\)\) \+ why\(ACC\.a\("ac_move1"\)\);/);
  assert.match(s, /why\(ACC\.a\("ac_signin_line"\)\) \+ `<div class="dl-signin">/);
  assert.doesNotMatch(s, /a2Html|a2-setup|a2-cancel/, "A2's setup box is gone");
  assert.doesNotMatch(src("i18n/devices.js"), /dl_a2/);
});

// Fassung A (A-10, 04.12.): the line under the list went – the tip comes ONCE as the notice at the top (expirynote.js)
test("ohne Schutz-Code: no line under the list any more; the notice at the top with [Set up code] (the known offer)", () => {
  const s = src("pages/devices.js");
  assert.doesNotMatch(s, /noCodeHtml|nc-setup/);
  const x = src("pages/expirynote.js");
  assert.match(x, /\(await import\("\.\/rescue-ui\.js"\)\)\.askSetup\(go\);/, "the known offer");
  const T = src("i18n/devices.js");
  assert.ok(T.includes("dl_nocode:") && T.includes("dl_nocode_setup:"));
});

// D „one account key“ (Oliver/legal 09.12.2026): no coupling code – nothing is shown, typed or read with the camera;
// the joining steps (protection code step, merge question) went with it
test("D: no coupling code on Your devices – no code shown or typed, no camera, no joining steps", () => {
  const s = src("pages/devices.js");
  for (const gone of ["function pairHtml(", "function enterHtml(", "function pairShow(", "function proceed(", "function joinState(",
    "function jcodeHtml(", "function jcodeGo(", "function couple(", "function startCam(", "export async function mountJoin(", "takePairNext"])
    assert.ok(!s.includes(gone), gone);
  assert.doesNotMatch(s, /SP\.(offer|take|fetched)\(/);
  assert.doesNotMatch(src("pages/rescue-ui.js"), /pairNext|backToPair/, "the account code page leads back to no pairing code");
  assert.doesNotMatch(src("pages/setup.js"), /leaveJoin/);
});

test("„Without protection code“ with other devices too (13.11.); with others the line that the code counts for all", () => {
  setLang("de");
  const alone = R.rescueHtml({});
  assert.match(alone, /data-rs="none"/);
  assert.ok(alone.includes("Ohne Konto-Schlüssel kommst du nur über dieses Gerät oder deine Sicherungsdatei wieder an deine Online-Sicherung – mit der Datei erst nach 14 Tagen."));
  assert.doesNotMatch(alone, /Dieser Code gilt für alle verbundenen Geräte/);
  assert.ok(src("i18n/devices.js").includes("Sind alle Geräte weg, kommst du nur noch mit deiner Sicherungsdatei an deine Online-Sicherung."), "legal 1f");
  const others = R.rescueHtml({ others: true });
  assert.match(others, /data-rs="none"/, "A2's „only alone“ is taken back");
  assert.ok(others.includes("Dieser Konto-Schlüssel gilt für alle verbundenen Geräte – zum Hinzufügen und Entfernen von Geräten brauchst du ihn ab dann auf jedem."));
  assert.ok(R.rescueHtml({ later: true, others: true }).includes("Dieser Konto-Schlüssel gilt für alle verbundenen Geräte – zum Hinzufügen und Entfernen von Geräten brauchst du ihn ab dann auf jedem."), "also when set up later");
  setLang("en");
});

test("an ID with a code: this device without one gets no request (403) – marked need_code, „Your ID“ asks for the code, no exchange", async () => {
  const FX = await import("../pages/foreign-ui.js");
  assert.equal(FX.isForeign({ need_code: true }), true);
  const s = src("logic/syncrunner.js");
  assert.match(s, /if \(e\?\.status === 403 && e\.body\?\.main_required\) \{ await G\.put\("settings", \{ id: "sync_join_wait", v: \{ need_code: true \} \}\); return "need_code"; \}/);
  assert.match(s, /jw\?\.need_code \|\|/, "no exchange while it waits for the code");
});

test("a restored device with the code removes NOBODY (lead 09.11.): joinWithCode = dev/add with sig_main, nothing else", async () => {
  const A = await import("../logic/syncaccount.js"), Id = await import("../logic/identity.js"), Rs = await import("../logic/rescue.js");
  const DK = await import("../logic/devkeys.js");
  const kv = { m: new Map(), get: async function (k) { return this.m.get(k); }, put: async function (k, v) { this.m.set(k, v); }, del: async function (k) { this.m.delete(k); } };
  DK._setDefault(kv);
  const seed = await Id.newSeed(), salt = await Rs.newSalt();
  const m = new Map([["orbit", { id: "orbit", level: "full" }], ["orbit_age", { id: "orbit_age", v: { ok: true, t: 1 } }], ["sync_seed", { id: "sync_seed", v: seed }], ["sync_guard", { id: "sync_guard", v: { set: true, request: null, salt } }],
                     ["sync_join_wait", { id: "sync_join_wait", v: { need_code: true } }]]);
  const G = { get: async (c, id) => m.get(id) || null, put: async (c, d) => { m.set(d.id, d); }, del: async (c, id) => { m.delete(id); }, all: async () => [] };
  const sent = [];
  const net = { t: () => 1800000000, post: async (p, b) => { sent.push(p); return { ok: true }; } };
  assert.deepEqual(await A.joinWithCode({ G, net, code: "Leuchtturm Kirschblüte Ahornblatt 7391 Seegras" }), { ok: true });
  assert.deepEqual(sent, ["/v1/dev/add"], "only the device's own registration – no list, no rekey, nobody removed");
  assert.equal(m.has("sync_join_wait"), false);
  assert.equal("takeOver" in A, false, "the bulk take-over is gone");
  // a wrong code: code_wrong, still waiting
  m.set("sync_join_wait", { id: "sync_join_wait", v: { need_code: true } });
  const bad = { t: () => 1, post: async () => { throw Object.assign(new Error("403"), { status: 403, body: { guard_wrong: true, main_required: true } }); } };
  await assert.rejects(A.joinWithCode({ G, net: bad, code: "falsch falsch falsch 1234" }), e => e.kind === "code_wrong");
  assert.equal(m.has("sync_join_wait"), true);
  DK._setDefault(null);
});

test("library's PC texts 09.11.: first code only alone", () => {
  setLang("de");
  assert.ok(R.rescueHtml({ err: "first_alone" }).includes("Einen ersten Konto-Schlüssel kannst du nur einrichten, solange nur dieses eine Gerät verbunden ist."));
  setLang("en");
});
