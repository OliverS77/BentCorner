// Friends through the Bent°Corner mailbox – the web faces (library, lead 07.11.2026) on ports' logic/relay.js, like the
// desktop's FriendsMenu.qml + net/relay_ctl.py: your ID, "Add friend" (an ID → request), received requests (Accept ·
// Decline), sent ones (Withdraw request); the mailbox is fetched app-wide and what came in is told in a quiet toast
// (the desktop's sentences). Only where it's built in (logic/buildflags.js RELAY – off in web-all, so nothing here ever
// speaks to a server there) and only in Full Orbit (orbit.friendsShown).
// Pace (docs/SERVER-REGELN.md, the desktop's RELAY_EVERY/RELAY_FAST): logic/synctakt.js – every 3 min while visible,
// every 15 min after 30 min without a touch, never while hidden; after an own action every 20 s for 5 min.
import { t, tr, esc } from "../i18n.js";
import * as Flags from "../logic/buildflags.js";
import * as orbit from "../logic/orbit.js";

export const FAST_FOR = 5 * 60_000;
export const AUTO_LISTS = 5 * 60_000;   // shared lists: the changes go out at most this often (desktop LISTS_EVERY)
let ctx = null, takt = null, fastUntil = 0, wired = false, lastAuto = 0;
const ui = { add: false, err: "", busy: false, moveNote: "", addShare: true };   // addShare: z8, the switch under the ID field
// a friend has moved (rekey, PAIRING §3 – legal's wording 07.11.2026, the desktop's FriendsMenu)
const MOVED = "{name} has moved (new device or set up again). Only accept if you're sure it comes from {name} – ask them if in doubt.";
const NO_OLD = "Declined. Sharing with {name} stays at the old address.";
const NO_GONE = "Declined. You'll only share with {name} again once you connect anew.";
const lib = () => import("../logic/relay.js");
// the identity is made once: the ID on screen and the first fetch must not each make their own (07.11., found in the
// two-browser run – the shown ID wasn't the registered one)
let made = null;
const myCode = async () => { const R = await lib(); made ||= R.myCode({ G: G() }); return made; };
const G = () => ctx.store.global;

export const relayBuilt = () => Flags.RELAY === true;
export function init(c) { if (!ctx) ctx = c; }   // the pages call it too (the app's boot may come later)

// the partner's mailbox address when they are a friend there (Full Orbit, built in) – else null: the image
export async function mailCode(pid) {
  if (!pid || !(await relayOn())) return null;
  return (await lib()).friendOfProfile({ G: G() }, pid).catch(() => null);
}
export async function relayOn(c = ctx) {
  if (!relayBuilt() || !c) return false;
  return orbit.friendsShown(await c.store.global.get("settings", "orbit").catch(() => null));
}

// the stores the mailbox writes friends' lists into: one per game ("all games" for removing a friend everywhere)
// (gamedata.js and backs.js only when needed – they want the browser)
export async function storesOf(c = ctx) {
  const Games = await import("../gamedata.js");
  const f = g => c.store.forGame(g);
  f.games = () => Games.list().filter(g => g.status === "ready").map(g => g.key);
  return f;
}

// RelayError.kind -> the desktop's sentence (403 says nothing – legal 06.11.)
export function errText(e) {
  const k = e?.kind || "other";
  return k === "unknown" ? tr("The server doesn't know this ID – has your friend turned on the exchange yet?")
    : k === "self" ? tr("That's your own ID.")
    : k === "invalid" ? tr("That's not a valid ID (16 characters, e.g. 7F3A-21C9-0B44-E1D2).")
    : k === "net" ? tr("No connection – try again later.")
    : tr("Error {n}", { n: e?.status || "–" });
}

