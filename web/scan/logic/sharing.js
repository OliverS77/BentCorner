// "Shared with friends" in the web app (lead 07.11.2026): what my friends get from me, per friend and per content –
// the desktop's ui/qshared.py (the page's data) and net/relay_ctl.py (sending, switching a friend off, new keys, the
// library off) on top of logic/relay.js. ONE source for the parcel and every view of it (contents()), so the page can
// never show more or less than goes out. New friends get nothing until switched on (relay.js audience "only").
// No DOM: library's page calls these. Behind RELAY (buildflags) and Full Orbit – otherwise full=false, nothing is sent.
//
//   ctx = {G, net, storeOf, game, games?, tr?, t?, now?, cardRow?}   G = store("*"), storeOf(game) = a game's store, game =
//         the open game, games = every game shown (binders of all of them), tr(en) = the desktop's wording (i18n.tr),
//         t(key, vars) = the web's composed texts (i18n.t), cardRow(sid) = the open game's card row (set + number for
//         the shared decks – without it the decks post waits for the next round)
//   overview(ctx) -> {full, friends, items, card, also, slots, empty, profile, others}
//   setFriend(ctx, code, on) -> note · setItem(ctx, kind, key, game, on) · answer(ctx, keep)
//   shareNow(ctx) / fetchNow(ctx) -> {ok, wait} · shareWait(ctx) / fetchWait(ctx) -> seconds (0 = now)
//   autoLists(ctx) (every 5 min.) · sendLists(ctx) · rekey(ctx) · libraryOff(ctx) · onChange(fn) -> unsubscribe
import * as R from "./relay.js";
import { RELAY, RELAY_BASE } from "./buildflags.js";
import { level } from "./orbit.js";
import { seedOf } from "./seed.js";
import { Trade, MAIN_WISH, MAIN_HAVE, SHAREABLE, buildExport } from "./trade.js";
import { Collection } from "./collection.js";
import { Binders, sharePayload, ownedMap } from "./binders.js";
import { GAME_NICK } from "./sessions.js";
import * as Decks from "./decks.js";
import * as DF from "./deckfriends.js";

export const SYNC_PAUSE = 300;      // "Share with friends" / "Get from friends" rest for 5 minutes each afterwards
const FP = "relay_fp";              // settings: {game: fingerprint of the last full post} (desktop: posted-lists.json)
const BINDER_FP = "relay_binder_fp";   // settings: {"game/binder-<id>": fingerprint} (desktop: relay state binder_fp)
const DECK_FP = "relay_deck_fp";       // settings: {game: fingerprint of the last decks post} (deck sharing 04.12.2026)

// ---------- small things ----------
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const changed = what => { for (const fn of [...listeners]) { try { fn(what); } catch (e) { console.error(e); } } };

const getS = async (G, id, dflt = null) => (await G.get("settings", id).catch(() => null))?.v ?? dflt;
const putS = (G, id, v) => G.put("settings", { id, v });
const nowS = ctx => (ctx.now ? ctx.now() : Date.now()) / 1000;
const fill = (s, v = {}) => Object.entries(v).reduce((x, [a, b]) => x.replaceAll(`{${a}}`, b), s);
const plain = ctx => ({ tr: ctx.tr || fill, t: ctx.t || ((k, v = {}) => Object.entries(v).reduce((s, [a, b]) => s.replaceAll(`{${a}}`, b), DEFAULT_T[k] || k)) });
// English of the composed texts (i18n.js has the same keys with German – the desktop's RULES in de.py)
export const DEFAULT_T = {
  sh_lists: "{n} lists", sh_binders: "{n} binders",
  sh_lib_n: "You share your whole library with {n} friends (all cards and counts).",
  ds_deck: "Deck „{name}“",
  sh_also_one: "In addition you share {what} with this friend – change them one by one below.",
  sh_also_n: "In addition you share {what} with these {n} friends – change them one by one below.",
  sh_slots: "Almost full: you share {used} of at most {max} things (lists and decks per game, binders).",
  ds_n_decks: "{n} decks", ds_n_decks1: "1 deck",
};

// the exchange is on: RELAY with a mailbox and Full Orbit (ctx.on overrides for the tests)
export async function enabled(ctx) {
  const on = ctx.on ?? (RELAY && !!RELAY_BASE);
  return !!on && level(await ctx.G.get("settings", "orbit").catch(() => null)) === "full";
}
const gamesOf = ctx => [...new Set([...(ctx.games || []), ctx.game])];
const hash16 = async obj => {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(sortDeep(obj))));
  return Array.from(new Uint8Array(d).slice(0, 8), b => b.toString(16).padStart(2, "0")).join("");
};
const sortDeep = x => (Array.isArray(x) ? x.map(sortDeep) : x && typeof x === "object"
  ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sortDeep(x[k])])) : x);

