// Bent°Corner Web – Decks (the desktop's DecksPage + DeckEditor, collection/deckcore.py), made for the phone:
//   #/decks                     the overview: folders as chips (colour diamond, count), the decks as tiles (cover card,
//                               format, count, value, colours, bracket, built); ⋯ = the desktop's right-click menu
//   #/decks/<id>?tab=list|search|info   the editor: name, format, summary; Save / Discard / undo; three tabs instead of
//                               the desktop's three columns (lead 03.11.)
// Logic: logic/deckpage.js (deckcore without Qt), logic/decks.js (analysis), the search: legal's logic/libquery.js and
// logic/allcards.js as in the library. Changes count only after "Save" (like the desktop); leaving with unsaved changes
// keeps them as a draft and the overview asks (the web has no dialog when a page is left).
// Not here yet (steps 4b–4d, nothing shown for them): alternatives, upgrades, compare, Brew, import/export, share image.
import * as D from "../logic/decks.js";
import * as P from "../logic/deckpage.js";
import { coverRows } from "../logic/deckshare.js";
import { deckGame } from "../logic/deckgames.js";
import { Collection } from "../logic/collection.js";
import { Trade, deckNeeds } from "../logic/trade.js";
import * as Trash from "../logic/trash.js";
import { filters as queryFilters, matcher, sortRows, ctxFrom, GAMES } from "../logic/libquery.js";
import { printRows, printIndices } from "../logic/allcards.js";
import { pricesOn } from "../logic/orbit.js";
import * as Info from "./deckinfo.js";
import * as Alt from "../logic/alternatives.js";
import * as Sg from "../logic/suggest.js";
import * as Cmp from "../logic/deckcompare.js";
import * as Brew from "./brew.js";
import * as Adv from "../logic/advsearch.js";
import { openAdv, drawChips, resetUndo, word } from "../lib-adv.js";
import { trw } from "./deckinfo.js";
import { esc, tr, addShared, foldInfo } from "../i18n.js";
import { decodePart } from "../router.js";
import { choices, ddButton, openSheet, stripPrints, printStripHtml, wirePrintStrip } from "../ui.js";
import shared from "../i18n/shared.js";
import dsTexts from "../i18n/deckshare.js";
import * as DF from "../logic/deckfriends.js";
import { addTexts } from "../i18n.js";
import * as DT from "./decktabs.js";   // Decks | Playtest (Oliver 04.12.2026)

addShared(shared);
addTexts(dsTexts);

let ctx = null, root = null, params = { path: [], query: {} }, priced = true;
let decks = [], st = {}, own = P.ownedMaps([]), rows = {}, trade = null, coll = null;
let folderEdit = null;       // the folder being edited: {old: name | "", name, color} – or null
let cmp = null;              // the comparison: {a, b} deck ids – or null
let findQ = "", findBuilt = true, findNot = true;   // the overview's search + Built / Not built (DEV round A4, 08.12.) – not saved
const found = list => P.filterDecks(list, findQ, P.builtWord(findBuilt, findNot));
let selecting = false, selIds = [];   // "Select": decks picked for export / the image (qdecks.py, in click order)
let brew = false;            // Bent°Corner Brew is open (#/decks/brew, pages/brew.js)
let fullOrbit = false;      // deck sharing (04.12.2026): the share chip in the head works only in Full Orbit
let ed = null;               // the open deck (ed.view: a friend's shared deck, only to look at – no editing): {deck, orig, hist, open: row key, ask, filter, picked, q, mode, sort, rev, ident, results, hint}
let shownAt = "";

const t = (k, v) => ctx.t(k, v);
const game = () => ctx.game?.key || "mtg";
const G = () => deckGame(game());
const money = v => ctx.money({ eur: v, usd: v });
const rowOf = sid => rows[sid] || (rows[sid] = ctx.cards.get(sid + "_0") || ctx.cards.get(sid) || null);
const draftKey = () => "bc-deck-draft-" + game();
const w = x => trw(x, ctx.lang(), game());   // the deck descriptions' words (formats, types, groups) as on the desktop
const fmtName = key => w(G().formatName(key));

export default {
  key: "decks",
  title: "pg_decks",
  nav: "decks",
  back: false,
  async init(c) {
    ctx = c;
    addEventListener("bc-prefs", () => this.onPrefs());
    // the day's prices came after the first drawing (gamedata.js "bc-prices"): the remembered card rows have none yet -
    // drop them and draw again, like the library and the binder (lead 09.12.2026: tiles showed 0,00 €)
    addEventListener("bc-prices", () => { rows = {}; if (visible()) draw(); });
  },
  async show(el, p) {
    root = el;
    params = p || { path: [], query: {} };
    const at = JSON.stringify([params.path, params.query.folder]);
    if (at !== shownAt) { root.scrollTop = 0; shownAt = at; }
    root.closest(".screen")?.querySelector(".head .back")?.toggleAttribute("hidden", !params.path[0] && !inFolder());
    await load();
    // folders (Oliver 29.11.2026): the overview lists them one under the other, a tap opens the folder as its own page;
    // the overview's tiles are the decks without a folder (all of them while there are no folders)
    if (!params.path[0]) st.deck_folder = inFolder() ? fkey(params.query.folder) : (P.folders(st, decks, game()).length ? P.LOOSE : null);
    brew = params.path[0] === "brew" && G().deckExtras.includes("brew");
    if (brew) { keepDraft(); ed = null; cmp = null; }
    else if (params.path[0] && params.query.view === "compare") { keepDraft(); ed = null; cmp = openCompare(params.path[0], params.query.b); }
    else if (params.path[0] === "friend") { keepDraft(); cmp = null; await openFriendDeck(params.path[1], params.path[2], params.path[3]); }
    else if (params.path[0]) { cmp = null; await openEditor(params.path[0]); }
    else { keepDraft(); ed = null; cmp = null; }
    draw();
  },
  hide() { keepDraft(); },
  onPrefs() { if (visible()) load().then(draw); },
  onGame() { ed = null; folderEdit = null; Brew.reset(); if (visible()) { ctx.nav.replace("#/decks"); } },
  onLang() { if (visible()) draw(); },
};
const visible = () => root?.isConnected && !root.closest("[hidden]");
const inFolder = () => params.query?.folder != null && !params.path[0];
const fkey = f => f === "*" ? null : f === "~" ? P.LOOSE : f;   // the folder page's key: all decks · no folder · a folder
const fname = f => f === "*" ? tr("All decks") : f === "~" ? tr("No folder") : f;

// ---------- data ----------
async function load() {
  await ctx.cards.ready?.catch?.(() => null);
  priced = pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));
  const recs = await Promise.all(P.SETTING_KEYS.map(k => ctx.store.global.get("settings", k).catch(() => null)));
  st = Object.fromEntries(P.SETTING_KEYS.map((k, i) => [k, recs[i]?.v ?? null]));
  decks = await D.load(ctx.store);
  const init = P.initFolders(st, decks);
  if (init.st !== st) { st = init.st; await saveSettings(["deck_folders", "deck_folder_colors", "deck_folders_init"]); }
  for (const d of init.moved) await D.save(ctx.store, d);
  coll = await Collection.load(ctx.store);
  own = P.ownedMaps(coll.items);
  rows = {};
  try { fullOrbit = await (await import("../logic/sharing.js")).enabled({ G: ctx.store.global }); } catch (e) { fullOrbit = false; }
}
async function saveSettings(keys) {
  for (const k of keys) await ctx.store.global.put("settings", { id: k, v: st[k] });
}
const rowsOf = deck => Object.fromEntries([...D.allIds(deck)].map(s => [s, rowOf(s)]).filter(([, r]) => r));
const analyze = (deck, rs = rowsOf(deck)) => D.analyze(deck, rs, own.id, own.name, { game: game(), db: ctx.cards.deckDb?.(deck.format) });
async function saveDeck(deck) {
  await D.save(ctx.store, deck);
  const i = decks.findIndex(d => d.id === deck.id);
  if (i >= 0) decks[i] = deck; else decks.push(deck);
}

// ---------- draft: unsaved changes when the editor is left ----------
function keepDraft() {
  if (!ed) return;
  try {
    if (ed.hist.dirty) localStorage.setItem(draftKey(), JSON.stringify(ed.deck));
    else localStorage.removeItem(draftKey());
  } catch { /* private mode: the changes go */ }
}
function readDraft() {
  try { const d = JSON.parse(localStorage.getItem(draftKey()) || "null"); return d && decks.some(x => x.id === d.id) ? d : null; }
  catch { return null; }
}
const dropDraft = () => { try { localStorage.removeItem(draftKey()); } catch { /* nothing */ } };

// ---------- drawing ----------
function draw() {
  if (!root) return;
  if (brew) return Brew.render(root, brewEnv());
  root.innerHTML = cmp ? compareHtml() : ed ? editorHtml() : DT.tabsHtml("decks", t) + overviewHtml();
  if (!ed && !cmp) { const h = root.closest(".page")?.querySelector(".head h1"); if (h) h.textContent = inFolder() ? fname(params.query.folder) : t("pg_decks"); }
  wire();
  if (!ed && !cmp) DT.wireTabs(root, ctx.nav, inFolder() ? params.query.folder : null);
}

