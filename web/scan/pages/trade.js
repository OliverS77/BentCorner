// Bent°Corner Web – Orbit (nav "trade"; desktop TradePage/qtrade.py, Oliver 2026-10-29: the Trade page is "Orbit").
// Part 1 (ports, lead 02.11.2026): the Orbit line at the top (where your data travels now, "Change ›" → the levels under
// Profile), the folders Wishlists · Trade lists · Own lists as a segment, their lists as tiles – a tap opens the list in
// the library (lib-lists.js openList), "+ New list" turns into a name field like the desktop's tile. Friends, offers,
// binders follow with their parts (hidden until then, never "soon"). Price alerts: a folder of Lists (pages/trade-alerts.js).
// F1 (ports 02.11.2026): friends from files above the folders – strip, import, your trade file (pages/trade-friends.js).
// The lists' data comes from lib-lists.js (listsOverview / onLists, library) – this page only shows and creates.
// Several games (qtrade_lists.listGames / newListFull, lead 03.11.): the new list's tile has the games you keep data for
// (the open one first; one game = no choice) – a list for another game lands in that game's store without switching,
// a grey line under the tiles says where it waits (the desktop's toast, inline here).
import { homeHtml } from "../logic/tradehome.js";
import { t, tr, esc, money, addShared, addTexts, getLang } from "../i18n.js";
import shared from "../i18n/shared.js";
import * as orbit from "../logic/orbit.js";
import { veilHtml, FRIENDS_NOTE, TRADE_NOTE } from "../veil.js";
import * as LO from "../logic/listops.js";
import { listsOverview, onLists, openList, cardsText } from "../lib-lists.js";
import { initFriends, friendsHtml, friendPageHtml, wireFriends, reset as resetFriends, pickFriend } from "./trade-friends.js";
import { editOffer } from "./trade-swap.js";
import { initOffers, offersHtml, wireOffers, openCount, resetOffers } from "./trade-offers.js";
import { initShared, sharedHtml, wireShared, sharedCount, resetShared } from "./trade-shared.js";   // „Shared with friends“ (lead 07.11.)
// Lists, folder "Price alerts" (BACKLOG, Oliver 29.11.2026: like the PC's lists side bar) – web-preisalarme 16.12.2026
import { initAlerts, alertsHtml, wireAlerts, resetAlerts, boxCount, checkSoon } from "./trade-alerts.js";
import * as Games from "../gamedata.js";
import { counts } from "../store.js";
import { sideScroll } from "../ui.js";
// Lists, folder "Binders" (Oliver 29.11.2026, like the PC's lists side bar): the profile's binder grid, its texts and styles
import { initBinders, bindersHtml, wireBinders, listenBinders, stopBinders } from "./profile-binders.js";
import { binderTiles } from "../lib-binders.js";
import profileTexts from "../i18n/profile.js";

addShared(shared);

// qtrade.FOLDERS (the three list folders; offers, alarms, binders come later) – the desktop's texts
const FOLDERS = {
  wish: "What you're looking for – friends see it if you send it.",
  have: "Cards from your collection you'd give away.",
  custom: "For everything else – binders, ideas, cards for a project. Just for you, friends don't see them.",
};
// system/orbit.describe: one quiet line for the top of the page
const REST = { core: "prices and friends off", near: "prices and alerts on, friends off", full: "prices, alerts and friends on" };
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="f" cx="12" cy="12" r="3.5"/>' +
  '<path d="M20.19 10.63A8.3 8.3 0 1 1 13.37 3.81"/><circle class="f" cx="17.87" cy="6.13" r="2.2"/></svg>';   // = shell.js ICON.trade

