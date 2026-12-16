// logic/libquery.js against the desktop (ui/searchbox.py, cards/carddb.py): the fixture from tools/web_libquery_fixture.py
// holds the desktop's answers for the search syntax and – for the card filters and sort orders – the result of the very
// SQL that carddb._filters / carddb.SORTS make, run on a throw-away database of invented cards. Below: hand-written
// cases for what the web does differently (arrays, the pack's legalities, missing fields, ctxFrom).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as Q from "../logic/libquery.js";

const FX = JSON.parse(fs.readFileSync(new URL("./libquery.fixture.json", import.meta.url), "utf8"));
const ctx = {
  codes: new Set(FX.codes), setNames: new Map(Object.entries(FX.set_names)), year: FX.year,
  nameStarts: t => { const p = t.replace(/[\\%_]/g, "").toLowerCase(); return FX.card_names.some(n => n.startsWith(p)); },
  isCardName: t => FX.card_names.includes(t.toLowerCase()),
};
const plain = x => JSON.parse(JSON.stringify(x));

test("games: the same descriptions as games/*.py", () => {
  for (const [key, g] of Object.entries(FX.games)) {
    const j = Q.GAMES[key];
    assert.ok(j, key);
    for (const k of ["palette", "colorSpecials", "colorWords", "cardTypes", "supertypes", "variantNumbers", "regulationMarks", "rarities", "ranges", "textFields", "supertypesMode"])
      assert.deepEqual(j[k], g[k], `${key}.${k}`);
    assert.deepEqual(Object.keys(j.flagTerms).sort(), g.flagTerms, `${key}.flagTerms`);
  }
  assert.deepEqual(Object.keys(Q.GAMES).sort(), Object.keys(FX.games).sort());
});

test("flag terms are the SQL of the game files (frame_effects LIKE)", () => {
  assert.equal(FX.games.lorcana.flagSql.Inkable, "COALESCE(c.frame_effects, '') LIKE '%inkable%'");
  assert.ok(Q.GAMES.lorcana.flagTerms.Inkable({ frame_effects: "legendary,INKABLE" }));
  assert.ok(!Q.GAMES.lorcana.flagTerms.Inkable({ frame_effects: null }));
});

test("parseQuery parity", () => {
  for (const c of FX.syntax.parse) {
    const [crit, rest] = Q.parseQuery(c.text);
    assert.deepEqual([plain(crit), rest], [c.crit, c.rest], JSON.stringify(c.text));
  }
});

test("splitYear / splitPrintQuery parity", () => {
  for (const c of FX.syntax.split_year) assert.deepEqual(Q.splitYear(c.text, ctx), c.year, JSON.stringify(c.text));
  for (const c of FX.syntax.split_print) assert.deepEqual(Q.splitPrintQuery(c.text, ctx), c.out, JSON.stringify(c.text));
});

test("colorLetters parity (every game)", () => {
  for (const c of FX.syntax.color_letters) assert.equal(Q.colorLetters(c.value, Q.GAMES[c.game]), c.out, `${c.game} ${c.value}`);
});

test("filters() parity: advanced search + syntax (every game)", () => {
  assert.ok(FX.syntax.filters.length > 500);
  for (const c of FX.syntax.filters) {
    const got = Q.filters(c.text, c.adv, Q.GAMES[c.game], ctx, c.live);
    assert.deepEqual(plain(got), c.out, `${c.game} ${JSON.stringify(c.text)} ${JSON.stringify(c.adv)} live=${c.live}`);
  }
});

test("ownedMatches parity; sort directions", () => {
  for (const c of FX.syntax.owned) assert.equal(Q.ownedMatches(c.count, c.n, c.mode), c.out, JSON.stringify(c));
  assert.deepEqual(Q.SORT_NATURAL, FX.sort_natural);
  assert.equal(Q.sortReverse("name", "asc"), false);
  assert.equal(Q.sortReverse("name", "desc"), true);
  assert.equal(Q.sortReverse("price", "desc"), false);
  assert.equal(Q.sortReverse("price", "asc"), true);
  assert.equal(Q.sortReverse("price", null), false);
  assert.equal(Q.sortReverse("unknown", "desc"), true);
});