function overviewHtml() {
  const draft = readDraft();
  let html = "";
  if (draft) {
    html += `<div class="dk-ask"><b>${esc(tr("Deck not saved"))}</b><p>${esc(t("dk_draft", { name: draft.name }))}</p>` +
      `<div class="dk-keys"><button class="key danger" data-draft="drop">${esc(tr("Discard"))}</button>` +
      `<button class="key" data-draft="open">${esc(t("dk_keep_editing"))}</button>` +
      `<button class="key on" data-draft="save">${esc(tr("Save"))}</button></div></div>`;
  }
  const fl = P.folders(st, decks, game()), cur = st.deck_folder;
  const loose = decks.filter(d => !d.folder).length;
  const colors = st.deck_folder_colors || {};
  const open = inFolder();
  // a folder as a row (like the library's rows): its colour, name, how many decks, › – a tap opens its page
  const row = (key, name, n, color = "") => `<button type="button" class="dk-frow2" data-fopen="${esc(key)}">` +
    `<i${color ? ` style="color:${esc(color)}"` : ' class="all"'}>◆</i><span>${esc(name)}</span><small>${n}</small><b aria-hidden="true">›</b></button>`;
  if (!open) {
    html += `<div class="dk-flist">` + (fl.length ? row("*", tr("All decks"), decks.length) : "") +
      fl.map(f => row(f, f, decks.filter(d => d.folder === f).length, colors[f] || "#d0d0d0")).join("") +
      `<button type="button" class="dk-frow2 dk-fnew" data-newfolder><i aria-hidden="true">+</i><span>${esc(tr("New folder"))}</span></button></div>`;
    if (folderEdit) html += folderPanel();
  } else if (cur && fl.includes(cur)) {   // a real folder: rename, colour, delete – behind one pill
    html += folderEdit ? folderPanel() : `<div class="dk-strip"><button type="button" class="pill dk-fedit-b" data-fedit>` +
      `<i style="color:${esc(colors[cur] || "#d0d0d0")}">◆</i>${esc(tr("Rename"))} · ${esc(t("dk_colour"))}</button></div>`;
  }
  if (!open && fl.length && loose) html += `<h3 class="sec dk-loose">${esc(tr("No folder"))} <small>${loose}</small></h3>`;
  const shown = found(P.shownDecks(decks, cur ?? null, st.deck_order || []));
  html += `<div class="dk-newrow"><button class="key wide dk-new" data-new>+ ${esc(tr("New deck"))}</button>` +
    `<a class="key dk-import" href="#/import/deck">${esc(tr("Import decklist …"))}</a></div>`;
  if (decks.length) {
    const ids = shown.map(d => d.id), n = selIds.filter(i => decks.some(d => d.id === i)).length;
    const all = ids.length && ids.every(i => selIds.includes(i));
    html += selecting
      ? `<div class="dk-selbar"><span>${esc(n ? t("dk_selected", { n }) : t("dk_tap_select"))}</span>` +
        `<button class="key" data-selall>${esc(all ? t("dk_none_sel") : t("dk_all_sel"))}</button><button class="key on" data-seldone>${esc(tr("Done"))}</button></div>` +
        `<div class="dk-selkeys"><a class="key${n ? "" : " off"}" href="#/import/deck-export?ids=${encodeURIComponent(selIds.join(","))}"${n ? "" : ' aria-disabled="true"'}>${esc(tr("Export decklist") + (n ? `  (${n})` : ""))}</a>` +
        `<a class="key${n ? "" : " off"}" href="#/import/deck-image?ids=${encodeURIComponent(selIds.join(","))}"${n ? "" : ' aria-disabled="true"'}>${esc(tr("Deck overview as image") + (n ? `  (${n})` : ""))}</a>` +
        `<button class="key danger${n ? "" : " off"}" type="button" data-seldel${n ? "" : ' disabled aria-disabled="true"'}>${esc(n ? t("dk_del_n", { n }) : t("dk_del_none"))}</button></div>`
      : `<div class="dk-strip dk-find"><input class="search dk-q" type="search" data-dq enterkeyhint="search" value="${esc(findQ)}" ` +
        `placeholder="${esc(tr("Search decks …"))}" aria-label="${esc(tr("Search decks …"))}">` +
        `<button class="pill adv dk-select" data-select type="button">${esc(tr("Select"))}</button></div>`;   // like the library's strip
    // Built / Not built: two switches, both on from the start, each off on its own; on the phone a row of their own (A4)
    const sw = (k, on, label) => `<button type="button" class="dk-bsw${on ? " on" : ""}" data-bf="${k}" aria-pressed="${on}">` +
      `<span class="lamp${on ? " on" : ""}"></span><span>${esc(label)}</span></button>`;
    html += `<div class="dk-bfil">${sw("built", findBuilt, t("dk_f_built"))}${sw("not", findNot, t("dk_f_not"))}</div>`;
  }
  if (!decks.length) html += `<p class="dk-empty">${esc(t("dk_empty"))}</p>`;
  else if (!shown.length && (findQ.trim() || !findBuilt || !findNot)) html += `<p class="dk-empty">${esc(t("dk_nomatch"))}</p>`;
  else if (!shown.length && open) html += `<p class="dk-empty">${esc(t("dk_folder_empty"))}</p>`;
  html += `<div class="dk-tiles">${shown.map(tileHtml).join("")}</div>`;
  return html;
}

function folderPanel() {
  const e = folderEdit;
  return `<div class="dk-fedit"><input class="search" data-fname maxlength="40" placeholder="${esc(tr("Folder name …"))}" value="${esc(e.name)}">` +
    `<div class="dk-colors">${P.FOLDER_COLORS.map(([c, label]) => `<button class="dk-color${c.toLowerCase() === e.color.toLowerCase() ? " on" : ""}" data-color="${c}" aria-label="${esc(tr(label))}"><i style="color:${c}">◆</i></button>`).join("")}</div>` +
    `<div class="dk-keys">${e.old ? `<button class="key danger" data-fdel>${esc(tr("Delete folder (decks stay)"))}</button>` : ""}` +
    `<button class="key" data-fcancel aria-label="${esc(t("dk_cancel"))}">✕</button><button class="key on" data-fsave aria-label="${esc(tr("Save"))}">✓</button></div></div>`;
}

function tileHtml(d) {
  const rs = rowsOf(d);
  const info = P.tileInfo(d, rs, own.id, own.name, { game: game(), db: ctx.cards.deckDb?.(d.format), cover: coverRows(d, rs)[0] || null });
  const img = info.art ? ctx.cards.image(info.art, "normal") : "";
  const pips = info.identity ? [...info.identity].map(c => `<i class="ms">${esc(c)}</i>`).join("") : "";
  const sel = selecting ? (selIds.includes(d.id) ? " dk-tsel" : " dk-tunsel") : "";
  return `<div class="dk-tile${sel}" data-deck="${esc(d.id)}"><button class="dk-open" data-open="${esc(d.id)}">` +
    `<span class="dk-art">${img ? `<img loading="lazy" alt="" crossorigin="anonymous" src="${esc(img)}">` : ""}</span>` +
    `<span class="dk-tname">${esc(d.name)}</span>` +
    `<span class="dk-tsub">${esc([fmtName(d.format), (info.size ? `${info.count}/${info.size}` : info.count === 1 ? t("dk_card1") : t("dk_cards", { n: info.count }))].filter(Boolean).join(" · "))}</span>` +
    `<span class="dk-tfig">${priced ? `<b>${esc(money(info.price))}</b>` : ""}<span class="mcost">${pips}</span>` +
    `${info.bracket ? `<small>${esc(tr("Bracket"))} ${info.bracket}</small>` : ""}</span>` +
    `<span class="dk-built${d.built ? " on" : ""}">${esc(d.built ? tr("BUILT") : tr("NOT BUILT"))}</span></button>` +
    // the same chip as in the editor on every deck, a tap switches (Oliver 05.12.) – its own button beside the tile's,
    // so the tap never opens the deck; none while picking decks and none outside Full Orbit
    (selecting ? "" : shareChip(d, `data-tshare="${esc(d.id)}"`)) +
    `<button class="dk-more" data-menu="${esc(d.id)}" aria-label="${esc(t("dk_menu"))}">⋯</button></div>`;
}

// the desktop's right-click menu on a deck, as a sheet (no veil): open, order, folder, version, built, delete
function deckMenu(id, sub = "") {
  const d = decks.find(x => x.id === id);
  if (!d) return;
  const fl = P.folders(st, decks, game());
  const b = (act, label, extra = "", cls = "") => `<button class="lrow${cls}" data-act="${act}"${extra}><span>${esc(label)}</span></button>`;
  let body = `<div class="list dk-menu">`;
  if (sub === "move") {
    body += fl.map(f => b("to", `◆ ${f}`, ` data-f="${esc(f)}"${d.folder === f ? " disabled" : ""}`)).join("") +
      (d.folder ? b("to", tr("No folder"), ` data-f=""`) : "") + b("newfolder", tr("New folder …"));
  } else if (sub === "delete") {
    body += `<p class="dk-hint">${esc(t("dk_delete_ask", { name: d.name }))}</p>` + b("delyes", t("dk_to_trash"), "", " danger") + b("back", t("dk_cancel"));
  } else {
    const shown = P.shownDecks(decks, st.deck_folder ?? null, st.deck_order || []).map(x => x.id), i = shown.indexOf(id);
    body += b("open", tr("Open")) +
      (i > 0 ? b("up", t("dk_move_up")) : "") + (i >= 0 && i < shown.length - 1 ? b("down", t("dk_move_down")) : "") +
      b("move", tr("Move to folder") + " …") + b("dup", tr("Duplicate as new version")) + b("compare", tr("Compare with …")) +
      `<button class="lrow dk-sw${d.built ? " on" : ""}" data-act="built"><span class="lamp${d.built ? " on" : ""}"></span><span>${esc(tr("Built (cards in use)"))}</span></button>` +
      b("delete", tr("Delete …"), "", " danger");
  }
  body += `</div>`;
  const sh = ctx.ui.sheet({ title: d.name, body });
  sh.el.addEventListener("click", async ev => {
    const k = ev.target.closest("[data-act]");
    if (!k || k.disabled) return;
    const act = k.dataset.act;
    if (act === "move" || act === "delete") { sh.close(); setTimeout(() => deckMenu(id, act), 260); return; }
    if (act === "back") { sh.close(); setTimeout(() => deckMenu(id), 260); return; }
    sh.close();
    await deckAction(d, act, k.dataset.f);
  });
}

async function deckAction(d, act, folder) {
  if (act === "open") return ctx.nav.go("#/decks/" + encodeURIComponent(d.id));
  if (act === "compare") return compareWith(d);
  if (act === "up" || act === "down") {
    const shown = P.shownDecks(decks, st.deck_folder ?? null, st.deck_order || []).map(x => x.id);
    const order = P.moveBy(shown, st.deck_order || [], d.id, act === "up" ? -1 : 1);
    if (order) { st.deck_order = order; await saveSettings(["deck_order"]); }
  } else if (act === "to") {
    await moveDeck(d, folder || null);
  } else if (act === "newfolder") {
    folderEdit = { old: "", name: "", color: P.nextColor(st), deck: d.id };
  } else if (act === "dup") {
    const nw = P.duplicateVersion(d, decks);
    await saveDeck(nw);
    ctx.ui.toast(t("dk_new_version", { name: nw.name }));
  } else if (act === "built") {
    await setBuilt(d, !d.built);
  } else if (act === "delyes") {
    await trashDecks([d]);
    ctx.ui.toast(t("dk_deleted", { name: d.name }));
    if (ed && ed.deck.id === d.id) { ed = null; dropDraft(); ctx.nav.replace("#/decks"); return; }
  }
  draw();
}

