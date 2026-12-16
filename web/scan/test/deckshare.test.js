// Deck sharing (Oliver 04.12.2026; PC = web: labs\_library\deckteilen\FORMAT.md, the shared example = deckshare.fixture.json,
// library tests the PC against the same file). One post "decks" per game through the mailbox; the friend keeps a copy
// here – never in a backup file, never set aside, gone when the sharing ends; the report names the shared decks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as DF from "../logic/deckfriends.js";
import * as BP from "../logic/backupplan.js";
import { kindOf, ownOnly } from "../logic/aside.js";
import { keepInCopy } from "../logic/removal.js";
import * as R from "../logic/relay.js";
import * as SH from "../logic/sharing.js";
import * as Id from "../logic/identity.js";
import * as DK from "../logic/devkeys.js";
import { memStore } from "./fakes.js";

const EX = JSON.parse(readFileSync(new URL("./deckshare.fixture.json", import.meta.url), "utf-8"));
const kvMem = () => { const m = new Map(); return { get: async k => m.get(k), put: async (k, v) => { m.set(k, v); }, del: async k => { m.delete(k); } }; };
const storesOf = (games = ["mtg", "pokemon"]) => { const m = new Map(games.map(g => [g, memStore()])); const f = g => m.get(g); f.games = () => games; return f; };

test("the shared example: 4 decks, unknown fields left out, commanders only under commanders, counts main + commanders", () => {
  const d = DF.readPost(EX);
  assert.equal(d.length, 4);
  assert.deepEqual(Object.keys(d[1]).sort(), ["cards", "commanders", "format", "id", "name"], "x_unknown left out");
  assert.equal(d[1].name, "Grüne Wölfe – „Test“ ★");
  assert.deepEqual(d[1].commanders, [["cmr", "361"], ["cmr", "323"]]);
  assert.ok(!d[1].cards.some(c => c[0] === "cmr"), "a commander is never also in cards");
  assert.deepEqual(d[1].cards.map(c => c[1]), ["1★", "1500a", "277", "200", "9"], "numbers as text, the order kept");
  assert.equal(DF.cardCount(d[0]), 1 + 1 + 8, "main + commander; side not counted");
  assert.equal(DF.cardCount(d[1]), 2 + 1 + 1 + 12);
  assert.equal(d[2].format, null);
  assert.deepEqual(d[3].cards, [], "an empty deck is shown like an empty own deck");
});

test("readPost: a newer format or another kind is not shown; rows out of shape are left out", () => {
  assert.equal(DF.readPost({ ...EX, v: 2 }), null);
  assert.equal(DF.readPost({ ...EX, kind: "lists" }), null);
  assert.equal(DF.readPost(null), null);
  const d = DF.readPost({ v: 1, kind: "decks", decks: [{ id: "x", name: "N".repeat(99), format: 5, commanders: [["A", 1], "bad"],
    cards: [["M21", 1, "3", "main"], ["m21", "2", 1, "nope"], ["m21"], ["m21", "3", -4, "side"]] }, { name: "no id" }] });
  assert.equal(d.length, 1);
  assert.equal(d[0].name.length, DF.NAME_MAX);
  assert.equal(d[0].format, null);
  assert.deepEqual(d[0].commanders, [["a", "1"]]);
  assert.deepEqual(d[0].cards, [["m21", "1", 3, "main"], ["m21", "3", 1, "side"]]);
});

test("packOf: only shared decks, only name/format/commander/cards – never notes, tags, cover, tokens, dates, prices", () => {
  const rows = { s1: { set_code: "ONE", number: "196" }, s2: { set_code: "mh2", number: "254" }, s3: { set_code: "neo", number: "280" } };
  const decks = [
    { id: "3f9a1c2b7d10", name: "Atraxa", format: "commander", shared: true, commanders: ["s1"], notes: "secret", tags: ["x"], cover: "s2",
      tokens: { Spirit: 2 }, created: 1, updated: 2, folder: "F", cards: [{ sid: "s2", count: 1, board: "main" }, { sid: "s3", count: 8 }, { sid: "gone", count: 1 }] },
    { id: "nope", name: "not shared", format: "standard", commanders: [], cards: [] }];
  const p = DF.packOf(decks, rows);
  assert.deepEqual(p, { v: 1, kind: "decks", decks: [{ id: "3f9a1c2b7d10", name: "Atraxa", format: "commander", commanders: [["one", "196"]],
    cards: [["mh2", "254", 1, "main"], ["neo", "280", 8, "main"]] }] });
  assert.deepEqual(DF.readPost(JSON.parse(JSON.stringify(p))), p.decks, "PC = web: the post reads back unchanged");
});

