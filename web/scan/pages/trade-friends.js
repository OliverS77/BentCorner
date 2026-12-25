// Bent°Corner Web – Orbit, friends from files (F1, ports 02.11.2026; desktop FriendRail + tradeview.import_file +
// qtrade_friends.railMenu without the mailbox). Nothing here talks to a server: a friend's file comes from the friend,
// your trade file goes out through the phone's share menu or as a download.
//   strip     your friends (newest import first, like trade.friends()), a tap picks one, "+" imports
//   import    .bentcorner / CSV / text → trade.readFile → friendFromImport; the desktop's questions inline (own file,
//             blocked, "update it?", "whose collection?")
//   export    "Create my trade file …" with the desktop's defaults (importview._friend_state: the main trade list, all
//             wishlists, no whole collection) – no name in the profile yet: to Profile & friends first
//   menu      Note … (the friend's Note tab) · Remove … · Block (legal 02.11.: local only, the file goes, its ID is not
//             taken again)   ·   the friend's page itself: pages/trade-friend.js
import { t, tr, esc, getLang } from "../i18n.js";
import { Trade, readFile } from "../logic/trade.js";
import * as F from "../logic/friends.js";
import * as orbit from "../logic/orbit.js";
import { backThumb } from "../logic/backs.js";
import { initFriend, friendViewHtml, wireFriendView, setTab, resetFriend } from "./trade-friend.js";
import { initBook, bookingHtml, wireBooking } from "./trade-book.js";
import { initTicket, isTicket, receiveFile } from "./trade-ticket.js";
import * as Games from "../gamedata.js";
import { counts } from "../store.js";
import { switchGame } from "../shell.js";
import { cardsText } from "../lib-lists.js";
import * as RL from "./relay-ui.js";   // friends through the mailbox (lead 07.11.): ID, requests, friends without lists yet

let ctx = null, redraw = () => {};
let pick = "";          // the picked friend's ID
let imp = null;         // the import's open question: {step: "update"|"name", parsed, old?} | {msg, bad?} | {book: closing ticket}
let toOffers = () => {}; // a ticket with an offer came in: Orbit opens "Trade offers" (receive_ticket open_folder)
let ask = "";           // "remove" | "block" | "folder" | "report" – the picked friend's inline question
// the report's form (mailbox friends only, Oliver 30.11.2026 – the desktop's relay_report): reason, note, block right away
let rep = { reason: "illegal", note: "", block: true, busy: false };
const REASONS = ["illegal", "sexual", "hate", "harass", "other"];   // logic/relay.js REPORT_REASONS
let bar = "";           // "sort" | "folders" – the strip's inline dropdown (FriendRail's sort menu, the folder menus)
let fold = "";          // the folder being renamed in "folders"
let busy = false;
// what "Import friend …" takes: friend files and – like the desktop's dialog – trade tickets (images)
const ACCEPT = ".bentcorner,.csv,.txt,text/csv,text/plain,.png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
// friends by file off (orbit.FILE_FRIENDS, Oliver 06.11.): the file input takes trade-ticket images only
const ACCEPT_TICKETS = ".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp";
const accept = () => orbit.FILE_FRIENDS ? ACCEPT : ACCEPT_TICKETS;
// a friend who only came by file (no mailbox entry – ports' relay friends carry source "relay" or their mailbox code)
export const fileOnly = d => !d.example && d.source !== "relay" && !d.code;

export function initFriends(c, again, offersFolder = () => {}) { ctx = c; redraw = again; toOffers = offersFolder; initFriend(c); initBook(c); initTicket(c); RL.init(c); }
export const picked = () => pick;
export function pickFriend(fid) { pick = fid || ""; ask = ""; imp = null; resetFriend(); }
export function reset() { imp = null; ask = ""; bar = ""; fold = ""; }

