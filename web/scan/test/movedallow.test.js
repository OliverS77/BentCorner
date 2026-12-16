// S1 (PC bug: a 410 on board/get wiped the identity) – in the web only two places may judge a 410 as „this identity
// moved“: the sync exchange (syncrunner) and the mailbox fetch of the OWN address (relay.poll → fetchParcels). A 410 on
// board/get, board/put or any friend's address never reaches movedAway (ports 08.11., performance: register included).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const files = [];
const walk = d => { for (const n of readdirSync(d)) {
  const p = join(d, n);
  if (statSync(p).isDirectory()) { if (!["test", "dev", "vendor", "node_modules"].includes(n)) walk(p); }
  else if (n.endsWith(".js")) files.push(p);
} };
walk(root);

test("movedAway is called from exactly the allow-list", () => {
  const calls = [];
  for (const f of files) {
    const s = readFileSync(f, "utf-8");
    for (const l of s.split("\n")) if (/\bmovedAway\(\{/.test(l) && !/export async function/.test(l) && !l.trim().startsWith("//")) calls.push(f.slice(root.length).split(sep).join("/"));
  }
  assert.deepEqual(calls.sort(), ["logic/relay.js", "logic/syncrunner.js"]);
});

test("in the mailbox only the own fetch's 410 counts – the try holds fetchParcels alone", () => {
  const s = readFileSync(new URL("../logic/relay.js", import.meta.url), "utf-8");
  const i = s.indexOf("export async function poll(");
  const body = s.slice(i, s.indexOf("K.movedAway(", i));
  const tr = body.slice(body.lastIndexOf("try {"));
  assert.match(tr, /^try \{\s*got = await fetchParcels\(\{ G, net \}\);\s*\} catch \(e\) \{/);
});
