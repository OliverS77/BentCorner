// logic/tradelib.js against the desktop (tradelib.fixture.json from collection/tradelib.py): the card column after
// every action (info line, empty text, visible/checked cards, grid/list), and the trade offer receipt – every
// drawing call of the desktop's image (recorded by a painter that writes down instead of drawing) as layout ops.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as tradelib from "../logic/tradelib.js";
import * as ticket from "../logic/ticket.js";

const ref = JSON.parse(readFileSync(new URL("./tradelib.fixture.json", import.meta.url), "utf-8"));

const FILTERS = { foil: r => r.foil, nonfoil: r => !r.foil, de: r => r.lang === "de", cheap: r => (r.price || 0) < 1 };

describe("Browser (one column of cards)", () => {
  test("every step like the desktop", () => {
    ref.browsers.forEach((c, n) => {
      const settings = { ...c.settings };
      const rows = c.rows.map(r => ({ ...r }));
      const b = new tradelib.Browser(settings, "x", { checkable: Boolean(n % 2) });
      c.acts.forEach((a, i) => {
        if (a[0] === "rows") b.setRows(rows, a[1]);
        else if (a[0] === "filters") b.setFilters(a[1].map(k => [k, k, FILTERS[k]]), a[2]);
        else if (a[0] === "search") b.setSearch(a[1]);
        else if (a[0] === "chip") b.chip(a[1], a[2]);
        else if (a[0] === "toggle") b.toggle(b.allRows[a[1]]);
        else if (a[0] === "all") b.checkAll(a[1]);
        else if (a[0] === "mode") b.setMode(a[1], ...(a.length > 2 ? [a[2]] : []));
        const got = { info: b.info, empty: b.empty, rows: b.rows.map(r => r.key), mode: b.mode, settings: { ...settings },
                      checked: b.checkedRows().map(r => r.key), active: [...b.active].sort() };
        assert.deepEqual(got, c.steps[i], `browser ${n}, step ${i} (${JSON.stringify(a)})`);
      });
    });
  });

  test("callbacks: onChecks when checks or chips change, onChange always", () => {
    let ch = 0, ck = 0;
    const b = new tradelib.Browser({}, "y", { checkable: true, onChange: () => ch++, onChecks: () => ck++ });
    b.setRows([{ key: "a", name: "A", set: "s", number: "1", price: 1 }]);
    b.toggle(b.allRows[0]);
    b.setMode("list");
    assert.equal(ck, 1);
    assert.ok(ch >= 3);
  });
});

// the desktop writes every block of the pixel code; the fixture keeps them as one entry (count, sums, edge)
function squeeze(ops) {
  const mods = ops.filter(o => o[0] === "mod"), rest = ops.filter(o => o[0] !== "mod");
  if (mods.length) rest.push(["mods", mods.length, mods.reduce((s, o) => s + o[1], 0), mods.reduce((s, o) => s + o[2], 0), mods[0][3]]);
  return rest;
}

describe("Trade offer receipt", () => {
  test("the same drawing as the desktop's offer_image", () => {
    ref.offers.forEach((c, n) => {
      const code = c.code ? [c.code[0], [...c.code[1]].map(Number)] : null;
      const lay = tradelib.offerLayout([c.me, null], [c.friend, null], c.get, c.give,
                                       { tk: c.tk, code, now: new Date(2026, 1, 1, 3, 4) });
      const got = squeeze(lay.ops).map(o => (o[0] === "text" ? o.slice(0, 13) : o));   // without the elide width
      assert.equal(got.length, c.ops.length, `offer ${n}: number of drawing calls`);
      got.forEach((o, i) => assert.deepEqual(o, c.ops[i], `offer ${n}, call ${i}`));
    });
  });

  test("JS's own pixel code fits the same grid", async () => {
    const c = ref.offers.find(o => o.tk);
    const code = await ticket.bits(c.tk);
    const lay = tradelib.offerLayout([c.me, null], [c.friend, null], c.get, c.give, { tk: c.tk, code });
    const mods = lay.ops.filter(o => o[0] === "mod");
    assert.equal(mods.length, code[1].filter(Boolean).length);
    assert.equal(lay.H - lay.cut, ticket.bandHeight(code[0]) + 96);
  });

  test("drawOffer draws onto a 2D context (recorded) and elides long names", () => {
    const calls = [];
    const g = new Proxy({}, {
      get: (o, k) => (k in o ? o[k] : k === "measureText" ? s => ({ width: s.length * 10 })
                     : (...a) => calls.push([k, ...a])),
      set: (o, k, v) => { o[k] = v; return true; },
    });
    const rows = [{ name: "X".repeat(80), set: "mh2", number: "1", count: 1, price: 1 }];
    const lay = tradelib.offerLayout(["Ben", null], ["Kim", null], rows, [], {});
    tradelib.drawOffer(g, lay);
    const texts = calls.filter(c => c[0] === "fillText").map(c => c[1]);
    assert.ok(texts.includes("BENT°CORNER"));
    const long = texts.find(s => s.startsWith("1×"));
    assert.ok(long.endsWith("…") && long.length * 10 <= 560 + 10, long);
  });
});
