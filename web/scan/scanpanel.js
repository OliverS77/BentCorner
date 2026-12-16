// Bent°Corner Web – the scan screen's panel: questions and settings as a surface that makes room (Oliver's rule: content
// makes room > dropdown without dimming > overlay only for serious questions). It grows inside the bottom bar above the
// last card; the camera frame shrinks with it (app.js layout()), nothing is dimmed, the camera keeps running.
//   print   "Which print?" – tiles with price, finish chips (kept, like the desktop's F in the question), language chips
//   lang    "Which language?" – the languages this print exists in, finish chips, Take / Skip
//   search  by hand – a field and the card data's hits (also "None of these" with the read name)
//   card    one copy (the last card, a row of the list): finish, condition, language, edition, another print, ✕
//   log     the log's settings: title, kind, language, paid; packs: new pack, pack type, packs planned; End log
// While the panel is open the scanner pauses (app.js: asking). Selection = brightness (no ticks).
import { t, tr, esc, addTexts, eur as money, getLang, foldInfo } from "./i18n.js";
import * as PT from "./logic/packtypes.js";
import * as SS from "./logic/scansets.js";
import { store, GLOBAL } from "./store.js";
import { toast, setThumb, printStripHtml, wirePrintStrip } from "./ui.js";
import * as PR from "./logic/printrank.js";
import { splitPrintQuery, ctxFrom } from "./logic/libquery.js";
import * as Sess from "./scansession.js";
import * as Games from "./gamedata.js";
import { ALL_LANGS, langShort, gameLangs } from "./logic/collection.js";
import * as Conditions from "./logic/conditions.js";
import { SCAN_KINDS, parseTags } from "./logic/sessions.js";

addTexts({
  // "New log" (collection/sessionstart.py): the desktop's words; where they are old German keys of the desktop, the same
  // German here – the help without the desktop's keys N/G (the phone taps)
  p_k_purchase: ["Buy singles", "Einzelkarten kaufen"],
  p_k_trade: ["Scan a trade", "Tausch scannen"],
  p_h_packs: ["Each pack is counted separately (pack value, avg per pack, biggest hit). New pack: in the log settings.",
              "Jedes Pack wird einzeln gezählt (Pack-Wert, Ø pro Pack, Biggest Hit). Neues Pack: in den Log-Einstellungen."],
  p_h_purchase: ["Bought singles – each card counts on its own, no packs.", "Gekaufte Einzelkarten – jede Karte zählt einzeln, keine Packs."],
  p_h_trade: ["Scan the cards you get. Mark cards you give away with “I give this” while scanning (tap the card) – both are booked when you end the log.",
              "Scanne die Karten, die du bekommst. Karten, die du weggibst, beim Scannen mit „Gebe ich weg“ markieren (Karte antippen) – beim Beenden wird beides gebucht."],
  p_h_ticket: ["Redeem a trade ticket from your partner: as an image (PNG/JPG from WhatsApp etc.) – under Orbit, “Import friend …”.",
               "Ein Tauschticket von deinem Gegenüber einlösen: als Bild (PNG/JPG aus WhatsApp & Co.) – unter Orbit, „Freund importieren …“."],
  p_out: ["I give this", "Gebe ich weg"],
  // "Only these sets" ⓘ: the web loads nothing ahead (no preloading – the desktop's sentence would not be true here, lead 03.11.)
  p_sets_info: ["SCAN° searches these sets first and finds their cards faster. Cards from other sets are still found.",
                "SCAN° sucht zuerst in diesen Sets und findet ihre Karten schneller. Karten aus anderen Sets findet er trotzdem."],
  // End a trade log with cards given away: they are booked out, no Undo – said before (lead 03.11.)
  p_trade_end1: ["1 card goes to {who} and leaves your collection – this can't be undone.",
                 "1 Karte geht an {who} und wird aus deiner Sammlung genommen – das lässt sich nicht rückgängig machen."],
  p_trade_end: ["{n} cards go to {who} and leave your collection – this can't be undone.",
                "{n} Karten gehen an {who} und werden aus deiner Sammlung genommen – das lässt sich nicht rückgängig machen."],
  p_trade_who: ["your trade partner", "deinen Tauschpartner"],
  p_last: ["The log from {when} is still open ({packs} packs, {total}).", "Das Log vom {when} ist noch offen ({packs} Packs, {total})."],
  p_which_lang: ["Which language?", "Welche Sprache?"],
  p_which_lang_why: ["SCAN° couldn't read it – this print exists in these languages.",
                     "SCAN° konnte sie nicht lesen – diesen Druck gibt es in diesen Sprachen."],
  p_take: ["Take", "Nehmen"],
  p_close: ["Close", "Schließen"],
  p_finish: ["Finish", "Ausführung"],
  p_lang: ["Language", "Sprache"],
  p_cond: ["Condition", "Zustand"],
  p_edition: ["Edition", "Edition"],
  p_none: ["none", "keine"],
  p_graded: ["Graded", "Bewertet"],
  p_other: ["Other", "Sonstiges"],
  p_grade_by: ["by", "von"],
  p_grade: ["Grade", "Note"],
  p_note: ["Note", "Notiz"],
  p_search: ["Search card", "Karte suchen"],
  p_search_ph: ["Name, set, number …", "Name, Set, Nummer …"],
  p_search_none: ["No card found.", "Keine Karte gefunden."],
  p_search_wait: ["Card data is loading …", "Kartendaten werden geladen …"],
  p_other_print: ["Another print", "Anderer Druck"],
  p_edit_card: ["Edit card", "Karte bearbeiten"],
  p_remove: ["Remove", "Entfernen"],
  p_removed: ["Removed: {name}", "Entfernt: {name}"],
  p_undo: ["Undo", "Rückgängig"],
  p_log: ["Log", "Log"],
  p_log_title: ["Title", "Titel"],
  p_log_title_ph: ["e.g. Bloomburrow box", "z. B. Bloomburrow-Display"],
  p_log_kind: ["Kind", "Art"],
  p_kind_cards: ["Cards", "Karten"],
  p_kind_packs: ["Boosters", "Booster"],
  p_kind_singles: ["Trade", "Tausch"],
  p_kind_locked: ["Merge the packs first.", "Erst die Packs zusammenlegen."],
  p_all_langs: ["All languages", "Alle Sprachen"],
  p_log_lang_why: ["New cards come in it; when SCAN° can't read the language it takes this one – a clear reading wins.",
                   "Neue Karten kommen in dieser Sprache; liest SCAN° die Sprache nicht, nimmt es diese – eine klare Lesung gewinnt."],
  p_paid: ["Paid (€)", "Bezahlt (€)"],
  p_tags: ["Tags", "Tags"],
  p_pack: ["Pack {n}", "Pack {n}"],
  p_new_pack: ["New pack", "Neues Pack"],
  p_pack_undone: ["Back to pack {n}", "Zurück zu Pack {n}"],
  p_pack_type: ["Pack type", "Pack-Typ"],
  p_end_log: ["End", "Beenden"],
  // lead 03.11.: a log still open from before the update is ended once (its cards stay) – a quiet toast (app.js)
  legacy_ended: ["Your open log was saved. From now on cards go into your collection with “End”, as on the PC.",
                 "Dein offenes Log ist gespeichert. Ab jetzt kommen Karten mit „Beenden“ in die Sammlung, wie am PC."],   // legal's wording
  p_saved: ["Saved in Logs – {name} · {cards} · {value}", "Gespeichert in Logs – {name} · {cards} · {value}"],
  p_saved_np: ["Saved in Logs – {name} · {cards}", "Gespeichert in Logs – {name} · {cards}"],
  p_nothing: ["Nothing scanned – no log saved", "Nichts gescannt – kein Log gespeichert"],
  p_card1: ["1 card", "1 Karte"], p_cards: ["{n} cards", "{n} Karten"],
  p_open: ["Open", "Öffnen"],
  p_settings: ["Log settings", "Log-Einstellungen"],
  p_value: ["Value", "Wert"],
});
// the pack types: the game's built-in ones + your own (logic/packtypes.js, settings "pack_types" as on the desktop)
let ptSaved = null;
export async function packTypes() {
  try { ptSaved = (await store(GLOBAL).get("settings", "pack_types"))?.v || null; } catch { ptSaved = null; }
  return PT.types(ptSaved, Games.activeGame().key);
}
export const packTypeName = n => PT.label(n, getLang());

