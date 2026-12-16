// The box lock against the shared vectors (Backlog r, legal 12.12.2026): web/scan/test/boxgate-vectors.json is
// byte-equal with the PC's docs/web/boxgate-vectors.json (tests/test_box_gate_age.py reads that one). The lists, every
// case, the four states and the texts word for word – a change on one side fails here until both sides agree.
//     node --test --test-force-exit web/scan/test/boxgatevectors.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "de", classList: { contains: () => false } }, getElementById: () => null,
                          querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.localStorage ??= { getItem: () => "de", setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "", search: "" };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });

const BG = await import("../logic/boxgate.js");
const O = await import("../logic/orbit.js");
const S = await import("../pages/orbitslider.js");
const I = await import("../i18n.js");

const FILE = new URL("./boxgate-vectors.json", import.meta.url);
const PC_COPY = new URL("../../../docs/web/boxgate-vectors.json", import.meta.url);   // only where both branches meet
const RAW = readFileSync(FILE);
const V = JSON.parse(RAW.toString("utf-8"));
const src = p => readFileSync(new URL("../" + p, import.meta.url), "utf-8");
const ageRec = age => age ? { v: { ok: true, t: 1 } } : null;
// the app's choice of hint, as app.js has it: joined → nothing held back; else needsAge → "age", else "orbit"
const stateOf = (rec, aRec) => O.joined(rec, aRec) ? "ok" : O.needsAge(rec, aRec) ? "age" : "orbit";
const kindOf = async path => (await BG.allowed(path)) ? "free" : BG.quiet(path) ? "quiet" : "locked";
const plain = s => s.replace(/<[^>]+>/g, "");

test("the file: plain UTF-8 with LF, no BOM, kept so by .gitattributes – and byte-equal with the PC's copy where it is here", () => {
  assert.ok(!RAW.includes(13), "no CR");
  assert.notDeepEqual([...RAW.subarray(0, 3)], [0xef, 0xbb, 0xbf], "no BOM");
  assert.ok(readFileSync(new URL("../../../.gitattributes", import.meta.url), "utf-8").includes("web/scan/test/boxgate-vectors.json text eol=lf"));
  if (existsSync(PC_COPY)) assert.ok(readFileSync(PC_COPY).equals(RAW), "docs/web/boxgate-vectors.json differs from web/scan/test");
});

test("the lists are the vectors: FREE, QUIET and the quiet prefix", () => {
  assert.deepEqual([...BG.FREE].sort(), [...V.free].sort());
  assert.equal(BG.FREE.size, 7);
  assert.deepEqual([...BG.QUIET].sort(), [...V.quiet].sort());
  assert.deepEqual(V.quiet_prefix, ["/v1/key/"]);
  for (const pre of V.quiet_prefix) assert.ok(src("logic/boxgate.js").includes(`p.startsWith("${pre}")`), pre);
});

test("every case, not joined: free goes, quiet is held back without a hint, locked is held back with the hint", async () => {
  assert.ok(V.cases.length >= 40, "cases: " + V.cases.length);
  BG._setJoined(async () => false);
  const shut = [];
  BG.onShut(p => shut.push(p));
  try {
    for (const c of V.cases) {
      assert.equal(await kindOf(c.path), c.kind, c.path);
      if (c.kind === "free") await BG.check(c.path);
      else await assert.rejects(BG.check(c.path), e => e.kind === "orbit" && e.path === c.path, c.path);
    }
    // what the page does with a held-back path: app.js shows the hint only for the non-quiet ones
    assert.deepEqual(shut.filter(p => !BG.quiet(p)), V.cases.filter(c => c.kind === "locked").map(c => c.path));
    assert.ok(src("app.js").includes("if (Gate.quiet(path) || navigator.userActivation?.isActive !== true) return;"));
  } finally { BG.onShut(null); }
});

test("every case, joined: everything goes", async () => {
  BG._setJoined(async () => true);
  for (const c of V.cases) assert.equal(await BG.allowed(c.path), true, c.path);
});

test("the four states: joined only with Full Orbit and the age answer; the hint says age only in Full Orbit", async () => {
  assert.equal(V.states.length, 4);
  for (const c of V.states) {
    const rec = { level: c.level }, aRec = ageRec(c.age);
    assert.equal(stateOf(rec, aRec), c.state, JSON.stringify(c));
    assert.equal(O.joined(rec, aRec), c.state === "ok", JSON.stringify(c));
    const G = { get: async (_s, id) => id === "orbit" ? rec : id === "orbit_age" ? aRec : null };
    assert.equal(await O.isJoined(G), c.state === "ok", JSON.stringify(c));
  }
  // app.js: ageNeeded = orbit.needsAge(...) and the hint follows it
  assert.ok(src("app.js").includes('const need = O.needsAge(await g.get("settings", "orbit")'));
  assert.ok(src("app.js").includes('S.gateHint(ageNeeded ? "age" : "orbit")'));
});

test("the texts word for word, English and German (the web's link markup aside)", () => {
  const want = { gate_orbit: () => S.gateHint("orbit"), gate_age: () => S.gateHint("age"),
                 orb_paused: () => I.t("orb_paused"), orb_age_go: () => I.t("orb_age_go") };
  assert.deepEqual(Object.keys(V.texts).sort(), Object.keys(want).sort());
  const before = I.getLang();
  try {
    for (const [i, lang] of [[0, "en"], [1, "de"]]) {
      I.setLang(lang);
      for (const [key, f] of Object.entries(want)) assert.equal(plain(f()), V.texts[key][i], `${key} (${lang})`);
    }
  } finally { I.setLang(before); }
  assert.match(S.gateHint("orbit"), new RegExp(`<a href="${O.FULL_ORBIT_PAGE}">`));
  assert.match(S.gateHint("age"), new RegExp(`<a href="${O.AGE_PAGE}">`));
});
