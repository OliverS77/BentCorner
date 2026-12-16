// Bent°Corner Web – Play: test a deck alone on the table (the desktop's TestPage.qml + ui/qtesting.py TestBackend +
// collection/playtest.py Goldfish, here logic/playtest.js): pick a deck, deal the opening hand by the game's rules,
// mulligan, draw, next turn, take prize cards, move cards between the zones. On the phone a card is tapped and its
// targets appear right below the zone (no dragging); while a mulligan asks for cards under the library, a tap on a hand
// card puts it there. The chances of the opening hand are in the deck info (as on the desktop since review .72).
import * as D from "../logic/decks.js";
import * as P from "../logic/deckpage.js";
import { deckGame } from "../logic/deckgames.js";
import { Goldfish } from "../logic/playtest.js";
import { esc, tr, addShared } from "../i18n.js";
import shared from "../i18n/shared.js";
import * as DT from "./decktabs.js";   // Decks | Playtest (Oliver 04.12.2026): a sub-tab of Decks, no entry in "More"

addShared(shared);

let ctx = null, root = null, folder = null;   // folder: the Decks folder it came from (?folder=…) – the way back
let deckId = null, game = null, gameKey = null, picked = null;   // picked: {zone, i} – the card whose targets show
const t = (k, v) => ctx.t(k, v);
const gk = () => ctx.game?.key || "mtg";
const G = () => deckGame(gk());
const rowOf = sid => ctx.cards.get(sid + "_0") || ctx.cards.get(sid) || null;
const rowsOf = deck => Object.fromEntries([...D.allIds(deck)].map(s => [s, rowOf(s)]).filter(([, r]) => r));

export default {
  key: "play",
  title: "pg_decks",   // the heading stays "Decks" (Oliver 04.12.2026); in a folder its name, as on the Decks tab
  nav: "decks",
  back: false,
  async init(c) { ctx = c; },
  async show(el, p) {
    root = el; picked = null;
    folder = p?.query?.folder ?? null;
    const sec = root.closest(".screen");
    sec?.querySelector(".head .back")?.toggleAttribute("hidden", folder == null);   // in a folder: back, as on Decks
    const h = sec?.querySelector(".head h1");
    if (h && folder != null) h.textContent = DT.folderName(folder);
    await draw();
  },
  onGame() { deckId = null; game = null; if (visible()) draw(); },
  onLang() { if (visible()) draw(); },
};
const visible = () => root?.isConnected && !root.closest("[hidden]");


async function draw() { await drawBody(); DT.wireTabs(root, ctx.nav, folder); }
async function drawBody() {
  await ctx.cards.ready?.catch?.(() => null);
  // in a folder only its decks (lead 04.12.2026); none there: the empty state as without decks
  const decks = P.shownDecks(await D.load(ctx.store), DT.folderKey(folder));
  let html = DT.tabsHtml("play", t) + `<p class="pl-say">${esc(t("pl_tagline"))}</p>`;
  if (!decks.length) {
    // the desktop's empty state (ui/qtesting.py): the note, then Decks · Import deck list
    root.innerHTML = html + `<p class="pl-note">${esc(tr("No decks yet – build one under “Decks” or import a list, then test it here."))}</p>` +
      `<div class="pl-gos"><a class="key wide pl-go" href="#/decks${folder != null ? "?folder=" + encodeURIComponent(folder) : ""}">${esc(tr("Decks"))}</a>` +
      `<a class="key wide pl-go" href="#/import/deck">${esc(tr("Import deck list"))}</a></div>`;
    return;
  }
  if (!decks.some(d => d.id === deckId)) {   // the most recently changed deck WITH cards (an empty one only if all are)
    deckId = [...decks].sort((a, b) => (b.cards.length ? 1 : 0) - (a.cards.length ? 1 : 0) || (b.updated || 0) - (a.updated || 0))[0].id;
  }
  const deck = decks.find(d => d.id === deckId);
  html += `<div class="pl-decks">` + [...decks].sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 14)
    .map(d => `<button class="pill${d.id === deckId ? " on" : ""}" data-deck="${esc(d.id)}">${esc(d.name)}</button>`).join("") + `</div>`;
  const rows = rowsOf(deck);
  const { lib, extra } = P.library(deck, rows, gk());
  if (!lib.length) {
    root.innerHTML = html + `<p class="pl-note">${esc(tr("This deck has no cards yet."))}</p>`;
    wire();
    return;
  }
  const key = `${deck.id}|${deck.updated || 0}|${gk()}`;
  if (!game || key !== gameKey) {   // _table(): deal for the picked deck (again when the deck changed)
    const g = G();
    game = new Goldfish(lib, g.playtest, { extra, basic: r => (g.playtestBasic ? g.playtestBasic(r) : true) });
    gameKey = key; picked = null;
  }
  root.innerHTML = html + tableHtml();
  wire();
  for (const el of root.querySelectorAll(".pl-img")) ctx.ui.thumb(el, el.dataset.img);
}

function status() {
  const g = game, r = g.rules, parts = [t("pl_turn", { n: g.turn }), (g.library.length === 1 ? t("pl_in_library1") : t("pl_in_library", { n: g.library.length }))];
  if (g.toBottom) parts.push(t("pl_to_bottom", { n: g.toBottom }));
  else if (g.choosing) parts.push(t("pl_choose_bottom", { n: g.aside.length }));
  else if (g.swapped) parts.push(t("pl_swapped", { n: g.swapped }));
  else if (g.mulligans && r.mulligan === "basic") parts.push(t("pl_no_basic", { n: g.mulligans }));
  else if (g.mulligans) parts.push(t("pl_mulligans", { n: g.mulligans }));
  return parts.join(" · ");
}

