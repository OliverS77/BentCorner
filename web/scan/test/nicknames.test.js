// Device nicknames (Oliver/lead 12.11.2026, PC = web): ONE list (the PC's system/nicknames.json byte for byte), stored as
// indices, shown in the app's language, never two the same in a list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as NK from "../logic/nicknames.js";
import * as SD from "../logic/syncdevices.js";
import { memStore } from "./fakes.js";
import { State, diffOps } from "../logic/syncops.js";
import { clockOf } from "../logic/synclog.js";

test("the list is library's file byte for byte (sha256) – PC and web the same", () => {
  const raw = readFileSync(new URL("../logic/nicknames.json", import.meta.url));
  assert.equal(createHash("sha256").update(raw).digest("hex"), NK.HASH);
  assert.equal(NK.HASH, "d371febeeb659f84512ecdcd77ef23c5c78a8ff4683cbea5bc33d67184e0d2c7", "library 12.11. v2 (system/nicknames.json)");
  assert.ok(!raw.includes(13), "LF only (.gitattributes -text)");
});

test("render: EN and DE with the noun's gender; the fallback exactly as on the PC (test vector dev-abc)", async () => {
  const L = await NK.load();
  assert.equal(NK.render([34, 0, 0], "de"), "Großer Mutiger Fuchs");
  const f = await NK.fallback("dev-abc");
  assert.deepEqual(f, [31, 39, 45]);
  assert.equal(NK.render(f, "de"), "Frische Glänzende Eiche");
  assert.equal(NK.render(f, "en"), "Fresh Shiny Oak");
  // v2: never both adjectives from one group – in valid, draw and every fallback
  const g = i => L.adj[i].grp;
  const same = L.adj.map((_, i) => i).filter(i => i !== 0 && g(i) === g(0));
  if (same.length) assert.equal(NK.valid([0, same[0], 0]), false, "same grp is no nick");
  for (let i = 0; i < 300; i++) { const x = await NK.fallback("d" + i); assert.ok(NK.valid(x) && g(x[0]) !== g(x[1]), JSON.stringify(x)); }
  for (let i = 0; i < 300; i++) { const x = NK.draw(); assert.ok(g(x[0]) !== g(x[1])); }
  assert.equal(NK.render([1, 1, 0], "en"), "", "a1 = a2 is no nick");
  assert.equal(NK.render([0, 1, L.noun.length], "en"), "", "out of range");
});

test("draw: a1 ≠ a2, never a taken one, never like a typed name (EN or DE, any case)", async () => {
  await NK.load();
  const seq = [0, 0, 0, /* a1 = a2 */ 34, 0, 0, /* taken */ 2, 1, 0, /* = a typed name */ 3, 4, 5];
  let i = 0;
  const rnd = () => seq[i++];
  const typed = NK.render([2, 1, 0], "de").toLocaleLowerCase("de");
  const nick = NK.draw({ taken: new Set(["34,0,0"]), names: new Set([typed]), rnd });
  assert.deepEqual(nick, [3, 4, 5]);
});

test("resolve: never two the same in one list – the earlier keeps its own, an older entry without one steps on", async () => {
  await NK.load();
  const fb = await NK.fallback("old-pc"), X = await NK.fallback("x-shared");
  const devs = [
    { dev: "new", added: 300, nick: fb },          // drew exactly what the older one's fallback is
    { dev: "old-pc", added: 100 },                 // an older device without a nick yet
    { dev: "b", added: 200, nick: X },
    { dev: "c", added: 250, nick: X },     // the same at the same time: the later one is shown differently
    { dev: "d", added: 50, name: "Olivers PC" },
  ];
  const r = await NK.resolve(devs);
  const shown = r.map(d => d.name || NK.render(d.nickShown, "de"));
  assert.equal(new Set(shown).size, shown.length, JSON.stringify(shown));
  assert.deepEqual(r[0].nickShown, fb, "an own nick wins over another device's fallback");
  assert.notDeepEqual(r[1].nickShown, fb);
  assert.deepEqual(r[2].nickShown, X, "the earlier keeps it");
  assert.notDeepEqual(r[3].nickShown, X);
  assert.equal(r[4].nickShown, undefined, "a typed name wins");
});

test("record: this device draws its nick once and keeps it; a joining one brings the nick from its joining step", async () => {
  await NK.load();
  const J = await NK.fallback("join-nick");
  const dev = "me", G = memStore(), state = new State();
  const io = { async ops(fn) { const clock = clockOf(dev, await G.get("settings", "sync_clock"), () => Date.UTC(2026, 10, 12)); return fn(clock).length; } };
  await G.put("settings", { id: "sync_join_nick", v: J });
  await SD.record({ io, state, dev, G, now: Date.UTC(2026, 10, 12) });
  assert.deepEqual((await G.get("settings", "sync_my_nick")).v, J, "the joining step's nick is kept");
  assert.deepEqual(state.value("*/devices", dev).nick, J, "and goes into the entry");
  // another device has it already (earlier): this one draws anew, once
  const G2 = memStore(), st2 = new State();
  for (const o of diffOps(clockOf("other", null, () => 1), "*/devices", {}, { other: { nick: J, added: 1, n: 1 } })) st2.apply(o);
  await G2.put("settings", { id: "sync_join_nick", v: J });
  const io2 = { async ops(fn) { const clock = clockOf("me2", await G2.get("settings", "sync_clock"), () => Date.UTC(2026, 10, 12)); return fn(clock).length; } };
  await SD.record({ io: io2, state: st2, dev: "me2", G: G2, now: Date.UTC(2026, 10, 12) });
  const mine = (await G2.get("settings", "sync_my_nick")).v;
  assert.ok(NK.valid(mine) && NK.key(mine) !== NK.key(J), JSON.stringify(mine));
});
