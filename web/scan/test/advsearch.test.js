// logic/advsearch.js against the desktop (ui/searchbox.py): the fixture from tools/web_advsearch_fixture.py holds what the
// real SearchBox says – the sections of every game, and after every step of random scripts (section ops, chip clicks,
// "Clear all filters", Enter in the search field) the filters, the chips, the "(n)" of the button and the display options.
// The same scripts run here on the JS state. Below: hand-written cases for what is different on the web (immutability, load).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as A from "../logic/advsearch.js";
import { GAMES, filters } from "../logic/libquery.js";

const FX = JSON.parse(fs.readFileSync(new URL("./advsearch.fixture.json", import.meta.url), "utf8"));
const ctx = {
  codes: new Set(FX.codes), setNames: new Map(Object.entries(FX.set_names)), year: FX.year,
  nameStarts: t => { const p = t.replace(/[\\%_]/g, "").toLowerCase(); return FX.card_names.some(n => n.startsWith(p)); },
  isCardName: t => FX.card_names.includes(t.toLowerCase()),
};
const vocab = { sets: FX.catalog, sub: FX.vocab.sub, kw: FX.vocab.kw };
const plain = x => JSON.parse(JSON.stringify(x));
const sortedLangs = d => (d.langs ? { ...d, langs: [...d.langs].sort() } : d);

// what the test compares after every step
function observe(state, text) {
  const game = state.game;
  const f = filters("", A.toAdv(state, game), GAMES[game], ctx, false).f;
  const ch = A.chips(state, game, text, vocab).map(g => ({ kind: g.kind, title: g.title, values: g.values.map(v => v.text), off: g.off !== null }));
  return { f: plain(f), text, chips: ch, n: A.activeCount(state, game), display: sortedLangs(A.display(state)) };
}

// _sec_get of the desktop, made from a JS state
function snapOf(state) {
  const S = state.sections, g = state.game, out = {};
  const MODES = { sets: ["or", "and"], colors: ["any", "exact", "atmost"], count: ["min", "exact"], sub: ["any", "all"], kw: ["any", "all"] };
  for (const sec of A.sections(g, { kind: state.kind })) {
    const k = sec.key, s = S[k];
    if (k === "opts") { out.opts = { on: false }; continue; }
    const o = { on: s.on };
    if (MODES[k]) o.mode = MODES[k].indexOf(s.mode);
    if (s.boxes) o.boxes = Object.fromEntries(sec.items.map(i => [i.value, s.boxes[i.value]]));
    if (k === "sub" || k === "kw") o.states = Object.fromEntries(s.states);
    if (k === "sets") o.codes = s.codes;
    if (k === "text") o.texts = s.texts;
    if (k === "range") o.spins = Object.fromEntries(sec.items.map(i => [i.value, s.ranges[i.value] ? s.ranges[i.value].map(v => (v === null ? -1 : v)) : [-1, -1]]));
    if (k === "count") o.count = s.n;
    if (k === "colors") o.colors = Object.fromEntries(sec.items.map(i => [i.value, s.colors.includes(i.value)]));
    out[k] = o;
  }
  return plain(out);
}

function replay(sc) {
  let state = A.empty(sc.game, sc.kind), text = sc.start.text;
  assert.deepEqual(observe(state, text), sc.init, `${sc.game}/${sc.kind} start`);
  sc.steps.forEach(({ step, obs }, i) => {
    const click = op => { if (op.sec === "search") text = ""; else state = A.apply(state, op); };
    const old = JSON.stringify(state);
    const chipOps = () => A.chips(state, sc.game, text, vocab);
    if (step.t === "op") state = A.apply(state, step.op);
    else if (step.t === "chip") click(chipOps()[step.g].values[step.v].op);
    else if (step.t === "off") click(chipOps()[step.g].off);
    else if (step.t === "clear") state = A.clearAll(state);
    else if (step.t === "commit") ({ state, text } = A.commit(state, step.text, sc.game, ctx));
    else if (step.t === "text") text = step.text;
    assert.deepEqual(observe(state, text), obs, `${sc.game}/${sc.kind} step ${i} ${JSON.stringify(step)}`);
    assert.equal(JSON.stringify(A.load(A.save(state), sc.game, sc.kind)), JSON.stringify(state), `load(save) step ${i}`);
    assert.ok(typeof old === "string");
  });
  assert.deepEqual(snapOf(state), sc.snap, `${sc.game}/${sc.kind} snapshot`);
}

test("game table: the same labels and values as the desktop's sections", () => {
  assert.deepEqual(plain(A.GAME_DESC), FX.desc);
});

test("sections(): the same sections, order, titles and items as the desktop (every game, Library and deck)", () => {
  for (const c of FX.sections) {
    assert.deepEqual(plain(A.sections(c.game, { kind: c.kind })), c.out, `${c.game}/${c.kind}`);
    const s = A.empty(c.game, c.kind);
    assert.deepEqual(observe(s, ""), c.init, `${c.game}/${c.kind} empty`);
    assert.deepEqual(snapOf(s), c.snap, `${c.game}/${c.kind} empty snapshot`);
  }
});

test("random scripts of operations: filters, chips, button count and display options as on the desktop", () => {
  assert.ok(FX.scenarios.length >= 35);
  for (const sc of FX.scenarios) replay(sc);
});