// ---------- the block at the top of the friends rail ----------
export async function requestsHtml() {
  if (!(await relayOn())) return "";
  const R = await lib(), { backThumb } = await import("../logic/backs.js");
  const code = await myCode().catch(() => ""), fs = await R.friends({ G: G() });
  const inc = fs.filter(f => f.status === "in"), out = fs.filter(f => f.status === "out");
  const moved = fs.filter(f => f.status === "ok" && f.moved);
  const ava = f => `<span class="tr-ava tr-back" aria-hidden="true">${backThumb(R.shownBack(f), 44)}</span>`;
  let h = `<div class="rl">` +
    `<div class="rl-me"><small>${esc(tr("Your ID"))}</small><b class="rl-code">${esc(R.pretty(code))}</b></div>` +
    `<div class="tr-fkeys"><button type="button" class="key" data-rl="copy">${esc(tr("Copy"))}</button>` +
    `<button type="button" class="key${ui.add ? " on" : ""}" data-rl="add" aria-expanded="${ui.add}">${esc(tr("Add friend"))}</button></div>`;
  if (ui.add)
    h += `<div class="rl-add"><input class="search rl-in" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" ` +
      `enterkeyhint="send" maxlength="24" value="${esc(ui.draft || "")}" placeholder="${esc(tr("ID, e.g. 7F3A-21C9-0B44-E1D2"))}" aria-label="${esc(tr("Add friend"))}">` +
      `<p class="why">${esc(tr("Whoever gets your request sees your name and your card back."))}</p>` +
      await shareRow("", ui.addShare, `data-rl="add-share"`) +
      (ui.err ? `<p class="tr-imp bad" role="status">${esc(ui.err)}</p>` : "") +
      `<div class="tr-fkeys"><button type="button" class="key" data-rl="add-cancel">${esc(tr("Cancel"))}</button>` +
      `<button type="button" class="key on" data-rl="add-ok"${ui.busy ? " disabled" : ""}>${esc(ui.busy ? tr("Sending …") : tr("OK"))}</button></div></div>`;
  // moved: the line and two keys that look the same – nothing preselected
  for (const f of moved)
    h += `<div class="rl-move"><p class="rl-move-t">${esc(tr(MOVED, { name: f.name || R.pretty(f.code) }))}</p>` +
      `<div class="tr-fkeys rl-keys2"><button type="button" class="key" data-rl="move-yes" data-code="${esc(f.code)}">${esc(tr("Accept"))}</button>` +
      `<button type="button" class="key" data-rl="move-no" data-code="${esc(f.code)}">${esc(tr("Decline"))}</button></div></div>`;
  if (ui.moveNote) h += `<p class="why" role="status">${esc(ui.moveNote)}</p>`;
  const reqShare = f => shareRow(f.name || R.pretty(f.code), R.pendingShare(f), `data-rl="req-share" data-code="${esc(f.code)}"`);
  for (const f of inc)
    h += `<div class="rl-req">${ava(f)}<span class="rl-who"><b>${esc(f.name || R.pretty(f.code))}</b><small>${esc(tr("wants to be your friend"))}</small></span>` +
      await reqShare(f) +
      `<div class="tr-fkeys"><button type="button" class="key" data-rl="accept" data-code="${esc(f.code)}">${esc(tr("Accept"))}</button>` +
      `<button type="button" class="key" data-rl="decline" data-code="${esc(f.code)}">${esc(tr("Decline"))}</button></div></div>`;
  if (out.length) {
    h += `<p class="rl-head">${esc(tr("SENT REQUESTS"))}</p>`;
    for (const f of out)
      h += `<div class="rl-req">${ava(f)}<span class="rl-who"><b>${esc(f.name || R.pretty(f.code))}</b><small>${esc(tr("waiting for an answer"))}</small></span>` +
        `<div class="tr-fkeys"><button type="button" class="key" data-rl="withdraw" data-code="${esc(f.code)}">${esc(tr("Withdraw request"))}</button></div>` +
        await reqShare(f) + `</div>`;
  }
  return h + `</div>`;
}

// z8 (Oliver/legal 16.12.2026): what a new friend gets, with a plain switch – in every request row and under the ID
// field, before anything goes out (no pop-up, no highlighted „Yes“; desktop FriendRequests.qml ShareLine)
async function shareRow(name, on, attrs) {
  let line = "";
  try { line = await (await import("../logic/sharing.js")).pairLine(await shareCtx(), name, on); }
  catch (e) { console.info("relay: share line", e?.kind || e); }
  return `<div class="rl-share"><p class="why">${esc(line)}</p>` +
    `<label class="rl-share-sw"><button type="button" class="sh-sw${on ? " on" : ""}" role="switch" aria-checked="${on}" ` +
    `title="${esc(tr("Gets everything you share – or nothing but your name and card back"))}" ${attrs}><i aria-hidden="true"></i></button>` +
    `<span>${esc(tr("Share"))}</span></label></div>`;
}

