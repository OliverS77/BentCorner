// logic/sessions.js – the same cases as the desktop's tests/test_session_sums.py and tests/test_session_store.py.
//     node --test web/scan/test/
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import * as sessions from "../logic/sessions.js";
import { Session, sessionStats, kindOf, counts, COUNTERS } from "../logic/sessions.js";
import { memStore } from "./fakes.js";

let n = 0;
function card(name, eur, eurFoil = null, rarity = "common") {
  const i = ++n;
  return { id: `t${i}`, name, set: "TST", number: String(i), rarity, eur, eur_foil: eurFoil,
           img: `data/card-images/tst/${i}_0.jpg`, finishes: ["nonfoil", "foil"], booster: true };
}

// packs: lists of [card, foil] – each list one pack (opening boosters unless kind says otherwise)
function session(packs, { paid = 0.0, kind = "packs" } = {}) {
  const s = new Session();
  s.setInfo({ paid, kind });
  packs.forEach((pack, i) => {
    if (i) s.newPack();
    for (const [c, foil] of pack) s.addManual(c, foil);
  });
  return s;
}

describe("Sums", () => {
  test("totals, average, best pack and balance", () => {
    const a = card("A", 0.50), b = card("B", 12.00, 30.00, "rare"), c = card("C", 1.25), d = card("D", 4.10, null, "mythic");
    const st = session([[[a, false], [b, true]], [[c, false], [d, false]]], { paid: 20.0 }).toDict().stats;
    assert.equal(st.packs, 2);
    assert.equal(st.cards, 4);
    assert.equal(st.total, 35.85);              // 0.50 + 30.00 (foil) + 1.25 + 4.10
    assert.equal(st.avg_pack, 17.93);           // 35.85 / 2, rounded
    assert.deepEqual(st.best_pack, { number: 1, total: 30.5 });
    assert.equal(st.biggest_hit.name, "B");
    assert.deepEqual(st.counts, { mythic: 1, rare: 1, foil: 1 });
    assert.equal(st.paid, 20.0);
    assert.equal(st.profit, 15.85);
  });

  test("no stake, no balance", () => {
    assert.equal(session([[[card("A", 2.0), false]]]).toDict().stats.profit, null);
  });

  test("loss is negative", () => {
    assert.equal(session([[[card("A", 2.0), false]]], { paid: 5.0 }).toDict().stats.profit, -3.0);
  });

  test("foil switch reprices", () => {
    const s = session([[[card("B", 12.00, 30.00, "rare"), false]]]);
    assert.equal(s.toDict().stats.total, 12.0);
    s.toggleFoil();
    assert.equal(s.toDict().stats.total, 30.0);
  });

  test("unknown price counts as zero and is no hit", () => {
    const st = session([[[card("A", null), false], [card("B", 1.0), false]]]).toDict().stats;
    assert.equal(st.total, 1.0);
    assert.equal(st.biggest_hit.name, "B");
  });

  test("undo removes the card from the sums", () => {
    const s = session([[[card("A", 2.0), false], [card("B", 3.0), false]]]);
    s.undo();
    const st = s.toDict().stats;
    assert.deepEqual([st.cards, st.total], [1, 2.0]);
  });

  test("merge into previous keeps the sum", () => {
    const s = session([[[card("A", 2.0), false]], [[card("B", 3.0), false]]]);
    const before = s.toDict().stats.total;
    s.mergeIntoPrevious(1);
    const st = s.toDict().stats;
    assert.deepEqual([st.packs, st.total], [1, before]);
  });

  test("singles have no packs and no average", () => {
    const s = session([[[card("A", 2.0), false], [card("B", 3.0), false]]], { paid: 4.0, kind: "singles" });
    s.newPack();   // singles: everything stays in one list
    const st = s.toDict().stats;
    assert.deepEqual([st.packs, st.avg_pack, st.best_pack], [0, 0.0, null]);
    assert.deepEqual([st.total, st.profit], [5.0, 1.0]);
  });

  test("scanning cards is one list without pack figures", () => {
    const s = session([[[card("A", 2.0), false], [card("B", 3.0, null, "rare"), false]]], { paid: 4.0, kind: "cards" });
    s.newPack();
    const st = s.toDict().stats;
    assert.equal(s.packs.length, 1);
    assert.deepEqual([st.packs, st.avg_pack, st.best_pack], [0, 0.0, null]);
    assert.deepEqual([st.cards, st.total, st.profit, st.biggest_hit.name], [2, 5.0, 1.0, "B"]);
  });

  test("saved stats equal recomputed", () => {
    const s = session([[[card("A", 2.0), false]], [[card("B", 3.0, 7.0), true]]], { paid: 1.0 });
    const d = s.toDict();
    const again = new Session([], JSON.parse(JSON.stringify(d)));
    assert.deepEqual(sessionStats(again.packs, again.info), d.stats);
  });
});

