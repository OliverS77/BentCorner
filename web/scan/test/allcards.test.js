// logic/allcards.js: the light rows answer like Cards.get(), the print list of "All cards" (English, others only where
// no English print exists), db_query's rules – and the time for filter + sort over a made-up pack of 100 000 prints
// (the real Magic pack's size), written to the test log.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Cards } from "../cards.js";
import { printIndices, printRows, dbQuery } from "../logic/allcards.js";
import { filters, matcher, sortRows, ctxFrom, GAMES } from "../logic/libquery.js";

const TYPES = ["Creature — Elf Druid", "Instant", "Sorcery", "Legendary Creature — Dragon", "Artifact", "Enchantment — Aura",
               "Basic Land — Forest", "Token Creature — Goblin", "Legendary Planeswalker — Jace"];
const RAR = ["common", "uncommon", "rare", "mythic"];
const WORDS = ["Elf", "Dragon", "Bolt", "Shadow", "Storm", "Ancient", "Grove", "Fire", "Knight", "Angel", "Spirit", "Titan"];

// a pack in cards.json's shape (format 1): one array per field; nOracle cards, nPrints prints (every 9th card also in
// German, every 25th only in German)
export function makePack(nPrints, nOracle = Math.ceil(nPrints / 3)) {
  const nSets = Math.max(3, Math.round(nPrints / 250));
  const sets = {};
  for (let s = 0; s < nSets; s++) sets["s" + s.toString(36)] = [`Set ${s}`, `20${String(10 + (s % 15)).padStart(2, "0")}-0${1 + (s % 9)}-1${s % 10}`];
  const codes = Object.keys(sets);
  const O = { name: [], type_line: [], oracle_text: [], mana_cost: [], cmc: [], colors: [], color_identity: [], keywords: [], power: [],
              toughness: [], loyalty: [], layout: [], legalities: [], edhrec_rank: [], reserved: [], game_changer: [], faces: [] };
  for (let o = 0; o < nOracle; o++) {
    const tl = TYPES[o % TYPES.length];
    O.name.push(`${WORDS[o % WORDS.length]} ${WORDS[(o * 7 + 3) % WORDS.length]} ${o}`);
    O.type_line.push(tl);
    O.oracle_text.push(o % 4 ? `Draw a card. ${WORDS[o % 5]} deals ${o % 6} damage.` : "Flying");
    O.mana_cost.push(`{${o % 7}}`); O.cmc.push(o % 8); O.colors.push("WUBRG"[o % 5] + (o % 11 === 0 ? "G" : ""));
    O.color_identity.push("WUBRG"[o % 5]); O.keywords.push(o % 3 ? null : "Flying, Haste"); O.power.push(tl.includes("Creature") ? String(o % 9) : null);
    O.toughness.push(tl.includes("Creature") ? String(o % 7) : null); O.loyalty.push(null);
    O.layout.push(tl.startsWith("Token") ? "token" : "normal"); O.legalities.push(o % 13 ? "ll-" : "lb-"); O.edhrec_rank.push(o);
    O.reserved.push(0); O.game_changer.push(0); O.faces.push(null);
  }
  const P = { id: [], o: [], set_code: [], number: [], lang: [], rarity: [], released: [], finishes: [], booster: [], promo_types: [],
              frame_effects: [], border_color: [], full_art: [], img: [] };
  for (let i = 0; i < nPrints; i++) {
    const o = i % nOracle, round = Math.floor(i / nOracle);
    const lang = o % 25 === 0 ? "de" : round > 0 && o % 9 === 0 ? "de" : "en";
    P.id.push(i.toString(16).padStart(8, "0") + "-aaaa"); P.o.push(o); P.set_code.push(codes[(i * 31) % nSets]);
    P.number.push(String(1 + (i % 300))); P.lang.push(lang); P.rarity.push(RAR[(o + round) % 4]); P.released.push(null);
    P.finishes.push(i % 2 ? "nonfoil,foil" : "nonfoil"); P.booster.push(i % 5 ? 1 : 0); P.promo_types.push(null);
    P.frame_effects.push(null); P.border_color.push("black"); P.full_art.push(0); P.img.push(null);
  }
  return { sets, formats: ["standard", "modern", "legacy"], oracle: O, prints: P, img: { pattern: "https://img/{0}/{1}/{id}.jpg" } };
}

test("a light row answers like Cards.get()", () => {
  const cards = new Cards("mtg", makePack(400));
  const prices = { [cards.pack.prints.id[3] + "_0"]: { eur: 1.5, eur_foil: 4 } };
  const rows = printRows(cards, undefined, { price: id => prices[id] || null });
  assert.ok(rows.length > 0);
  for (const r of rows.slice(0, 120)) {
    const c = cards.get(r.id);
    for (const k of Object.keys(c)) {
      if (k === "eur" || k === "eur_foil") continue;
      assert.deepEqual(r[k], c[k], `${r.id} ${k}`);
    }
  }
  const p = rows.find(r => r.id === cards.pack.prints.id[3] + "_0");
  assert.equal(p.eur, 1.5); assert.equal(p.eur_foil, 4);
  assert.equal(rows.find(r => r !== p).eur, null);
});

