// „Spitzname + Art“ (Oliver 30.11.2026, lead; PC = web: performance' desk-devname). docs/web/device-line-vectors.json is the
// PC's file byte for byte (qtquick, tools/make_device_line_vectors.py) – the web checks against the SAME file: if it ever
// differs from the PC's version, this test fails (the sum is written in), so PC and web never drift apart.
// legal 30.11.: only one word of a fixed list is stored (sealed in the device list) – never the user agent, no model, no id.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

globalThis.document ??= { documentElement: {}, querySelectorAll: () => [] };
const { setLang } = await import("../i18n.js");
const DL = await import("../pages/devlist-ui.js");
const SD = await import("../logic/syncdevices.js");

const RAW = readFileSync(new URL("../../../docs/web/device-line-vectors.json", import.meta.url));
// the PC's file (qtquick docs/web/device-line-vectors.json, git blob, LF) – sha256 of 30.11.2026
const PC_SHA256 = "d2f7fccccc9522b294bcf37516f75ac528d0a6b8c2b9c74792e9529fca0ad30a";
const V = JSON.parse(RAW.toString("utf-8"));

test("the vectors are the PC's file byte for byte (line endings as git stores them)", () => {
  const lf = Buffer.from(RAW.toString("utf-8").replace(/\r\n/g, "\n"), "utf-8");
  assert.equal(createHash("sha256").update(lf).digest("hex"), PC_SHA256, "docs/web/device-line-vectors.json differs from the PC's – copy it again from qtquick");
  assert.equal(V.dos.length, 10);
  assert.equal(V.line.length, 26);
});

test("dos from the user agent: exactly the PC's rule (vectors)", () => {
  for (const v of V.dos) assert.equal(SD.dosOf(v.ua, v.touch_points), v.dos, v.ua);
});

test("the grey line under the name: the same lines as the PC, de and en (vectors)", () => {
  try {
    for (const v of V.line) {
      setLang(v.lang);
      assert.equal(DL.kindLine(v.entry), v.line, `${v.lang} ${JSON.stringify(v.entry)}`);
    }
  } finally { setLang("en"); }
});

test("legal 30.11.: dosOf only ever answers one word of the list or nothing – whatever the browser says", () => {
  const odd = ["", "Mozilla/5.0", "Mozilla/5.0 (Linux; Android 14; SM-S928B Build/UP1A.231005.007; wv) AppleWebKit/537.36 Mobile",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36", "<script>alert(1)</script>",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15", "x".repeat(5000)];
  for (const ua of [...odd, ...V.dos.map(v => v.ua)])
    for (const tp of [0, 1, 5]) {
      const d = SD.dosOf(ua, tp);
      assert.ok(d === null || SD.DOS.includes(d), `${JSON.stringify(ua).slice(0, 60)} -> ${d}`);
    }
  assert.equal(SD.dosOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 5), null, "an iPad posing as a Mac: nothing");
});

test("legal 30.11.: the device entry carries no user agent, no model, no id of the device – only the dos word", () => {
  const src = readFileSync(new URL("../logic/syncdevices.js", import.meta.url), "utf-8");
  const rec = src.slice(src.indexOf("export async function record("), src.indexOf("const clean = o =>"));
  assert.match(rec, /want\.dos = dosOf\(\);/);
  assert.doesNotMatch(rec, /userAgent|maxTouchPoints|platform|vendor|model/, "record() itself reads nothing of the browser – only dosOf's word");
  assert.match(rec, /\["kind", "os", "dos", "ver", "n", "added", "rid", "nick"\]\.every/, "dos is compared like the PC (a changed dos is written)");
});
