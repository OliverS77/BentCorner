// Review H1-7 (08.11.): „Sign out this device“ never says done while nothing was signed out – the server first; no
// connection or a server problem: the error line, the keys and the ID stay, sync stays on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("sign out: leave first, its failure returns before anything local (and before the „signed out“ line)", () => {
  const s = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf-8");
  const body = s.slice(s.indexOf("async function offDo("), s.indexOf("if (off) { off.busy = true;"));
  const leave = body.indexOf("await DK.leave("), bail = body.indexOf("return draw();"), forget = body.indexOf("await DK.forget()");
  const setOff = body.indexOf("await S.setSync(false)"), note = body.indexOf('t("dv_off_note")');
  assert.ok(leave > 0 && bail > leave && forget > bail && setOff > forget && note > setOff, "order: leave → bail on failure → forget → off → note");
  assert.match(body, /!\[403, 404, 410\]\.includes\(e\?\.status\)/, "only „not known there“ goes on locally");
  assert.doesNotMatch(body.slice(0, forget), /catch \(e\) \{ console\.info\("sign out: registry"[^}]*\}\s*\n\s*await S\.setSync/);
});
