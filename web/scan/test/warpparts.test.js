// 147 (lead 28.11.2026): only the strips the lines are read from are straightened before the reading, the rest of the
// card when the fingerprint asks for it (recog/quad.js warpPart(…, parts) / warpRest). The bytes must be the same as
// with the whole card straightened at once: inside the strips right away, everywhere after the rest. And the strips
// (recog/ocr.js regions) must cover what read() looks at in every game's profile.
import { test } from "node:test";
import assert from "node:assert/strict";
import { warpPixels } from "../recog/quad.js";
import { regions } from "../recog/ocr.js";
import mtg from "../recog/games/mtg.js";
import yugioh from "../recog/games/yugioh.js";
import pokemon from "../recog/games/pokemon.js";
import lorcana from "../recog/games/lorcana.js";

let seed = 147;
const rnd = n => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };
const picture = (w, h) => { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : rnd(256); return {data, width: w, height: h}; };
const PAD = 0.12, EDGE = 8;
const GAMES = {mtg, yugioh, pokemon, lorcana};

// as scanner.js cardView does it: the card ch tall with PAD around, the parts with EDGE pixels around each
function setup(game, ch, quad) {
  const cw = Math.round(ch / game.aspect), k = 1 + 2 * PAD, outW = Math.round(cw * k), outH = Math.round(ch * k);
  const rect = {x: cw * PAD, y: ch * PAD, w: cw, h: ch};
  const parts = regions(rect, game).map(([ax, ay, bx, by]) => [Math.floor(ax) - EDGE, Math.floor(ay) - EDGE, Math.ceil(bx) + EDGE, Math.ceil(by) + EDGE]);
  return {outW, outH, rect, parts, args: [quad, -PAD, -PAD, 1 + PAD, 1 + PAD]};
}
const inPart = (parts, x, y) => parts.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1);

for (const [key, game] of Object.entries(GAMES)) {
  test(`${key}: strips first, the rest later – the same bytes as the whole card at once`, () => {
    for (const [ch, quad] of [[900, [[212.3, 140.7], [870.1, 171.2], [851.6, 1108.4], [188.9, 1069.5]]],
                              [437, [[60, 40], [391.5, 52.25], [380, 520], [44, 500.5]]],
                              [200, [[10.5, 12], [300, 4], [330, 420], [2, 410]]]]) {
      const src = picture(1000, 1200);
      const {outW, outH, parts, args} = setup(game, ch, quad);
      const whole = new Uint8ClampedArray(outW * outH * 4);
      warpPixels(whole, outW, outH, src, ...args);
      const o = new Uint8ClampedArray(outW * outH * 4);
      for (const p of parts) warpPixels(o, outW, outH, src, ...args, ...p);
      let inside = 0, outside = 0;
      for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) {
        const j = (y * outW + x) * 4;
        if (inPart(parts, x, y)) {
          inside++;
          for (let c = 0; c < 4; c++) if (o[j + c] !== whole[j + c]) assert.fail(`${key} ${ch}: pixel ${x},${y} of a strip differs`);
        } else {
          outside++;
          if (o[j] || o[j + 1] || o[j + 2] || o[j + 3]) assert.fail(`${key} ${ch}: pixel ${x},${y} outside the strips was computed`);
        }
      }
      assert.ok(inside > 0 && outside > inside * 0.5, `${key} ${ch}: the strips are a part of the card (${inside} of ${inside + outside})`);
      warpPixels(o, outW, outH, src, ...args);   // the rest
      assert.deepEqual(o, whole, `${key} ${ch}: after the rest every byte as with the whole card at once`);
    }
  });

  test(`${key}: the strips cover what the reading looks at`, () => {
    const rect = {x: 77.4, y: 108, w: 645, h: 900};
    const got = regions(rect, game);
    const covers = (x0, y0, x1, y1) => got.some(([a, b, c, d]) => a <= x0 + 1e-9 && b <= y0 + 1e-9 && c >= x1 - 1e-9 && d >= y1 - 1e-9);
    const at = ([fx0, fy0, fx1, fy1]) => [rect.x + fx0 * rect.w, rect.y + fy0 * rect.h, rect.x + fx1 * rect.w, rect.y + fy1 * rect.h];
    assert.ok(covers(...at(game.name.strip)), "the name's strip (and its line boxes: the strip's own width)");
    const lines = [].concat(game.line);
    assert.equal(got.length, 1 + lines.length);
    for (const f of lines) {
      assert.ok(covers(...at(f.strip)), "a line place's strip");
      assert.ok(covers(...at([f.strip[0], f.strip[1], f.x1, f.strip[3]])), "a line box reaches to the place's x1");
    }
  });
}