// each deck to the trash, then once: a shared one is gone at the friends' too (the game's decks post anew, none left:
// taken back – logic/sharing.js sendDecks); no connection: the next round does it (lead 10.12.2026, PC = web)
async function trashDecks(list) {
  for (const d of list) {
    await Trash.put(ctx.store, "deck", d.name, d);
    await D.remove(ctx.store, d.id);
  }
  const gone = new Set(list.map(d => d.id));
  decks = decks.filter(x => !gone.has(x.id));
  selIds = selIds.filter(i => !gone.has(i));
  if (list.some(d => d.shared)) resendDecks().catch(e => console.error("decks share", e));
}
async function resendDecks() {
  const [SH, R, RL] = await Promise.all([import("../logic/sharing.js"), import("../logic/relay.js"), import("./relay-ui.js")]);
  let net = null;
  try { net = R.relayClient(); } catch (e) { /* no mailbox in this version */ }
  const storeOf = await RL.storesOf(ctx);
  await (shareQ = shareQ.catch(() => {}).then(() => SH.sendDecks({ G: ctx.store.global, net, storeOf, game: game(), games: storeOf.games(), cardRow: rowOf })));
}

// "Delete (n)" in the selection bar: one question (one deck: the known one with its name), then all to the trash,
// the selection ends (lead 10.12.2026; texts = PC, scanner)
function deleteSelected() {
  const list = selIds.map(i => decks.find(d => d.id === i)).filter(Boolean);
  if (!list.length) return;
  const n = list.length;
  const b = (act, label, cls = "") => `<button class="lrow${cls}" data-act="${act}"><span>${esc(label)}</span></button>`;
  const ask = n === 1 ? t("dk_delete_ask", { name: list[0].name }) : t("dk_delete_ask_n", { n });
  const body = `<div class="list dk-menu"><p class="dk-hint">${esc(ask)}</p>` + b("delyes", t("dk_to_trash"), " danger") + b("back", t("dk_cancel")) + `</div>`;
  const sh = ctx.ui.sheet({ title: n === 1 ? list[0].name : t("dk_del_title"), body });
  sh.el.addEventListener("click", async ev => {
    const k = ev.target.closest("[data-act]");
    if (!k) return;
    sh.close();
    if (k.dataset.act !== "delyes") return;
    await trashDecks(list);
    ctx.ui.toast(n === 1 ? t("dk_deleted_1") : t("dk_deleted_n", { n }));
    selecting = false; selIds = [];
    draw();
  });
}

async function moveDeck(d, folder) {
  if (folder) d.folder = folder; else delete d.folder;
  if (ed && ed.deck.id === d.id) { if (folder) ed.deck.folder = folder; else delete ed.deck.folder; }
  await saveDeck(d);
  ctx.ui.toast(folder ? t("dk_moved", { name: d.name, folder }) : t("dk_unfiled", { name: d.name }));
}

async function setBuilt(d, on) {
  for (const x of [d, ed?.deck, ed?.orig]) if (x && x.id === d.id) x.built = !!on;
  await saveDeck(ed && ed.orig.id === d.id ? ed.orig : d);
  ctx.ui.toast(on ? tr("Marked as built – these cards now count as in use.") : tr("No longer marked as built – the cards are free again."));
}

// what Brew needs from the page: the collection, the card data, a new deck that opens in the deck builder
function brewEnv() {
  return {
    ctx, t, w, own, rowOf, packRows,
    newDeck: (name, fmt) => D.newDeck(name, fmt, game()),
    addCard: (deck, sid, n) => D.addCard(deck, sid, n),
    create: async (deck, toast) => {
      if (st.deck_folder) deck.folder = st.deck_folder;
      await saveDeck(deck);
      ctx.nav.go("#/decks/" + encodeURIComponent(deck.id));
      if (toast) ctx.ui.toast(toast);
    },
  };
}

async function newDeck() {
  const d = D.newDeck(tr("New deck"), null, game());
  if (st.deck_folder) d.folder = st.deck_folder;
  await saveDeck(d);
  ctx.nav.go("#/decks/" + encodeURIComponent(d.id));
}

// ---------- the editor ----------
async function openEditor(id) {
  if (ed && ed.orig.id === id && !ed.view) return;   // already open (tab change, back from the card page)
  const orig = decks.find(d => d.id === id);
  if (!orig) { ed = null; ctx.nav.replace("#/decks"); return; }
  const draft = readDraft();
  const deck = structuredClone(draft && draft.id === id ? draft : orig);
  ed = { deck, orig, hist: new P.History(orig), open: null, ask: null, filter: null, picked: null, q: "", mode: "mine",
         sort: "auto", rev: false, ident: true, results: null, hint: "", subset: null,
         alt: null, altKinds: new Set(), altWhy: new Map(), up: false, ups: null, upOpen: null };
  if (draft && draft.id === id) ed.hist.push(deck);
  dropDraft();
}
// a deck a friend shares with me (#/decks/friend/<address>/<game>/<deck id>): the copy here, looked at like an own deck
// with my card pack, my collection and my prices – never edited, never saved (PC: library's desk-deckteilen)
async function openFriendDeck(code, g, id) {
  code = decodePart(code || ""); g = decodePart(g || ""); id = decodePart(id || "");
  if (ed?.view && ed.orig.id === id && ed.view.code === code) return;
  const entry = g === game() ? (await DF.friendDecks(x => ctx.store.forGame(x), g, code)).find(d => d.id === id) : null;
  // gone (the sharing ended) or another game: nothing to show – back to Orbit, after this page has finished showing
  if (!entry) { ed = null; setTimeout(() => ctx.nav.replace("#/orbit"), 0); return; }
  let name = "";
  try { const R = await import("../logic/relay.js"); name = (await R.friends({ G: ctx.store.global })).find(f => f.code === code)?.name || R.pretty(code); } catch (e) { name = ""; }
  const deck = DF.toDeck(entry, ctx.cards.raw?.() || null, { by: name, code, game: g });
  ed = { deck, orig: deck, hist: new P.History(deck), view: { code, name, game: g }, open: null, ask: null, filter: null, picked: null, q: "",
         mode: "mine", sort: "auto", rev: false, ident: true, results: null, hint: "", subset: null,
         alt: null, altKinds: new Set(), altWhy: new Map(), up: false, ups: null, upOpen: null };
}
const tab = () => ["list", "search", "info"].includes(params.query.tab) && !(ed?.view && params.query.tab === "search") ? params.query.tab : "list";
const edUrl = (tb = "") => (ed.view ? `#/decks/friend/${encodeURIComponent(ed.view.code)}/${encodeURIComponent(ed.view.game)}/${encodeURIComponent(ed.orig.id)}`
  : `#/decks/${encodeURIComponent(ed.orig.id)}`) + (tb ? `?tab=${tb}` : "");

// Deck info's top on a friend's deck: whose it is (the owner's share control is the chip in the head, see shareChip)
function shareBox(deck) {
  if (ed.view) return `<section class="dk-sec ds-box"><h3>${esc(t("ds_with_you"))}</h3><p class="dk-p">${esc(t("ds_with_you_line", { name: ed.view.name }))}</p></section>`;
  return "";
}
// chip instead of switch (Oliver 05.12.2026, legal 05.12.; PC = web, library): right behind the deck's name, one place.
// Dimmed „Share with friends“ = not shared, normal „Shared with friends“ = shared; a tap switches (also back).
// Oliver 05.12. 02:58: in Core and Near Orbit there is no chip at all (and no „Only in Full Orbit“ line).
function shareChip(d = ed.orig, attr = "data-dsshare") {
  if (!fullOrbit) return "";
  const on = !!d.shared, label = t(on ? "ds_shared" : "ds_share");
  return `<button type="button" class="pill ds-chip${on ? " on" : ""}" ${attr} aria-pressed="${on}" ` +
    `title="${esc(label)}" aria-label="${esc(label)}">${esc(label)}</button>`;
}
// the chip: logic/sharing.js setItem("deck") – saves the flag on the deck and posts (or takes back) the game's decks
const flag = (d, on) => { if (on) d.shared = true; else delete d.shared; };
// taps come faster than the network: the chip flips at once, the saving runs one after the other in tap order
let shareQ = Promise.resolve();
const setShared = (d, on) => (shareQ = shareQ.catch(() => {}).then(() => setSharedNow(d, on)));
async function setSharedNow(d, on) {
  const [SH, R, RL, I] = await Promise.all([import("../logic/sharing.js"), import("../logic/relay.js"), import("./relay-ui.js"), import("../i18n.js")]);
  let net = null;
  try { net = R.relayClient(); } catch (e) { /* no mailbox in this version */ }
  const storeOf = await RL.storesOf(ctx);
  await SH.setItem({ G: ctx.store.global, net, storeOf, game: game(), games: storeOf.games(), tr: I.tr, t: I.t, cardRow: rowOf }, "deck", d.id, game(), on);
  if (on) d.shared = true; else delete d.shared;   // the same flag in the page's copy of the deck
  if (ed && !ed.view && ed.deck.id === d.id) { if (on) ed.deck.shared = true; else delete ed.deck.shared; }
}

function changed() {
  ed.deck.updated = Date.now() / 1000;
  ed.hist.push(ed.deck);
  draw();
}

