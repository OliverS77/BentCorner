// D „one account key for everything“ – the web page (library 09.12.2026, PC = web: ui/accountui.py b0b49ccc, legal
// cleared the PC texts and pictures 09.12.). The logic (keyshare.js, account.js state: waitUntil, keyDue, keyNew,
// renewed/renewedBy, newDevices) is ports'; this checks the page's words and its wiring.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import TEXTS from "../i18n/account.js";

const U = readFileSync(new URL("../pages/account-ui.js", import.meta.url), "utf8");

test("the D texts are the PC's word for word (EN + DE)", () => {
  const want = {
    ac_once_hour: ["At most once per hour.", "Höchstens einmal je Stunde."],
    ac_wait: ["Possible again from {time}.", "Wieder möglich ab {time}."],
    ac_due: ["New {key} comes at {time}. Until then the old one is valid.", "Neuer {Key} kommt um {time}. Bis dahin gilt der alte."],
    ac_key_new: ["Your {key} is new now. The old one no longer works.", "Dein {Key} ist jetzt neu. Der alte gilt nicht mehr."],
    ac_new_dev: ["New device: {name}. Don't know it? Remove it with ✕.", "Neues Gerät: {name}. Kennst du es nicht? Entferne es mit ✕."],
    ac_renewed_by: ["New {key} from {name} – the old one no longer works.", "Neuer {Key} von {name} – der alte gilt nicht mehr."],
    ac_renewed_any: ["New {key} – the old one no longer works.", "Neuer {Key} – der alte gilt nicht mehr."],
  };
  for (const [k, v] of Object.entries(want)) assert.deepEqual(TEXTS[k], v, k);
});

test("a new key at most once an hour: while the box says wait the key is off and only the time line shows", () => {
  assert.ok(U.includes('key("new", a("ac_new"), "", blocked ? " disabled" : "")'), "the key is off while blocked");
  assert.ok(U.includes('p(blocked ? a("ac_wait", { time: hhmm(waitMs) }) : a("ac_new_line") + " " + a("ac_once_hour"))'));
  assert.ok(U.includes('e?.kind === "key_wait" ? ""'), "no „No connection“ line next to the time (PC 1929fd03)");
  // .143: „No connection“ only without an answer – else „That didn't work.“
  assert.ok(U.includes('e?.status === 0 || e?.kind === "net" || e instanceof TypeError ? a("ac_no_net")'));
  assert.ok(U.includes(': e?.kind === "busy" && Number(e?.retryAfter) > 0 ? a("ac_wait", { time: hhmm(Date.now() + Number(e.retryAfter) * 1000) }) : a("ac_sw_err");'), "the box's pause: its time (.144)");
});

test("after removing: the new key came by itself or comes at hh:mm – no „make a new one“ any more", () => {
  assert.ok(U.includes('if (st.keyNew && !(st.keyDue > Date.now())) h += p(a("ac_key_new"))'));
  assert.ok(U.includes('if (st.keyDue > Date.now()) h += p(a("ac_due", { time: hhmm(st.keyDue) }), "why ac-h")'));
  assert.equal(U.includes("ac_rm_code"), false, "„Does that device know your key? Then make a new one.“ is gone");
  assert.equal(U.includes("ac-blink"), false, "the key no longer blinks after removing");
});

test("hints are one line + OK (legal 09.12.: no dialog), marked seen only on OK", () => {
  assert.ok(U.includes('hint(bold("ac_new_dev", DL.nameOf(d)), "dev-ok")'));
  assert.ok(U.includes('hint(by ? bold("ac_renewed_by", by) : esc(a("ac_renewed_any")), "renewed-ok")'));
  for (const k of ['k === "dev-ok"', 'k === "renewed-ok"', 'k === "keynew-ok"']) assert.ok(U.includes(k), k);
});

test("no coupling code: „Add a device“ says how, no link to the code page", () => {
  assert.equal(U.includes('href="#/devices"'), false);
  assert.ok(U.includes('h += `<h3 class="sec">${esc(t("dl_add"))}</h3>${p(a("ac_move1"))}`'));
});

