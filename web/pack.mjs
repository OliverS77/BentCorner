// Bent°Corner web app: build the folder a web server serves (like bentcorner.app/webapp/) from web/scan – the public
// build script, Node only, no packages (web-export-rest, 16.12.2026).
//
//     node web/pack.mjs --out <new folder> [--version 0.9.14.117] [--beta] [--live https://your.server]
//                       [--ort <onnxruntime-web 1.30.0 package/dist>] [--big <a built web app folder>]
//
// What it does – the same steps as the packages of bentcorner.app (their page files come out byte for byte the same):
//   1. copies web/scan without tests, dev pages and build inputs (SKIP below) into --out (never overwrites a folder)
//   2. LICENSE, LICENSE-ASSETS.md and brand/BRAND.md from the repository root next to it (#/help/license, brand, assets)
//   3. stamps logic/version.js (--version, --beta) and, with --live, logic/buildflags.js (sync + friends' mailbox on
//      against that server – without it both stay off and the app works on its own, on this device only)
//   4. the big files (files.json lists them, the service worker and SCAN° read it):
//      --ort: onnxruntime-web 1.30.0 from npm, checked against the sha256 below (the runtime SCAN° runs on)
//      --big: models/, data/, vendor/ort* and files.json of a web app folder built before (e.g. your last one)
//      Neither: files.json lists nothing – the app runs (library, lists, decks …), card recognition does not.
//   5. checks: every start file of sw.js is there, no inline script/handler the page's CSP (script-src 'self') blocks
//
// Not in the public source, so not made here: the SCAN° model, the card index and the OCR data (the desktop's data
// packs; see README "Forks and own builds"). With --ort only, SCAN° has its runtime but nothing to compare against.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const HERE = dirname(fileURLToPath(import.meta.url));   // web/
export const WEB = join(HERE, "scan");
const ROOT = join(HERE, "..");

// never in a build: tests and their data, local dev pages, the i18n build input, the strip code's generator, the local
// SCAN° stand-in – and the private helper mode, should a checkout have it (not part of the public web app)
const SKIP_DIRS = new Set(["test", "dev", "dist", "node_modules"]);
const SKIP_FILE = /\.test\.js$|\.fixture\.json$|^shared\.txt$|^stripcode\.js$|^scanner\.stub\.js$/;
const PRIVATE = new Set(["lab.html", "lab.js", "helfer.js", "logic/helfer.js", "css/helfer.css", "css/lab-frame.css"]);
export const ORT_VERSION = "1.30.0";
// onnxruntime-web 1.30.0 (https://registry.npmjs.org/onnxruntime-web/-/onnxruntime-web-1.30.0.tgz, its package/dist/):
// file -> [files.json key, list ("files" or "gpu" – the WebGPU build loads only with ?gpu), sha256]
export const ORT = {
  "ort.wasm.min.mjs": ["ort", "files", "219e6a1fc8a9938268d18efca3c91d310bd2f4a59bbd13744df5b2b7fc6cee3b"],
  "ort-wasm-simd-threaded.wasm": ["ort-wasm", "files", "3398c10d07d229bd91b364548e130e0e51a8e5704b88c7c083ebbeb78842dee2"],
  "ort-wasm-simd-threaded.mjs": ["ort-wasm-mjs", "files", "e13f7f94fc51b4ca72b12faeb1ee95f4ace6dfbc8939bc718aabdc0a27c4299b"],
  "ort.webgpu.min.mjs": ["ort-gpu", "gpu", "3dffff71811bc13a3a3d9591c57ca5ee5735b8f5f3eaf789510b02bb040ae3a0"],
  "ort-wasm-simd-threaded.asyncify.mjs": ["ort-gpu-mjs", "gpu", "3d1c85995364bb643302fc6fd877a0c3ba5ae72401815e0f24828a53d9191e28"],
  "ort-wasm-simd-threaded.asyncify.wasm": ["ort-gpu-wasm", "gpu", "39f9f0894d478800487ed9f7dbe92618498db320cf55c8e3d89adff8dce658da"],
};
const VERSION_RE = /^\d+\.\d+\.\d+(\.\d+)?$/;

const fail = msg => { throw new Error(msg); };
const sha256 = data => createHash("sha256").update(data).digest("hex");
const posix = p => p.replace(/\\/g, "/");

