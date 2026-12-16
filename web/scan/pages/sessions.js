// Bent°Corner Web – Sessions & stats (like the desktop app's Sessions page and statistics, made for the phone).
//   #/sessions                 the sessions, newest first, by month (heading + divider, no boxes)
//   #/sessions/<id>            one session: key figures, title/stake/notes edited in place, kind, cards (by pack)
//   #/sessions?view=stats      statistics: period, key figures in one row, value per month/week as bars, highlights
// The data: store "sessions" (desktop format, logic/sessions.js) – the scan screen writes them. Test switch: with
// ?fresh=<name> (own empty storage) #/sessions?seed=1 fills in example sessions – never in the normal storage.
import * as S from "../logic/sessions.js";
import * as Games from "../gamedata.js";
import * as Sess from "../scansession.js";
import * as L from "../logic/logactions.js";
import * as Manual from "../logic/manual.js";
import { Collection, gameLangs, langShort } from "../logic/collection.js";
import * as Conditions from "../logic/conditions.js";
import { forGame } from "../logic/finishes.js";
import { packTypes, packTypeName, askNewLog, tradeEndText } from "../scanpanel.js";
import { pricesOn } from "../logic/orbit.js";
import * as SV from "./statsview.js";
import { stripPrints, printStripHtml, wirePrintStrip } from "../ui.js";
import * as Share from "./sharelog.js";
import { esc, tr, addShared, foldMore } from "../i18n.js";
import shared from "../i18n/shared.js";
import { query } from "../logic/testhooks.js";

addShared(shared);   // the desktop's own wording (Logs tab, trash, "End log" question)

let ctx = null, root = null, params = { path: [], query: {} }, off = null, shownAt = "";
// what is open on the page: the "End log" question's answers, the log search, an inline question, a row's keys
let endAnswer = null, searchOpen = false, asking = null, openRow = null, purged = false;
// Orbit Core fetches no prices: then no € anywhere on these pages (legal 03.11.) – the stored prices stay, only unshown
let priced = true;

const t = (k, v) => ctx.t(k, v);
const game = () => ctx.game?.key || "mtg";
const locale = () => (ctx.lang() === "de" ? "de-DE" : "en-GB");
const money = v => new Intl.NumberFormat(locale(), { style: "currency", currency: "EUR" }).format(v || 0);
const signed = v => (v > 0 ? "+" : v < 0 ? "−" : "") + money(Math.abs(v));
const day = s => new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short" }).format(new Date(s * 1000));
const monthName = d => new Intl.DateTimeFormat(locale(), { month: "long", year: "numeric" }).format(d);
const cardsWord = n => (n === 1 ? t("ses_card1") : t("ses_cards", { n }));
const packsWord = n => (n === 1 ? t("ses_pack1") : t("ses_packs", { n }));
const kindLabel = d => t("ses_kind_" + S.kindOf(d.info));
const stats = d => S.sessionStats(d.packs || [], d.info || {}, game());   // recomputed: the stored ones may be older
const titleOf = d => (d.info?.title || "").trim() || kindLabel(d);

export default {
  key: "sessions",
  title: "pg_sessions",
  nav: "more",
  back: true,
  async init(c) { ctx = c; addEventListener("bc-prefs", () => this.onPrefs()); },
  async show(el, p) {
    root = el;
    params = p || { path: [], query: {} };
    const at = JSON.stringify([params.path, params.query]);   // another view: start at the top
    if (at !== shownAt) { root.scrollTop = 0; shownAt = at; asking = null; openRow = null; }
    if (!purged) { purged = true; await L.purge(ctx.store, { game: game(), tr }).catch(e => console.warn("logs purge", e)); }
    listen();
    if (await seedIfAsked()) return;
    await draw();
  },
  hide() { off?.(); off = null; },
  // settings changed (Orbit, hit …): redraw – in Core no € at once, without a reload
  onPrefs() { if (root?.isConnected && !root.closest("[hidden]") && !editing()) draw(); },
  onGame() { listen(); if (root?.isConnected && !root.closest("[hidden]")) draw(); },
  onLang() { if (root?.isConnected && !root.closest("[hidden]")) draw(); },
};

// redraw when a session changes elsewhere (the scan screen saves after every card)
function listen() {
  off?.();
  let tm = null;
  off = ctx.store.on(S.COLL, () => {
    if (editing()) return;   // never under the user's fingers
    clearTimeout(tm);
    tm = setTimeout(() => { if (root && !root.closest("[hidden]")) draw(); }, 250);
  });
}
const editing = () => root && root.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);

async function draw() {
  priced = pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));
  ptypes = await packTypes();
  SV.setPackTypes(ptypes, packTypeName);
  const sid = params.path[0];
  if (sid) await drawSession(sid);
  else {
    const all = await S.loadAll(ctx.store);
    if (params.query.view === "stats") await drawStats(all); else await drawList(all);
  }
  fadeKpis();
}

// the key figure row can be swiped: its right edge fades out while more follows
function fadeKpis() {
  for (const row of root.querySelectorAll(".ses-kpis")) {
    const set = () => row.classList.toggle("more", row.scrollLeft + row.clientWidth < row.scrollWidth - 4);
    set();
    row.addEventListener("scroll", set, { passive: true });
  }
}

function tabs(on) {
  return `<div class="ses-tabs seg" role="tablist">` +
    [["list", "ses_tab_list"], ["stats", "ses_tab_stats"]].map(([k, l]) =>
      `<button data-tab="${k}" role="tab"${k === on ? ' class="on" aria-selected="true"' : ""}>${esc(t(l))}</button>`).join("") + `</div>`;
}
function wireTabs() {
  for (const b of root.querySelectorAll("[data-tab]")) b.addEventListener("click", () => {
    if (b.classList.contains("on")) return;
    ctx.nav.replace(b.dataset.tab === "stats" ? "#/sessions?view=stats" : "#/sessions");
  });
}

// ---------- the list ----------
// the desktop's "Advanced log search": all · cards · boosters · trades & purchases · imports · by hand · trash
const CATS = [["all", "All"], ["cards", "Cards"], ["scan", "Booster"], ["singles", "Trades & purchases"], ["import", "Imports"],
              ["manual", "By hand"]];
const catOf = d => ({ manual: "manual", import: "import", singles: "singles", cards: "cards" })[S.kindOf(d.info)] || "scan";
const filterOf = () => params.query.view === "trash" ? "trash" : CATS.some(([k]) => k === params.query.f) ? params.query.f : "all";

