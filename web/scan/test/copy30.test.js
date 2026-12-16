// The 30-day copies (signing out, removed – store.makeRemovedCopy) go after 30 days also when their page is never
// opened (legal/lead 10.12.2026; PC = web: datastore.prune_removed at every start). The start calls removedCopies(),
// which drops the expired ones; the browser side: tools/web-tests/copy30.mjs (31 days gone, 29 stays).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = f => readFileSync(new URL("../" + f, import.meta.url), "utf-8");

test("the start drops the expired copies (shell.js -> store.removedCopies)", () => {
  assert.match(src("shell.js"), /import\("\.\/store\.js"\)\.then\(S => S\.removedCopies\(\)\)/);
});
test("removedCopies deletes what is past its 30 days, not only hides it", () => {
  const s = src("store.js");
  assert.match(s, /export const REMOVED_DAYS = 30;/);
  const body = s.slice(s.indexOf("export async function removedCopies"), s.indexOf("export async function dropRemovedCopy"));
  assert.match(body, /const copies = all\.filter\(c => isCopyId\(c\.id\)\);/);   // the "__wipe" record is no copy (L4b part 2)
  assert.match(body, /for \(const c of copies\.filter\(x => !\(x\.until > now\)\)\) await dropRemovedCopy\(c\.id\);/);
  assert.match(s, /until = at \+ REMOVED_DAYS \* 86400 \* 1000/);
});