// -> the web/scan files that go into a build (paths relative to web/scan, "/" separated)
export function shippedFiles(web = WEB) {
  const out = [];
  const walk = dir => {
    for (const e of readdirSync(join(web, dir), { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(rel); }
      else if (!SKIP_FILE.test(e.name) && !PRIVATE.has(rel)) out.push(rel);
    }
  };
  walk("");
  return out.sort();
}

function replaceLine(file, from, to) {
  const s = readFileSync(file, "utf8");
  if (!s.includes(from)) fail(`${posix(relative(ROOT, file))}: no '${from}'`);
  writeFileSync(file, s.replace(from, to));
}

// the version shown (Settings → About, the home rows, "Your devices") and the beta mark – logic/version.js
export function stamp(out, version, beta) {
  const f = join(out, "logic", "version.js");
  replaceLine(f, 'export const VERSION = "";', `export const VERSION = "${version}";`);   // empty: "work state"
  if (beta) replaceLine(f, "export const BETA = false;", "export const BETA = true;");
}

// --live: sync and the friends' mailbox on against one server (logic/buildflags.js); the sync test mode stays off
export function live(out, base) {
  if (!/^https:\/\/[^/\s"'`]+$/.test(base)) fail(`--live: an https address without a path, e.g. https://bentcorner.app (got ${base})`);
  const f = join(out, "logic", "buildflags.js");
  if (!readFileSync(f, "utf8").includes("export const SYNC_TEST = false;")) fail("logic/buildflags.js: SYNC_TEST is not false");
  replaceLine(f, "export const SYNC = false;", "export const SYNC = true;");
  replaceLine(f, 'export const SYNC_BASE = "";', `export const SYNC_BASE = "${base}";`);
  replaceLine(f, "export const RELAY = false;", "export const RELAY = true;");
  replaceLine(f, 'export const RELAY_BASE = "";', `export const RELAY_BASE = "${base}";`);
}

// onnxruntime-web's files into vendor/<stem>.<sha8>.<ending>, each checked; -> { files: {…}, gpu: {…} } for files.json
export function addOrt(out, dist) {
  const lists = { files: {}, gpu: {} };
  for (const [name, [key, list, want]] of Object.entries(ORT)) {
    const p = join(dist, name);
    if (!existsSync(p)) { if (list === "gpu") continue; fail(`--ort: ${name} missing in ${dist} (onnxruntime-web ${ORT_VERSION} package/dist/)`); }
    const data = readFileSync(p), have = sha256(data);
    if (have !== want) fail(`--ort: ${name} sha256 ${have.slice(0, 8)}, expected ${want.slice(0, 8)} – not onnxruntime-web ${ORT_VERSION}`);
    const dot = name.lastIndexOf(".");   // ort.wasm.min.mjs -> vendor/ort.wasm.min.219e6a1f.mjs (as the packages)
    const rel = `vendor/${name.slice(0, dot)}.${have.slice(0, 8)}${name.slice(dot)}`;
    writeFileSync(join(out, rel), data);
    lists[list][key] = { path: rel, size: data.length, sha256: have };
  }
  return lists;
}

// --big: the big files of a web app folder built before (its files.json says which) -> its files.json
export function addBig(out, big) {
  const f = join(big, "files.json");
  if (!existsSync(f)) fail(`--big: ${big} has no files.json – not a built web app folder`);
  const listing = JSON.parse(readFileSync(f, "utf8"));
  for (const v of [...Object.values(listing.files || {}), ...Object.values(listing.gpu || {})]) {
    const src = join(big, v.path);
    if (!existsSync(src)) fail(`--big: ${v.path} (files.json) missing in ${big}`);
    mkdirSync(dirname(join(out, v.path)), { recursive: true });
    cpSync(src, join(out, v.path));
  }
  return listing;
}

function commitOf() {
  try {
    const code = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    const dirty = execFileSync("git", ["status", "--porcelain", "--", "web/scan"], { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return code + (dirty ? "-dirty" : "");
  } catch { return ""; }   // no git (a downloaded source archive): no code stamp
}

// what the page's CSP (script-src 'self' 'wasm-unsafe-eval') blocks: inline scripts, inline handlers, javascript: links
const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc\s*=)[^>]*>/gi;
const HANDLER = /<[a-z][^<>]*?\son[a-z]+\s*=/gi;
const JS_URL = /(?:href|src|action)\s*=\s*["']?\s*javascript:/gi;
export function cspProblems(dir) {
  const out = [];
  const walk = d => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name);
      if (e.isDirectory()) { walk(p); continue; }
      if (!/\.(html?|m?js)$/.test(e.name) || statSync(p).size > 3_000_000) continue;   // ort/libsodium bundles are not ours
      const s = readFileSync(p, "utf8");
      for (const re of [HANDLER, JS_URL, ...(/\.html?$/.test(e.name) ? [INLINE_SCRIPT] : [])])
        for (const m of s.matchAll(re)) out.push(`${posix(relative(dir, p))}:${s.slice(0, m.index).split("\n").length}: ${m[0].slice(0, 80)}`);
    }
  };
  walk(dir);
  return out;
}

export function startFiles(out) {
  const sw = readFileSync(join(out, "sw.js"), "utf8");
  return [...sw.match(/const SHELL_FILES = \[([\s\S]*?)\];/)[1].matchAll(/"\.\/([^"]*)"/g)].map(m => m[1]).filter(Boolean);
}

export function pack({ out, version = "", beta = false, liveBase = "", ort = "", big = "", web = WEB, log = console.log }) {
  if (!out) fail("--out <new folder> is needed");
  if (existsSync(out)) fail(`${out} exists – never overwritten, pick a new folder`);
  if (version && !VERSION_RE.test(version)) fail(`--version: like 0.9.14 or 0.9.14.117 (got ${version})`);
  if (ort && big) fail("--ort or --big, not both (--big brings its own runtime)");
  const files = shippedFiles(web);
  for (const rel of files) { mkdirSync(dirname(join(out, rel)), { recursive: true }); cpSync(join(web, rel), join(out, rel)); }
  for (const [src, name] of [["LICENSE", "LICENSE"], ["LICENSE-ASSETS.md", "LICENSE-ASSETS.md"], ["brand/BRAND.md", "BRAND.md"]])
    if (existsSync(join(ROOT, src))) cpSync(join(ROOT, src), join(out, name));
  stamp(out, version, beta);
  if (liveBase) live(out, liveBase);
  let listing = { version: "", ort: ORT_VERSION, files: {} };
  if (big) listing = addBig(out, big);
  if (ort) {
    const { files: f, gpu } = addOrt(out, ort);
    listing = { version: "ort-" + ORT_VERSION, ort: ORT_VERSION, files: f, ...(Object.keys(gpu).length ? { gpu } : {}) };
  }
  listing.code = commitOf();
  writeFileSync(join(out, "files.json"), JSON.stringify(listing, null, 1));
  const gone = startFiles(out).filter(f => !existsSync(join(out, f)));
  if (gone.length) fail("start files of sw.js missing in the build: " + gone.join(", "));
  const bad = cspProblems(out);
  if (bad.length) fail("blocked by the page's CSP (script-src 'self') – move it into a .js file:\n  " + bad.join("\n  "));
  const n = Object.keys(listing.files || {}).length;
  log(`${files.length} page files · version ${version || "work state"}${beta ? " Beta" : ""} · ${liveBase ? "online on " + liveBase : "offline (no sync)"} · ` +
      `${n ? n + " big files" : "no big files: SCAN° off"} · code ${listing.code || "–"} -> ${out}`);
  return { files, listing };
}

function main(argv) {
  const a = {}, flags = new Set(["--beta"]);
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!/^--(out|version|beta|live|ort|big|help)$/.test(k)) fail(`unknown argument ${k} (see the head of web/pack.mjs)`);
    a[k.slice(2)] = flags.has(k) || k === "--help" ? true : argv[++i];
    if (a[k.slice(2)] === undefined) fail(`${k} needs a value`);
  }
  if (a.help) { console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\nimport ")[0].replace(/^\/\/ ?/gm, "")); return; }
  pack({ out: a.out, version: a.version, beta: !!a.beta, liveBase: a.live, ort: a.ort, big: a.big });
}
const self = p => resolve(p).toLowerCase();   // run as a script (not imported by the test)
if (process.argv[1] && self(fileURLToPath(import.meta.url)) === self(process.argv[1])) {
  try { main(process.argv.slice(2)); } catch (e) { console.error("pack: " + e.message); process.exit(1); }
}