test("backup file and loading: the decks friends share never go in and never come out (also with „Take the ID“)", () => {
  const fd = { g: "mtg", c: "friend_decks", _k: "AAAA", id: "AAAA", decks: [{ id: "x", name: "LISTDECK", cards: [] }] };
  const file = BP.fileOf({ format: "x", v: 1, count: 2, docs: [fd, { g: "mtg", c: "decks", _k: "d1", name: "Mine" }] });
  assert.deepEqual(file.docs.map(d => d.c), ["decks"]);
  assert.ok(!JSON.stringify(file).includes("LISTDECK"));
  for (const withIdentity of [false, true])
    assert.ok(!BP.plan({ docs: [{ ...fd, _t: 1 }] }, new Map(), { withIdentity, now: 10 }).write.length, `old file, withIdentity ${withIdentity}`);
});

test("set aside and the copy before removal: never the friends' decks", () => {
  const fd = { g: "mtg", c: "friend_decks", _k: "AAAA", id: "AAAA", decks: [] };
  assert.equal(kindOf("mtg", "friend_decks", "AAAA", fd), "friends_shared");
  assert.deepEqual(ownOnly([fd, { g: "mtg", c: "decks", _k: "d1" }]).map(d => d.c), ["decks"]);
  assert.equal(keepInCopy(fd), false);
  assert.equal(keepInCopy({ g: "mtg", c: "decks", _k: "d1" }), true);
});

test("report: the titles of the decks they share go along, the post „decks“ itself is no title", async () => {
  const G = memStore(), storeOf = storesOf();
  await G.put("settings", { id: "relay", v: { friends: { AAAAAAAAAAAAAAAA: { status: "ok", name: "Anna", pid: "a".repeat(32),
    boards: { "mtg/lists": { title: "Wünsche" }, "mtg/decks": { key: "k", title: "" }, "mtg/binder-1": { title: "Binder 1" } } } } } });
  await DF.keepFriendDecks(storeOf, "mtg", "AAAAAAAAAAAAAAAA", DF.readPost(EX).slice(0, 2));
  await DF.keepFriendDecks(storeOf, "pokemon", "AAAAAAAAAAAAAAAA", [{ id: "p1", name: "Pika-Deck", format: null, commanders: [], cards: [] }]);
  const c = await R.reportContent({ G, storeOf }, "AAAAAAAAAAAAAAAA");
  assert.deepEqual(c.shared, ["Atraxa Superfriends", "Binder 1", "Grüne Wölfe – „Test“ ★", "Pika-Deck", "Wünsche"]);
  const src = readFileSync(new URL("../logic/relay.js", import.meta.url), "utf-8");
  assert.match(src, /const content = await reportContent\(\{ G, storeOf \}, code, \{ png \}\);/, "reportAndBlock reads them before blocking");
});