describe("Kinds", () => {
  test("new session scans cards", () => {
    const snap = new Session().snapshot();
    assert.deepEqual([snap.kind, snap.packs_shown, snap.can_cards], ["cards", false, true]);
  });

  test("saved session without kind stays packs", () => {
    const d = session([[[card("A", 2.0), false]], [[card("B", 3.0), false]]]).toDict();
    delete d.info.kind;
    const old = new Session([], d);
    assert.deepEqual([kindOf(old.info), old.snapshot().packs_shown], ["packs", true]);
    assert.equal(sessionStats(old.packs, old.info).packs, 2);
    old.addManual(card("C", 1.0));
    old.newPack();
    assert.equal(old.packs.length, 3);
  });

  test("to cards only with at most one pack", () => {
    const s = session([[[card("A", 2.0), false]], [[card("B", 3.0), false]]]);
    assert.equal(s.snapshot().can_cards, false);
    assert.equal(s.setKind("cards"), false);
    assert.equal(s.info.kind, "packs");
    s.mergeIntoPrevious(1);
    assert.equal(s.setKind("cards"), true);
    assert.equal(s.toDict().stats.packs, 0);
  });

  test("cards to packs makes the list pack one", () => {
    const s = session([[[card("A", 2.0), false]]], { kind: "cards" });
    assert.equal(s.setKind("packs"), true);
    s.newPack();
    s.addManual(card("B", 3.0));
    const st = s.toDict().stats;
    assert.deepEqual([st.packs, st.best_pack], [2, { number: 2, total: 3.0 }]);
  });

  test("unknown kind is refused", () => {
    assert.equal(new Session().setKind("box"), false);
  });

  test("cards view newest first with pack and place", () => {
    const a = card("A", 1.0), b = card("B", 2.0), c = card("C", 3.0);
    const s = session([[[a, false], [b, false]], [[c, false]]]);
    assert.deepEqual(s.cardsView().map(e => [e.name, e.pack, e.idx]), [["C", 2, 0], ["B", 1, 1], ["A", 1, 0]]);
  });
});

describe("Counters", () => {
  const entry = (rarity, foil = false, id = "x") => ({ id, rarity, foil });

  test("magic", () => {
    const cards = [entry("mythic"), entry("rare", true), entry("rare"), entry("common", true)];
    assert.deepEqual(counts(cards, "mtg"), { mythic: 1, rare: 2, foil: 2 });
  });

  test("each game counts its own levels", () => {
    for (const g of ["pokemon", "yugioh", "lorcana"]) {
      const top = COUNTERS[g].tiers[0][1][0], second = COUNTERS[g].tiers[1][1][0];
      const got = counts([entry(top.toUpperCase()), entry(second), entry(second), entry("common")], g);
      assert.deepEqual([got.mythic, got.rare], [1, 2], g);   // case doesn't matter
    }
  });

});

