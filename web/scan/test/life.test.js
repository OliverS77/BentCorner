// logic/life.js – the life counter (14.11.2026): seats and turns, table order, counters, commander damage, undo, chance
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../logic/life.js";

test("life: seats 2–8 – 2 face each other, even in two columns, odd with one across the bottom", () => {
  assert.deepEqual(L.seats(2).map(s => s.r), [180, 0]);
  assert.deepEqual(L.seats(4).map(s => s.r), [90, -90, 90, -90]);
  assert.deepEqual(L.seats(5).map(s => s.r), [90, -90, 90, -90, 0]);
  assert.equal(L.seats(5)[4].col, "1 / 3");
  for (let n = 2; n <= 8; n++) assert.equal(L.seats(n).length, n);
  assert.equal(L.seats(1).length, 2);
  assert.equal(L.seats(12).length, 8);
  assert.equal(L.rowsOf(6), "repeat(3, 1fr)");
  assert.equal(L.rowsOf(7), "repeat(3, 1fr) 0.8fr");
});

test("life: the others in table order – clockwise from one's own seat (lead 14.11.)", () => {
  // 4: 0 top-left, 1 top-right, 2 bottom-left, 3 bottom-right -> round: 2, 0, 1, 3
  assert.deepEqual(L.ring(4), [2, 0, 1, 3]);
  assert.deepEqual(L.opponents(4, 0), [1, 3, 2]);
  assert.deepEqual(L.opponents(4, 3), [2, 0, 1]);
  assert.deepEqual(L.ring(5), [2, 0, 1, 3, 4]);
  assert.deepEqual(L.opponents(5, 4), [2, 0, 1, 3]);
  assert.deepEqual(L.opponents(2, 0), [1]);
  for (let n = 2; n <= 8; n++) for (let i = 0; i < n; i++) {
    const o = L.opponents(n, i);
    assert.equal(o.length, n - 1);
    assert.ok(!o.includes(i));
  }
});

test("life: life, poison (not below 0), tax per commander, energy/experience", () => {
  const g = L.newGame({ n: 4, start: 40 });
  assert.equal(g.players[0].life, 40);
  L.change(g, 0, "life", -3); L.change(g, 0, "life", 10);
  assert.equal(g.players[0].life, 47);
  L.change(g, 1, "poison", -1);
  assert.equal(g.players[1].poison, 0);
  L.change(g, 1, "poison", 10);
  assert.equal(L.outWhy(g.players[1]), "poison");
  L.change(g, 2, "tax0", 2); L.change(g, 2, "tax1", 2);
  assert.deepEqual(g.players[2].tax, [2, 2]);
  L.change(g, 3, "energy", 3); L.change(g, 3, "exp", 1);
  assert.equal(g.players[3].energy, 3);
  assert.equal(L.change(g, 3, "nonsense", 1), null);
  assert.equal(g.undo.at(-1).what.kind, "exp");   // nothing recorded for an unknown kind
});

test("life: commander damage per source takes life too (switchable); 21 from ONE commander is only a hint", () => {
  const g = L.newGame({ n: 3, start: 40 });
  g.players[1].cmdrs = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
  const srcs = L.sources(g, 0).map(s => s.key);
  assert.deepEqual(srcs, ["1", "1:1", "2"]);   // table order from seat 0 (ring of 3: [0, 1, 2]); seat 1's partner right after it
  L.change(g, 0, "cmd:1", 11); L.change(g, 0, "cmd:1:1", 10);
  assert.equal(g.players[0].life, 19);
  assert.equal(L.cmdMax(g.players[0]), 11);
  assert.equal(L.outWhy(g.players[0]), null);   // 21 in all, but from two commanders
  L.change(g, 0, "cmd:1", 10);
  assert.equal(L.outWhy(g.players[0]), "cmd");
  assert.equal(g.players[0].life, 9);           // nothing taken away by itself – only the hint
  L.change(g, 0, "cmd:1", -25);
  assert.equal(g.players[0].cmd["1"], undefined);
  assert.equal(g.players[0].life, 30);          // the damage taken back gives its life back
  g.opts.cmdLife = false;
  L.change(g, 0, "cmd:2", 5);
  assert.equal(g.players[0].life, 30);
});

test("life: undo goes back step by step, monarch and initiative wander (one at the table)", () => {
  const g = L.newGame({ n: 4, start: 20 });
  L.change(g, 0, "life", -5);
  L.crown(g, "monarch", 2);
  L.crown(g, "monarch", 1);
  assert.equal(g.monarch, 1);
  L.crown(g, "monarch", 1);
  assert.equal(g.monarch, null);
  assert.equal(L.undo(g).kind, "monarch");
  assert.equal(g.monarch, 1);
  L.undo(g); L.undo(g);
  assert.equal(g.monarch, null);
  L.undo(g);
  assert.equal(g.players[0].life, 20);
  assert.equal(L.undo(g), null);
  for (let k = 0; k < L.UNDO_MAX + 20; k++) L.change(g, 0, "life", 1);
  assert.equal(g.undo.length, L.UNDO_MAX);
});