// PLACEHOLDER (Oliver 29.11.2026, live round): this module now draws TWO pages – "lists" (#/trade, the nav's "Lists":
// wishlists · trade lists · own lists) and "orbit" (#/orbit, the Orbit key top right: the Orbit line, the online
// backup, friends, a friend's page, Trade offers · Shared with friends). Until Oliver decides via Gordon how it ends up.
// the folders' pictograms on the Lists home (Oliver 29.11.2026: "the icons of the normal app") – NavIcon.qml star ·
// trade · bookmark · binder · bell, its 22 px canvas centred on the 24 grid
const BOX_ICON = {
  wish: '<path d="M12 4.5L14 9.75L19.6 10.03L15.23 13.55L16.7 18.97L12 15.9L7.3 18.97L8.77 13.55L4.4 10.03L10 9.75z"/>',
  have: '<path d="M4 8.5h15M15.5 5l3.5 3.5-3.5 3.5M20 15.5H5M8.5 12l-3.5 3.5 3.5 3.5"/>',
  custom: '<path d="M7 4h10v16l-5-4.5L7 20z"/>',
  binders: '<rect x="5.5" y="3.5" width="14.5" height="17" rx="2"/><path d="M3.2 7h4.6M3.2 12h4.6M3.2 17h4.6"/><rect x="10.5" y="7.5" width="6.5" height="8.5" rx="1.2" opacity=".7"/>',
  alerts: '<path d="M6 16.5v-5C6 7.5 8.5 5.5 12 5.5s6 2 6 6v5M4 16.5h16M12 5.5v-2"/><circle class="f" cx="12" cy="19.3" r="1.6"/>',
};
let mode = "lists", inited = false;
// Lists (Oliver 29.11.2026): no tab row – the page opens on its folders as boxes (2 per row); a box opens the folder
// (#/trade/<folder>, the back key top left returns); null = the boxes
const folders = { lists: null, orbit: "friends" };
let ctx = null, root = null, adding = false, off = null, rec = null, drawing = 0;
let newGame = null, waiting = "";   // the game picked on "+ New list" (null = the open one); "… is now waiting in …"

// a trade ticket from the scan page's camera brought an offer: Orbit opens on "Trade offers" (the import's toOffers)
export function openOffers() { pickFriend(""); folders.orbit = "friends"; }   // the offers are under "Friends"

const page = (m, key, title, nav) => ({
  key, title, nav,
  back: false,
  async init(c) {
    ctx = c;
    if (inited) return;   // the two pages share this module: its listeners once
    inited = true;
    ctx.store.global.on?.("settings", async () => { rec = await loadOrbit(); if (shown()) draw(); });
    initFriends(ctx, () => { if (shown()) draw(); }, () => { pickFriend(""); folders.orbit = "friends"; if (shown()) draw(); });
    initOffers(ctx);
    initShared(ctx, () => { if (shown()) draw(); });
    initBinders(ctx);
    initAlerts(ctx);
    addTexts(profileTexts);
    if (!document.querySelector('link[data-page="profile"]'))   // the binder tiles' styles (css/profile.css)
      document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="./css/profile.css" data-page="profile">');
  },
  async show(el, r) {
    mode = m;
    root = el;
    if (m === "lists") folders.lists = ["wish", "have", "custom", "alerts", "binders"].includes(r?.path?.[0]) ? r.path[0] : null;
    adding = false; newGame = null; waiting = "";
    resetFriends();
    resetOffers();
    resetShared();
    resetAlerts();
    rec = await loadOrbit();
    off?.();
    off = onLists(() => { if (shown()) draw(); });
    addEventListener("bc-relay", relayed);   // the mailbox brought something (pages/relay-ui.js)
    addEventListener("bc-prices", relayed);   // the day's prices came (price alerts: now, checking)
    if (mode === "lists") listenBinders(() => { if (shown()) draw(); });
    await draw();
  },
  hide() { off?.(); off = null; adding = false; removeEventListener("bc-relay", relayed); removeEventListener("bc-prices", relayed); if (mode === "lists") stopBinders(); },
  onLang() { if (shown()) draw(); },
});
export default page("lists", "trade", "pg_trade", "trade");   // "Lists" (Oliver 29.11.2026; was "Lists & Orbit")
export const orbitPage = page("orbit", "orbit", "pg_orbit", null);   // pages/orbit.js