const glob = key => ctx.store.global.get(F.COLL, key).catch(() => null);
const put = r => ctx.store.global.put(F.COLL, r);
async function trade() { return Trade.load(ctx.store, { items: await ctx.store.all("items") }); }
// a game's friend files (another game: its own store, no card pack – qtrade_friends reads friend_files(key))
const tradeIn = async g => (g === ctx.game.key ? trade() : Trade.load(ctx.store.forGame(g), { items: [] }));
// friends over all games (Mehrspiel d): every friend once – the open game's first, then those only in other games
async function allFriends() {
  const cur = ctx.game.key, have = await counts().catch(() => ({}));
  const byGame = { [cur]: (await trade()).friends() };
  for (const g of Games.list()) if (g.key !== cur && g.status === "ready" && have[g.key]?.friends) byGame[g.key] = (await tradeIn(g.key)).friends();
  const all = F.acrossGames(byGame, cur);
  return all.concat(await RL.bareFriends(new Set(all.map(d => d.id))));
}
let pickHome = "";   // the game of the picked friend's file shown (the open one, or theirs when they only play another)

// the block above the folders: hint or strip, the import's question, the picked friend's line and menu
export async function friendsHtml() {
  const friends = await allFriends(), mail = await RL.requestsHtml();
  if (pick && !friends.some(d => d.id === pick)) { pick = ""; ask = ""; resetFriend(); }
  pickHome = friends.find(d => d.id === pick)?.home || "";
  const keys = orbit.FILE_FRIENDS
    ? `<div class="tr-fkeys"><label class="key on">${esc(tr("Import friend …"))}` +
      `<input type="file" class="tr-file" accept="${ACCEPT}" hidden></label>` +
      `<button type="button" class="key" data-f="export">${esc(tr("Create my trade file …"))}</button></div>`
    // without friends by file: only a trade ticket (image) can be loaded here – adding friends comes with the mailbox
    : `<div class="tr-fkeys"><label class="key">${esc(tr("Load a trade ticket"))} …` +
      `<input type="file" class="tr-file" accept="${ACCEPT_TICKETS}" hidden></label></div>`;
  let h = "";
  if (!friends.length) h += (orbit.FILE_FRIENDS && !mail ? `<p class="why tr-fhint">${esc(tr("Trading works with small files: send your friend your trade file and load theirs here – then you see right away who wants and has what."))}</p>` : "") + keys;
  else {
    const o = await order();
    const fr = d => {
      const on = d.id === pick, nm = d.name || "?";
      return `<button type="button" role="listitem" class="tr-fr${on ? " on" : ""}${d.other ? " other" : ""}" data-fid="${esc(d.id)}" aria-pressed="${on}">` +
             `<span class="tr-ava tr-back" aria-hidden="true">${backThumb(d.back, 44)}</span><span class="tr-fnm">${esc(nm)}</span>` +   // FriendRail: the back
             (!orbit.FILE_FRIENDS && fileOnly(d) ? `<i class="tr-fg tr-fileonly">${esc(tr("by file only"))}</i>` : "") +
             (d.other ? `<i class="tr-fg">${esc(F.SHORT[d.home] || d.home.toUpperCase())}</i>` : "") + `</button>`;   // plays another game
    };
    h += barHtml(o) + `<div class="tr-strip" role="list">` + F.groups(friends, o).map(g => (g.folder ?   // General has no heading
      `<button type="button" class="tr-fold${g.open ? " open" : ""}" data-fold="${esc(g.folder)}" aria-expanded="${g.open}">` +
      `<span>${esc(g.folder)}</span><small>${g.count}</small></button>` : "") + (g.open ? g.friends.map(fr).join("") : "")).join("") +
      (orbit.FILE_FRIENDS ? `<label class="tr-fr tr-fadd" aria-label="${esc(tr("Import friend …"))}"><span class="tr-ava" aria-hidden="true">+</span>` +
      `<span class="tr-fnm">${esc(t("fr_import"))}</span><input type="file" class="tr-file" accept="${accept()}" hidden></label>` : "") + `</div>` +
      (orbit.FILE_FRIENDS ? "" : keys);   // the ticket image key below the strip
    const d = friends.find(x => x.id === pick);
    h += d ? await friendLine(d) : orbit.FILE_FRIENDS   // "my trade file" only with friends by file (off since 06.11.)
      ? `<div class="tr-fkeys"><button type="button" class="key" data-f="export">${esc(tr("Create my trade file …"))}</button></div>` : "";
  }
  return mail + (imp?.book ? `<div class="tr-imp">${await bookingHtml(imp.book)}</div>` : impHtml()) + h;
}