test("the lamp at „Account and devices“ while a hint or the key page waits (PC: the dot on the tab)", () => {
  const S = readFileSync(new URL("../pages/settings.js", import.meta.url), "utf8");
  assert.ok(S.includes(`const lamp = await ACC.waiting().catch(() => false);`));
  assert.ok(S.includes(`if (!latest()) return;\n  lampAt("account", lamp);`.replace(/\n/g, S.includes("\r\n") ? "\r\n" : "\n")), ".148: set by the newest draw only; 0.9.15 l: at the list's row");
  assert.ok(U.includes("if (st.unnoted || st.renewed || st.keyNew || st.newNote) return true;"));
});

test("no coupling code in the setup either: „Other ways“ keeps only the backup file (PC 91569294)", () => {
  const S = readFileSync(new URL("../pages/setup.js", import.meta.url), "utf8");
  assert.equal(S.includes('<div class="su-join"></div>'), false);
  assert.equal(S.includes("D.mountJoin("), false);
});

test("W-D1: a new key (also the one after „Remove“) gets the PC's note page – „New account key“, its line, red lines, I've noted it", () => {
  assert.ok(U.includes('h += `<h3 class="sec">${esc(a(renew ? "ac_new" : "ac_code"))}</h3>` + (renew ? p(a("ac_new_done"), "why ac-h") : "")'));
  assert.ok(U.includes('red() + `<div class="ac-keys">${key("done", a("ac_noted"), "on")}</div>` + p(a("ac_quiet"))'), "the quiet line every time (PC)");
  assert.ok(U.includes("const again = !ui.made && st.unnoted ? await A.code({ G: g }) : \"\";"), "the page stays until „I've noted it“ (UNNOTED from the logic)");
  assert.ok(U.includes("const renew = ui.made ? ui.newMade : st.unnotedNew;"));
});

test("the box's 429 code_wait (kind key_wait, performance 817e077c) locks the key: its until, else now + retryAfter", () => {
  assert.ok(U.includes('if (e?.kind === "key_wait") ui.waitUntil = Number(e.until) > 0 ? Number(e.until) : Math.floor(Date.now() / 1000) + (Number(e.retryAfter) || 3600);'));
  assert.ok(U.includes("const waitMs = Math.max(Number(st.waitUntil) || 0, Number(ui.waitUntil) || 0) * 1000, blocked = waitMs > Date.now();"));
});

test("the sync starts right after „Create“ and after signing in with the key – not only at the next app start", () => {
  assert.match(U, /const startSync = \(\) => import\("\.\.\/logic\/syncrunner\.js"\)\.then\(R => R\.boot\(\)\)/);
  assert.match(U, /ui\.made = \(await A\.create\(\{[^\n]*\}\)\)\.code; [^\n]*startSync\(\); \}\);/);
  assert.match(U, /if \(r\.result === "ok"\) \{ st\.typed = ""; startSync\(\); return onDone\(\); \}/);
});

test("✕ on Your devices removes the D way: no key typed, the new account key by itself, then its note page", () => {
  const D = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf8");
  const rm = D.slice(D.indexOf("async function rm1Do("), D.indexOf("export const rmErrKey"));
  assert.match(rm, /await Acc\.removeDevice\(\{ G: G\(\), net: vaultClient\(\), id: cur\.rid \}\);/);
  assert.doesNotMatch(rm, /removeOne|guardState/, "not the old removal with the protection code");
  assert.match(rm, /if \(\(await Acc\.state\(\{ G: G\(\) \}\)\)\.unnoted\) return ctx\.nav\.go\("#\/settings\/account"\);/);
  assert.match(D, /with: plan\.with\.map\([^\n]*\), guard: null \};/, "no code step before removing");
});