// the head of the list: "End log …" while a log runs (the question opens below it, no dialog), the log search
function headBar(all, trashN, priced) {
  const running = Sess.session() && Sess.total() > 0;
  const f = filterOf();
  const cur = f === "all" ? "" : f === "trash" ? tr("Trash") : tr(CATS.find(([k]) => k === f)[1]);
  let html = `<div class="ses-head">` +
    (running ? `<button class="key wide ses-endkey${endAnswer ? " on" : ""}" data-endlog>${esc(tr("End log"))} …</button>`
      : `<button class="key wide ses-endkey" data-newlog>${esc(tr("New log"))} …</button>`) +   // app.session_button
    `<a class="key ses-io" href="#/import" title="${esc(tr("Import/Export"))}">${esc(tr("Import/Export"))}</a>` +
    `<button class="key wide ses-search${searchOpen ? " on" : ""}" data-search>${esc(tr("Advanced log search"))}` +
    `${cur ? "  ·  " + esc(cur) : ""}<span class="ses-chev">${searchOpen ? "▴" : "▾"}</span></button></div>`;
  if (running && endAnswer) html += endPanel(priced);
  if (searchOpen) {
    const n = k => k === "all" ? all.length : all.filter(d => catOf(d) === k).length;
    html += `<div class="chips ses-filt">` + CATS.map(([k, l]) =>
      `<button class="pill${f === k ? " on" : ""}" data-cat="${k}">${esc(tr(l))}&nbsp;&nbsp;${n(k)}</button>`).join("") +
      `<button class="pill${f === "trash" ? " on" : ""}" data-cat="trash">${esc(tr("Trash"))}&nbsp;&nbsp;${trashN}</button></div>`;
  }
  return html;
}

// "End log …": the desktop's question (end_session_dialog) – four switches, the hint, Cancel / Confirm
// priced: not in Orbit Core – without prices no "value" at all (legal 03.11.: "value 0,00 €" would mislead)
function endPanel(priced) {
  const st = Sess.session().toDict().stats;
  const a = endAnswer;
  const q = (text, k) => `<div class="ses-q"><span>${esc(tr(text))}</span><span class="seg">` +
    `<button data-yn="${k}" data-v="1"${a[k] ? ' class="on"' : ""}>${esc(tr("Yes"))}</button>` +
    `<button data-yn="${k}" data-v="0"${a[k] ? "" : ' class="on"'}>${esc(tr("No"))}</button></span></div>`;
  return `<div class="ses-ask ses-end">` +
    `<p class="ses-asksub">${esc(t((st.packs ? "ses_end_sum" : "ses_end_sum_cards") + (priced ? "" : "_np"),
                                    { packs: st.packs, cards: st.cards, value: money(st.total) }))}</p>` +
    q("Add the scanned cards to your collection?", "coll") + q("Save the log (logs & statistics)?", "keep") +
    q("Create a deck from the cards (e.g. an opened precon)?", "deck") +
    q("Create an own list from the cards (Library → Lists)?", "list") +
    `<p class="ses-askwhy">${esc(tr(a.coll ? "The cards go into your collection." : "The cards do not go into your collection."))} ` +
    `${esc(tr(a.keep ? "The log stays under Logs & stats." : "The log is deleted (its packs don't count in the statistics)."))}</p>` +
    (tradeEndText() ? `<p class="ses-askwhy pwarn">${esc(tradeEndText())}</p>` : "") +
    `<div class="row"><button class="key wide" data-endno>${esc(tr("Cancel"))}</button>` +
    `<button class="key wide on" data-endyes>${esc(tr("Confirm"))}</button></div></div>`;
}

function wireHead() {
  root.querySelector("[data-endlog]")?.addEventListener("click", async () => {
    endAnswer = endAnswer ? null : { coll: await ctx.scan.collectionAuto(), keep: true, deck: false, list: false };
    draw();
  });
  root.querySelector("[data-newlog]")?.addEventListener("click", () => { askNewLog(); ctx.nav.go("#/scan"); });
  root.querySelector("[data-search]").addEventListener("click", () => { searchOpen = !searchOpen; draw(); });
  for (const b of root.querySelectorAll("[data-cat]")) b.addEventListener("click", () => {
    const k = b.dataset.cat;
    ctx.nav.replace(k === "trash" ? "#/sessions?view=trash" : k === "all" ? "#/sessions" : "#/sessions?f=" + k);
  });
  for (const b of root.querySelectorAll("[data-yn]")) b.addEventListener("click", () => {
    endAnswer[b.dataset.yn] = b.dataset.v === "1";
    draw();
  });
  root.querySelector("[data-endno]")?.addEventListener("click", () => { endAnswer = null; draw(); });
  root.querySelector("[data-endyes]")?.addEventListener("click", endConfirmed);
}

// as new_session: deck and list from the log as it is, then it ends (into the collection or not), kept or into the trash
async function endConfirmed() {
  const a = endAnswer;
  endAnswer = null;
  await Sess.saved();
  const d = Sess.session().toDict();
  let deck = null, lid = null;
  if (a.deck) deck = await L.toDeck(ctx.store, d, { game: game(), tr });
  if (a.list) lid = await L.toList(ctx.store, d);
  const r = await Sess.endAsk({ toCollection: a.coll, keep: a.keep });
  ctx.scan.changed(true);
  const said = [deck ? tr("Deck created") : "", lid ? tr("List created from the log") : ""].filter(Boolean).join(" · ");
  const keepTogether = s => String(s).replace(/ /g, " ");   // "4 Karten", "4,55 €" never split over two lines
  if (r && a.keep) ctx.ui.toast(said || (priced ? t("p_saved", { name: r.name || titleOf(d), cards: keepTogether(cardsWord(r.cards)), value: keepTogether(money(r.total)) })
                                       : t("p_saved_np", { name: r.name || titleOf(d), cards: keepTogether(cardsWord(r.cards)) })),
                                { label: t("p_open"), run: () => ctx.nav.go("#/sessions/" + r.sid) });
  else if (said) ctx.ui.toast(said);
  draw();
}

