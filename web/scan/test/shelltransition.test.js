// shell.js – two page changes at once (lead 07.11.): the first view transition is skipped by the second; its promises
// reject with AbortError „Transition was skipped“. None of them may end up as an unhandled rejection (rmshots saw it on
// web-all; the W1 squash had undone the fix once – this test turns red if that happens again).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../shell.js", import.meta.url), "utf-8");

test("every promise of a started view transition is caught (ready, updateCallbackDone, finished)", () => {
  // 29.11.2026: the new page is drawn inside the transition (startViewTransition(async () => { swap(); … fill … }))
  const at = src.indexOf("vt = document.startViewTransition(");
  assert.ok(at > 0, "the transition is started in shell.js");
  const near = src.slice(at, at + 700);
  assert.match(near, /vt\.ready\.catch\(\(\) => \{\}\)/);
  assert.match(near, /vt\.updateCallbackDone(\?\.catch| \? vt\.updateCallbackDone\.catch)\((\(\) => \{\}|e => \{ loadFailed\(e\); \})\)/);   // z17: a module that didn't load shows the line
  assert.match(near, /vt\.finished\.catch\(\(\) => \{\}\)\.finally\(/);
});

test("a skipped transition (all three promises rejecting) leaves no unhandled rejection", async () => {
  // the same handling as shell.js, on a stand-in transition whose promises reject like Chrome's on skipTransition()
  const unhandled = [];
  const onRej = r => unhandled.push(r);
  process.on("unhandledRejection", onRej);
  try {
    const abort = () => Promise.reject(Object.assign(new Error("Transition was skipped. skipTransition() called"), { name: "AbortError" }));
    let cleaned = false;
    const vt = { ready: abort(), updateCallbackDone: abort(), finished: abort() };
    vt.ready.catch(() => {});
    vt.updateCallbackDone?.catch(() => {});
    vt.finished.catch(() => {}).finally(() => { cleaned = true; });
    await new Promise(r => setTimeout(r, 20));
    assert.deepEqual(unhandled, []);
    assert.equal(cleaned, true, "the dataset clean-up still runs");
  } finally {
    process.off("unhandledRejection", onRej);
  }
});