// a mailbox stand-in: Kim posts, Anna (this device) fetches; the parcels sealed for real (identity.js)
async function pair() {
  DK._setDefault(kvMem());
  const kim = await Id.newSeed(), anna = await Id.newSeed();
  const KIM = await Id.address(kim), ANNA = await Id.address(anna);
  const boards = new Map(), box = [];
  const net = { base: "fake", t: () => 1000, posts: [], async post(path, body) {
    this.posts.push([path, body]);
    if (path === "/v1/board/put") { boards.set(`${body.code}|${body.game}|${body.slot}`, body.data); return { t: 1000, until: 2000 }; }
    if (path === "/v1/board/get") return { data: boards.get(`${body.owner}|${body.game}|${body.slot}`), t: 1000 };
    if (path === "/v1/board/del") { boards.delete(`${body.code}|${body.game}|${body.slot}`); return { ok: true }; }
    if (path === "/v1/send") { box.push(body); return { id: "m" + box.length }; }
    if (path === "/v1/fetch") { const out = box.filter(p => p.to === body.code).map((p, i) => ({ id: "m" + i, from: p.from, data: p.data, t: 1000 })); return { items: out, msgs: out }; }
    return { ok: true };
  } };
  const Gk = memStore(), Ga = memStore();
  await Gk.put("settings", { id: "sync_seed", v: kim });
  await Ga.put("settings", { id: "sync_seed", v: anna });
  await Gk.put("settings", { id: "orbit", level: "full" });
  await Gk.put("settings", { id: "relay", v: { friends: { [ANNA]: { status: "ok", name: "Anna", pid: "a".repeat(32), sign_pk: await Id.signPk(anna) } },
    audience: { mode: "only", codes: [ANNA] } } });
  await Ga.put("settings", { id: "relay", v: { friends: { [KIM]: { status: "ok", name: "Kim", pid: "k".repeat(32), sign_pk: await Id.signPk(kim) } } } });
  return { kim, anna, KIM, ANNA, net, boards, box, Gk, Ga };
}

test("the owner: the switch posts the game's shared decks as ONE post „decks“ (key parcel without a title); off: taken back", async () => {
  const P = await pair(), storeOf = storesOf();
  const rows = { s1: { set_code: "one", number: "196" }, s2: { set_code: "mh2", number: "254" } };
  await storeOf("mtg").put("decks", { id: "d1", name: "Atraxa", format: "commander", commanders: ["s1"], cards: [{ sid: "s2", count: 1, board: "main" }], created: 1 });
  await storeOf("mtg").put("decks", { id: "d2", name: "Zweites", format: "commander", commanders: ["s1"], cards: [], created: 2 });
  const ctx = { G: P.Gk, net: P.net, storeOf, game: "mtg", games: ["mtg", "pokemon"], on: true, cardRow: sid => rows[sid] || null };
  assert.equal(await SH.setItem(ctx, "deck", "d1", "mtg", true), true);
  assert.equal((await storeOf("mtg").get("decks", "d1")).shared, true, "the flag on the deck");
  const puts = P.net.posts.filter(([p]) => p === "/v1/board/put");
  assert.equal(puts.length, 1);
  assert.equal(puts[0][1].slot, "decks");
  const keyParcel = P.net.posts.filter(([p]) => p === "/v1/send");
  assert.equal(keyParcel.length, 1, "one key parcel to the friend switched on");
  await SH.setItem(ctx, "deck", "d2", "mtg", true);
  assert.equal(P.net.posts.filter(([p]) => p === "/v1/board/put").length, 2, "the same post again, now with two decks");
  assert.ok(P.boards.has(`${P.KIM}|mtg|decks`));
  assert.equal(Object.keys((await P.Gk.get("settings", "relay")).v.posted).filter(k => k.endsWith("/decks")).length, 1, "one place, not one per deck");
  // the post as the friend reads it
  const st = (await P.Gk.get("settings", "relay")).v;
  assert.ok(st.posted["mtg/decks"]);
  await SH.setItem(ctx, "deck", "d1", "mtg", false);
  await SH.setItem(ctx, "deck", "d2", "mtg", false);
  assert.equal(P.boards.has(`${P.KIM}|mtg|decks`), false, "no deck shared any more: the post is taken back");
  assert.ok(!(await P.Gk.get("settings", "relay")).v.posted?.["mtg/decks"]);
  DK._setDefault(null);
});

