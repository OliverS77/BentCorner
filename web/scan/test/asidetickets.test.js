// Open trades of a state set aside (legal/lead 07.11.): legal's line, one row per trade, only [Delete] (two taps) –
// never brought back; the words the same as the desktop's ui/joinui.py.
//     node --test "web/scan/test/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as AT from "../pages/asidetickets.js";
import TEXTS from "../i18n/shared.js";

const tk = { id: "t1", partner: "Ben", t: Date.UTC(2026, 10, 7, 12), give: [["MH3", "1", "en", false, 2, "Card"]], get: [], money: 250 };

test("nothing when the state has no trades", () => {
  assert.equal(AT.ticketsHtml("s1", [], () => false), "");
});

test("legal's line, one row per trade, only a Delete key", () => {
  const h = AT.ticketsHtml("s1", [tk, { ...tk, id: "t2", partner: "Clara", money: -400 }], () => false);
  assert.match(h, /only view and delete open trades/);
  assert.equal((h.match(/data-tk=/g) || []).length, 2);
  assert.doesNotMatch(h, /data-act="back"|Bring back/);
  assert.match(h, /Trade with Ben, [^:]*: you give 2 cards · you pay 2[.,]50 €/);   // nothing coming: left out (lead)
  assert.match(h, /Trade with Clara, [^:]*: you give 2 cards · Clara pays 4[.,]00 €/);
  assert.doesNotMatch(h, /0 cards/);
});

test("the first tap only asks, in that trade's row", () => {
  const h = AT.ticketsHtml("s1", [tk], tid => tid === "t1");
  assert.match(h, /Tap again to delete this trade/);
  assert.match(h, /class="key armed" data-tk="t1" data-aside="s1"/);
});

test("devices.js: only under the viewed state; delete goes to exactly that trade", () => {
  const s = readFileSync(new URL("../pages/devices.js", import.meta.url), "utf8");
  assert.match(s, /viewing === a\.id \? why\(tr\(VIEW\)\) \+ AT\.ticketsHtml\(a\.id, viewTickets/);
  assert.match(s, /dropAsideTicket\(id, tid\)/);
});

test("German for every line", () => {
  for (const s of AT.ASIDE_TICKET_TEXTS) assert.ok(TEXTS[s], s);
});

test("„Bring back“ says what really comes back (legal 07.11.): no friends, no alerts on the phone", async () => {
  const D = (await import("../i18n/devices.js")).default;
  for (const s of D.dv_back_ask) {
    assert.doesNotMatch(s, /friends and profile go back|Freunde und Profil gehen/);
    assert.doesNotMatch(s, /alerts|Alarme/);
  }
  assert.match(D.dv_back_ask[1], /deine Sammlung, Decks, Listen, Binder, Tauschangebote und dein Profil/);
});
