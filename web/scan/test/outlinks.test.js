// Links that leave the app carry „ ↗“ (Oliver 10.12.2026, 0.9.14; PC = scanner's qform.label): a new browser tab
// (target="_blank") or the mail app (mailto:) – never › or →; links inside the app (#/…) carry none.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { OUT, outLinks } from "../i18n.js";
import { missing } from "./skipprivate.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NB = "\u00a0";

test("outLinks: adds „ ↗“ to outside links, drops a › in its place, leaves app links and arrowed links alone", () => {
  assert.equal(OUT, NB + "↗");
  assert.equal(outLinks(`<a href='/nutzung.html' target='_blank' rel='noopener'>terms of use ›</a>`),
    `<a href='/nutzung.html' target='_blank' rel='noopener'>terms of use${OUT}</a>`);
  assert.equal(outLinks(`<a href='mailto:hello@bentcorner.app'>hello@bentcorner.app</a>`),
    `<a href='mailto:hello@bentcorner.app'>hello@bentcorner.app${OUT}</a>`);
  const row = `<a class="lrow" href="/x.html" target="_blank" rel="noopener"><span>X</span><b class="chev">↗</b></a>`;
  assert.equal(outLinks(row), row, "a row with its ↗ stays");
  const inApp = `<a href="#/help/licenses" data-go="#/help/licenses">Licenses</a>`;
  assert.equal(outLinks(inApp), inApp, "in the app: no arrow");
  assert.equal(outLinks(`a <a href="https://x" target="_blank">x${OUT}</a> b`), `a <a href="https://x" target="_blank">x${OUT}</a> b`, "once only");
});

// every target="_blank" / mailto: in the code: the arrow on that line (or the next), OUT, or the text goes through outLinks
const files = d => readdirSync(d).flatMap(f => {
  const p = join(d, f);
  if (statSync(p).isDirectory()) return ["test", "vendor", "i18n", "models", "data"].includes(f) ? [] : files(p);
  return p.endsWith(".js") ? [p] : [];
});
test("every outside link in the code carries ↗ (OUT, ↗ or outLinks)", () => {
  const bad = [];
  for (const p of files(ROOT)) {
    if (p.endsWith("i18n.js")) continue;   // the definitions
    const lines = readFileSync(p, "utf8").split(/\r?\n/);
    lines.forEach((l, i) => {
      if (!/target=\\?["']?_blank|href=\\?["']mailto:/.test(l)) return;
      if (/^\s*\/\//.test(l)) return;
      const near = l + (lines[i + 1] || "");
      if (/OUT|↗|outLinks\(/.test(near)) return;
      bad.push(`${relative(ROOT, p)}:${i + 1}: ${l.trim().slice(0, 120)}`);
    });
  }
  assert.deepEqual(bad, []);
});

test("the texts that hold outside links go through outLinks (help page, Orbit's terms)", () => {
  const help = readFileSync(join(ROOT, "pages/help.js"), "utf8");
  assert.match(help, /root\.innerHTML = outLinks\(/, "the help page");
  const orbit = readFileSync(join(ROOT, "pages/orbitslider.js"), "utf8");
  assert.match(orbit, /const link = \(s, url\) => outLinks\(/, "Orbit's terms and privacy links");
  // texts with an outside link live only in i18n/help.js (shown through outLinks) and shared.js's Orbit lines
  for (const f of readdirSync(join(ROOT, "i18n"))) {
    const s = readFileSync(join(ROOT, "i18n", f), "utf8");
    if (/target=["']_blank|href=["']mailto:/.test(s)) assert.equal(f, "help.js", f + " holds an outside link");
  }
});

// the helper page (lab.html) takes its link text from logic/helfer.js – private (helper mode)
const HELFER = new URL("../logic/helfer.js", import.meta.url);
test("the helper page's privacy link carries ↗, DE + EN", { skip: missing(HELFER) }, () => {
  const helfer = readFileSync(HELFER, "utf8");
  assert.equal([...helfer.matchAll(/privacy_link: "[^"]*\u00a0↗"/g)].length, 2, "the helper page's privacy link, DE + EN");
});