test("life: a new game keeps the table (names, commanders, colours) or starts fresh; broken storage -> fresh", () => {
  const g = L.newGame({ n: 4, start: 40 });
  g.players[0].name = "Alex"; g.players[0].cmdrs = [{ id: "x", name: "X" }]; g.players[0].life = 3; g.opts.energy = true;
  const same = L.newGame({ n: 5, start: 30 }, g);
  assert.equal(same.players[0].name, "Alex");
  assert.equal(same.players[0].cmdrs[0].name, "X");
  assert.notEqual(same.players[0].cmdrs, g.players[0].cmdrs);
  assert.equal(same.players[0].life, 30);
  assert.equal(same.players.length, 5);
  assert.equal(same.opts.energy, true);
  assert.equal(L.newGame({ n: 4 }).players[0].name, "");
  assert.equal(L.revive(null).n, 4);
  assert.equal(L.revive({ v: 1, n: 3, players: [] }).players.length, 4);
  const back = L.revive(JSON.parse(JSON.stringify(same)));
  assert.equal(back.players[0].name, "Alex");
});

test("life: dice, coin and who begins are even", () => {
  let k = 0; const seq = () => (k++ % 1000) / 1000;
  const d6 = new Map();
  for (let i = 0; i < 6000; i++) { const r = L.roll(6, seq); d6.set(r, (d6.get(r) || 0) + 1); }
  assert.deepEqual([...d6.keys()].sort(), [1, 2, 3, 4, 5, 6]);
  for (const c of d6.values()) assert.ok(Math.abs(c - 1000) <= 10, String(c));
  assert.equal(L.coin(() => 0.2), "heads");
  assert.equal(L.coin(() => 0.7), "tails");
  const f = new Map(); k = 0;
  for (let i = 0; i < 5000; i++) { const r = L.firstPlayer(5, seq); f.set(r, (f.get(r) || 0) + 1); }
  assert.equal(f.size, 5);
  for (const c of f.values()) assert.ok(Math.abs(c - 1000) <= 10, String(c));
});

test("life: where the round key touches a field's top row (in the field's own reading frame)", () => {
  // 4 seats on 390×844: left field 186×413, the key at its bottom-right corner (the column gap = its reading top)
  assert.equal(L.hubSide({ w: 186, h: 413 }, { x: 189, y: 416 }, 90, 34), "end");
  assert.equal(L.hubSide({ w: 186, h: 413 }, { x: 189, y: -3 }, 90, 34), "start");
  // right field: the gap is on its left
  assert.equal(L.hubSide({ w: 186, h: 413 }, { x: -3, y: 416 }, -90, 34), "start");
  // 2 seats: the key in the middle of both fields' reading tops
  assert.equal(L.hubSide({ w: 378, h: 413 }, { x: 189, y: 416 }, 180, 34), "mid");
  assert.equal(L.hubSide({ w: 378, h: 413 }, { x: 189, y: -3 }, 0, 34), "mid");
  // far away: nothing
  assert.equal(L.hubSide({ w: 378, h: 300 }, { x: 189, y: -200 }, 0, 34), null);
});

test("round 2: the menu is a track of its own (0 px closed – the fields never change places), the big field gets room", () => {
  for (let n = 2; n <= 8; n++) for (const orient of L.ORIENTS) for (const landscape of [false, true]) {
    const a = L.layout(n, { orient, landscape }), b = L.layout(n, { orient, landscape, menuPx: 220, big: 0 });
    assert.equal(a.cells.length, n);
    assert.deepEqual(a.cells, b.cells, `${n} ${orient} ${landscape}: the places stay when the menu opens`);
    assert.ok(a.rows.includes(" 0px") || a.rows.startsWith("0px"), a.rows);
    assert.ok(b.rows.includes("220px"));
    for (const c of a.cells) assert.notEqual(String(c.row), String(a.menuRow), "no field on the menu's track");
  }
  const t4 = L.layout(4, { big: 2 });
  assert.equal(t4.rows, "minmax(0, 1fr) 0px minmax(0, 2fr)");   // seat 2 (bottom left): its row 2fr …
  assert.equal(t4.cols, "minmax(0, 1.5fr) minmax(0, 1fr)");      // … and its column 1.5fr
  const f4 = L.layout(4, { big: 2, focus: true });   // R3b 4b: the commander-damage view even bigger
  assert.equal(f4.rows, "minmax(0, 1fr) 0px minmax(0, 3fr)");
  assert.equal(f4.cols, "minmax(0, 2fr) minmax(0, 1fr)");
  assert.deepEqual(L.layout(4, { orient: "me" }).cells.map(c => c.r), [0, 0, 0, 0]);
  assert.deepEqual(L.layout(2).cells.map(c => c.r), [180, 0]);
  assert.deepEqual(L.layout(2, { orient: "table180" }).cells.map(c => c.r), [0, 180]);
  assert.deepEqual(L.layout(4, { orient: "table180" }).cells.map(c => c.r), [-90, 90, -90, 90]);
  const wide5 = L.layout(5, { landscape: true });
  assert.deepEqual(wide5.cells.map(c => c.r), [180, 0, 180, 0, -90]);
  assert.equal(wide5.menuCol, "1 / 3", "the menu beside the end seat, never under it");
});