// sorting and folders as the desktop keeps them (settings friend_sort, friend_sort_rev, friend_folders, friend_folders_closed)
async function order() {
  const [s, r, f, c] = await Promise.all(["friend_sort", "friend_sort_rev", "friend_folders", "friend_folders_closed"].map(glob));
  return { sort: F.sortOf(s), rev: r?.v === true, folders: F.folders(f), closed: Array.isArray(c?.v) ? c.v : [], rec: f, closedRec: c };
}
const sortName = k => (k === "recent" ? t("fr_sort_recent") : k === "cards" ? tr("Largest collection") : t("fr_sort_name"));

// FriendRail's head: sort menu, ↓/↑, folders – inline dropdowns under the row (no pop-up, nothing dims)
function barHtml(o) {
  let h = `<div class="tr-fbar">` +
    `<button type="button" class="pill sm${bar === "sort" ? " on" : ""}" data-f="bar-sort" aria-expanded="${bar === "sort"}">${esc(sortName(o.sort))} ▾</button>` +
    `<button type="button" class="pill sm tr-rev" data-f="sort-rev" aria-label="${esc(o.rev ? tr("Reversed order – click: normal") : tr("Click: reverse the order"))}">${o.rev ? "↑" : "↓"}</button>` +
    `<button type="button" class="pill sm${bar === "folders" ? " on" : ""}" data-f="bar-folders" aria-expanded="${bar === "folders"}">${esc(t("fr_folders"))} ▾</button></div>`;
  if (bar === "sort")
    h += `<div class="tr-fdrop"><small>${esc(tr("Sort by"))}</small><div class="tr-chips">${F.SORTS.map(k =>
      `<button type="button" class="pill sm${k === o.sort ? " on" : ""}" data-sort="${k}" aria-pressed="${k === o.sort}">${esc(sortName(k))}</button>`).join("")}</div></div>`;
  if (bar === "folders") {
    h += `<div class="tr-fdrop">` + o.folders.slice(1).map(f => fold === f
      ? `<div class="tr-frow"><input class="search tr-foldname" data-old="${esc(f)}" type="text" value="${esc(f)}" maxlength="${F.NAME_MAX}" enterkeyhint="done" aria-label="${esc(tr("Rename folder"))}">` +
        `<button type="button" class="key" data-f="fold-cancel">${esc(tr("Cancel"))}</button><button type="button" class="key on" data-f="fold-save">${esc(tr("Save"))}</button></div>`
      : `<div class="tr-frow"><span>${esc(f)}</span><button type="button" class="key" data-fren="${esc(f)}">${esc(tr("Rename …"))}</button>` +
        `<button type="button" class="key" data-fdel="${esc(f)}" aria-label="${esc(tr("Delete folder (friends move to “General”)"))}">${esc(tr("Delete"))}</button></div>`).join("") +
      `<div class="tr-frow"><input class="search tr-foldnew" type="text" maxlength="${F.NAME_MAX}" enterkeyhint="done" placeholder="${esc(tr("Name of the new folder"))}" aria-label="${esc(tr("New folder for friends"))}">` +
      `<button type="button" class="key on" data-f="fold-new">${esc(tr("Create"))}</button></div>` +
      (o.folders.length > 1 ? `<p class="why">${esc(t("fr_folders_why"))}</p>` : "") + `</div>`;
  }
  return h;
}

