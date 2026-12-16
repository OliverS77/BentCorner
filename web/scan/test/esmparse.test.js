// Every shipped file parses as an ES module in the browser's rules (08.11.: an imported name that the file also
// declared – lib.js `query` – killed the whole page in the browser while node's plain --check and the unit tests passed)
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const files = [];
const walk = d => { for (const n of readdirSync(d)) {
  const p = join(d, n);
  if (statSync(p).isDirectory()) { if (!["test", "dev", "vendor", "node_modules"].includes(n)) walk(p); }
  else if (n.endsWith(".js") || n.endsWith(".mjs")) files.push(p);
} };
walk(root);

test("every shipped .js parses as a module (early errors included)", () => {
  // (the list goes in by stdin: as an argument it passed Windows' 32 767 characters in a worktree with a long name, 20.11.)
  // one child with vm.SourceTextModule: parsing only, no linking – a duplicate binding throws in the constructor
  const code = `const vm = require("node:vm"), fs = require("node:fs"); const bad = [];
    for (const f of JSON.parse(fs.readFileSync(0, "utf8"))) { try { new vm.SourceTextModule(fs.readFileSync(f, "utf8"), { identifier: f }); } catch (e) { bad.push(f + ": " + e.message); } }
    process.stdout.write(JSON.stringify(bad));`;
  const r = spawnSync(process.execPath, ["--experimental-vm-modules", "-e", code], { input: JSON.stringify(files), encoding: "utf8", maxBuffer: 1 << 24 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout || "[]"), []);
  assert.ok(files.length > 100, "found the files");
});
