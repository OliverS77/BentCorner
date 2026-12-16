// The page is cross-origin isolated with COEP "require-corp" (ports 20.11.2026 – Firefox and Safari don't know
// "credentialless" and ran SCAN° with one thread): an image from another host only shows when it is asked with CORS,
// so every <img> and new Image() that can carry a card picture's address says crossorigin="anonymous" (Scryfall sends
// Access-Control-Allow-Origin: *). Without it the picture stays empty – silently. Plain source text, nothing runs here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { missing } from "./skipprivate.js";

const SCAN = fileURLToPath(new URL("../", import.meta.url));   // web/scan/
const SKIP = new Set(["test", "vendor", "dev", "dist", "node_modules", "models", "data", "fonts", "icons", "assets"]);
function sources(dir) {
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) { if (!SKIP.has(n)) out.push(...sources(p)); }
    else if (/\.(js|mjs|html)$/.test(n) && statSync(p).size < 2e6) out.push(p);   // (cards.js, the card data, is not code)
  }
  return out;
}
const FILES = sources(SCAN).map(p => ({ name: relative(SCAN, p).replace(/\\/g, "/"), text: readFileSync(p, "utf-8") }));

// never another host's: made on this phone (blob:/data:) or this server's own file – "file: the src as written"
const LOCAL = new Set([
  "lab.js: ${u}",                  // the helper's own photos (URL.createObjectURL)
  "pages/deckio.js: ${st.url}",    // the share image just drawn (blob:)
  "scanpanel.js: ${esc(loupe)}",   // the stamp's place cut from the camera picture (data:)
  "logic/backs.js: ${backUrl(back, h)}",   // the drawn card back (data:)
]);

test("every <img> that can show a card picture asks with CORS", () => {
  const bad = [];
  let seen = 0;
  for (const { name, text } of FILES) {
    for (const m of text.matchAll(/<img\b[^>]*?\bsrc="((?:\$\{(?:[^{}]|\{[^{}]*\})*\}|[^"$])*)"[^>]*>/g)) {
      seen++;
      if (LOCAL.has(`${name}: ${m[1]}`) || /\bcrossorigin="anonymous"/.test(m[0])) continue;
      bad.push(`${name}: ${m[0].slice(0, 120)}`);
    }
  }
  const least = missing(join(SCAN, "lab.js")) ? 8 : 9;   // lab.js (helper mode, private) has one
  assert.ok(seen >= least, `only ${seen} <img> found – the pattern no longer fits the sources`);
  assert.deepEqual(bad, []);
});

test("every new Image() that gets an address asks with CORS", () => {
  const bad = [];
  let seen = 0;
  for (const { name, text } of FILES) {
    if (name === "pages/scalper.js") continue;   // the mini game's pixel images (data:, logic/scalperart.js)
    for (const m of text.matchAll(/new Image\(\)/g)) {
      seen++;
      const next = text.slice(m.index, m.index + 600), end = next.search(/\.src\s*=/);
      if (end < 0 || !/\.crossOrigin\s*=\s*"anonymous"/.test(next.slice(0, end))) bad.push(`${name}: new Image() at ${m.index}`);
    }
  }
  assert.ok(seen >= 5, `only ${seen} new Image() found`);
  assert.deepEqual(bad, []);
});
