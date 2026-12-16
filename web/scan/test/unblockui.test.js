// Lifting a mailbox block on the profile (lead 08.11., PC = web, library's texts): the box „Blocked friends“ lists the
// mailbox blocks too, one row per ID with „Unblock“, the question as a line [Yes] [Back]; Yes -> relay.unblock (the
// server first); no connection -> the line, nothing changed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");

test("the profile lists the mailbox blocks and asks before unblocking", () => {
  const s = src("pages/profile.js");
  assert.match(s, /blockedList\(\{ G: ctx\.store\.global \}\)/, "loaded with the page");
  assert.match(s, /blocked\.length \|\| rblk\.length \?/, "the box also with only mailbox blocks");
  assert.match(s, /data-runblock=/);
  assert.match(s, /t\("pf_unblock_ask"\)/);
  assert.match(s, /data-act="rub-yes"/);
  assert.match(s, /data-act="rub-back"/);
  const yes = s.slice(s.indexOf('[data-act="rub-yes"]'), s.indexOf("for (const b of root.querySelectorAll(\"[data-unblock]\")"));
  assert.match(yes, /await R\.unblock\(\{ G: ctx\.store\.global, net: local \? null : R\.relayClient\(\), code: rAsk, localOnly: local \}\)/);
  assert.match(yes, /t\(net \? "pf_unblock_net" : "pf_unblock_other"\)/, "no connection vs any other refusal");
  assert.match(s, /t\("pf_unblock_busy"\)/);
});

test("library's / legal's texts", () => {
  const T = src("i18n/profile.js");
  assert.ok(T.includes("Blockierung aufheben? Ihr seid danach nicht wieder befreundet, aber die Person kann dir wieder eine Freundschaftsanfrage schicken."));
  assert.ok(T.includes("Das hat nicht geklappt – nichts wurde geändert. Versuch es später noch mal."));
  assert.ok(T.includes('pf_blocked: ["Blocked", "Blockiert"]'));
  assert.ok(T.includes("Keine Verbindung – nichts wurde geändert. Versuch es gleich noch einmal."));
});

test("outside Full Orbit (mailbox off): nothing unblocked, the line + „Change Orbit settings“ to the slider", () => {
  const s = src("pages/profile.js");
  const click = s.slice(s.indexOf('querySelectorAll("[data-runblock]")'), s.indexOf('[data-act="rub-orbit"]"]'));
  assert.match(s, /if \(orbit\.level\(rec\) !== "full" && x\?\.server !== false\) \{ rAsk = ""; rErr = \{ code: b\.dataset\.runblock, text: t\("pf_unblock_orbit"\), orbit: true \}; return draw\(\); \}/,
    "only a block that may lie on the server gets the Orbit line (PC d46a4436)");
  assert.match(s, /local = orbit\.level\(rec\) !== "full" && x\?\.server === false;/);
  assert.match(s, /data-act="rub-orbit"/);
  assert.ok(src("i18n/profile.js").includes("Zum Aufheben braucht Bent°Corner den Briefkasten – er gehört zum Ganzen Orbit. Es wurde nichts geändert."));
  void click;
});
