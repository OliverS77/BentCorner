// Bent°Corner Web – one card (the desktop's detail view, ui/qdetail.py + qml DetailView/BigCard, made for the phone):
// #/card/<card id>. Oliver 02.11.: "the card is the picture of the page", no pill wall.
//   the big card – full width, flies in like BigCard, foil shimmers, a tap turns it (back face), languages under it
//   all prints as a strip of small cards (PrintStrip): a tap makes that print the page
//   name · set · number · rarity · price · shop keys
//   folds in the desktop's order, closed (ui.js fold): card text · prices (with legal's notes) · legality ·
//     in your collection · my lists (scanner, with legal's listops)
//   "In your collection": equal copies (origin, language, finish, edition, condition) are ONE row with a counter
//     (− n +), different ones their own; a tap on a short (EN, NM) opens its choice under the row; "+ add a copy" is one
//     closed row (count, finish, language, condition, Add) – defaults from Settings (card_lang) and the last copy
// W3 (lead 14.11.2026), the same page made for one hand: swiping left/right goes to the next/previous card of the
// library order you came from (lib.js cardNext – only when the card was opened from the library grid), swiping down
// goes back; no swipe starts in the outer 24 px (iOS Safari's own back swipe) or on the print strip / language pills.
// Pin (the desktop's DetailView pin): the pinned card stays small at the top while you swipe on, and every other card
// opens with the comparison to it (CF.compareHtml) – the desktop opens it beside; ✕ in the bar unpins.
// Every change goes through logic/copies.js (a line in the logs, the library stays the sum of its logs). Orbit Core
// (scanner/legal): no price, no shops, no "Prices" fold – the Orbit sentence instead. Redraws on bc-prefs/bc-prices.
import { imagesOff, why as offWhy, gameOff, imagesSource, sourceName, pricesWhy, sourceOff } from "../logic/off.js";
import * as Copies from "../logic/copies.js";
import * as Conditions from "../logic/conditions.js";
import { forGame } from "../logic/finishes.js";
import { Collection, langShort, gameLangs } from "../logic/collection.js";
import { fillMore, prefetchMore } from "../cardmore.js";
import * as LO from "../logic/listops.js";
import { listsHtml, listsSub, wireLists } from "./cardlists.js";
import * as Alerts from "./trade-alerts.js";   // the bell: price alert for this card (qdetail.alarmForCard)
import * as CF from "./cardfacts.js";
import * as Chart from "./pricechart.js";   // the price history in the "Prices" fold – fetched only when it opens
import { histAllowed, histOff } from "../logic/pricehist.js";
import { GROUP_GAMES } from "../logic/grouping.js";
import { searchArtist, cardNext } from "../lib.js";
import { marketLinks, shopNote } from "../logic/shoplinks.js";
import { cardLinks } from "../logic/cardlinks.js";
import { pricesOn } from "../logic/orbit.js";
import { esc, tr, addShared, OUT } from "../i18n.js";
import { decodePart } from "../router.js";
import { veilHtml, PRICES_NOTE } from "../veil.js";
import { foldHtml, wireFolds, stripPrints as allPrints, printStripHtml, wirePrintStrip } from "../ui.js";
import shared from "../i18n/shared.js";

addShared(shared);   // the desktop's own wording (legal's notes on prices and shop links)

let ctx = null, root = null, cardId = null, off = null;
let add = { n: 1, finish: null, edition: "", cond: null, lang: null, open: false };
let openPick = null;         // the row whose choice is open: "<group key>:<field>" / "add:<field>"
let cmp = { id: null, swapped: false };   // a print tapped in the strip: compared below it (DetailView's compare)
let pinned = null;                        // the pinned card's id (stays while the page changes cards)
const EDGE = 24;                          // px at both sides where no swipe starts (iOS back swipe)
// NavIcon.qml "bell" on the 24 grid (the Lists home's box)
const BELL_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.5v-5C6 7.5 8.5 5.5 12 5.5s6 2 6 6v5M4 16.5h16M12 5.5v-2"/><circle cx="12" cy="19.3" r="1.6" fill="currentColor" stroke="none"/></svg>`;
const PIN_SVG = `<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7"/></svg>`;
let view = { lang: null, back: false, flown: "", foil: null };   // what the big card shows: language, back face, foil (null =
                                                                 // as owned); flown = id that flew in
const folds = { mine: true };   // open folds this session (the collection starts open – that's what you came for)
// the sections' order and the hidden ones (the desktop's ☰: settings detail_order_ / detail_hidden_) – store.global
// settings "detail_layout"; a section the web has later is put at the end (merged_order)
const FOLD_KEYS = ["text", "prices", "card", "legal", "print", "altarts", "ids", "mine", "mylists", "links"];   // librarycore.FOLDS' order
let layout = { order: [...FOLD_KEYS], hidden: [] }, layOpen = false;
const mergedOrder = order => [...(order || []).filter(k => FOLD_KEYS.includes(k)), ...FOLD_KEYS.filter(k => !(order || []).includes(k))];
async function saveLayout() { await ctx.store.global.put("settings", { id: "detail_layout", v: { order: layout.order, hidden: layout.hidden } }); }
let phDays = 90;                // the price chart's time range (the desktop keeps ph_range; here: this session)
let sameSet = false;            // "Same set" next to All prints: only this set's prints (qdetail.sameSet, this session)

const t = (k, v) => ctx.t(k, v);
const game = () => ctx.game?.key || "mtg";
const F = () => forGame(game(), ctx.cards.finishData?.() || {});
const pill = (label, on, attrs = "") => `<button class="pill${on ? " on" : ""}" ${attrs}>${esc(label)}</button>`;