// the picked friend's page (tabs) instead of your lists – null when nobody is picked
export async function friendPageHtml() {
  if (!pick) return null;
  const items = await ctx.store.all("items");
  const tr0 = await Trade.load(ctx.store, { items });
  const d = tr0.friend(pick);
  if (d) return friendViewHtml(d, tr0, items);
  if (!pickHome || pickHome === ctx.game.key) return null;
  // only in another game (ForeignFriend.qml): their cards without switching – no pack: NoImage, no prices
  const trH = await tradeIn(pickHome), dh = trH.friend(pick);
  return dh ? friendViewHtml(dh, trH, items, { foreign: pickHome }) : null;
}

function impHtml() {
  if (!imp) return "";
  if (imp.msg) return `<p class="tr-imp${imp.bad ? " bad" : ""}" role="status">${esc(imp.msg)}</p>`;
  if (imp.step === "update")
    return `<div class="tr-imp"><p>${esc(t("fr_update", { name: imp.old.name || "?" }))}</p><div class="tr-fkeys">` +
      `<button type="button" class="key" data-f="imp-cancel">${esc(tr("Cancel"))}</button>` +
      `<button type="button" class="key" data-f="imp-new">${esc(tr("As a new library"))}</button>` +
      `<button type="button" class="key on" data-f="imp-update">${esc(tr("Refresh"))}</button></div></div>`;
  return `<div class="tr-imp"><p>${esc(tr("Whose collection is this?"))}</p>` +
    `<input class="search tr-impname" type="text" autocomplete="off" spellcheck="false" enterkeyhint="done" maxlength="40">` +
    `<div class="tr-fkeys"><button type="button" class="key" data-f="imp-cancel">${esc(tr("Cancel"))}</button>` +
    `<button type="button" class="key on" data-f="imp-name">${esc(t("fr_import"))}</button></div></div>`;
}

const wishText = w => (w === 1 ? t("fr_wish1") : t("fr_wishes", { w: w.toLocaleString(getLang()) }));

