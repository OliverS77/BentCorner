// web/pack.mjs, the public build script (web-export-rest 16.12.2026): a build has every file the code imports and every
// start file of sw.js, no tests or dev pages, the version and the online switches only where asked, and onnxruntime-web
// only with the checked bytes. Builds into a temporary folder; nothing else is written.
//     node --test --test-force-exit web/scan/test/pack.test.js
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, posix } from "node:path";
import { pack, shippedFiles, startFiles, addOrt, cspProblems, WEB } from "../../pack.mjs";

const tmp = mkdtempSync(join(tmpdir(), "bc-pack-test-"));
process.on("exit", () => rmSync(tmp, { recursive: true, force: true }));
const quiet = () => {};
const build = (name, opts = {}) => { const out = join(tmp, name); pack({ out, log: quiet, ...opts }); return out; };
const IMPORT = /(?:^\s*(?:import|export)[^"'`;]*?from\s*|^\s*import\s*|import\(\s*)["'](\.{1,2}\/[^"'$]+)["']/gm;

test("every file the shipped code imports is in the build (the local SCAN° stand-in excepted)", () => {
  const files = new Set(shippedFiles());
  const missing = [];
  for (const f of files) {
    if (!/\.m?js$/.test(f)) continue;
    for (const m of readFileSync(join(WEB, f), "utf8").matchAll(IMPORT)) {
      const t = posix.normalize(posix.join(posix.dirname(f), m[1]));
      if (t !== "scanner.stub.js" && !files.has(t)) missing.push(`${f} -> ${t}`);
    }
  }
  assert.deepEqual(missing, []);
});

test("a plain build: start files there, no tests/dev pages/fixtures, work state, sync off, no big files", () => {
  const out = build("plain");
  assert.deepEqual(startFiles(out).filter(f => !existsSync(join(out, f))), []);
  const files = shippedFiles();
  assert.ok(files.includes("index.html") && files.includes("sw.js") && files.includes("logic/version.js"));
  assert.deepEqual(files.filter(f => /(^|\/)(test|dev)\/|\.test\.js$|\.fixture\.json$|^lab\.|helfer/.test(f)), []);
  assert.match(readFileSync(join(out, "logic/version.js"), "utf8"), /export const VERSION = "";/);
  assert.match(readFileSync(join(out, "logic/buildflags.js"), "utf8"), /export const SYNC = false;[\s\S]*export const RELAY = false;/);
  assert.deepEqual(JSON.parse(readFileSync(join(out, "files.json"), "utf8")).files, {});
  assert.deepEqual(cspProblems(out), []);
});

test("version, beta and --live are stamped like the packages; only https without a path", () => {
  const out = build("live", { version: "0.9.14.117", beta: true, liveBase: "https://example.org" });
  const v = readFileSync(join(out, "logic/version.js"), "utf8"), f = readFileSync(join(out, "logic/buildflags.js"), "utf8");
  assert.match(v, /export const VERSION = "0\.9\.14\.117";/);
  assert.match(v, /export const BETA = true;/);
  for (const line of ["SYNC = true;", 'SYNC_BASE = "https://example.org";', "RELAY = true;", 'RELAY_BASE = "https://example.org";', "SYNC_TEST = false;"])
    assert.ok(f.includes("export const " + line), line);
  for (const bad of ["http://example.org", "https://example.org/v1", 'https://x.org";alert(1)//'])
    assert.throws(() => build("bad" + Math.random(), { liveBase: bad }), /--live/);
  assert.throws(() => build("badv", { version: "1.2" }), /--version/);
});

test("never over an existing folder", () => {
  const out = join(tmp, "taken");
  mkdirSync(out);
  assert.throws(() => pack({ out, log: quiet }), /never overwritten/);
});

test("--ort takes only onnxruntime-web 1.30.0's bytes", () => {
  const dist = join(tmp, "fake-ort");
  mkdirSync(dist);
  for (const n of ["ort.wasm.min.mjs", "ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) writeFileSync(join(dist, n), "not ort");
  const out = join(tmp, "ort-out");
  mkdirSync(join(out, "vendor"), { recursive: true });
  assert.throws(() => addOrt(out, dist), /sha256 .* expected 219e6a1f/);
  assert.throws(() => addOrt(out, join(tmp, "nowhere")), /missing/);
});