export default {
  key: "card",
  title: "cd_title",
  nav: "lib",
  back: true,
  async init(c) {
    ctx = c;
    const rec = await ctx.store.global.get("settings", "detail_layout").catch(() => null);
    if (rec?.v) layout = { order: mergedOrder(rec.v.order), hidden: (rec.v.hidden || []).filter(k => FOLD_KEYS.includes(k)) };
    const re = () => { if (root?.isConnected && !root.closest("[hidden]")) draw(); };
    addEventListener("bc-prefs", re);    // currency, shops, card language
    addEventListener("bc-prices", re);   // the day's prices came after the first drawing (Oliver 02.11.: two prices on one page)
  },
  async show(el, p) {
    root = el;
    const id = decodePart((p && p.path && p.path[0]) || "");
    window.__bcCardId = id;   // the zoom back to the library's tile (shell.js)
    if (id !== cardId) {
      cardId = id;
      add = { n: 1, finish: null, edition: "", cond: null, lang: null, open: false };
      openPick = null; view = { lang: null, back: false, flown: view.flown, foil: null }; root.scrollTop = 0;
      cmp = { id: pinned && pinned !== id ? pinned : null, swapped: false };   // pinned: the comparison opens with it
    }
    if (!el._swipe) { el._swipe = true; wireSwipe(el); }
    off?.();
    let tm = null;
    off = ctx.store.on("items", () => { clearTimeout(tm); tm = setTimeout(() => { if (root && !root.closest("[hidden]")) draw(); }, 120); });
    await draw();
  },
  hide() { off?.(); off = null; },
  onGame() { if (root?.isConnected && !root.closest("[hidden]")) ctx.nav.replace("#/lib"); },
  onLang() { if (root?.isConnected && !root.closest("[hidden]")) draw(); },
};

// "pulled on 02.11.2026" / "imported on 02.11.2026" (opens its log) / "added by hand · 02.11.2026" – ui/librarycore.source_text
function origin(it) {
  const src = it.src || "";
  const sid = src ? src.split("/")[0] : it.from_session;
  const day = s => new Intl.DateTimeFormat(ctx.lang() === "de" ? "de-DE" : "en-GB", { day: "2-digit", month: "2-digit", year: "numeric" }).format(s);
  if (sid) {   // a log id "2026-11-02_11-25-41"; an import's "import_2026-11-02_…" says so (lead's v16 tour)
    const m = /^(import_)?(\d{4})-(\d\d)-(\d\d)_/.exec(sid);
    const d = m ? day(new Date(+m[2], +m[3] - 1, +m[4])) : sid;
    return { text: t(m && m[1] ? "cd_imported" : "cd_pulled", { d }), sid };
  }
  return { text: t("cd_by_hand", { d: day(new Date((it.added || 0) * 1000)) }), sid: null };
}

// equal copies as one row: same origin, language, finish, edition, condition (graded: by + grade, other: note)
function groupCopies(items, fin) {
  const out = [], by = new Map();
  for (const it of items) {
    const o = origin(it);
    const key = [o.sid || o.text, it.lang || "en", fin.current(it), it.edition || "", Conditions.shownKey(it),
                 it.grade_by || "", it.grade || "", it.cond_note || "", it.src ? 1 : 0].join("|");
    let g = by.get(key);
    if (!g) { g = { key, it, o, items: [], n: 0 }; by.set(key, g); out.push(g); }
    g.items.push(it);
    g.n += Math.trunc(Number(it.count ?? 1)) || 1;
  }
  return out;
}

// the prints of this card as the strip shows them: one per set + number (English where it exists), newest first
function stripPrints(base) {
  const out = allPrints(ctx.cards, cardId);   // the shared PrintStrip's list (ui.js): one per set + number
  return out.length ? out : [base];
}

// the print whose picture the big card shows: this print in the chosen language (where it exists), else the card
function shownPrint(base, langs) {
  const want = view.lang && langs.includes(view.lang) ? view.lang : null;
  if (!want || want === (base.lang || "en")) return base;
  return (ctx.cards.printsOf?.(cardId) || []).find(p => String(p.set).toLowerCase() === String(base.set).toLowerCase() &&
                                                       String(p.number) === String(base.number) && (p.lang || "en") === want) || base;
}

// the card data loads on first use (gamedata.js cardsApi): after a cold reload of #/card/<id> it isn't there yet – wait
// for it („Loading …“ meanwhile) before saying the card is gone; a failed load says so, the card may well exist (lead 12.12.)
async function cardData(id) {
  const card = ctx.cards.get(id);
  if (card) return { card, failed: false, gone: false };
  const ready = ctx.cards.ready;   // read once: the getter starts the load
  if (!ready) return { card, failed: false, gone: false };
  if (!ctx.cards.size) root.innerHTML = `<p class="cd-empty cd-loading">${esc(t("loading"))}</p>`;
  const failed = await Promise.resolve(ready).then(() => false, () => true);
  if (id !== cardId || !root?.isConnected) return { gone: true };   // swiped or left meanwhile: that draw is not ours
  return { card: ctx.cards.get(id), failed, gone: false };
}