const $ = id => document.getElementById(id);
let hooks = { changed: () => {}, layout: () => {}, pause: () => {}, resume: () => {}, confirm: () => {}, forget: () => {} };
let mode = null;            // the panel shown (null = closed)
let onClosed = null;
let host = null;            // where it is: the scan screen's #panel, or a row's editor in the list (editCard(…, el))

export function initPanel(h) { hooks = { ...hooks, ...h }; }
export const panelMode = () => mode;
const locale = () => (getLang() === "de" ? "de-DE" : "en-GB");
export const eur = v => v == null ? "–" : money(v);
const langName = c => (ALL_LANGS.find(x => x[0] === c) || [c, c, c.toUpperCase()])[2];
const pill = (label, on, attrs = "") => `<button class="pill${on ? " on" : ""}" ${attrs}>${esc(label)}</button>`;

function open(m, { title, why = "", body = "", keys = "", closeKey = true }, into = null) {
  const target = into || $("panel");
  if (mode && host && host !== target) close(true);   // one editor at a time (scan panel or a list row's)
  mode = m;
  host = target;
  const el = host;
  el.dataset.mode = m;
  el.innerHTML = `<div class="ph"><h2>${esc(title)}</h2>` + (closeKey ? `<button class="key sm" data-close aria-label="${esc(t("p_close"))}">` +
    `<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>` : "") + `</div>` +
    (why ? `<div class="why">${esc(why)}</div>` : "") + `<div class="pbody">${body}</div>` +
    (keys ? `<div class="row pkeys">${keys}</div>` : "");
  el.hidden = false;
  el.classList.add("panel");
  el.querySelector("[data-close]")?.addEventListener("click", () => close());
  if (el === $("panel")) hooks.pause();
  requestAnimationFrame(() => hooks.layout());
  return el;
}

export function close(fromAnswer = false) {
  if (!mode) return;
  const was = mode, fn = onClosed, el = host;
  mode = null; onClosed = null; host = null;
  el.hidden = true;
  el.innerHTML = "";
  if (fn && !fromAnswer) fn();
  if (el === $("panel")) hooks.resume(was); else hooks.changed();
  requestAnimationFrame(() => hooks.layout());
}

// ---------- finish chips (the print's finishes; selection = brightness) ----------
function finishChips(card, cur) {
  const opts = Sess.finishes().options(card);
  if (opts.length < 2) return "";
  return `<div class="psec">${esc(t("p_finish"))}</div><div class="chips" data-fin>` +
    opts.map(o => pill(o.label, o.key === cur, `data-k="${esc(o.key)}"`)).join("") + `</div>`;
}
function wireChips(el, sel, onPick) {
  const box = el.querySelector(sel);
  if (!box) return;
  for (const b of box.querySelectorAll("[data-k]")) b.addEventListener("click", () => {
    for (const x of box.querySelectorAll("[data-k]")) x.classList.toggle("on", x === b);
    onPick(b.dataset.k);
  });
}