async function gameData(ctx, game) {
  const store = ctx.storeOf(game);
  const coll = await Collection.load(store);
  return { store, coll, trade: await Trade.load(store, coll), binders: await Binders.load(store) };
}

// ---------- what goes out (relay_share_contents / relay_export) ----------
// {lists: [[kind, list]] of the open game shared with friends, library: bool, binders: [[game, binder]] of all games}
export async function contents(ctx, data = null) {
  const { trade } = data || await gameData(ctx, ctx.game);
  const lists = [];
  for (const kind of SHAREABLE) for (const x of trade.lists(kind) || []) if (!x.example && x.shared) lists.push([kind, x]);
  const library = (await getS(ctx.G, "share_library")) === true && !(await getS(ctx.G, "share_library_paused"));
  const binders = [];
  for (const g of gamesOf(ctx)) for (const b of (await Binders.load(ctx.storeOf(g))).list()) if (b.shared) binders.push([g, b]);
  return { lists, library, binders };
}

// the trade file friends get for the open game: shared trade and wish lists (+ the library if shared)
export async function exportData(ctx, data = null) {
  data ||= await gameData(ctx, ctx.game);
  const c = await contents(ctx, data);
  const prof = await getS(ctx.G, "profile", {}) || {};
  const items = data.coll.items;
  const haveIds = c.lists.filter(([k]) => k === "have").map(([, x]) => x.id);
  const wl = c.lists.filter(([k]) => k === "wish").map(([, x]) => x.id);
  return buildExport(prof, items, "lists", wl.length ? data.trade.wishes(wl) : null, null,
                     haveIds.length ? data.trade.haveItems(items, haveIds) : [], c.library, nowS(ctx));
}

// ---------- sending ----------
// share the open game's lists now (6 months, encrypted), the key to the friends switched on; nothing shared any more:
// withdraw instead of posting an empty file. -> true if something was done
export async function sendLists(ctx, data = null) {
  if (!(await enabled(ctx)) || !Object.keys(await R.okFriends(ctx)).length) return false;
  data ||= await exportData(ctx);
  const game = ctx.game;
  try {
    if (!(data.c?.length || data.w?.length || data.lib?.length)) {
      if (await R.posted(ctx, game)) await R.withdraw({ G: ctx.G, net: ctx.net, game });
      changed("withdrawn");
      return true;
    }
    await R.shareLists({ G: ctx.G, net: ctx.net, game, payload: data, audience: await R.shareCodes(ctx) });
    const fps = await getS(ctx.G, FP, {}) || {};
    fps[game] = R.fingerprint(data);
    await putS(ctx.G, FP, fps);
    changed("lists");
    return true;
  } catch (e) {
    changed({ error: e?.kind || "other", message: e?.message });
    return false;
  }
}

// only the changes since the last full post (absolute counts) – and only if something happened since the last parcel
let lastDelta = null;
export async function sendDelta(ctx, data = null) {
  const old = (await getS(ctx.G, FP, {}) || {})[ctx.game];
  if (!old) return false;
  const neu = R.fingerprint(data || await exportData(ctx));
  const post = await R.posted(ctx, ctx.game) || {};
  if (R.hasLib(neu) !== !!post.lib || R.hasLib(neu) !== R.hasLib(old)) return sendLists(ctx);   // the library on/off: post anew
  const d = R.delta(old, neu);
  if (!Object.keys(d).length || JSON.stringify(sortDeep(d)) === lastDelta) return false;
  lastDelta = JSON.stringify(sortDeep(d));
  const pid = (await getS(ctx.G, "profile", {}) || {}).id;
  await R.sendDelta({ G: ctx.G, net: ctx.net }, ctx.game, post.t || 0, d, pid, await R.shareCodes(ctx));
  return true;
}