const shown = () => root?.isConnected && !root.closest("[hidden]");
const relayed = () => { if (shown()) draw(); };

// qtrade_lists.listGames: the games to choose from – only the ones you keep data for (games.mine(key).exists()), the
// open one first; a game that isn't ready in the web (held, off) is not offered
async function listGames() {
  const cur = ctx.game.key;
  const have = await counts().catch(() => ({}));
  const short = g => g.name.split(":")[0];
  return Games.list().filter(g => g.key === cur || (g.status === "ready" && have[g.key]))
    .sort((a, b) => (b.key === cur) - (a.key === cur)).map(g => ({ key: g.key, short: short(g) }));
}

async function loadOrbit() {
  try { return await ctx.store.global.get("settings", "orbit"); } catch (e) { console.warn("orbit:", e); return null; }
}

async function draw() {
  const my = ++drawing;
  const [ov0, fr, nOpen, nShared] = await Promise.all([listsOverview(), friendsHtml(), openCount(), sharedCount()]);
  // the folders of TradePage: your three list kinds, then Trade offers (count = the open ones, qtrade.folders), then
  // Shared with friends (count = friends who get something)
  // Orbit (Oliver 29.11.2026): two tabs – "Friends" (the friends, loading a ticket, the trade offers below) and "Shared by
  // you" (what you share – later binders, lists, decks, the library); no count on "Friends"
  const nBinders = mode === "lists" ? (await binderTiles(ctx).catch(() => [])).length : 0;
  // price alerts (the desktop's folder between the lists and the binders): checked once per new day's prices, the box
  // counts "triggered/all" like the PC's side bar
  if (mode === "lists" && orbit.pricesOn(rec)) await checkSoon(() => draw()).catch(e => console.warn("alarms check:", e));
  const nAlerts = mode === "lists" ? await boxCount().catch(() => "0/0") : "";
  const ov = mode === "lists" ? [...ov0, { kind: "alerts", title: t("tr_alerts"), lists: { length: null }, count: nAlerts },
                                 { kind: "binders", title: t("bnd_title"), lists: { length: nBinders } }] : [{ kind: "friends", title: t("orb_friends"), lists: { length: null } },
              { kind: "shared", title: t("orb_shared"), lists: { length: nShared } }];
  const friendsOn = orbit.friendsShown(rec);   // Web-B (Oliver 06.11.): friends and trade tickets only in Full Orbit
  const page = mode === "orbit" && friendsOn ? await friendPageHtml() : null;   // a friend picked: their tabs (lead 02.11.)
  if (my !== drawing || !root) return;
  const lv = orbit.level(rec);
  const home = mode === "lists" && !folders.lists;
  const sec = ov.find(s => s.kind === folders[mode]) || ov[0];
  const num = n => Number(n).toLocaleString(getLang());
  headFor(home ? null : mode === "lists" ? sec.title : null);
  const tile = x => {
    const value = x.value != null && orbit.pricesOn(rec) ? money(x.value, ctx.prefs.currency) : "";
    const info = [cardsText(x.count), value, x.auto ? tr("automatic") : ""].filter(Boolean).join(" · ");
    return `<button type="button" class="tr-tile" data-lid="${esc(x.id)}"><span class="thumb tr-art" data-art="${esc(x.art || "")}"></span>` +
           `<b>${esc(x.name)}</b><small>${esc(info)}</small></button>`;
  };
  const games = adding ? await listGames() : [];
  if (my !== drawing || !root) return;
  const pickG = newGame || ctx.game.key;
  const add = adding
    ? `<div class="tr-tile tr-new on"><input class="search" type="text" autocomplete="off" spellcheck="false" enterkeyhint="done" maxlength="60" ` +
      `placeholder="${esc(tr("Name of the list:").replace(/:$/, ""))}">` +
      (games.length > 1 ? `<div class="tr-lgames" role="group">${games.map(g =>
        `<button type="button" class="pill sm${g.key === pickG ? " on" : ""}" data-lgame="${g.key}" aria-pressed="${g.key === pickG}">${esc(g.short)}</button>`).join("")}</div>` : "") +
      `<div class="tr-keys"><button type="button" class="key" data-act="cancel">${esc(tr("Cancel"))}</button>` +
      `<button type="button" class="key on" data-act="ok">${esc(tr("Create"))}</button></div></div>`
    : `<button type="button" class="tr-tile tr-new" data-act="new"><span class="tr-plus" aria-hidden="true">+</span><b>${esc(tr("New list"))}</b></button>`;
  if (home) {   // the boxes: your lists' folders, the price alerts, the binders
    root.innerHTML = homeHtml(ov, { icons: BOX_ICON, esc, num });
    for (const b of root.querySelectorAll("[data-open]")) b.addEventListener("click", () => ctx.nav.go("#/trade/" + b.dataset.open));
    return;
  }
  const alerts = mode === "lists" && sec.kind === "alerts" ? await alertsHtml(rec, ov0) : "";
  if (my !== drawing || !root) return;
  root.innerHTML = (mode === "orbit" ?   // the Orbit line, the backup card and the friends: the Orbit page only
    `<a class="tr-orbit" href="#/profile">${ICON}<span>${esc(`${tr(orbit.NAMES[lv])} · ${tr(REST[lv])}`)}</span><b>${esc(tr("Change ›"))}</b></a>` +
    `<div class="tr-backup"></div>` : "") +   // existing users in Full Orbit: the online backup's card (rescue-ui.js)
    (page !== null ? `<div class="tr-friend">${page}</div>` : (
    (mode === "lists" ? "" : `<div class="seg tr-folders" role="group">${ov.map(s =>
      `<button type="button" data-folder="${s.kind}" class="${s.kind === sec.kind ? "on" : ""}" aria-pressed="${s.kind === sec.kind}">` +
      `${esc(s.title)}${s.lists.length == null ? "" : ` <small>${num(s.lists.length)}</small>`}</button>`).join("")}</div>`) +
    // the wishlist outside Full Orbit: no line ("What you're looking for." said nothing new – Oliver 16.11.2026); with
    // friends on the full sentence stays (it says who sees the list)
    (sec.kind === "shared" || sec.kind === "friends" || sec.kind === "binders" || sec.kind === "alerts" || (sec.kind === "wish" && !friendsOn) ? "" : `<p class="why tr-why">${esc(tr(FOLDERS[sec.kind]))}</p>`) +
    // no switch „Missing cards of my decks count as wishes“ any more – only the lists count (Oliver 08.12.2026, A6)
    (sec.kind === "binders" ? `<div class="tr-binders">${await bindersHtml()}</div>` :
     sec.kind === "alerts" ? `<div class="al">${alerts}</div>` :
     sec.kind === "shared" ? (friendsOn ? await sharedHtml() : veilHtml(FRIENDS_NOTE)) :
     sec.kind === "friends" ? `<div class="tr-friends">${friendsOn ? fr : veilHtml(TRADE_NOTE)}</div>` +
       // the trade offers under the friends: a heading, its line, the tickets (they are trades with friends); outside
       // Full Orbit the one note above says it all
       (friendsOn ? `<h2 class="sec tr-ofh">${esc(t("of_title"))}${nOpen ? ` <small>${num(nOpen)}</small>` : ""}</h2><p class="why tr-why">${esc(t("of_sub"))}</p>` +
         await offersHtml() : "") : `<div class="tr-grid">${add}${sec.lists.map(tile).join("")}</div>` +
      (waiting ? `<p class="why tr-waiting" role="status">${esc(waiting)}</p>` : ""))));
  for (const el of root.querySelectorAll(".tr-art")) {
    const c = el.dataset.art && ctx.cards.get(el.dataset.art);
    ctx.ui.thumb(el, c ? ctx.cards.image(c, "normal") : "");
  }
  wire(sec.kind);
  // the picked folder in view in the swipeable row – only the row scrolls, the page stays (lead 02.11.)
  const seg = root.querySelector(".tr-folders"), on = seg?.querySelector("button.on");
  sideScroll(seg);   // also with a mouse (29.11.)
  if (seg && on) { const r = seg.getBoundingClientRect(), o = on.getBoundingClientRect(); seg.scrollLeft += (o.left - r.left) - (r.width - o.width) / 2; }
  if (sec.kind === "binders") wireBinders(root.querySelector(".tr-binders"), () => draw());
  if (sec.kind === "alerts") wireAlerts(root, () => draw());
  if (sec.kind === "shared" && friendsOn) wireShared(root);
  if (sec.kind === "friends" && friendsOn) wireOffers(root, () => draw(), (fid, o, myId) => { pickFriend(fid); editOffer(o, myId); draw(); });
  if (friendsOn && sec.kind === "friends") wireFriends(root);
  if (mode === "orbit") drawBackupCard();
}