function editorHtml() {
  if (ed.view) return viewHtml();
  const deck = ed.deck, rs = rowsOf(deck), a = analyze(deck, rs);
  const fmts = G().formats;
  const ok = a.size_ok ?? (a.size && a.count === a.size);
  const cm = (deck.commanders || []).map(s => rs[s]?.name).filter(Boolean);
  let html = `<div class="dk-head"><div class="dk-nrow"><input class="search dk-name" data-name maxlength="80" value="${esc(deck.name)}" aria-label="${esc(t("dk_name"))}">` +
    `${shareChip()}</div>` +
    // the format as an in-app list under the row (no system menu: pop-up rule, lead 03.11.)
    `<div class="dk-frow">${ddButton(esc(fmtName(deck.format) || t("dk_format")), `class="dk-fmt" data-fmtdd aria-label="${esc(t("dk_format"))}"`)}` +
    `<button class="key" data-step="-1"${ed.hist.can(-1) ? "" : " disabled"} aria-label="${esc(t("dk_undo"))}">↶</button>` +
    `<button class="key" data-step="1"${ed.hist.can(1) ? "" : " disabled"} aria-label="${esc(t("dk_redo"))}">↷</button>` +
    `<button class="key" data-emenu aria-label="${esc(t("dk_menu"))}">⋯</button></div>` +
    `<div class="dk-sum"><b class="${ok ? "ok" : ""}">${esc(a.count)}${a.size ? " / " + esc(a.size) : ""}</b>` +
    (a.identity ? `<span class="mcost">${[...a.identity].map(c => `<i class="ms">${esc(c)}</i>`).join("")}</span>` : "") +
    (priced ? `<span>${esc(money(a.price))}</span>` : "") +
    (deck.format === "commander" ? `<span>${esc(tr("Bracket"))} ${a.bracket}</span>` : "") + `</div>` +
    (deck.format === "commander" ? `<div class="dk-cmdr"><span>${esc(tr("Commander"))}:</span> <b>${esc(cm.length ? cm.join(" + ") : tr("none yet"))}</b></div>` : "") +
    `<div class="dk-keys dk-savekeys"><button class="key on" data-save${ed.hist.dirty ? "" : " disabled"}>${esc(tr("Save"))}</button>` +
    `<button class="key" data-discard${ed.hist.dirty ? "" : " disabled"}>${esc(tr("Discard"))}</button></div>` +
    (ed.hist.dirty ? `<p class="dk-dirty">● ${esc(t("dk_unsaved"))}</p>` : "") + `</div>`;
  const tabs = [["list", tr("List")], ["search", t("dk_tab_search")], ["info", tr("Deck info")]];
  html += `<div class="seg dk-tabs">${tabs.map(([k, l]) => `<button data-tab="${k}"${k === tab() ? ' class="on"' : ""}>${esc(l)}</button>`).join("")}</div>`;
  if (tab() === "info") {
    html += `<div class="dk-info">${shareBox(deck)}${Info.render(a, { t, lang: ctx.lang(), money, priced, deck, rows: rs, game: game(), picked: ed.picked })}</div>`;
  } else if (tab() === "search") html += searchHtml(a);
  else html += listHtml(rs);
  return html;
}

// a friend's deck: the same summary, list and deck info – without name field, format, undo, menu, save; „Back“ instead
function viewHtml() {
  const deck = ed.deck, rs = rowsOf(deck), a = analyze(deck, rs);
  const ok = a.size_ok ?? (a.size && a.count === a.size);
  const cm = (deck.commanders || []).map(s => rs[s]?.name).filter(Boolean);
  // PC: „Back“ where „All decks“ stands, then the name big, „Shared by … · view only“ small beside/under it
  let html = `<div class="dk-head ds-view"><div class="ds-vhead"><button class="key" data-dsback>← ${esc(t("ds_back"))}</button>` +
    `<h2 class="ds-vname">${esc(deck.name)}</h2></div>` +
    `<p class="ds-by">${esc(t("ds_by", { name: ed.view.name }))}${deck.format ? ` · ${esc(fmtName(deck.format))}` : ""}</p>` +
    `<div class="dk-sum"><b class="${ok ? "ok" : ""}">${esc(a.count)}${a.size ? " / " + esc(a.size) : ""}</b>` +
    (a.identity ? `<span class="mcost">${[...a.identity].map(c => `<i class="ms">${esc(c)}</i>`).join("")}</span>` : "") +
    (priced ? `<span>≈ ${esc(money(a.price))}</span>` : "") +
    (deck.format === "commander" ? `<span>${esc(tr("Bracket"))} ${a.bracket}</span>` : "") + `</div>` +
    (deck.format === "commander" ? `<div class="dk-cmdr"><span>${esc(tr("Commander"))}:</span> <b>${esc(cm.length ? cm.join(" + ") : tr("none yet"))}</b></div>` : "") + `</div>`;
  const tabs = [["list", tr("List")], ["info", tr("Deck info")]];
  html += `<div class="seg dk-tabs">${tabs.map(([k, l]) => `<button data-tab="${k}"${k === tab() ? ' class="on"' : ""}>${esc(l)}</button>`).join("")}</div>`;
  if (tab() === "info") html += `<div class="dk-info">${shareBox(deck)}${Info.render(a, { t, lang: ctx.lang(), money, priced, deck, rows: rs, game: game(), picked: ed.picked })}</div>`;
  else html += `<h3 class="sec ds-all">${esc(t("ds_all_cards"))}</h3>` + listHtml(rs);
  return html;
}

// the editor's ⋯ (the desktop's "Versions ▾" + export menu + delete): one sheet
function editorMenu(sub = "") {
  const d = ed.deck, fl = P.folders(st, decks, game());
  const b = (act, label, extra = "", cls = "") => `<button class="lrow${cls}" data-act="${act}"${extra}><span>${esc(label)}</span></button>`;
  let body = `<div class="list dk-menu">`;
  if (sub === "move") {
    body += fl.map(f => b("to", `◆ ${f}`, ` data-f="${esc(f)}"${d.folder === f ? " disabled" : ""}`)).join("") +
      (d.folder ? b("to", tr("No folder"), ` data-f=""`) : "");
  } else if (sub === "delete") {
    body += `<p class="dk-hint">${esc(t("dk_delete_ask", { name: d.name }))}</p>` + b("delyes", t("dk_to_trash"), "", " danger") + b("back", t("dk_cancel"));
  } else {
    body += b("version", ed.hist.dirty ? tr("Save changes as a new version (original stays)") : tr("Duplicate as new version")) +
      `<button class="lrow dk-sw${ed.orig.built ? " on" : ""}" data-act="built"><span class="lamp${ed.orig.built ? " on" : ""}"></span><span>${esc(tr("Built (cards in use)"))}</span></button>` +
      b("compare", tr("Compare with …")) + b("move", tr("Move to folder") + " …") + b("copy", tr("To clipboard (Moxfield/Arena text)")) +
      b("image", tr("Share as image …")) + b("more", tr("More options (Import/Export) …")) +
      b("delete", tr("Delete …"), "", " danger");
  }
  body += `</div>`;
  const sh = ctx.ui.sheet({ title: d.name, body });
  sh.el.addEventListener("click", async ev => {
    const k = ev.target.closest("[data-act]");
    if (!k || k.disabled) return;
    const act = k.dataset.act;
    if (act === "move" || act === "delete") { sh.close(); setTimeout(() => editorMenu(act), 260); return; }
    if (act === "back") { sh.close(); setTimeout(() => editorMenu(), 260); return; }
    sh.close();
    if (act === "version") {   // save_as_version: the current state as a new version, the original stays as saved
      const nw = P.duplicateVersion(ed.deck, decks);
      await saveDeck(nw);
      ed = null;
      ctx.ui.toast(t("dk_new_version", { name: nw.name }));
      ctx.nav.replace("#/decks/" + encodeURIComponent(nw.id));
      return;
    }
    if (act === "built") { await setBuilt(ed.orig, !ed.orig.built); draw(); return; }
    if (act === "compare") { if (ed.hist.dirty) await save(); return compareWith(ed.orig); }
    if (act === "image" || act === "more") {   // _to_export: save first so the current state arrives there
      if (ed.hist.dirty) await save();
      return ctx.nav.go(`#/import/${act === "image" ? "deck-image" : "deck-export"}?ids=${encodeURIComponent(ed.orig.id)}`);
    }
    if (act === "to") { await moveDeck(ed.orig, k.dataset.f || null); draw(); return; }
    if (act === "copy") {
      try { await navigator.clipboard.writeText(D.toText(ed.deck, rowsOf(ed.deck))); ctx.ui.toast(tr("Deck list copied – paste it e.g. into Moxfield under “Import”.")); }
      catch { ctx.ui.toast(t("dk_copy_failed")); }
      return;
    }
    if (act === "delyes") await deckAction(ed.orig, "delyes");
  });
}

async function save() {
  if (!ed.hist.dirty) return;
  const keep = { built: ed.orig.built, tokens: ed.orig.tokens };
  const deck = structuredClone(ed.deck);
  Object.assign(ed.orig, deck);   // orig.clear(); orig.update(deck) – same object in `decks`
  for (const k of Object.keys(ed.orig)) if (!(k in deck)) delete ed.orig[k];
  if (keep.built !== undefined) ed.orig.built = keep.built;
  await saveDeck(ed.orig);
  ed.hist.markSaved();
  dropDraft();
  ctx.ui.toast(tr("Deck saved."));
  draw();
}
function discard() {
  ed.deck = structuredClone(ed.orig);
  ed.hist = new P.History(ed.orig);
  rows = {};
  dropDraft();
  draw();
}

// ---------- the list tab ----------
function listHtml(rs) {
  const deck = ed.deck, usage = P.builtUsage(decks, Object.assign({}, ...decks.map(rowsOf)), deck.id);
  const all = P.listRows(deck, rs, own, { game: game(), sort: st.deck_list_sort, usage });
  const swap = ed.view ? {} : P.swappable(deck, rs, own), nSwap = Object.keys(swap).length;
  const missing = all.filter(x => !x.head && !["✓", "≈"].includes(x.own));
  const inuse = all.filter(x => !x.head && x.inUse.length);
  let html = "";
  if (nSwap) html += `<button class="key wide dk-swap" data-swap>${esc(t("dk_swap", { n: nSwap }))}</button>`;
  if (ed.ask?.kind === "swap") {
    html += `<div class="dk-ask"><b>${esc(t("dk_heads_up"))}</b><p>${esc(ed.ask.pins === 1 ? t("dk_pin1") : t("dk_pins", { n: ed.ask.pins }))} ` +
      `${esc(t("dk_pin_stays"))}</p><div class="dk-keys"><button class="key" data-swapall="free">${esc(t("dk_only_free"))}</button>` +
      `<button class="key on" data-swapall="all">${esc(t("dk_switch_all"))}</button></div></div>`;
  }
  const chips = [["missing", `✗ ${t("dk_f_missing")}`, missing.length], ["inuse", `⚑ ${t("dk_f_inuse")}`, inuse.length]].filter(c => c[2]);
  if (chips.length || missing.length) {
    html += `<div class="dk-filters">${chips.map(([k, l, n]) => `<button class="pill${ed.filter === k ? " on" : ""}" data-filter="${k}">${esc(l)}<small>${n}</small></button>`).join("")}` +
      (missing.length && !ed.view ? `<button class="pill" data-tolist>${esc(t("dk_to_list", { n: missing.reduce((s, x) => s + (x.count - Math.min(x.count, own.name[x.r.name] || 0)), 0) }))}</button>` : "") + `</div>`;
  }
  const cols = [[0, "×"], [1, tr("Card")], [3, t("dk_col_price")], [4, t("dk_col_own")]].filter(([c]) => priced || c !== 3);
  const s = st.deck_list_sort;
  html += `<div class="dk-lhead">${cols.map(([c, l]) => `<button data-sort="${c}" class="${s && s[0] === c ? "on" : ""}">${esc(l)}${s && s[0] === c ? (s[1] ? " ▼" : " ▲") : ""}</button>`).join("")}</div>`;
  const keep = ed.filter === "missing" ? x => !["✓", "≈"].includes(x.own) : ed.filter === "inuse" ? x => x.inUse.length : () => true;
  let shown = [];
  for (let i = 0; i < all.length; i++) {
    const x = all[i];
    if (x.head) { const items = []; for (let j = i + 1; j < all.length && !all[j].head; j++) if (keep(all[j])) items.push(all[j]); if (items.length) shown.push(x, ...items); }
  }
  if (!all.length) html += `<p class="dk-empty">${esc(t("dk_list_empty"))}</p>`;
  html += `<div class="dk-list">`;
  for (const x of shown) {
    if (x.head) { html += `<h3 class="sec">${esc(w(x.label))} <small>(${x.n})</small></h3>`; continue; }
    const key = `${x.sid}|${x.board}`, open = ed.open === key;
    const mark = ["✓", "≈"].includes(x.own) ? "ok" : x.own === "⚑" ? "use" : "miss";
    html += `<div class="dk-row${open ? " open" : ""}"><button class="dk-rmain" data-row="${esc(key)}">` +
      `<span class="dk-n">${Math.trunc(Number(x.count)) || 0}×</span><span class="dk-rname">${esc(x.r.name)}${G().deckCostColumn ? `<span class="mcost">${sym((x.r.mana_cost || "").split(" // ")[0])}</span>` : ""}</span>` +
      (priced ? `<span class="dk-rp">${esc(money(x.price))}</span>` : "") + `<span class="dk-own ${mark}">${esc(x.own)}</span></button>` +
      (open ? rowKeys(x) : "") + `</div>`;
  }
  return html + `</div>`;
}