// every 5 minutes (relay_auto_lists): shared binders if changed; the lists as a delta, or posted anew once a day, when
// the post runs out soon, after many changes or when it was taken off the server (retire)
// once a day (lead/legal 05.12.2026): friends whose address is gone at the server lose everything here (relay.goneCheck)
export async function goneDaily(ctx) {
  const now = nowS(ctx), last = Number(await getS(ctx.G, "gone_check_last", 0)) || 0;
  if (now - last < 22 * 3600) return 0;
  await putS(ctx.G, "gone_check_last", now);
  const n = await R.goneCheck(ctx);
  if (n) changed("friends");
  return n;
}
export async function autoLists(ctx) {
  if (!(await enabled(ctx)) || !Object.keys(await R.okFriends(ctx)).length) return;
  const data = await exportData(ctx);
  const old = (await getS(ctx.G, FP, {}) || {})[ctx.game];
  const n = old ? R.changes(old, R.fingerprint(data)) : null;
  await libraryOffAgain(ctx);
  await autoShare(ctx);
  await sendDecks(ctx);
  const post = await R.posted(ctx, ctx.game);
  const now = nowS(ctx);
  const soon = post && (post.until || 0) - now < 24 * 3600;
  const dayOld = now - Number(post?.t || 0) > 22 * 3600;
  if (!post || soon || ((n === null || n > 0) && dayOld) || (n || 0) > R.DELTA_MAX || post.stale) await sendLists(ctx, data);
  else if (n) await sendDelta(ctx, data);
}

// ---------- decks (deck sharing, Oliver 04.12.2026; PC = web: labs\_library\deckteilen\FORMAT.md) ----------
// the open game's shared decks as ONE post "decks" (key parcel without a title – no deck name in it); posted anew when
// they changed or the post is older than a day, force: now (a new key); none shared any more: taken back (board_gone).
// Other games' decks posts stay until that game is open (like the lists; rekey retires them). -> true if done
export async function sendDecks(ctx, force = false) {
  if (!(await enabled(ctx))) return false;
  const game = ctx.game, decks = await Decks.load(ctx.storeOf(game)).catch(() => []);
  const shared = decks.filter(d => d?.shared);
  const fps = await getS(ctx.G, DECK_FP, {}) || {};
  if (!shared.length) {
    if (!(await R.posted(ctx, game, DF.SLOT))) return false;
    delete fps[game];
    await putS(ctx.G, DECK_FP, fps);
    try { await R.withdraw({ G: ctx.G, net: ctx.net, game, slot: DF.SLOT }); changed("decks_gone"); return true; }
    catch (e) { changed({ error: e?.kind || "other", message: e?.message }); return false; }
  }
  if (!ctx.cardRow || !Object.keys(await R.okFriends(ctx)).length) return false;
  const rows = {};
  for (const d of shared) for (const sid of Decks.allIds(d)) { const r = ctx.cardRow(sid); if (!r) return false; rows[sid] = r; }   // the pack isn't ready: next round
  const payload = DF.packOf(shared, rows), fp = await hash16(payload);
  const post = await R.posted(ctx, game, DF.SLOT);
  const old = nowS(ctx) - Number(post?.t || 0) > 22 * 3600;
  if (!force && post && !old && !post.stale && fps[game] === fp) return false;
  fps[game] = fp;
  await putS(ctx.G, DECK_FP, fps);
  try {
    await R.boardPut({ G: ctx.G, net: ctx.net }, game, DF.SLOT, payload, await R.shareCodes(ctx), "");
    changed("decks");
    return true;
  } catch (e) { changed({ error: e?.kind || "other", message: e?.message }); return false; }
}

// ---------- binders ----------
export async function sharePut(ctx, game, b) {
  const { coll } = await gameData(ctx, game);
  const payload = sharePayload(b, ownedMap(coll.items));
  const fps = await getS(ctx.G, BINDER_FP, {}) || {};
  fps[`${game}/binder-${b.id}`] = await hash16(payload);
  await putS(ctx.G, BINDER_FP, fps);
  try {
    await R.boardPut({ G: ctx.G, net: ctx.net }, game, `binder-${b.id}`, payload, await R.shareCodes(ctx), b.name || "");
    changed("binder");
  } catch (e) { changed({ error: e?.kind || "other", message: e?.message }); }
}

export async function shareWithdraw(ctx, game, bid) {
  const fps = await getS(ctx.G, BINDER_FP, {}) || {};
  delete fps[`${game}/binder-${bid}`];
  await putS(ctx.G, BINDER_FP, fps);
  if (await R.posted(ctx, game, `binder-${bid}`)) {
    try { await R.withdraw({ G: ctx.G, net: ctx.net, game, slot: `binder-${bid}` }); changed("binder_gone"); }
    catch (e) { changed({ error: e?.kind || "other", message: e?.message }); }
  }
}