async function drawList(all) {
  const rows = await L.trashRows(ctx.store, { tr });
  let html = tabs("list") + headBar(all, rows.length, priced);
  const f = filterOf();
  if (f === "trash") { root.innerHTML = html + trashHtml(rows); wireTabs(); wireHead(); wireTrash(); return; }
  const shown = f === "all" ? all : all.filter(d => catOf(d) === f);
  if (!shown.length) {
    root.innerHTML = html + `<p class="ses-empty">${esc(t(all.length ? "ses_none_here" : "ses_empty"))}</p>` +
      (all.length ? "" : `<a class="key wide ses-scan" href="#/scan">${esc(tr("Scan cards"))}</a>`);
    wireTabs(); wireHead();
    return;
  }
  let month = "";
  html += `<div class="list ses-list">`;
  for (const d of shown) {
    const when = new Date((d.started || 0) * 1000);
    const m = `${when.getFullYear()}-${when.getMonth()}`;
    if (m !== month) { month = m; html += `<h3 class="sec">${esc(monthName(when))}</h3>`; }
    const st = stats(d);
    const own = (d.info?.title || "").trim();
    const sub = [day(d.started || 0)].concat(own ? [kindLabel(d)] : [], st.packs ? [packsWord(st.packs)] : [cardsWord(st.cards)]);
    html += `<button class="lrow ses-row" data-sid="${esc(d.id)}">` +
      (d.ended ? "" : `<span class="lamp on" title="${esc(t("ses_running"))}"></span>`) +
      `<span class="ses-main"><span class="ses-name">${esc(titleOf(d))}</span><span class="ses-sub">${esc(sub.join(" · "))}</span></span>` +
      (priced ? `<span class="ses-fig"><span class="ses-val">${esc(money(st.total))}</span>` +
        (st.profit !== null ? `<span class="ses-bal">${esc(signed(st.profit))}</span>` : "") + `</span>` : "") + `</button>`;
  }
  root.innerHTML = html + `</div>`;
  wireTabs(); wireHead();
  for (const b of root.querySelectorAll("[data-sid]")) b.addEventListener("click", () => ctx.nav.go("#/sessions/" + encodeURIComponent(b.dataset.sid)));
}

// ---------- the trash (the desktop's own tab next to "Imports") ----------
const KIND_KEY = { "Log": "ses_tk_log", "Deck": "ses_tk_deck", "Freund": "ses_tk_friend", "Karte": "ses_tk_card",
                   "Karte aus Log": "ses_tk_sesscard", "Pack aus Log": "ses_tk_sesspack" };
