// logic/binders.js against the desktop (binders.fixture.json from collection/binders.py via tools/web_binders_fixture.py):
// 120 random operations – after every step the same binders.json (in the store), and the same answers to what the binder
// view asks (pages, progress, missing, value, share_payload).
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as B from "../logic/binders.js";
import { memStore } from "./fakes.js";

const ref = JSON.parse(readFileSync(new URL("./binders.fixture.json", import.meta.url), "utf-8"));
const plain = o => JSON.parse(JSON.stringify(o));

test("ownedMap and slotOf like the desktop", () => {
  assert.deepEqual([...B.ownedMap(ref.items)], ref.owned);
  for (const [row, want] of ref.slot_of) assert.deepEqual(B.slotOf(row, ...(row.sid ? [undefined, false] : ["de", true])), want);
});

test("120 random operations: the same binders.json and answers after every step", async () => {
  const st = memStore();
  let clock = ref.clock;
  const uuids = [...ref.uuids];
  const bs = await B.Binders.load(st, { now: () => (clock += 1.25), newId: n => uuids.shift().slice(0, n) });
  const owned = B.ownedMap(ref.items);
  for (const [i, s] of ref.steps.entries()) {
    const [name, bid, ...a] = plain(s.op);
    const at = `step ${i}: ${JSON.stringify(s.op).slice(0, 120)}`;
    let out = null, b = name === "new" ? null : bs.get(bid);
    switch (name) {
      case "new": out = bs.create(bid, ...a).id; b = bs.get(out); break;   // (op = ["new", name, cols, rows])
      case "add_cards": B.addCards(b, a[0], a[1]); break;
      case "set_slot": B.setSlot(b, a[0], a[1]); break;
      case "move": B.move(b, a[0], a[1]); break;
      case "move_to": B.moveTo(b, a[0], a[1]); break;
      case "insert_at": B.insertAt(b, a[0], a[1]); break;
      case "insert_gap": B.insertGap(b, a[0]); break;
      case "remove_slot": B.removeSlot(b, a[0], a[1]); break;
      case "rename": b.name = a[0]; break;
      case "remove": bs.remove(bid); b = null; break;
    }
    if (name !== "new" && name !== "remove") bs.put(b);
    if (name === "new") assert.equal(out, s.out, at);
    await bs.save();
    const d = await st.get(B.COLL, B.DOC);
    const { id, _t, ...doc } = d;
    assert.deepEqual(doc, s.doc, at);
    if (s.ask) {
      const x = bs.get(name === "new" ? out : bid);
      assert.equal(B.pages(x), s.ask.pages, at + " pages");
      assert.deepEqual(B.progress(x, owned), s.ask.progress, at + " progress");
      assert.deepEqual(plain(B.missing(x, owned)), s.ask.missing, at + " missing");
      assert.deepEqual(B.value(x, owned, ref.prices).map(v => Math.round(v * 1e6) / 1e6), s.ask.value, at + " value");
      assert.deepEqual(plain(B.sharePayload(x, owned)), s.ask.share, at + " share");
    }
  }
});

// F4 (lead 11.11., PC = web: binders.complete / binders.key): a slot from the sync carries only sid/lang/foil
test("F4: synced slots (sid/lang/foil only) – set/number/name filled from the card data; an unknown sid stays '' and nothing breaks", async () => {
  const O = await import("../logic/syncops.js");
  // what a phone gets for a PC binder: explode on the PC, implode here into an empty file
  const pcDoc = { version: 1, binders: [{ id: "b1", name: "PC-Binder", cols: 3, rows: 3,
    slots: [{ sid: "s-known", set: "mh3", number: "12", lang: "en", foil: false, name: "Bolt" }, null, { sid: "s-unknown", set: "zzz", number: "9", lang: "de", foil: true, name: "Ghost" }] }] };
  const kinds = O.explode("binders", pcDoc), slotsKind = O.explode("binderslots", pcDoc);
  const doc = O.implode("binderslots", O.implode("binders", { version: 1, binders: [] }, kinds), slotsKind);
  const got = doc.binders[0].slots;
  assert.deepEqual(Object.keys(got[0]).sort(), ["foil", "lang", "sid"], "derived fields never travel");
  const cards = { "s-known": { set: "MH3", number: "12", name: "Bolt" } };
  assert.equal(B.complete(doc.binders, sid => cards[sid] || null), 1);
  assert.deepEqual([got[0].set, got[0].number, got[0].name], ["mh3", "12", "Bolt"]);
  assert.deepEqual([got[2].set, got[2].number, got[2].name], ["", "", ""], "unknown card: empty, the page says „Unbekannte Karte“");
  // the tolerant key: owned / missing / progress / share never throw and never invent a match
  const owned = B.ownedMap([{ set: "mh3", number: "12", count: 1 }]);
  assert.deepEqual(B.progress(doc.binders[0], owned), [1, 2]);
  assert.equal(B.missing(doc.binders[0], owned).length, 1);
  const share = B.sharePayload(doc.binders[0], owned);
  assert.deepEqual(share.slots[2], ["", "", "de", 1, 0]);
  // a slot never completed at all (another game's binder) – no crash either
  const raw = { slots: [{ sid: "x", lang: "en", foil: false }] };
  assert.equal(B.ownKey(raw.slots[0]), "", "no key: matches nothing");
  const ownedOdd = B.ownedMap([{ sid: "x", count: 1 }]);   // a synced copy without set/number
  assert.deepEqual(B.progress(raw, ownedOdd), [0, 1], "an unknown card is never owned or complete");
  assert.deepEqual(B.sharePayload(raw, owned).slots[0], ["", "", "en", 0, 0]);
  // a second call changes nothing (already filled)
  assert.equal(B.complete(doc.binders, sid => cards[sid] || null), 0);
});

test("F4: the binder page draws a synced slot – the label is the card, or „Unbekannte Karte“; never s.set.toUpperCase() on undefined", () => {
  const src = readFileSync(new URL("../pages/binder.js", import.meta.url), "utf-8");
  assert.doesNotMatch(src, /s\.set\.toUpperCase\(\)/);
  assert.match(src, /B\.complete\(bs\.list\(\)/);
  assert.match(src, /t\("bnd_unknown"\)/);
});

// 22.12.2026: a page has 1 to 10 columns and rows (the app offers 2 to 4); a wrong value is set to an allowed one
test("a friend's binder: columns and rows within 1 to 10, every card stays", () => {
  const slots = [["ecc", "57", "en", 0, 1], null];
  const size = (cols, rows) => { const { b } = B.fromFriend({ name: "x", cols, rows, slots }); assert.equal(b.slots.length, 2); return [b.cols, b.rows]; };
  assert.deepEqual(size(400000, 3), [10, 3]);
  assert.deepEqual(size("x", -1), [3, 3]);
  assert.deepEqual(size(undefined, null), [3, 3]);
  for (const [c, r] of B.SIZES) assert.deepEqual(size(c, r), [c, r]);
  assert.ok(B.perPage({ cols: 400000, rows: 400000 }) <= 100, "a binder already stored here, too");
});