// re-share shared binders (all games) if they changed (also "have" through new cards) or are older than a day;
// force: all of them now (a new key – after switching a friend off, blocking or removing one)
export async function autoShare(ctx, force = false) {
  if (!(await enabled(ctx)) || !Object.keys(await R.okFriends(ctx)).length) return;
  const fps = await getS(ctx.G, BINDER_FP, {}) || {};
  const owned = {};
  const shared = (await contents(ctx)).binders;
  // a binder no longer shared (or deleted) whose post is still there – taking it back failed (no connection): again now
  // (lead/legal 04.12.2026); only games this app has open data for
  const want = new Set(shared.map(([g, b]) => `${g}/binder-${b.id}`)), games = new Set(gamesOf(ctx));
  for (const k of Object.keys((await getS(ctx.G, "relay", {}) || {}).posted || {})) {
    const i = k.indexOf("/"), g = k.slice(0, i), slot = k.slice(i + 1);
    if (slot.startsWith("binder-") && games.has(g) && !want.has(k)) await shareWithdraw(ctx, g, slot.slice("binder-".length));
  }
  for (const [g, b] of shared) {
    owned[g] ||= ownedMap((await Collection.load(ctx.storeOf(g))).items);
    const fp = await hash16(sharePayload(b, owned[g]));
    const post = await R.posted(ctx, g, `binder-${b.id}`);
    const old = nowS(ctx) - Number(post?.t || 0) > 22 * 3600;
    if (force || !post || old || fps[`${g}/binder-${b.id}`] !== fp) await sharePut(ctx, g, b);
  }
}

// ---------- switching ----------
// a friend switched off/on (relay_share_friend): the audience saved FIRST (no delta reaches them in between), off: their
// app is asked to delete what they had (decided before the new posts rewrite who had what), then a new key for the rest
export async function shareFriend(ctx, code, on) {
  await R.setShare({ G: ctx.G, code, on });
  if (!(await enabled(ctx))) return;
  if (!on) {
    const had = await R.revokePlan(ctx, code);
    if (had.length) await R.revoke({ G: ctx.G, net: ctx.net }, code, had);
  }
  await rekey(ctx);
}

// post my lists and shared binders again with a NEW key, so only the friends switched on get it; lists of other games
// are taken off the server (they come back with a new key when that game is open). Nobody left: everything off.
export async function rekey(ctx) {
  if (!(await enabled(ctx)) || !(await R.slotsUsed(ctx))) return;
  if (!Object.keys(await R.okFriends(ctx)).length) {
    await R.withdrawAll({ G: ctx.G, net: ctx.net });
    changed("withdrawn");
    return;
  }
  const [cur, others] = await R.rekeyPlan(ctx, ctx.game);
  if (cur) await sendLists(ctx);
  await autoShare(ctx, true);
  if (await R.posted(ctx, ctx.game, DF.SLOT)) await sendDecks(ctx, true);
  if (others.length) await R.retire({ G: ctx.G, net: ctx.net }, others);
}

// z8: new friends switched on at pairing are in the audience already (relay.answer/apply) – everything I share goes
// out anew with a new key, as when a friend is switched on (shareFriend). Nothing posted yet: the regular post.
// (Before z8 a new friend got nothing until the next full post – deltas came without a key.)
export async function newFriend(ctx) {
  if (!(await enabled(ctx))) return false;
  if (await R.slotsUsed(ctx)) await rekey(ctx);
  else await autoLists(ctx);
  return true;
}

// leaving Full Orbit (lead/legal 04.12.2026, the desktop's relay_ctl withdraw_all): what I shared – lists, binders and
// decks of every game – comes off the server, and the friends get "gone" and drop their copy. No question, no text.
// Runs when the level changes (bc-orbit) and at every start (pages/relay-ui.js): below Full Orbit with something still
// "posted" (no connection while leaving, the page reloaded in the middle, a web that left before 0.9.12.109) it is
// done then; a slot that fails stays posted and is tried again next time. Back in Full Orbit before that: nothing is
// taken off (stop), the posts stay and the next round shares on. Never makes an identity (no seed: nothing to do).
// start: called at the app's start – something found posted there without the mark of a leaving begun here is an
// old case, and when it went through the profile shows legal's one-time note (relay.leaveMark/leaveEnd).
// -> {n: friends told, left: slots still posted, note: the old case's note due now}
let leavingRun = null;
export function leftOrbit(ctx, { start = false } = {}) {
  return (leavingRun ||= leftNow(ctx, start).finally(() => { leavingRun = null; }));
}
async function leftNow(ctx, start) {
  const full = async () => level(await ctx.G.get("settings", "orbit").catch(() => null)) === "full";
  let n = 0;
  if (await full()) await R.leaveEnd(ctx, { full: true });
  else if ((await R.slotsUsed(ctx)) && (await seedOf(ctx.G))) {
    await R.leaveMark(ctx, start);
    n += await R.withdrawAll({ G: ctx.G, net: ctx.net }, { stop: full });
    changed("withdrawn");
  }
  if (await seedOf(ctx.G)) n += await R.goneRetry({ G: ctx.G, net: ctx.net }).catch(() => 0);
  const left = await R.slotsUsed(ctx);
  const note = !left && !(await full()) ? await R.leaveEnd(ctx) : false;
  return { n, left, note };
}

