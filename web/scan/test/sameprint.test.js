// „2× Counterspell“: ONE helper (trade.samePrint, ports 10.11.) for the receipt, the booking info and the import's list –
// there were three copies (trade-ticket, trade-book, import-trade). Same print = set, number, language, finish, name.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { samePrint, merged } from "../logic/trade.js";

test("rows: counts added, first order kept, foil true/1 alike, another language/finish/name stays apart; input untouched", () => {
  const rows = [["mh2", "267", "en", 0, 1, "Counterspell"], ["mh2", "267", "en", 0, 2, "Counterspell"],
                ["mh2", "267", "de", 0, 1, "Counterspell"], ["mh2", "267", "en", 1, 1, "Counterspell"],
                ["mh2", "267", "en", true, 3, "Counterspell"], ["", "", "en", 0, 1, "A"], ["", "", "en", 0, 1, "B"]];
  const copy = JSON.stringify(rows);
  assert.deepEqual(samePrint(rows), [["mh2", "267", "en", 0, 3, "Counterspell"], ["mh2", "267", "de", 0, 1, "Counterspell"],
                                     ["mh2", "267", "en", 1, 4, "Counterspell"], ["", "", "en", 0, 1, "A"], ["", "", "en", 0, 1, "B"]]);
  assert.equal(JSON.stringify(rows), copy);
});

test("objects: the same, extra fields of the first copy kept", () => {
  const xs = [{ set: "m10", number: "146", lang: "en", foil: false, name: "Lightning Bolt", count: 2, uid: "a" },
              { set: "m10", number: "146", lang: "en", foil: 0, name: "Lightning Bolt", count: 1, uid: "b" },
              { set: "m10", number: "146", lang: "en", foil: true, name: "Lightning Bolt", count: 1, uid: "c" }];
  assert.deepEqual(samePrint(xs).map(x => [x.uid, x.count, !!x.foil]), [["a", 3, false], ["c", 1, true]]);
  assert.equal(xs[0].count, 2, "input untouched");
});

test("the export's merged() stays the desktop's (no name in the key)", () => {
  assert.deepEqual(merged([["", "", "en", 0, 1, "A"], ["", "", "en", 0, 1, "B"]]), [["", "", "en", 0, 2, "A"]]);
});

test("no page keeps its own copy any more", () => {
  for (const f of ["pages/trade-ticket.js", "pages/trade-book.js", "pages/import-trade.js"]) {
    const s = readFileSync(new URL("../" + f, import.meta.url), "utf-8");
    assert.doesNotMatch(s, /function merged(Lines)?\(/, f);
    assert.match(s, /samePrint\(/, f);
  }
});

// the three old copies word for word (c4e5d380) – samePrint gives the same on 500 random lists (foil 0/1 as the pages
// get it; the only change: true and 1 now count as the same finish)
const oldBook = all => { const m = new Map(); for (const x of all) { const k = [...x.slice(0, 4), x[5]].join("|"), o = m.get(k); if (o) o[4] += x[4]; else m.set(k, [...x]); } return [...m.values()]; };
const oldTicket = rows => { const m = new Map(); for (const r of rows) { const k = [r.set, r.number, r.lang, r.foil ? 1 : 0, r.name].join("|"), o = m.get(k); if (o) o.count += r.count; else m.set(k, { ...r }); } return [...m.values()]; };
const oldImport = entries => { const out = new Map(); for (const e of entries) { const k = JSON.stringify([e.name, e.set, e.number, e.lang, e.foil]), x = out.get(k); if (x) x.count += e.count; else out.set(k, { ...e }); } return [...out.values()].sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())); };

test("500 random lists: samePrint = the three old copies (booking rows, receipt objects, the import's sorted list)", () => {
  let seed = 7;
  const rnd = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const pick = a => a[rnd(a.length)];
  for (let i = 0; i < 500; i++) {
    const rows = Array.from({ length: rnd(12) }, () => [pick(["mh2", "m10", ""]), pick(["1", "146", ""]), pick(["en", "de"]), rnd(2), 1 + rnd(4), pick(["Bolt", "bolt", "Counterspell", "Ägir"])]);
    assert.deepEqual(samePrint(rows), oldBook(rows));
    const objs = rows.map(([set, number, lang, foil, count, name]) => ({ set, number, lang, foil, count, name }));
    assert.deepEqual(samePrint(objs), oldTicket(objs));
    const sorted = samePrint(objs).sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));
    assert.deepEqual(sorted, oldImport(objs));
  }
});