test("round 2: clockwise order from any layout – the same as before at the table", () => {
  for (let n = 2; n <= 8; n++) {
    const r = L.ringOf(L.layout(n).cells);
    const want = L.ring(n), at = r.indexOf(want[0]);
    assert.deepEqual(r.slice(at).concat(r.slice(0, at)), want, `${n}`);
  }
  const g = L.newGame({ n: 4 });
  const ring = L.ringOf(L.layout(4).cells);
  assert.deepEqual(L.sources(g, 0, ring).map(s => s.seat), L.opponents(4, 0));
});

// ---------- round 3 (lead 14.11.) ----------
test("round 3: Partner without a card – a second source and tax; off again: its damage and tax go (undo brings them back)", () => {
  const g = L.newGame({ n: 3 });
  assert.equal(L.sources(g, 0).length, 2);
  L.setPartner(g, 1, true);
  assert.equal(L.twoOf(g.players[1]), true);
  assert.deepEqual(L.sources(g, 0).filter(s => s.seat === 1).map(s => s.key), ["1", "1:1"]);
  L.change(g, 0, "cmd:1:1", 5); L.change(g, 1, "tax1", 2);
  assert.equal(g.players[0].cmd["1:1"], 5);
  L.setPartner(g, 1, false);
  assert.equal(g.players[0].cmd["1:1"], undefined);
  assert.equal(g.players[1].tax[1], 0);
  assert.equal(g.players[0].life, 35, "the life the damage took stays");
  assert.equal(L.undo(g).kind, "partner");
  assert.equal(g.players[0].cmd["1:1"], 5);
  assert.equal(g.players[1].partner, true);
  // two cards picked: two sources without the switch; the switch survives „Gleicher Tisch“
  const h = L.newGame({ n: 2 });
  h.players[0].cmdrs = [{ id: "a", name: "A" }, { id: "b", name: "B" }];
  assert.equal(L.sources(h, 1).length, 2);
  L.setPartner(g, 2, true);
  assert.equal(L.newGame({ n: 3 }, g).players[2].partner, true);
  assert.equal(L.revive(JSON.parse(JSON.stringify(g))).players[2].partner, true);
});

test("round 3: all facing up – the places mirrored, every field 180°, in both formats", () => {
  assert.deepEqual(L.ORIENTS, ["table", "table180", "me", "me180"]);
  for (let n = 2; n <= 8; n++) for (const landscape of [false, true]) {
    const me = L.layout(n, { orient: "me", landscape }), up = L.layout(n, { orient: "me180", landscape });
    assert.deepEqual(up.cells.map(c => c.r), Array(n).fill(180), `${n} ${landscape}`);
    assert.equal(up.cols, me.cols); assert.equal(up.rows, me.rows);
    assert.deepEqual(L.ringOf(up.cells).length, n);
  }
  const q = L.layout(4, { orient: "me180", landscape: true }).cells;
  assert.deepEqual(q.map(c => [c.col, c.row]), [["2", 3], ["1", 3], ["2", 1], ["1", 1]]);   // seat 1 now bottom right
});

