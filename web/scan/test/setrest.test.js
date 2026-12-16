// 0.9.11.141 (lead 26.11.2026, „counting faster“; Gordon's phone runs of 26.11.): the collector line's first place often
// loses the first character of both rows – „0139“ / „OB·EN“ for „C0139“ / „HOB·EN“. The number needs no letter, but „OB“
// is no set code, so the next place was read (two more runs, ~0.55 s). The set rest: with the NAME read in the same
// round, a set row that shows exactly one set code of that name's prints without its first character, a language code
// right behind it, and the WHOLE number of a print of the name in that set = this line. The promises: narrow (one
// character, one code, the whole number, Magic only, never without the name, never a token's detour), the language is
// read as always and never guessed, and it counts like name + collector line (READ_BOTH) under a how of its own.
// Second half: the measuring field BC_LAPS (the search's time per round, numbers only).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as R from "../recog/scanner.js";
import mtg from "../recog/games/mtg.js";

const sc = readFileSync(new URL("../recog/scanner.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
const fn = name => { const i = sc.indexOf(`function ${name}(`); assert.ok(i > 0, name); return sc.slice(i, sc.indexOf("\n}\n", i) + 2); };
const M = { model: "m1", batch: 1, versions: { fp: 3 }, created: "2026-11-01" };
function fresh() {
  R.load(null, null, { meta: M, dim: 4, count: 1, cards: [["z1", "Zzz", "ZZ", "1", 0]] }, "pokemon");
  R.load(null, null, { meta: M, dim: 4, count: 9, cards: [
    ["warg", "Warg Tactics", "HOB", "139", 0], ["prov", "Dwarven Provisioner", "HOB", "9", 0],
    ["two1", "Twice Printed", "HOB", "5", 0], ["two2", "Twice Printed", "XOB", "5", 0],
    ["re1", "Reprinted Card", "HOB", "77", 0], ["re2", "Reprinted Card", "LTR", "12", 0],
    ["soldier", "Soldier", "TMSH", "3", 0], ["agent", "Agent of Atlas", "MSH", "3", 0],
    ["de1", "Deutsche Karte", "HOB", "200", 0]] }, "mtg");
}
const rest = (nameText, num, set) => R.restLine(R.nameOf(nameText), R.parseLine(num, set), set);
const ids = (nameText, l) => R.lineRows(R.nameOf(nameText), l).map(i => R.card(i).id).join();

test("the phone's readings: the first character of both rows lost – the line all the same", () => {
  fresh();
  // as read on the phone (139-L4): „0139“ / „OB·ENADRIANRODRi“, „0009“ / „OB·EN RANDY GALL“
  assert.equal(R.parseLine("0139", "OB·ENADRIANRODRi").code, null, "without the rule: no set code, the next place is read");
  const a = rest("Warg Tactics", "0139", "OB·ENADRIANRODRi");
  assert.ok(a && a.rest === true);
  assert.equal(a.code, "HOB");
  assert.deepEqual(a.nums, ["139"]);
  assert.equal(ids("Warg Tactics", a), "warg");
  const b = rest("Dwarven Provisioner", "0009", "OB·EN RANDY GALL");
  assert.equal(b.code, "HOB");
  assert.equal(ids("Dwarven Provisioner", b), "prov");
  // the separator lost too – the language code still stands right behind the rest
  assert.equal(rest("Warg Tactics", "0139", "OBEN ADRIAN").code, "HOB");
});

test("the language is read behind the code as always – never guessed", () => {
  fresh();
  assert.equal(rest("Warg Tactics", "0139", "OB·EN").lang, R.parseLine("C 0139", "HOB·EN").lang);   // English: none
  assert.equal(rest("Deutsche Karte", "0200", "OB·DE Jemand").lang, "de");
  assert.equal(R.parseLine("C 0200", "HOB·DE Jemand").lang, "de", "the same as the whole line gives");
  // no language code behind the rest: not the line's shape – no rule (the next place is read as before)
  assert.equal(rest("Warg Tactics", "0139", "OB"), null);
  assert.equal(rest("Warg Tactics", "0139", "OB·XY NAME"), null);
  assert.equal(rest("Warg Tactics", "0139", "OBSCURE TEXT"), null);
});

test("narrow: one character lost, at least two left, one code among the name's prints, the whole number", () => {
  fresh();
  assert.equal(rest("Warg Tactics", "0139", "B·EN MANUEL"), null, "two characters lost");
  assert.equal(rest("Twice Printed", "0005", "OB·EN"), null, "two codes of this name fit (HOB, XOB): none");
  assert.equal(rest("Reprinted Card", "0077", "OB·EN").code, "HOB", "another set of the name that doesn't fit is no hindrance");
  assert.equal(rest("Reprinted Card", "0012", "OB·EN"), null, "the number is the name's print in ANOTHER set");
  assert.equal(rest("Warg Tactics", "0013", "OB·EN"), null, "a shorter number is no print of the name");
  assert.equal(rest("Warg Tactics", "01390", "OB·EN"), null, "a digit stuck to it: the whole run counts, no shortened candidate");
  assert.deepEqual(R.parseLine("01390", "HOB·EN").nums.slice(0, 2), ["1390", "139"], "… as the whole line would try");
  assert.equal(rest("Warg Tactics", "", "OB·EN"), null, "no number");
  assert.equal(rest("Dwarven Provisioner", "0139", "OB·EN"), null, "the number of another card");
});

test("never without the name, never over a whole code, never a token's detour, Magic only", () => {
  fresh();
  assert.equal(R.restLine(null, R.parseLine("0139", "OB·EN"), "OB·EN"), null);
  assert.equal(R.restLine("", R.parseLine("0139", "OB·EN"), "OB·EN"), null);
  assert.equal(rest("Warg Tactics", "C 0139", "HOB·EN"), null, "a set code read whole: the line as always, no rule");
  // a token's line reads the main set („T 0003 / MSH“): its rest „SH“ is no rest of the token's set TMSH
  assert.equal(rest("Soldier", "0003", "SH·EN"), null);
  assert.equal(rest("Soldier", "0003", "MSH·EN"), null, "MSH read whole is a code – the token is found as before (alts)");
  assert.equal(ids("Soldier", R.parseLine("T 0003", "MSH·EN")), "soldier");
  assert.equal(typeof mtg.restLine, "function");
  for (const g of ["pokemon", "yugioh", "lorcana"]) {
    assert.ok(!/restLine/.test(readFileSync(new URL(`../recog/games/${g}.js`, import.meta.url), "utf8")), g);
  }
  assert.match(fn("restLine"), /if \(!game\.restLine \|\| !name \|\| l\.code \|\| !l\.run\) return null;/);
});

test("where the rule sits: only with the name of this round's reading, under its own how, counted like both lines", () => {
  const body = fn("scanOnce");
  // while the line is read: the name the reading settled on – nothing else
  assert.match(body, /let readName = null;[^\n]*\n\s*const txt = await Ocr\.read\(video, frameRect, game, \{\n\s*isName: t => \{ const n = nameOf\(t\); if \(n\) readName = n; return !!n; \},\n\s*isLine: \(n, st\) => \{ const l = parseLine\(n, st\); return lineOk\(l\) \|\| !!restLine\(readName, l, st\); \}\}\);/);
  // after it: only when no code was read and the name is the one the reading had (not a name found later in another language)
  assert.match(body, /\n    if \(!line\.code && name && name === readName\) line = restLine\(name, line, txt\.set\) \|\| line;/);
  assert.equal((sc.match(/restLine\(/g) || []).length, 4);   // the function, the two uses, the profile's own
  assert.match(body, /res = exact\(rowsOfLine\[0\], 1, line\.rest \? HOW_REST : "name \+ collector line"\);/);
  assert.match(sc, /\nconst HOW_REST = "name \+ collector line \(set rest\)";\nconst READ_BOTH = new Set\(\["name \+ collector line", "collector line \+ name rest", HOW_REST\]\);\n/);
  // the line alone and the fingerprint's way never see it: restLine wants the name, and lineAlone reads line.code of parseLine
  assert.ok(!/restLine/.test(fn("lineAlone")));
});

test("the measuring field BC_LAPS: the last 50 rounds, numbers and the round's code only, written and never read", () => {
  assert.match(sc, /\nconst LAPS_N = 50;\nconst laps = \[\];\n/);
  assert.match(sc, /\n  laps\.push\(\[roundN, Math\.round\(tScan\), Math\.round\(now\), r\.timing\.find \|\| 0, Math\.round\(r\.ms\), r\.code, \.\.\.\(goneSaw \|\| \[-1, -1, -1\]\), goneN, \.\.\.readLap\(r\.timing\), Ocr\.runsOn\(\) === "webgpu" \? 1 : 0\]\);\n  if \(laps\.length > LAPS_N\) laps\.shift\(\);\n  globalThis\.BC_LAPS = laps;\n  return r;\n\}/);
  assert.equal((sc.match(/BC_LAPS/g) || []).length, 2);              // the comment and the one assignment
  // 144: five numbers behind – name, line, matching (+ the name alone), runs, the runs' ms; -1 each without a reading
  const readLap = new Function(`${sc.match(/\nexport const readLap = (t => [^;]*;)\n/)[1].replace(/^/, "return ")}`)();
  assert.deepEqual(readLap({find: 12, gate: 3}), [-1, -1, -1, -1, -1]);
  assert.deepEqual(readLap({"ocr-runs": 4, "ocr-name": 610, "ocr-line": 820, "ocr-rec": 1290, match: 7, solo: 5, ocr: 1431}), [610, 820, 12, 4, 1290]);
  assert.deepEqual(readLap({"ocr-runs": 0, "ocr-name": 31, "ocr-line": 0, "ocr-rec": 0}), [31, 0, 0, 0, 0]);
  assert.ok(readLap({"ocr-runs": 2}).every(Number.isFinite), "numbers only");
  assert.match(sc, /\n    const tm = performance\.now\(\);[^\n]*\n    line = parseLine\(txt\.num, txt\.set\);\n(?:[^\n]*\n){4}    rowsOfLine = lineRows\(name, line\);\n    lap\("match", tm\);\n/);
  assert.equal((sc.match(/lap\("match"/g) || []).length, 1);
  assert.equal((sc.match(/BC_LAPS\s*[.\[)]/g) || []).length, 0);     // never read: no member, no index, no argument
  assert.equal((sc.match(/\blaps\b(?!\.push|\.length|\.shift| = \[\];|;)/g) || []).length, 0, "laps is only filled, cut and handed out");
  assert.match(fn("scan"), /^function scan\(video, frameRect, opts\) \{\n  const tScan = performance\.now\(\);\n/);
});
