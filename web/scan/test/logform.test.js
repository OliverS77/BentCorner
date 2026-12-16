// The Logs form's rest (WEB-LUECKEN 4, lead 03.11.): the tag suggestions as cards/packtypes.all_tags (most used first,
// then alphabetical without case), "mixed" when the packs differ (app.show_session_detail), the date field <-> seconds.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allTags, packKind, localInput, fromLocalInput } from "../logic/sessions.js";

test("allTags: most used first, ties alphabetical (case-blind)", () => {
  const logs = [{ info: { tags: ["draft", "Friday"] } }, { info: { tags: ["draft", "box"] } }, { info: {} }, {},
                { info: { tags: ["Box2"] } }];
  assert.deepEqual(allTags(logs), ["draft", "box", "Box2", "Friday"]);
  assert.deepEqual(allTags(null), []);
});

test("packKind: one type, mixed, no packs", () => {
  assert.deepEqual(packKind({ info: { pack_type: "booster" }, packs: [{ type: "collector" }, { type: "collector" }] }),
                   { mixed: false, type: "collector" });
  assert.deepEqual(packKind({ info: { pack_type: "booster" }, packs: [{ type: "collector" }, { type: "set" }] }),
                   { mixed: true, type: "booster" });
  assert.deepEqual(packKind({ info: { pack_type: "set" }, packs: [{}] }), { mixed: false, type: "set" });
  assert.deepEqual(packKind({ info: {}, packs: [] }), { mixed: false, type: "booster" });
});

test("date field: local time there and back (to the minute)", () => {
  const ts = 1762191000;   // a whole minute
  assert.equal(fromLocalInput(localInput(ts)), ts);
  assert.match(localInput(ts), /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  assert.equal(fromLocalInput(""), null);
  assert.equal(fromLocalInput("nonsense"), null);
});