async function friendLine(d) {
  if (d.bare) return bareLine(d) + await (await import("./trade-friend.js")).bareSharedHtml(d.code);   // binders/decks of a friend without lists (lead 05.12.)
  const n = (d.cards || []).reduce((s, c) => s + (parseInt(c[4], 10) || 1), 0);
  const when = d.imported ? new Date(d.imported * 1000).toLocaleDateString(getLang()) : "";
  const meta = d.other ? `${tr("plays")} ${Games.game(d.home)?.name || d.home}`
    : [cardsText(n), wishText((d.wants || []).length), when].filter(Boolean).join(" · ");
  let h = `<div class="tr-fline"><b>${esc(d.name || "?")}</b><small>${esc(meta)}</small></div>`;
  // their games (TradePage fgames): one at a time – another one switches the game (switchGame), the friend stays picked
  if (d.games.length > 1 || d.other)
    h += `<div class="tr-fgames" role="group">${d.games.map(g =>
      `<button type="button" class="pill sm${g === ctx.game.key ? " on" : ""}" data-fgame="${g}" aria-pressed="${g === ctx.game.key}">${esc(Games.game(g)?.name || g)}</button>`).join("")}</div>`;
  const note = F.note(await glob("friend_notes"), d.id);
  if (note) h += `<p class="tr-fnote">${esc(note)}</p>`;
  h += `<div class="tr-fkeys">` +
    `<button type="button" class="key" data-f="note">${esc(tr("Note …"))}</button>` +
    `<button type="button" class="key${ask === "folder" ? " on" : ""}" data-f="folder">${esc(t("fr_folder_k"))}</button>` +
    `<button type="button" class="key${ask === "remove" ? " on" : ""}" data-f="remove">${esc(tr("Remove …"))}</button>` +
    `<button type="button" class="key${ask === "block" ? " on" : ""}" data-f="block">${esc(t("fr_block"))}</button>` +
    (d.source === "relay" ? reportKey() : "") + `</div>`;
  if (ask === "report" && d.source === "relay") h += reportHtml(d);
  if (ask === "folder") {   // railMenu "Move to folder" (the current one bright) + newFriendFolderNamed in one go
    const fl = (await order()).folders, cur = fl.includes(d.folder || "") ? d.folder || "" : "";
    h += `<div class="tr-ask"><small>${esc(tr("Move to folder"))}</small><div class="tr-chips">${fl.map(f =>
      `<button type="button" class="pill sm${f === cur ? " on" : ""}" data-move="${esc(f)}" aria-pressed="${f === cur}">${esc(f || tr("General"))}</button>`).join("")}</div>` +
      `<div class="tr-frow"><input class="search tr-foldnew" type="text" maxlength="${F.NAME_MAX}" enterkeyhint="done" placeholder="${esc(tr("Name of the new folder"))}" aria-label="${esc(tr("New folder for friends"))}">` +
      `<button type="button" class="key on" data-f="fold-new">${esc(tr("Create"))}</button></div></div>`;
  }
  if (ask === "remove" || ask === "block")
    h += `<div class="tr-ask"><p>${esc(ask === "block" ? t("fr_block_why") : t("fr_remove_why", { name: d.name || "?" }))}</p>` +
      `<div class="tr-fkeys"><button type="button" class="key" data-f="ask-cancel">${esc(tr("Cancel"))}</button>` +
      `<button type="button" class="key on" data-f="${ask}-ok">${esc(ask === "block" ? t("fr_block") : tr("Remove"))}</button></div></div>`;
  return h;
}

// a mailbox friend who shares nothing with you yet: their name, Remove / Block (no file, no folder, no note yet)
function bareLine(d) {
  let h = `<div class="tr-fline"><b>${esc(d.name || "?")}</b></div><div class="tr-fkeys">` +
    `<button type="button" class="key${ask === "remove" ? " on" : ""}" data-f="remove">${esc(tr("Remove …"))}</button>` +
    `<button type="button" class="key${ask === "block" ? " on" : ""}" data-f="block">${esc(t("fr_block"))}</button>` + reportKey() + `</div>`;
  if (ask === "report") h += reportHtml(d);
  if (ask === "remove" || ask === "block")
    h += `<div class="tr-ask"><p>${esc(ask === "block" ? t("fr_block_why") : t("fr_remove_why", { name: d.name || "?" }))}</p>` +
      `<div class="tr-fkeys"><button type="button" class="key" data-f="ask-cancel">${esc(tr("Cancel"))}</button>` +
      `<button type="button" class="key on" data-f="${ask}-ok">${esc(ask === "block" ? t("fr_block") : tr("Remove"))}</button></div></div>`;
  return h;
}