export function wireRequests(root, redraw) {
  const on = (k, fn) => { for (const b of root.querySelectorAll(`[data-rl="${k}"]`)) b.addEventListener("click", () => fn(b)); };
  const net = async () => (await lib()).relayClient();
  on("copy", async () => {
    const R = await lib(), code = R.pretty(await myCode());
    try { await navigator.clipboard.writeText(code); ctx.ui.toast(tr("ID copied")); } catch (e) { /* no clipboard: the ID is on screen */ }
  });
  on("add", () => { ui.add = !ui.add; ui.err = ""; ui.draft = ""; redraw(); });
  on("add-cancel", () => { ui.add = false; ui.err = ""; ui.draft = ""; redraw(); });
  const input = root.querySelector(".rl-in");
  const send = async () => {
    if (ui.busy) return;
    const R = await lib(), code = R.norm(input?.value);
    if (!code) { ui.err = tr("That doesn't look like an ID (e.g. 7F3A-21C9-0B44-E1D2)."); redraw(); return; }
    ui.busy = true; ui.err = ""; redraw();
    try {
      await R.request({ G: G(), net: await net(), code, share: ui.addShare });
      ui.add = false; ui.addShare = true; ui.draft = "";   // the next request starts on again
      ctx.ui.toast(tr("Request sent – once your friend accepts, you'll exchange lists."));
      fast();
    } catch (e) { ui.err = tr("Request not sent: {err}", { err: errText(e) }); }
    finally { ui.busy = false; redraw(); }
  };
  on("add-ok", send);
  input?.addEventListener("keydown", e => { if (e.key === "Enter") send(); });
  input?.focus();
  const answer = accept => async b => {
    const R = await lib();
    let res = null;
    try { res = await R.answer({ G: G(), net: await net(), code: b.dataset.code, accept, storeOf: await storesOf() }); fast(); }
    catch (e) { ctx.ui.toast(tr("Answer not sent: {err}", { err: errText(e) })); }
    if (res?.shared) await newFriend();   // z8: switched on in the row – everything I share, with a new key
    redraw();
  };
  // z8: the switch in a request row / under the ID field – nothing goes out yet
  on("req-share", async b => { await (await lib()).setPendingShare({ G: G(), code: b.dataset.code, on: b.getAttribute("aria-checked") !== "true" }); redraw(); });
  on("add-share", () => { ui.addShare = !ui.addShare; ui.draft = input?.value || ""; redraw(); });   // the typed ID stays
  // a friend has moved: accept = their entry moves along, then my shared things go out with a new key to the new
  // address (sharing.rekey – ports); decline = legal's line, depending on whether the old address is gone
  const move = accept => async b => {
    const R = await lib(), code = b.dataset.code;
    const f = (await R.friends({ G: G() })).find(x => x.code === code) || {};
    const name = f.name || R.pretty(code), gone = !!f.moved?.old_gone;
    await R.answerMove({ G: G(), code, accept });
    ui.moveNote = accept ? "" : tr(gone ? NO_GONE : NO_OLD, { name });
    if (accept) {
      try {
        const SH = await import("../logic/sharing.js");
        await SH.rekey(await shareCtx());   // with cardRow: the decks post gets the new key too
      } catch (e) { console.warn("relay: rekey after a move", e); }
    }
    redraw();
  };
  on("move-yes", move(true));
  on("move-no", move(false));
  on("accept", answer(true));
  on("decline", answer(false));
  on("withdraw", async b => { await (await lib()).remove({ G: G(), code: b.dataset.code, storeOf: await storesOf() }); redraw(); });
}

// friends on the mailbox who share nothing with you yet: in the rail too (the desktop lists every friend), without lists
export async function bareFriends(have) {
  if (!(await relayOn())) return [];
  const R = await lib();
  return (await R.friends({ G: G() })).filter(f => f.status === "ok" && f.pid && !have.has(f.pid))
    .map(f => ({ id: f.pid, name: f.name || R.pretty(f.code), back: R.shownBack(f), code: f.code, source: "relay", bare: true,
                 games: [], cards: [], wants: [] }));
}

// report a mailbox friend (the desktop's relay_report): what is seen of them goes along – name, card back (its picture
// 240 px high as plain base64, the desktop's back_pixmap(240)), the titles of what they shared; -> the report's id
// block: „Block right away“ – blocked on this device BEFORE the report goes out, so it holds even if sending fails (legal 30.11.)
export async function reportFriend(pid, reason, note, code = "", block = false) {
  const R = await lib();
  code = code || await R.friendOfProfile({ G: G() }, pid);
  if (!code) throw new R.RelayError("other", "unknown ID");
  const { backCanvas } = await import("../logic/backs.js");
  const png = async back => backCanvas(back, 240, 1).toDataURL("image/png").split(",")[1] || "";
  const storeOf = block ? await storesOf() : null;
  const plan = block ? await R.cutOffPlan({ G: G() }, code) : null;
  if (block) await (await import("../logic/sharing.js")).markCut(G());   // before anything is sent: what they could read
  const id = (await R.reportAndBlock({ G: G(), net: R.relayClient(), storeOf }, code, reason, note, { png, block })).id;
  if (plan) afterCut(plan);   // in the background: the page lets go of them at once
  return id;
}

