// Every style sheet of the web app opens and closes its braces (lead 03.11.): a stray "}" – a continuation line whose
// rule head went missing – makes the browser drop the rule after it, silently (measured in Edge: decks.css since
// 1c5a39cc lost "#page-decks .dk-newrow", lib-adv.css lost "#lib-grp").
// All .css files under web/ and the <style> blocks in the app's .html/.js files; comments and strings ("{" in content:)
// don't count.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = fileURLToPath(new URL("../../", import.meta.url));   // web/

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === "node_modules" || name === "test") continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) files(p, out);
    else if (/\.(css|html|js)$/.test(name)) out.push(p);
  }
  return out;
}

// the CSS of a file: the whole .css, or the <style> blocks of an .html/.js file (lib.js writes its own)
function cssOf(path) {
  const text = readFileSync(path, "utf-8");
  if (path.endsWith(".css")) return [[0, text]];
  const out = [];
  for (const m of text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) out.push([text.slice(0, m.index).split("\n").length - 1, m[1]]);
  return out;
}

// -> null when balanced, else "line N: …" – the first line where more braces close than opened, or the end
export function braceProblem(css, firstLine = 0) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, " "))       // comments (keep the lines)
                   .replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, m => " ".repeat(m.length));   // strings
  let depth = 0;
  const lines = clean.split("\n");
  for (const [i, line] of lines.entries()) {
    for (const ch of line) {
      if (ch === "{") depth++;
      else if (ch === "}" && --depth < 0) return `line ${firstLine + i + 1}: a "}" without its rule – the browser drops the rule after it`;
    }
  }
  return depth ? `end: ${depth} "{" not closed` : null;
}

test("the check itself: balanced, a lost rule head, an open rule, braces in comments and strings", () => {
  assert.equal(braceProblem(".a { color: red; }\n.b { x: 1; }"), null);
  assert.match(braceProblem(".a { color: red; }\n    margin: 0; }\n.b { x: 1; }"), /^line 2:/);
  assert.match(braceProblem(".a { color: red;"), /not closed/);
  assert.equal(braceProblem("/* } */ .a { content: \"}\"; } .b::after { content: '{'; }"), null);
});

test("every style sheet of the web app is balanced", () => {
  const bad = [];
  let n = 0;
  for (const f of files(WEB)) {
    for (const [line, css] of cssOf(f)) {
      n++;
      const p = braceProblem(css, line);
      if (p) bad.push(`${relative(WEB, f).replace(/\\/g, "/")} ${p}`);
    }
  }
  assert.ok(n >= 16, `found ${n} style sheets`);
  assert.deepEqual(bad, []);
});