// ---------- "Which print?" ----------
// cands: the scanner's candidates; done(card | null) – the app counts it (Scanner.confirm) or settles it
export function askPrint(cands, readName = "", loupe = null) {
  const card = new Set(cands.map(c => c.name)).size > 1;
  const sorted = cands.slice(0, 6).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  const rows = sorted.map(c => ({ c, full: Games.cardsApi.get(c.id) }));
  let finish = null;
  const first = rows[0].full || rows[0].c;
  const el = open("print", {
    title: t(card ? "which_card" : "which_print"), why: t(card ? "which_card_why" : "which_print_why"),
    body: `<div class="ptiles">` + rows.map(({ c, full }, i) =>
      `<button class="tile" data-i="${i}"><div class="img"></div><div class="nm">${esc(c.name)}</div>` +
      `<div class="sub">${esc((c.set || "").toUpperCase())} · ${esc(c.number)}${c.lang && c.lang !== "en" ? " · " + esc(c.lang.toUpperCase()) : ""}</div>` +
      `<div class="pr" data-pr>${esc(cash(full ? full.eur ?? full.eur_foil : null))}</div></button>`).join("") + `</div>` +
      (loupe ? `<div class="ploupe"><span>${esc(tr("The stamp sits here"))}</span><img alt="" src="${esc(loupe)}"></div>` : "") +
      finishChips(first, Sess.finishes().defaultFor(first)) +
      (editionHint(first) ? `<p class="pnote">${esc(editionHint(first))}</p>` : ""),
    keys: `<button class="key wide" data-none>${esc(t("none_of_these"))}</button><button class="key wide" data-skip>${esc(t("skip"))}</button>`,
  });
  const price = () => rows.forEach(({ full }, i) => {
    if (!full) return;
    const o = finish && Sess.finishes().options(full).find(x => x.key === finish);
    el.querySelector(`[data-i="${i}"] [data-pr]`).textContent = cash(o?.foil ? full.eur_foil : full.eur);
  });
  wireChips(el, "[data-fin]", k => { finish = k; price(); });
  // the loupe in full view (lead 03.11.): the panel scrolls to it rather than cutting it
  requestAnimationFrame(() => el.querySelector(".ploupe")?.scrollIntoView({ block: "nearest" }));
  for (const b of el.querySelectorAll(".tile")) b.addEventListener("click", () => {
    const { c } = rows[+b.dataset.i];
    hooks.confirm(c);
    close(true);
    hooks.counted(c, finish ? { finish } : null, "question");
  });
  onClosed = () => hooks.confirm(null);
  el.querySelector("[data-skip]").addEventListener("click", () => close());
  el.querySelector("[data-none]").addEventListener("click", () => { hooks.confirm(null); onClosed = null; search(readName || sorted[0].name); });
  for (const [i, b] of [...el.querySelectorAll(".tile .img")].entries()) {
    const { c, full } = rows[i];
    setThumb(b, full?.img || c.image_small || Games.cardsApi.image(c));
  }
}

// ---------- "Which language?" (after counting: the card is in, in the default language for now) ----------
export function askLang(added, langs) {
  const e = Sess.entryOf(added);
  if (!e) return;
  let pick = langs[0], finish = Sess.finishes().current(e);
  const el = open("lang", {
    title: t("p_which_lang"), why: t("p_which_lang_why"),
    body: `<div class="pcard"><div class="thumb"></div><div class="meta"><div class="nm">${esc(e.name)}</div>` +
      `<div class="sub"><b>${esc((e.set || "").toUpperCase())}</b> · ${esc(e.number)}</div></div></div>` +
      `<div class="psec">${esc(t("p_lang"))}</div><div class="chips" data-lang>` +
      langs.map(l => pill(langName(l), l === pick, `data-k="${esc(l)}"`)).join("") + `</div>` + finishChips(e, finish),
    keys: `<button class="key wide" data-take>${esc(t("p_take"))}</button><button class="key wide" data-skip>${esc(t("skip"))}</button>`,
  });
  setThumb(el.querySelector(".pcard .thumb"), e.img);
  wireChips(el, "[data-lang]", k => { pick = k; });
  wireChips(el, "[data-fin]", k => { finish = k; });
  el.querySelector("[data-take]").addEventListener("click", async () => {
    await Sess.answerLang(added, pick, { finish });
    close(true);
    hooks.changed();
  });
  el.querySelector("[data-skip]").addEventListener("click", () => close());
}

// ---------- by hand ----------
export function search(text = "") {
  const el = open("search", {
    title: t("p_search"),
    body: `<input class="search" type="search" data-q placeholder="${esc(t("p_search_ph"))}" value="${esc(text)}">` +
      `<div class="plist" data-res></div>`,
  });
  const q = el.querySelector("[data-q]"), res = el.querySelector("[data-res]");
  const run = async () => {
    const hits = Games.cardsApi.find(q.value, { limit: 20 });
    if (!hits.length && q.value.trim()) {
      res.innerHTML = `<p class="pnote">${esc(t(Games.cardsApi.loaded?.() === false ? "p_search_wait" : "p_search_none"))}</p>`;
      return;
    }
    res.innerHTML = hits.map((c, i) => `<button class="prow" data-i="${i}"><div class="thumb"></div><div class="meta">` +
      `<div class="nm">${esc(c.name)}</div><div class="sub"><b>${esc((c.set || "").toUpperCase())}</b> · ${esc(c.number)}` +
      `${c.lang && c.lang !== "en" ? " · " + esc(c.lang.toUpperCase()) : ""}</div></div>` +
      `<div class="pr">${esc(cash(Games.cardsApi.get(c.id)?.eur ?? null))}</div></button>`).join("");
    for (const [i, b] of [...res.querySelectorAll(".prow")].entries()) {
      setThumb(b.querySelector(".thumb"), hits[i].img || Games.cardsApi.image(hits[i]));
      b.addEventListener("click", () => { close(true); hooks.counted(hits[i], null, "search"); });
    }
  };
  let tm = null;
  q.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(run, 150); });
  if (text) run();
  setTimeout(() => q.focus(), 50);
}