const SYM = { T: "↷", Q: "↶", S: "❄" };   // like the card page: grey round marks, no colours
const sym = s => esc(s).replace(/\{([^}]+)\}/g, (_, v) => { const k = v.toUpperCase(); return `<i class="ms${k.length > 2 ? " w" : ""}">${SYM[k] || k.replace("/", "")}</i>`; });

// a deck-list row's keys (the desktop's row buttons and right-click menu): − + · print · move · remove · card page
function rowKeys(x) {
  const boards = [["main", tr("To deck")], ["side", tr("To sideboard")], ["maybe", tr("To maybeboard")]].filter(([b]) => b !== x.board);
  const isCmdr = x.board === "commander";
  let h = `<div class="dk-rkeys">`;
  if (!isCmdr) h += `<button class="key" data-chg="-1" aria-label="−">−</button><button class="key" data-chg="1" aria-label="+">+</button>`;
  h += `<button class="key" data-chg="-999">${esc(isCmdr ? t("dk_remove_cmdr") : tr("Remove from deck"))}</button>`;
  if (!isCmdr) h += boards.map(([b, l]) => `<button class="key" data-mv="${b}">${esc(l)}</button>`).join("");
  if (!isCmdr && G().deckExtras.includes("commander") && canLead(x.r)) h += `<button class="key" data-cmdr>${esc(tr("As commander"))}</button>`;
  h += `<button class="key${ed.alt && ed.alt.id === x.sid ? " on" : ""}" data-alt>⇄ ${esc(tr("Alternatives"))}</button>`;
  h += `<button class="key" data-print>${esc(t("dk_print_key", { p: x.pinned ? `${String(x.r.set_code || "").toUpperCase()} #${x.r.number || ""}` : t("dk_any_short") }))}</button>` +
    `<a class="key" href="#/card/${encodeURIComponent(x.sid + "_0")}">${esc(t("dk_card_page"))}</a>`;
  if (x.inUse.length) h += `<p class="dk-hint">${esc(tr("In a built deck: ") + x.inUse.map(([d, k]) => `${d} (${k}×)`).join(", "))}</p>`;
  if (ed.ask?.kind === "print" && ed.ask.key === `${x.sid}|${x.board}`) h += printPick(x);
  return h + `</div>`;
}
const canLead = r => /Legendary/.test(r.type_line || "") && /Creature|Planeswalker/.test(r.type_line || "") || /can be your commander/.test(r.oracle_text || "");

// the pin's printing list (openPinPick): "any printing" – or exactly one, as the card page's strip (ui.js printStripHtml:
// one per set + number, English first), the pinned one lit and in the middle; yours marked ✓
function printPick(x) {
  const prints = stripPrints(ctx.cards, x.sid + "_0");
  const sidOf = p => p.id.replace(/_\d+$/, "");
  return `<div class="dk-prints"><button class="pill${x.pinned ? "" : " on"}" data-pin="">${esc(t("dk_any_print"))}</button>` +
    printStripHtml(prints, { me: p => x.pinned && sidOf(p) === x.sid, attrs: p => `data-pin="${esc(sidOf(p))}"`, image: p => ctx.cards.image(p, "small"),
                             price: p => priced ? ctx.money(ctx.prices?.get(p.id)?.all || p) || "" : "", mark: p => own.id[sidOf(p)] ? " ✓" : "" }) + `</div>`;
}

// ---------- the advanced search (library's lib-adv.js with its own owner – the desktop's AdvBackend kind "deck") ----------
// The state per game, kept like the desktop's (settings "deck_adv" = {game: state}); the sheet's "Deck" section says
// whether the commander's color identity applies. The chip row is one element that survives the page's redraws (lib-adv
// hangs its tap listener on it once).
let advStates = null, advOwner = null;
const advChips = (() => { let el = null; return () => el || (el = Object.assign(document.createElement("div"), { className: "advchips dk-advchips" })); })();
function advState() {
  const gk = game();
  advStates = advStates || {};
  if (!advStates[gk]) advStates[gk] = (st.deck_adv && st.deck_adv[gk] && Adv.load(st.deck_adv[gk], gk, "deck")) || Adv.empty(gk, "deck");
  return advStates[gk];
}
function owner() {
  if (advOwner && advOwner._game === game()) return advOwner;
  if (advOwner) resetUndo(advOwner);
  advOwner = {
    _game: game(),
    game: () => game(),
    state: () => advState(),
    set: s => {
      advStates[game()] = s;
      st.deck_adv = { ...(st.deck_adv || {}), [game()]: Adv.save(s) };
      saveSettings(["deck_adv"]).catch(e => console.warn("deck adv", e));
      if (ed) { ed.results = null; draw(); }
    },
    query: () => ed?.q || "",
    setQuery: text => { if (ed) { ed.q = text; ed.results = null; draw(); } },
    cards: () => ctx.cards.raw?.() || null,
    chipsEl: advChips(),
    openSheet: id => openSheet(id),
  };
  return advOwner;
}

// ---------- the search tab ----------
let allMemo = null;
function packRows() {
  const c = ctx.cards.raw?.();
  if (!c?.pack) return [];
  if (allMemo?.cards !== c) allMemo = { cards: c, rows: printRows(c, printIndices(c), { price: id => ctx.prices.get(id)?.all || null }) };
  return allMemo.rows;
}
let qctx = null;
function runSearch() {
  const deck = ed.deck, gk = game(), gq = GAMES[gk] || GAMES.mtg;
  const raw = ctx.cards.raw?.();
  if (!raw?.pack) { ed.results = []; ed.hint = t("dk_no_pack"); return; }
  if (qctx?.[0] !== raw) qctx = [raw, ctxFrom(raw)];
  const adv = advState();
  const { f, text } = queryFilters(ed.q, Adv.toAdv(adv, gk), gq, qctx[1]);
  f.no_tokens = true;
  const fmt = deck.format;
  if (fmt && !G().openFormats.includes(fmt)) (f.formats = f.formats || []).push(fmt);
  const a = analyze(deck);
  if (fmt === "commander" && deck.commanders?.length && Adv.display(adv).ident !== false) f.identity = a.identity;
  const price = r => { const p = r.prices || ctx.prices.get(r.id)?.all; return p ? p.eur ?? p.eur_foil ?? null : null; };
  let pool;
  if (ed.mode === "mine") pool = Object.keys(own.id).map(s => rowOf(s)).filter(Boolean);
  else pool = packRows();
  let sort = ed.sort;
  if (sort === "auto") sort = text ? "relevance" : (G().deckExtras.includes("brew") ? "edhrec" : "new");
  const opts = { game: gq, text, price, count: r => own.id[String(r.id).replace(/_\d+$/, "")] || 0, reverse: ed.rev };
  const hit = matcher(f, text, opts);
  if (ed.alt) return runAlternatives(hit, opts, text);
  const sorted = sortRows(pool.filter(hit), sort, opts);
  const seen = new Set(), out = [];
  for (const r of sorted) { if (seen.has(r.name)) continue; seen.add(r.name); out.push(r); if (out.length >= 150) break; }
  ed.results = out;
  if (!text && ed.sort === "auto" && !out.length && ed.mode === "mine") ed.hint = tr("Nothing in your collection yet – “All cards” shows everything.");
  else if (!text && ed.sort === "auto") ed.hint = G().deckExtras.includes("brew") ? t("dk_hint_edhrec") : t("dk_hint_new");
  else ed.hint = out.length === 1 ? t("dk_card1") : t("dk_cards", { n: out.length });
}

// alternatives to a card (Results.run alt_work): candidates by EDHREC popularity – from your collection, only the ones
// you don't have yet or all cards – ranked by similarity (logic/alternatives.js), the deck's own cards left out
// the key "Advanced search (n)" – bright while filters are on (lib.js / update_adv_btn)
function advButton() {
  const n = Adv.activeCount(advState(), game());
  return `<button class="key wide dk-advb${n ? " on" : ""}" data-advopen>${esc(word("Advanced search") + (n ? ` (${n})` : ""))}</button>`;
}