test("✕ on Your devices asks the short question of Settings › Account (legal 09.12.: PC and web word for word)", () => {
  const L = readFileSync(new URL("../pages/devlist-ui.js", import.meta.url), "utf8");
  assert.ok(L.includes('rm_ask1: ["Remove {name}?", "{name} entfernen?"]'));
  assert.ok(L.includes('rm_line1: ["Its data there is deleted when it is online again.", "Die Daten dort werden gelöscht, wenn es wieder online ist."]'));
  assert.deepEqual([TEXTS.ac_rm_ask, TEXTS.ac_rm_line], [["Remove {name}?", "{name} entfernen?"], ["Its data there is deleted when it is online again.", "Die Daten dort werden gelöscht, wenn es wieder online ist."]], "the same as Settings › Account");
  assert.doesNotMatch(L, /automatically get a new key/);
});

test("signing in with data on both sides: the join question in the sign-in box (lead 09.12., PC = web d337c8f7, Fassung A)", () => {
  assert.match(U, /import \{ mergeHtml \} from "\.\/devlist-ui\.js";/);
  assert.match(U, /if \(st\.join\) return `<div class="ac-signin ac-join">\$\{mergeHtml\(/, "the question instead of the field");
  assert.match(U, /if \(r\.result === "join"\) \{[^\n]*joinHold\(/);
  assert.match(U, /joinAnswer\(\{ G: await G\(\), S: await S\(\), net: await net\(\), kind \}\)/);
  assert.match(U, /\[data-act="jm-go"\]'\)\?\.addEventListener\("click", \(\) => answer\("merge"\)\)/);
  assert.match(U, /\[data-act="jm-cancel"\]'\)\?\.addEventListener\("click", \(\) => answer\(""\)\)/);
  assert.match(U, /if \(r\.result === "ok"\) \{ st\.join = null; startSync\(\); return onDone\(\); \}/, "merged: the sync starts at once");
  assert.match(U, /if \(h && !st\.join && el\.isConnected\) \{ st\.join = h; redraw\(\); \}/, "a question from before a reload is shown again");
});

test("the whole window is put up once – two calls at the same time make one window (found 09.12.)", () => {
  assert.match(U, /return \(lockBusy \|\|= openLock\(\)\.finally\(\(\) => \{ lockBusy = null; \}\)\);/);
  assert.match(U, /if \(!st \|\| lockEl\?\.isConnected\) return !!st;/);
});

// 0.9.14 (lead 10.12., PC = web: ui/accountui.py SHOW/HIDE, _rename_row)
test("[Show] [Copy] next to the key, no „Tap to show“ on it", () => {
  assert.deepEqual(TEXTS.ac_show, ["Show", "Zeigen"]);
  assert.deepEqual(TEXTS.ac_hide, ["Hide", "Verbergen"]);
  assert.match(U, /const codeKeys = \(ui, withShow\)/);
  assert.equal((U.match(/codeKeys\(ui, /g) || []).length, 2);               // both places the key is shown
  assert.doesNotMatch(U, /\$\{esc\(a\("ac_show"\)\)\}<\/button>/);           // the word is no longer on the dots
  assert.match(U, /ui\.copied = false; redraw\(\); \}, 2000\)/);            // „Copied“ only briefly
});

test("[Rename] in every device row of the account page, empty = the nickname (placeholder)", () => {
  assert.match(U, /key\("name", t\("dl_rename"\), "small"/);
  assert.match(U, /placeholder="\$\{esc\(DL\.nickName\(d\.nickShown \|\| d\.nick\)/);
  assert.match(U, /renameDevice\(dev === "me" \? null : dev, v\)/);
  assert.match(U, /if \(k === "name-save"\) return saveName\(\);/);
});

test("0.9.15 o (legal 15.12., PC = web accountui.RENEWED): the key set elsewhere – one plain line, no „new“, no device", () => {
  assert.deepEqual(TEXTS.ac_stale, ["Enter your {key} here – or make a new one.", "Gib deinen {Key} hier ein – oder mach einen neuen."]);
  assert.equal(TEXTS.ac_stale2, undefined, "the second line „Read it there …“ is gone");
  assert.ok(U.includes('if (st.stale) h += `<div class="ac-note">${p(a("ac_stale"), "why ac-h")}${keepHtml(ui)}</div>`;'), "field + Save stay");
  assert.equal(U.includes("staleName"), false, "the device's name is no longer looked up");
});