test("the friend: the post fetched into the copy (only the format), board_gone → the copy goes; removed/blocked → goes", async () => {
  const P = await pair(), storeOf = storesOf();
  const key = await Id.newBoardKey();
  P.boards.set(`${P.KIM}|mtg|decks`, await Id.boardSeal(key, { ...EX }));
  const st = (await P.Ga.get("settings", "relay")).v;
  st.friends[P.KIM].boards = { "mtg/decks": { key, t: 1000, title: "", until: 2000 } };
  await P.Ga.put("settings", { id: "relay", v: st });
  assert.equal(await R.decksIn({ G: P.Ga, net: P.net, storeOf }, P.KIM, "mtg"), 4);
  const copy = await DF.friendDecks(storeOf, "mtg", P.KIM);
  assert.deepEqual(copy, DF.readPost(EX));
  assert.equal((await P.Ga.get("settings", "relay")).v.friends[P.KIM].boards["mtg/decks"].fetched, 1000);
  // a newer format: nothing changes here (an older app doesn't show it)
  P.boards.set(`${P.KIM}|mtg|decks`, await Id.boardSeal(key, { ...EX, v: 2 }));
  assert.equal(await R.decksIn({ G: P.Ga, net: P.net, storeOf }, P.KIM, "mtg"), 0);
  assert.equal((await DF.friendDecks(storeOf, "mtg", P.KIM)).length, 4);
  // the sharing ends: the poll's board_gone drops the copy (relay.js pollNow)
  const src = readFileSync(new URL("../logic/relay.js", import.meta.url), "utf-8");
  assert.match(src, /ev\.kind === "board_gone" && ev\.slot === BOARD_DECKS\) await dropFriendDecks\(storeOf, ev\.code, \[ev\.game\]\)/);
  assert.match(src, /ev\.kind === "board_key" && ev\.slot === BOARD_DECKS\) ev\.change = \(await decksIn\(/);
  // removed: gone in every game
  await DF.keepFriendDecks(storeOf, "pokemon", P.KIM, [{ id: "p", name: "P", format: null, commanders: [], cards: [] }]);
  await R.remove({ G: P.Ga, code: P.KIM, storeOf });
  assert.equal((await DF.friendDecks(storeOf, "mtg", P.KIM)).length, 0);
  assert.equal((await DF.friendDecks(storeOf, "pokemon", P.KIM)).length, 0);
  // blocked: the same
  await DF.keepFriendDecks(storeOf, "mtg", P.KIM, DF.readPost(EX));
  await R.block({ G: P.Ga, net: P.net, code: P.KIM, storeOf });
  assert.equal((await DF.friendDecks(storeOf, "mtg", P.KIM)).length, 0);
  DK._setDefault(null);
});

test("toDeck: a shared deck in the app's model, found by set + number in this device's pack – view only, no notes", () => {
  const cards = { pack: null };   // no pack: nothing found, nothing invented
  const d = DF.toDeck(DF.readPost(EX)[0], cards, { by: "Alex", code: "AAAA" });
  assert.equal(d.view_only, true);
  assert.equal(d.shared_by, "Alex");
  assert.deepEqual(d.commanders, []);
  assert.deepEqual(d.cards, []);
  assert.equal(d.unknown, 1 + 1 + 8 + 1, "what wasn't found is counted, not shown");
  assert.equal(d.notes, "");
});

// several decks deleted at once (lead 10.12.2026, PC = web): each to the trash, then ONE resend – two of three gone: the
// post holds one deck; the last gone too: the post is taken back (what pages/decks.js trashDecks calls)
test("delete several: the post is packed anew without them, none shared left: taken back", async () => {
  const P = await pair(), storeOf = storesOf();
  const rows = { s1: { set_code: "one", number: "196" } };
  for (const i of [1, 2, 3]) await storeOf("mtg").put("decks", { id: `d${i}`, name: `D${i}`, format: "commander", commanders: ["s1"], cards: [], created: i });
  const ctx = { G: P.Gk, net: P.net, storeOf, game: "mtg", games: ["mtg", "pokemon"], on: true, cardRow: sid => rows[sid] || null };
  for (const i of [1, 2, 3]) await SH.setItem(ctx, "deck", `d${i}`, "mtg", true);
  const puts = () => P.net.posts.filter(([p]) => p === "/v1/board/put").length;
  const before = puts();
  for (const id of ["d1", "d2"]) await storeOf("mtg").del("decks", id);
  assert.equal(await SH.sendDecks(ctx), true, "one resend after the batch");
  assert.equal(puts(), before + 1, "one post, not one per deck");
  assert.ok(P.boards.has(`${P.KIM}|mtg|decks`), "the third deck is still shared");
  await storeOf("mtg").del("decks", "d3");
  assert.equal(await SH.sendDecks(ctx), true);
  assert.equal(P.boards.has(`${P.KIM}|mtg|decks`), false, "nothing shared left: taken back at the friend's");
  const pg = readFileSync(new URL("../pages/decks.js", import.meta.url), "utf-8");
  assert.match(pg, /if \(list\.some\(d => d\.shared\)\) resendDecks\(\)/);
  assert.match(pg, /await trashDecks\(list\);/);
  assert.match(pg, /selecting = false; selIds = \[\];\r?\n    draw\(\);/, "the selection ends");
  DK._setDefault(null);
});