test("round 3: the little table – where the others sit, seen from each seat (a top view)", () => {
  const view = (n, o, land, i) => {
    const m = L.mapOf(L.layout(n, { orient: o, landscape: land }).cells, i);
    const grid = Array.from({ length: m.rows }, () => Array(m.cols).fill("."));
    m.cells.forEach(c => { grid[c.row - 1][c.col - 1] = c.self ? "D" : String(c.seat + 1); });
    return grid.map(r => r.join("")).join("/");
  };
  assert.equal(view(4, "table", false, 3), "31/D2");          // Lea (4, bottom right): Jonas across, Mia diagonal, Mika beside
  assert.equal(view(4, "table", false, 0), "24/D3");
  assert.equal(view(2, "table", false, 0), "2/D");
  assert.equal(view(2, "table", false, 1), "1/D");
  assert.equal(view(5, "table", false, 4), "1.2/3.4/.D.");
  assert.equal(view(5, "table", true, 4), "2.1/4.3/.D.");      // landscape: the end seat looks along the table
  assert.equal(view(8, "table", false, 7), "7531/D642");
  assert.equal(view(4, "table180", false, 3), view(4, "table", false, 3), "turned round: the same view from the seat");
  for (let n = 2; n <= 8; n++) for (const o of L.ORIENTS) for (const land of [false, true]) {
    const lay = L.layout(n, { orient: o, landscape: land });
    for (let i = 0; i < n; i++) {
      const m = L.mapOf(lay.cells, i), at = m.cells.map(c => c.row + "," + c.col);
      assert.equal(new Set(at).size, n, `${n} ${o} ${land} ${i}: one place each`);
      assert.equal(m.cells.filter(c => c.self).length, 1);
      assert.ok(m.cols * m.rows <= 2 * n, `${n} ${o} ${land} ${i}: small (${m.cols}×${m.rows})`);
    }
  }
});

test("R3b (Oliver 15.11.): dragging moves one to another seat, the ones in between move up – everything goes along; undo", () => {
  const g = L.newGame({ n: 5 });
  ["A", "B", "C", "D", "E"].forEach((n, i) => { g.players[i].name = n; });
  g.players[3].partner = true;
  L.change(g, 3, "cmd:0", 7);       // A hit D
  L.change(g, 1, "cmd:3:1", 4);     // D's partner hit B
  L.change(g, 2, "life", -5);       // C
  L.crown(g, "monarch", 3); L.crown(g, "initiative", 0);
  assert.equal(L.moveSeat(g, 0, 3), true);   // A to seat 3: B, C, D move up one
  assert.deepEqual(g.players.map(p => p.name), ["B", "C", "D", "A", "E"]);
  assert.equal(g.players[2].cmd["3"], 7, "D (now seat 2) took 7 from A (now seat 3)");
  assert.equal(g.players[0].cmd["2:1"], 4, "B (now seat 0) took 4 from D's partner (now seat 2)");
  assert.equal(g.players[1].life, 35, "C's life went along");
  assert.equal(g.monarch, 2); assert.equal(g.initiative, 3);
  assert.equal(L.moveSeat(g, 4, 1), true);   // E to seat 1: the others between move down one
  assert.deepEqual(g.players.map(p => p.name), ["B", "E", "C", "D", "A"]);
  assert.equal(g.players[3].cmd["4"], 7, "D took 7 from A – both moved");
  assert.equal(L.moveSeat(g, 2, 2), false);
  assert.equal(L.undo(g).kind, "move");
  assert.equal(L.undo(g).kind, "move");
  assert.deepEqual(g.players.map(p => p.name), ["A", "B", "C", "D", "E"]);
  assert.equal(g.monarch, 3);
});

test("round 3: two change seats – everything of theirs goes with them (damage taken and dealt, crowns); undo", () => {
  const g = L.newGame({ n: 4 });
  g.players[0].name = "Mia"; g.players[2].name = "Jonas"; g.players[2].partner = true;
  L.change(g, 2, "cmd:0", 7);       // Mia hit Jonas
  L.change(g, 1, "cmd:2:1", 4);     // Jonas's partner hit seat 1
  L.change(g, 0, "life", -5);
  L.crown(g, "monarch", 2);
  assert.equal(L.swapSeats(g, 0, 2), true);
  assert.deepEqual(g.players.map(p => p.name), ["Jonas", "", "Mia", ""]);
  assert.equal(g.players[0].cmd["2"], 7, "Jonas (now seat 0) took 7 from Mia (now seat 2)");
  assert.equal(g.players[1].cmd["0:1"], 4, "the damage Jonas's partner dealt follows him");
  assert.equal(g.players[1].cmd["2:1"], undefined);
  assert.equal(g.players[2].life, 35);
  assert.equal(g.monarch, 0);
  assert.equal(L.swapSeats(g, 1, 1), false);
  assert.equal(L.undo(g).kind, "swap");
  assert.deepEqual(g.players.map(p => p.name), ["Mia", "", "Jonas", ""]);
  assert.equal(g.monarch, 2);
});

test("life: a lone 6 or 9 is marked (the line under it), nothing else (Oliver 04.12.2026)", () => {
  for (const v of [6, 9, "6", "9"]) assert.equal(L.u69(v), true, String(v));
  for (const v of [0, 1, 8, 16, 19, 60, 66, 69, 96, 99, -6, -9, "+6", "+9", "06", "", null, undefined]) assert.equal(L.u69(v), false, String(v));
});