// removed or blocked: they are asked to delete what they had of mine, the rest gets a new key (relay.cutOffPlan);
// without a connection the "gone" waits (goneRetry at the next start / when online)
async function afterCut(plan) {
  try {
    const R = await lib(), SH = await import("../logic/sharing.js"), c = await shareCtx();
    await R.cutOff({ G: c.G, net: c.net }, plan).catch(e => console.info("relay: gone", e?.kind));
    await SH.recut(c);   // new key; what can't be posted anew comes off – not through: every round again (markCut)
  } catch (e) { console.warn("relay: after removing a friend", e); }
}

// z8: new friends switched on at pairing – what I share goes out anew (sharing.newFriend)
async function newFriend() {
  try { await (await import("../logic/sharing.js")).newFriend(await shareCtx()); }
  catch (e) { console.warn("relay: sharing with a new friend", e); }
}

// what sharing.js needs to post anew – with the shared decks' set + number (sendDecks)
async function shareCtx() {
  const R = await lib(), I = await import("../i18n.js"), storeOf = await storesOf();
  return { G: G(), net: R.relayClient(), storeOf, game: ctx.game.key, games: storeOf.games(), tr: I.tr, t: I.t,
           cardRow: sid => ctx.cards?.get?.(sid + "_0") || ctx.cards?.get?.(sid) || null };
}

// remove / block a mailbox friend (the friend's lists go in every game) – pid: their profile ID
export async function dropFriend(pid, block, code = "") {
  const R = await lib();
  code = code || await R.friendOfProfile({ G: G() }, pid);
  if (!code) return false;
  const plan = await R.cutOffPlan({ G: G() }, code);
  await (await import("../logic/sharing.js")).markCut(G());   // before anything is sent: what they could read
  if (block) await R.block({ G: G(), net: R.relayClient(), code, storeOf: await storesOf() });
  else await R.remove({ G: G(), code, storeOf: await storesOf() });
  afterCut(plan);   // in the background: the page lets go of them at once
  return true;
}

// ---------- fetching the mailbox app-wide ----------
export function fast() {
  fastUntil = Date.now() + FAST_FOR;
  takt?.changed();
  import("../logic/pollrun.js").then(m => m.burst()).catch(() => {});   // and the minute question every 20 s for 5 min
}
export function pollNow() { takt?.kick(); }   // right away (logic/pollrun.js when parcels wait; tests)
// logic/pollrun.js answers every minute: no own steps; the shared lists' changes still go out every 5 min (autoDue)
let quietNow = false;
export function quiet(q) { quietNow = !!q; takt?.quiet(quietNow); }
export const autoDue = () => Date.now() - lastAuto >= AUTO_LISTS;

export async function boot(c) {
  ctx = c;
  if (!relayBuilt() || takt) return;
  const { Takt } = await import("../logic/synctakt.js");
  takt = new Takt(run);
  if (!wired) {
    wired = true;
    document.addEventListener("visibilitychange", () => takt?.show(document.visibilityState === "visible"));
    for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => takt?.touch(), { passive: true });
    // leaving Full Orbit takes what I shared off the server (sharing.leftOrbit); without a connection: when it is back
    addEventListener("bc-orbit", () => { leaveCheck(); });
    addEventListener("online", () => { leaveCheck(); });
  }
  takt.quiet(quietNow);
  takt.show(document.visibilityState !== "hidden");
  takt.start();
  leaveCheck(ctx, { start: true });   // every start: left before (offline, a reload in the middle, an older web) – done now
}

// below Full Orbit with something still posted: withdraw it (never beside an ID switch – idlock S7)
export async function leaveCheck(c = ctx, { start = false } = {}) {
  if (!relayBuilt() || !c) return null;
  try {
    const [SH, R, L] = await Promise.all([import("../logic/sharing.js"), lib(), import("../logic/idlock.js")]);
    return await L.job(() => SH.leftOrbit({ G: c.store.global, net: R.relayClient() }, { start }));
  } catch (e) { console.info("relay: leaving", e?.kind || e); return null; }
}

