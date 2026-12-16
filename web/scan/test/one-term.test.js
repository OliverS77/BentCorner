// One term everywhere (lead 07.11.2026): „Schutz-Code“ / “protection code” – „Rettungscode“ / “rescue code” is gone from
// every text the user can see: the shared desktop wording, every i18n module, the help, the backup page's own texts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const OLD = /rettungs-?code|rescue[ -]code/i;
const I18N = join(dirname(fileURLToPath(import.meta.url)), "..", "i18n");

const strings = v => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(strings)
  : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [k, ...strings(x)]) : []);

test("no „Rettungscode“ / “rescue code” in any text", async () => {
  const bad = [];
  for (const f of readdirSync(I18N).filter(n => n.endsWith(".js"))) {
    const m = await import(pathToFileURL(join(I18N, f)).href);
    for (const s of strings(m.default ?? m)) if (OLD.test(s)) bad.push(`${f}: ${s.slice(0, 80)}`);
  }
  const R = await import("../pages/rescue-ui.js");
  for (const s of strings(R.TEXTS)) if (OLD.test(s)) bad.push(`rescue-ui: ${s}`);
  assert.deepEqual(bad, []);
});
