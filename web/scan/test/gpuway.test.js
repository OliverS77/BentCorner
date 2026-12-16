// 145 WebGPU, the measuring package (lead 27.11.2026): only with ?gpu=ocr in THIS start's address, nothing kept on the device,
// the line reader only; a WebGPU step that fails -> wasm until the next start, a log line, no stall to the page; way marks
// that outlive a blocked page. Fake ORT modules – the real ones only in the browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as Ocr from "../recog/ocr.js";
import { gpuStalled } from "../recog/scanner.js";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const oc = readFileSync(new URL("../recog/ocr.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");

class Tensor { constructor(type, data, dims) { Object.assign(this, {type, data, dims}); } }
function fakeOrt(name, {create = true, run = true} = {}) {
  const made = [];
  return {made, Tensor, InferenceSession: {create: async (model, opts) => {
    made.push(opts.executionProviders[0]);
    if (!create) throw new Error(`${name} create failed`);
    return {inputNames: ["x"], outputNames: ["y"], release: async () => {},
      run: async () => { if (!run) throw new Error(`${name} run failed`); return {y: {dims: [1, 1, 2], data: new Float32Array(2)}}; }};
  }}};
}
const model = () => new Uint8Array([1, 2, 3]);

test("the switch: only ?gpu=ocr of this start's address – nothing is kept on the device, no ?gpu=fp", () => {
  assert.match(sc, /\n    const g = globalThis\.location \? query\(\)\.get\("gpu"\) : null;\n    gpuWant = g === "ocr";\n/);
  assert.equal((sc.match(/gpuWant = /g) || []).length, 2, "the declaration (false) and the one place that reads the address");
  assert.match(sc, /\nlet gpuWant = false, /);
  // the device's store holds the way mark only: one key, set and removed in gpuMark, read once at the start
  assert.deepEqual([...new Set(sc.match(/localStorage\.\w+\(GPU_\w+/g))].sort(),
                   ["localStorage.getItem(GPU_MARK", "localStorage.removeItem(GPU_MARK", "localStorage.setItem(GPU_MARK"]);
  assert.ok(!/GPU_PICK|bc-scan-gpu"/.test(sc), "the old kept choice is gone");
  // the fingerprint never touches the WebGPU build
  assert.ok(!/fpWay|fpOrt|gpuRuntime\("fp"\)/.test(sc));
  assert.equal((sc.match(/gpuRuntime\(/g) || []).length, 2, "defined once, asked once (the line reader)");
  assert.equal((sc.match(/executionProviders: \["webgpu"\]/g) || []).length, 0, "scanner.js makes no WebGPU session itself");
  assert.equal((oc.match(/executionProviders: \["webgpu"\]/g) || []).length, 1);
});

test("without the switch: no look at navigator.gpu, none of the three files asked for", () => {
  const body = sc.slice(sc.indexOf("\nasync function gpuRuntime() {"), sc.indexOf("\n}\n", sc.indexOf("\nasync function gpuRuntime() {")));
  assert.match(body, /^\nasync function gpuRuntime\(\) \{\n  if \(!gpuWant \|\| gpuOff\) return null;\n/);
  for (const code of ["globalThis.navigator?.gpu", "navigator.gpu.requestAdapter("]) {   // the code, not the comments
    assert.equal(sc.split(code).length - 1, 1, code);
    assert.equal(body.split(code).length - 1, 1, code + " inside gpuRuntime");
  }
  assert.equal((sc.match(/\.gpu \|\| \{\}/g) || []).length, 1);   // files.json "gpu" is read there only
  assert.ok(body.includes('(await files(page)).gpu || {}'));
  // the shell list never holds them (they load only with the switch)
  assert.ok(!/ort\.webgpu|asyncify/.test(sw));
});

test("a stored way mark: told as {step, when}; anything else is nothing", () => {
  const at = Date.UTC(2026, 10, 27, 19, 0, 0);
  const m = gpuStalled(JSON.stringify({step: "first run", at}));
  assert.equal(m.step, "first run");
  assert.equal(m.when, new Date(at).toLocaleString());
  assert.equal(gpuStalled(JSON.stringify({step: "run (width 320)", at})).step, "run (width 320)");
  assert.equal(gpuStalled(JSON.stringify({step: "<b>x</b>" + "y".repeat(80), at})).step.length, 40);
  assert.ok(!/[<>]/.test(gpuStalled(JSON.stringify({step: "<b>x</b>", at})).step));
  for (const raw of [null, "", "null", "{", "7", JSON.stringify({step: 5, at}), JSON.stringify({step: "session"}), JSON.stringify({step: "session", at: "x"})])
    assert.equal(gpuStalled(raw), null, String(raw));
});

test("the way marks: set before a step and painted, taken away after it – also when the step fails", () => {
  assert.match(sc, /\nasync function gpuStep\(name, fn\) \{\n  const row = \[name, Math\.round\(performance\.now\(\)\), -1\];\n  gpuSteps\.push\(row\);\n  gpuMark\(name\);\n  gpuTell\([^\n]*\);\n  await painted\(\);[^\n]*\n  try \{ return await fn\(\); \}\n  finally \{ row\[2\] = Math\.round\(performance\.now\(\)\); gpuMark\(null, name\); gpuTell\(\); \}\n\}\n/);
  assert.deepEqual(sc.match(/gpuStep\("[^"]+"/g), ['gpuStep("adapter"', 'gpuStep("runtime"', 'gpuStep("session"', 'gpuStep("first run"']);
  assert.match(sc, /\nconst GPU_STEPS = \["adapter", "runtime", "session", "first run"\];\n/);
  // a failure is no freeze: its mark goes
  assert.match(sc, /\nexport function gpuFailed\(what, e\) \{\n[^\n]*\n  gpuMark\(null\);/);
  // the start tells a mark it finds, ?gpu=off forgets it
  assert.match(sc, /\n    if \(g === "off"\) localStorage\.removeItem\(GPU_MARK\);\n    gpuLast = gpuStalled\(localStorage\.getItem\(GPU_MARK\)\);\n/);
  assert.match(sc, /\n  if \(gpuLast\) slog\(`gpu: THE LAST START WITH \?gpu=ocr STOPPED AT /);
  // BC_GPU: written only
  assert.equal((sc.match(/BC_GPU/g) || []).length, 2);   // the comment and the one assignment
  assert.equal((sc.match(/BC_GPU\s*[.\[)]/g) || []).length, 0);
});

test("standard: no gpu module -> the wasm session, as before", async () => {
  const w = fakeOrt("wasm");
  await Ocr.init(w, model(), ["a"]);
  assert.equal(Ocr.runsOn(), "wasm");
  assert.deepEqual(w.made, ["wasm"]);
  assert.ok(await Ocr.warm() >= 0);
});

test("?gpu=ocr: the session on webgpu, warm-up runs there (the shaders at the start)", async () => {
  const w = fakeOrt("wasm"), g = fakeOrt("gpu");
  await Ocr.init(w, model(), ["a"], {gpu: g, gpuFailed: () => assert.fail("no failure")});
  assert.equal(Ocr.runsOn(), "webgpu");
  assert.deepEqual(g.made, ["webgpu"]);
  await Ocr.warm();
  assert.deepEqual(w.made, [], "wasm not touched");
});

test("webgpu session won't start -> wasm, one failure reported", async () => {
  const w = fakeOrt("wasm"), g = fakeOrt("gpu", {create: false}), said = [];
  await Ocr.init(w, model(), ["a"], {gpu: g, gpuFailed: (what, e) => said.push(what)});
  assert.equal(Ocr.runsOn(), "wasm");
  assert.deepEqual(said, ["ocr session"]);
  assert.deepEqual(w.made, ["wasm"]);
});

test("a webgpu run fails -> wasm from then on (once), no error to the page", async () => {
  const w = fakeOrt("wasm"), g = fakeOrt("gpu", {run: false}), said = [];
  await Ocr.init(w, model(), ["a"], {gpu: g, gpuFailed: (what) => said.push(what)});
  await Ocr.warm();   // fails on the GPU: switches, never throws
  assert.equal(Ocr.runsOn(), "wasm");
  await Ocr.warm();
  assert.deepEqual(said, ["ocr warm-up"]);
  assert.deepEqual(w.made, ["wasm"], "the wasm session made once");
});

test("a reading run on webgpu leaves its mark and takes it away – also when it fails; wasm leaves none", () => {
  assert.match(oc, /\nasync function runOcr\(feeds, what, w = 0\) \{\n[^\n]*\n[^\n]*\n  if \(way !== "webgpu"\) return ortGuard\(\(\) => session\.run\(feeds\(\)\), \{what\}\);\n/);
  assert.match(oc, /\n    if \(w\) onGpuRun\?\.\(w\);\n    try \{[^\n]*\n    catch[^\n]*\n    finally \{ if \(w\) onGpuRun\?\.\(0\); \}\n  \} finally \{ free\(\); \}\n\}\n/);
  assert.match(oc, /\[1, 3, H, W\]\)\}\), "ocr run", W\);\n/);
  assert.equal((oc.match(/onGpuRun\?\.\(/g) || []).length, 2);
  assert.match(sc, /\nconst gpuRun = w => \{ if \(w\) gpuMark\(gpuRunMark = `run \(width \$\{w\}\)`\); else gpuMark\(null, gpuRunMark\); \};\n/);
});

test("on webgpu one run at a time: a second run waits until the first is over; a mark goes only by the one that set it", async () => {
  let inside = 0, most = 0;
  const w = fakeOrt("wasm"), g = fakeOrt("gpu");
  const base = g.InferenceSession.create;
  g.InferenceSession.create = async (...a) => {
    const s = await base(...a);
    s.run = async () => { most = Math.max(most, ++inside); await new Promise(r => setTimeout(r, 15)); inside--; return {y: {dims: [1, 1, 2], data: new Float32Array(2)}}; };
    return s;
  };
  await Ocr.init(w, model(), ["a"], {gpu: g});
  await Promise.all([Ocr.warm(), Ocr.warm(), Ocr.warm()]);
  assert.equal(most, 1);
  assert.equal(Ocr.runsOn(), "webgpu");
  assert.match(sc, /\n    else if \(mine === gpuMarked\) \{ gpuMarked = null; localStorage\.removeItem\(GPU_MARK\); \}\n/);
});

test("the debug field shows the gpu line only with the switch or after a freeze", () => {
  assert.ok(sc.includes("\nexport const gpuShown = () => gpuWant || !!gpuLast;\n"));
  const app = readFileSync(new URL("../app.js", import.meta.url), "utf8");
  assert.ok(app.includes('(Scanner?.gpuShown?.() ? `<div class="rd cam"><span>gpu</span> <b>${esc(Scanner.gpuLine())}</b></div>` : "") +'));
  assert.ok(app.includes('`gpu: ${Scanner?.gpuLine?.() || "–"}`,'), "the copied text always has it");
});

test("the measuring field: the round's way behind the five numbers (0 wasm, 1 webgpu)", () => {
  assert.match(sc, /goneN, \.\.\.readLap\(r\.timing\), Ocr\.runsOn\(\) === "webgpu" \? 1 : 0\]\);\n/);
});