function runAlternatives(hit, opts, text) {
  const which = st.deck_alt_owned || "mine";
  const pool = which === "mine" ? Object.keys(own.id).map(s => rowOf(s)).filter(Boolean) : packRows();
  const cand = sortRows(pool.filter(hit), "edhrec", opts);
  const seen = new Set(), rowsU = [];
  for (const r of cand) {
    if (seen.has(r.name) || (which === "missing" && own.name[r.name])) continue;
    seen.add(r.name); rowsU.push(r);
    if (rowsU.length >= 4000) break;
  }
  const inDeck = Object.values(rowsOf(ed.deck)).map(r => r.name);
  const ranked = Alt.rank(ed.alt, rowsU, [...ed.altKinds], inDeck, game()).slice(0, 150);
  ed.altWhy = new Map(ranked.map(([r, , kinds]) => [r.id, Alt.KINDS.filter(([k]) => kinds.has(k)).map(([, l]) => w(l)).join(" · ")]));
  ed.results = ranked.map(x => x[0]);
  const where = { mine: t("dk_alt_where_mine"), missing: t("dk_alt_where_missing") }[which] || t("dk_alt_where_all");
  ed.hint = `${t("dk_alts", { n: ed.results.length })} ${where} · ${t("dk_alt_similar")}`;
  void text;
}

const SORTS = ["auto", "edhrec", "relevance", "name", "price", "mv", "type", "color", "rarity", "new"];
function searchHtml(a) {
  const deck = ed.deck;
  // the desktop's "Upgrades" button: the results become swap pairs (Magic: brew/suggestions exist only there)
  let html = G().deckExtras.includes("brew") ? `<div class="seg dk-smode"><button data-up="0"${ed.up ? "" : ' class="on"'}>${esc(t("dk_tab_search"))}</button>` +
    `<button data-up="1"${ed.up ? ' class="on"' : ""}>${esc(tr("Upgrades"))}</button></div>` : "";
  if (ed.up) return html + upgradesHtml(a);
  if (ed.results === null) runSearch();
  if (ed.alt) {
    const owned = [["mine", tr("In my collection")], ["missing", tr("Don't have")], ["all", tr("All cards")]];
    html += `<div class="dk-alt"><div class="dk-althead"><span>${esc(tr("Alternatives to"))}</span><b>${esc(ed.alt.name)}</b>` +
      `<button class="key" data-altoff aria-label="${esc(t("dk_alt_off"))}">✕</button></div>` +
      `<p class="dk-hint">${esc(t("dk_alt_which"))}</p><div class="dk-filters">` +
      Alt.KINDS.map(([k, l]) => `<button class="pill${ed.altKinds.has(k) ? " on" : ""}" data-altkind="${k}">${esc(w(l))}</button>`).join("") + `</div>` +
      `<div class="seg dk-mode">${owned.map(([k, l]) => `<button data-altown="${k}"${(st.deck_alt_owned || "mine") === k ? ' class="on"' : ""}>${esc(l)}</button>`).join("")}</div></div>`;
  }
  html += `<div class="dk-sbar"><input class="search" type="search" data-q enterkeyhint="search" value="${esc(ed.q)}" placeholder="${esc(t("dk_search_ph"))}">` +
    (ed.alt ? "" : `<div class="seg dk-mode"><button data-mode="mine"${ed.mode === "mine" ? ' class="on"' : ""}>${esc(tr("My collection"))}</button>` +
    `<button data-mode="all"${ed.mode === "all" ? ' class="on"' : ""}>${esc(tr("All cards"))}</button></div>` +
    `<div class="dk-srow">${ddButton(esc(t("dk_sort_" + ed.sort)), `data-sortdd aria-label="${esc(t("dk_sort"))}"`)}` +
    `<button class="key" data-rev aria-label="${esc(t("dk_reverse"))}">${ed.rev ? "↑" : "↓"}</button>` +
    `</div>`) + advButton() + `<div class="dk-advslot"></div>` +
    `</div><p class="dk-hint">${esc(ed.hint)}</p><div class="dk-results">`;
  for (const r of ed.results) {
    const sid = String(r.id).replace(/_\d+$/, "");
    const n = P.deckCount(deck, rowsOf(deck), r.name), mine = own.name[r.name] || 0, open = ed.open === "r|" + sid;
    const img = ctx.cards.image(r, "small");
    html += `<div class="dk-res${open ? " open" : ""}"><button class="dk-rmain" data-res="${esc(sid)}">` +
      `<span class="thumb">${img ? `<img loading="lazy" alt="" crossorigin="anonymous" src="${esc(img)}">` : ""}</span>` +
      `<span class="dk-rname">${esc(r.name)}<small>${esc(ed.alt ? ed.altWhy.get(r.id) || "" : r.type_line || "")}</small></span>` +
      `<span class="dk-rside">${n ? `<b>${esc(t("dk_in_deck", { n }))}</b>` : ""}${mine ? `<small>✓ ${mine}</small>` : ""}` +
      `${priced && (r.eur ?? r.eur_foil) != null ? `<small>${esc(money(r.eur ?? r.eur_foil))}</small>` : ""}</span></button>` +
      (open ? resKeys(r, sid, n) : "") + `</div>`;
  }
  return html + `</div>`;
}
// a result's keys (the desktop's detail buttons + result menu)
function resKeys(r, sid, n) {
  let h = `<div class="dk-rkeys"><button class="key on" data-add="main">${esc(tr("+ Add to deck"))}</button>`;
  if (n) h += `<button class="key" data-less>${esc(tr("One less in the deck"))}</button>`;
  if (G().deckExtras.includes("commander") && canLead(r)) h += `<button class="key" data-add="commander">${esc(tr("As commander"))}</button>`;
  h += `<button class="key" data-add="side">${esc(tr("To sideboard"))}</button><button class="key" data-add="maybe">${esc(tr("To maybeboard"))}</button>` +
    `<button class="key" data-add="exact">${esc(tr("Add exactly this printing"))}</button>` +
    `<a class="key" href="#/card/${encodeURIComponent(sid + "_0")}">${esc(t("dk_card_page"))}</a></div>`;
  return h;
}

// ---------- upgrades (suggest.upgrades: one swap per row – left out, right in) ----------
function runUpgrades(a) {
  const pool = Sg.ownedRows(own.id, rowOf);
  ed.ups = Sg.upgrades(ed.deck, rowsOf(ed.deck), a, pool, { game: game() }).map(x => ({ ...x, done: false, did: null }));
}
function upgradesHtml(a) {
  if (!ed.ups) runUpgrades(a);
  const n = ed.ups.length;
  let html = `<p class="dk-hint">${esc(n ? `${t("dk_ups", { n })} · ${tr("one swap per row: left out, right in")}` : tr("No upgrades found – your collection has nothing that makes this deck better."))}</p>`;
  const why = x => x.why.map(([k, v]) => k === "gap" ? `${tr("fills a gap:")} ${w(v.role)} (${v.have}/${v.target})` : tr("played a lot")).join(" · ");
  const card = (r, cls) => r ? `<a class="dk-upc ${cls}" href="#/card/${encodeURIComponent(r.id.replace(/_\d+$/, "") + "_0")}"><span class="dk-ptimg"><img loading="lazy" alt="" crossorigin="anonymous" src="${esc(ctx.cards.image(r, "small"))}"></span>` +
    `<span class="dk-upn">${esc(r.name)}</span>${priced && (r.eur ?? r.eur_foil) != null ? `<span class="dk-ptpr">${esc(money(r.eur ?? r.eur_foil))}</span>` : ""}</a>`
    : `<span class="dk-upc free"><span class="dk-ptimg"></span><span class="dk-upn">${esc(tr("free slot"))}</span></span>`;
  html += `<div class="dk-ups">`;
  ed.ups.forEach((x, i) => {
    html += `<div class="dk-up${x.done ? " done" : ""}"><div class="dk-uppair">${card(x.out, "out")}<span class="dk-uparr">→</span>${card(x.row, "in")}</div>` +
      `<p class="dk-hint">${esc(why(x))}</p><div class="dk-rkeys">` +
      `<button class="key${x.done ? "" : " on"}" data-upact="${i}">${esc(x.done ? tr("Undo") : x.out ? tr("Swap") : tr("Add"))}</button>` +
      (x.done ? `<span class="dk-hint">${esc(tr("swapped"))}</span>` : `<button class="key" data-upchoose="${i}">${esc(ed.upOpen === i ? tr("done") : tr("swap out another card …"))}</button>`) + `</div>`;
    if (ed.upOpen === i && !x.done) {
      html += `<div class="dk-filters">` + x.options.map(o => `<button class="pill${x.out && o.name === x.out.name ? " on" : ""}" data-upout="${i}" data-n="${esc(o.name)}">${esc(o.name)}</button>`).join("") +
        `<button class="pill${x.out ? "" : " on"}" data-upout="${i}" data-n="">${esc(tr("none – just add (free slot)"))}</button></div>`;
    }
    html += `</div>`;
  });
  return html + `</div>`;
}
// Swap (left out, right in) – or undo (Results.act_upgrade)
function upgradeAct(i) {
  const x = ed.ups[i], rs = rowsOf(ed.deck);
  if (!x) return;
  if (!x.done) {
    if (x.out) P.removeOne(ed.deck, rs, x.out);
    addCard(x.row.id.replace(/_\d+$/, ""), "main", true);
    x.done = true; x.did = x.out;
  } else {
    const inId = x.row.id.replace(/_\d+$/, "");
    P.removeOne(ed.deck, rowsOf(ed.deck), { ...x.row, id: inId });
    if (x.did) { const did = x.did.id.replace(/_\d+$/, ""); rowOf(did); D.addCard(ed.deck, did, 1, "main"); }
    x.done = false; x.did = null;
  }
  ed.upOpen = null;
  changed();
}

