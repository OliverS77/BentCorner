// One CSV/text reader (ports 10.11., after-ship ballast): trade.js hands out tradefile.js's functions – the same
// objects, so the import page, the friends' file page and the desktop parity fixture all read files the same way.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as trade from "../logic/trade.js";
import * as tf from "../logic/tradefile.js";

test("trade's csvRows/parseCsv/parseText are tradefile's", () => {
  assert.equal(trade.parseCsv, tf.parseCsv);
  assert.equal(trade.parseText, tf.parseText);
  assert.equal(trade.csvRows, tf.csvRows);
});

test("readFile: CSV bytes with a BOM (Excel) and a text list – as tradefile.readText", async () => {
  const enc = s => new TextEncoder().encode(s);
  const csv = "﻿Name,Set code,Collector number,Quantity\r\nLightning Bolt,m10,146,2\r\n";
  assert.deepEqual(await trade.readFile(enc(csv)), tf.readText(csv));
  assert.deepEqual((await trade.readFile(enc(csv))).data, [["m10", "146", "en", 0, 2, "Lightning Bolt"]]);
  const txt = "Deck\n4 Counterspell (MH2) 267\n";
  assert.deepEqual(await trade.readFile(enc(txt)), tf.readText(txt));
  await assert.rejects(trade.readFile(enc("just words")), /Format not recognized/);
});
