// Every page's text file (i18n/<page>.js, loaded by shell.js – a broken one fails quietly: the page shows its keys)
// must load and hold [English, German] pairs.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

test("every i18n file loads and holds [English, German] pairs", async () => {
  for (const f of fs.readdirSync(new URL("../i18n/", import.meta.url)).filter(f => f.endsWith(".js"))) {
    const texts = (await import(new URL("../i18n/" + f, import.meta.url))).default;
    for (const [k, v] of Object.entries(texts)) assert.ok(Array.isArray(v) && v.length === 2 && v.every(s => typeof s === "string"), `${f}: ${k}`);
  }
});
