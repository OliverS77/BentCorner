// logic/feedback.js – the feedback mail (Gordon/Oliver 12.12.2026): version + device as the browser names it, in a
// mail the user's own program opens; the app sends nothing
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deviceLine, feedbackHref, FEEDBACK_MAIL, watchOpened, copyMail, feedbackTap } from "../logic/feedback.js";

const ua = s => ({ userAgent: s });

test("the device: system and browser, short", () => {
  assert.equal(deviceLine(ua("Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0")), "Windows · Firefox 133");
  assert.equal(deviceLine(ua("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36")), "Android 14 · Chrome 131");
  assert.equal(deviceLine(ua("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")), "iOS 18 · Safari 18");
  assert.equal(deviceLine(ua("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0")), "Windows · Edge 131");
  assert.equal(deviceLine(ua("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Safari/605.1.15")), "macOS · Safari 17");
  assert.equal(deviceLine(ua("Mozilla/5.0 (Linux; Android 13; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36")), "Android 13 · Samsung Internet 25");
});

test("unknown parts drop out – nothing made up", () => {
  assert.equal(deviceLine(ua("")), "");
  assert.equal(deviceLine(ua("SomeBot/1.0")), "");
  assert.equal(deviceLine(undefined) === "" || typeof deviceLine(undefined) === "string", true);
  assert.equal(deviceLine(ua("Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/128.0")), "Linux · Firefox 128");
});

test("the mail: our address, the version in the subject, version and device in the body – nothing else", () => {
  const h = feedbackHref({ subject: "Bent°Corner web app 0.9.14 Beta – feedback", ask: "What happened? (Write here.)",
    versionLabel: "Version", version: "0.9.14 Beta", deviceLabel: "Device", device: "Android 14 · Chrome 131" });
  assert.equal(FEEDBACK_MAIL, "hello@bentcorner.app");
  assert.ok(h.startsWith("mailto:hello@bentcorner.app?subject="));
  const q = new URLSearchParams(h.slice(h.indexOf("?") + 1).replace(/\+/g, "%2B"));
  assert.equal(q.get("subject"), "Bent°Corner web app 0.9.14 Beta – feedback");
  assert.equal(q.get("body"), "What happened? (Write here.)\n\n\n—\nVersion: 0.9.14 Beta\nDevice: Android 14 · Chrome 131");
});

test("no device known: its line is left out", () => {
  const h = feedbackHref({ subject: "s", ask: "a", versionLabel: "Version", version: "0.9.14", deviceLabel: "Device", device: "" });
  assert.equal(decodeURIComponent(h.split("&body=")[1]), "a\n\n\n—\nVersion: 0.9.14");
});

test("the app sends nothing itself: no fetch, no beacon in the feedback code", () => {
  const s = readFileSync(new URL("../logic/feedback.js", import.meta.url), "utf8");
  assert.doesNotMatch(s, /fetch\(|sendBeacon|XMLHttpRequest|WebSocket/);
});

// no mail program (PC = web: the address copied + a hint) – a fake window: timers and events by hand
const fakeWin = () => {
  const ev = {}, w = { t: null, setTimeout(f) { w.t = f; return 1; }, clearTimeout() { w.t = null; },
    addEventListener(k, f) { ev[k] = f; }, removeEventListener(k) { delete ev[k]; }, fire(k) { ev[k]?.(); }, ev };
  return w;
};
test("no mail program: nothing took the focus -> onNone once; the listeners gone", () => {
  const w = fakeWin(), d = fakeWin(); let n = 0;
  watchOpened({ onNone: () => n++, win: w, doc: d });
  assert.ok(w.ev.blur && w.ev.pagehide && d.ev.visibilitychange);
  w.t();
  assert.equal(n, 1);
  assert.deepEqual(Object.keys(w.ev), []); assert.deepEqual(Object.keys(d.ev), []);
});
test("a mail program opened (blur, the page hidden or left) -> no hint", () => {
  for (const how of ["blur", "pagehide", "hidden"]) {
    const w = fakeWin(), d = fakeWin(); let n = 0;
    watchOpened({ onNone: () => n++, win: w, doc: d });
    if (how === "hidden") { d.visibilityState = "hidden"; d.fire("visibilitychange"); } else w.fire(how);
    assert.equal(w.t, null, how + ": the timer stopped");
    assert.equal(n, 0, how);
  }
  const w = fakeWin(), d = fakeWin(); let n = 0;   // visible again (not hidden): still waiting
  watchOpened({ onNone: () => n++, win: w, doc: d });
  d.visibilityState = "visible"; d.fire("visibilitychange"); w.t();
  assert.equal(n, 1);
});
test("the address to the clipboard – only the address; no clipboard -> false", async () => {
  let got = null;
  assert.equal(await copyMail({ writeText: async s => { got = s; } }), true);
  assert.equal(got, FEEDBACK_MAIL);
  assert.equal(await copyMail({ writeText: async () => { throw new Error("denied"); } }), false);
  assert.equal(await copyMail(undefined), false);
});
test("the tap: the mail program opens (focus gone) -> nothing copied, no hint (lead 12.12.)", async () => {
  for (const how of ["blur", "pagehide"]) {
    const w = fakeWin(), d = fakeWin(), said = []; let copied = 0;
    feedbackTap({ say: c => said.push(c), clip: { writeText: async () => { copied++; } }, win: w, doc: d });
    w.fire(how);
    assert.equal(w.t, null, how);
    assert.equal(copied, 0, how + ": the clipboard untouched");
    assert.deepEqual(said, [], how + ": no hint");
  }
});
test("the tap: nothing opened -> only now the address copied + the hint; copying refused -> the „write to“ line", async () => {
  const w = fakeWin(), d = fakeWin(), said = []; let got = null;
  feedbackTap({ say: c => said.push(c), clip: { writeText: async s => { got = s; } }, win: w, doc: d });
  assert.equal(got, null, "nothing copied at the tap");
  w.t(); await new Promise(r => setImmediate(r));   // the copy is async
  assert.equal(got, FEEDBACK_MAIL);
  assert.deepEqual(said, [true]);
  const w2 = fakeWin(), said2 = [];
  feedbackTap({ say: c => said2.push(c), clip: { writeText: async () => { throw new Error("no gesture"); } }, win: w2, doc: fakeWin() });
  w2.t(); await new Promise(r => setImmediate(r));
  assert.deepEqual(said2, [false]);
});
test("the settings row: the link stays, the tap goes through feedbackTap (PC system/feedback.py: copied + hint)", () => {
  const s = readFileSync(new URL("../pages/settings.js", import.meta.url), "utf8");
  assert.match(s, /root\.querySelector\("\.st-fb"\)\?\.addEventListener\("click", \(\) => Feedback\.feedbackTap\(/);
  assert.doesNotMatch(s, /copyMail/, "never copied at the tap itself");
  assert.match(s, /feedback_nomail" : "feedback_nomail_write", \{ mail: Feedback\.FEEDBACK_MAIL \}/);
});
