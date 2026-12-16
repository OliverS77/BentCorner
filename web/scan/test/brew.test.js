// logic/brew.js and the Brew part of logic/suggest.js against the desktop's collection/brew.py and suggest.py
// (fixture from tools/web_brew_fixture.py: random Magic collections, EDHREC off as in the web, a card-database
// stand-in for popular commanders and basic lands): the same overview, ideas, scores, drafts and diagnosis.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as B from "../logic/brew.js";
import * as Sg from "../logic/suggest.js";

const FIX = JSON.parse(fs.readFileSync(new URL("./brew.fixture.json", import.meta.url), "utf8"));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} vs ${b}`);
const fill = x => Array.isArray(x) ? Object.entries(x[1]).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, v), x[0]) : x;
const basicRow = name => FIX.basics[name] || null;
const title = x => Sg.ideaTitle(x, (s, v = {}) => fill([FIX.tr_en[s] ?? s, v]));
const pairs = cards => cards.map(([r, n]) => [r.id, n]);

test("brew.overview and tribes as brew.py", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const ov = B.overview(c.cards, c.fmt, c.colors);
    assert.equal(ov.total, c.overview.total, `case ${n} total`);
    assert.deepEqual(ov.per_color, c.overview.per_color, `case ${n} per colour`);
    assert.deepEqual(ov.archetypes.map(a => ({ ...a, name: fill(a.name), desc: fill(a.desc) })), c.overview.archetypes, `case ${n}`);
    assert.deepEqual(B.tribes(c.cards), c.tribes, `case ${n} tribes`);
  }
});

test("brew.commander_ideas / sixty_ideas and the drafts as brew.py + suggest.py (offline)", () => {
  for (const [n, c] of FIX.cases.entries()) {
    for (const key of c.keys) {
      const k = key || "", what = `case ${n} key ${k}`;
      const ci = B.commanderIdeas(c.cards, c.colors, key, { popular: () => c.popular });
      assert.deepEqual(ci.map(x => x.row.id), c.commander[k].map(x => x.id), what);
      ci.forEach((x, i) => {
        const w = c.commander[k][i];
        assert.equal(x.owned_cmdr, w.owned_cmdr); assert.equal(x.fit, w.fit); assert.deepEqual(x.examples, w.examples);
        near(x.score, w.score, what);
      });
      const si = B.sixtyIdeas(c.cards, c.fmt, c.colors, key);
      assert.deepEqual(si.map(x => [x.colors, fill(x.theme), x.cards.map(r => r.id), x.count, x.theme_n, title(x)]),
        c.sixty[k].map(x => [x.colors, x.theme, x.cards, x.count, x.theme_n, x.title]), what);
      si.forEach((x, i) => near(x.score, c.sixty[k][i].score, what));
      if (ci.length) {
        const [cmdr, cards] = Sg.draftCommander(ci[0].row, c.cards, { bonus: B.bonus(key), basicRow });
        assert.equal(cmdr.id, c.drafts[k].commander);
        assert.deepEqual(pairs(cards), c.drafts[k].cards, `${what} commander draft`);
      }
      if (si.length) assert.deepEqual(pairs(Sg.draftSixty(si[0], c.cards, { basicRow })), c.drafts[k + "|60"], `${what} 60 draft`);
    }
  }
});

test("suggest: commander candidates, the offline check and Surprise me (60) as suggest.py", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const cand = Sg.commanderCandidates(c.cards);
    assert.deepEqual(cand.map(x => x.row.id), c.candidates.map(x => x.id), `case ${n}`);
    cand.forEach((x, i) => near(x.offline, c.candidates[i].offline, `case ${n}`));
    const chk = Sg.commanderIdeas(c.cards);
    assert.deepEqual(chk.map(x => [x.row.id, x.owned]), c.cmdr_check.map(x => [x.id, x.owned]), `case ${n} check`);
    chk.forEach((x, i) => near(x.coverage, c.cmdr_check[i].coverage, `case ${n}`));
    const s = Sg.sixtyIdeas(c.cards, c.fmt !== "commander" ? c.fmt : "casual");
    assert.deepEqual(s.map(x => [x.colors, x.theme, x.cards.map(r => r.id), x.count, x.theme_n, title(x)]),
      c.surprise60.map(x => [x.colors, x.theme, x.cards, x.count, x.theme_n, x.title]), `case ${n} surprise`);
    s.forEach((x, i) => near(x.score, c.surprise60[i].score, `case ${n}`));
  }
});

test("brew.diagnose as brew.py (texts in English)", () => {
  for (const [n, c] of FIX.cases.entries()) {
    const got = B.diagnose(c.owned, c.cards, c.fmt, c.colors, ids => new Set(ids.filter(x => !x.startsWith("gone"))));
    assert.deepEqual(got.map(([lvl, x]) => [lvl, fill(x)]), c.diagnose, `case ${n}`);
  }
});