// ---------- compare ----------
function compareWith(d) {
  if (decks.length < 2) { ctx.ui.toast(tr("Comparing needs a second deck.")); return; }
  ctx.nav.go(`#/decks/${encodeURIComponent(d.id)}?view=compare&b=${encodeURIComponent(Cmp.defaultPartner(d, decks).id)}`);
}
function openCompare(a, b) {
  if (!decks.some(d => d.id === a)) return null;
  return { a, b: decks.some(d => d.id === b) ? b : Cmp.defaultPartner(decks.find(d => d.id === a), decks).id, side: "a" };
}
function compareHtml() {
  const da = decks.find(d => d.id === cmp.a), db = decks.find(d => d.id === cmp.b);
  const rows = { ...rowsOf(da), ...rowsOf(db) };
  const r = Cmp.compare(da, db, rows, own, { game: game(), db: f => ctx.cards.deckDb?.(f) });
  const pick = (k, d) => ddButton(esc(d.name), `data-cmppick="${k}"`);
  const info = (d, a) => [fmtName(d.format), `${a.count} ${tr("Cards")}`, priced ? money(a.price) : "", d.format === "commander" ? `${tr("Bracket")} ${a.bracket}` : ""].filter(Boolean).join(" · ");
  const lead = r.chance > 0.55 ? tr("A looks stronger") : r.chance < 0.45 ? tr("B looks stronger") : tr("pretty even");
  let html = `<p class="dk-hint">${esc(tr("One deck on each side – switch at the top. Bright: only in this deck."))}</p>` +
    `<div class="dk-cmpsides"><div class="dk-cmpside"><span class="dk-cmpk">A</span>${pick("a", da)}<span class="dk-hint">${esc(info(da, r.a.analysis))}</span></div>` +
    `<div class="dk-cmpside"><span class="dk-cmpk">B</span>${pick("b", db)}<span class="dk-hint">${esc(info(db, r.b.analysis))}</span></div></div>` +
    `<div class="dk-verdict"><b>${(r.chance * 100).toFixed(0)}&nbsp;%</b><span>:</span><b class="b">${((1 - r.chance) * 100).toFixed(0)}&nbsp;%</b></div>` +
    `<p class="dk-lead">${esc(lead)}</p><p class="dk-hint">${esc(t("dk_cmp_common", { same: r.same, a: r.onlyA, b: r.onlyB }))}</p>`;
  const one = v => ctx.lang() === "de" ? v.toFixed(1).replace(".", ",") : v.toFixed(1);   // "8,5" in German (lead 03.11.)
  html += `<section class="dk-sec"><h3>${esc(tr("Strength comparison (estimate)"))}</h3>` + r.power.map(([l, x, y]) =>
    `<div class="dk-pw"><span class="dk-pwl">${esc(tr(l))}</span><span class="dk-pwv">${one(x)}</span>` +
    `<span class="dk-pwbar l"><i class="a" style="width:${x * 10}%"></i></span><span class="dk-pwbar"><i class="b" style="width:${y * 10}%"></i></span>` +
    `<span class="dk-pwv">${one(y)}</span></div>`).join("") + `</section>`;
  const fmtv = (v, kind) => kind === "money" ? (priced ? money(v) : "–") : kind === "mv" ? (ctx.lang() === "de" ? v.toFixed(2).replace(".", ",") : v.toFixed(2)) : String(Math.round(v));
  html += `<section class="dk-sec"><h3>${esc(tr("Properties"))}</h3><table class="dk-tab dk-cmptab"><tr><th>A</th><th></th><th>B</th></tr>` +
    r.stats.filter(([, , , , k]) => priced || k !== "money").map(([l, x, y, better, k]) => {
      const win = better && x !== y ? ((better === "high") === (x > y) ? "a" : "b") : "";
      return `<tr><td class="${win === "a" ? "win" : ""}">${esc(fmtv(x, k))}</td><td>${esc(l === "Im Besitz" ? t("dk_owned") : tr(l))}</td><td class="${win === "b" ? "win" : ""}">${esc(fmtv(y, k))}</td></tr>`;
    }).join("") + `</table>${foldInfo(`<p class="dk-note">${esc(t("dk_cmp_note"))}</p>`, "lt_rough", t("lt_rough"))}</section>`;
  const side = cmp.side === "b" ? r.b : r.a, sideDeck = cmp.side === "b" ? db : da;
  html += `<div class="seg dk-tabs"><button data-cmpside="a"${cmp.side === "a" ? ' class="on"' : ""}>A · ${esc(da.name)}</button>` +
    `<button data-cmpside="b"${cmp.side === "b" ? ' class="on"' : ""}>B · ${esc(db.name)}</button></div><div class="dk-list">`;
  for (const x of side.list) {
    if (x.head) { html += `<h3 class="sec">${esc(w(x.label))} <small>(${x.n})</small></h3>`; continue; }
    html += `<div class="dk-cmprow ${x.kind}"><span class="dk-n">${x.n}</span><span class="dk-rname">${esc(x.name)}` +
      (x.kind === "diff" ? `<small>${esc(t("dk_cmp_other", { n: x.other }))}</small>` : x.kind === "only" ? `<small>${esc(tr("Only in this deck"))}</small>` : "") + `</span>` +
      (priced ? `<span class="dk-rp">${x.price != null ? esc(money(x.price)) : "–"}</span>` : "") + `</div>`;
  }
  html += `</div><button class="key wide dk-new" data-cmpopen="${esc(sideDeck.id)}">${esc(tr("Open in editor"))}</button>`;
  return html;
}

// add (DeckEditor.add / set_commander): not exact = your own printing if you have another one
function addCard(sid, board, quiet = false) {
  let r = rowOf(sid);
  if (!r) return;
  const exact = board === "exact";
  if (exact) board = "main";
  if (!exact) { const o = P.ownedPrint({ ...r, id: sid }, own); if (o && rowOf(o)) { sid = o; r = rowOf(o); } }
  if (board === "commander") {
    const fmtChanged = P.setCommander(ed.deck, rowsOf(ed.deck), { ...r, id: sid });
    if (fmtChanged) ed.results = null;
    ed.results = null;   // the colour identity changed
  } else D.addCard(ed.deck, sid, 1, board);
  if (quiet) return;
  changed();
  ctx.ui.toast(t("dk_added", { name: r.name }));
}

// ---------- events ----------
function wire() {
  const fail = e => { console.error("decks", e); window.__errs?.push?.(String(e?.stack || e)); };   // the tours read __errs
  root.onclick = ev => click(ev).catch(fail);
  const q = root.querySelector("[data-q]");
  if (q) {
    let tm = null;
    q.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => { ed.q = q.value; ed.results = null; ed.open = null; redrawKeep(q); }, 250); });
  }
  const dq = root.querySelector("[data-dq]");   // the overview's search: as you type, the caret stays
  if (dq) {
    let tm = null;
    dq.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => { findQ = dq.value; redrawKeep(dq, "[data-dq]"); }, 200); });
    dq.addEventListener("keydown", e => { if (e.key === "Escape" && dq.value) { findQ = ""; dq.value = ""; redrawKeep(dq, "[data-dq]"); } });
  }
  const slot = root.querySelector(".dk-advslot");
  if (slot) { slot.replaceWith(advChips()); drawChips(owner()); }
  wirePrintStrip(root);   // the strips' pictures (NoImage where none), the pinned print in the middle
  const nm = root.querySelector("[data-name]");
  if (nm) nm.addEventListener("change", () => {
    const v = nm.value.trim();
    if (v && v !== ed.deck.name) { ed.deck.name = v; changed(); } else nm.value = ed.deck.name;
  });
  const fn = root.querySelector("[data-fname]");
  if (fn) { fn.addEventListener("input", () => { folderEdit.name = fn.value; }); if (!folderEdit.name) fn.focus(); }
}
// redraw the search tab but keep the typing field focused (with its caret)
function redrawKeep(input, sel = "[data-q]") {
  const pos = input.selectionStart;
  draw();
  const q = root.querySelector(sel);
  if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch { /* type=search */ } }
}