// „Report …“ and its form in the page (no pop-up, like the Remove question): title, why, the reason as keys, a note,
// „Block right away“ (on, like the desktop), Cancel / Report
function reportKey() {
  return `<button type="button" class="key${ask === "report" ? " on" : ""}" data-f="report">${esc(t("rp_key"))}</button>`;
}
function reportHtml(d) {
  return `<div class="tr-ask tr-report"><b>${esc(t("rp_title", { name: d.name || "?" }))}</b><p>${esc(t("rp_why"))}</p>` +
    `<small>${esc(t("rp_reason"))}</small><div class="tr-chips" role="radiogroup" aria-label="${esc(t("rp_reason"))}">` +
    REASONS.map(r => `<button type="button" class="pill sm${rep.reason === r ? " on" : ""}" role="radio" aria-checked="${rep.reason === r}" data-rr="${r}">${esc(t("rp_" + r))}</button>`).join("") +
    `</div><label class="tr-rpnote"><small>${esc(t("rp_note"))}</small><input class="search" type="text" maxlength="2000" enterkeyhint="done" ` +
    `placeholder="${esc(t("rp_note_ph"))}" value="${esc(rep.note)}"></label>` +
    `<label class="orb-sw tr-rpblock"><input type="checkbox" role="switch" data-rp="block"${rep.block ? " checked" : ""}><i aria-hidden="true"></i><span>${esc(t("rp_block"))}</span></label>` +
    `<div class="tr-fkeys"><button type="button" class="key" data-f="ask-cancel">${esc(tr("Cancel"))}</button>` +
    `<button type="button" class="key on" data-f="report-ok"${rep.busy ? " disabled" : ""}>${esc(t("rp_send"))}</button></div></div>`;
}
async function sendReport() {
  if (rep.busy) return;
  rep.busy = true;
  const tr0 = await tradeIn(pickHome || ctx.game.key), d = tr0.friend(pick);
  // „Block right away“ blocks on this device BEFORE the report goes out (legal 30.11.2026, Auflage 3): the switch holds
  // even when sending fails – the PC blocks right away too and sends in the background (net/relay_ctl.py relay_report)
  const block = rep.block;
  try {
    await RL.reportFriend(pick, rep.reason, rep.note, d?.code || "", block);
    ctx.ui.toast(t("rp_ok"));
    rep = { reason: "illegal", note: "", block: true, busy: false };
    if (block) return blocked();
    ask = ""; redraw();
  } catch (e) {
    rep.busy = false;
    const err = e?.kind === "net" ? tr("No connection – please try again.") : (e?.message || String(e?.kind || e));
    ctx.ui.toast(t("rp_fail", { err }));
    if (e?.blocked) { rep = { reason: "illegal", note: "", block: true, busy: false }; return blocked(); }
    redraw();
  }
}
// after a report with „Block right away“: the friend is blocked already (relay.reportAndBlock) – the page lets go of them
// like drop(true) does for a mailbox friend
async function blocked() {
  await put(F.withNote(await glob("friend_notes"), pick, ""));
  pick = ""; ask = ""; resetFriend(); redraw();
}

export function wireFriends(root) {
  RL.wireRequests(root, redraw);
  for (const b of root.querySelectorAll(".tr-fr[data-fid]")) b.addEventListener("click", () => {
    pick = pick === b.dataset.fid ? "" : b.dataset.fid; ask = ""; imp = null; resetFriend(); redraw();
  });
  for (const i of root.querySelectorAll(".tr-file")) i.addEventListener("change", () => { const f = i.files?.[0]; i.value = ""; if (f) importFile(f); });
  const on = (k, fn) => { for (const b of root.querySelectorAll(`[data-f="${k}"]`)) b.addEventListener("click", fn); };
  on("export", () => { if (orbit.FILE_FRIENDS) ctx.nav.go("#/import/friends"); });   // the desktop's "For friends" (Nr. 11b)
  on("imp-cancel", () => { imp = null; redraw(); });
  on("imp-new", () => finish(imp.parsed, null, true));
  on("imp-update", () => finish(imp.parsed, null, false));
  const nameIn = root.querySelector(".tr-impname");
  const named = () => { const n = nameIn.value.trim(); if (n) finish(imp.parsed, n, false); };
  on("imp-name", named);
  nameIn?.addEventListener("keydown", e => { if (e.key === "Enter") named(); });
  nameIn?.focus();
  on("note", () => { setTab("note"); ask = ""; redraw(); });
  for (const b of root.querySelectorAll("[data-fgame]")) b.addEventListener("click", async () => {   // toggleFriendGame (switch)
    if (b.dataset.fgame === ctx.game.key) return;
    const fid = pick;
    if (await switchGame(b.dataset.fgame)) { pick = fid; ask = ""; resetFriend(); redraw(); }
  });
  for (const k of ["remove", "block", "folder", "report"]) on(k, () => { ask = ask === k ? "" : k; if (ask === "folder") bar = ""; redraw(); });
  for (const b of root.querySelectorAll("[data-rr]")) b.addEventListener("click", () => {
    rep.reason = b.dataset.rr;
    for (const x of root.querySelectorAll("[data-rr]")) { x.classList.toggle("on", x === b); x.setAttribute("aria-checked", String(x === b)); }
  });
  root.querySelector(".tr-rpnote input")?.addEventListener("input", e => { rep.note = e.target.value; });
  root.querySelector('[data-rp="block"]')?.addEventListener("change", e => { rep.block = e.target.checked; });
  on("report-ok", sendReport);
  wireOrder(root, on);
  on("ask-cancel", () => { ask = ""; redraw(); });
  const bk = imp?.book;
  if (bk) wireBooking(root, bk, redraw, () => { imp = null; redraw(); }, () => imp?.book === bk);
  wireFriendView(root, redraw, () => { pick = ""; ask = ""; resetFriend(); redraw(); }, async () => (await trade()).friend(pick) || (pickHome ? (await tradeIn(pickHome)).friend(pick) : null));
  on("remove-ok", () => drop(false));
  on("block-ok", () => drop(true));
}