test("pages: the chip in the deck head (Oliver 05.12., only in Full Orbit), no switch in „Shared with friends“, the file line gone for mailbox friends", () => {
  const decks = readFileSync(new URL("../pages/decks.js", import.meta.url), "utf-8");
  assert.match(decks, /if \(!fullOrbit\) return;   \/\/ no chip outside Full Orbit/);
  assert.match(decks, /const on = !ed\.orig\.shared; flag\(ed\.orig, on\);/);
  assert.match(decks, /SH\.setItem\(\{[^}]*cardRow: rowOf \}, "deck", d\.id, game\(\), on\)/);
  const shared = readFileSync(new URL("../pages/trade-shared.js", import.meta.url), "utf-8");
  assert.match(shared, /if \(it\.kind === "deck"\) \{   \/\/ deck sharing: its switch lives in Deck info – › leads there/);
  const friend = readFileSync(new URL("../pages/trade-friend.js", import.meta.url), "utf-8");
  assert.match(friend, /d\.source === "relay" \? "" : `<small>\$\{esc\(t\("fr_from_file"/);
  // legal c: the report's sentence names decks only now that the report really sends their titles (test above)
  const tt = readFileSync(new URL("../i18n/trade.js", import.meta.url), "utf-8");
  assert.match(tt, /the titles of their shared lists, binders and decks\./);
  assert.match(tt, /die Titel der ausgelegten Listen, Binder und Decks\./);
  // the end of the sharing: no line for decks (legal 04.12.), the two neutral sentences for lists and binders
  const rl = readFileSync(new URL("../pages/relay-ui.js", import.meta.url), "utf-8");
  assert.match(rl, /ev\.kind === "board_gone" && ev\.slot !== "decks"/);
});

// cross test PC ↔ web (lead 05.12.): the PC's post (library desk-deckteilen 4befa1d4, the exact bytes before the
// encryption: json.dumps ensure_ascii=False, separators=(",", ":")) reads here = the shared example; and what the web
// builds from the example's decks (private fields, upper-case sets in the card data) reads = the example too
test("cross test: a PC-built post reads = the example; a web-built post of the same decks = the example", () => {
  const pc = JSON.parse(readFileSync(new URL("./deckshare-pc.fixture.json", import.meta.url), "utf-8"));
  assert.deepEqual(DF.readPost(pc), DF.readPost(EX));
  const rows = {}, decks = EX.decks.map(d => {
    const sid = (s, n, i) => { const k = `${d.id}-${s}-${n}-${i}`; rows[k] = { set_code: s.toUpperCase(), number: n }; return k; };
    return { id: d.id, name: d.name, format: d.format, shared: true, notes: "nie", tags: ["x"], tokens: { A: 1 },
             commanders: d.commanders.map(([s, n], i) => sid(s, n, "c" + i)),
             cards: d.cards.map(([s, n, c, b], i) => ({ sid: sid(s, n, i), count: c, board: b })) };
  });
  const web = DF.packOf(decks, rows);
  assert.deepEqual(web, pc, "web and PC build the same post");
  assert.equal(JSON.stringify(web), readFileSync(new URL("./deckshare-pc.fixture.json", import.meta.url), "utf-8").trim(), "byte for byte like the PC");
});
