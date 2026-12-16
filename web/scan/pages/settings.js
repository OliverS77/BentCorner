// Bent°Corner Web – Settings (Gordon, lead 03.11.), sorted like the desktop's settings (ui/qsetpages.py), everything in
// the page – no sheet, no dimming. Values live in store.global "settings" (logic/prefs.js: one record per key); app.js
// loads them, binds conditions and hands them to every page as ctx.prefs. A switch only appears when something in the
// web reads it (prefs.SHOWN) – a switch that does nothing would be a bug in Oliver's userflow test.
//   #/settings[/<section>]   General · Collection & prices · Presentation · Scanning · Friends & privacy · Account ·
//   Data (storage) · Mini game · About & legal
// 0.9.15 l (Oliver 11.12.2026, docs/entscheidungen/web-einstellungen-menue.md): a phone menu – #/settings is the list of
// sections (name, grey short line, ›, the lamp at the row); a tap slides the section's own page in from the right
// (#/settings/<section>, so the back key and the phone's back button step back to the list). Two layers with fixed
// places, each its own scroller: nothing jumps while sliding, the list stays where it was. No "Game" row any more –
// the game is picked in the bar at the top.
import { esc, t, tr, getLang, addShared, addTexts, foldMore, OUT } from "../i18n.js";
import shared from "../i18n/shared.js";
import art from "../logic/scalperart.js";   // the mini game's name (art.title)
addTexts({   // PLAN-EINFACH C (library qtquick aea67af9, legal 07.11. – abgenommen, wortgleich mit dem PC)
  st_offline: ["Offline backups", "Offline-Sicherungen"],
  // legal 10.12. (library, PC = desk-acc-0914 3eaff15d): the online backup's key comes from the ID's key the file carries
  st_bk_key: ["Whoever has a backup can read your collection – your online backup too – and act as you. Don't pass backups on.",
              "Wer eine Sicherung hat, kann deine Sammlung lesen – auch deine Online-Sicherung – und als du auftreten. Gib Sicherungen nicht weiter."],
  // review H2-2 (08.11.) – legal 08.11. (ID, not „Kennung“)
  st_id_ask: ["This backup belongs to another ID than this device. If you take it, this device uses that ID from now on – with its friends and its online backup; this device's previous ID and its friends will then be gone here. Bent°Corner sets your current data on this device aside first. Only take backups that are yours.",
              "Diese Sicherung gehört zu einer anderen ID als dieses Gerät. Übernimmst du sie, nutzt dieses Gerät ab jetzt diese ID – mit ihren Freunden und ihrer Online-Sicherung; die bisherige ID dieses Geräts samt ihren Freunden ist hier dann nicht mehr da. Deine bisherigen Daten auf diesem Gerät legt Bent°Corner vorher beiseite. Übernimm nur Sicherungen, die von dir sind."],
  st_id_take: ["Take the ID", "ID übernehmen"],
  st_id_data: ["Only load the data", "Nur die Daten laden"],
  st_id_data_why: ["Loads collection, decks, lists and binders – without ID and friends.", "Lädt Sammlung, Decks, Listen und Binder – ohne ID und Freunde."],
  st_id_cancel: ["Cancel", "Abbrechen"],
  st_why_t: ["Why is this important?", "Warum ist das wichtig?"],
});
import { theme, setTheme, changeLang, aiReady, aiStored, backupLamp, runUpdate } from "../shell.js";
import { updateReady, shownVersion } from "../update.js";
import { BETA } from "../logic/version.js";
import * as Feedback from "../logic/feedback.js";
// "Report a bug or send feedback": the mail program opens with version and device filled in – the app sends nothing
const feedbackHref = () => Feedback.feedbackHref({ subject: t("feedback_subject", { v: shownVersion() }), ask: t("feedback_ask"),
  versionLabel: t("feedback_ver"), version: shownVersion(), deviceLabel: t("feedback_dev") });
import { restore, wipe } from "../store.js";
import { saveBackupFile } from "./backupfile.js";
import * as B from "../logic/backup.js";
import * as Src from "../logic/source.js";
import { busy } from "../ui.js";
import { record, SHOWN, CURRENCIES } from "../logic/prefs.js";
import * as Sound from "../logic/scansound.js";
import { pricesOn, FULL_ORBIT_PAGE } from "../logic/orbit.js";
import { SHOPS } from "../logic/shoplinks.js";
import { EXPORT_FORMATS } from "../logic/tradefile.js";
import { gameLangs, ALL_LANGS } from "../logic/collection.js";
import { SYNC } from "../logic/buildflags.js";
import * as ACC from "./account-ui.js";
import { terms as findTerms, matches } from "../logic/setfind.js";
addShared(shared);

let ctx = null, root = null, armed = 0;
// the open section (null = the list); here: the page is on screen – a tap slides, an arrival from elsewhere doesn't
let sub = null, here = false;
// Oliver 11.12.2026: "Mini game" stays a section for now (his answer is open) – false drops its row and its page
const MINIGAME = true;
// the search (qsettings.py): the field stays above the list; with a text the list gives way to the parts that match
let query = "", flash = null, findT = 0;
const FLASH_MS = 2600;
// "Buy me a coffee" (qsetpages.coffee_link / COFFEE_URL): a plain text link, nothing embedded, no logo (legal 03.11.;
// marketing/legal 04.12., docs/entscheidungen/spenden.md – the yellow sticker with the cup is gone)
const COFFEE_URL = "https://buymeacoffee.com/oliverschunn";   // qsettings.FLASH_MS: how long a jumped-to row stays marked