for (const M of FX.matcher) {
  const opts = { game: Q.GAMES[M.game], price: r => r.eur ?? r.eur_foil ?? null, setsOf: r => M.sets_of[r.oracle_id] || [] };
  const idx = new Map(M.rows.map((r, i) => [r.id, i]));
  test(`matcher parity with carddb._filters + FTS, ${M.game} (${M.cases.length} cases)`, () => {
    let nonEmpty = 0;
    for (const c of M.cases) {
      const m = Q.matcher(c.f, c.text, opts);
      const got = M.rows.map((r, i) => m(r) ? i : -1).filter(i => i >= 0);
      assert.deepEqual(got, c.ids, `${JSON.stringify(c.f)} text=${JSON.stringify(c.text)}`);
      if (got.length) nonEmpty++;
    }
    assert.ok(nonEmpty > M.cases.length / 3, "the cases should find something");
  });
  test(`sortRows parity with carddb.SORTS, ${M.game}`, () => {
    for (const o of M.orders) {
      const keep = Q.matcher(o.f, "", opts);
      const rows = M.rows.filter(keep);
      const got = Q.sortRows(rows, o.sort, { ...opts, text: o.text, reverse: o.reverse }).map(r => idx.get(r.id));
      assert.equal(got.length, o.n);
      assert.deepEqual(got.slice(0, 60), o.ids, `${o.sort} reverse=${o.reverse} text=${JSON.stringify(o.text)}`);
    }
  });
  test(`nameRank parity, ${M.game}`, () => {
    for (const c of M.ranks) assert.equal(Q.nameRank({ name: c.name }, c.text), c.out, `${c.name} / ${c.text}`);
  });
}

// ---------- hand-written: what the web's rows look like ----------
const row = (o = {}) => ({ id: "x", name: "Llanowar Elves", set: "dom", set_code: "dom", number: "168", rarity: "common", released: "2018-04-27",
  type_line: "Creature — Elf Druid", oracle_text: "{T}: Add {G}.", colors: "G", keywords: "", cmc: 1, power: "1", toughness: "1", layout: "normal",
  legalities: JSON.stringify({ standard: "not_legal", modern: "legal", vintage: "restricted", legacy: "banned" }), ...o });
const hits = (f, text, r, opts) => Q.matcher(f, text, opts)(r);

test("legalities: the web pack lists every format with its status – only 'legal' counts, as the desktop's JSON", () => {
  assert.ok(hits({ formats: ["modern"] }, "", row()));
  assert.ok(!hits({ formats: ["standard"] }, "", row()));
  assert.ok(!hits({ formats: ["vintage"] }, "", row()));
  assert.ok(hits({ not_formats: ["standard"] }, "", row()));
  assert.ok(!hits({ not_formats: ["modern"] }, "", row()));
  assert.ok(hits({ formats_any: ["standard", "modern"] }, "", row()));
  assert.ok(hits({ formats: ["tcg_banned"] }, "", row({ legalities: JSON.stringify({ tcg_banned: 1 }) })));
  assert.ok(!hits({ formats: ["modern"] }, "", row({ legalities: null })));
  assert.ok(hits({ not_formats: ["modern"] }, "", row({ legalities: null })));
});

