// The home screen page (Oliver 12.12.2026 via Gordon/lead, docs/entscheidungen/web-beta.md): one page for both phones,
// marketing's version 2 word for word (legal ok 12.12.), our own drawings, the browser's install key only when it is
// offered, the iPhone's note behind ONE switch, the start page's strip gone, the last row of „More“.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { addTexts } from "../i18n.js";
import T from "../i18n/setup.js";
import { homeHtml } from "../pages/homescreen.js";

addTexts(T);
const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");
const count = (s, part) => s.split(part).length - 1;

test("marketing's version 2, word for word, EN and DE – the word is „Web-App“", () => {
  const want = {
    su_home_h: ["Put the web app on your home screen", "Als Web-App auf den Home-Bildschirm"],
    su_home_sub: ["Then Bent°Corner opens with one tap.", "Dann startet Bent°Corner mit einem Tipp."],
    su_home_a1: ["Tap ⋮", "⋮ antippen"],
    su_home_a2: ["“Install app”", "„App installieren“"],
    su_home_a3: ["“Install” – done!", "„Installieren“ – fertig!"],
    su_home_i1: ["Tap Share ⬆", "Teilen ⬆ antippen"],
    su_home_i2: ["“Add to Home Screen”", "„Zum Home-Bildschirm“"],
    su_home_i3: ["“Add” – done!", "„Hinzufügen“ – fertig!"],
    su_home_ios_note: ["Safari and the home screen keep separate collections. Already have cards in Safari? Save them as a file first.",
                       "Safari und Home-Bildschirm haben getrennte Sammlungen. Schon Karten in Safari? Erst als Datei sichern."],
    su_home_foot: ["It's still a website – just with its own icon on your home screen. No app store involved.",
                   "Es bleibt eine Webseite – nur mit eigenem Symbol auf dem Home-Bildschirm. Kein Store nötig."],
    su_home_done: ["Done", "Fertig"],
    su_home_later: ["Later", "Später"],
  };
  for (const [k, v] of Object.entries(want)) assert.deepEqual(T[k], v, k);
  assert.equal(T.su_home_ios, undefined, "the old one-line step text is gone");
});

test("iPhone: three drawn steps, the note, legal's line – no install key (Safari has no such offer)", () => {
  const h = homeHtml("ios", { offered: false });
  assert.equal(count(h, '<b class="n"'), 3);
  assert.equal(count(h, '<div class="pic">'), 3);
  assert.equal(count(h, 'class="arrow"'), 2, "an arrow from one step to the next");
  assert.ok(h.includes("Tap Share <svg class=\"su-share\""), "⬆ is drawn as our share sign, not left to a font");
  assert.ok(!h.includes("⬆"));
  assert.ok(h.includes("“Add to Home Screen”") && h.includes("“Add” – done!"));
  assert.ok(h.includes('<p class="su-hnote">') && h.includes("Safari and the home screen keep separate collections."));
  assert.ok(h.includes("It&#39;s still a website") || h.includes("It's still a website") || h.includes("It&apos;s still a website"));
  assert.ok(!h.includes('data-su="install"'));
  assert.ok(h.indexOf("su-hnote") < h.indexOf("still a website"), "the note stands above the small line");
});

test("Android: the browser offers it -> ONE key and no steps; no offer -> the three steps through the menu; never the iPhone's note", () => {
  const key = homeHtml("prompt", { offered: true });
  assert.equal(count(key, 'data-su="install"'), 1);
  assert.ok(key.includes(">Install</button>"));
  assert.equal(count(key, '<b class="n"'), 0, "the steps are the fallback only");
  const steps = homeHtml("android", { offered: false });
  assert.equal(count(steps, '<b class="n"'), 3);
  assert.ok(steps.includes("Tap ⋮") && steps.includes("“Install app”") && steps.includes("“Install” – done!"));
  assert.ok(!steps.includes('data-su="install"'), "no key without the browser's offer (legal 12.12.)");
  // the offer was used up (not taken): the same page falls back to the steps
  assert.equal(count(homeHtml("prompt", { offered: false }), '<b class="n"'), 3);
  for (const h of [key, steps]) {
    assert.ok(!h.includes("su-hnote"));
    assert.ok(h.includes("No app store involved."));
  }
});

test("our own drawings only: inline SVG, no image file, no other company's name in a picture", () => {
  for (const h of [homeHtml("ios"), homeHtml("android"), homeHtml("prompt", { offered: true })]) {
    assert.ok(!/<img|url\(|href=/.test(h));
    assert.ok(!/Apple|Safari<|Chrome|Google|Android/.test(h.replace(/Safari and the home screen/, "")), "names only as words in legal's note");
  }
});

test("built so the open iPhone facts change in ONE place: the note's switch in logic/setup.js, the names in i18n/setup.js", () => {
  const page = src("../pages/homescreen.js"), logic = src("../logic/setup.js");
  assert.ok(logic.includes("export const HOME_IOS_NOTE = true;"));
  assert.ok(page.includes("(ios && HOME_IOS_NOTE ?"));
  assert.ok(!/Zum Home-Bildschirm|Add to Home Screen|App installieren|Install app/.test(page), "no menu name in the page's code");
});

test("the setup: „Done“ and „Later“ both go on; the install window only on its key's tap; alone from „More“ nothing of the setup is written", () => {
  const p = src("../pages/setup.js");
  assert.ok(p.includes('return homePage(homeNow(), { offered: I.offered() }) + keys(key("next", t("su_home_done"), true), key("skip", t("su_home_later")));'));
  assert.ok(p.includes('on("install", async () => { const r = await I.install(); if (r === "accepted") leaveHome(); else draw(); });'));
  assert.equal(count(p, "I.install()"), 1, "nothing else opens the browser's window");
  assert.ok(p.includes('solo = params?.path?.[0] === "home";'));
  assert.ok(p.includes('if (!S.homeOffered(homeNow())) { ctx.nav.replace("#/lib"); return; }'), "installed meanwhile: no page");
  const soloPart = p.slice(p.indexOf("if (solo) {   // from „More“"), p.indexOf("ageTick = false; understood = false; okSeen = false;"));
  assert.ok(!soloPart.includes(".put("), "the page alone stores nothing");
  assert.ok(p.includes('skip = (S.homeOffered(homeNow()) ? [] : ["home"]).concat(S.entrySkip(entry));'), "not on a PC, not when installed");
});

test("„More“: the last row, before the beta lines, only while there is a page to show", () => {
  const sh = src("../shell.js");
  const row = sh.indexOf('data-more="setup/home"'), beta = sh.indexOf('<p class="mbeta">'), rows = sh.indexOf("list.innerHTML = MORE_GROUPS");
  assert.ok(rows > 0 && row > rows && beta > row);
  assert.ok(sh.includes("if (homeOffered(homeKind({ ua: navigator.userAgent, standalone: Install.standalone(), prompt: Install.offered(),"));
});