// once after this update (legal 04.12.2026): a web that removed or blocked a friend before 0.9.12.109 could not ask
// them to delete (their key is gone with them) and gave the rest no new key – an ex-friend could still fetch with the
// old one. So everything posted gets a new key once, without guessing who is affected: rekey (lists of the open game,
// binders and decks posted anew, other games' lists/decks taken off until that game is open), what it could not post
// anew is taken off the server too (retire). Current friends get the new key as with every rekey. The mark stays on
// the device (never synced); not through (no connection, the open game's decks not ready): again in the next round.
// -> true when done now
export const REKEY_ONCE = "relay_rekey_done";   // the one after 0.9.12.109
export async function rekeyOnce(ctx) {
  if (await getS(ctx.G, REKEY_ONCE)) return false;
  const before = stamps((await getS(ctx.G, "relay", {}) || {}).posted);
  if (!Object.keys(before).length) { await putS(ctx.G, REKEY_ONCE, true); return false; }   // nothing posted: nothing to do
  if (!(await enabled(ctx))) return false;   // below Full Orbit leftOrbit takes everything off; asked again in Full Orbit
  await rekey(ctx);
  // the open game's decks wait for the card data (next round), never off
  if ((await anewOrOff(ctx, before, { wait: `${ctx.game}/decks` })).length) return false;
  await putS(ctx.G, REKEY_ONCE, true);
  changed("rekeyed");
  return true;
}

// {"game/slot": p} of what is posted – p: when this device posted it (a new key each time)
const stamps = posted => Object.fromEntries(Object.entries(posted || {}).map(([k, v]) => [k, v?.p ?? null]));
// what still stands online with the key it had at `before` (not posted anew, not taken off)
async function stillOld(ctx, before) {
  const now = (await getS(ctx.G, "relay", {}) || {}).posted || {};
  return Object.keys(before).filter(k => now[k] && !now[k].stale && (now[k].p ?? null) === before[k]);
}
// after a rekey: what it could not post anew comes off the server (retire: „stale“, posted again with a new key once it
// can be built). wait: a slot left as it is. -> the slots still old
async function anewOrOff(ctx, before, { wait = null } = {}) {
  const take = (await stillOld(ctx, before)).filter(k => k !== wait);
  if (take.length) await R.retire({ G: ctx.G, net: ctx.net }, take).catch(e => console.info("sharing: retire", e?.kind || e));
  return stillOld(ctx, before);
}

// a friend removed or blocked (lead/legal 04.12.2026, the gap closed 08.12.): nothing I posted may stay readable for
// them with the old key – not after an error, not for decks without the card data, not for binders or lists of a game
// without its data here. markCut (before anything is sent) keeps on the device what was posted and with which key
// (never synced); recut gives it a new key (rekey) and takes off the server what it could not post anew – the open
// game's decks too, they come back with a new key once the cards are there. The mark goes only when nothing of it stands
// online with the old key any more; else every round again (pages/relay-ui.js). Better off for a while than readable.
export const RECUT = "relay_recut";
export async function markCut(G) {
  const now = stamps((await getS(G, "relay", {}) || {}).posted);
  if (!Object.keys(now).length) return;
  const have = await getS(G, RECUT, {}) || {};
  for (const [k, p] of Object.entries(now)) if (!(k in have)) have[k] = p;   // two removals: the oldest key counts
  await putS(G, RECUT, have);
}
// -> true when through now (nothing left with the old key), false while something is left or there was nothing to do
export async function recut(ctx) {
  const before = await getS(ctx.G, RECUT, null);
  if (!before || !Object.keys(before).length) return false;
  if (!(await enabled(ctx))) {   // below Full Orbit leftOrbit takes everything off – then the mark is done
    if (!(await stillOld(ctx, before)).length) await ctx.G.del("settings", RECUT).catch(() => {});
    return false;
  }
  try { await rekey(ctx); } catch (e) { console.info("sharing: recut rekey", e?.kind || e); }
  const left = await anewOrOff(ctx, before);
  if (left.length) {
    await putS(ctx.G, RECUT, Object.fromEntries(left.map(k => [k, before[k]])));
    return false;
  }
  await ctx.G.del("settings", RECUT).catch(() => {});
  changed("rekeyed");
  return true;
}

