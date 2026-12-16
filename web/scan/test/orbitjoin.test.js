// The way up to Full Orbit (orbitslider.js joinHtml – variant B, Oliver 30.11.2026; legal's sentence and rules 30.11.):
// two switches, never on beforehand; with the age answered on this device only „Understood“, carrying the terms line.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

globalThis.window ??= globalThis;
globalThis.document ??= { documentElement: { lang: "de", classList: { contains: () => false } }, getElementById: () => null,
                          querySelector: () => null, querySelectorAll: () => [], addEventListener() {} };
globalThis.localStorage ??= { getItem: () => "de", setItem() {}, removeItem() {} };
globalThis.location ??= { hash: "", search: "" };
globalThis.addEventListener ??= () => {};
globalThis.matchMedia ??= () => ({ matches: false });

const { joinHtml, ageLaterHtml, wayUpHtml } = await import("../pages/orbitslider.js");
const sws = h => [...h.matchAll(/<input type="checkbox" role="switch" (data-[a-z]+)="(age|ok)"( checked)?>/g)].map(m => [m[1], m[2], !!m[3]]);

test("no answer yet: the 13+ block (terms, switch, note) and the „Understood“ block – both switches off", async () => {
  const h = joinHtml({ askAge: true });
  assert.equal((h.match(/class="orb-consent/g) || []).length, 2);
  assert.deepEqual(sws(h), [["data-act", "age", false], ["data-act", "ok", false]]);
  assert.match(h, /orb-age13[^>]*>.*orb-terms.*orb-agenote/s, "terms line + note in the 13+ block");
  assert.ok(h.includes("Friends see your name, your card back and the names of your lists, binders and decks – and can report them to us."));
  assert.match(h, /<span>Understood<\/span>/);
  // legal's German, word for word (30.11.2026), and „Verstanden“ (not „Einverstanden“)
  const src = (await import("node:fs")).readFileSync(new URL("../pages/orbitslider.js", import.meta.url), "utf-8");
  assert.ok(src.includes("\"Freunde sehen deinen Namen, deine Kartenrückseite und die Namen deiner Listen, Binder und Decks – und können sie uns melden.\""));
  assert.ok(src.includes('orb_ok_key: ["Understood", "Verstanden"]'));
  assert.doesNotMatch(h, /<button/, "no key that could switch it on by itself");
});

test("the age answered on this device: only „Understood“, with the terms line, no note", () => {
  const h = joinHtml({ askAge: false, attr: "data-su" });
  assert.equal((h.match(/class="orb-consent/g) || []).length, 1);
  assert.deepEqual(sws(h), [["data-su", "ok", false]]);
  assert.match(h, /orb-ok[^>]*>[^]*orb-terms/);
  assert.doesNotMatch(h, /orb-agenote|orb-age13/);
});

test("the switches show what was turned this visit, the flash only where asked", () => {
  const h = joinHtml({ askAge: true, ageTick: true, understood: false, flashOk: true });
  assert.deepEqual(sws(h).map(x => x[2]), [true, false]);
  assert.match(h, /orb-ok flash/);
  assert.doesNotMatch(h, /orb-age13 flash/);
});

// legal 30.11.2026: on the profile the switch turns Full Orbit on – the grey line says so, in both cases; the setup's
// "Next" does it there (no line)
test("the profile's line „This switches on Full Orbit.“ under the „Understood“ block – with and without the 13+ one", () => {
  for (const askAge of [true, false]) {
    const h = joinHtml({ askAge, hint: true });
    assert.match(h, /orb-ok[^>]*>[^]*<span>Understood<\/span><\/label><p class="orb-note orb-joinhint">This switches on Full Orbit\.<\/p><\/div>$/);
  }
  assert.doesNotMatch(joinHtml({ askAge: true, attr: "data-su" }), /orb-joinhint/, "the setup: none");
  const src = readFileSync(new URL("../pages/orbitslider.js", import.meta.url), "utf-8");
  assert.ok(src.includes('orb_join_hint: ["This switches on Full Orbit.", "Damit schaltest du den Ganzen Orbit ein."]'));
});

// legal 30.11.2026: „Understood“ is never kept – a new visit, a saved level and leaving the Full tile start it off again;
// going back down stays possible at any time (choose: only the way UP waits for the switches)
test("„Understood“ is never kept; going down never waits for the switches", () => {
  const prof = readFileSync(new URL("../pages/profile.js", import.meta.url), "utf-8");
  const reset = "ageTick = false; understood = false; okSeen = false;";
  const body = (s, from, to) => s.slice(s.indexOf(from), s.indexOf(to, s.indexOf(from) + 1));
  assert.ok(body(prof, "async show(el, p) {", "listenBinders(drawBinders);").includes(reset), "profile: every visit");
  assert.ok(body(prof, "async function save(lv) {", "await ctx.store.global.put(COLL, next);").includes(reset), "profile: after saving");
  const choose = body(prof, "function choose(lv) {", "\n}\n");
  assert.ok(choose.includes('if (lv !== "full") { ' + reset + " }"), "profile: leaving the Full tile");
  assert.match(choose, /if \(lv === "full" && orbit\.level\(rec\) !== "full"\) \{ pick = lv; draw\(\); return; \}/, "only the way up waits");
  const setup = readFileSync(new URL("../pages/setup.js", import.meta.url), "utf-8");
  assert.ok(body(setup, "async show(el, params) {", "const get = k").includes(reset), "setup: every visit");
  assert.ok(setup.includes('if (pick !== "full") { ' + reset + " }"), "setup: leaving the Full tile");
  assert.match(setup, /return want === "full" && orbit\.level\(rec\) !== "full" && !ready\(\) \? orbit\.level\(rec\) : want;/, "setup: only the way up waits");
  assert.doesNotMatch(prof + setup, /put\([^)]*understood|understood[^;]*withAge|"orb_ok"|orbit_ok/, "„Understood“ is never stored");
});

// lead/legal 30.11.2026: already in Full Orbit without an age answer – legal's sentence and the 13+ block (never on
// beforehand), no „Understood“, no terms line; the switch stores the Yes only (the level stays), then the block goes
test("already in Full Orbit, no age answer: the sentence + 13+ only; the switch stores the Yes, the level stays", () => {
  const h = ageLaterHtml({});
  assert.equal((h.match(/class="orb-consent/g) || []).length, 1);
  assert.deepEqual(sws(h), [["data-act", "age", false]]);
  assert.ok(h.includes("Friends see your name, your card back"));
  // legal 12.12.2026, word for word, in front: nothing goes to the box until the age is answered (logic/boxgate.js)
  assert.ok(h.indexOf("Sync is paused until you confirm your age.") > 0 && h.indexOf("Sync is paused") < h.indexOf("Friends see"));
  assert.match(h, /orb-agenote/);
  assert.doesNotMatch(h, /Understood|orb-terms|orb-joinhint|<button/);
  const prof = readFileSync(new URL("../pages/profile.js", import.meta.url), "utf-8");
  // the switch: the age stored (orbit.withAge) – saving the level only on the way up with „Understood“
  const sw = prof.slice(prof.indexOf('root.querySelector("[data-act=age]")'), prof.indexOf('root.querySelector("[data-act=ok]")'));
  assert.match(sw, /if \(ageTick\) \{ age = orbit\.withAge\(\); await ctx\.store\.global\.put\(COLL, age\); if \(orbit\.level\(rec\) === "full"\) dispatchEvent\(new Event\("bc-orbit"\)\); \}/);
  assert.match(sw, /if \(ageTick && pick === "full" && understood\) return save\("full"\);/, "the level only with pick full + Understood");
});

// Gordon 30.11.2026: every state as a fixed case – page {profile, setup} × level {core, near, full} × age answer {none, Yes}
// × picking Full {no, yes}: what shows, that nothing is on beforehand, which switches there are (what turning them stores:
// "age" = the Yes only; "ok" = with the age switch / a stored Yes it switches Full Orbit on – profile at once, setup with
// „Next“; tested in the source checks above). legal 30.11.: Full + Yes = the sentence grey for good, never twice.
const SEE = "Friends see your name, your card back and the names of your lists, binders and decks – and can report them to us.";
for (const page of ["profile", "setup"]) for (const cur of ["core", "near", "full"]) for (const ageOk of [false, true]) for (const picking of [false, true]) {
  const pick = picking ? "full" : null;
  const want = picking && cur !== "full" ? { kind: "join", sw: ageOk ? ["ok"] : ["age", "ok"], see: 1, terms: 1, hint: page === "profile" ? 1 : 0 }
    : page === "profile" && cur === "full" ? (ageOk ? { kind: "note", sw: [], see: 1, terms: 0, hint: 0 } : { kind: "later", sw: [], see: 0, terms: 0, hint: 0 })
    : { kind: "none", sw: [], see: 0, terms: 0, hint: 0 };
  test(`${page} · ${cur} · ${ageOk ? "Yes stored" : "no answer"} · ${picking ? "picking Full" : "not picking"} → ${want.kind}`, () => {
    const r = wayUpHtml({ page, cur, pick, ageOk });
    assert.equal(r.kind, want.kind);
    const s = sws(r.html);
    assert.deepEqual(s.map(x => x[1]), want.sw);
    assert.ok(s.every(x => x[2] === false), "nothing on beforehand");
    assert.ok(s.every(x => x[0] === (page === "setup" ? "data-su" : "data-act")));
    assert.equal(r.html.split(SEE).length - 1, want.see, "the sentence – once or not at all");
    assert.equal((r.html.match(/orb-terms/g) || []).length, want.terms);
    assert.equal((r.html.match(/orb-joinhint/g) || []).length, want.hint);
    assert.doesNotMatch(r.html, /<button/, "no key that could switch on by itself");
    if (want.kind === "note") assert.match(r.html, /^<p class="orb-note orb-seenote">/);
    if (want.kind === "later") assert.match(r.html, /^<p class="orb-paused orb-pausedline">.*href="#\/settings\/full-orbit\/age"/, "the sentence with the way to the Orbit page");   // Oliver 12.12.2026
  });
}
test("the pages use wayUpHtml (one place for every state)", () => {
  const prof = readFileSync(new URL("../pages/profile.js", import.meta.url), "utf-8");
  const setup = readFileSync(new URL("../pages/setup.js", import.meta.url), "utf-8");
  assert.match(prof, /const ageRow = wayUpHtml\(\{ page: "profile", cur, pick, ageOk: orbit\.ageOk\(age\)/);
  assert.match(setup, /const ageRow = wayUpHtml\(\{ page: "setup", cur: orbit\.level\(rec\), pick: lv, ageOk: orbit\.ageOk\(age\)/);
});
