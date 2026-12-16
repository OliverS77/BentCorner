// 149 (lead/Gordon 28.11.2026): a reading spends at most NAME_RUNS_MAX model runs on the name. The value is the measured
// one: on the bench nothing changed with 3 (decision, card, way, the texts read – labs/scan-live/namen); 1 lost two
// counted cards, 2 changed a question.
// 150: the measuring switch ?ocredge=1 that 149 carried for one phone session is gone again (no gain shown there) – the
// collector line's places are read in their order, as in 148.
// The reading itself needs a camera picture and the model – here the rules as written.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NAME_RUNS_MAX, LINE_RUNS_MAX } from "../recog/ocr.js";

const oc = readFileSync(new URL("../recog/ocr.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const app = readFileSync(new URL("../app.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const read = (() => { const i = oc.indexOf("export async function read("); assert.ok(i > 0); return oc.slice(i, oc.indexOf("\n}\n", i) + 2); })();

test("the measured values: three runs for the name, six for the line", () => {
  assert.equal(NAME_RUNS_MAX, 3);
  assert.equal(LINE_RUNS_MAX, 6);
});

test("the name's limit ends the name's candidates only – before the run, and a name found still ends them first", () => {
  const i = read.indexOf("  let nameRuns = 0;\n  for (const band of nb) {");
  assert.ok(i > 0);
  const body = read.slice(i, read.indexOf("\n  }\n", i));
  assert.match(body, /\n    if \(nameRuns >= NAME_RUNS_MAX\) \{ st\.nameCapped = nb\.length - nameRuns; break; \}/);
  assert.ok(body.indexOf("NAME_RUNS_MAX") < body.indexOf("await rec("), "no run is made for a candidate over the limit");
  assert.ok(body.indexOf("nameRuns++") < body.indexOf("await rec("));
  assert.match(body, /\n    if \(isName\(txt\)\) break;/);
  assert.equal((read.match(/nameRuns/g) || []).length, 4);
  // the line's count is its own: a name run is never counted there
  assert.match(read, /if \(part !== "name"\) \{ if \(lineRuns >= LINE_RUNS_MAX\)/);
});

test("the candidates not read go into the round's numbers (the debug display shows them)", () => {
  assert.match(sc, /if \(txt\.stats\.nameCapped\) T\["ocr-ncap"\] = txt\.stats\.nameCapped;/);
});

test("150: the edge switch of 149 is gone – no trace in the reader, the scanner or the page", () => {
  for (const [name, src] of [["ocr.js", oc], ["scanner.js", sc], ["app.js", app]]) {
    assert.ok(!/ocredge|ocr-edge/.test(src), name);
  }
  assert.ok(!/\bEDGE\b/.test(oc) && !/st\.edge/.test(oc));
  // the place is read as it was before the switch: this call, word for word, right after the place is named
  assert.match(read, /\n    const place = \[\]\.concat\(game\.line\)\.indexOf\(FOOT\) \? "@2" : "";\n    await readPairs\(fs, fss, FOOT, place, pairs, \(FOOT\.rows \?\? 2\) === 2 && FOOTS\.indexOf\(FOOT\) \+ 1 < FOOTS\.length\);\n/);
});
