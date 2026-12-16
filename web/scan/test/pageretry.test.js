// Magic's /dl/web data failing (lead 21.11.2026, 0.9.11.109): Scanner.init tries the page's own Magic data once – only
// for Magic, only when it started with /dl/web's files, only while fetching/reading the card data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { pageRetry } from "../recog/scanner.js";

const M = { files: { "mtg/meta": { path: "mtg/meta.0eba1fe7.json" } }, base: "/dl/web/" };
const err = msg => new Error(msg);

test("Magic from /dl/web, a 404/503 while downloading or a bad file while reading: the page's own", () => {
  assert.equal(pageRetry("mtg", M, "download", err("…/dl/web/mtg/index.8909b431.bin: 404")), true);
  assert.equal(pageRetry("mtg", M, "download", err("…/dl/web/mtg/index.8909b431.bin: 503")), true);
  assert.equal(pageRetry("mtg", M, "cards", err("sha256 differs")), true);
});

test("never: another game, no manifest (that is the page's), a missing runtime/model, a later step", () => {
  assert.equal(pageRetry("pokemon", M, "download", err("404")), false);
  assert.equal(pageRetry("mtg", null, "download", err("404")), false);
  assert.equal(pageRetry("mtg", M, "files", Object.assign(err("no model in this build"), { missing: true })), false);
  assert.equal(pageRetry("mtg", M, "runtime", err("runtime start hangs")), false);
  assert.equal(pageRetry("mtg", M, "ocr", err("ocr")), false);
});
