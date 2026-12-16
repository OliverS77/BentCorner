// Review H2-4 (08.11.): the web's ticket checker = library's PC collection/ticket.py valid() 1:1 – in shape or discarded
// (nothing shortened), for the image (text and pixel code) and the mailbox alike.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../logic/ticket.js";

const ME = ["m".repeat(32), "Me"], ANNA = ["a".repeat(32), "Anna"];
const card = ["mh2", "50", "en", 0, 1, "Counterspell"];
const good = () => T.create(ANNA, ME, [card], [card], { tradeId: "x1", version: 1 });

test("a real ticket passes; odd but real prints pass", () => {
  assert.equal(T.valid(good()), true);
  const t = good(); t.a = [["sld", "118†s", "en", 1, 2, "x"], ["p", "★12", "ja", 0, 1], ["2xm", "117", "en", "", 4, "Lightning Bolt"]];
  assert.equal(T.valid(t), true);
});

test("every rule discards", () => {
  const bad = [
    t => { t.v = 2; }, t => { t.id = "../x"; }, t => { t.x = "a b"; }, t => { t.g = "*"; }, t => { t.g = "hidden"; },
    t => { t.f = ["a".repeat(65), "Anna"]; }, t => { t.o = [ME[0], "<b>Me</b>"]; }, t => { t.f = [ANNA[0]]; },
    t => { t.a = Array(2001).fill(card); }, t => { t.a = [["mh2", "../50", "en", 0, 1]]; }, t => { t.a = [["mh2", "50", "en", 0, 1000]]; },
    t => { t.a = [["mh2", "50", "en", 0, 0]]; }, t => { t.a = [["mh2", "50", "en", 2, 1]]; }, t => { t.a = [["mh2", "50", "en", 0, 1, "<img>"]]; },
    t => { t.a = [["mh2", "50", "en", 0, 1, "x", "*"]]; }, t => { t.a = [["mh2", "50"]]; }, t => { t.n = 0; }, t => { t.k = "z"; },
    t => { t.m = 1e10; }, t => { t.a = [["x".repeat(25), "1", "en", 0, 1]]; },
  ];
  bad.forEach((f, i) => { const t = good(); f(t); assert.equal(T.valid(t), false, `rule ${i}`); });
});

test("the image path and the mailbox use it", async () => {
  const { readFileSync } = await import("node:fs");
  const tk = readFileSync(new URL("../logic/ticket.js", import.meta.url), "utf-8");
  assert.match(tk, /if \(valid\(t\)\) return t;/);
  assert.match(tk, /return t && valid\(t\) \? t : null;/);
  assert.match(readFileSync(new URL("../logic/relay.js", import.meta.url), "utf-8"), /if \(!TK\.valid\(tk\)\) return null;/);
});

test("the pixel-code form passes (library's PC test af93a3f0): pid cut to 12, no names, 5-field cards; side() by prefix", () => {
  const t = good();
  t.f = [ANNA[0].slice(0, 12), ""]; t.o = [ME[0].slice(0, 12), ""];
  t.a = t.a.map(c => c.slice(0, 5)); t.b = t.b.map(c => c.slice(0, 5));
  assert.equal(T.valid(t), true);
  assert.ok(T.side(t, ME[0]), "me by the first 12 characters");
});
