// 148 (lead/Gordon 28.11.2026): a reading spends at most LINE_RUNS_MAX model runs on the collector line. Only this
// rule, with this value: on the bench nothing changed with 6 (decision, card, way, the texts read – labs/scan-live/cap);
// 4 cost two counted cards, and leaving a place after a pair without a number changed the way of 5 pictures.
// The reading itself needs a camera picture and the model – here the rule as written.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LINE_RUNS_MAX } from "../recog/ocr.js";

const oc = readFileSync(new URL("../recog/ocr.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const read = (() => { const i = oc.indexOf("export async function read("); assert.ok(i > 0); return oc.slice(i, oc.indexOf("\n}\n", i) + 2); })();

test("the measured value: six runs for the line", () => {
  assert.equal(LINE_RUNS_MAX, 6);
});

test("the limit counts the line's runs only – a name run is never refused, a refused run is no run", () => {
  const i = read.indexOf("const rec = async (v, box, part) => {");
  const body = read.slice(i, read.indexOf("\n  };\n", i));
  assert.match(body, /\n    if \(part !== "name"\) \{ if \(lineRuns >= LINE_RUNS_MAX\) \{ st\.capped\+\+; return ""; \} lineRuns\+\+; \}/);
  assert.ok(body.indexOf("LINE_RUNS_MAX") < body.indexOf("st.runs++"), "not counted, not timed, the model not asked");
  assert.equal((read.match(/let lineRuns = 0;/g) || []).length, 1, "one count per reading");
  assert.equal((read.match(/lineRuns/g) || []).length, 3);
  for (const part of ['"name"', '"num" + place', '"set" + place']) assert.ok(read.includes(`, ${part})`), `runs are named ${part}`);
});

test("no place is left early: every pair is still tried until the limit (the rule that was measured and not built)", () => {
  const i = read.indexOf("const readPairs = async (fs, fss, FOOT, place, pairs, more) => {");
  const body = read.slice(i, read.indexOf("\n  };\n", i));
  assert.equal((body.match(/\breturn;/g) || []).length, 2, "a place ends only on a line read, or on digits with another place to try");
  assert.ok(!/LINE_STOP|plain/.test(oc));
});

test("the runs not made go into the round's numbers (the debug display shows them)", () => {
  assert.match(read, /const st = \{runs: 0, nameMs: 0, lineMs: 0, recMs: 0, capped: 0\};/);
  assert.match(sc, /if \(txt\.stats\.capped\) T\["ocr-cap"\] = txt\.stats\.capped;/);
});
