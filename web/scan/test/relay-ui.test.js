// Friends through the mailbox – the web faces (pages/relay-ui.js, library 07.11.2026): off in web-all (buildflags RELAY
// false) = nothing shows and nothing is fetched; the errors say the desktop's sentences, 403 nothing more (legal 06.11.).
import { test } from "node:test";
import assert from "node:assert/strict";
import * as RL from "../pages/relay-ui.js";

const ctx = { store: { global: { get: async () => ({ id: "orbit", v: "full" }) }, forGame: () => null }, ui: { toast() {} } };

test("off where it isn't built in", async () => {
  assert.equal(RL.relayBuilt(), false);
  RL.init(ctx);
  assert.equal(await RL.relayOn(ctx), false);
  assert.equal(await RL.requestsHtml(), "");
  assert.deepEqual(await RL.bareFriends(new Set()), []);
  assert.equal(await RL.mailCode("abc"), null);
});

test("errors in the desktop's words, 403 says nothing more", () => {
  assert.match(RL.errText({ kind: "unknown" }), /doesn't know this ID/);
  assert.equal(RL.errText({ kind: "self" }), "That's your own ID.");
  assert.match(RL.errText({ kind: "invalid" }), /not a valid ID/);
  assert.equal(RL.errText({ kind: "net" }), "No connection – try again later.");
  assert.equal(RL.errText({ kind: "blocked", status: 403 }), "Error 403");
});

test("a friend's lists from their board say „New lists from …“ – only when something is new for the eye", () => {
  const ev = (kind, change, more = {}) => ({ kind, name: "Anna", change, ...more });
  assert.match(RL.listNews(ev("board_key", "lists", { slot: "lists" })), /Anna/);            // the way lists come today
  assert.match(RL.listNews(ev("list_delta", "lists")), /Anna/);                              // a delta that needed the whole state
  assert.match(RL.listNews(ev("list", "lists")), /Anna/);                                    // the old direct parcel
  assert.notEqual(RL.listNews(ev("board_key", "library", { slot: "lists" })), RL.listNews(ev("board_key", "lists", { slot: "lists" })));
  assert.equal(RL.listNews(ev("board_key", null, { slot: "lists" })), "");                   // the same state again: quiet
  assert.equal(RL.listNews(ev("list_delta", undefined)), "");                                // an applied delta: quiet
  assert.equal(RL.listNews(ev("board_key", "lists", { slot: "binder-1" })), "");             // a binder has its own line
  assert.equal(RL.listNews(ev("friend_ok", "lists")), "");
});
