// review H2-7 (ports 10.11.): unpacking stops at a limit (ticket text 1 MB, friend file 50 MB) – a tiny „zip bomb“ is
// refused instead of filling the tab's memory; ticket images over 25 MB or 40 MP aren't read.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import * as T from "../logic/ticket.js";
import * as trade from "../logic/trade.js";

test("ticket text: a 2 MB bomb (a few KB packed) is refused; a normal one still unpacks", async () => {
  const bomb = deflateSync(Buffer.alloc(2 << 20));
  assert.ok(bomb.length < 10000);
  await assert.rejects(T.zlibDecompress(bomb), e => e.kind === "too_big");
  const ok = new TextEncoder().encode('{"v":1,"c":[]}');
  assert.deepEqual(await T.zlibDecompress(deflateSync(ok)), new Uint8Array(ok));
  assert.deepEqual(await T.zlibDecompress(await T.zlibCompress(ok)), new Uint8Array(ok), "round trip as before");
});

test("friend file: unpacked over 50 MB -> refused, the real format still reads", async () => {
  const magic = new TextEncoder().encode("BENTCORNER1\n");
  const big = deflateSync(Buffer.alloc(trade.FILE_MAX + 1024, 0x20));
  await assert.rejects(trade.readFile(Buffer.concat([magic, big])), e => e.kind === "too_big");
  const good = await trade.bentcornerBytes({ app: "BentCorner", id: "x".repeat(32), v: 1 });
  assert.equal((await trade.readFile(good)).data.id, "x".repeat(32));
});

test("ticket images: size and pixel limits wired before reading", () => {
  const s = readFileSync(new URL("../pages/trade-ticket.js", import.meta.url), "utf-8");
  assert.match(s, /if \(\(file\?\.size \|\| 0\) > IMG_MAX_BYTES\) return/);
  assert.match(s, /bmp\.width \* bmp\.height > IMG_MAX_PX/);
});