async function run() {
  if (!(await relayOn())) return null;
  const R = await lib();
  await myCode();   // the identity first – never a second one made beside the shown one
  let events = [];
  try { events = await R.poll({ G: G(), net: R.relayClient(), storeOf: await storesOf() }); }
  finally { if (Date.now() < fastUntil) takt?.changed(); }
  for (const ev of events) await tell(ev);
  if (events.some(ev => ev.kind === "friend_ok" && ev.share)) await newFriend();   // z8: they accepted, switch was on
  // what I share: changes out every 5 minutes, the full state once a day (sharing.autoLists – desktop relay_auto_lists)
  if (Date.now() - lastAuto >= AUTO_LISTS) {
    lastAuto = Date.now();
    try {
      const SH = await import("../logic/sharing.js"), I = await import("../i18n.js"), storeOf = await storesOf();
      // once after this update: everything posted gets a new key (legal 04.12.2026 – removed friends of before)
      await SH.rekeyOnce(await shareCtx()).catch(e => console.info("relay: new keys", e?.kind || e));
      await SH.recut(await shareCtx()).catch(e => console.info("relay: recut", e?.kind || e));   // a removal not through yet
      await SH.autoLists(await shareCtx());   // with the shared decks' set + number (cardRow)
    } catch (e) { console.warn("relay: lists", e); }
    // friends whose address is gone (lead/legal 05.12.2026): at the first round after opening, then once a day
    try { await (await import("../logic/sharing.js")).goneDaily(await shareCtx()); } catch (e) { console.info("relay: gone check", e?.kind || e); }
  }
  if (events.length) dispatchEvent(new CustomEvent("bc-relay", { detail: events.length }));
  return null;
}

// a friend's lists came in -> the line, "" when nothing is new for the eye (desktop relay_ctl._relay_news): the old direct
// parcel ("list") and what was fetched from their board – "board_key" for the lists, a "list_delta" that needed the whole
// state. An applied delta carries no change and stays quiet (as the desktop). ports 21.11.2026: the board's lists said
// nothing in the web – found in the two-browser run friends-e2e-share.
export function listNews(ev) {
  if (!(ev?.kind === "list" || ev?.kind === "list_delta" || (ev?.kind === "board_key" && ev.slot === "lists"))) return "";
  const name = ev.name || "?";
  return ev.change === "library" ? tr("{name} is sharing their collection with you – see Orbit", { name })
    : ev.change === "lists" ? tr("New lists from {name}", { name }) : "";
}

// what came in -> one quiet line each (net/relay_ctl.py relay_done)
async function tell(ev) {
  const name = ev.name || "?", Games = await import("../gamedata.js");
  const say = s => s && ctx.ui.toast(s);
  if (ev.kind === "friend") say(tr("Friend request from {name} – see Orbit", { name }));
  else if (ev.kind === "friend_ok") say(tr("{name} accepted your request", { name }));
  else if (ev.kind === "friend_no") say(tr("{name} declined", { name }));
  else if (listNews(ev)) say(listNews(ev));
  else if (ev.kind === "board_key" && String(ev.slot || "").startsWith("binder-")) say(tr("{name} posted a binder for you – see Orbit", { name }));
  // the sharing ended (legal 04.12.2026: two neutral sentences instead of „their lists“ put in; decks: no line – DECKS
  // says „Isn't sharing a deck with you right now.“, PC = web)
  else if (ev.kind === "board_gone" && ev.slot !== "decks")
    say(t(String(ev.slot || "").startsWith("binder-") ? "rl_gone_binder" : "rl_gone_lists", { name, game: Games.game(ev.game)?.name || ev.game || "" }));
  else if (ev.kind === "ticket") {
    const O = await import("../logic/offers.js"), T = await import("../logic/ticket.js"), F = await import("../logic/friends.js");
    const myId = F.profile(await G().get(F.COLL, "profile").catch(() => null))?.id;
    const filed = myId ? await O.fromMailbox(G(), ev.ticket, myId, T.side) : null;
    if (filed === "received") say(t("orb_offer_in", { name }));   // the new place: Orbit → Friends (29.11.2026; was the desktop text with "Lists & Orbit")
    else if (filed === "closing") say(tr("{name} accepted – book it under Trade offers", { name }));
  } else if (ev.kind === "ticket_gone") {
    const O = await import("../logic/offers.js");
    if (await O.goneFromMailbox(G(), ev.x, ev.pid, ev.why))
      say(ev.why === "declined" ? tr("{name} declined.", { name }) : tr("{name} withdrew the offer.", { name }));
  }
}