// ---------- one copy ----------
export function editCard(added, into = null) {
  const e = Sess.entryOf(added);
  if (!e) return;
  const F = Sess.finishes();
  const langs = Games.cardsApi.langsOf(e.set, e.number);
  const langList = langs.length ? langs : gameLangs(Games.activeGame().key);
  const eds = F.editions(e);
  const condKeys = Conditions.scale().map(([k, s]) => [k, s]);
  const shown = Conditions.shownKey(e);
  const el = open("card", {
    title: t("p_edit_card"),
    body: `<div class="pcard"><div class="thumb"></div><div class="meta"><div class="nm">${esc(e.name)}</div>` +
      `<div class="sub"><b>${esc((e.set || "").toUpperCase())}</b> · ${esc(e.number)}</div></div>` +
      `<div class="pr">${esc(cash(e.price))}</div></div>` +
      finishChips(e, F.current(e)) +
      `<div class="psec">${esc(t("p_cond"))}</div><div class="chips" data-cond>` +
      condKeys.map(([k, s]) => pill(s, shown === k, `data-k="${k}"`)).join("") +
      pill(t("p_graded"), shown === "graded", `data-k="graded"`) + pill(t("p_other"), shown === "other", `data-k="other"`) + `</div>` +
      `<div class="pgrade" data-grade${shown === "graded" ? "" : " hidden"}><select data-gby>` +
      Conditions.GRADERS.map(g => `<option${g === (e.grade_by || "PSA") ? " selected" : ""}>${esc(g)}</option>`).join("") +
      `</select><input class="search" data-gr inputmode="decimal" maxlength="6" placeholder="${esc(t("p_grade"))}" value="${esc(e.grade || "")}"></div>` +
      `<div class="pgrade" data-other${shown === "other" ? "" : " hidden"}><input class="search" data-note maxlength="40" ` +
      `placeholder="${esc(t("p_note"))}" value="${esc(e.cond_note || "")}"></div>` +
      `<div class="psec">${esc(t("p_lang"))}</div><div class="chips" data-lang>` +
      langList.map(l => pill(langShort(l), (e.lang || "en") === l, `data-k="${esc(l)}"`)).join("") + `</div>` +
      // trade log: "I give this" (core.toggle_out – key G on the desktop)
      (Sess.trade() ? `<div class="psec">${esc(tr("Trade"))}</div><div class="chips">` +
        `<button class="pill${e.out ? " on" : ""}" data-out aria-pressed="${!!e.out}">↗ ${esc(t("p_out"))}</button></div>` : "") +
      (eds.length ? `<div class="psec">${esc(t("p_edition"))}</div><div class="chips" data-ed>` +
        pill(t("p_none"), !e.edition, `data-k=""`) + eds.map(x => pill(x.label, e.edition === x.key, `data-k="${esc(x.key)}"`)).join("") + `</div>` +
        (editionHint(e, e.edition) ? `<p class="pnote">${esc(editionHint(e, e.edition))}</p>` : "") : ""),
    keys: `<button class="key wide" data-other-print>${esc(t("p_other_print"))}</button>` +
      `<button class="key wide" data-remove>${esc(t("p_remove"))}</button>`,
  }, into);
  el.querySelector("[data-out]")?.addEventListener("click", () => {
    const on = Sess.toggleOut(added);
    if (on === null) return;
    toast(on ? tr("I give this – booked when the log ends") : tr("I get this"));
    hooks.changed();
    editCard(added, into);
  });
  setThumb(el.querySelector(".pcard .thumb"), e.img);
  const after = () => { el.querySelector(".pcard .pr").textContent = cash(Sess.entryOf(added)?.price); hooks.changed(); };
  wireChips(el, "[data-fin]", k => { Sess.setCard(added, { finish: k }); after(); });
  wireChips(el, "[data-lang]", k => { Sess.setCard(added, { lang: k }); after(); });
  wireChips(el, "[data-ed]", k => { Sess.setCard(added, { edition: k }); after(); });
  const grade = () => Sess.setCard(added, { cond: { cond: "graded", grade_by: el.querySelector("[data-gby]").value,
                                                     grade: el.querySelector("[data-gr]").value } });
  const note = () => Sess.setCard(added, { cond: { cond: "other", cond_note: el.querySelector("[data-note]").value } });
  wireChips(el, "[data-cond]", k => {
    el.querySelector("[data-grade]").hidden = k !== "graded";
    el.querySelector("[data-other]").hidden = k !== "other";
    if (k === "graded") grade(); else if (k === "other") note(); else Sess.setCard(added, { cond: { cond: k } });
    after();
  });
  el.querySelector("[data-gby]").addEventListener("change", () => { grade(); after(); });
  el.querySelector("[data-gr]").addEventListener("change", () => { grade(); after(); });
  el.querySelector("[data-note]").addEventListener("change", () => { note(); after(); });
  el.querySelector("[data-remove]").addEventListener("click", () => { close(true); removeWithUndo(added); });
  el.querySelector("[data-other-print]").addEventListener("click", () => otherPrint(added));
}

// ✕ – with "Undo" in the toast (no question first)
export function removeWithUndo(added) {
  const e = Sess.entryOf(added);
  const tok = Sess.remove(added);
  if (tok) import("./wishbar.js").then(WB => WB.cardRemoved(tok.e.added)).catch(() => {});   // a wish hit card taken back
  if (!tok) return;
  hooks.forget();
  hooks.changed();
  toast(t("p_removed", { name: e.name }), { label: t("p_undo"), run: () => { Sess.putBack(tok); hooks.changed(); } });
}