describe("Store", () => {
  const sess = (id, started, cards = 1, ended = null, info = {}) =>
    ({ id, started, ended, info, packs: [{ opened: started, cards: Array.from({ length: cards }, (_, i) => ({ id: `c${i}` })) }] });

  test("save, load, delete", async () => {
    const st = memStore(), d = sess("s1", 1.0);
    await sessions.save(st, d);
    assert.equal(await sessions.exists(st, "s1"), true);
    const back = await sessions.load(st, "s1");
    delete back._t;
    assert.deepEqual(back, d);
    await sessions.remove(st, "s1");
    assert.equal(await sessions.exists(st, "s1"), false);
    await sessions.remove(st, "s1");   // twice is fine
  });

  test("load all newest first", async () => {
    const st = memStore();
    for (const [sid, t] of [["a", 1.0], ["b", 3.0], ["c", 2.0]]) await sessions.save(st, sess(sid, t));
    assert.deepEqual((await sessions.loadAll(st)).map(s => s.id), ["b", "c", "a"]);
  });

  test("latest open resumes and ends empty ones", async () => {
    const st = memStore();
    await sessions.save(st, sess("old", 1.0));
    await sessions.save(st, sess("done", 3.0, 1, 4.0));
    await sessions.save(st, sess("empty", 5.0, 0));
    assert.equal((await sessions.latestOpen(st)).id, "old");
    assert.equal((await sessions.load(st, "empty")).ended, 5.0);   // started, never used: quietly ended
  });

  test("kinds in statistics", () => {
    const imp = sess("i", 1), singles = sess("s", 1, 1, null, { kind: "singles" }), normal = sess("n", 1);
    imp.info = { import: true };   // own import (Import/Export → Collection)
    assert.deepEqual([imp, singles, normal].map(sessions.countsInStats), [false, false, true]);
    assert.ok(sessions.isImport(imp) && sessions.isSingles(singles));
  });

  test("session saves and reloads identically", async () => {
    const st = memStore(), s = new Session();
    s.addManual({ id: "t1", name: "A", set: "TST", number: "1", rarity: "rare", eur: 2.5, eur_foil: null,
                  img: "data/card-images/tst/1_0.jpg", finishes: ["nonfoil"], booster: true });
    const d = s.toDict();
    await sessions.save(st, d);
    const again = new Session([], await sessions.load(st, d.id));
    assert.deepEqual(again.toDict().stats, d.stats);
    assert.ok(Math.abs(again.started - Date.now() / 1000) < 60);
  });
});

describe("Scanning", () => {
  test("the same card counts again only after an empty frame or a pause", () => {
    let t = 100;
    const s = new Session([], null, { now: () => t });
    const a = card("A", 1.0), b = card("B", 1.0);
    s.onCard(a); s.onCard(a);
    assert.equal(s.pack.length, 1);           // still in front of the camera
    s.onEmpty(); t += 0.5; s.onCard(a);
    assert.equal(s.pack.length, 1);           // gone only briefly
    s.onEmpty(); t += 2; s.onCard(a);
    assert.equal(s.pack.length, 2);           // put down and shown again
    s.onCard(b); s.onCard(a, null, true);
    assert.equal(s.pack.length, 4);           // force: definitely another copy
  });

  test("an inactive session starts with its first card", () => {
    let t = 50;
    const s = new Session([], { id: "x", info: { active: false }, started: 1 }, { now: () => t });
    s.addManual(card("A", 1.0));
    assert.deepEqual([s.active, s.started, s.autostarted], [true, 50, 50]);
  });
});

describe("Parity with Python", () => {
  test("sessionStats gives exactly what scanner.core.session_stats gave (sessions.fixture.json)", async () => {
    const { readFileSync } = await import("node:fs");
    const ref = JSON.parse(readFileSync(new URL("./sessions.fixture.json", import.meta.url), "utf-8"));
    for (const [i, c] of ref.cases.entries()) assert.deepEqual(sessionStats(c.packs, c.info, c.game), c.stats, `case ${i} (${c.game})`);
  });
});
