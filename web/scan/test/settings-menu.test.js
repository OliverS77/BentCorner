// 0.9.15 l (Oliver 11.12.2026, docs/entscheidungen/web-einstellungen-menue.md): Settings as a phone menu – the list of
// sections, each section its own page (#/settings/<section>) sliding in from the right; no "Game" row.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = f => fs.readFileSync(path.join(WEB, f), "utf8");
const js = src("pages/settings.js"), css = src("css/settings.css");

test("no „Game“ row in Settings – the game is picked in the bar at the top", () => {
  assert.doesNotMatch(js, /t\("set_game"\)/);
  assert.doesNotMatch(js, /link\("#\/games"/);
});

test("the list: one row per section, a tap goes to the section's own address (back = the list)", () => {
  assert.match(js, /class="st-mrow" data-row="\$\{esc\(key\)\}"/);
  assert.match(js, /\.st-mrow"\)\) b\.addEventListener\("click", \(\) => ctx\.nav\.go\("#\/settings\/" \+ b\.dataset\.row\)\)/);
  // a search hit's path goes there too (one history step), never just opens something in place
  assert.match(js, /function jump\(key, i\) \{[\s\S]{0,200}?ctx\.nav\.go\("#\/settings\/" \+ key\);/);
});

test("Mini game: one switch drops its row and page (Oliver's answer is open)", () => {
  assert.match(js, /const MINIGAME = true;/);
  assert.match(js, /\(MINIGAME \? F\("game", t\("sec_minigame"\)/);
});

test("lamps go to the list's row only – never to a section page (data-fold is the page)", () => {
  assert.doesNotMatch(js, /\[data-fold="[a-z]+"\]'\)\?\.classList\.toggle\("st-lamp"/);
  assert.match(js, /const lampAt = \(key, on\) => root\?\.querySelector\(`\.st-mrow\[data-row="\$\{key\}"\]`\)/);
});

test("fixed places: two layers, each its own scroller; the page never scrolls sideways; arriving = no slide", () => {
  assert.match(css, /#page-settings \.pbody \{ position: relative; overflow: clip; padding: 0; \}/);
  assert.match(css, /#page-settings \.st-l1, #page-settings \.st-l2 \{ position: absolute; inset: 0; overflow-y: auto;/);
  assert.match(css, /#page-settings \.st-in \.st-l2 \{ transform: none;/);
  assert.match(css, /#page-settings \.st-now \.st-l1, #page-settings \.st-now \.st-l2 \{ transition: none; \}/);
  assert.match(js, /const slide = here && want !== sub;/);
  assert.match(js, /hide\(\) \{ here = false; \}/);
  // a redraw keeps each layer where it was (Oliver's finding 5: no jump to the top)
  assert.match(js, /const y1 = root\.querySelector\("\.st-l1"\)\.scrollTop, y2 = pages\.scrollTop;/);
  const flash = js.slice(js.indexOf("function showFlash"), js.indexOf("async function used"));
  assert.doesNotMatch(flash, /scrollIntoView\(/);   // only the section layer scrolls
});

test("the head: the section's name, a size smaller, at most two lines – the head keeps its height", () => {
  assert.match(js, /h\.textContent = p \? p\.dataset\.t : t\("pg_settings"\); h\.classList\.toggle\("st-subh", !!p\);/);
  assert.match(css, /h1\.st-subh \{ font-size: 19px; line-height: 1\.18;/);
  assert.match(css, /-webkit-line-clamp: 2;/);
});

test("the help's „Storage“ opens Data directly", () => {
  assert.match(src("pages/help.js"), /data-go="#\/settings\/data"><span>\$\{esc\(t\("set_storage"\)\)\}/);
});