// another print of the same card for this copy (the card data's prints; finish, condition and language stay)
// "Another print" (panels.open_edit): the card's other versions on the shared print strip – what the scanner most
// likely mixed up first (same image, same core number "97s"/"AKH-97"), then the most likely print – and above it a
// search over all cards: a name, or set + number ("fic 19", split_print_query)
async function twinSet(id) {
  try { const S = await import("./scanner.js"); return new Set(S.twinIds?.(id) || []); } catch { return new Set(); }
}
function searchPrints(q) {
  const raw = Games.cardsApi.raw(), text = q.trim().toLowerCase();
  const [code, num] = raw?.pack ? splitPrintQuery(text, ctxFrom(raw)) : [null, null];
  const norm = n => String(n ?? "").replace(/^0+/, "");
  let res;
  if (code && num) res = Games.cardsApi.find(code, { limit: 4000 }).filter(c => String(c.set).toLowerCase() === code && norm(c.number) === norm(num));
  else res = Games.cardsApi.find(text, { limit: 400 });
  const key = c => [!c.name.toLowerCase().startsWith(text), !c.booster, c.name, c.set];
  return res.sort((a, b) => PR.cmpKey(key(a), key(b))).slice(0, 60);
}
async function otherPrint(added, q = "") {
  const e = Sess.entryOf(added), into = host;
  if (!e) return;
  const twins = await twinSet(e.id), game = Games.activeGame().key;
  const same = Games.cardsApi.printsOf(e.id).filter(c => c.id === e.id || (c.lang || "en") === "en");
  const ordered = PR.otherVersions(same.length ? same : [e], e, twins, game);
  const hits = q.trim().length >= 2 ? searchPrints(q) : null;
  const price = c => cash(Games.cardsApi.get(c.id)?.eur ?? null);
  const el = open("card", {
    title: t("p_other_print"),
    body: `<input class="search" type="search" data-oq enterkeyhint="search" value="${esc(q)}" placeholder="${esc(tr("Search card …"))}">` +
      (hits === null
        ? printStripHtml(ordered, { me: c => c.id === e.id, attrs: c => `data-pi="${ordered.indexOf(c)}"`, price,
                                    image: c => c.img || Games.cardsApi.image(c) })
        : hits.length ? `<div class="plist">` + hits.map((c, i) => `<button class="prow" data-hi="${i}"><div class="thumb"></div>` +
            `<div class="meta"><div class="nm">${esc(c.name)}</div><div class="sub"><b>${esc((c.set || "").toUpperCase())}</b> · ` +
            `${esc(c.number)}</div></div><div class="pr">${esc(price(c))}</div></button>`).join("") + `</div>`
        : `<p class="pnote">${esc(t("p_search_none"))}</p>`),
  }, into);
  const take = c => { Sess.replace(added, Games.cardsApi.get(c.id) || c); hooks.changed(); editCard(added, into); };
  wirePrintStrip(el);
  for (const b of el.querySelectorAll("[data-pi]")) b.addEventListener("click", () => { const c = ordered[+b.dataset.pi]; if (c.id !== e.id) take(c); });
  for (const b of el.querySelectorAll("[data-hi]")) {
    const c = hits[+b.dataset.hi];
    setThumb(b.querySelector(".thumb"), c.img || Games.cardsApi.image(c));
    b.addEventListener("click", () => take(c));
  }
  const inp = el.querySelector("[data-oq]");
  let tm = null;
  inp.addEventListener("input", () => {
    clearTimeout(tm);
    tm = setTimeout(async () => { const pos = inp.selectionStart; await otherPrint(added, inp.value); const n = document.querySelector("[data-oq]"); n?.focus(); try { n?.setSelectionRange(pos, pos); } catch { /* search */ } }, 200);
  });
}

// qcardsearch.editionHint: the print exists as a 1st Edition (Pokémon WotC sets) and isn't set – where to look
function editionHint(c, edition = "") {
  if (Games.activeGame().key !== "pokemon" || edition === "1st") return "";
  return Sess.finishes().editions(c).some(x => x.key === "1st") ? tr("1st Edition? Stamp to the left below the picture") : "";
}

