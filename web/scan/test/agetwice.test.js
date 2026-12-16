// .148 (Oliver/legal 11.12.): Full Orbit on and the age confirmed on this device – no 13+ and no „Understood“ again, on
// any web way (sign in in the setup after emptying, Settings › Account, Your devices, the account switch, the way up).
// Plus round 2: „This device keeps everything.“ bold in the ask; „{Acc} deleted …“ a success line once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(`../pages/${f}`, import.meta.url), "utf8");

test("setup „I have an account“: Full Orbit already on + age confirmed -> no switches, the field on at once", () => {
  const S = src("setup.js");
  assert.ok(S.includes('const already = orbit.level(rec) === "full" && orbit.ageOk(age);'));
  assert.ok(S.includes('if (already && !haveFull) { haveFull = true; havePrev = "full"; }'), "havePrev full: leaving never lowers the level");
  assert.ok(S.includes('(already ? "" : joinHtml({ askAge: !orbit.ageOk(age) || ageTick, ageTick, understood, attr: "data-su" }))'));
});
test("Settings › Account and Your devices: the switches only without Full Orbit (or while being switched on here)", () => {
  assert.ok(src("account-ui.js").includes("const html = full && !ui.addOk ? (ageOk && !ui.addAge ? \"\" : ageLaterHtml("));   // 0.9.14: consent()
  assert.ok(src("devices.js").includes("if (!full || !ageOk || addOk) {"));   // scanner 12.12.: Full without the age answer asks too
  assert.ok(src("devices.js").includes("addAllowed = (full && ageOk) || addOk;"));
  for (const f of ["account-ui.js", "devices.js"]) assert.ok(/askAge: !ageOk \|\|/.test(src(f)), f + ": 13+ only without the confirmation");
});
test("the way up (setup, profile): no join block while Full Orbit is on already", () => {
  const O = src("orbitslider.js");
  assert.ok(O.includes('const joining = pick === "full" && cur !== "full";'));
  assert.ok(O.includes("askAge: !ageOk || ageTick"));
});
test("the account switch asks no age (no switches in its way)", () => {
  const U = src("account-ui.js");
  const sw = U.slice(U.indexOf("accswitch.js"), U.indexOf("accswitch.js") + 3000);
  assert.ok(!/joinHtml|orbitSwitches|orb-age13/.test(sw));
});
test("round 2: the keep line bold in the ask; the deleted line goes when the page is left or at „Create“", () => {
  const U = src("account-ui.js"), S = src("settings.js");
  assert.ok(U.includes('`<p class="why"><b>${esc(a("ac_del6"))}</b></p>`'));
  assert.ok(/if \(k === "create"\) \{[^}]*\}\s*ui\.delDone = false;/.test(U));   // 0.9.14: after the Full Orbit check
  assert.ok(/"delAsk", "delDone", "err"/.test(S), "leaveAccount drops it");
});
test("setup „I have an account“: leaving the page resets both switches – „Back“ then „Next“ never shows them on (scanner 12.12.)", () => {
  const S = src("setup.js");
  const leave = S.slice(S.indexOf('if (step === "have" && s !== "have") {'), S.indexOf("step = S.STEPS.includes(s) ? s : S.DONE;"));
  assert.ok(leave.includes("await haveOff();"), "the level of before");
  assert.ok(leave.includes("ageTick = false; understood = false; okSeen = false;"), "the switches off for the next visit");
  // the same reset as when the page is shown anew (legal 30.11.: never kept from an earlier visit)
  assert.ok(S.includes("ageTick = false; understood = false; okSeen = false;   // never kept from an earlier visit (legal 30.11.)"));
  // the age itself stays answered on the device: the next visit asks only „Understood“
  assert.ok(S.includes('(already ? "" : joinHtml({ askAge: !orbit.ageOk(age) || ageTick, ageTick, understood, attr: "data-su" }))'));
});