function card(zone, c, i) {
  const on = picked && picked.zone === zone && picked.i === i;
  return `<button class="pl-card${on ? " on" : ""}" data-zone="${zone}" data-i="${i}">` +
    `<span class="pl-img" data-img="${esc(ctx.cards.image(c, "small"))}"></span><span class="pl-name">${esc(c.name)}</span></button>`;
}
// the targets of the picked card (instead of dragging): the zones this game has
function targets(zone) {
  if (!picked || picked.zone !== zone) return "";
  const r = game.rules;
  const zones = ["hand", "play", "discard"].concat(r.bench != null ? ["active", "bench"] : [], r.inkwell ? ["inkwell"] : [])
    .filter(z => z !== zone);
  return `<div class="pl-targets">${zones.map(z => {
    const full = game.room(z) !== null && game.room(z) <= 0;
    return `<button class="pill" data-to="${z}"${full ? " disabled" : ""}>→ ${esc(zoneName(z))}</button>`;
  }).join("")}</div>`;
}
function zoneName(z) {
  const r = game.rules;
  return { hand: tr("Hand"), play: r.bench != null ? tr("Stadium & other cards") : tr("Play area"), discard: tr("Discard pile"),
           active: tr("Active"), bench: tr("Bench"), inkwell: tr("Inkwell") }[z];
}
function zoneHtml(zone, cards, { sub = "", empty = "–" } = {}) {
  return `<section class="pl-zone" data-z="${zone}"><h3 class="sec">${esc(zoneName(zone))} <small>${cards.length}${sub ? " · " + esc(sub) : ""}</small></h3>` +
    (cards.length ? `<div class="pl-row">${cards.map((c, i) => card(zone, c, i)).join("")}</div>` : `<p class="pl-empty">${esc(empty)}</p>`) +
    targets(zone) + `</section>`;
}

function tableHtml() {
  const g = game, r = g.rules;
  let html = `<p class="pl-status">${esc(status())}</p><div class="pl-keys">` +
    `<button class="key" data-act="new">${esc(tr("New game"))}</button>` +
    `<button class="key" data-act="draw"${g.library.length ? "" : " disabled"}>${esc(tr("Draw"))}</button>` +
    `<button class="key" data-act="turn">${esc(tr("Next turn"))}</button>` +
    (r.mulligan ? `<button class="key" data-act="mull"${g.canMulligan() ? "" : " disabled"}>${esc(g.choosing ? tr("Done") : t("pl_mulligan"))}</button>` : "") +
    `</div>`;
  // the piles: library and prize cards (face down – a tap takes one onto the hand)
  html += `<div class="pl-piles"><div class="pl-pile"><span class="pl-back"></span><b>${g.library.length}</b><small>${esc(tr("Library"))}</small></div>`;
  if (r.prizes) {
    html += `<div class="pl-pile"><span class="pl-prizes">${g.prizes.map((_, i) => `<button class="pl-back" data-prize="${i}" aria-label="${esc(t("pl_take_prize"))}"></button>`).join("")}</span>` +
      `<b>${g.prizes.length}</b><small>${esc(tr("Prize cards"))}</small></div>`;
  }
  html += `</div>`;
  if (r.bench != null) {
    html += zoneHtml("active", g.active) + zoneHtml("bench", g.bench, { sub: `${g.bench.length}/${r.bench ?? 5}` });
  }
  html += zoneHtml("play", g.play);
  if (r.inkwell) html += zoneHtml("inkwell", g.inkwell);
  html += zoneHtml("discard", g.discard);
  if (g.extra.length) html += `<section class="pl-zone"><h3 class="sec">${esc(tr("Extra Deck"))} <small>${g.extra.length}</small></h3>` +
    `<p class="pl-extra">${g.extra.map(c => esc(c.name)).join(" · ")}</p></section>`;
  html += zoneHtml("hand", g.hand);
  return html;
}

function wire() {
  root.onclick = ev => {
    const el = ev.target.closest("button, a");
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.deck) { deckId = d.deck; game = null; picked = null; return draw(); }
    if (!game) return;
    if (d.act === "new") { game.newGame(); picked = null; }
    else if (d.act === "draw") game.draw();
    else if (d.act === "turn") game.nextTurn();
    else if (d.act === "mull") { game.mulligan(); picked = null; }
    else if (d.prize !== undefined) game.takePrize(Number(d.prize));
    else if (d.zone) {
      const i = Number(d.i);
      // a mulligan asks for cards under the library: a tap on a hand card puts it there (the desktop's click)
      if (d.zone === "hand" && (game.toBottom > 0 || game.choosing)) { game.putBack(i); picked = null; }
      else picked = picked && picked.zone === d.zone && picked.i === i ? null : { zone: d.zone, i };
    } else if (d.to && picked) { game.move(picked.zone, picked.i, d.to); picked = null; }
    else return;
    redraw();
  };
}
function redraw() {
  const y = root.scrollTop;
  const head = root.querySelector(".dk-tabs").outerHTML + root.querySelector(".pl-say").outerHTML + root.querySelector(".pl-decks").outerHTML;   // the picker stays
  root.innerHTML = head + tableHtml();
  DT.wireTabs(root, ctx.nav, folder);
  for (const el of root.querySelectorAll(".pl-img")) ctx.ui.thumb(el, el.dataset.img);
  root.scrollTop = y;
}