test("a change returns a new state, the old one stays untouched (= Undo)", () => {
  const s0 = A.empty("mtg"), j0 = JSON.stringify(s0);
  const s1 = A.set(s0, "kw", { op: "value", value: "Flying", state: 1 });
  assert.equal(JSON.stringify(s0), j0);
  assert.deepEqual(s1.sections.kw, { on: true, mode: "any", states: [["Flying", 1]] });
  const s2 = A.set(s1, "types", { op: "value", value: "Land", state: 1 });
  assert.equal(s1.sections.types.boxes.Land, 2);
  assert.equal(s2.sections.types.boxes.Land, 1);
  const j2 = JSON.stringify(s2), cleared = A.clearAll(s2);
  assert.equal(JSON.stringify(s2), j2);
  assert.deepEqual(A.apply(cleared, { sec: "search", op: "clear" }), cleared);   // the field is the page's: state unchanged
  assert.deepEqual(cleared.sections.kw.states, []);
  assert.equal(cleared.sections.types.boxes.Land, 2);   // "Clear all filters": lands off again in the Library
});

test("defaults: types on except Land (Library), nothing else active; the deck starts with every type on", () => {
  const lib = A.empty("mtg", "library"), deck = A.empty("mtg", "deck");
  assert.equal(lib.sections.types.boxes.Land, 2);
  assert.equal(deck.sections.types.boxes.Land, 1);
  assert.deepEqual(A.toAdv(lib, "mtg"), { not_types: ["Land"] });
  assert.deepEqual(A.toAdv(deck, "mtg"), {});
  assert.equal(A.isActive(deck, "mtg"), false);
  assert.deepEqual(A.display(deck), { ident: true });
  assert.deepEqual(A.display(lib), { langs: [], langMode: "or", foil: "any", ownLang: false, missing: false, markOwned: false, altOnly: false });
});

test("entry switches its section on; the chip takes the value out, the group chip switches the group off", () => {
  let s = A.empty("pokemon");
  s = A.set(s, "colors", { op: "color", code: "R", on: true });
  s = A.set(s, "range", { op: "range", key: "pow", lo: 100, hi: null });
  assert.deepEqual(A.toAdv(s, "pokemon"), { colors: "R", color_mode: "any", ranges: { pow: [100, null] } });
  const ch = A.chips(s, "pokemon", "");
  assert.deepEqual(ch.map(g => [g.title, g.values.map(v => v.text)]),
    [["Energy type includes", ["R"]], [null, ["HP ≥ 100"]], [null, ["Clear all filters"]]]);
  assert.deepEqual(A.toAdv(A.apply(s, ch[1].values[0].op), "pokemon"), { colors: "R", color_mode: "any" });
  const off = A.apply(s, ch[0].off);
  assert.deepEqual(A.toAdv(off, "pokemon"), { ranges: { pow: [100, null] } });
  assert.equal(off.sections.colors.colors, "R");   // the selection stays
});

test("commit: syntax becomes chips, the rest stays in the field", () => {
  const { state, text } = A.commit(A.empty("mtg", "deck"), "t:elf k:flying mv>=3 draw year:1999", "mtg", ctx);
  assert.equal(text, "draw year:1999");
  assert.deepEqual(A.toAdv(state, "mtg"), {
    subtypes: ["Elf"], subtypes_mode: "any", keywords: ["Flying"], keywords_mode: "any", ranges: { mv: [3, null] } });
  assert.deepEqual(A.commit(A.empty("mtg"), "just words", "mtg", ctx), { state: A.empty("mtg"), text: "just words" });
  const solo = A.commit(A.empty("mtg", "deck"), "t:creature", "mtg", ctx).state;
  assert.equal(solo.sections.types.boxes.Creature, 1);
  assert.equal(solo.sections.types.boxes.Instant, 2);
});

test("load(): unknown values dropped, missing ones default, wrong types ignored", () => {
  const s = A.load({ sections: { types: { on: false, boxes: { Land: 1, Nonsense: 2, Creature: 7 } }, kw: { states: [["Flying", 2], ["x", 9], 5] },
    colors: { colors: "UXW", mode: "bogus" }, count: { n: 99, mode: "exact" }, range: { ranges: { mv: [-1, 4], nope: [1, 2] } },
    opts: { langs: ["de", "xx"], foil: "weird", missing: true } } }, "mtg", "library");
  assert.equal(s.sections.types.on, false);
  assert.equal(s.sections.types.boxes.Land, 1);
  assert.equal(s.sections.types.boxes.Creature, 1);
  assert.ok(!("Nonsense" in s.sections.types.boxes));
  assert.deepEqual(s.sections.kw.states, [["Flying", 2]]);
  assert.equal(s.sections.colors.colors, "WU");
  assert.equal(s.sections.colors.mode, "any");
  assert.deepEqual(s.sections.count, { on: false, n: 5, mode: "exact" });
  assert.deepEqual(s.sections.range.ranges, { mv: [null, 4] });
  assert.deepEqual(s.sections.opts, { langs: ["de"], langMode: "or", foil: "any", ownLang: false, missing: true, markOwned: false, altOnly: false });
  assert.deepEqual(A.load(null, "yugioh"), A.empty("yugioh"));
});

test("switchGame keeps sets, subtypes, owned, text and display options, restarts the rest", () => {
  let s = A.empty("mtg");
  s = A.set(s, "sets", { op: "set", code: "dom", on: true });
  s = A.set(s, "colors", { op: "color", code: "R", on: true });
  s = A.set(s, "opts", { op: "foil", mode: "only" });
  const p = A.switchGame(s, "pokemon");
  assert.equal(p.game, "pokemon");
  assert.deepEqual(p.sections.sets.codes, ["dom"]);
  assert.equal(p.sections.colors.colors, "");
  assert.equal(p.sections.opts.foil, "only");
  assert.deepEqual(Object.keys(p.sections.types.boxes), ["Pokémon", "Trainer", "Energy"]);
});