test("All cards lists English prints, other languages only where a card has no English one", () => {
  const cards = new Cards("mtg", makePack(400));
  const P = cards.pack.prints, idx = [...printIndices(cards)];
  for (const i of idx) assert.ok(P.lang[i] === "en" || !cards.hasEn[P.o[i]]);
  const deOnly = idx.filter(i => P.lang[i] === "de");
  assert.ok(deOnly.length > 0, "German-only cards are listed");
  for (let i = 0; i < P.id.length; i++) if (P.lang[i] === "de" && cards.hasEn[P.o[i]]) assert.ok(!idx.includes(i));
  assert.deepEqual([...printIndices(new Cards("mtg", null, { cards: [] }))], []);
});

test("db_query: missing only leaves the owned prints out, nothing searched = no tokens", () => {
  const own = new Set(["a_0"]);
  assert.deepEqual(dbQuery({}, "", {}), { no_tokens: true });
  assert.deepEqual(dbQuery({}, "bolt", {}), {});
  assert.deepEqual(dbQuery({ set_codes: ["mh2"] }, "", {}), { set_codes: ["mh2"] });
  assert.deepEqual(dbQuery({ types: ["Creature"] }, "", { missing: false, ownedIds: own }), { types: ["Creature"] });
  assert.equal(dbQuery({}, "x", { missing: true, ownedIds: own }).exclude_ids, own);
  const cards = new Cards("mtg", makePack(300));
  const rows = printRows(cards);
  const f = dbQuery({}, "", {}), hit = matcher(f, "", {});
  assert.ok(rows.filter(hit).every(r => r.layout !== "token"));
  const ex = new Set([rows[0].id]);
  assert.ok(!rows.filter(matcher(dbQuery({}, "", { missing: true, ownedIds: ex }), "", {})).some(r => r.id === rows[0].id));
});

test("100 000 prints: filter + sort in memory (time in the log)", () => {
  const N = 100000;
  const t0 = performance.now();
  const cards = new Cards("mtg", makePack(N));
  const tPack = performance.now() - t0;
  const game = GAMES.mtg, ctx = ctxFrom(cards), owned = new Map([[cards.pack.prints.id[5] + "_0", 2]]);
  const ms = fn => { const a = performance.now(); const r = fn(); return [performance.now() - a, r]; };
  const [tRows, rows] = ms(() => printRows(cards, printIndices(cards), { price: () => null }));
  const run = (query, adv, sort) => ms(() => {
    const { f, text } = filters(query, adv, game, ctx);
    const f2 = dbQuery(f, text, { missing: false, ownedIds: new Set(owned.keys()) });
    const opts = { game, text, price: () => null, count: r => owned.get(r.id) || 0 };
    const hit = Object.keys(f2).length || text ? matcher(f2, text, opts) : null;
    return sortRows(hit ? rows.filter(hit) : rows, sort, opts);
  });
  const cases = [["", {}, "new"], ["", {}, "name"], ["dragon", {}, "relevance"], ["", { set_codes: ["s1"] }, "set"],
                 ["t:creature c:g", {}, "mv"], ["fire bolt", {}, "name"]];
  const lines = [`pack ${N} prints: Cards ${tPack.toFixed(0)} ms, ${rows.length} rows of "All cards" ${tRows.toFixed(0)} ms`];
  for (const [q, adv, sort] of cases) {
    const [t, out] = run(q, adv, sort);
    lines.push(`  filter + sort  "${q}"${adv.set_codes ? " set " + adv.set_codes : ""} / ${sort}: ${out.length} prints in ${t.toFixed(0)} ms`);
    assert.ok(out.length >= 0);
    assert.ok(t < 8000, `too slow: ${t} ms`);
  }
  console.log(lines.join("\n"));
});

test("the light rows share the card face's search-word slot with Cards.get() – warmed, the same hits", async () => {
  const { warmText } = await import("../logic/libquery.js");
  const SLOT = Symbol.for("bentcorner.libquery.text");
  const cards = new Cards("mtg", makePack(3000));
  const rows = printRows(cards, printIndices(cards));
  const r = rows[5];
  assert.ok(r[SLOT] && r[SLOT] === cards.get(r.id)[SLOT], "same slot object as Cards.get()");
  const hits = () => ["elf", "draw a", "dragon 1", "flying"].map(q => {
    const { f, text } = filters(q, {}, GAMES.mtg, ctxFrom(cards));
    return rows.filter(matcher(f, text, { game: GAMES.mtg })).map(x => x.id);
  });
  const cold = hits();
  assert.ok(cold.every(h => h.length), "every search finds something");
  assert.equal(warmText(rows, 1e9), rows.length);
  const warmHits = hits();
  assert.deepEqual(warmHits, cold);
});