test("colors and keywords as arrays or null (the pack leaves empty values null)", () => {
  assert.ok(hits({ colors: "G" }, "", row({ colors: ["G"] })));
  assert.ok(hits({ colors: "C" }, "", row({ colors: null })));
  assert.ok(hits({ colors: "C", color_mode: "exact" }, "", row({ colors: "" })));
  assert.ok(!hits({ colors: "C" }, "", row({ colors: "G" })));
  assert.ok(hits({ colors: "M" }, "", row({ colors: "GW" })));
  assert.ok(hits({ colors: "GW", color_mode: "atmost" }, "", row({ colors: "G" })));
  assert.ok(!hits({ colors: "G", color_mode: "atmost" }, "", row({ colors: "GW" })));
  assert.ok(hits({ keywords: ["Flying", "Trample"], keywords_mode: "all" }, "", row({ keywords: ["Flying", "Trample"] })));
  assert.ok(!hits({ keywords: ["Fly"] }, "", row({ keywords: "Flying" })));
  assert.ok(hits({ not_keywords: ["Fly"] }, "", row({ keywords: null })));
  // Pokémon: no C/M buttons, "C" is Colorless (a palette letter)
  assert.ok(hits({ colors: "C" }, "", row({ colors: "C" }), { game: Q.GAMES.pokemon }));
});

test("price ranges: no price = SQL NULL = left out; price(row) decides", () => {
  const price = r => r.p ?? null;
  assert.ok(hits({ ranges: { price: [1, 3] } }, "", row({ p: 2 }), { price }));
  assert.ok(!hits({ ranges: { price: [1, 3] } }, "", row({ p: null }), { price }));
  assert.ok(!hits({ ranges: { price: [null, 3] } }, "", row({ p: null }), { price }));
  assert.ok(hits({ ranges: { price: [null, 3] } }, "", row({ p: 0 }), { price }));
  assert.ok(!hits({ ranges: { price: [0, 3] } }, "", row()), "no price function = no prices");
});

test("ranges: power '*' / empty is no number (GLOB '[0-9]*'); year from released", () => {
  assert.ok(!hits({ ranges: { pow: [0, 9] } }, "", row({ power: "*" })));
  assert.ok(hits({ ranges: { pow: [1, 1] } }, "", row({ power: "1+*" })));
  assert.ok(!hits({ ranges: { pow: [0, 9] } }, "", row({ power: null })));
  assert.ok(hits({ ranges: { year: [2018, 2018] } }, "", row()));
  assert.ok(!hits({ ranges: { year: [2019, null] } }, "", row()));
  assert.ok(!hits({ ranges: { year: [2000, null] } }, "", row({ released: null })));
  assert.ok(hits({ ranges: { mv: [1, 1] } }, "", row()));
  assert.ok(!hits({ ranges: { mv: [1, 1] } }, "", row({ cmc: null })));
});

test("full text: prefix per word, accents and case off, any column, all words", () => {
  const r = row({ name: "Lim-Dûl's Vault", oracle_text: "Placeholder text about your library." });
  assert.ok(hits({}, "lim", r));
  assert.ok(hits({}, "LIM-DUL vau", r));
  assert.ok(hits({}, "vault library", r));
  assert.ok(hits({}, "elf druid", row()), "type line is searched");
  assert.ok(!hits({}, "elves druid x", row()));
  assert.ok(!hits({}, "arowan", row()), "prefix, not substring");
  assert.ok(hits({}, "", row()), "no text = everything");
  assert.ok(!hits({}, "-", row()), "no word left = nothing");
  const fate = row({ name: "Fate of the Sun-Cryst" }), alt = { altNames: new Set(["Fate of the Sun-Cryst"]) };
  assert.ok(hits({}, "Schicksal", fate, alt), "printed name found by the caller");
  assert.ok(!hits({ rarities: ["rare"] }, "Schicksal", fate, alt), "filters still apply");
});

test("fields the web pack lacks are ignored (artist, flavor)", () => {
  assert.ok(hits({ texts: [["artist", "Avon", false]] }, "", row()));
  assert.ok(hits({ texts: [["flavor", "rain", true]] }, "", row()));
  assert.ok(!hits({ texts: [["artist", "Avon", false]] }, "", row({ artist: "Rebecca Guay" })), "a row that has the field is matched");
  assert.ok(hits({ texts: [["oracle", "add {g}", false]] }, "", row()));
  assert.ok(!hits({ texts: [["name", "elves", true]] }, "", row()));
});