// the library no longer shared (lead/legal 06.11.: at once, in every game): the open game gets a new post without it;
// another game's post may carry it ("lib" not false) – withdrawn now, it comes back without it when that game is open
export async function libraryOff(ctx) {
  await sendLists(ctx);
  if (!(await enabled(ctx))) return [];
  const posted = (await getS(ctx.G, "relay", {}) || {}).posted || {};
  const others = Object.entries(posted).filter(([k, v]) => k.endsWith(`/${R.BOARD_LISTS}`) && !k.startsWith(`${ctx.game}/`) && v?.lib !== false)
    .map(([k]) => k.slice(0, k.indexOf("/")));
  const failed = [];
  for (const g of others) { try { await R.withdraw({ G: ctx.G, net: ctx.net, game: g }); } catch (e) { failed.push(g); } }
  // not reached (no connection): kept and tried again every round (libraryOffAgain – lead/legal 04.12.2026)
  if (failed.length) await putS(ctx.G, LIB_OFF, [...new Set([...(await getS(ctx.G, LIB_OFF, []) || []), ...failed])]);
  return others;
}
const LIB_OFF = "share_library_off_pending";
// the other games' lists posts libraryOff couldn't take back: again, while the library stays off
export async function libraryOffAgain(ctx) {
  const left = await getS(ctx.G, LIB_OFF, []) || [];
  if (!left.length) return;
  const keep = [];
  if ((await getS(ctx.G, "share_library")) !== true) {
    const posted = (await getS(ctx.G, "relay", {}) || {}).posted || {};
    for (const g of left) {
      const post = posted[`${g}/${R.BOARD_LISTS}`];
      if (!post || post.lib === false) continue;   // gone meanwhile or posted anew without it
      try { await R.withdraw({ G: ctx.G, net: ctx.net, game: g }); } catch (e) { keep.push(g); }
    }
  }
  if (keep.length) await putS(ctx.G, LIB_OFF, keep); else await ctx.G.del?.("settings", LIB_OFF);
}

// ---------- the buttons "Share with friends" / "Get from friends" (5 minutes rest each) ----------
const waitOf = async (ctx, key) => Math.max(0, Math.trunc(SYNC_PAUSE - (nowS(ctx) - Number(await getS(ctx.G, key, 0) || 0))));
export const shareWait = ctx => waitOf(ctx, "share_last");
export const fetchWait = ctx => waitOf(ctx, "fetch_last");

export async function shareNow(ctx) {
  if (!(await enabled(ctx))) return { ok: false, wait: 0, off: true };
  const wait = await shareWait(ctx);
  if (wait > 0) return { ok: false, wait };
  if (!Object.keys(await R.okFriends(ctx)).length) return { ok: false, wait: 0, noFriends: true };
  await putS(ctx.G, "share_last", nowS(ctx));
  return { ok: await sendLists(ctx), wait: SYNC_PAUSE };
}

export async function fetchNow(ctx) {
  if (!(await enabled(ctx))) return { ok: false, wait: 0, off: true };
  const wait = await fetchWait(ctx);
  if (wait > 0) return { ok: false, wait };
  await putS(ctx.G, "fetch_last", nowS(ctx));
  let events = [];
  try { events = await R.poll({ G: ctx.G, net: ctx.net, storeOf: ctx.storeOf, names: ctx.names || null }); }
  catch (e) { changed({ error: e?.kind || "other", message: e?.message }); }
  for (const [code, f] of Object.entries(await R.okFriends(ctx))) {
    // their decks of every game (the copy needs no card pack – it is read when a deck opens)
    for (const k of Object.keys(f.boards || {}).filter(k => k.endsWith(`/${R.BOARD_DECKS}`))) {
      try { await R.decksIn({ G: ctx.G, net: ctx.net, storeOf: ctx.storeOf }, code, k.slice(0, k.indexOf("/"))); }
      catch (e) { if (await R.healGone(ctx, code, e)) break; /* else: next time */ }
    }
    if (!(`${ctx.game}/${R.BOARD_LISTS}` in ((await R.okFriends(ctx))[code]?.boards || {}))) continue;
    try { await R.fetchBoard({ G: ctx.G, net: ctx.net, storeOf: ctx.storeOf, names: ctx.names || null }, code, ctx.game); }
    catch (e) { await R.healGone(ctx, code, e); /* else: that friend, next time */ }
  }
  changed("fetched");
  return { ok: true, wait: SYNC_PAUSE, events };
}

// ---------- the page ----------
export async function setFriend(ctx, code, on) {
  await shareFriend(ctx, code, on);
  changed("friend");
  return on ? "" : plain(ctx).tr("We ask your friend's app to delete your shared data; they get no new data.");
}

