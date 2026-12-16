// U3/U4 (lead 11.11., PC = web: ui/qsync.py 152859e5): every row of „Deine Geräte“ has [Rename] [✕], always visible;
// this device's ✕ is „Sign out this device“ and its question sits right under its own row.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as DL from "../pages/devlist-ui.js";

const devs = [{ dev: "me1", me: true, n: 2, os: "web" }, { dev: "pc1", n: 1, rid: "d1", added: Date.parse("2026-11-11"), os: "windows" }];
const rows = h => h.split('<div class="dl-row"').slice(1);
const keysOf = r => [...r.matchAll(/data-act="([^"]+)"/g)].map(m => m[1]);

test("own row and other row: the same keys in the same order – [Rename] [✕]; no wide „Sign out“ key", () => {
  const h = DL.listHtml(devs, { on: true, canRemove: true });
  const [mine, other] = rows(h);
  assert.deepEqual(keysOf(mine), ["dl-rename", "off"]);
  assert.deepEqual(keysOf(other), ["dl-rename", "dl-x"]);
  // Fassung A (A-9, 04.12.): this device's row has no ✕ – „Sign out this device ›“ as a quiet fold at the same place
  assert.match(mine, /class="dl-outlink" data-act="off" aria-expanded="false">Sign out this device ›</);
  assert.doesNotMatch(mine, />✕</);
  assert.doesNotMatch(h, />Dieses Gerät abmelden<|>Sign out this device</, "no wide key with the words");
});

test("the ✕ stays while the question is open, and the question comes right under this device's row", () => {
  const h = DL.listHtml(devs, { on: true, canRemove: true, asking: true, after: d => (d.me ? '<div class="dv-off">Q</div>' : "") });
  assert.deepEqual(keysOf(rows(h)[0]).slice(0, 2), ["dl-rename", "off"]);
  assert.ok(h.indexOf('class="dv-off"') > h.indexOf('data-dev="me1"') && h.indexOf('class="dv-off"') < h.indexOf('data-dev="pc1"'), "under the own row");
});

test("not syncing (signed out / off): no ✕ in the own row, rename stays", () => {
  assert.deepEqual(keysOf(rows(DL.listHtml([devs[0]], { on: false }))[0]), ["dl-rename"]);
});

test("devices.js: the sign-out question is drawn through the list's row hook, and one question at a time", () => {
  const src = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf-8");
  assert.match(src, /after: d => oneHtml\(d\) \+ \(d\.me && on \? offHtml\(\) : ""\)/);
  assert.match(src, /one = null; edit = null;   \/\/ one question at a time/);
});

test("B (Oliver/lead 12.11., PC = web): a device without a name is „<kind> N“ with the shared number – never „Device N“", () => {
  assert.equal(DL.nameOf({ kind: "phone", n: 1 }), "Phone 1");
  assert.equal(DL.nameOf({ kind: "pc", n: 2 }), "PC 2");
  assert.equal(DL.nameOf({ n: 3 }), "PC 3", "an older entry without a kind: PC");
  assert.equal(DL.nameOf({ kind: "phone", n: 1, name: "Olivers Handy" }), "Olivers Handy", "an own name wins");
  const h = DL.listHtml([{ dev: "me1", me: true, n: 3, kind: "phone", os: "web" }, { dev: "pc1", n: 1, kind: "pc", rid: "d1" }], { on: true, canRemove: true });
  assert.match(h, /<b>Phone 3<\/b>/); assert.match(h, /<b>PC 1<\/b>/);
  assert.doesNotMatch(h, /Device \d/);
});
