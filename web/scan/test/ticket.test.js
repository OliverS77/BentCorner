// logic/ticket.js + logic/rscode.js against the desktop (ticket.fixture.json from collection/ticket.py, rscode.py):
// the compact JSON byte for byte, Python's pixel-code bytes read by JS, JS's read back, Reed-Solomon both ways.
//     node --test "web/scan/test/*.test.js"
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as ticket from "../logic/ticket.js";
import * as rscode from "../logic/rscode.js";

const ref = JSON.parse(readFileSync(new URL("./ticket.fixture.json", import.meta.url), "utf-8"));
const hex = h => Uint8Array.from(h.match(/../g) || [], x => parseInt(x, 16));
const toHex = b => [...b].map(x => x.toString(16).padStart(2, "0")).join("");

// the pixel code of these bytes drawn like the desktop's ticket: light block = 1, dark = 0, at scale s
function draw(bytes, lay, s = 1, noise = 0) {
  const raw = [];
  for (const b of bytes) for (let k = 0; k < 8; k++) raw.push((b >> (7 - k)) & 1);
  const rows = Math.ceil(raw.length / lay.COLS);
  while (raw.length < rows * lay.COLS) raw.push(0);
  const m = ticket.mask(raw.length);
  const H = ticket.BOTTOM + rows * lay.M + 60;
  const width = Math.round(lay.W * s), height = Math.round(H * s);
  const data = new Uint8Array(width * height).fill(128);
  raw.forEach((a, i) => {
    const [x, y, e] = ticket.moduleRect(i, H, lay);
    const v = (a ^ m[i]) ? 235 : 25;
    for (let yy = Math.round(y * s); yy < Math.round((y + e) * s); yy++)
      for (let xx = Math.round(x * s); xx < Math.round((x + e) * s); xx++) data[yy * width + xx] = v;
  });
  let seed = 7;
  if (noise) for (let i = 0; i < data.length; i++) {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    data[i] = Math.max(0, Math.min(255, data[i] + ((seed >> 16) % (2 * noise + 1)) - noise));
  }
  return { data, width, height };
}

describe("Reed-Solomon", () => {
  test("encode and decode like rscode.py (with damaged bytes)", () => {
    for (const c of ref.rs) {
      assert.equal(toHex(rscode.encode(hex(c.data), c.nsym)), c.encoded);
      let got = null;
      try { got = toHex(rscode.decode(hex(c.damaged), c.nsym)); } catch (e) { got = null; }
      assert.equal(got, c.decoded, `nsym ${c.nsym}`);
    }
  });
});

describe("Ticket", () => {
  test("scrambling pattern", () => assert.deepEqual(ticket.mask(64), ref.mask));

  test("compact JSON byte for byte, label, games, money", () => {
    for (const c of ref.cases) {
      assert.equal(ticket.compactJson(c.ticket), c.compact);
      assert.equal(ticket.label(c.ticket), c.label);
      assert.deepEqual(ticket.gamesIn(c.ticket), c.games);
      assert.equal(ticket.moneyFromMe(c.ticket, c.me[0] + "ffff"), c.money_me);
      assert.equal(ticket.moneyFromMe(c.ticket, c.friend[0]), c.money_friend);
    }
  });

  test("create: same cards, order, game and money as ticket.new", () => {
    for (const c of ref.cases) {
      const t = ticket.create(c.me, c.friend, c.give, c.get, { tradeId: c.ticket.x === c.ticket.id ? null : c.ticket.x,
        version: c.ticket.n, kind: c.ticket.k, money: c.ticket.m / 100, game: c.cur, now: c.ticket.t });
      for (const k of ["v", "t", "f", "o", "a", "b", "n", "k", "g"]) assert.deepEqual(t[k], c.ticket[k], k);
    }
    const t = ticket.create(["me", "Me"], ["fr", "Fr"], [], [], { money: 2.675 });
    assert.equal(t.m, 268);   // 2.675 * 100 = 267.5 exactly -> round() to even: 268, as in Python
  });

  test("Python's pixel code is read by JS (both layouts, smaller, noisy)", async () => {
    for (const [i, c] of ref.cases.entries()) {
      const want = ticket.expand(JSON.parse(c.compact));
      for (const [lay, s, noise] of [[ticket.RECEIPT, 1, 0], [ticket.RECEIPT, 0.75, 20], [ticket.WIDE, 1, 0]]) {
        const rows = Math.ceil(hex(c.bytes).length * 8 / lay.COLS);
        if (rows > lay.MAX_ROWS) continue;
        assert.deepEqual(await ticket.decodeGray(draw(hex(c.bytes), lay, s, noise)), want, `case ${i} ${lay.W} ${s}`);
      }
    }
  });

  test("JS writes, JS reads (own zlib)", async () => {
    for (const c of ref.cases.slice(0, 8)) {
      const got = await ticket.decodeGray(draw(await ticket.toBytes(c.ticket), ticket.RECEIPT));
      assert.deepEqual(got, ticket.expand(JSON.parse(c.compact)));
      const b = await ticket.bits(c.ticket);
      if (b) assert.equal(b[1].length % ticket.RECEIPT.COLS, 0);
    }
  });

  test("side: who gives what", () => {
    const t = { f: ["aaaa1111", "A"], o: ["bbbb2222", "B"], a: [["x"]], b: [["y"]] };
    assert.deepEqual(ticket.side(t, "bbbb2222ffff"), [[["y"]], [["x"]], ["aaaa1111", "A"]]);
    assert.deepEqual(ticket.side(t, "aaaa1111"), [[["x"]], [["y"]], ["bbbb2222", "B"]]);
    assert.equal(ticket.side(t, "cccc"), null);
    assert.equal(ticket.kind({}), "f");
  });

  test("PNG text: written by JS, read by JS (iTXt like Qt reads it)", async () => {
    // smallest PNG: 1×1 gray
    const png = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR4nGNgAAAAAgABSK+kcQAAAABJRU5ErkJggg==", "base64"));
    const t = ref.cases[0].ticket;
    const out = ticket.withPngText(png, JSON.stringify(t));
    assert.deepEqual(await ticket.readImage(out), t);
    assert.equal(await ticket.pngText(png), null);
  });
});