export async function setItem(ctx, kind, key, game, on) {
  const G = ctx.G;
  if (kind === "library") {
    await putS(G, "share_library", !!on);
    await putS(G, "share_library_confirmed", true);   // a choice under the new rules: no card afterwards
    await G.del?.("settings", "share_library_paused");
    await G.del?.("settings", "share_library_auto");   // touched: no longer a first install's default (orbit.libraryJoin)
    if (on) await sendLists(ctx); else await libraryOff(ctx);
  } else if (kind === "wish" || kind === "have") {
    const { trade } = await gameData(ctx, ctx.game);
    trade.setShared(kind, key, !!on);
    await trade.save();
    await sendLists(ctx);   // nothing left: withdraws
  } else if (kind === "binder") {
    if (on && (!(await enabled(ctx)) || !Object.keys(await R.okFriends(ctx)).length)) return false;
    const bs = await Binders.load(ctx.storeOf(game));
    const b = bs.get(key);
    if (!b) return false;
    b.shared = !!on;
    bs.put(b);
    await bs.save();
    if (on) await sharePut(ctx, game, b); else await shareWithdraw(ctx, game, key);
  } else if (kind === "deck") {   // the chip by the deck's name (one place); only in Full Orbit
    if (on && !(await enabled(ctx))) return false;
    const store = ctx.storeOf(game), d = (await Decks.load(store)).find(x => x.id === key);
    if (!d) return false;
    if (on) d.shared = true; else delete d.shared;
    await Decks.save(store, d);
    if (game === ctx.game) await sendDecks(ctx, true);
  }
  changed("item");
  return true;
}

// the (c′) card – once, never asked again; "Stop sharing" works at once, in every game
export async function answer(ctx, keep) {
  const G = ctx.G;
  await putS(G, "share_library_confirmed", true);
  await G.del?.("settings", "share_library_auto");   // answered: a choice (orbit.libraryJoin)
  const held = await getS(G, "share_library_paused");
  await G.del?.("settings", "share_library_paused");
  if (!keep) {
    await putS(G, "share_library", false);
    await libraryOff(ctx);
  } else if (held) {
    await sendLists(ctx);
  }
  changed("answer");
}

const thingItems = (T, nLists, nBinders, nDecks = 0) => [
  ...(nLists ? [nLists === 1 ? T.tr("1 list") : T.t("sh_lists", { n: nLists })] : []),
  ...(nBinders ? [nBinders === 1 ? T.tr("1 binder") : T.t("sh_binders", { n: nBinders })] : []),
  ...(nDecks ? [nDecks === 1 ? T.t("ds_n_decks1") : T.t("ds_n_decks", { n: nDecks })] : []),
];
const things = (T, nLists, nBinders, nDecks = 0) => thingItems(T, nLists, nBinders, nDecks).join(T.tr(" and "));

// z8 (Oliver/legal 16.12.2026): what a NEW friend gets – the line in a request row and under the ID field, with the
// switch, before anything goes out (desktop qshared.pair_what / pair_line). Same source as the parcel: the library
// only when its switch is on. Name and card back always (part of the request), named first (legal's wording 16.12.).
export async function pairWhat(ctx) {
  const T = plain(ctx);
  const c = await contents(ctx);
  let nDecks = 0;
  for (const g of gamesOf(ctx)) for (const d of await Decks.load(ctx.storeOf(g)).catch(() => [])) if (d?.shared) nDecks++;
  const parts = [T.tr("your name"), T.tr("your card back"), ...(c.library ? [T.tr("your library (cards, counts)")] : []),
    ...thingItems(T, c.lists.length, c.binders.length, nDecks)];
  return parts.slice(0, -1).join(", ") + T.tr(" and ") + parts.at(-1);
}
export async function pairLine(ctx, name, on) {
  const T = plain(ctx);
  if (!on) return name ? T.tr("{name} only sees your name and your card back.", { name }) : T.tr("They only see your name and your card back.");
  const what = await pairWhat(ctx);
  return name ? T.tr("You share with {name}: {what}.", { name, what }) : T.tr("If the person accepts, you share: {what}.", { what });
}