// ---------- sorting and folders (qtrade_friends: toggleFriendSort, toggleFriendFolder, railAction, renameFriendFolderTo) ----------
function wireOrder(root, on) {
  for (const k of ["sort", "folders"]) on("bar-" + k, () => { bar = bar === k ? "" : k; fold = ""; if (ask === "folder") ask = ""; redraw(); });
  on("sort-rev", async () => { await put({ id: "friend_sort_rev", v: !(await order()).rev }); redraw(); });
  for (const b of root.querySelectorAll("[data-sort]")) b.addEventListener("click", async () => {
    await put({ id: "friend_sort", v: b.dataset.sort }); bar = ""; redraw();
  });
  for (const b of root.querySelectorAll("[data-fold]")) b.addEventListener("click", async () => {
    await put(F.withToggled((await order()).closedRec, b.dataset.fold)); redraw();
  });
  // a new folder – from the folder menu, or from a friend's "Folder …" (then the friend moves into it right away)
  const newIn = root.querySelector(".tr-foldnew");
  const make = async () => {
    const rec = F.withFolder((await order()).rec, newIn?.value);
    if (!rec) { newIn?.focus(); return; }
    await put(rec);
    if (ask === "folder" && pick) await moveTo(rec.v[rec.v.length - 1]);
    else redraw();
  };
  on("fold-new", make);
  newIn?.addEventListener("keydown", e => { if (e.key === "Enter") make(); });
  for (const b of root.querySelectorAll("[data-move]")) b.addEventListener("click", () => moveTo(b.dataset.move));
  for (const b of root.querySelectorAll("[data-fren]")) b.addEventListener("click", () => { fold = b.dataset.fren; redraw(); });
  on("fold-cancel", () => { fold = ""; redraw(); });
  const ren = root.querySelector(".tr-foldname");
  const rename = async () => {
    const o = await order(), old = ren.dataset.old, rec = F.withFolderRenamed(o.rec, old, ren.value);
    if (!rec) { if (ren.value.trim() === old) { fold = ""; redraw(); } else ren.focus(); return; }
    await put(rec);
    await refolder(old, rec.v[o.folders.indexOf(old) - 1]);
    fold = ""; redraw();
  };
  on("fold-save", rename);
  ren?.addEventListener("keydown", e => { if (e.key === "Enter") rename(); });
  if (ren) { ren.focus(); ren.select(); }
  for (const b of root.querySelectorAll("[data-fdel]")) b.addEventListener("click", async () => {
    const f = b.dataset.fdel;
    await put(F.withoutFolder((await order()).rec, f));
    await refolder(f, "");   // friends are then without a folder again
    redraw();
  });
}