async function draw() {
  const { card, failed, gone } = await cardData(cardId);
  if (gone) return;
  const allItems = (await Collection.load(ctx.store)).items;
  const items = allItems.filter(x => x.id === cardId).sort((a, b) => (a.added || 0) - (b.added || 0));
  const base = card || items[0];
  if (!base) { root.innerHTML = `<p class="cd-empty">${esc(t(failed ? "load_failed" : "cd_gone"))}</p>`; return; }
  const h1 = root.closest(".page")?.querySelector("h1");   // the desktop's header carries the card's name, not "Card"
  if (h1) h1.textContent = base.name;
  const fin = F();
  const langs = ctx.cards.langsOf?.(base.set, base.number) || [];
  const langList = langs.length ? langs : gameLangs(game());
  const opts = fin.options(base), eds = fin.editions(base);
  add.finish = opts.some(o => o.key === add.finish) ? add.finish : opts[0].key;
  const want = ctx.prefs?.card_lang || "en";   // Settings → Card language: new copies in it, where the print exists
  add.lang = add.lang || (langList.includes(want) ? want : langList[0]);
  add.cond = add.cond || { cond: Conditions.deflt() };
  const groups = groupCopies(items, fin);
  const total = groups.reduce((s, g) => s + g.n, 0);
  // the price in the chosen currency (Settings → Currency; ctx.money: from the price file's columns, "" when none)
  const row = card ? (ctx.prices?.get(card.id)?.all || card) : null;
  const price = row ? ctx.money(row) || ctx.money(row, true) : "";
  // main shop first, switched-off shops out (Settings → Shops) – the desktop's market_links(settings)
  // Orbit Core: no prices, no marketplaces (the Orbit sentence) – instead of them that sentence, once
  const priced = pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));
  // z14 prices_off / its price sources off: legal's sentence where the price stands (no pop-up); shops stay (only links)
  const pOff = priced ? pricesWhy(game()) : null;
  const links = priced ? marketLinks(card || base, { settings: ctx.prefs, appLang: ctx.lang(), game: game() }) : [];
  const note = shopNote(card || base, links);
  const back = card && ctx.cards.get(String(cardId).replace(/_0$/, "_1"));   // a back face: the card can be turned
  const shown = card ? shownPrint(card, langs) : base;
  // you own it only as foil: it shimmers – unless "Foil" under the card says otherwise (qdetail.setFoilView)
  const hasFoil = fin.options(base).some(o => o.foil);
  const foilView = view.foil ?? (groups.some(g => fin.option(g.it).foil) && groups.every(g => fin.option(g.it).foil));
  view.shownFoil = foilView;   // (the "Foil" key's tap, wired in wire())
  const prints = card ? stripPrints(card) : [];
  const lists = card ? await LO.listsFor(ctx.store, card).catch(e => { console.warn("lists:", e); return null; }) : null;
  const onList = !!lists?.sections.some(s => s.lists.some(x => x.entries.length > 0));   // librarycore.update_star
  // the bell (the desktop's detail view): an alert for exactly this print? bright = yes (qdetail.alarm); only with prices
  if (card && priced) Alerts.initAlerts(ctx);
  const belled = card && priced ? await Alerts.hasAlarm(card).catch(() => false) : null;

  // ---------- the pinned card, small at the top (another card is shown) ----------
  const pin = pinned && pinned !== cardId ? ctx.cards.get(pinned) : null;
  let html = "";
  if (pin) {
    const pp = priced ? ctx.money(ctx.prices?.get(pin.id)?.all || pin) || "" : "";
    html += `<div class="cd-pinbar"><button type="button" class="cd-pinb" data-pinbar aria-label="${esc(t("cmp_title"))}">` +
      `<span class="cd-pinimg" data-pin-img="${esc(pin.id)}"></span><span class="cd-pint"><i>${esc(t("cd_pinned"))}</i><b>${esc(pin.name)}</b>` +
      `<small>${esc(String(pin.set || "").toUpperCase())} · ${esc(pin.number || "")}${pp ? " · " + esc(pp) : ""}</small></span></button>` +
      `<button type="button" class="key small" data-unpin aria-label="${esc(t("cd_unpin"))}">✕</button></div>`;
  }

  // ---------- the big card ----------
  html += `<div class="cd-hero${foilView ? " foil" : ""}${view.back ? " back" : ""}${view.flown === cardId || document.documentElement.dataset.vt === "zoom" ? "" : " fly"}" role="img" aria-label="${esc(base.name)}" data-noimg="${esc(tr("Image not available"))}">` +
    `<div class="cd-pic"></div><i class="cd-sweep" aria-hidden="true"></i></div>` +
    // this game's images are switched off (logic/off.js): why the placeholder – once, small, the list's own words (as on the PC)
    (imagesOff(game()) && offWhy(game())?.[ctx.lang() === "de" ? "de" : "en"] ? `<p class="cd-imgnote">${esc(offWhy(game())[ctx.lang() === "de" ? "de" : "en"])}</p>` : "") +
    // z14: the images are off because their source is (sources_off) – legal's sentence, the source's name
    (imagesOff(game()) && imagesSource(game()) ? `<p class="cd-imgnote">${esc(tr("{source} is off for now.", { source: sourceName(imagesSource(game())) }))}</p>` : "") +
    // under the card: the languages this print exists in; right: Foil (the view), ★ (on a list – a tap: My lists), ⟲
    (`<div class="cd-under">` +
      (langs.length > 1 ? `<div class="cd-langs">` + langs.map(l => pill(langShort(l), (view.lang || base.lang || "en") === l, `data-vlang="${esc(l)}"`)).join("") + `</div>` : `<span></span>`) +
      `<div class="cd-tools">` + ctagHtml(groups) +
      (hasFoil ? pill(GROUP_GAMES[game()]?.foilWord || "Foil", foilView, `data-foilview aria-pressed="${foilView}"`) : "") +
      (lists ? `<button type="button" class="key small cd-star${onList ? " on" : ""}" data-star aria-pressed="${onList}" aria-label="${esc(t(onList ? "cd_star_on" : "cd_star"))}">★</button>` : "") +
      (belled !== null ? `<button type="button" class="key small cd-bell${belled ? " on" : ""}" data-bell aria-pressed="${belled}" aria-label="${esc(tr("Price alert for this card"))}" title="${esc(tr("Price alert for this card"))}">${BELL_SVG}</button>` : "") +
      (card ? `<button type="button" class="key small cd-pin${pinned === cardId ? " on" : ""}" data-pin aria-pressed="${pinned === cardId}" aria-label="${esc(t(pinned === cardId ? "cd_unpin" : "cd_pin"))}" title="${esc(t(pinned === cardId ? "cd_unpin" : "cd_pin"))}">${PIN_SVG}</button>` : "") +
      (back ? `<button type="button" class="key small cd-flip${view.back ? " on" : ""}" data-flip aria-label="${esc(t("cd_flip"))}">⟲</button>` : "") +
    `</div></div>`);
  view.flown = cardId;

  // ---------- the facts ----------
  html += `<div class="cd-facts"><div class="cd-set"><b>${esc((base.set || "").toUpperCase())}</b> · ${esc(base.number || "")}` +
    `${card?.set_name ? " · " + esc(card.set_name) : ""}${card?.rarity ? " · " + esc(card.rarity) : ""}</div>` +
    (priced ? `<div class="cd-priceline">` + (pOff ? `<span class="cd-priceoff">${esc(tr("Prices for {game} are off for now.", { game: ctx.game?.name || "" }))}</span>`
      : `<span class="cd-price">${esc(price || "–")}</span>`) +
      `<span class="cd-shops">${links.map(l => `<a class="key small" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}${OUT}</a>`).join("")}</span></div>` +
      // legal 02.11.: the note on the shop links stands where the links are (not only in the closed "Prices" fold)
      (note ? `<p class="cd-fine">${esc(tr(note))}</p>` : "")
            : veilHtml(PRICES_NOTE)) +   // Web-B: the note with "Change level" (desktop PriceVeil)
    `</div>`;

  // ---------- all prints: the strip ----------
  // "Same set" (qdetail.setSameSet): only the alternate prints from the shown card's set – bright = on, like the desktop
  const inSet = p => String(p.set).toLowerCase() === String(base.set).toLowerCase();
  const strip = sameSet ? prints.filter(inSet) : prints;
  if (prints.length > 1) {
    html += `<h3 class="sec cd-sec cd-prh"><span>${esc(t("soon_prints"))} <small>· ${strip.length}</small></span>` +
      `<button type="button" class="cd-same${sameSet ? " on" : ""}" aria-pressed="${sameSet}">${esc(tr("Same set"))}</button></h3>` +
      (strip.length <= 1 ? `<p class="cd-fine cd-noset">${esc(tr("No alternate prints in this set."))}</p>` : "");
  }
  if (strip.length > 1) {
    html += printStripHtml(strip, {
      me: p => String(p.set).toLowerCase() === String(base.set).toLowerCase() && String(p.number) === String(base.number),
      attrs: p => `data-print="${esc(p.id)}"`, image: p => ctx.cards.image(p, "small"),
      price: p => (priced ? ctx.money(ctx.prices?.get(p.id)?.all || p) || "" : "") });
  }

  // ---------- a print tapped in the strip: the comparison right below it (the desktop opens it beside the card) ----------
  const other = cmp.id && cmp.id !== cardId ? ctx.cards.get(cmp.id) : null;
  if (other) html += CF.compareHtml(card || base, other, { game: game(), t, swapped: cmp.swapped,
    price: p => (priced ? ctx.money(ctx.prices?.get(p.id)?.all || p) || "" : ""),
    own: p => allItems.filter(x => x.id === p.id).reduce((s, x) => s + (x.count ?? 1), 0),
    finishName: k => fin.options(base).find(o => o.key === k)?.label || CF.pretty(k) });

  // ---------- the folds (desktop order) ----------
  const subPrice = !pOff && priced && price ? price : "";   // (z14: prices off – an empty field, the sentence stands above)
  const alts = allItems.filter(x => x.name === base.name && (x.altart || x.card?.altart));
  const webLinks = cardLinks(shown || base, game(), sourceOff);   // z14 N2: a pure link source that is off loses its link
  const FOLD = {
    text: () => foldHtml("text", t("soon_text"), "", !!folds.text),
    prices: () => (priced ? foldHtml("prices", t("soon_prices"), subPrice, !!folds.prices) : ""),
    card: () => (card ? foldHtml("card", t("cd_f_card"), "", !!folds.card) : ""),
    legal: () => foldHtml("legal", t("soon_legal"), "", !!folds.legal),
    print: () => (card ? foldHtml("print", t("cd_f_print"), "", !!folds.print) : ""),
    ids: () => (card ? foldHtml("ids", t("cd_f_ids"), "", !!folds.ids) : ""),
    // "Alt arts" (librarycore.fill_altarts): your alt-art copies of this card – the Scan Studio's part is desktop only
    altarts: () => foldHtml("altarts", t("cd_f_alt"), alts.length ? String(alts.length) : "", !!folds.altarts, altsHtml(alts)),
    // "Links" (librarycore: Info) – Magic only, plain links in a new tab (logic/cardlinks.js)
    links: () => (webLinks.length ? foldHtml("links", t("cd_f_links"), "", !!folds.links,
      `<div class="cf-row cd-links"><span>${esc(t("cd_l_info"))}</span><span class="cd-lk">` +
      webLinks.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(l)}${OUT}</a>`).join("") + `</span></div>`) : ""),
    mine: () => foldHtml("mine", t("lc_mine"), total ? `${total}×` : t("cd_none"), !!folds.mine, mineHtml(groups, fin, eds, langList, opts)),
    // "My lists" (qml MyLists – pages/cardlists.js on listops; library 02.11.)
    mylists: () => (lists ? foldHtml("mylists", t("cd_mylists"), listsSub(lists, t), !!folds.mylists, listsHtml(lists, t)) : ""),
  };
  // ☰: the sections – a tap shows / hides one (bright = shown), ↑ ↓ sort them (the desktop drags a grip)
  const title = k => t({ text: "soon_text", prices: "soon_prices", card: "cd_f_card", legal: "soon_legal", print: "cd_f_print",
                         ids: "cd_f_ids", mine: "lc_mine", mylists: "cd_mylists", altarts: "cd_f_alt", links: "cd_f_links" }[k]);
  html += `<div class="cd-lay"><button type="button" class="key small cd-lay-b${layOpen ? " on" : ""}" data-lay="open" aria-expanded="${layOpen}" ` +
    `aria-label="${esc(tr("Choose and sort sections"))}">☰</button></div>` +
    (layOpen ? `<div class="cd-lay-p"><p>${esc(t("cd_lay_hint"))}</p>` + layout.order.map((k, i) => {
      const off = layout.hidden.includes(k);
      return `<div class="cd-lay-r${off ? " off" : ""}"><button type="button" class="cd-lay-t" data-lay="toggle" data-k="${k}" aria-pressed="${!off}">${esc(title(k))}</button>` +
        `<button type="button" class="key sq" data-lay="up" data-k="${k}" aria-label="↑"${i ? "" : " disabled"}>↑</button>` +
        `<button type="button" class="key sq" data-lay="down" data-k="${k}" aria-label="↓"${i < layout.order.length - 1 ? "" : " disabled"}>↓</button></div>`;
    }).join("") + `<div class="cd-lay-k"><button type="button" class="key on" data-lay="open">${esc(tr("Done"))}</button></div></div>` : "");
  // no "Rulings" fold: the desktop fetches rulings live from Scryfall, the web pack has none yet (performance 02.11.)
  html += `<div class="cd-folds">` + layout.order.filter(k => !layout.hidden.includes(k)).map(k => FOLD[k]()).join("") + `</div>`;
  root.innerHTML = html;

  // pictures: the big card (its own loader – the shimmer tile would be the whole card)
  ctx.ui.thumb(root.querySelector(".cd-pic"), ctx.cards.image(view.back && back ? back : shown, "normal") || base.img || "");
  // the strip's small ones, and it starts at this print (the desktop's strip marks it; on the phone it has to be in view)
  wirePrintStrip(root);
  // the folds' contents from cardmore (prices with legal's notes under the table)
  wireFolds(root, async (key, body, open) => {
    folds[key] = open;
    if (!open || body.dataset.filled || ["mine", "mylists", "altarts", "links"].includes(key)) return;   // drawn with the page
    body.dataset.filled = "1";
    if (key === "card" || key === "print" || key === "ids") return fillFacts(key, body, card || base, prints);
    await fillMore(body, key, cardId);
    if (key === "prices") {   // names only the sources that give this card a value (lead 03.11.: Pokémon in the web – TCGplayer)
      const all = ctx.prices?.get(cardId)?.all || {};
      const src = [["Cardmarket", ["eur", "eur_foil"]], ["TCGplayer", ["usd", "usd_foil", "usd_1st"]]]
        .filter(([, cols]) => cols.some(c => all[c] != null)).map(([n]) => n);
      const line = tr("Prices are estimates from daily market data (Cardmarket, TCGplayer) – no guarantee. The shop has the final price.");
      // the price history (Oliver 16.12.2026): only now, with the fold open – one set file, then a day from the device
      body.insertAdjacentHTML("beforeend", `<div class="ph-box" data-phbox></div>` +
        `<p class="cd-fine">${esc(src.length ? line.replace("Cardmarket, TCGplayer", src.join(", ")) : line)}</p>`);
      const c = card || base, g = game(), foilWord = GROUP_GAMES[g]?.foilWord || "Foil";
      Chart.fill(body.querySelector("[data-phbox]"), {
        game: g, cardId, set: c.set_code || c.set, foil: !!view.shownFoil, de: ctx.lang() === "de", t,
        names: { n: "TCGplayer", f: `TCGplayer ${foilWord}` }, days: phDays, onDays: d => { phDays = d; },
        allowed: histAllowed({ priced, game: g, gameOff: gameOff(g) }),
        offText: priced && !gameOff(g) && histOff(g) ? tr("Prices for {game} are off for now.", { game: ctx.game?.name || "" }) : "",   // z14
      }).catch(e => console.warn("price history:", e));
    }
  });
  for (const key of ["text", "prices", "legal"]) if (folds[key]) root.querySelector(`[data-fold="${key}"] .fold-h`)?.dispatchEvent(new Event("bc-open"));
  prefetchMore(cardId);
  wire(groups, card || base, fin, langList);
  if (lists) wireLists(root, ctx, card, lists, draw);
}

// "In your collection": one row per group of equal copies, the add row under them
// the condition as an outlined short (qdetail.condTag): one copy -> its condition, none -> the one for adding (a tap
// switches to the next), several -> the range "NM–LP" (a tap opens "In your collection")
function ctagHtml(groups) {
  let text, label;
  if (groups.length > 1) {
    const its = groups.map(g => g.it).sort((a, b) => Conditions.rank(a) - Conditions.rank(b));
    const a = Conditions.short(its[0]), b = Conditions.short(its[its.length - 1]);
    text = a === b ? a : `${a}–${b}`;
    label = t("cd_ctag_many");
  } else {
    const cur = groups.length ? groups[0].it : add.cond;
    text = Conditions.short(cur);
    label = t(groups.length ? "cd_ctag_copy" : "cd_ctag_add", { name: Conditions.name(cur) });
  }
  return `<button type="button" class="cd-ctag" data-ctag aria-label="${esc(label)}"><span>${esc(text)}</span></button>`;
}

function altsHtml(alts) {
  if (!alts.length) return `<p class="why cd-alt0">${esc(t("cd_alt_none"))}</p>`;
  return `<p class="cd-alt-h">${esc(t("cd_alt_mine"))}</p>` + alts.map(x =>
    `<div class="cf-row"><span>${esc(String(x.set || "").toUpperCase())} #${esc(x.number || "")}</span><b>${Math.trunc(Number(x.count ?? 1))}×</b></div>`).join("");
}

function mineHtml(groups, fin, eds, langList, opts) {
  let html = `<div class="cd-copies">`;
  for (const [gi, g] of groups.entries()) {
    const it = g.it, cur = fin.current(it), shown = Conditions.shownKey(it);
    const pick = openPick && openPick.startsWith(g.key + ":") ? openPick.slice(g.key.length + 1) : null;
    html += `<div class="cd-cp" data-g="${gi}">` +
      `<div class="cd-head">` +
        (g.o.sid ? `<button type="button" class="cd-orig" data-log="${esc(g.o.sid)}">${esc(g.o.text)} ›</button>` : `<span class="cd-orig">${esc(g.o.text)}</span>`) +
        `<span class="qty"><button type="button" class="key" data-d="-1" aria-label="−">−</button><b class="q">${g.n}×</b><button type="button" class="key" data-d="1" aria-label="+" title="${esc(t("cd_more_like"))}">+</button></span>` +
      `</div><div class="chips">` +
        pill(langShort(it.lang), pick === "lang", `data-pick="lang"`) +
        (opts.length > 1 ? pill(fin.label(it) || opts.find(x => x.key === cur)?.label || cur, !!fin.option(it).foil, `data-fin`) : "") +
        eds.map(x => pill(x.short || x.label, it.edition === x.key, `data-ed="${esc(x.key)}"`)).join("") +
        pill(Conditions.short(it), pick === "cond", `data-pick="cond"`) +
      `</div>`;
    if (pick === "lang") html += `<div class="chips cd-langs2" data-langs>` + langList.map(l => pill(langShort(l), (it.lang || "en") === l, `data-k="${esc(l)}"`)).join("") + `</div>`;
    if (pick === "cond") html += condPick(it, shown);
    html += `</div>`;
  }
  // the add row: closed = one key; open = count · finish · language · condition · Add (one line, choices under it)
  const apick = openPick && openPick.startsWith("add:") ? openPick.slice(4) : null;
  html += `<div class="cd-add${add.open ? " open" : ""}">`;
  if (!add.open) html += `<button type="button" class="key wide" data-aopen>+ ${esc(t("cd_add_row"))}</button>`;
  else {
    const o = opts.find(x => x.key === add.finish);
    html += `<div class="cd-head"><span class="qty"><button type="button" class="key" data-an="-1">−</button><b class="q">${add.n}×</b><button type="button" class="key" data-an="1">+</button></span>` +
      `<span class="chips">` + (opts.length > 1 ? pill(o?.label || add.finish, !!o?.foil, `data-afin`) : "") +
        pill(langShort(add.lang), apick === "lang", `data-apick="lang"`) + pill(Conditions.short(add.cond), apick === "cond", `data-apick="cond"`) + `</span>` +
      `<button type="button" class="key cd-go" data-add>${esc(t("cd_add"))}</button></div>` +
      (eds.length ? `<div class="chips">` + eds.map(x => pill(x.label, add.edition === x.key, `data-aed="${esc(x.key)}"`)).join("") + `</div>` : "");
    if (apick === "lang") html += `<div class="chips cd-langs2">` + langList.map(l => pill(langShort(l), add.lang === l, `data-alang="${esc(l)}"`)).join("") + `</div>`;
    if (apick === "cond") html += condPick(add.cond, Conditions.shownKey(add.cond), "add");
  }
  html += `</div></div>`;
  return html;
}

// condition choices: the user's scale, Graded (by, grade), Other (note)
function condPick(it, shown, who = "copy") {
  const keys = Conditions.scale().map(([k, s]) => pill(s, shown === k, `data-c="${k}"`)).join("");
  return `<div class="cd-pick" data-cond="${who}"><div class="chips">${keys}${pill(t("cd_graded"), shown === "graded", `data-c="graded"`)}` +
    `${pill(t("cd_other"), shown === "other", `data-c="other"`)}</div>` +
    (shown === "graded" ? `<div class="cd-grade"><select data-gby>${Conditions.GRADERS.map(g => `<option${g === (it.grade_by || "PSA") ? " selected" : ""}>${esc(g)}</option>`).join("")}</select>` +
      `<input class="search" data-gr inputmode="decimal" maxlength="6" placeholder="${esc(t("cd_grade"))}" value="${esc(it.grade || "")}"></div>` : "") +
    (shown === "other" ? `<div class="cd-grade"><input class="search" data-note maxlength="40" placeholder="${esc(t("cd_note"))}" value="${esc(it.cond_note || "")}"></div>` : "") +
    `</div>`;
}
const condOf = (box, key) => key === "graded"
  ? { cond: "graded", grade_by: box.querySelector("[data-gby]")?.value || "PSA", grade: box.querySelector("[data-gr]")?.value || "" }
  : key === "other" ? { cond: "other", cond_note: box.querySelector("[data-note]")?.value || "" } : { cond: key };

function wire(groups, card, fin, langList) {
  const g = { game: game() };
  // the big card: languages, turning, the strip
  root.querySelectorAll("[data-vlang]").forEach(b => b.addEventListener("click", () => { view.lang = b.dataset.vlang; view.back = false; draw(); }));
  const flip = () => { view.back = !view.back; const hero = root.querySelector(".cd-hero"); hero.classList.add("turn"); setTimeout(draw, 230); };
  root.querySelector("[data-flip]")?.addEventListener("click", flip);
  root.querySelectorAll("[data-lay]").forEach(b => b.addEventListener("click", async () => {
    const k = b.dataset.k, i = layout.order.indexOf(k), act = b.dataset.lay;
    if (act === "open") { layOpen = !layOpen; return draw(); }
    if (act === "toggle") layout.hidden = layout.hidden.includes(k) ? layout.hidden.filter(x => x !== k) : [...layout.hidden, k];
    else if (act === "up" || act === "down") {
      const j = act === "up" ? i - 1 : i + 1, o = [...layout.order];
      [o[i], o[j]] = [o[j], o[i]];
      layout.order = o;
    }
    await saveLayout();
    draw();
  }));
  root.querySelector("[data-foilview]")?.addEventListener("click", () => { view.foil = !view.shownFoil; draw(); });
  root.querySelector("[data-star]")?.addEventListener("click", async () => {   // the star: to "My lists" (reveal_fold)
    folds.mylists = true;
    if (layout.hidden.includes("mylists")) {   // hidden: on again, at the very bottom (librarycore.reveal_fold)
      layout = { order: [...layout.order.filter(k => k !== "mylists"), "mylists"], hidden: layout.hidden.filter(k => k !== "mylists") };
      await saveLayout();
    }
    await draw();
    root.querySelector('[data-fold="mylists"]')?.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  if (root.querySelector("[data-flip]")) root.querySelector(".cd-hero").addEventListener("click", flip);
  // the bell: Lists → Price alerts with this card's editor open – exactly this print, foil when foil is shown and the
  // print has more than one finish (qdetail.alarmForCard)
  root.querySelector("[data-bell]")?.addEventListener("click", async () => {
    const { card } = await cardData(cardId);
    if (!card) return;
    Alerts.openFor(card, !!view.shownFoil && F().options(card).length > 1);
    ctx.nav.go("#/trade/alerts");
  });
  root.querySelector(".cd-same")?.addEventListener("click", () => { sameSet = !sameSet; draw(); });
  // a print in the strip: compared below it (a second tap on it closes); "Open this print" in the comparison changes the page
  root.querySelectorAll("[data-print]").forEach(b => b.addEventListener("click", () => {
    const id = b.dataset.print;
    if (id === cardId) return;
    cmp = { id: cmp.id === id ? null : id, swapped: false };
    draw().then(() => root.querySelector(".cmp")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }));
  root.querySelector("[data-pin]")?.addEventListener("click", () => {
    pinned = pinned === cardId ? null : cardId;
    if (!pinned && cmp.id) cmp = { id: null, swapped: false };
    draw();
  });
  root.querySelector("[data-unpin]")?.addEventListener("click", () => { if (cmp.id === pinned) cmp = { id: null, swapped: false }; pinned = null; draw(); });
  root.querySelector("[data-pinbar]")?.addEventListener("click", () => {   // to the comparison (opened again if it was closed)
    if (cmp.id !== pinned) { cmp = { id: pinned, swapped: false }; return draw().then(() => root.querySelector(".cmp")?.scrollIntoView({ block: "nearest", behavior: "smooth" })); }
    root.querySelector(".cmp")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
  for (const el of root.querySelectorAll("[data-pin-img]")) ctx.ui.thumb(el, ctx.cards.image(ctx.cards.get(el.dataset.pinImg), "small") || "");
  for (const el of root.querySelectorAll("[data-cmp-img]")) ctx.ui.thumb(el, ctx.cards.image(ctx.cards.get(el.dataset.cmpImg), "normal") || "");
  root.querySelector(".cmp")?.addEventListener("click", e => {
    const k = e.target.closest("[data-cmp]");
    if (!k) return;
    if (k.dataset.cmp === "close") { cmp = { id: null, swapped: false }; draw(); }
    else if (k.dataset.cmp === "swap") { cmp.swapped = !cmp.swapped; draw(); }
    else if (k.dataset.cmp === "open") ctx.nav.go("#/card/" + encodeURIComponent(k.dataset.id));
  });

  // the groups of copies: every change goes to every copy of the group
  const changeAll = async (grp, patch) => { for (const it of grp.items) await Copies.changeCopy(ctx.store, it.uid, patch, { ...g, finishes: F() }); draw(); };
  root.querySelector("[data-ctag]")?.addEventListener("click", () => {   // qdetail.cycleCond
    if (groups.length > 1) {   // several copies: to "In your collection"
      folds.mine = true;
      return draw().then(() => root.querySelector('[data-fold="mine"]')?.scrollIntoView({ block: "start", behavior: "smooth" }));
    }
    const cur = groups.length ? groups[0].it : add.cond;
    const next = { cond: Conditions.cycleKey(cur), grade_by: cur.grade_by || "PSA", grade: cur.grade, cond_note: cur.cond_note };
    if (groups.length) return changeAll(groups[0], { cond: next });
    add.cond = next;
    draw();
  });
  for (const row of root.querySelectorAll(".cd-cp")) {
    const grp = groups[Number(row.dataset.g)], it = grp.it;
    row.querySelector("[data-log]")?.addEventListener("click", e => ctx.nav.go("#/sessions/" + e.currentTarget.dataset.log));
    row.querySelectorAll("[data-d]").forEach(b => b.addEventListener("click", async () => {
      if (b.dataset.d === "1") {   // one more like this one
        const o = fin.option(it);
        await Copies.addCopy(ctx.store, card, { lang: it.lang || "en", foil: !!o?.foil, count: 1, finish: fin.current(it), edition: it.edition || null,
                                                cond: Conditions.shownKey(it) === "graded" ? { cond: "graded", grade_by: it.grade_by, grade: it.grade }
                                                    : Conditions.shownKey(it) === "other" ? { cond: "other", cond_note: it.cond_note } : { cond: it.cond || Conditions.deflt() }, game: game() });
        draw(); return;
      }
      const last = grp.items[grp.items.length - 1], n = Math.trunc(Number(last.count ?? 1));
      if (last.src || n <= 1) return remove(last);          // a scanned copy is one copy; the last one goes to the trash (Undo)
      await Copies.countCopy(ctx.store, last.uid, n - 1, g); draw();
    }));
    row.querySelectorAll("[data-pick]").forEach(b => b.addEventListener("click", () => {
      const k = grp.key + ":" + b.dataset.pick;
      openPick = openPick === k ? null : k;
      draw();
    }));
    row.querySelector("[data-fin]")?.addEventListener("click", () => changeAll(grp, { finish: F().nextKey(it) }));
    row.querySelectorAll("[data-ed]").forEach(b => b.addEventListener("click", () => changeAll(grp, { edition: it.edition === b.dataset.ed ? "" : b.dataset.ed })));
    row.querySelectorAll("[data-langs] [data-k]").forEach(b => b.addEventListener("click", () => { openPick = null; changeAll(grp, { lang: b.dataset.k }); }));
    const cbox = row.querySelector('[data-cond="copy"]');
    if (cbox) {
      cbox.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => {
        const k = b.dataset.c;
        if (k !== "graded" && k !== "other") openPick = null;
        changeAll(grp, { cond: condOf(cbox, k) });
      }));
      for (const sel of ["[data-gby]", "[data-gr]"]) cbox.querySelector(sel)?.addEventListener("change", () => changeAll(grp, { cond: condOf(cbox, "graded") }));
      cbox.querySelector("[data-note]")?.addEventListener("change", () => changeAll(grp, { cond: condOf(cbox, "other") }));
    }
  }
  // the add row
  const a = root.querySelector(".cd-add");
  if (!a) return;
  a.querySelector("[data-aopen]")?.addEventListener("click", () => { add.open = true; draw(); });
  a.querySelectorAll("[data-an]").forEach(b => b.addEventListener("click", () => { add.n = Math.min(999, Math.max(1, add.n + Number(b.dataset.an))); draw(); }));
  a.querySelector("[data-afin]")?.addEventListener("click", () => {   // cycles like the copies' finish
    const opts = fin.options(card), i = opts.findIndex(x => x.key === add.finish);
    add.finish = opts[(i + 1) % opts.length].key; draw();
  });
  a.querySelectorAll("[data-apick]").forEach(b => b.addEventListener("click", () => { const k = "add:" + b.dataset.apick; openPick = openPick === k ? null : k; draw(); }));
  a.querySelectorAll("[data-aed]").forEach(b => b.addEventListener("click", () => { add.edition = add.edition === b.dataset.aed ? "" : b.dataset.aed; draw(); }));
  a.querySelectorAll("[data-alang]").forEach(b => b.addEventListener("click", () => { add.lang = b.dataset.alang; openPick = null; draw(); }));
  const abox = a.querySelector('[data-cond="add"]');
  if (abox) {
    abox.querySelectorAll("[data-c]").forEach(b => b.addEventListener("click", () => { const k = b.dataset.c; add.cond = condOf(abox, k); if (k !== "graded" && k !== "other") openPick = null; draw(); }));
    for (const sel of ["[data-gby]", "[data-gr]"]) abox.querySelector(sel)?.addEventListener("change", () => { add.cond = condOf(abox, "graded"); });
    abox.querySelector("[data-note]")?.addEventListener("change", () => { add.cond = condOf(abox, "other"); });
  }
  a.querySelector("[data-add]")?.addEventListener("click", async () => {
    const o = fin.options(card).find(x => x.key === add.finish);
    await Copies.addCopy(ctx.store, card, { lang: add.lang, foil: !!o?.foil, count: add.n, finish: add.finish,
                                            edition: add.edition || null, cond: add.cond, game: game() });
    ctx.ui.toast(t("cd_added", { n: add.n }));
    add.n = 1; add.open = false; openPick = null;
    draw();
  });
}

// into the trash (the log statistics stay unchanged), Undo in the toast
async function remove(it) {
  const r = await Copies.removeCopy(ctx.store, it.uid, { game: game() });
  draw();
  if (r?.trashId) ctx.ui.toast(t("cd_removed", { name: it.name }),
    { label: t("cd_undo"), run: async () => { await Copies.restoreCopy(ctx.store, r.trashId, { game: game() }); draw(); } });
}

// "Card", "Print", "IDs" (pages/cardfacts.js): the pack's fields and – loaded once when one of them opens – the details'
async function fillFacts(key, body, c, prints) {
  const d = await ctx.cards.details?.(c.id).catch(() => null);
  if (!body.isConnected) return;
  const finishName = k => F().options(c).find(o => o.key === k)?.label || CF.pretty(k);
  body.innerHTML = `<div class="cf">${key === "card" ? CF.cardHtml(c, d, game(), t)
    : key === "print" ? CF.printHtml(c, d, prints, game(), t, { finishName }) : CF.idsHtml(c, d, game(), t)}</div>`;
  body.querySelector(".cf-artist")?.addEventListener("click", e => searchArtist(e.currentTarget.dataset.artist));
  for (const b of body.querySelectorAll("[data-copy]")) b.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); ctx.ui.toast(t("cf_copied")); } catch (err) { ctx.ui.toast(b.dataset.copy); }
  });
}