// the whole page as one object (qshared.overview) – items carry "count" (cards in it; binders: filled pockets)
export async function overview(ctx) {
  const T = plain(ctx), G = ctx.G;
  const full = await enabled(ctx);
  const ok = full ? await R.okFriends(ctx) : {};
  const codes = new Set(full ? await R.shareCodes(ctx) : []);
  const data = await gameData(ctx, ctx.game);
  const c = await contents(ctx, data);
  const listName = x => (x.id === MAIN_WISH || x.id === MAIN_HAVE ? T.tr(x.name) : x.name);
  // the shared decks (deck sharing 04.12.2026): every game's, each with its own chip by the deck's name – here only shown
  const sharedDecks = [];
  for (const g of gamesOf(ctx)) for (const d of await Decks.load(ctx.storeOf(g)).catch(() => [])) if (d?.shared) sharedDecks.push([g, d]);
  sharedDecks.sort((x, y) => (x[0] !== ctx.game) - (y[0] !== ctx.game) || String(x[1].name || "").localeCompare(String(y[1].name || "")));
  const shared = [...(c.library ? [T.tr("Library")] : []), ...c.lists.map(([, x]) => listName(x)),
                  ...c.binders.map(([, b]) => `${T.tr("Binder")} „${b.name || ""}“`),
                  ...sharedDecks.map(([, d]) => T.t("ds_deck", { name: d.name || "" }))];
  const friends = Object.entries(ok).sort((a, b) => String(a[1].name || "").toLowerCase().localeCompare(String(b[1].name || "").toLowerCase()))
    .map(([code, f]) => {
      const on = codes.has(code);
      return { code, name: f.name || R.pretty(code), on,
               chips: [{ text: T.tr("Name + card back"), on: true }, ...shared.map(text => ({ text, on }))] };
    });
  const nOn = friends.filter(f => f.on).length;
  const cur = ctx.game, nick = g => GAME_NICK[g] || g;
  const items = [{ kind: "library", key: "library", game: cur, on: c.library, name: T.tr("Library"),
                   sub: T.tr("all cards and counts · per game, while it is open"),
                   count: data.coll.items.reduce((s, it) => s + Math.trunc(Number(it.count ?? 1) || 0), 0) }];
  for (const kind of ["wish", "have"]) {
    for (const x of data.trade.lists(kind) || []) {
      if (x.example) continue;
      const count = kind === "wish"
        ? data.trade.wishes([x.id]).reduce((s, w) => s + Math.trunc(Number(w.count ?? 1) || 0), 0)
        : data.trade.haveItems(data.coll.items, [x.id]).reduce((s, [, n]) => s + n, 0);
      items.push({ kind, key: x.id, game: cur, on: !!x.shared, name: listName(x),
                   sub: nick(cur) + " · " + T.tr(kind === "wish" ? "Wishlist" : "Trade list"), count });
    }
  }
  for (const g of gamesOf(ctx)) {
    for (const b of (await Binders.load(ctx.storeOf(g))).list()) {
      items.push({ kind: "binder", key: b.id, game: g, on: !!b.shared, name: `${T.tr("Binder")} „${b.name || ""}“`, sub: nick(g),
                   count: (b.slots || []).filter(Boolean).length });
    }
  }
  // a shared deck: no switch here (one place – the chip by the deck's name); › opens the deck (its own game only: the page shows one game)
  for (const [g, d] of sharedDecks)
    items.push({ kind: "deck", key: d.id, game: g, on: true, name: T.t("ds_deck", { name: d.name || "" }), sub: nick(g), count: null,
                 href: g === cur ? `#/decks/${encodeURIComponent(d.id)}` : "" });
  const paused = await getS(G, "share_library_paused"), confirmed = await getS(G, "share_library_confirmed");
  let card = null;
  if (paused && !confirmed) {
    card = { text: T.tr("Before this update you had chosen to share your whole library with your friends. It is paused now – do you want to share it again?"),
             small: T.tr("Only friends you switch on below get it. You can change it any time here."),
             keep: T.tr("Share again"), stop: T.tr("Don't share") };
  } else if (c.library && nOn && !confirmed) {
    const line = nOn === 1 ? T.tr("You share your whole library with 1 friend (all cards and counts).") : T.t("sh_lib_n", { n: nOn });
    card = { text: line + " " + T.tr("Do you want to keep doing that?"), small: T.tr("You can change it any time here."),
             keep: T.tr("Keep sharing"), stop: T.tr("Stop sharing") };
  }
  let also = "";
  if (card && (c.lists.length || c.binders.length || sharedDecks.length)) {
    const what = things(T, c.lists.length, c.binders.length, sharedDecks.length);
    also = nOn === 1 ? T.t("sh_also_one", { what }) : T.t("sh_also_n", { what, n: nOn });
  }
  const used = full ? await R.slotsUsed(ctx) : 0;
  const slots = used >= R.MAX_SLOTS - 2 ? T.t("sh_slots", { used, max: R.MAX_SLOTS }) : "";
  const empty = friends.length ? "" : full ? T.tr("No friends yet – add a friend by ID in the friends menu.")
    : T.tr("Friends only exist in Full Orbit – until then you share nothing.");
  return { full, friends, items, card: card || {}, also, slots, empty,
           profile: T.tr("Name and card back – part of the friendship, every friend sees them"),
           others: T.tr("You switch lists of other games while that game is open.") };
}