async function click(ev) {
  const el = ev.target.closest("button, a");
  if (!el || el.disabled) return;
  if (el.getAttribute("aria-disabled") === "true") { ev.preventDefault(); return; }
  const d = el.dataset;
  // overview
  if (d.draft) {
    const draft = readDraft();
    if (!draft) return draw();
    if (d.draft === "drop") { dropDraft(); return draw(); }
    if (d.draft === "save") {
      const orig = decks.find(x => x.id === draft.id);
      const built = orig?.built;
      const nw = { ...draft };
      if (built !== undefined) nw.built = built;
      await saveDeck(nw);
      dropDraft();
      ctx.ui.toast(tr("Deck saved."));
      return draw();
    }
    return ctx.nav.go("#/decks/" + encodeURIComponent(draft.id));
  }
  if (d.folder !== undefined) {
    const key = d.folder === "*" ? null : d.folder === "~" ? P.LOOSE : d.folder;
    if (key && key === st.deck_folder && P.folders(st, decks, game()).includes(key)) {   // tapped again: edit it
      folderEdit = { old: key, name: key, color: (st.deck_folder_colors || {})[key] || P.nextColor(st) };
    } else { st.deck_folder = key; folderEdit = null; await saveSettings(["deck_folder"]); }
    return draw();
  }
  if (d.fopen !== undefined) return ctx.nav.go("#/decks?folder=" + encodeURIComponent(d.fopen));
  if (d.fedit !== undefined) { const k = st.deck_folder; folderEdit = { old: k, name: k, color: (st.deck_folder_colors || {})[k] || P.nextColor(st) }; return draw(); }
  if (d.newfolder !== undefined) { folderEdit = { old: "", name: "", color: P.nextColor(st) }; return draw(); }
  if (d.color) { folderEdit.color = d.color; return draw(); }
  if (d.fcancel !== undefined) { folderEdit = null; return draw(); }
  if (d.fsave !== undefined) return saveFolder();
  if (d.fdel !== undefined) {
    const r = P.deleteFolder(st, decks, folderEdit.old);
    st = r.st;
    for (const x of r.changed) await D.save(ctx.store, x);
    await saveSettings(["deck_folders", "deck_folder_colors", "deck_folder"]);
    folderEdit = null;
    if (inFolder()) return ctx.nav.replace("#/decks");   // its page is gone: back to the overview
    return draw();
  }
  if (d.new !== undefined) {
    const ways = (G().deckExtras.includes("brew") ? [{ value: "brew", label: tr("Bent°Corner suggestion") }] : [])
      .concat([{ value: "self", label: tr("Build it yourself") }, { value: "import", label: tr("Import deck list") }]);
    return choices(el, el.closest(".dk-newrow"), ways, null, v => v === "brew" ? ctx.nav.go("#/decks/brew")
      : v === "import" ? ctx.nav.go("#/import/deck") : newDeck().catch(e => console.error("decks", e)));
  }
  if (d.select !== undefined) { selecting = true; return draw(); }
  if (d.bf) { if (d.bf === "built") findBuilt = !findBuilt; else findNot = !findNot; return draw(); }
  if (d.seldone !== undefined) { selecting = false; selIds = []; return draw(); }
  if (d.seldel !== undefined) return deleteSelected();
  if (d.selall !== undefined) {
    const ids = found(P.shownDecks(decks, st.deck_folder ?? null, st.deck_order || [])).map(x => x.id);
    selIds = ids.every(i => selIds.includes(i)) ? [] : [...new Set([...selIds, ...ids])];
    return draw();
  }
  if (d.tshare) {   // the chip on a tile: switch only, the deck stays closed
    const deck = decks.find(x => x.id === d.tshare);
    if (deck && fullOrbit) { const on = !deck.shared; flag(deck, on); draw(); await setShared(deck, on); draw(); }   // new state at once (legal 05.12.)
    return;
  }
  if (d.open && selecting) { selIds = selIds.includes(d.open) ? selIds.filter(i => i !== d.open) : [...selIds, d.open]; return draw(); }
  if (d.open) return ctx.nav.go("#/decks/" + encodeURIComponent(d.open));
  if (d.menu) return deckMenu(d.menu);
  if (cmp) {
    if (d.cmpside) { cmp.side = d.cmpside; return draw(); }
    if (d.cmpopen) return ctx.nav.go("#/decks/" + encodeURIComponent(d.cmpopen));
    if (d.cmppick) {
      const order = Cmp.pickerOrder(decks), k = d.cmppick;
      return choices(el, el.closest(".dk-cmpside"), order.map(x => ({ value: x.id, label: (x.folder ? x.folder + " · " : "") + x.name })), cmp[k],
        v => { cmp[k] = v; ctx.nav.replace(`#/decks/${encodeURIComponent(cmp.a)}?view=compare&b=${encodeURIComponent(cmp.b)}`); });
    }
    return;
  }
  if (!ed) return;
  // editor
  if (d.tab) { ed.open = null; ed.ask = null; ctx.nav.replace(edUrl(d.tab)); return; }
  if (d.dsback !== undefined) return history.length > 1 ? history.back() : ctx.nav.replace("#/orbit");
  if (d.dsshare !== undefined) {
    if (ed.view) return;
    if (!fullOrbit) return;   // no chip outside Full Orbit
    const on = !ed.orig.shared; flag(ed.orig, on); draw(); await setShared(ed.orig, on); return draw();   // new state at once
  }
  if (ed.view) {   // only to look at: a row opens the card page, nothing else changes the deck
    if (d.row) { const [sid] = d.row.split("|"); return ctx.nav.go("#/card/" + encodeURIComponent(sid + "_0")); }
    if (d.pick) { ed.picked = ed.picked === d.pick ? null : d.pick; return draw(); }
    if (d.sort !== undefined) { st.deck_list_sort = P.sortListBy(st.deck_list_sort, Number(d.sort)); await saveSettings(["deck_list_sort"]); return draw(); }
    if (d.filter) { ed.filter = ed.filter === d.filter ? null : d.filter; return draw(); }
    return;
  }
  if (d.save !== undefined) return save();
  if (d.discard !== undefined) return discard();
  if (d.step) { const nd = ed.hist.step(Number(d.step)); if (nd) { ed.deck = nd; ed.results = null; } return draw(); }
  if (d.emenu !== undefined) return editorMenu();
  if (d.fmtdd !== undefined) {
    return choices(el, el.closest(".dk-frow"), G().formats.map(([k, l]) => ({ value: k, label: w(l) })), ed.deck.format,
      v => { if (v !== ed.deck.format) { ed.deck.format = v; ed.results = null; changed(); } });
  }
  if (d.sortdd !== undefined) {
    return choices(el, el.closest(".dk-srow"), SORTS.filter(s => priced || s !== "price").map(s => ({ value: s, label: t("dk_sort_" + s).replace(/^[^:]+:\s*/, "") })), ed.sort,
      v => { ed.sort = v; ed.rev = false; ed.results = null; draw(); });
  }
  if (d.row) { ed.open = ed.open === d.row ? null : d.row; ed.ask = null; return draw(); }
  if (d.res) { ed.open = ed.open === "r|" + d.res ? null : "r|" + d.res; return draw(); }
  if (d.chg) { const [sid, board] = ed.open.split("|"); P.change(ed.deck, sid, board, Number(d.chg)); if (Number(d.chg) === -999 || board === "commander") ed.open = null; if (board === "commander") ed.results = null; return changed(); }
  if (d.mv) { const [sid, board] = ed.open.split("|"); P.move(ed.deck, sid, board, d.mv); ed.open = `${sid}|${d.mv}`; return changed(); }
  if (d.cmdr !== undefined) { const [sid, board] = ed.open.split("|"); if (board !== "main") P.move(ed.deck, sid, board, "main"); P.setCommander(ed.deck, rowsOf(ed.deck), rowOf(sid)); ed.open = null; ed.results = null; return changed(); }
  if (d.alt !== undefined) {   // ⇄ on a list row: alternatives to this card in the search tab – again = off
    const [sid] = ed.open.split("|"), r = rowOf(sid);
    if (ed.alt && ed.alt.id === sid) ed.alt = null;
    else if (r) { ed.alt = { ...r, id: sid }; ed.altKinds = new Set(); ed.up = false; }
    ed.results = null; ed.open = null;
    ctx.nav.replace(`#/decks/${encodeURIComponent(ed.orig.id)}?tab=${ed.alt ? "search" : "list"}`);
    return;
  }
  if (d.altoff !== undefined) { ed.alt = null; ed.results = null; return draw(); }
  if (d.altkind) { if (ed.altKinds.has(d.altkind)) ed.altKinds.delete(d.altkind); else ed.altKinds.add(d.altkind); ed.results = null; return draw(); }
  if (d.altown) { st.deck_alt_owned = d.altown; await saveSettings(["deck_alt_owned"]); ed.results = null; return draw(); }
  if (d.up !== undefined) { ed.up = d.up === "1"; if (ed.up) { ed.alt = null; ed.ups = null; } ed.results = null; ed.open = null; return draw(); }
  if (d.upact !== undefined) return upgradeAct(Number(d.upact));
  if (d.upchoose !== undefined) { ed.upOpen = ed.upOpen === Number(d.upchoose) ? null : Number(d.upchoose); return draw(); }
  if (d.upout !== undefined) {
    const x = ed.ups[Number(d.upout)];
    if (x) x.out = d.n ? x.options.find(o => o.name === d.n) || x.out : null;
    ed.upOpen = null;
    return draw();
  }
  if (d.print !== undefined) { ed.ask = ed.ask?.kind === "print" ? null : { kind: "print", key: ed.open }; return draw(); }
  if (d.pin !== undefined) {
    const [sid, board] = ed.open.split("|");
    if (d.pin && !rowOf(d.pin)) return;
    P.pinPrint(ed.deck, sid, d.pin);
    ed.open = `${d.pin || sid}|${board}`;
    ed.ask = null;
    return changed();
  }
  if (d.sort !== undefined) { st.deck_list_sort = P.sortListBy(st.deck_list_sort, Number(d.sort)); await saveSettings(["deck_list_sort", "deck_alt_owned"]); return draw(); }
  if (d.filter) { ed.filter = ed.filter === d.filter ? null : d.filter; return draw(); }
  if (d.tolist !== undefined) return missingToList();
  if (d.swap !== undefined) {
    const m = P.swappable(ed.deck, rowsOf(ed.deck), own), pins = Object.keys(m).filter(s => P.pinned(ed.deck, s));
    if (pins.length) { ed.ask = { kind: "swap", pins: pins.length }; return draw(); }
    return doSwap(m);
  }
  if (d.swapall) {
    let m = P.swappable(ed.deck, rowsOf(ed.deck), own);
    if (d.swapall === "free") m = Object.fromEntries(Object.entries(m).filter(([s]) => !P.pinned(ed.deck, s)));
    ed.ask = null;
    return doSwap(m);
  }
  if (d.tok) {
    const toks = ed.deck.tokens = ed.deck.tokens || {};
    toks[d.tok] = Math.max(0, (toks[d.tok] || 0) + Number(d.d));
    (ed.orig.tokens = ed.orig.tokens || {})[d.tok] = toks[d.tok];   // a game counter: saved at once, not "unsaved"
    await D.save(ctx.store, ed.orig);
    return draw();
  }
  if (d.pick) { ed.picked = ed.picked === d.pick ? null : d.pick; return draw(); }
  if (d.mode) { ed.mode = d.mode; ed.results = null; ed.open = null; return draw(); }
  if (d.rev !== undefined) { ed.rev = !ed.rev; ed.results = null; return draw(); }
  if (d.advopen !== undefined) return openAdv(owner());
  if (d.add) { addCard(ed.open.slice(2), d.add); return; }
  if (d.less !== undefined) { const r = rowOf(ed.open.slice(2)); if (r && P.removeOne(ed.deck, rowsOf(ed.deck), { ...r, id: ed.open.slice(2) })) changed(); }
}

function doSwap(m) {
  const n = Object.keys(m).length;
  for (const s of Object.values(m)) rowOf(s);
  if (!P.swap(ed.deck, m)) return draw();
  changed();
  ctx.ui.toast(t("dk_swapped", { n }));
}

async function saveFolder() {
  const e = folderEdit, name = (e.name || "").trim();
  if (!name) return;
  if (e.old) {
    const r = P.renameFolder(st, decks, e.old, name);
    st = r.st;
    for (const x of r.changed) await D.save(ctx.store, x);
  } else st = P.addFolder(st, name);
  st.deck_folder_colors = { ...(st.deck_folder_colors || {}), [name]: e.color };
  await saveSettings(["deck_folders", "deck_folder_colors", "deck_folder"]);
  if (e.deck) { const d = decks.find(x => x.id === e.deck); if (d) await moveDeck(d, name); }
  folderEdit = null;
  if (inFolder() && e.old && name !== e.old) return ctx.nav.replace("#/decks?folder=" + encodeURIComponent(name));   // renamed: its page follows
  draw();
}

// "→ List": the missing cards onto a new wishlist "Missing: <deck>" (qdeckedit.missingTo "new"; any version will do)
async function missingToList() {
  const need = deckNeeds([ed.deck], rowsOf(ed.deck), own.name);
  const miss = Object.entries(need).filter(([, e]) => e.missing > 0).sort((a, b) => D.cmpStr(a[0], b[0]));
  if (!miss.length) return;
  coll = coll || await Collection.load(ctx.store);
  trade = await Trade.load(ctx.store, coll);
  const name = t("dk_missing_list", { name: ed.deck.name || "Deck" }).slice(0, 60);
  const lid = trade.addList("wish", name);
  trade.putEntries("wish", lid, miss.map(([n, e]) => ({ name: n, set: null, number: null, count: e.missing, lang: "en", foil: false, uid: null })), coll);
  await trade.save();
  ctx.ui.toast(t("dk_listed", { n: miss.reduce((s, [, e]) => s + e.missing, 0), name }));
}