// ---------- swiping (W3): left/right = next/previous card of the library order, down = back ----------
function wireSwipe(el) {
  let s0 = null;
  el.addEventListener("touchstart", e => {
    const tch = e.touches[0];
    s0 = null;
    if (e.touches.length !== 1 || tch.clientX < EDGE || tch.clientX > innerWidth - EDGE) return;   // iOS back swipe stays the system's
    if (e.target.closest(".pstrip, .cd-langs, input, textarea, select, .cd-pinbar")) return;      // they scroll / tap sideways themselves
    s0 = { x: tch.clientX, y: tch.clientY, t: performance.now(), top: el.scrollTop };
  }, { passive: true });
  el.addEventListener("touchend", e => {
    if (!s0) return;
    const tch = e.changedTouches[0], dx = tch.clientX - s0.x, dy = tch.clientY - s0.y, quick = performance.now() - s0.t < 700;
    const top = s0.top;
    s0 = null;
    if (!quick) return;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) {
      const next = cardNext(cardId, dx < 0 ? 1 : -1);
      if (!next) return;
      el.dataset.swipe = dx < 0 ? "l" : "r";   // the new card slides in from that side (card.css)
      setTimeout(() => { delete el.dataset.swipe; }, 700);   // the new page draws after the route (async)
      ctx.nav.replace("#/card/" + encodeURIComponent(next));   // the back key goes to the library, not through every card
    } else if (dy > 110 && dy > 2 * Math.abs(dx) && top <= 0) {
      ctx.nav.back();
    }
  }, { passive: true });
  el.addEventListener("touchcancel", () => { s0 = null; }, { passive: true });
}