test("owned filter: needs opts.count", () => {
  const f = { owned: [2, "min"] };
  assert.ok(hits(f, "", row(), { count: () => 3 }));
  assert.ok(!hits(f, "", row(), { count: () => 1 }));
  assert.ok(!hits(f, "", row(), { count: () => 0 }));
  assert.ok(hits({ owned: [5, "min"] }, "", row(), { count: () => 6 }));
  assert.ok(!hits({ owned: [5, "min"] }, "", row(), { count: () => 4 }));
  assert.ok(hits(f, "", row()), "without a count function it is ignored");
});

test("sets_mode and / onlyIds / excludeIds / noTokens / variant numbers", () => {
  const setsOf = () => ["dom", "woc"];
  assert.ok(hits({ set_codes: ["dom", "woc"], sets_mode: "and" }, "", row(), { setsOf }));
  assert.ok(!hits({ set_codes: ["dom", "ltr"], sets_mode: "and" }, "", row(), { setsOf }));
  assert.ok(hits({ set_codes: ["dom", "ltr"], sets_mode: "or" }, "", row(), { setsOf }));
  assert.ok(hits({}, "", row(), { onlyIds: new Set(["x"]) }));
  assert.ok(!hits({}, "", row(), { onlyIds: [] }));
  assert.ok(!hits({}, "", row(), { excludeIds: ["x"] }));
  assert.ok(!hits({}, "", row({ layout: "token" }), { noTokens: true }));
  assert.ok(hits({}, "", row({ layout: "normal" }), { noTokens: true }));
  const y = { game: Q.GAMES.yugioh };
  assert.ok(!hits({}, "", row({ number: "EN001-UR" }), y), "rarity variants once per set number");
  assert.ok(hits({ number: "EN001-UR" }, "", row({ number: "EN001-UR" }), y));
  assert.ok(hits({}, "", row({ number: "EN001-UR" }), { ...y, onlyIds: ["x"] }), "your own cards: all of them");
});

test("sortRows: collection sorts (count, new, cond), input untouched", () => {
  const rs = [row({ id: "a", name: "Bear" }), row({ id: "b", name: "ant" }), row({ id: "c", name: "Cat", set: "woc", set_code: "woc" })];
  const count = r => ({ a: 2, b: 2, c: 5 })[r.id], added = r => ({ a: 30, b: 10, c: 20 })[r.id], cond = r => ({ a: 1, b: 1, c: 0 })[r.id];
  const ids = (sort, o) => Q.sortRows(rs, sort, o).map(r => r.id).join("");
  assert.equal(ids("count", { count }), "cba");       // most first, then A-Z (case ignored)
  assert.equal(ids("count", { count, reverse: true }), "abc");
  assert.equal(ids("new", { added }), "acb");          // newest added first
  assert.equal(ids("cond", { cond }), "cba");          // best condition first, then A-Z
  assert.equal(rs.map(r => r.id).join(""), "abc");
});

test("ctxFrom: set codes, set names and card names from the pack", () => {
  const pack = { sets: { dom: ["Dominaria", "2018-04-27"], ltr: ["The Lord of the Rings: Tales of Middle-earth", "2023-06-23"] },
    oracle: { name: ["Llanowar Elves", "Time Spiral"] } };
  const c = Q.ctxFrom({ pack }, 2026);
  assert.deepEqual([...c.codes].sort(), ["dom", "ltr"]);
  assert.equal(c.setNames.get("dominaria"), "dom");
  assert.ok(c.nameStarts("llano") && !c.nameStarts("zzz") && c.isCardName("time spiral") && !c.isCardName("time"));
  assert.deepEqual(Q.filters("dominaria 12", {}, Q.GAMES.mtg, c).f, { set_codes: ["dom"], sets_mode: "or", number: "12" });
  assert.deepEqual(Q.filters("elves", {}, Q.GAMES.mtg, Q.ctxFrom({ pack: null })).f, {});
});
