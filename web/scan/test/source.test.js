// logic/source.js – the GPL notice's switch and its source link (desktop gpl_notice; Gordon's tag web-v<version>)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as S from "../logic/source.js";

test("no source URL = no notice; a release links its tag web-v<version> (all parts of its number)", () => {
  assert.equal(S.SOURCE_URL, "https://github.com/OliverS77/BentCorner", "the public repository – web/scan is in it since web 0.9.14.117");
  assert.equal(S.sourceOf(), "https://github.com/OliverS77/BentCorner", "set: Settings shows the GPL notice");
  assert.equal(S.sourceOf("", "0.23"), "");
  assert.equal(S.sourceOf("http://example.com/x", "0.23"), "", "https only");
  assert.equal(S.sourceOf("https://github.com/OliverS77/BentCorner/", "0.23"), "https://github.com/OliverS77/BentCorner/tree/web-v0.23");
  assert.equal(S.sourceOf("https://github.com/OliverS77/BentCorner", "0.23 · 1AA5850 · SCAN° C825"), "https://github.com/OliverS77/BentCorner/tree/web-v0.23");
  assert.equal(S.sourceOf("https://github.com/OliverS77/BentCorner", ""), "https://github.com/OliverS77/BentCorner");
  // the version as Settings shows it (update.js shownVersion): a test package has four parts, a ship three – the tag
  // is exactly that number (commit_public.py --web), never cut to three (0.9.14.117 must not link web-v0.9.14)
  assert.equal(S.sourceOf(S.SOURCE_URL, "0.9.14.117 Beta"), "https://github.com/OliverS77/BentCorner/tree/web-v0.9.14.117");
  assert.equal(S.sourceOf(S.SOURCE_URL, "0.9.14.117"), "https://github.com/OliverS77/BentCorner/tree/web-v0.9.14.117");
  assert.equal(S.sourceOf(S.SOURCE_URL, "0.9.15 Beta"), "https://github.com/OliverS77/BentCorner/tree/web-v0.9.15");
  assert.equal(S.sourceOf(S.SOURCE_URL, "0.9.14.117.5"), "https://github.com/OliverS77/BentCorner/tree/web-v0.9.14.117", "four parts at most");
  assert.equal(S.sourceOf(S.SOURCE_URL, "work state"), S.SOURCE_URL, "a local build: the repository itself");
  assert.equal(S.ATTRIBUTION, "Based on Bent°Corner – https://bentcorner.app");
});