export default {
  key: "settings",
  title: "pg_settings",
  nav: "more",
  back: true,
  async init(c) {
    ctx = c;
    addEventListener("bc-prefs", () => { if (root?.isConnected && !root.closest("[hidden]")) draw(); });
    // leaving Settings: a new protection code shown for a request („Code verloren?“) is dropped – it lives only in
    // this page's memory until it is sent (lead/performance 07.11.), never in storage; so is a code field's state
    addEventListener("hashchange", () => { if (!/^#\/settings(\/|$)/.test(location.hash)) { leaveOnline(); leaveAccount(); } });
  },
  // #/settings/<section> opens that section's page (the library's "Display": #/settings/looks – the desktop's
  // go_settings("display"), legal 02.11.)
  async show(el, params) {
    readOrbit();
    root = el;
    if (!root.querySelector(".st-l1")) {   // once: the list layer (field + what draw() fills – typing keeps its focus) and the section layer
      root.innerHTML = `<div class="st-l1"><div class="st-find"><input class="search st-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>` +
        `<div class="st-body"></div></div><div class="st-l2"></div>`;
      wireFind();
    }
    const want = params?.path?.[0] || null;
    if (want) clearFind();   // a link from elsewhere: an old search is cleared (qsettings.arrive)
    const slide = here && want !== sub;   // a tap here (or back) slides; arriving from another page shows it at once
    if (want && want !== sub) { const l2 = root.querySelector(".st-l2"); if (l2) l2.scrollTop = 0; }   // a section starts at its top
    here = true;
    // way B: the Full Orbit page's switches are never on beforehand – one left on alone goes off with the visit
    if (want === "full-orbit" && want !== sub && !accUi.addOk) { delete accUi.addUnd; delete accUi.addAge; }
    if (want === "full-orbit") orbitFrom = params?.path?.[1] || null;
    sub = want;
    draw();
    place(slide);
  },
  hide() { here = false; },
  onLang() { if (root?.isConnected) { draw(); place(false); } },
  onGame() { if (root?.isConnected) draw(); },
};

// the list or a section's page: the layer slides (ui.css: html.calm / reduced motion = no transition); the head says
// where you are – "Settings" or the section's name, one line, so the head never grows
function place(slide) {
  const l1 = root?.querySelector(".st-l1"), l2 = root?.querySelector(".st-l2");
  if (!l1 || !l2) return;
  const p = sub && !query ? l2.querySelector(`.st-sub[data-fold="${CSS.escape(sub)}"]`) : null;
  if (sub && !p) sub = null;   // an unknown or hidden section (e.g. an old link): the list
  if (!slide) root.classList.add("st-now");
  root.classList.toggle("st-in", !!p);
  l1.inert = !!p;
  l2.inert = !p;
  if (!slide) { void root.offsetWidth; root.classList.remove("st-now"); }
  const h = root.closest(".page")?.querySelector(".head h1");
  if (h) { h.textContent = p ? p.dataset.t : t("pg_settings"); h.classList.toggle("st-subh", !!p); }
}
const lampAt = (key, on) => root?.querySelector(`.st-mrow[data-row="${key}"]`)?.classList.toggle("st-lamp", !!on);

// ---------- building blocks ----------
const seg = (name, opts, on) => `<span class="seg" data-seg="${name}">${opts.map(([v, label]) =>
  `<button type="button" data-v="${esc(String(v))}"${String(v) === String(on) ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"'}>${esc(label)}</button>`).join("")}</span>`;
const onOff = (name, on) => seg(name, [["1", t("set_on")], ["0", t("set_off")]], on ? "1" : "0");
const row = (label, ctrl, tip = "", more = "") => `<div class="lrow st-row"><span>${esc(label)}${tip ? `<small>${esc(tip)}</small>` : ""}</span>${ctrl}</div>` +
  (more ? foldMore(`<p class="why">${esc(more)}</p>`) : "");   // Weniger Text 2: the tip short, its full text of before behind „More about it ›“
const link = (id, label, right = "›") => `<button type="button" class="lrow" data-go="${id}"><span>${esc(label)}</span><b class="chev">${esc(right)}</b></button>`;
const show = k => SHOWN.has(k);

// Orbit's Core: no prices – no "Hit from … €" and no € in the sound tip (lead 03.11., like the desktop)
let priced = true;
async function readOrbit() {
  const p = pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));
  if (p !== priced) { priced = p; draw(); }
}

// the backup file carries the key only where the sync is built in (legal's line from the big 0.9.7 on)
import * as BuildFlags from "../logic/buildflags.js";
const SYNC_BUILT = BuildFlags.SYNC === true;
// the online backup's block (rescue-ui.js; ports' logic/syncaccount.js) – its own state survives redraws
const onlineUi = {};
export function leaveOnline() {
  delete onlineUi.changed;   // „Ab jetzt gilt nur der neue Schutz-Code …“ only until the section is left (legal 07.11.)
  if (onlineUi.change) { delete onlineUi.change; }   // the old code's step: nothing kept (RAM only, the field is empty)
  if (onlineUi.rescue?.old) delete onlineUi.rescue;   // a change half done: the old code goes with it
  delete onlineUi.askBoth;   // a restore asked but not answered: the opened identity and the code's key go (RAM only)
  if (!onlineUi.req && !onlineUi.guard) return;
  delete onlineUi.req; delete onlineUi.guard;
  const el = root?.querySelector(".st-online");
  if (el) el.innerHTML = "";   // the code is gone from the page too; drawn again on the next visit
}
// „Alles auf diesem Gerät löschen“ in 0.9.7 (forget-ui.js): the key opens the choice right below it (no pop-up)
const forgetUi = {};
async function drawForget() {
  const el = root?.querySelector(".st-forget");
  if (!el) return;
  const F = await import("./forget-ui.js"), G = ctx.store.global;
  const hasId = !!(await G.get("settings", "sync_seed").catch(() => null))?.v;
  el.innerHTML = await F.topHtml(G) + (forgetUi.open ? F.forgetHtml(forgetUi, { hasId }) : "");
  if (!forgetUi.open) return;
  F.wireForget(el, forgetUi, { G, redraw: drawForget, done: () => location.replace(location.pathname + location.search),
    onLost: async () => { forgetUi.guard = null; (await import("./guardreq.js")).askRequest(h => { location.hash = h; }); drawOnline(); } });
}

const removedUi = {};
async function drawRemoved() {
  const el = root?.querySelector(".st-removed");
  if (!el) return;
  const RU = await import("./removed-ui.js");
  el.innerHTML = await RU.html(removedUi);
  RU.wire(el, removedUi, { redraw: drawRemoved });
}

// 0.9.15 d (Oliver 10.12.2026): the copy before the update – only when there is one (pages/preupdate-ui.js)
const preUi = {};
async function drawPre() {
  const el = root?.querySelector(".st-preupdate");
  if (!el) return;
  const PU = await import("./preupdate-ui.js");
  el.innerHTML = await PU.html(preUi);
  PU.wire(el, preUi, { redraw: drawPre });
}
const preBackUi = {};
async function drawPreBack() {   // the 30-day copy „Go back“ made – right under „Before the update“, the PC's sentence
  const el = root?.querySelector(".st-preback");
  if (!el) return;
  const RU = await import("./removed-ui.js");
  el.innerHTML = await RU.html(preBackUi, { kind: "update" });
  RU.wire(el, preBackUi, { redraw: drawPreBack });
}

// „Karten aktuell halten“ (Oliver 17.11.2026; gamedata.js cardsAuto / loadNewCards / setCardsAuto): the box on top of
// Data – „Cards up to date“, or one line per game with its size and „Load new sets“ (only while the switch is off), and
// the switch itself with its one line (the desktop's tooltip – no tooltips on a phone)
let cardsPct = "";
async function drawCards() {
  const el = root?.querySelector(".st-cards");
  if (!el) return;
  let c;
  try { c = await (await import("../gamedata.js")).cardsAuto(); } catch (e) { console.warn("cards auto:", e); return; }
  if (!el.isConnected) return;
  const CA = await import("../logic/cardsauto.js");
  const lines = c.games.map(g => `<p class="ka-ln">${esc(t(g.kind === "cards" ? "ka_line_cards" : "ka_line_sets", { game: g.name, mb: CA.mb(g.bytes) }))}</p>`).join("");
  el.innerHTML = `<div class="ka"><h3 class="sec">${esc(t("ka_title"))}</h3>` +
    (c.busy ? `<p class="ka-ok ka-pct" role="status">${esc(cardsPct || t("loading"))}</p>`
      : c.games.length ? lines + (c.saving ? `<p class="ka-ok ka-saving">${esc(t("ka_saving"))}</p>` : "") +
        `<button type="button" class="key wide" data-act="ka-load">${esc(t("ka_load"))}</button>`
      : `<p class="ka-ok">${esc(t("ka_ok"))}</p>`) +
    `<div class="ka-row"><span id="ka-l">${esc(t("ka_switch"))}<small>${esc(t(c.on ? "ka_tip_on" : "ka_tip_off"))}</small></span>` +
    `<button type="button" class="sh-sw${c.on ? " on" : ""}" role="switch" aria-checked="${c.on}" aria-labelledby="ka-l" data-act="ka-flip"${c.busy ? " disabled" : ""}><i aria-hidden="true"></i></button></div></div>`;
  const run = async fn => {
    const G = await import("../gamedata.js");
    cardsPct = "";
    try { await fn(G, x => { cardsPct = t("ka_busy", { game: x.name, pct: x.pct }); const l = root?.querySelector(".ka-pct"); if (l) l.textContent = cardsPct; }); }
    catch (e) { console.info("cards auto:", e?.status ?? e?.message ?? e); ctx.ui.toast(t("ka_fail")); }
    cardsPct = "";
    drawCards();
  };
  el.querySelector('[data-act="ka-load"]')?.addEventListener("click", () => run((G, p) => G.loadNewCards(p)));
  el.querySelector(".ka-row").addEventListener("click", () => { if (!c.busy) run(G => G.setCardsAuto(!c.on)); });
}
addEventListener("bc-cardsauto", () => { if (root?.isConnected && !root.closest("[hidden]")) { drawCards(); bkpLine(); } });
// „Koppeln neu“ (account-ui.js): the code, New code, the devices, Delete online – its state lives in RAM only
const accUi = {};
// .148 (the key page gone after „Create“): draws overlap – a page draw started by a settings write during „Create“ waits
// on the device list (network) and ended AFTER the key page, writing its older picture over it. Only the newest draw writes.
let accDraw = 0;
export const accDrawGuard = () => { const n = ++accDraw; return () => n === accDraw; };
async function drawAccount() {
  const el = root?.querySelector(".st-account");
  if (!el) return;
  const latest = accDrawGuard();
  let h;
  try { h = await ACC.settingsHtml(accUi); } catch (e) { console.warn("account:", e); return; }
  if (!latest() || !el.isConnected) return;
  el.innerHTML = h;
  ACC.wireSettings(el, accUi, drawAccount, { toOrbit: () => ctx.nav.go(FULL_ORBIT_PAGE) });
  drawFullOrbit();
  // D: the lamp at „Account and devices“ while a hint (line + OK) or the key page waits (PC: the dot on the tab)
  const lamp = await ACC.waiting().catch(() => false);
  if (!latest()) return;
  lampAt("account", lamp);   // 0.9.15 l: the dot at the list's row
  const jump = (await import("./rescue-ui.js")).takeSetupJump();   // the setup's „Other ways › file“: to the backup keys
  if (jump === "file") root.querySelector('.st-two [data-act="load"]')?.scrollIntoView({ block: "center" });
}
// 0.9.14 way B: the slim page „Full Orbit“ (#/settings/full-orbit, no row in the list) – „Create“ / „I have an account“
// lead here outside Full Orbit; its switches are the account page's (accUi), back = the account page, nothing is made
let orbitFrom = null;   // "id": #/settings/full-orbit/id (ports' ID gate)
async function drawFullOrbit() {
  const el = root?.querySelector(".st-fullorbit");
  if (!el) return;
  let h;
  try { h = await ACC.orbitHtml(accUi, { from: orbitFrom }); } catch (e) { console.warn("full orbit:", e); return; }
  if (!el.isConnected) return;
  el.innerHTML = h;
  ACC.wireOrbit(el, accUi, { redraw: drawAccount, back: () => (sub === "full-orbit" && history.length > 1 ? ctx.nav.back() : ctx.nav.go(orbitFrom === "id" ? "#/settings" : "#/settings/account")) });
}
export function leaveAccount() {   // the code just made / shown leaves the page with the section
  for (const k of ["made", "newMade", "shown", "copied", "rmAsk", "rmDone", "delAsk", "delDone", "err", "keepErr", "keepTyped", "si", "way", "addAge", "addUnd", "addOk", "addPrev"]) delete accUi[k];
}
// Koppeln neu (PC ui/qsetpages.py page_backup, lead 08.12.): the online backup is the account's – Data keeps its line, the
// way to Settings › {Acc} and legal's „What is on the server“ (07.11.; the line by the backup's state: on = the account on here)
// the box is built anew on every page draw (the fold's open state from rescue-ui's folds – a redraw never closes it) and
// changed only when its content changed (no flash, no fold closing under a tap)
let onlR = null, onlOn = false, onlKey = false, onlPaused = "";   // onlPaused: legal's sentence (Full Orbit without the age answer)
// library 09.12. (PC glance_items): what opens the backup, then the way to the account
const onlLines = () => (onlOn ? [onlKey ? "Your {key} opens it." : "Your {key} isn't stored on this device."]
  : ["You don't have an {acc} yet.", "With an {acc} you get an {key}.", "It opens your online backup."])
  .map(s => `<p class="why">${esc(ACC.acc_(tr(s)))}</p>`).join("");
const onlHtml = () => !onlR ? "" : `<h3 class="sec">${esc(ACC.a("ac_online_h"))}</h3>${onlPaused}${onlLines()}` +
  `<div class="rs-keys"><button type="button" class="key" data-go="#/settings/account">${esc(ACC.a("ac_online_go"))}</button></div>` +
  onlR.serverHtml(onlOn);
async function drawOnlineInfo() {
  if (!root?.querySelector(".st-onlinfo")) return;
  const R = await import("./rescue-ui.js");
  const L = await import("../logic/account.js");
  const on = R.syncBuilt() && (await L.state({ G: ctx.store.global }).catch(() => ({})))?.account === "on";
  const key = on && !!(await L.code({ G: ctx.store.global }).catch(() => ""));
  const el = root?.querySelector(".st-onlinfo");   // the page may have been drawn anew meanwhile
  if (!el) return;
  const was = onlHtml();
  { const O = await import("../logic/orbit.js"), g = ctx.store.global;
    const need = O.needsAge(await g.get("settings", "orbit").catch(() => null), await g.get("settings", "orbit_age").catch(() => null));
    onlPaused = need ? (await import("./orbitslider.js")).pausedLine() : ""; }
  onlR = R.syncBuilt() ? R : null; onlOn = on; onlKey = key;
  const html = onlHtml();
  if (html === was && el.dataset.w === "1") return;   // same content, already wired
  if (html !== was || !el.firstChild) el.innerHTML = html;
  el.dataset.w = "1";
  el.querySelector("[data-go]")?.addEventListener("click", () => ctx.nav.go("#/settings/account"));
  R.wireFolds(el);
}
async function drawOnline() {   // the old „Online backup and sync“ block – not drawn any more since „Koppeln neu“ (no .st-online)
  const el = root?.querySelector(".st-online");
  if (!el) return;
  const R = await import("./rescue-ui.js");
  if (!R.syncBuilt()) { el.innerHTML = ""; return; }   // only where the sync is built in (buildflags)
  const pend = R.takePending();
  if (pend) onlineUi.rescue = pend === "later" ? { later: true, others: await R.othersLinked() } : { others: await R.othersLinked() };   // the Orbit card / „Set up code“
  const Q = await import("./guardreq.js");
  if (Q.takePending()) { onlineUi.req = {}; await Q.prepareReq(ctx.store.global, onlineUi.req).catch(() => {}); }   // „Code verloren?“ elsewhere
  el.innerHTML = await R.settingsHtml(ctx.store.global, onlineUi);
  if (onlineUi.rescue || onlineUi.req) el.scrollIntoView({ block: "start" });
  R.wireSettings(el, onlineUi, { G: ctx.store.global, redraw: drawOnline });
  // Fassung A (A-5): from the setup's „No other device to hand?“ – right to the protection code field / the file key
  const jump = R.takeSetupJump();
  if (jump === "code") { const f = el.querySelector(".rs-restore"); f?.scrollIntoView({ block: "center" }); f?.focus(); }
  else if (jump === "file") root.querySelector('.st-two [data-act="load"]')?.scrollIntoView({ block: "center" });
}

function draw() {
  const p = ctx.prefs, game = ctx.game;
  const langs = gameLangs(game.key).map(c => [c, (ALL_LANGS.find(x => x[0] === c) || [c, c.toUpperCase()])[1]]);
  const coll = [
    show("currency") && row(t("set_currency"), seg("currency", CURRENCIES.map(c => [c, c]), p.currency), t("set_currency_tip")),
    show("main_shop") && row(t("set_shop"), seg("main_shop", [["auto", t("shop_auto")], ["cardmarket", "Cardmarket"], ["tcgplayer", "TCGplayer"]], p.main_shop), t("lt_shop"), t("set_shop_tip")),
    show("shops_off") && row(t("set_shops"), `<span class="st-shops">${SHOPS.map(([k, label]) =>
      `<button type="button" class="key small st-shop${p.shops_off.includes(k) ? "" : " on"}" data-shop="${k}" aria-pressed="${!p.shops_off.includes(k)}">${esc(label)}</button>`).join("")}</span>`, t("set_shops_tip")),
    show("cond_scale") && row(t("set_scale"), seg("cond_scale", [["auto", t("scale_auto")], ["cardmarket", "Cardmarket"], ["tcgplayer", "TCGplayer"]], p.cond_scale), t("lt_scale"), t("set_scale_tip")),
    show("cond_default") && row(t("set_cond"), seg("cond_default", [["near_mint", "Near Mint"], ["mint", "Mint"]], p.cond_default)),
    show("card_lang") && row(t("set_cardlang"), seg("card_lang", langs, p.card_lang), t("lt_cardlang"), t("set_cardlang_tip")),
    show("printed_names") && row(t("set_printed"), onOff("printed_names", p.printed_names), t("set_printed_tip")),
    show("collection_auto") && row(t("set_auto"), onOff("collection_auto", p.collection_auto), t("set_auto_tip")),
    show("show_tix") && game.key === "mtg" && row(t("set_tix"), onOff("show_tix", p.show_tix), t("set_tix_tip")),
    show("export_format") && row(t("set_export"), seg("export_format", EXPORT_FORMATS.map(([k]) => [k, t("io_fmt_" + k)]), p.export_format)),
  ].filter(Boolean).join("");
  // Presentation (ui/qsetpages.py "Cards" + "Tiles in library and trade"): read by legal's library (lib.js)
  const d = p.display;
  const looks = [
    show("rarity_colors") && row(t("set_rarity"), onOff("rarity_colors", p.rarity_colors), t("lt_rarity"), t("set_rarity_tip")),
    show("display") && row(t("set_group_prints"), onOff("d:group_prints", d.group_prints)),
    show("display") && row(t("set_group_sets"), onOff("d:group_sets", d.group_sets), t("set_group_sets_tip")),
    show("display") && row(t("set_chips"), seg("d:chips", [["count", t("chips_count")], ["foil", t("chips_foil")], ["lang", t("chips_lang")]], d.chips)),
    show("display") && row(t("set_chip_max"), seg("d:chip_max", [[1, t("chip_1")], [3, t("chip_3")], [5, t("chip_5")]], d.chip_max)),
    show("cond_chip") && row(t("set_cond_chip"), onOff("cond_chip", p.cond_chip), t("set_cond_chip_tip")),
    show("display") && row(t("set_set_line"), seg("d:set_line", [["set", "Set"], ["setnum", t("set_setnum")]], d.set_line)),
    show("display") && row(t("set_show_lang"), seg("d:show_lang", [...langs, ["most", t("lang_most")]], d.show_lang), t("set_show_lang_tip")),
  ].filter(Boolean).join("");
  // sections like the desktop's settings pages – the list's row says what's inside (the grey line is HTML: spans fill
  // in later); every section's page is in the DOM (hidden but the open one), so its boxes draw like before
  const shopName = { auto: t("shop_auto"), cardmarket: "Cardmarket", tcgplayer: "TCGplayer" };
  const rows = [];
  const F = (key, title, grey, body) => {
    rows.push(`<button type="button" class="st-mrow" data-row="${esc(key)}"><span class="st-mx"><span class="st-mt">${esc(title)}</span>` +
      `<small class="st-ms">${grey}</small></span><b class="chev" aria-hidden="true">›</b></button>`);
    return `<section class="st-sub" data-fold="${esc(key)}" data-t="${esc(title)}"${key === sub ? "" : " hidden"}><div class="list">${body}</div></section>`;
  };
  const html =
    // Oliver 11.12.2026: no "Game" row – the game is picked in the bar at the top
    F("general", t("sec_general"), esc(`${getLang().toUpperCase()} · ${t("look_" + theme())}`),
      row(t("set_lang"), seg("lang", [["de", "DE"], ["en", "EN"]], getLang())) +
      row(t("set_look"), seg("look", [["system", t("look_system")], ["light", t("look_light")], ["dark", t("look_dark")]], theme())) +
      (show("reduce_motion") ? row(t("set_motion"), onOff("reduce_motion", p.reduce_motion), t("set_motion_tip")) : "")) +
    F("coll", t("sec_coll"), esc(`${shopName[p.main_shop] || p.main_shop} · ${p.cond_default === "mint" ? "Mint" : "Near Mint"}`),
      coll + link("#/import", t("set_export_go"))) +
    (looks ? F("looks", t("sec_looks"), esc(d.group_sets ? t("set_group_sets_short") : d.group_prints ? t("set_group_prints_short") : t("set_single")), looks) : "") +
    F("scanning", t("sec_scanning"), `<span class="st-ai">${esc(t(aiReady() ? "ai_loaded" : "ai_missing"))}</span>`,
      (show("hit") && priced ? row(t("set_hit"), `<span class="st-num"><input type="number" inputmode="decimal" data-num="hit" min="0.5" max="1000" step="0.5" value="${esc(String(p.hit))}"> €</span>`, t("set_hit_tip")) : "") +
      (show("scan_sounds") ? row(t("set_sounds"), onOff("scan_sounds", Sound.levelOf(p) > 0), t(priced ? "set_sounds_tip" : "set_sounds_tip_core")) : "") +
      link("#/start", t("set_ai"), t(aiReady() ? "ai_loaded" : "ai_missing") + " ›").replace('<b class="chev">', '<b class="chev st-ai">')) +
    F("privacy", t("sec_privacy"), "Orbit", link("#/profile", t("set_orbit")) + `<p class="why st-why">${esc(t("lt_where"))}</p>` + foldMore(`<p class="why">${esc(t("set_where"))}</p>`)) +
    // „Koppeln neu“ (08.12.2026): one place for the code and the devices – replaces „Your devices“ and the online part of Data
    (SYNC ? F("account", ACC.a("ac_title"), `<span class="st-acc-s">${esc(ACC.a("ac_sub"))}</span>`, `<div class="st-account"></div>`) +
      `<section class="st-sub st-norow" data-fold="full-orbit" data-t="${esc(tr("Full Orbit"))}"${sub === "full-orbit" ? "" : " hidden"}><div class="list"><div class="st-fullorbit"></div></div></section>` : "") +
    F("data", t("sec_data"), `<span class="st-used-s"></span>`,
      `<div class="st-cards"></div>` +    // „Neue Karten“ + the switch (Oliver 17.11.2026, drawCards)
      (SYNC_BUILT ? `<div class="st-onlinfo">${onlHtml()}</div>` : "") +   // Koppeln neu: „Online backup“ – where it lives + „What is on the server“ (drawOnlineInfo)
      // „Offline backups“ (PLAN-EINFACH C, lead 07.11.: in the web the backup file – no crash backup here)
      `<h3 class="sec">${esc(t("st_offline"))}</h3>` +
      `<p class="why st-used"></p>` +
      // the two keys together first, then the rest (lead 07.11., like the PC)
      `<div class="st-two"><button type="button" class="key" data-act="save">${esc(t("st_save"))}</button>` +
      `<button type="button" class="key" data-act="load">${esc(t("st_load"))}</button></div><input type="file" class="st-file" accept=".json,application/json" hidden>` +
      `<div class="st-loadask" hidden></div>` +   // a file with another identity: asked here first (review H2-2)
      // legal 06.11.: from the big 0.9.7 on the backup file carries the key (the seed) – said right at the keys
      (SYNC_BUILT ? `<p class="why st-bkwarn">${esc(t("st_bk_key"))}</p>` : "") +   // orange, always open (PC #ffa24a)
      `<p class="why st-bkp" hidden></p><div class="st-riskrow" hidden><button type="button" class="key wide st-risk" data-act="risk">${esc(tr("I'm aware of the risks"))}</button>` +
      `<button type="button" class="st-remind" data-act="risk" hidden>${esc(t("bk_remind"))}</button></div>` +
      `<details class="rs-fold" data-fold="why"><summary>${esc(t("st_why_t"))}</summary><div class="rs-fold-in"><p class="why">${esc(t("st_why"))}</p></div></details>` +
      (SYNC_BUILT ? `<div class="st-removed"></div>` : "") +   // D (12.11.): the copy from before the removal, while it lasts
      `<div class="st-preupdate"></div><div class="st-preback"></div>` +   // 0.9.15 d: the copy before the update (PC: Settings › Backup „Before the update“), below it the state „Go back“ set aside
      `<button type="button" class="key wide danger" data-act="wipe">${esc(t("st_wipe"))}</button>` +
      (SYNC_BUILT ? `<div class="st-forget"></div>` : "")) +
    // Game (qsetpages "Game"): the mini game (name = art.title from ui/scalper.py TITLE) – library's page #/scalper, the best score from settings "game_best" (desktop key)
    // Oliver 16.11.2026: "Minispiel" – "Game" stood twice (the card game's row in General and this section)
    (MINIGAME ? F("game", t("sec_minigame"), `<span class="st-best-s"></span>`,
      `<p class="why">${esc(t("lt_ship"))}</p>` + foldMore(`<p class="why">${esc(tr("Your card back is the ship. Collect boosters, shoot scalpers – don't let any cross the line. Your best score is saved."))}</p>`) +
      `<button type="button" class="lrow" data-go="#/scalper"><span>${esc(art.title)}</span><b class="st-best"></b><b class="chev">›</b></button>`) : "") +
    F("about", t("sec_about"), `<span class="st-ver-s"></span>`,   // in the list: only "0.19" (the full line is too long in German)
      gplHtml() +      `<div class="st-coffee"><p class="why">${esc(tr("Bent°Corner is free – no ads, no subscription – and it's meant to stay that way. It still costs money: the server, the signing certificate for the Windows app and the domain. If you like, you can chip in with a coffee – voluntary, nothing in return. Thank you!"))}</p>` +
      `<a class="st-coffee-a" href="${COFFEE_URL}" target="_blank" rel="noopener noreferrer">${esc(tr("Buy me a coffee"))}${OUT}</a></div>` +
      // "Update" from the More menu (Oliver 29.11.2026): the version row looks for one when tapped
      `<button type="button" class="lrow st-upd" data-act="upd"><span>${esc(t(updateReady() ? "upd_ready" : "upd"))}</span><b class="st-ver">…</b></button>` +
      `<p class="why st-why">${esc(t("set_update"))}</p>` +
      // the public beta's line (logic/version.js BETA) and the way to tell us – a mail, the app sends nothing itself
      (BETA ? `<p class="why st-why st-beta">${esc(t("beta_short"))}</p>` : "") +
      `<a class="lrow st-fb" href="${esc(feedbackHref())}"><span>${esc(t("feedback"))}</span><b class="chev">↗</b></a>` +
      link("#/help/licenses", t("licenses")) +   // the shell's key – like the desktop: „Hinweise zu Drittanbietern“
      link("#/help", t("set_help")) +
      `<a class="lrow" href="/datenschutz.html#webapp" target="_blank" rel="noopener"><span>${esc(t("set_privacy"))}</span><b class="chev">↗</b></a>` +
      `<a class="lrow" href="/nutzung.html" target="_blank" rel="noopener"><span>${esc(t("set_terms"))}</span><b class="chev">↗</b></a>`);
  const body = root.querySelector(".st-body"), pages = root.querySelector(".st-l2");
  root.querySelector(".st-q").placeholder = t("set_find");
  // .143 (Oliver 10.12., phone: „jumps to the top, then won't scroll down for a moment“): every account step writes a
  // setting -> bc-prefs -> this draw; the boxes filled later (account, cards, copies, forget) came back empty for a
  // moment, the page got short and the browser moved it up. The boxes themselves (with their wiring – a copy of their
  // HTML lost a tap on „I've noted it“ in that moment) go into the new section pages until their own draw replaces the
  // content (0.9.15 l: they live in the section layer st-l2)
  const keep = query ? [] : [".st-account", ".st-fullorbit", ".st-cards", ".st-removed", ".st-preupdate", ".st-preback", ".st-forget"].map(s => [s, pages.querySelector(s)]).filter(([, el]) => el?.innerHTML);
  // each layer keeps its own place while it is drawn anew (a setting written mid-tap redraws the page)
  const y1 = root.querySelector(".st-l1").scrollTop, y2 = pages.scrollTop;
  // a search: the hits in the list's place (with the section's path), no section pages – the hits are the real rows
  body.innerHTML = query ? findHtml(html) : `<div class="list st-menu">${rows.join("")}</div>`;
  pages.innerHTML = query ? "" : html;
  for (const [s, old] of keep) pages.querySelector(s)?.replaceWith(old);
  root.querySelector(".st-l1").scrollTop = y1; pages.scrollTop = y2;
  wire();
  drawCards();
  if (flash) showFlash(pages);
  used();
  bkpLine();
  ctx.store.global.get("settings", "game_best").catch(() => null).then(r => {   // the best score, grey beside the row and the fold
    const n = Number(r?.v) || 0, s = n ? n.toLocaleString(getLang()) : "";
    for (const el of root?.querySelectorAll(".st-best, .st-best-s") || []) el.textContent = s;
  });
  ctx.version?.().then(v => {   // the GPL block's version and its source link (the release's tag)
    const short = v.split(" · ")[0], src = Src.sourceOf(Src.SOURCE_URL, short);
    const h = root?.querySelector(".st-gpl-h");
    if (h) h.innerHTML = tr("<b>Bent°Corner</b> – version {version}").replace("{version}", esc(short));
    const s = root?.querySelector(".st-gpl-src");
    if (s && src) s.innerHTML = esc(tr("Source code: {url}")).replace("{url}", `<a href="${esc(src)}" target="_blank" rel="noopener noreferrer">${esc(src)}${OUT}</a>`);
  });
  ctx.version?.().then(v => {
    for (const el of root?.querySelectorAll(".st-ver") || []) el.textContent = v;
    for (const el of root?.querySelectorAll(".st-ver-s") || []) el.textContent = v.split(" · ")[0];   // "0.9.14 Beta"
  });
  // not loaded in this visit, but all in the cache: say so – "not loaded" would sound like a download (lead's tour L4)
  if (!aiReady()) aiStored().then(ok => { if (!ok) return; for (const el of root?.querySelectorAll(".st-ai") || []) el.textContent = t("ai_stored") + (el.classList.contains("chev") ? " ›" : ""); });
}

// ---------- actions ----------
async function save(key, v) {
  const r = record(key, v);
  if (r) await ctx.store.global.put("settings", r);   // app.js reloads prefs (store.on) and fires "bc-prefs" -> draw
}

function wire() {
  for (const b of root.querySelectorAll(".seg button")) b.addEventListener("click", () => {
    const what = b.parentElement.dataset.seg, v = b.dataset.v;
    if (what === "lang") { changeLang(v); draw(); return; }
    if (what === "look") { setTheme(v); draw(); return; }
    if (what === "scan_sounds") { Sound.setOn(v === "1"); save("scan_sounds", v === "1"); return; }   // the slider's level (0 / the last one)
    if (what.startsWith("d:")) {   // a field of display – the desktop saves settings["display"][key]
      const k = what.slice(2), cur = ctx.prefs.display, old = cur[k];
      save("display", { ...cur, [k]: typeof old === "boolean" ? v === "1" : typeof old === "number" ? Number(v) : v });
      return;
    }
    const d = ctx.prefs[what];
    save(what, typeof d === "boolean" ? v === "1" : v);
  });
  for (const b of root.querySelectorAll("[data-shop]")) b.addEventListener("click", () => {
    const k = b.dataset.shop, off = new Set(ctx.prefs.shops_off);
    if (off.has(k)) off.delete(k); else off.add(k);
    save("shops_off", [...off]);
  });
  for (const i of root.querySelectorAll("[data-num]")) i.addEventListener("change", () => {   // the desktop's spin box: clamped
    const v = Number(String(i.value).replace(",", "."));
    if (!Number.isFinite(v)) { i.value = ctx.prefs[i.dataset.num]; return; }
    save(i.dataset.num, Math.min(Number(i.max), Math.max(Number(i.min), Math.round(v * 100) / 100)));
  });
  for (const b of root.querySelectorAll("[data-go]")) b.addEventListener("click", () => ctx.nav.go(b.dataset.go));
  for (const b of root.querySelectorAll(".st-mrow")) b.addEventListener("click", () => ctx.nav.go("#/settings/" + b.dataset.row));
  for (const b of root.querySelectorAll("[data-jump]")) b.addEventListener("click", () => jump(b.dataset.jump, Number(b.dataset.i)));
  // a search shows only some parts: the data fold's keys may be missing
  root.querySelector('[data-act="save"]')?.addEventListener("click", saveBackup);
  drawAccount();
  if (SYNC_BUILT) { drawForget(); drawRemoved(); drawOnlineInfo(); }
  drawPre(); drawPreBack();
  for (const b of root.querySelectorAll('[data-act="risk"]')) b.addEventListener("click", async () => {   // backup_risk_ok on / off again
    const r = await ctx.store.global.get("settings", "backup_risk_ok").catch(() => null);
    await ctx.store.global.put("settings", B.withRisk(r?.v !== true));
    bkpLine();
  });
  const file = root.querySelector(".st-file");
  root.querySelector('[data-act="load"]')?.addEventListener("click", () => file?.click());
  root.querySelector('[data-act="upd"]')?.addEventListener("click", () => runUpdate());   // looks for an update (or reloads into a ready one)
  // the feedback mail: the link opens the mail program as before; none opens -> the address copied + one line (PC = web)
  root.querySelector(".st-fb")?.addEventListener("click", () => Feedback.feedbackTap({
    say: copied => ctx.ui.toast(t(copied ? "feedback_nomail" : "feedback_nomail_write", { mail: Feedback.FEEDBACK_MAIL })) }));
  file?.addEventListener("change", () => loadBackup(file.files?.[0]));
  const w = root.querySelector('[data-act="wipe"]');
  w?.addEventListener("click", async () => {   // two taps, no pop-up: the first asks, the second within 4 s deletes
    if (SYNC_BUILT) { forgetUi.open = !forgetUi.open; return drawForget(); }   // 0.9.7: the choice below (A7)
    if (!armed) { w.textContent = t("st_wipe_q"); armed = setTimeout(() => { armed = 0; if (w.isConnected) w.textContent = t("st_wipe"); }, 4000); return; }
    clearTimeout(armed); armed = 0;
    w.disabled = true;
    await wipe();
    location.replace(location.pathname + location.search);
  });
}

// ---------- search (qsettings._search / jump) ----------
function wireFind() {
  const q = root.querySelector(".st-q");
  q.addEventListener("input", () => {   // live, a moment after typing (the desktop's 220 ms)
    clearTimeout(findT);
    findT = setTimeout(() => { const v = q.value.trim(); if (v !== query) { query = v; draw(); } }, 220);
  });
  q.addEventListener("keydown", e => { if (e.key === "Escape" && q.value) { e.preventDefault(); q.value = ""; query = ""; draw(); } });
}
function clearFind() {
  query = "";
  const q = root?.querySelector(".st-q");
  if (q) q.value = "";
}
// what a person can read on a part: its text, the labels of its keys, placeholders
const partText = el => [el.textContent, ...[...el.querySelectorAll("[aria-label], [placeholder]")].map(x => x.getAttribute("aria-label") || x.getAttribute("placeholder"))].join(" ");
// the smallest parts of each section that match: one row, one note, one key (a section page's .list children)
function foldHits(scope, ts) {
  return [...scope.querySelectorAll(".st-sub")].map(f => ({
    key: f.dataset.fold, title: f.dataset.t || "",
    parts: [...f.querySelectorAll(":scope > .list > *")].filter(el => !el.hidden && matches(partText(el), ts)),
  }));
}
// all sections, only the parts that match – each with its path key ("Collection & prices ›") above it; the switches work here
function findHtml(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const found = foldHits(tmp, findTerms(query)).filter(f => f.parts.length);
  const n = found.reduce((a, f) => a + f.parts.length, 0);
  if (!n) return `<p class="why st-fhead">${esc(t("set_find_none", { q: query }))}</p>`;
  return `<p class="why st-fhead">${esc(t(n === 1 ? "set_find_1" : "set_find_n", { n, q: query }))}</p>` +
    found.map(f => `<div class="st-hits">` + f.parts.map((el, i) =>
      `<div class="st-hit"><button type="button" class="key small st-path" data-jump="${esc(f.key)}" data-i="${i}" aria-label="${esc(t("set_find_open"))}">${esc(f.title)} ›</button>` +
      `<div class="list">${el.outerHTML}</div></div>`).join("") + `</div>`).join("") +
    `<p class="why">${esc(t("set_find_tip"))}</p>`;
}
// a path tapped: leave the search, open the section's page (one step in the history: back = the list), bring the part
// into view and mark it a moment (a frame, nothing dims)
function jump(key, i) {
  flash = { key, i, ts: findTerms(query) };
  clearFind();
  ctx.nav.go("#/settings/" + key);
}
function showFlash(pages) {
  const { key, i, ts } = flash;
  flash = null;
  const el = foldHits(pages, ts).find(f => f.key === key)?.parts[i];
  if (!el) return;
  el.classList.add("st-flash");
  // only the section layer scrolls (never scrollIntoView: it would shift the page sideways while the layer slides)
  const r = el.getBoundingClientRect(), pr = pages.getBoundingClientRect();
  pages.scrollTop += r.top - pr.top - Math.max(0, (pages.clientHeight - r.height) / 2);
  setTimeout(() => el.classList.remove("st-flash"), FLASH_MS);
}

async function used() {
  const est = await navigator.storage?.estimate?.().catch(() => null);
  const el = root?.querySelector(".st-used");
  const mb = est ? (est.usage / 1048576).toLocaleString(getLang() === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 1 }) : "";
  if (est && el) el.textContent = t("st_used", { mb });
  const sub = root?.querySelector(".st-used-s");
  if (est && sub) sub.textContent = `${mb} MB`;
}

// the GPL notices at the top of "About & legal" (qsetpages.gpl_notice: "Appropriate Legal Notices", GPL § 5(d), plus the
// attribution of our § 7 terms) – only with a source address (logic/source.js); version and link are filled in after
function gplHtml() {
  if (!Src.sourceOf()) return "";
  return `<div class="st-gpl"><h3 class="sec">${esc(tr("License"))}</h3><p class="st-gpl-h">Bent°Corner</p>` +
    `<p>${esc(Src.COPYRIGHT)}</p>` +
    `<p class="why">${esc(tr("Bent°Corner is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License version 3, with additional terms under section 7 (see LICENSE)."))}</p>` +
    `<p class="why">${esc(tr("This program comes with ABSOLUTELY NO WARRANTY, to the extent permitted by law."))}</p>` +
    `<p class="st-gpl-src"></p>` +
    `<button type="button" class="lrow" data-go="#/help/license"><span>${esc(tr("License:"))} ${esc(tr("GNU GPL v3.0 + additional terms"))}</span><b class="chev">›</b></button>` +
    // what is NOT under the GPL (legal 03.11.: the web ships logo, app icons and the loading card – brand assets)
    `<button type="button" class="lrow" data-go="#/help/brand"><span>${esc(t("set_brand"))}</span><b class="chev">›</b></button>` +
    `<button type="button" class="lrow" data-go="#/help/assets"><span>${esc(t("set_assets"))}</span><b class="chev">›</b></button>` +
    `<p>${esc(Src.ATTRIBUTION)}</p>` +   // word for word, never translated
    `<p class="why">${esc(tr("The SCAN° recognition data (models and card index) and the card data packs are not covered by the GPL; they may only be used with Bent°Corner."))}</p></div>`;
}

async function saveBackup() {
  const n = await saveBackupFile();   // the lamp's record + the shell's lamp (backupfile.js)
  ctx.ui.toast(t("st_saved", { n }));
  bkpLine();
}

// the backup lamp's line under "Save backup" (the desktop's auto_backup_group: why the lamp is lit, "I'm aware of the
// risks" – then "You're continuing without a backup – the lamp is off."); the fold's head gets the lamp too
async function bkpLine() {
  const g = ctx.store.global, get = k => g.get("settings", k).catch(() => null);
  const [last, risk, why] = await Promise.all([get("backup_last"), get("backup_risk_ok"), backupLamp()]);
  const line = root?.querySelector(".st-bkp"), row = root?.querySelector(".st-riskrow");
  if (!line || !row) return;
  const days = B.daysSince(last);
  const text = risk?.v === true ? tr("You're continuing without a backup – the lamp is off.")
    : why === "never" ? t("bk_never") : why === "stale" ? t("bk_stale", { d: days })   // syncing: never "never" (shell.js)
    : days !== null ? t("bk_last", { date: new Date(last.v.t).toLocaleDateString(getLang()) }) : "";
  line.textContent = text;
  line.hidden = !text;
  line.classList.toggle("lit", !!why);
  // lit: the key; "aware of the risks": the key goes, a small "Remind me again" in its place (the row keeps its height)
  row.hidden = !why && risk?.v !== true;
  row.querySelector(".st-risk").hidden = risk?.v === true;
  row.querySelector(".st-remind").hidden = risk?.v !== true;
  // the lamp at Data: the backup – or new card data waiting („Load new sets“ moved here from More, lead 30.11.2026)
  const ka = await (await import("../gamedata.js")).cardsAuto().catch(() => null);
  lampAt("data", !!why || !!(ka && ka.games.length && !ka.busy));
  lampAt("about", updateReady());   // "Update" moved here from More (30.11.2026)   // never "lamp": that is ui.css's 9-px dot (library's A1)
}

async function loadBackup(f) {
  if (!f) return;
  let file;
  try { file = JSON.parse(await f.text()); } catch (e) { ctx.ui.toast(t("st_bad")); return; }
  // review H2-2 (08.11.): a file whose identity differs from this device's is never taken silently – asked as a line
  const BP = await import("../logic/backupplan.js");
  const theirs = BP.identityOf(file), mine = (await ctx.store.global.get("settings", "sync_seed").catch(() => null))?.v || null;
  if (theirs && theirs !== mine) return askIdentity(file);
  return doLoad(file, false);
}
async function doLoad(file, withIdentity) {
  const done = await busy(t("loading"));
  try {
    const n = await restore(file, { withIdentity });
    await ctx.store.global.del("settings", "setup_back").catch(() => {});   // A-5: loaded – no way back to the setup
    ctx.ui.toast(t("st_loaded", { a: n.added, u: n.updated }));
    setTimeout(() => location.reload(), 1200);   // every page reads the store fresh
  } catch (e) { ctx.ui.toast(t("st_bad")); } finally { done(); }
}
// „Take the ID“: through B5 like any new device (legal 08.11., condition 2) – a registry there means a join request
async function takeId(file) {
  // legal 12.12.2026: outside Full Orbit / without the age answer the key leads to the page „Full Orbit“ (back = this
  // page); nothing reaches the box, and coming back starts nothing – the file is gone, the user picks it again
  { const O = await import("../logic/orbit.js"); if (!(await O.isJoined(ctx.store.global))) return ctx.nav.go(O.FULL_ORBIT_PAGE_ID); }
  const done = await busy(t("loading"));
  try {
    const [S, BP, DK, R, { vaultClient }] = await Promise.all([import("../store.js"), import("../logic/backupplan.js"),
      import("../logic/devkeys.js"), import("../logic/syncrunner.js"), import("../logic/vaultnet.js")]);
    const r = await BP.takeIdentity({ G: ctx.store.global, S, net: vaultClient(), file, restore: S.restore,
      ensureDevice: R.ensureDevice, leave: DK.leave });
    await ctx.store.global.del("settings", "setup_back").catch(() => {});   // A-5: loaded – no way back to the setup
    ctx.ui.toast(t("st_loaded", { a: r.n.added, u: r.n.updated }));
    setTimeout(() => location.reload(), 1200);   // the join line (text 7) shows from sync_join_wait after the reload
  } catch (e) { ctx.ui.toast(t("st_bad")); } finally { done(); }
}
function askIdentity(file) {
  const box = root?.querySelector(".st-loadask");
  if (!box) return;
  box.hidden = false;
  box.innerHTML = `<p class="why"><b>${esc(t("st_id_ask"))}</b></p>` +
    `<div class="st-two"><button type="button" class="key" data-id="take">${esc(t("st_id_take"))}</button>` +
    `<button type="button" class="key" data-id="data">${esc(t("st_id_data"))}</button></div>` +
    `<p class="why">${esc(t("st_id_data_why"))}</p>` +
    `<button type="button" class="key wide" data-id="cancel">${esc(t("st_id_cancel"))}</button>`;
  const end = () => { box.hidden = true; box.innerHTML = ""; };   // the parsed file only in this closure (RAM)
  box.querySelector('[data-id="take"]').addEventListener("click", () => { end(); takeId(file); });
  box.querySelector('[data-id="data"]').addEventListener("click", () => { end(); doLoad(file, false); });
  box.querySelector('[data-id="cancel"]').addEventListener("click", end);
}
