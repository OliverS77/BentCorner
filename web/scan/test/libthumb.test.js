// W3 part 1 (lead 14.11.2026): the library's keys that are not search sit in a thumb bar directly above the main nav –
// the same keys as before (no new place), none of them twice with the main nav; the choice bar says "More …" /
// "Weitere …" (never the nav's bare "More"); the bar folds with the head, not while choosing.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL(f, import.meta.url), "utf-8");
const lib = src("../lib.js"), sel = src("../lib-select.js"), html = src("../index.html"), i18n = src("../i18n.js");
const pair = key => {   // a text pair of i18n.js's TEXTS, read from the source (the table is not exported)
  const m = i18n.match(new RegExp(String.raw`\b${key}: \["([^"]*)", "([^"]*)"\]`));
  return m ? [m[1], m[2]] : null;
};
const block = (s, id) => {   // the markup of <div … id="id"> up to its closing </div> (no nested divs in these two)
  const i = s.indexOf(`id="${id}"`);
  assert.ok(i > 0, id);
  return s.slice(i, s.indexOf("</div>", i));
};
const KEYS = ["lib-sel-b", "lib-grp-b", "lib-sets-b", "lib-lists-b", "lib-display-b"];

// v2 (Oliver 16.11.2026, docs/entscheidungen/web-entschlacken.md D): no thumb bar – the same five keys behind „⋯“ next to
// the sorting, a list that opens in place; one bar at the bottom (the nav), the Scan key 40 × 40 in its middle
describe("tools behind „⋯“ (v2, before: thumb bar W3)", () => {
  test("the five keys sit in the „⋯“ list (closed at first), not in the strip; „⋯“ is in the search row after the columns", () => {
    const tools = block(lib, "lib-tools"), strip = block(lib, "lib-strip"), row = lib.slice(lib.indexOf('<div class="tools">'), lib.indexOf('<div class="ltools"'));
    for (const k of KEYS) {
      assert.ok(tools.includes(`id="${k}"`), k);
      assert.ok(!strip.includes(`id="${k}"`), k);
      assert.equal(lib.split(`id="${k}"`).length, 2, `${k} once`);
    }
    assert.ok(lib.includes('<div class="ltools" id="lib-tools" role="group" hidden>'));
    assert.ok(row.indexOf('id="lib-tools-b"') > row.indexOf('id="lib-dir"'), "„⋯“ last in the row");
    assert.ok(!lib.includes('id="lib-cols"'), "no columns key – always 3 in a row (Oliver 29.11.2026)");
    assert.ok(!lib.includes('id="lib-thumb"') && !lib.includes(".lthumb"), "no thumb bar any more");
    assert.ok(!lib.includes('id="lib-help-b"') && strip.includes('id="lib-adv-b"'));   // the "?" lives in the Advanced search (Oliver 16.11.2026)
  });

  test("the list closes with a key, a tap outside, Escape and when the head folds; „⋯“ lit while grouping or a list is on", () => {
    assert.ok(lib.includes('$("lib-tools").addEventListener("click", e => { if (e.target.closest(".tk")) toolsOpen(false); });'));
    assert.ok(lib.includes('if (!e.target.closest?.("#lib-tools, #lib-tools-b")) toolsOpen(false);'));
    assert.ok(lib.includes('if (e.key === "Escape") toolsOpen(false);'));
    assert.ok(lib.includes("if (f) toolsOpen(false);"));
    assert.ok(lib.includes('tb.classList.toggle("on", g.classList.contains("on") || lb.classList.contains("on"));'));
    assert.deepEqual(pair("lib_tools"), ["Tools", "Werkzeuge"]);
  });

  test("the nav: Library · Decks · Scan · Lists | Orbit · More – the Scan key 40 × 40 in the middle, words on one line", () => {
    const order = [...html.matchAll(/<button data-nav="([a-z]+)"/g)].map(m => m[1]);
    assert.deepEqual(order, ["lib", "decks", "scan", "trade", "more"]);
    const ui = src("../ui.css");
    assert.match(ui, /\.nav \.big svg \{ flex: none; box-sizing: border-box; width: 40px; height: 40px; padding: 9px; margin: 0; border-radius: 13px;/);
    assert.match(ui, /\.nav button \{ flex: 1; height: 56px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end;/);
    assert.match(lib, /#lib \{ --thumb: 0px \}/);
  });

  test("≤ 360 px the arrow key gives the search field its room; the same sort tapped again still turns the direction", () => {
    assert.ok(lib.includes("@media (max-width: 360px) { #lib .tools .key.dir { display: none } }"));
    assert.ok(lib.includes("if (v === sort) return toggleDir();"));
  });

  test("no key twice with the main nav: the nav's words are not the bar's", () => {
    const navKeys = [...html.matchAll(/data-nav="[^"]+"[^>]*><span data-t="([^"]+)"/g)].map(m => m[1]);
    assert.ok(navKeys.length >= 5);
    for (const k of navKeys) assert.ok(pair(k), k);
    const navWords = new Set(navKeys.flatMap(k => pair(k) || []).map(w => w.toLowerCase()));
    for (const w of [...(pair("lib_display") || []), ...(pair("sel_more") || [])]) assert.ok(!navWords.has(w.toLowerCase()), w);
    assert.deepEqual(pair("sel_more"), ["More …", "Weitere …"]);
  });


  test("choice bar: To list · To deck · For trade · More … – More holds All · None · Change · trash", () => {
    const acts = sel.slice(sel.indexOf('`<div class="sb-acts">`'), sel.indexOf("bar.innerHTML = h;"));
    assert.ok(acts.includes('key("more", t("sel_more")'));
    for (const gone of ['data-sb="all"', 'data-sb="none"', 'key("change"', 'key("trash"']) assert.ok(!acts.includes(gone), gone);
    const more = sel.slice(sel.indexOf('open === "more") {'), sel.indexOf("} else if (open) {"));
    for (const k of ["all", "none", "change", "trash"]) assert.ok(more.includes(`data-sb="${k}"`), k);
    assert.match(sel, /case "more": open = open === "more" \? null : "more"; return paint\(\);/);
  });
});

// "Slimmer app" (Oliver 16.11.2026 via Gordon, docs/entscheidungen/web-entschlacken.md): less to read, every function stays
describe("slimmer app (Oliver 16.11.2026)", () => {
  const ui = src("../ui.css"), shell = src("../shell.js"), trade = src("../pages/trade.js"), prof = src("../pages/profile.js");
  const pi = src("../i18n/profile.js"), io = src("../i18n/import.js"), set = src("../pages/settings.js"), seti = src("../i18n/settings.js"), adv = src("../lib-adv.js");

  test("B: the Scan key stays inside the nav – no negative margin of the old tall key (v2: 40 × 40, see above)", () => {
    assert.doesNotMatch(ui, /margin: -30px 0 -5px/);
    assert.doesNotMatch(ui, /\.nav \.big svg \{[^}]*margin: -/);
  });

  test("1: the start page's technical rows sit inside the closed <details>, the size line and the key outside", () => {
    const d = html.slice(html.indexOf('<details class="rs-fold" id="start-details">'), html.indexOf("</details>"));
    for (const id of ['id="spec"', 'id="info"', 'data-t="sec_phone"', 'data-t="sec_app"']) assert.ok(d.includes(id), id);
    for (const id of ['id="size-hint"', 'id="go"', 'id="bar"']) assert.ok(!d.includes(id) && html.includes(id), id);
    assert.deepEqual(pair("start_details"), ["Details", "Details"]);
  });

  test("2: Import/Export – the first row says \"Import collection\", every line under an entry is short", () => {
    assert.ok(io.includes('io_t_collection: ["Import collection", "Sammlung importieren"]'));
    const subs = [...io.matchAll(/\n  "?io_s_[a-z_-]+"?: \["([^"]*)", "([^"]*)"\]/g)];
    assert.equal(subs.length, 11);
    for (const m of subs) for (const s of [m[1], m[2]]) assert.ok(s.length <= 40, s);
  });

  test("3: Profile – legal's short Orbit line, the full text unchanged behind \"More about it\" (a <details>)", () => {
    assert.ok(pi.includes('pf_orbit_short: ["Prices, markets, friends and trading – the rings show how far your data travels.",'));
    assert.ok(pi.includes('"Preise, Märkte, Freunde und Tausch – die Ringe zeigen, wie weit deine Daten reisen."],'));
    assert.ok(pi.includes('pf_more: ["More about it", "Mehr dazu"]'));
    assert.match(prof, /<details class="rs-fold pf-orbmore"><summary>\$\{esc\(t\("pf_more"\)\)\}<\/summary><p class="orb-note">\$\{esc\(tr\("Orbit is everything that circles around your collection: prices, marketplaces, price alerts, friends and trading\. The rings show how far your data travels – Near: you fetch, Full: you share\."\)\)\}<\/p><\/details>/);
    assert.ok(prof.includes('tr("Nobody sees your profile.")'), "legal 06.11. stays");
    assert.ok(prof.indexOf("pf-orbmore") < prof.indexOf("sliderHtml({ id: \"profile\""), "the slider with its line per level follows, open");
  });

  test("4: Lists | Orbit – no \"Friends · Trade · Lists · Prices\", no \"What you're looking for.\" outside Full Orbit", () => {
    // 29.11.2026: Orbit is its own page (#/orbit, its head says "Orbit") – no top line "Orbit" over the tabs any more
    assert.ok(!trade.includes('`<p class="tr-sub"><b>Orbit</b></p>`'));
    assert.ok(!trade.includes('tr("Friends · Trade · Lists · Prices")') && !trade.includes('tr("What you\'re looking for.")'));
    assert.ok(trade.includes("wish: \"What you're looking for – friends see it if you send it.\""), "with friends on the sentence stays");
  });

  test("5 + A: the thumb key says \"Sets\"; the \"?\" left the library's head and opens inside the Advanced search", () => {
    assert.deepEqual(pair("lib_sets_key"), ["Sets", "Sets"]);
    assert.ok(lib.includes('$("lib-sets-b").textContent = t("lib_sets_key");'));
    assert.ok(!lib.includes("lib-syntax") && !lib.includes('id="lib-help-b"'));
    assert.ok(lib.includes('help: () => ({ title: t("syn_title"), html: `<div class="lsyntax">${syntaxHtml()}</div>` })'));
    assert.ok(adv.includes('<details class="rs-fold advhelp"'));
    assert.doesNotMatch(lib, /#lib \.ltools \.tk \{[^}]*overflow-wrap: anywhere/, "no break inside a word");
  });

  test("6: More – Undo / Redo only while there is something; the grey Undo row with its reason stays", () => {
    assert.ok(shell.includes("const undoRow = Undo.canUndo() || why ? `<button id=\"more-undo\""));
    assert.ok(shell.includes("const redoRow = Undo.canRedo() ? `<button id=\"more-redo\""));
    assert.ok(shell.includes('if (undoRow || redoRow) list.insertAdjacentHTML("afterbegin", undoRow + redoRow + `<i class="msep" aria-hidden="true"></i>`);'));
  });

  test("7: Settings – the mini game's section is \"Minispiel\", the card game's row is gone (0.9.15 l, Oliver 11.12.: the bar at the top)", () => {
    assert.ok(set.includes('F("game", t("sec_minigame"),') && !set.includes('link("#/games", t("set_game"),'));
    assert.ok(seti.includes('sec_minigame: ["Mini game", "Minispiel"]') && seti.includes('set_game: ["Game", "Spiel"]'));
  });

  test("Start: the empty loading bar stays hidden until the download starts (lead 16.11.2026)", () => {
    const app = src("../app.js");
    assert.ok(html.includes('<div class="bar" hidden><i id="bar"></i></div>'));
    assert.ok(app.includes('function barShown() { $("bar").parentElement.hidden = aiReady || (dlState !== "loading" && !pct()); }'));
    assert.ok(app.includes("  b.textContent = t(b.dataset.t, { p: pct() });\r\n  barShown();") || app.includes("  b.textContent = t(b.dataset.t, { p: pct() });\n  barShown();"));
  });

  test("C: the Sets key wears the PC's \"bars\" glyph (three bars getting shorter), not the grid that looked like a QR code", () => {
    const m = /#lib \[data-ic="sets"\] \{ --ic: url\("([^"]+)"\) \}/.exec(lib);
    assert.ok(m, "the sets glyph");
    const svg = decodeURIComponent(m[1]);
    assert.equal((svg.match(/<rect /g) || []).length, 3);
    assert.ok(svg.includes("width='18'") && svg.includes("width='10.8'") && svg.includes("width='4.5'"));
    assert.ok(!svg.includes("stroke-dasharray"));
  });
});

// the home screen strip (Oliver 16.11.2026, docs/entscheidungen/home-hinweis.md) and the stray mark in the mode bar
describe("home screen strip + mode bar dot (16.11.2026)", () => {
  const app = src("../app.js"), ui = src("../ui.css");
  test("the strip went with the home screen page (Oliver 12.12.2026): nothing of it left in the page, the styles or the texts", () => {
    assert.ok(html.includes('<div class="go"><button class="key big" id="go"'));
    for (const [name, text] of [["index.html", html], ["ui.css", ui], ["app.js", app], ["i18n.js", i18n]])
      assert.ok(!/hhint|home-hint|homeHint|hintShown|hh_ask|hh_ios/.test(text), name);
    assert.deepEqual(pair("more_home"), ["Add to home screen", "Auf den Home-Bildschirm"]);
  });
  test("the mode bar's 44 px tap area is ::after (no stray mark at the top left); a lamp before every mode like the PC (Oliver 29.11.2026)", () => {
    assert.ok(lib.includes('#lib .lmodes button::after { content: ""; position: absolute; inset: -3px 0 }'));
    assert.ok(lib.includes("#lib .lmodes button::before { content: \"\"; display: inline-block; width: 7px; height: 7px;"), "a ring before every mode");
    assert.ok(lib.includes("#lib .lmodes button.on::before { background: var(--hi); border-color: var(--hi);"), "the chosen one lit");
    assert.ok(!lib.includes("#lib .lmodes button.on::before { display: none }"));
  });
});