// an open folder: the page's back key shows (to the boxes) and the title is the folder's; the boxes / Orbit: as before
function headFor(title) {
  const head = root?.closest(".page")?.querySelector(".head");
  if (!head) return;
  head.querySelector(".back").hidden = !title;
  head.querySelector("h1").textContent = title || t(mode === "lists" ? "pg_trade" : "pg_orbit");
}

async function drawBackupCard() {
  const el = root?.querySelector(".tr-backup");
  if (!el) return;
  const R = await import("./rescue-ui.js");
  el.innerHTML = await R.cardHtml(ctx.store.global);
  R.wireCard(el, { G: ctx.store.global, go: h => ctx.nav.go(h), redraw: drawBackupCard });
}

function wire(kind) {
  for (const b of root.querySelectorAll("[data-folder]")) b.addEventListener("click", () => {
    if (b.dataset.folder === folders[mode]) return;
    folders[mode] = b.dataset.folder; adding = false; waiting = ""; draw();
  });
  for (const b of root.querySelectorAll(".tr-tile[data-lid]")) b.addEventListener("click", () => openList(kind, b.dataset.lid));
  root.querySelector('[data-act="new"]')?.addEventListener("click", () => { adding = true; newGame = null; waiting = ""; draw().then(() => root.querySelector(".tr-new input")?.focus()); });
  for (const b of root.querySelectorAll("[data-lgame]")) b.addEventListener("click", () => {   // keep what was typed
    const typed = root.querySelector(".tr-new input")?.value || "";
    newGame = b.dataset.lgame;
    draw().then(() => { const i = root.querySelector(".tr-new input"); if (i) { i.value = typed; i.focus(); } });
  });
  root.querySelector('[data-act="cancel"]')?.addEventListener("click", () => { adding = false; draw(); });
  const input = root.querySelector(".tr-new input");
  const ok = async () => {
    const name = input.value.trim();
    const g = newGame && newGame !== ctx.game.key ? newGame : null;
    adding = false; newGame = null; waiting = "";
    if (name && !g) await LO.newList(ctx.store, kind, name);   // the desktop's Orbit page puts it at the end (no top)
    if (name && g) {   // newListFull for another game: it waits there (no switching)
      await LO.newList(ctx.store.forGame(g), kind, name);
      waiting = t("tr_waiting", { name, game: Games.game(g)?.name || g });
    }
    draw();
  };
  root.querySelector('[data-act="ok"]')?.addEventListener("click", ok);
  input?.addEventListener("keydown", e => {
    if (e.key === "Enter") ok();
    else if (e.key === "Escape") { adding = false; draw(); }
  });
}