// ---------- the log's settings ----------
export async function logSettings() {
  const types = await packTypes();
  const f = Sess.figures();
  if (!Sess.total() && !f.info.active) return newLog();
  const info = f.info;
  const kind = f.kind;
  const langs = gameLangs(Games.activeGame().key);
  const el = open("log", {
    title: t("p_settings"),
    body: `<label class="prow2"><span>${esc(t("p_log_title"))}</span><input class="search" data-title maxlength="80" ` +
      `placeholder="${esc(t("p_log_title_ph"))}" value="${esc(info.title || "")}"></label>` +
      `<div class="psec">${esc(t("p_log_kind"))}</div><div class="seg" data-kind>` +
      SCAN_KINDS.map(k => `<button data-k="${k}"${k === kind ? ' class="on"' : f.packs > 1 && k !== "packs" ? ' class="off"' : ""}>${esc(t("p_kind_" + k))}</button>`).join("") + `</div>` +
      (kind !== "singles" ? setsRow(info) : "") +
      `<div class="psec">${esc(t("p_lang"))}</div><div class="chips" data-slang>` +
      pill(t("p_all_langs"), !info.scan_lang, `data-k=""`) +
      langs.map(l => pill(langName(l), info.scan_lang === l, `data-k="${esc(l)}"`)).join("") + `</div>` +
      `<p class="pnote">${esc(t("p_log_lang_why"))}</p>` +
      `<label class="prow2"><span>${esc(t("p_paid"))}</span><input class="search num" data-paid inputmode="decimal" ` +
      `value="${info.paid ? esc(String(info.paid).replace(".", locale() === "de-DE" ? "," : ".")) : ""}" placeholder="0"></label>` +
      // tags (the desktop's log tile: "Tags", comma or · between them, "none" while empty)
      `<label class="prow2"><span>${esc(t("p_tags"))}</span><input class="search" data-tags maxlength="160" ` +
      `placeholder="${esc(tr("none"))}" value="${esc((info.tags || []).join(" · "))}"></label>` +
      (kind === "singles" ? `<div class="psec">${esc(tr("What"))}</div><div class="chips" data-ptype>` +
        types.filter(x => PT.SINGLES.includes(x.key)).map(x => pill(packTypeName(x.name), f.packType === x.key, `data-k="${esc(x.key)}"`)).join("") + `</div>` : "") +
      (f.packsShown ? `<div class="psec">${esc(t("p_pack_type"))}</div><div class="chips" data-ptype>` +
        types.map(x => pill(packTypeName(x.name), f.packType === x.key, `data-k="${esc(x.key)}"`)).join("") +
        `<button class="pill" data-ptypes>${esc(tr("Types …"))}</button></div>` +
        `<label class="prow2"><span>${esc(tr("Packs"))}</span><span class="pnum">${f.pack || 1} /</span><input class="search num" data-planned inputmode="numeric" ` +
        `value="${info.packs_planned || ""}" placeholder="–"></label>` : ""),
    keys: (f.packsShown ? `<button class="key wide" data-newpack>${esc(t("p_new_pack"))}</button>` : "") +
      `<button class="key wide" data-end>${esc(t("p_end_log"))}</button>`,
  });
  const num = s => { const v = Number(String(s).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(v) && v > 0 ? v : 0; };
  el.querySelector("[data-title]").addEventListener("change", e => Sess.editInfo({ title: e.target.value.trim() }));
  el.querySelector("[data-paid]").addEventListener("change", e => { Sess.editInfo({ paid: Math.round(num(e.target.value) * 100) / 100 }); hooks.changed(); });
  el.querySelector("[data-tags]").addEventListener("change", e => {
    const tags = parseTags(e.target.value);
    Sess.editInfo({ tags });
    e.target.value = tags.join(" · ");
  });
  el.querySelector("[data-planned]")?.addEventListener("change", e => Sess.editInfo({ packs_planned: Math.trunc(num(e.target.value)) }));
  for (const b of el.querySelectorAll("[data-kind] button")) b.addEventListener("click", async () => {
    if (b.classList.contains("on")) return;
    if (!(await Sess.setKind(b.dataset.k))) { toast(t("p_kind_locked")); return; }
    hooks.changed();
    logSettings();
  });
  wireChips(el, "[data-slang]", k => Sess.editInfo({ scan_lang: k || null }));
  el.querySelector("[data-sinfo]")?.addEventListener("click", () => { setInfoOpen = !setInfoOpen; logSettings(); });
  el.querySelector("[data-spick]")?.addEventListener("click", () => pickSets(""));
  for (const b of el.querySelectorAll("[data-sx]")) b.addEventListener("click", async () => {
    await Sess.editInfo({ sets: SS.setsWithout(info.sets || [], b.dataset.sx, catalog()) });
    logSettings();
  });
  wireChips(el, "[data-ptype]", k => Sess.setPackType(k));
  el.querySelector("[data-ptypes]")?.addEventListener("click", () => editPackTypes(types));
  el.querySelector("[data-newpack]")?.addEventListener("click", async () => {
    await Sess.newPack();
    close();
    hooks.changed();
    const n = Sess.figures().pack;
    toast(t("p_pack", { n }), { label: t("p_undo"), run: () => { if (Sess.undoNewPack()) { hooks.changed(); toast(t("p_pack_undone", { n: n - 1 })); } } });
  });
  el.querySelector("[data-end]").addEventListener("click", () => { close(); endLog(); });
}

// "Types …" (dialogs.pack_types_dialog, here in the panel – no pop-up): rename, "counts as pack", own types
function editPackTypes(types) {
  const items = types.map(x => ({ ...x }));
  const draw = () => {
    const el = open("ptypes", {
      title: tr("Pack types"),
      body: foldInfo(`<p class="pnote">${esc(tr("“counts as pack”: included in Ø value per pack, pack values and pack count – that's what the stats show by default. You can still switch each type on or off in the stats."))}</p>`, "lt_pack") +
        items.map((x, i) => `<div class="ptrow"><input class="search" data-pn="${i}" value="${esc(x.builtin ? packTypeName(x.name) : x.name)}">` +
          `<button class="pill${x.counts ? " on" : ""}" data-pc="${i}" aria-pressed="${!!x.counts}">${esc(tr("counts as pack"))}</button>` +
          (x.builtin ? "" : `<button class="pill" data-pd="${i}" title="${esc(tr("Delete custom type (packs of this type then count as “Booster”)"))}">✕</button>`) + `</div>`).join("") +
        `<div class="ptrow"><input class="search" data-pnew placeholder="${esc(tr("Custom type, e.g. prerelease kit, Secret Lair drop …"))}">` +
        `<button class="pill" data-padd>${esc(tr("+ Add"))}</button></div>`,
      keys: `<button class="key wide" data-pcancel>${esc(tr("Cancel"))}</button><button class="key wide on" data-papply>${esc(tr("Apply"))}</button>`,
    });
    for (const inp of el.querySelectorAll("[data-pn]")) inp.addEventListener("change", () => {
      const x = items[+inp.dataset.pn], v = inp.value.trim();
      // a built-in name shown translated stays the desktop's key unless it was really changed
      if (v && v !== (x.builtin ? packTypeName(x.name) : x.name)) x.name = v;
      else inp.value = x.builtin ? packTypeName(x.name) : x.name;
    });
    for (const b of el.querySelectorAll("[data-pc]")) b.addEventListener("click", () => { const x = items[+b.dataset.pc]; x.counts = !x.counts; draw(); });
    for (const b of el.querySelectorAll("[data-pd]")) b.addEventListener("click", () => { items.splice(+b.dataset.pd, 1); draw(); });
    const add = () => {
      const v = el.querySelector("[data-pnew]").value.trim();
      if (!v) return;
      items.push({ key: PT.newKey(PT.toSaved(items), v, Games.activeGame().key), name: v, counts: true, builtin: false });
      draw();
    };
    el.querySelector("[data-padd]").addEventListener("click", add);
    el.querySelector("[data-pnew]").addEventListener("change", add);
    el.querySelector("[data-pcancel]").addEventListener("click", () => logSettings());
    el.querySelector("[data-papply]").addEventListener("click", async () => {
      await store(GLOBAL).put("settings", { id: "pack_types", v: PT.toSaved(items) });
      hooks.changed();
      logSettings();
    });
  };
  draw();
}

// ---------- "Only these sets" (ScanTiles.qml + scantiles.pick_sets) ----------
// the card pack's sets as the desktop's catalog: [{code, name, parent, released}]
const catalog = () => Object.entries(Games.cardsApi.raw()?.pack?.sets || {})
  .map(([code, v]) => ({ code, name: v?.[0] || code.toUpperCase(), released: v?.[1] || null, parent: v?.[2] || null }));
let setInfoOpen = false;
function setsRow(info) {
  const sets = info.sets || [], groups = SS.setGroups(sets, catalog());
  return `<div class="psec">${esc(tr("Only these sets"))} <button class="pinfo${setInfoOpen ? " on" : ""}" data-sinfo aria-label="i">i</button></div>` +
    (setInfoOpen ? `<p class="pnote">${esc(t("p_sets_info"))}</p>` : "") +
    `<div class="chips" data-sets>` + groups.map(g => `<button class="pill on" data-sx="${esc(g.key)}" title="${esc(tr("click: take out") + " · " + g.name)}">` +
      `${esc(g.label + (g.n > 1 ? "  +" + (g.n - 1) : ""))} ✕</button>`).join("") +
    `<button class="pill" data-spick>${esc((sets.length ? tr("add") : tr("none")) + "  ›")}</button></div>`;
}
// the picker: every whole set (chosen ones first and lit, then the newest), typing filters, a text that matches nothing
// is taken as it stands ("Final Fantasy"); every switch is saved right away
function pickSets(text) {
  const info = Sess.figures()?.info || {}, cat = catalog();
  const q = text.trim().toLowerCase();
  const all = SS.pickEntries(info.sets || [], cat);
  const shown = (q ? all.filter(e => e.code.toLowerCase().includes(q) || e.name.toLowerCase().includes(q)) : all).slice(0, 80);
  const el = open("sets", {
    title: tr("Only these sets"),
    body: `<input class="search" type="search" data-sq enterkeyhint="done" value="${esc(text)}" placeholder="${esc(tr("with its parts (Commander, tokens, promos …)"))}">` +
      `<div class="chips psets">` + shown.map((e, i) => `<button class="pill${e.on ? " on" : ""}" data-si="${i}" aria-pressed="${e.on}">` +
        (e.code ? `<b>${esc(e.code.toUpperCase())}</b> ` : "") + `${esc(e.name)}</button>`).join("") +
      (q && !shown.length ? `<button class="pill" data-sfree>„${esc(text.trim())}“</button>` : "") + `</div>`,
    keys: `<button class="key wide on" data-sdone>${esc(tr("Done"))}</button>`,
  });
  const flip = async e => {
    await Sess.editInfo({ sets: SS.setsFlipped(Sess.figures()?.info.sets || [], e, cat) });
    pickSets(el.querySelector("[data-sq]").value);
  };
  for (const b of el.querySelectorAll("[data-si]")) b.addEventListener("click", () => flip(shown[+b.dataset.si]));
  el.querySelector("[data-sfree]")?.addEventListener("click", () => flip({ code: "", name: text.trim() }));
  el.querySelector("[data-sdone]").addEventListener("click", () => logSettings());
  const inp = el.querySelector("[data-sq]");
  let tm = null;
  inp.addEventListener("input", () => { clearTimeout(tm); tm = setTimeout(() => { const pos = inp.selectionStart; pickSets(inp.value); const n = document.querySelector("[data-sq]"); n?.focus(); try { n?.setSelectionRange(pos, pos); } catch { /* search */ } }, 200); });
  if (text) { inp.focus(); }
}

// ---------- "New log" (sessionstart.open_wizard, in the panel – no dialog; the game is chosen at the top) ----------
const NEW_KINDS = [["cards", () => tr("Scan cards"), () => tr("All cards in one list – value, count and biggest hit, no packs.")],
                   ["packs", () => tr("Opening boosters"), () => t("p_h_packs")],
                   ["purchase", () => t("p_k_purchase"), () => t("p_h_purchase")],
                   ["trade", () => t("p_k_trade"), () => t("p_h_trade")],
                   ["ticket", () => tr("Trade ticket"), () => t("p_h_ticket")]];
let newSt = null;
export async function newLog() {
  const types = (await packTypes()).filter(x => !PT.SINGLES.includes(x.key));
  const info = Sess.figures()?.info || {};
  newSt = newSt || { kind: "cards", pack: info.pack_type && !PT.SINGLES.includes(info.pack_type) ? info.pack_type : PT.DEFAULT,
                     planned: 0, paid: 0, title: "" };
  const st = newSt;
  if (st.kind === "ticket" && !hooks.friends?.()) st.kind = "cards";   // tickets only in Full Orbit (Web-B)
  if (!types.some(x => x.key === st.pack)) st.pack = types[0]?.key || PT.DEFAULT;
  const kind = NEW_KINDS.find(k => k[0] === st.kind);
  let body = `<div class="psec">${esc(tr("What are you doing?"))}</div><div class="chips" data-nkind>` +
    NEW_KINDS.filter(([k]) => k !== "ticket" || hooks.friends?.()).map(([k, label]) => pill(label(), st.kind === k, `data-k="${k}"`)).join("") + `</div>` +
    `<p class="pnote">${esc(kind[2]())}</p>`;
  if (st.kind === "packs") body += `<div class="psec">${esc(tr("Pack type"))}</div><div class="chips" data-npack>` +
    types.map(x => pill(packTypeName(x.name), st.pack === x.key, `data-k="${esc(x.key)}"`)).join("") + `</div>` +
    `<label class="prow2"><span>${esc(tr("Planned packs"))}</span><input class="search num" data-nplanned inputmode="numeric" value="${st.planned || ""}" placeholder="0"></label>`;
  if (st.kind === "packs" || st.kind === "purchase") body += `<label class="prow2"><span>${esc(tr("Paid"))}</span>` +
    `<input class="search num" data-npaid inputmode="decimal" value="${st.paid || ""}" placeholder="0"></label>`;
  if (st.kind !== "ticket") body += `<label class="prow2"><span>${esc(tr("Title (optional)"))}</span>` +
    `<input class="search" data-ntitle maxlength="80" value="${esc(st.title)}" placeholder="${esc(tr("e.g. local shop"))}"></label>`;
  const el = open("new", {
    title: tr("New log"), body,
    keys: st.kind === "ticket" ? `<button class="key wide on" data-ncam>${esc(tr("Scan trade ticket"))}</button>` +
                                 `<button class="key wide" data-nticket>${esc(tr("Load image …"))}</button>`
      : `<button class="key wide on" data-nstart>${esc(tr("Start log"))}</button>`,
  });
  const num = v => { const n = Number(String(v).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(n) && n > 0 ? n : 0; };
  wireChips(el, "[data-nkind]", k => { st.kind = k; newLog(); });
  wireChips(el, "[data-npack]", k => { st.pack = k; });
  el.querySelector("[data-nplanned]")?.addEventListener("change", e => { st.planned = Math.trunc(num(e.target.value)); });
  el.querySelector("[data-npaid]")?.addEventListener("change", e => { st.paid = Math.round(num(e.target.value) * 100) / 100; });
  el.querySelector("[data-ntitle]")?.addEventListener("change", e => { st.title = e.target.value.trim(); });
  el.querySelector("[data-nticket]")?.addEventListener("click", () => { close(); newSt = null; hooks.go?.("#/orbit"); });   // offers: the Orbit page (29.11.2026)
  el.querySelector("[data-ncam]")?.addEventListener("click", () => { close(); newSt = null; hooks.ticket?.(); });
  el.querySelector("[data-nstart]")?.addEventListener("click", async () => {
    for (const i of el.querySelectorAll("input")) i.dispatchEvent(new Event("change"));   // a value still being typed
    await Sess.startLog({ kind: st.kind, packType: st.pack, planned: st.planned, paid: st.paid, title: st.title });
    newSt = null;
    close();
    hooks.changed();
  });
}

// the ticket mode (the desktop's start_ticket): the camera looks for a trade ticket instead of cards – no frame (the
// decoder finds it anywhere), the status bar says it's looking; Cancel (or leaving the page) ends it. -> the panel
// with a line for messages ([data-tkmsg]) and a place for the booking ([data-tkbook])
export function ticketScan(onCancel) {
  // one way out, as on the desktop: "Cancel" (no ✕ – lead 05.11.); the booking brings its own Cancel / Book trade
  const el = open("ticket", { title: tr("Scan trade ticket"), body: `<p class="pnote" data-tkmsg></p><div data-tkbook></div>`,
                               keys: `<button class="key wide" data-tkcancel>${esc(tr("Cancel"))}</button>`, closeKey: false });
  onClosed = onCancel;
  el.querySelector("[data-tkcancel]").addEventListener("click", () => close());
  return el;
}

// the Logs page's "New log …": the scan screen opens it when it comes up
let newAsked = false;
export const askNewLog = () => { newAsked = true; };
// "Last log" (app.ask_continue_session): once per start of the app, when a log with cards is still open – inline
let lastAsked = false;
export function scanShown() {
  if (newAsked) { newAsked = false; if (Sess.total()) lastLog(); else newLog(); return; }
  if (lastAsked) return;
  lastAsked = true;
  if (Sess.total()) lastLog(false);
}
function lastLog() {
  const f = Sess.figures(), s = Sess.session();
  const d = new Date(s.started * 1000), p = n => String(n).padStart(2, "0");
  const when = `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  const el = open("last", {
    title: tr("Last log"),
    body: `<p class="pnote">${esc(t("p_last", { when, packs: s.toDict().stats.packs, total: cash(f.total) || "–" }))}</p>`,   // st["packs"] as the desktop
    keys: `<button class="key wide" data-lnew>${esc(tr("Start new log"))}</button><button class="key wide on" data-lcont>${esc(tr("Continue"))}</button>`,
  });
  el.querySelector("[data-lcont]").addEventListener("click", () => close());
  el.querySelector("[data-lnew]").addEventListener("click", async () => { await endLog(); newLog(); });
}

// the sentence before ending a trade log with cards given away (also for the Logs page's question)
export function tradeEndText() {
  const n = Sess.trade() ? Sess.outs() : 0;
  if (!n) return "";
  const who = Sess.partner() || t("p_trade_who");
  return n === 1 ? t("p_trade_end1", { who }) : t("p_trade_end", { n, who });
}

// "End" (the scan screen's key, the list's, the log settings'): the desktop's "End scan" – right away, no question; the
// cards into the library as the settings say (collection_auto, on by default); a toast with Undo and Open
// Orbit Core: no € on the scan screen (legal 03.11.)
const cash = v => hooks.priced?.() === false ? "" : eur(v);

export async function endLog(sure = false) {
  const say = tradeEndText();
  if (say && !sure) {
    const el = open("endtrade", { title: t("p_end_log"), body: `<p class="pnote pwarn">${esc(say)}</p>`,
      keys: `<button class="key wide" data-tno>${esc(tr("Cancel"))}</button><button class="key wide on" data-tyes>${esc(tr("Confirm"))}</button>` });
    el.querySelector("[data-tno]").addEventListener("click", () => close());
    el.querySelector("[data-tyes]").addEventListener("click", () => { close(); endLog(true); });
    return;
  }
  const r = await Sess.endNow(Sess.autoName(), await hooks.collectionAuto());
  hooks.forget();
  hooks.changed();
  if (!r) { toast(t("p_nothing")); return; }
  dispatchEvent(new Event("bc-syncevent"));   // a log ended: the other devices see it now (logic/pollrun.js, lead 07.11.)
  const keep = s => String(s).replace(/ /g, " ");   // "4 Karten", "4,55 €" never split over two lines
  const cards = keep(r.cards === 1 ? t("p_card1") : t("p_cards", { n: r.cards }));
  const text = hooks.priced?.() === false ? t("p_saved_np", { name: r.name, cards }) : t("p_saved", { name: r.name, cards, value: keep(cash(r.total)) });
  // cards given away are booked out: no Undo (app.new_session: undoable only without "out")
  if (r.given) toast(text, { label: t("p_open"), run: () => hooks.openLog(r.sid) });
  else toast(text, { label: t("p_undo"), run: async () => { if (await Sess.reopen(r.sid)) hooks.changed(); } },
             { label: t("p_open"), run: () => hooks.openLog(r.sid) });
}