const whenShort = s => new Intl.DateTimeFormat(locale(), { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(s * 1000));

function trashHtml(rows) {
  let html = `<h3 class="sec">${esc(tr("Trash – entries stay 60 days, then they're gone for good"))}</h3>`;
  if (!rows.length) return html + `<p class="ses-empty">${esc(tr("Empty – nothing deleted."))}</p>`;
  html += `<div class="list ses-trash">` + rows.map(r =>
    `<div class="lrow ses-trow" data-tid="${esc(r.id)}"><span class="ses-main"><span class="ses-name">${esc(r.title || "?")}</span>` +
    `<span class="ses-sub">${esc(KIND_KEY[r.kind] ? t(KIND_KEY[r.kind]) : r.kind)} · ${esc(tr("deleted"))} ${esc(whenShort(r.at))}</span></span>` +
    `<button class="pill sm ses-x" data-restore aria-label="${esc(tr("Restore"))}" title="${esc(tr("Restore"))}">↺</button>` +
    `<button class="pill sm ses-x" data-drop aria-label="${esc(tr("Delete for good"))}" title="${esc(tr("Delete for good"))}">✕</button></div>`).join("") + `</div>`;
  html += asking === "empty"
    ? `<div class="ses-ask"><p>${esc(tr("Delete everything in the trash for good?"))}</p><div class="row">` +
      `<button class="key wide" data-askno>${esc(tr("Cancel"))}</button><button class="key wide danger" data-emptyyes>${esc(tr("Empty trash"))}</button></div></div>`
    : `<button class="ses-del" data-empty>${esc(tr("Empty trash"))}</button>`;
  return html;
}

function wireTrash() {
  const run = Sess.session() ? fn => { const out = Sess.apply(fn); ctx.scan.changed(); return out; } : null;
  for (const row of root.querySelectorAll("[data-tid]")) {
    const id = row.dataset.tid, title = row.querySelector(".ses-name").textContent;
    row.querySelector("[data-restore]").addEventListener("click", async () => {
      const r = await L.restore(ctx.store, id, { game: game(), running: run, runningId: Sess.session()?.id });
      ctx.ui.toast(r === "nolog" ? tr("Its log no longer exists – restore the log from the trash first, then the card.")
                                 : t("ses_restored", { name: title }));
      draw();
    });
    row.querySelector("[data-drop]").addEventListener("click", async () => {
      await L.dropForGood(ctx.store, id, { game: game(), tr });
      draw();
    });
  }
  root.querySelector("[data-empty]")?.addEventListener("click", () => { asking = "empty"; draw(); });
  root.querySelector("[data-askno]")?.addEventListener("click", () => { asking = null; draw(); });
  root.querySelector("[data-emptyyes]")?.addEventListener("click", async () => {
    asking = null;
    await L.emptyTrash(ctx.store, { game: game(), tr });
    draw();
  });
}

// ---------- one session ----------
async function drawSession(sid) {
  if (Sess.isRunning(sid)) await Sess.saved();
  const d = await S.load(ctx.store, sid);
  if (!d) { root.innerHTML = `<p class="ses-empty">${esc(t("ses_gone"))}</p>`; return; }
  const sess = new S.Session([], d, { game: game() });
  const st = sess.toDict().stats;
  const kind = S.kindOf(sess.info);
  const running = !d.ended && Sess.isRunning(sid);
  const manualLog = S.isManual(d);
  const kpis = logKpis(st);
  let html = `<div class="ses-when">${esc(new Intl.DateTimeFormat(locale(), { dateStyle: "full", timeStyle: "short" }).format(new Date((d.started || 0) * 1000)))}` +
    (d.ended ? "" : ` · <b>${esc(t("ses_running"))}</b>`) + `</div>` + kpiRow(kpis);
  html += `<h3 class="sec">${esc(t("ses_sec_session"))}</h3><div class="list ses-form">` +
    `<label class="lrow"><span>${esc(tr("Date"))}</span><input class="search ses-date" type="datetime-local" data-started ` +
    `value="${esc(S.localInput(d.started))}"></label>` +
    `<label class="lrow"><span>${esc(t("ses_title"))}</span><input class="search ses-in" data-f="title" maxlength="80" ` +
    `placeholder="${esc(t("ses_title_ph"))}" value="${esc(sess.info.title || "")}"></label>` +
    `<label class="lrow"><span>${esc(t("ses_paid"))}${priced ? `<small>${esc(t("ses_paid_why"))}</small>` : ""}</span><input class="search ses-in ses-num" ` +
    `data-f="paid" inputmode="decimal" value="${sess.info.paid ? esc(numText(sess.info.paid)) : ""}" placeholder="0"></label>` +
    `<label class="lrow ses-notes"><span>${esc(t("ses_notes"))}</span><textarea class="search ses-in" data-f="notes" rows="2" maxlength="2000">` +
    `${esc(sess.info.notes || "")}</textarea></label>` +
    `<div class="lrow ses-kindrow"><span>${esc(t("ses_kind"))}</span>` +
    (S.SCAN_KINDS.includes(kind)
      ? `<span class="seg ses-kind">${S.SCAN_KINDS.map(k => `<button data-kind="${k}"${k === kind ? ' class="on"' : ""}>${esc(t("ses_kind_" + k))}</button>`).join("")}</span>`
      : `<b>${esc(t("ses_kind_" + kind))}</b>`) + `</div>` +
    typeRow(d, kind, manualLog) + await tagsRow(sess.info.tags || []) + `</div>`;
  html += await actionsHtml(d, running, manualLog);
  if (st.biggest_hit && priced) {
    html += `<h3 class="sec">${esc(t("ses_hit"))}</h3><div class="list">${cardRow(st.biggest_hit)}</div>`;
  }
  html += `<h3 class="sec">${esc(t("ses_all_cards"))}</h3>`;
  // newest first, like the desktop's list: the last pack on top, in it the last card; each row knows its place (pi, ci)
  const packs = S.hasPacks(sess.info);
  const shown = packs ? sess.packs.map((p, i) => [i, p]).filter(([, p]) => p.cards.length).reverse()
    : [[null, null]];
  const rowsOf = i => i === null ? sess.packs.flatMap((p, pi) => p.cards.map((e, ci) => [pi, ci, e]))
    : sess.packs[i].cards.map((e, ci) => [i, ci, e]);
  if (!sess.packs.some(p => p.cards.length)) html += `<p class="ses-empty">${esc(t("ses_no_cards"))}</p>`;
  else for (const [i] of shown) {
    if (i !== null) html += packHead(sess, i);
    html += `<div class="list">` + rowsOf(i).reverse().map(([pi, ci, e]) => cardRow(e, { pi, ci, manual: manualLog })).join("") + `</div>`;
  }
  // a mixed trade: what was added or removed in other games – greyed out, view only; a tap: to that game's log
  const foreign = S.foreignRows(sess.info);
  if (foreign.length) {
    html += `<h3 class="sec ses-foreign-h">${esc(tr("From other games"))}</h3><div class="list ses-foreign">` + foreign.map(f => {
      const g = Games.game(f.g), can = !!sess.info.ticket && g?.status === "ready";   // held/off games: view only
      const to = t("ses_switch_to", { g: S.GAME_NICK[f.g] || g?.name || f.g.toUpperCase() });
      return `<${can ? `button type="button" data-foreign="${esc(f.g)}" aria-label="${esc(to)}"` : "div"} class="lrow ses-card ses-fcard">` +
        `<span class="ses-main"><span class="ses-name">${esc(f.name)}</span><span class="ses-sub">${esc(f.sub)}</span>` +
        (can ? `<span class="ses-note">${esc(to)} ›</span>` : "") + `</span></${can ? "button" : "div"}>`;
    }).join("") + `</div>`;
  }
  root.innerHTML = html;
  for (const [, el] of [...root.querySelectorAll(".ses-card .thumb")].entries()) ctx.ui.thumb(el, el.dataset.img || "");
  wireSession(sess, d);
  for (const b of root.querySelectorAll("[data-foreign]")) b.addEventListener("click", () => openForeign(b.dataset.foreign, sess.info.ticket));
}

// a greyed-out card of another game: switch there and show the log of the same ticket (app.show_ticket_session)
async function openForeign(game, ticket) {
  if (!(await ctx.switchGame(game))) return;   // busy or not usable: stay
  const all = await S.loadAll(ctx.store).catch(() => []);
  const hit = all.find(x => (x.info || {}).ticket === ticket);
  ctx.nav.go(hit ? "#/sessions/" + hit.id : "#/sessions");
}

// 25.5 -> "25,50" (de) / "25.50" (en) – whole amounts without decimals
const numText = v => { const s = Number.isInteger(v) ? String(v) : Number(v).toFixed(2); return ctx.lang() === "de" ? s.replace(".", ",") : s; };

// the desktop's "Actions" next to the log's head: in the library (a switch), as a deck, as a list, to the trash
async function actionsHtml(d, running, manualLog) {
  const coll = await Collection.load(ctx.store);
  const on = !running && !manualLog && L.inLibrary(coll, d.id);
  const libWhy = manualLog ? "Changes by hand are already in your collection – undo single lines instead"
    : running ? "Still running – when you end it you'll be asked whether the cards go into your collection"
    : on ? "Take this log's cards out of your collection again (the log stays)" : "Add all cards of this log to your collection";
  let html = `<h3 class="sec">${esc(tr("Actions"))}</h3><div class="ses-acts">` +
    `<button class="key wide" data-share>${esc(tr("Share image"))}</button>` +
    `<p class="ses-tip">${esc(tr("Share: log recap as an image – packs, value, balance and the best hits; to copy for WhatsApp/Discord or as PNG"))}</p>` +
    `<button class="key wide ses-lib${on ? " on" : ""}" data-lib${running || manualLog ? " disabled" : ""}><span class="ld"></span>${esc(tr("in the library"))}</button>` +
    `<p class="ses-tip">${esc(tr(libWhy))}</p>`;
  if (asking === "lib") html += askHtml(tr("Remove this log's cards from your collection? The log itself stays."), "",
    [["askno", tr("Cancel"), ""], ["libyes", tr("Remove from library"), "danger"]]);
  html += `<div class="row ses-two"><button class="key wide" data-deck>${esc(tr("Create deck …"))}</button>` +
    `<button class="key wide" data-list>${esc(tr("As list"))}</button></div>` +
    `<button class="key wide ses-trashkey" data-trash${running ? " disabled" : ""}>${esc(tr("To the trash"))}</button>` +
    (running ? `<p class="ses-tip">${esc(tr("End the running log first – then it can be deleted."))}</p>` : "");
  if (asking === "trash") {
    const booked = await L.tradeOf(ctx.store, d.id);
    const n = booked ? 0 : await L.cardsInLibrary(ctx.store, d.id);
    const keys = [["askno", tr("Cancel"), ""]].concat(booked
      ? [["undotrade", tr("Undo trade"), "on", t("lt_undo_sub")], ["keep", tr("To the trash, trade stays"), "", t("lt_keep_sub")]]
      : n ? [["keep", tr("To the trash, keep cards"), "on"], ["drop", tr("To the trash incl. cards"), "danger"]]
          : [["keep", tr("To the trash"), "danger"]]);
    html += askHtml(tr("Put this log into the trash? It stays there for 60 days."),
                    booked ? "" : n ? t("ses_in_coll", { n }) : "", keys, booked?.id,
                    booked ? foldMore(`<p class="ses-askwhy">${esc(t("ses_trade_why")).replace(/\n/g, "<br>")}</p>`) : "");
  }
  return html + `</div>`;
}

// a question in the page (no dialog): text, the why in small, the keys in a row (a third one on its own line)
function askHtml(text, why, keys, data = "", more = "") {
  return `<div class="ses-ask"${data ? ` data-arg="${esc(data)}"` : ""}><p>${esc(text)}</p>` +
    (why ? `<p class="ses-askwhy">${esc(why).replace(/\n/g, "<br>")}</p>` : "") +
    `<div class="row ses-askkeys">` + keys.map(([k, l, c, sub]) => `<button class="key wide${c ? " " + c : ""}" data-${k}>${esc(l)}${sub ? `<small class="ses-keysub">${esc(sub)}</small>` : ""}</button>`).join("") +
    `</div>${more}</div>`;
}

let ptypes = [];   // the pack types (scanpanel.packTypes: the game's + your own), loaded with the page

// "Type": the pack type of all packs (the desktop's combo) – packs of different types show "mixed" (stays so until one
// is chosen); scanning cards has no packs, so only the word; "Types …" lives in the scan screen's log settings
function typeRow(d, kind, manualLog) {
  if (manualLog) return "";
  if (kind === "cards") return `<div class="lrow"><span>${esc(tr("Type"))}</span><b>${esc(tr("Scan cards"))}</b></div>`;
  const pk = S.packKind(d);
  return `<div class="lrow ses-typerow"><span>${esc(tr("Type"))}<small>${esc(t("ses_type_all"))}</small></span>` +
    `<span class="chips ses-types">` + (pk.mixed ? `<button type="button" class="pill sm on" disabled aria-current="true">${esc(tr("mixed"))}</button>` : "") +
    ptypes.map(x => `<button class="pill sm${!pk.mixed && x.key === pk.type ? " on" : ""}" data-alltype="${esc(x.key)}">${esc(packTypeName(x.name))}</button>`).join("") +
    `</span></div>`;
}

// "Tags": the text field (comma or ·, like the scan screen) and the tags of your other logs to tap – one row that
// scrolls sideways, at most TAGS_MAX of them (the most used first: packtypes.all_tags)
const TAGS_MAX = 12;
async function tagsRow(tags) {
  const all = S.allTags(await S.loadAll(ctx.store).catch(() => [])).filter(x => !tags.includes(x)).slice(0, TAGS_MAX);
  return `<label class="lrow ses-tagrow"><span>${esc(t("ses_tags"))}</span><input class="search ses-in" data-f="tags" maxlength="160" ` +
    `placeholder="${esc(tr("none"))}" value="${esc(tags.join(" · "))}"></label>` +
    (all.length ? `<div class="ses-tagsugg">` + all.map(x => `<button class="pill sm" data-addtag="${esc(x)}">+ ${esc(x)}</button>`).join("") + `</div>` : "");
}

// a pack's head: number, type, value – tapped, its keys: the type, merge with the one before, delete
function packHead(sess, i) {
  const p = sess.packs[i];
  const open = openRow === "p:" + i;
  const type = p.type || sess.info.pack_type || "booster", known = ptypes.find(x => x.key === type);
  let html = `<button class="ses-pack" data-pack="${i}" aria-expanded="${open}"><span>${esc(t("ses_pack_n", { n: i + 1 }))}` +
    ` · <i>${esc(known ? packTypeName(known.name) : type)}</i></span>${priced ? `<b>${esc(money(S.packTotal(p)))}</b>` : ""}</button>`;
  if (!open) return html;
  html += `<div class="ses-rowkeys"><div class="chips">` + ptypes.map(x =>
    `<button class="pill sm${x.key === type ? " on" : ""}" data-ptype="${esc(x.key)}" data-pi="${i}">${esc(packTypeName(x.name))}</button>`).join("") + `</div>` +
    `<div class="ses-rk">` +
    (i > 0 ? `<button class="pill sm" data-merge="${i}" title="${esc(tr("Merge with the pack before (e.g. after “New pack” by mistake)"))}">⤒&nbsp;${esc(t("ses_merge"))}</button>` : "") +
    `<button class="pill sm" data-delpack="${i}">✕&nbsp;${esc(tr("Delete pack"))}</button></div>`;
  if (asking === "pack:" + i) html += askHtml(t("ses_pack_q", { n: i + 1 }), tr("It goes to the trash – “Undo” brings it back."),
    [["askno", tr("Cancel"), ""], ["packyes", tr("Delete pack"), "danger"]], String(i));
  return html + `</div>`;
}

function cardRow(e, at = null) {
  const n = Math.trunc(Number(e.delta ?? 1));
  const sub = [String(e.set || "").toUpperCase(), e.number ? "#" + e.number : "", (e.lang || "en") !== "en" ? String(e.lang).toUpperCase() : "",
               e.foil ? t("ses_foil") : ""].filter(Boolean).join(" · ");
  const img = String(e.id || "").startsWith("demo-") ? "" : ctx.cards.image(e, "small");
  const key = at ? `c:${at.pi}:${at.ci}` : "";
  const open = at && openRow === key;
  const note = e.why === "restored" ? "" : e.why || "";
  let html = `<div class="lrow ses-card${at ? " tap" : ""}${open ? " open" : ""}"${at ? ` data-row="${key}"` : ""}>` +
    `<div class="thumb" data-img="${esc(img)}"></div>` +
    `<span class="ses-main"><span class="ses-name">${esc(e.name || "?")}</span><span class="ses-sub">${esc(sub)}</span>` +
    (note ? `<span class="ses-note">${esc(note)}</span>` : "") + `</span>` +
    `<span class="ses-fig"><span class="ses-val">${!priced ? "" : e.price == null ? "–" : esc(money(e.price))}</span>` +
    (n !== 1 ? `<span class="ses-bal">${n > 0 ? "+" : "−"}${Math.abs(n)}</span>` : "") + `</span></div>`;
  if (!open) return html;
  if (at.manual) {   // a line by hand: only "Undo" (the collection follows)
    html += `<div class="ses-rowkeys ses-rk"><button class="pill sm" data-undoline="${at.ci}" title="${esc(tr("Take this change back – the collection follows"))}">↺&nbsp;${esc(tr("Undo"))}</button></div>`;
    if (asking === "undo:" + at.ci) html += `<div class="ses-rowkeys">` + askHtml(tr("Undo anyway?"), undoWhy,
      [["askno", tr("Cancel"), ""], ["undoyes", t("ses_undo_anyway"), "danger"]], String(at.ci)) + `</div>`;
    return html;
  }
  const fin = forGame(game()).option(e);
  return html + `<div class="ses-rowkeys ses-rk" data-pi="${at.pi}" data-ci="${at.ci}">` +
    `<button class="pill sm" data-act="plus" title="${esc(tr("Count once more (key +)"))}">+1</button>` +
    `<button class="pill sm${fin?.foil ? " on" : ""}" data-act="foil" title="${esc(tr("Switch finish (Foil, or Normal → Holo → Reverse Holo)"))}">${esc(fin?.short || "F")}</button>` +
    `<button class="pill sm" data-act="gear">⚙&nbsp;${esc(tr("Change card …"))}</button>` +
    `<button class="pill sm" data-act="remove" title="${esc(tr("Remove card"))}">✕&nbsp;${esc(tr("Remove card"))}</button></div>` +
    (asking === `gear:${at.pi}:${at.ci}` ? gearPanel(e, at) : "");
}

// "Change card …" on a saved log (the desktop's EditPage: the scan screen's card panel on a log row) – inline under the
// row: language, condition, edition, another print of the same card. Every tap is applied at once (like the scan
// screen's panel); the collection follows the log (Collection.sync_session).
function gearPanel(e, at) {
  const F = forGame(game());
  const langs = ctx.cards.langsOf(e.set, e.number);
  const langList = langs.length ? langs : gameLangs(game());
  const eds = F.editions(e);
  const shown = Conditions.shownKey(e);
  const pill = (label, on, attrs) => `<button class="pill sm${on ? " on" : ""}" ${attrs}>${esc(label)}</button>`;
  // the prints as the card page's strip shows them (ui.js printStripHtml – one per set + number, English first, this one
  // lit and in the middle); a tap = that print for this copy
  const prints = stripPrints(ctx.cards, e.id);
  const isMe = c => String(c.set_code || c.set).toLowerCase() === String(e.set || "").toLowerCase() && String(c.number) === String(e.number);
  return `<div class="ses-gear" data-gpi="${at.pi}" data-gci="${at.ci}">` +
    `<div class="ses-gh">${esc(t("p_lang"))}</div><div class="ses-chips">` +
    langList.map(l => pill(langShort(l), (e.lang || "en") === l, `data-glang="${esc(l)}"`)).join("") + `</div>` +
    `<div class="ses-gh">${esc(t("p_cond"))}</div><div class="ses-chips">` +
    Conditions.scale().map(([k, sh]) => pill(sh, shown === k, `data-gcond="${k}"`)).join("") + `</div>` +
    (eds.length ? `<div class="ses-gh">${esc(t("p_edition"))}</div><div class="ses-chips">` + pill(t("p_none"), !e.edition, `data-ged=""`) +
      eds.map(x => pill(x.label, e.edition === x.key, `data-ged="${esc(x.key)}"`)).join("") + `</div>` : "") +
    (prints.length > 1 ? `<div class="ses-gh">${esc(t("p_other_print"))} <small>· ${prints.length}</small></div>` +
      printStripHtml(prints, { me: isMe, attrs: c => `data-gprint="${esc(c.id)}"`, image: c => ctx.cards.image(c, "small"),
                               price: c => priced ? ctx.money(ctx.prices?.get(c.id)?.all || c) || "" : "" }) : "") +
    `</div>`;
}
let undoWhy = "";

// a log's key figures – without prices (Core) only the counts
function logKpis(st) {
  if (!priced) return [[t("ses_cards_h"), String(st.cards)]].concat(st.packs ? [[t("ses_packs_h"), String(st.packs)]] : []);
  const kpis = [[t("ses_value"), money(st.total)], [t("ses_cards_h"), String(st.cards)]];
  if (st.packs) kpis.push([t("ses_packs_h"), String(st.packs)], [t("ses_avg_pack"), money(st.avg_pack)]);
  if (st.profit !== null) kpis.push([t("ses_balance"), signed(st.profit)]);
  return kpis;
}

function kpiRow(kpis) {
  return `<div class="ses-kpis">` + kpis.map(([l, v], i) =>
    `<div class="ses-kpi${i ? "" : " first"}"><span class="ses-kv">${esc(v)}</span><span class="ses-kl">${esc(l)}</span></div>`).join("") + `</div>`;
}

function wireSession(sess, d) {
  // the running log lives in the scan screen (scansession.js): changes go through it, else its next card writes the
  // old state back over them
  const running = () => !sess.ended && Sess.isRunning(sess.id);
  const store = ctx.store, sid = sess.id;
  const run = fn => { const out = Sess.apply(fn); ctx.scan.changed(); return out; };
  // a change on the log's cards / packs: through the scan screen when it runs, else into the store (the library follows)
  const edit = async fn => { if (running()) { run(fn); await Sess.saved(); } else await L.apply(store, sid, fn, { game: game() }); draw(); };
  const save = async () => {
    await S.save(store, { ...d, ...sess.toDict() });
    ctx.ui.toast(t("ses_saved"));
  };
  for (const inp of root.querySelectorAll(".ses-in")) inp.addEventListener("change", async () => {
    const f = inp.dataset.f;
    if (f === "paid") {
      const v = Number(String(inp.value).replace(/\s/g, "").replace(",", "."));
      const paid = Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : 0.0;
      inp.value = paid ? numText(paid) : "";
      sess.setInfo({ paid });
    } else if (f === "tags") {
      const tags = S.parseTags(inp.value);
      inp.value = tags.join(" · ");
      sess.setInfo({ tags });
    } else sess.setInfo({ [f]: inp.value.trim() });
    if (running()) {
      await Sess.editInfo(f === "paid" ? { paid: sess.info.paid } : { [f]: sess.info[f] });
      ctx.ui.toast(t("ses_saved"));
    } else await save();
    redrawFigures(sess);
  });
  // the date (the desktop's date field): the list sorts by it, so it's in the right place when you go back
  root.querySelector("[data-started]")?.addEventListener("change", e => {
    const ts = S.fromLocalInput(e.target.value);
    if (ts !== null) edit(s => { s.started = ts; });
  });
  // the type of all packs (leaving "mixed" = every pack gets the chosen one)
  for (const b of root.querySelectorAll("[data-alltype]")) b.addEventListener("click", () => {
    const key = b.dataset.alltype;
    edit(s => { s.packs.forEach((_, i) => s.setPackType(key, i)); s.info.pack_type = key; });
  });
  for (const b of root.querySelectorAll("[data-addtag]")) b.addEventListener("click", async () => {
    const tags = [...(sess.info.tags || []), b.dataset.addtag];
    sess.setInfo({ tags });
    if (running()) await Sess.editInfo({ tags }); else await S.save(store, { ...d, ...sess.toDict() });
    draw();
  });
  for (const b of root.querySelectorAll("[data-kind]")) b.addEventListener("click", async () => {
    if (b.classList.contains("on")) return;
    if (running()) {
      if (!(await Sess.setKind(b.dataset.kind))) { ctx.ui.toast(t("ses_kind_locked")); return; }
    } else {
      if (!sess.setKind(b.dataset.kind)) { ctx.ui.toast(t("ses_kind_locked")); return; }
      await save();
    }
    draw();
  });
  // actions
  const q = (sel, fn) => root.querySelector(sel)?.addEventListener("click", fn);
  q("[data-askno]", () => { asking = null; draw(); });
  q("[data-lib]", async () => {
    if (root.querySelector("[data-lib]").classList.contains("on")) { asking = asking === "lib" ? null : "lib"; draw(); return; }
    await L.toggleLibrary(store, sid, { game: game() });
    draw();
  });
  q("[data-libyes]", async () => { asking = null; await L.toggleLibrary(store, sid, { game: game() }); draw(); });
  q("[data-deck]", async () => {
    const deck = await L.toDeck(store, await S.load(store, sid), { game: game(), tr });
    if (deck) ctx.ui.toast(tr("Deck created") + ": " + deck.name);
  });
  q("[data-list]", async () => {
    if (await L.toList(store, await S.load(store, sid))) ctx.ui.toast(tr("List created from the log"));
  });
  q("[data-share]", async () => {   // the log's recap as a picture (collection/share.py) – the phone's share menu
    const b = root.querySelector("[data-share]");
    b.disabled = true;
    try {
      // Orbit read now (it may have changed since the page was drawn): in Core no amount on a picture that leaves the app
      priced = pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));
      const dd = { ...d, ...sess.toDict() }, st = dd.stats, info = dd.info || {};
      const C = S.COUNTERS[game()] || S.COUNTERS.mtg, cn = st.counts || {};
      const packs = S.hasPacks(info), paid = Number(st.paid || info.paid || 0);
      // the desktop's colours (collection/share.py): a shared image looks the same from the PC and the phone (lead 03.11.)
      const kpis = (packs ? [[t("ses_packs_h"), String(st.packs), Share.INK]] : []).concat([[tr("Cards"), String(st.cards), Share.INK]]);
      if (priced) {
        kpis.push([tr("Value"), money(st.total), Share.CYAN]);
        if (packs) kpis.push([tr("Ø per pack"), money(st.avg_pack), Share.INK]);
        if (paid) kpis.push([t("ses_paid_short"), money(paid), "#aab1c8"], [t("ses_balance"), signed(st.total - paid), st.total - paid >= 0 ? Share.GREEN : Share.RED]);
      }
      const blob = await Share.render(dd, {
        title: [info.title, info.product].filter(Boolean).join(" · ") || tr("Pack opening"),
        sub: L.dateText(dd.started), kpis,   // 02.11.2026 in every language, like the desktop's share.py (lead 03.11.) game: game(),
        chips: [[`${cn.mythic || 0} ${C.tiers[0][0]}`, "#ff8a3d"], [`${cn.rare || 0} ${C.tiers[1][0]}`, "#e7c35a"], [`${cn.foil || 0} ${C.third}`, Share.PINK]],
        bigLabel: tr("Biggest hit").toUpperCase(), money: v => priced ? money(v) : "",
        image: e => game() !== "mtg" || String(e.id || "").startsWith("demo-") ? "" : ctx.cards.image(e, "normal"),
        // only Magic's images come in for now (Scryfall); Pokémon/Yu-Gi-Oh! sources get legal's own look first
        credit: game() === "mtg" ? "Card images © Wizards of the Coast · via Scryfall · unofficial fan content" : "",
        profile: await Share.profileOf(ctx.store),
        profileLabel: tr("opened"),   // share.py: "opened" under the name
      });
      const r = await Share.share(blob, (info.title || "log").replace(/[\\/:*?"<>|]+/g, "_"));
      if (r === "saved") ctx.ui.toast(t("ses_share_saved"));
    } catch (e) { console.warn("share:", e); ctx.ui.toast(t("ses_share_fail")); }
    finally { b.disabled = false; }
  });
  q("[data-trash]", () => { asking = asking === "trash" ? null : "trash"; draw(); });
  for (const how of ["keep", "drop"]) q(`[data-${how}]`, async () => {
    asking = null;
    await L.toTrash(store, sid, how);
    ctx.ui.toast(t("ses_deleted"), { label: tr("Undo"), run: async () => { if (await L.restore(store, "log:" + sid) === "ok") { if (how === "drop") await L.toggleLibrary(store, sid, { game: game() }); draw(); } } });
    ctx.nav.replace("#/sessions");
  });
  q("[data-undotrade]", async () => {
    asking = null;
    const bid = root.querySelector("[data-arg]")?.dataset.arg;
    if (bid && await L.undoTrade(store, bid)) ctx.ui.toast(tr("Trade undone"));
    ctx.nav.replace("#/sessions");
  });
  // rows: tap shows (or hides) their keys
  for (const r of root.querySelectorAll("[data-row]")) r.addEventListener("click", () => {
    openRow = openRow === r.dataset.row ? null : r.dataset.row; asking = null; draw();
  });
  for (const b of root.querySelectorAll("[data-pack]")) b.addEventListener("click", () => {
    const k = "p:" + b.dataset.pack; openRow = openRow === k ? null : k; asking = null; draw();
  });
  for (const b of root.querySelectorAll("[data-ptype]")) b.addEventListener("click", () => {
    const pi = Number(b.dataset.pi);
    edit(s => s.setPackType(b.dataset.ptype, pi));
  });
  for (const b of root.querySelectorAll("[data-merge]")) b.addEventListener("click", () => {
    openRow = null; edit(s => s.mergeIntoPrevious(Number(b.dataset.merge)));
  });
  for (const b of root.querySelectorAll("[data-delpack]")) b.addEventListener("click", () => { asking = "pack:" + b.dataset.delpack; draw(); });
  q("[data-packyes]", async () => {
    const pi = Number(root.querySelector("[data-arg]").dataset.arg);
    asking = null; openRow = null;
    const id = await L.deletePack(store, sid, pi, { game: game(), tr, running: running() ? run : null });
    afterRemove(id, t("ses_pack_deleted", { n: pi + 1 }));
  });
  for (const b of root.querySelectorAll("[data-act]")) b.addEventListener("click", async () => {
    const box = b.closest("[data-pi]"), pi = Number(box.dataset.pi), ci = Number(box.dataset.ci);
    const act = b.dataset.act;
    if (act === "plus") return edit(s => s.duplicate(ci, pi));
    if (act === "foil") return edit(s => s.toggleFoil(ci, pi));
    if (act === "gear") { const k = `gear:${pi}:${ci}`; asking = asking === k ? null : k; draw(); return; }
    if (act === "remove") {
      const name = sess.packs[pi]?.cards[ci]?.name || "?";
      openRow = null;
      if (running()) await Sess.saved();
      const id = await L.removeCard(store, sid, pi, ci, { game: game(), running: running() ? run : null });
      afterRemove(id, t("ses_card_removed", { name }));
    }
  });
  // "Change card …": the inline panel's chips (gearPanel)
  for (const b of root.querySelectorAll(".ses-gear button")) b.addEventListener("click", async () => {
    const box = b.closest("[data-gpi]"), pi = Number(box.dataset.gpi), ci = Number(box.dataset.gci);
    const e = sess.packs[pi]?.cards[ci];
    if (!e) return;
    const g = b.dataset;
    if (g.glang !== undefined) return edit(s => s.setCard(e.added, { lang: g.glang }));
    if (g.gcond !== undefined) return edit(s => s.setCard(e.added, { cond: { cond: g.gcond } }));
    if (g.ged !== undefined) return edit(s => s.setCard(e.added, { edition: g.ged }));
    if (g.gprint) { if (b.classList.contains("me")) return; const c = ctx.cards.get(g.gprint); if (c) return edit(s => s.replace(c, ci, pi)); }
  });
  wirePrintStrip(root);   // the strip's pictures (NoImage where none), this print in the middle
  // a line by hand: undo (when the card moved on since: why, and ask first)
  const undoLine = async (ci, force) => {
    const line = (d.packs[0]?.cards || [])[ci];
    if (!line) return;
    const coll = await Collection.load(store);
    const [res, why] = await Manual.undo(store, coll, sid, line.added, { force, tr, game: game() });
    if (res === "moved") { undoWhy = why + "\n\n" + t("ses_undo_q"); asking = "undo:" + ci; draw(); return; }
    if (res === "ok") await coll.save(store);
    asking = null; openRow = null;
    ctx.ui.toast(res === "ok" ? t("ses_change_undone") : why);
    draw();
  };
  for (const b of root.querySelectorAll("[data-undoline]")) b.addEventListener("click", () => undoLine(Number(b.dataset.undoline), false));
  q("[data-undoyes]", () => undoLine(Number(root.querySelector("[data-arg]").dataset.arg), true));

  function afterRemove(trashId, text) {
    draw();
    if (!trashId) return;
    ctx.ui.toast(text, { label: tr("Undo"), run: async () => {
      await L.restore(store, trashId, { game: game(), running: running() ? run : null, runningId: running() ? sid : null });
      draw();
    } });
  }
}

// after editing the stake: only the figures at the top change (the form keeps its focus and scroll position)
function redrawFigures(sess) {
  const st = sess.toDict().stats;
  const kpis = logKpis(st);
  root.querySelector(".ses-kpis").outerHTML = kpiRow(kpis);
  fadeKpis();
}

// ---------- statistics (pages/statsview.js: the desktop's three tabs, filter and charts) ----------
async function drawStats(all) {
  SV.bind(ctx, { money, priced, titleOf, go: h => ctx.nav.go(h), redraw: () => draw() });
  root.innerHTML = tabs("stats") + await SV.draw(all);
  wireTabs();
  SV.wire(root);
}

async function seedIfAsked() {
  if (params.query.seed !== "1" || !query().get("fresh")) return false;
  if ((await S.loadAll(ctx.store)).length) { ctx.nav.replace("#/sessions"); return true; }
  const names = [["Sheoldred, the Apocalypse", "mythic", 62.4], ["Ragavan, Nimble Pilferer", "mythic", 38.9], ["The One Ring", "mythic", 54.1],
                 ["Orcish Bowmasters", "rare", 21.5], ["Fable of the Mirror-Breaker", "rare", 14.2], ["Sol Ring", "uncommon", 1.25],
                 ["Lightning Bolt", "common", 0.6], ["Llanowar Elves", "common", 0.3], ["Counterspell", "common", 0.45], ["Opt", "common", 0.1]];
  let n = 0, seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const card = () => { const [name, rarity, eur] = names[Math.min(names.length - 1, Math.floor((1 - rnd() * rnd() * rnd()) * names.length))]; n++;
    return { id: `demo-${n}`, name, set: "DMO", number: String(n), rarity, eur, eur_foil: Math.round(eur * 180) / 100, img: "", finishes: ["nonfoil", "foil"] }; };
  const now = Date.now() / 1000;
  const plan = [[2, "packs", 6, 19.99, "Bloomburrow"], [9, "cards", 1, 0, ""], [23, "packs", 4, 24.0, ""], [41, "cards", 1, 0, "Binder sortiert"],
                [75, "packs", 3, 15.0, "Draft-Abend"], [130, "singles", 1, 12.0, "Tausch mit Ben"], [200, "packs", 8, 39.9, ""]];
  for (const [ago, kind, packs, paid, title] of plan) {
    let clock = now - ago * 86400;
    const s = new S.Session([], null, { game: game(), now: () => (clock += 37) });
    s.setInfo({ kind, paid, title });
    for (let p = 0; p < packs; p++) {
      if (p) s.newPack();
      for (let c = 0; c < (kind === "packs" ? 10 + Math.floor(rnd() * 5) : 6 + Math.floor(rnd() * 20)); c++) s.addManual(card(), rnd() < 0.12);
    }
    const d = s.toDict();
    d.ended = ago > 2 ? clock : null;
    await S.save(ctx.store, d);
  }
  ctx.nav.replace("#/sessions");
  return true;
}