async function moveTo(folder) {   // the friend's file in its game (qtrade_friends: set_friend_folder_in for another game)
  const tr0 = await tradeIn(pickHome || ctx.game.key);
  tr0.setFriendFolder(pick, folder);
  await tr0.save();
  ask = ""; redraw();
}
async function refolder(old, folder) {   // a folder renamed / deleted: its friends move along – in every game
  const have = await counts().catch(() => ({}));
  for (const g of Games.list()) {
    if (g.key !== ctx.game.key && !have[g.key]?.friends) continue;
    const tr0 = await tradeIn(g.key);
    let n = 0;
    for (const d of tr0.friends()) if ((d.folder || "") === old) { tr0.setFriendFolder(d.id, folder); n++; }
    if (n) await tr0.save();
  }
}

// ---------- import (tradeview.import_file without the ticket images) ----------
async function importFile(file) {
  if (busy) return;
  busy = true; imp = null;
  try {
    if (isTicket(file)) {   // tradeview.import_file: an image is a trade ticket
      const r = await receiveFile(file);
      if (r.offers) { toOffers(); return; }
      imp = r.book ? { book: r.book } : { msg: r.msg, bad: r.bad };
      return;
    }
    if (!orbit.FILE_FRIENDS) return;   // friends by file are off (06.11.) – the inputs take images only
    let parsed;
    try { parsed = await readFile(await file.arrayBuffer()); }
    catch (e) {   // the logic throws English keys (desktop tr()): "No “Name” column found" in the user's language
      const why = e.message === "No “Name” column found" ? t("fr_no_name") : (e.message || String(e));
      imp = { msg: t("fr_unreadable", { e: why }), bad: true }; return;
    }
    const fid = F.fileId(parsed);
    if (fid) {
      if (fid === F.profile(await glob("profile"))?.id) { imp = { msg: tr("That's your own collection 🙂") }; return; }
      if (F.isBlocked(await glob("friends_blocked"), fid)) {
        imp = { msg: tr("You blocked this person – their files can't be imported. You can unblock them in your profile."), bad: true }; return;
      }
      const old = (await trade()).friend(fid);
      if (old) { imp = { step: "update", parsed, old }; return; }
      await finish(parsed, null, false, true);
      return;
    }
    imp = { step: "name", parsed };
  } finally { busy = false; redraw(); }
}

async function finish(parsed, name, asNew, quiet = false) {
  const tr0 = await trade();
  const d = tr0.friendFromImport(parsed, name, null, asNew, t("fr_friend"));
  await tr0.save();
  const n = (d.cards || []).reduce((s, c) => s + (parseInt(c[4], 10) || 1), 0);
  const diff = d.previous != null ? t("fr_before", { a: d.previous, b: (d.cards || []).length }) : "";
  ctx.ui.toast(t("fr_loaded", { name: d.name, n, w: (d.wants || []).length }) + diff);
  imp = null; pick = d.id; ask = ""; resetFriend();
  if (!quiet) redraw();
}

async function drop(block) {
  const tr0 = await tradeIn(pickHome || ctx.game.key), d = tr0.friend(pick);
  // a mailbox friend: the mailbox removes / blocks them and drops their lists in every game (logic/relay.js)
  if (!d || d.source === "relay") {
    if (await RL.dropFriend(pick, block, d?.code || "")) {
      await put(F.withNote(await glob("friend_notes"), pick, ""));
      pick = ""; ask = ""; resetFriend(); redraw();
    }
    return;
  }
  tr0.removeFriend(d.id);
  await tr0.save();
  if (block) await put(F.withBlocked(await glob("friends_blocked"), d.id, d.name));
  await put(F.withNote(await glob("friend_notes"), d.id, ""));
  pick = ""; ask = ""; resetFriend(); redraw();
}
