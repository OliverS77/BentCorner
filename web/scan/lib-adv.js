// Bent°Corner Scan – the library's advanced search and its filter chips, made for the phone. The state and every rule
// are the desktop's (logic/advsearch.js = ui/searchbox.py); this file only draws them:
// - the sheet "Advanced search (n)" (the desktop's AdvSearch.qml / SectionCard.qml as one column: heading + on/off +
//   "Reset" per section, divider below; no veil darkening),
// - the chips of the active filters under the tools row (searchbox.refresh_chips): "Title: value value"; a tap on a value
//   takes it out, a tap on the title switches the group off – the chip stays grey with ↺ for 2.5 s, a tap brings it back
//   (the desktop's undo hold); "Clear all filters" likewise.
// Texts: the desktop's English words through tr() (i18n/shared.txt → shared.js); compound chip texts ("Sets (OR)",
// "Mana value ≥ 2", "without Name") are translated part by part (trx), like locales/de.py's RULES.
// Several owners (scanner's deck editor next to the library, lead 02.11.): each hands over its own `owner` – {game(),
// state(), set(state), query(), setQuery(text), cards(), mode?(), extraChips?(), tailChips?(), chipsEl} – and keeps the
// state itself
// (Adv.empty(game, "library" | "deck")). Undo, "Clear all filters", the double tap and the text field live per owner;
// the sheet is one element (only one sheet is open at a time) and shows the sections of state().kind.
//     openAdv(owner)   the sheet for this owner        drawChips(owner)   its chips into owner.chipsEl
//     resetUndo(owner) its undo gone (game switch)     initAdv(owner)     the library (lib.js) – the default owner
import { t, tr, esc, addShared, getLang } from "./i18n.js";
import shared from "./i18n/shared.js";
import * as Adv from "./logic/advsearch.js";
import { whenClosed, spot, closeSheet } from "./ui.js";
import { packNoteHtml } from "./packnote.js";

addShared(shared);

const $ = id => document.getElementById(id);
const UNDO_MS = 2500;      // searchbox.UNDO_HOLD
const FADE_MS = 450;       // the grey chip fades out
const DOUBLE_MS = 380;     // a second tap on the same value this quickly = the desktop's double click (solo)
// the Display options per library mode, like the desktop (librarycore.update_mode_widgets): languages, foil, own language
// and alt-arts only for the own cards; "missing only" and "dim missing" only for "All cards"; "Alt-arts" is "alt-arts only"
const OPT_MODE = { langs: ["mine", "alt"], foil: ["mine", "alt"], ownLang: ["mine", "alt"], altOnly: ["mine"],
                   missing: ["all"], markOwned: ["all"] };
const optShown = key => !OPT_MODE[key] || OPT_MODE[key].includes(api?.mode?.() || "mine");

let api = null;            // the owner being drawn or changed right now (see the head of this file)
let libOwner = null;       // the library's (initAdv) – the default when no owner is given
let sheetOwner = null;     // whose state the sheet shows
let game = "mtg";

// the owner's own little state: its undo, "Clear all filters", the chips as drawn, the double tap, the text field
function bag(o) {
  if (!o._adv) {
    o._adv = { undos: [], cleared: null, drawn: [], lastTap: null, textField: "oracle", textNeg: false };
    o.chipsEl?.addEventListener("click", e => as(o, () => onChipTap(e)));
  }
  return o._adv;
}
const B = () => bag(api);
// run fn for owner o (timers and taps come back later – the owner then is the one they belong to)
function as(o, fn) {
  const prev = api;
  api = o;
  try { return fn(); } finally { api = prev; }
}
const ownerOf = o => (o && typeof o.state === "function" ? o : libOwner);

// ---------- words ----------
// de.py's word means something else for these (the legal notice, the light theme, the power)
const OVERRIDE = { Legal: () => t("adv_g_Legal"), Light: g => (g === "yugioh" ? t("adv_g_Light") : null),
                   Power: g => (g === "mtg" ? t("adv_g_Power") : null) };
export function word(s) {
  if (s == null) return "";
  return OVERRIDE[s]?.(game) ?? tr(s);
}
const MODE_WORDS = ["includes", "exactly", "at most"];
const rangeLabels = () => (Adv.GAME_DESC[game]?.ranges || []).map(r => r[1].replace(" (€)", "")).sort((a, b) => b.length - a.length);
// a chip title or value of advsearch.chips() in the page's language
export function trx(s) {
  if (s == null) return "";
  s = String(s);
  let m;
  if ((m = s.match(/^(.*) \((AND|OR)\)$/))) return `${trx(m[1])} (${word(m[2])})`;
  if ((m = s.match(/^≠ (.*)$/))) return `≠ ${word(m[1])}`;
  if ((m = s.match(/^without (.*)$/))) return word("without ") + word(m[1]);
  if ((m = s.match(/^(.*) – Complete bundle \((\d+)\)$/))) return `${m[1]} – ${word("Complete bundle")} (${m[2]})`;
  if (s === "Owned > 4×") return word(s);
  if ((m = s.match(/^Owned (.*)$/))) return `${word("Owned")} ${m[1]}`;
  for (const w of MODE_WORDS) if (s.endsWith(" " + w)) return `${trx(s.slice(0, -w.length - 1))} ${word(w)}`;
  for (const l of rangeLabels()) if (s.startsWith(l + " ")) return word(l) + s.slice(l.length);
  return word(s);
}
const baseTitle = s => (s == null ? null : String(s).replace(/ \((AND|OR)\)$/, ""));

// ---------- the pack's vocabulary: sets (newest first), subtypes and keywords with how often they occur ----------
// (carddb.all_sets / carddb.vocabulary: subtypes = the type line after "—", keywords = the keyword list)
let vocabMemo = null;
export function vocab() {
  const cards = api?.cards?.(), pack = cards?.pack;
  if (!pack) return { sets: [], sub: [], kw: [], none: true };
  const key = `${game}|${cards.size}`;
  if (vocabMemo?.[0] === key) return vocabMemo[1];
  const sets = Object.entries(pack.sets || {}).map(([code, v]) => ({ code: code.toLowerCase(), name: String(v?.[0] || ""), released: String(v?.[1] || "") }))
    .sort((a, b) => b.released.localeCompare(a.released) || a.code.localeCompare(b.code));
  const subs = new Map(), kws = new Map(), O = pack.oracle || {};
  for (const line of O.type_line || []) {
    for (const part of String(line || "").split("//")) {
      if (!part.includes("—")) continue;
      const tail = part.split("—").slice(1).join("—");
      for (const x of tail.split(/\s+/)) if (x && x !== "—" && x !== "·") subs.set(x, (subs.get(x) || 0) + 1);
    }
  }
  for (const k of O.keywords || []) for (const x of String(k || "").split(", ")) if (x) kws.set(x, (kws.get(x) || 0) + 1);
  const order = m => [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const out = { sets, sub: order(subs), kw: order(kws) };
  vocabMemo = [key, out];
  return out;
}

// set search (cards/library.rank_sets, without families: the web pack has no parent sets): the exact code or name first,
// then codes starting with it, then names whose words start with the typed words, then names containing it – newest first
function setSuggest(text) {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const words = q.split(/\s+/), hits = [];
  for (const s of vocab().sets) {
    const name = s.name.toLowerCase(), nw = name.split(/[^\p{L}\p{N}']+/u);
    const g = s.code === q || name === q ? 0 : s.code.startsWith(q) ? 1 : words.every(w => nw.some(x => x.startsWith(w))) ? 2 : name.includes(q) ? 3 : -1;
    if (g >= 0) hits.push([g, s]);
  }
  return hits.sort((a, b) => a[0] - b[0]).slice(0, 8).map(h => h[1]);
}
// qadvsearch.listSuggest: contains the text, those starting with it first, then the most frequent
function listSuggest(key, text) {
  const q = text.trim().replace(/^-/, "").trim().toLowerCase();
  if (!q) return [];
  return vocab()[key].filter(([n]) => n.toLowerCase().includes(q))
    .sort((a, b) => (a[0].toLowerCase().startsWith(q) ? 0 : 1) - (b[0].toLowerCase().startsWith(q) ? 0 : 1) || b[1] - a[1]).slice(0, 12);
}

// ---------- the chips (searchbox.refresh_chips) ----------
// per owner (bag): undos [{title, base, texts, group, gpos, pos, restore, fading}], cleared ("Clear all filters" just now:
// {groups, restore, fading}), drawn (the groups as drawn, for the taps)

const withSection = (cur, prev, key) => {   // the state with one section as it was before
  const s = JSON.parse(JSON.stringify(cur));
  s.sections[key] = JSON.parse(JSON.stringify(prev.sections[key]));
  return s;
};
// the text a chip value shows (foil "none" is the desktop's "kein", not de.py's "keins")
const valueText = v => (v.shown != null ? v.shown : v.op?.sec === "opts" && v.op.op === "foil" && v.text === "none" ? t("adv_foil_none") : trx(v.text));

export function resetUndo(owner) { as(ownerOf(owner), () => { B().undos = []; B().cleared = null; }); }

export function drawChips(owner) {
  const o = ownerOf(owner);
  if (o) as(o, drawChipsNow);
}
// the page's own chips (List, Group by): {title, values: [{shown, take}], offTake, grey} – take() changes, returns the
// undo; grey: shown, but nothing to tap (the grouping is switched off – the desktop's GroupChips)
function ownChips(list, tail) {
  return list.map(x => ({ title: x.title, ext: true, tail, grey: !!x.grey, off: x.offTake && !x.grey ? { op: "ext", take: x.offTake } : null,
                          values: x.values.map(v => (x.grey ? { shown: v.shown, grey: true } : { shown: v.shown, op: { op: "ext", take: v.take } })) }));
}
function drawChipsNow() {
  const el = api.chipsEl;
  if (!el) return;
  bag(api);
  game = api.game();
  const s = api.state();
  let out = [];
  // tailChips (Group by): always the last chips of the row – after "Clear all filters" and after every ↺ (Oliver 05.11.,
  // like the desktop: no longer anywhere else); they stay while "Clear all filters" holds its ↺ (it doesn't touch them)
  const tail = ownChips(api.tailChips?.() || [], true);
  if (B().cleared) {
    out = B().cleared.groups.map(g => ({ title: g.title, shownTitle: g.shownTitle, grey: true, fading: B().cleared.fading,
                                     values: g.texts.map(x => ({ shown: x, grey: true })) }));
    out.push({ title: null, clear: true, fading: B().cleared.fading, values: [{ shown: word("Clear all filters"), undo: B().cleared }] });
    out.push(...tail);
  } else if (s) {
    // a Display option the mode doesn't use has no chip (its key isn't in the sheet either)
    const plan = Adv.chips(s, game, api.query(), { sets: vocab().sets })
      .filter(g => g.kind !== "group" || g.off?.sec !== "opts" || optShown(g.off.op === "langsReset" ? "langs" : g.off.op === "foil" ? "foil" : g.off.op));
    out = plan.filter(g => g.kind === "group").map(g => ({ title: g.title, off: g.off, values: g.values.map(v => ({ text: v.text, op: v.op })) }));
    out.push(...ownChips(api.extraChips?.() || [], false));
    for (const u of B().undos) {
      const into = u.tail ? tail : out;   // a Group by ↺ stays in the tail
      if (u.group) {
        into.splice(Math.min(u.gpos, into.length), 0, { title: u.title, shownTitle: u.shownTitle, grey: true, undoAll: u, fading: u.fading,
                                                        tail: u.tail, values: u.texts.map(x => ({ shown: x, grey: true })) });
        continue;
      }
      const g = u.base !== null && into.find(x => !x.grey && baseTitle(x.title) === u.base);
      const v = { shown: u.texts[0], undo: u, fading: u.fading };
      if (g) g.values.splice(Math.min(u.pos, g.values.length), 0, v);
      else into.splice(Math.min(u.gpos, into.length), 0, { title: u.title, shownTitle: u.shownTitle, grey: true, values: [v],
                                                           tail: u.tail, fading: u.fading && true });
    }
    if (plan.some(g => g.kind === "clear")) out.push({ title: null, clear: true, values: [{ shown: word("Clear all filters"), op: { op: "clearAll" } }] });
    out.push(...tail);
  }
  B().drawn = out;
  el.hidden = !out.length;
  el.innerHTML = out.map((g, gi) => {
    const title = g.shownTitle ?? (g.title != null ? trx(g.title) : null);
    const head = title == null ? "" : g.undoAll
      ? `<button type="button" class="ft undo" data-g="${gi}">↺ ${esc(title)}</button>`
      : `<button type="button" class="ft" data-g="${gi}"${g.off && !g.grey ? "" : " disabled"}>${esc(title)}</button>`;
    const vals = g.values.map((v, vi) => {
      const cls = ["fv", v.undo ? "undo" : "", v.grey && !v.undo ? "grey" : "", v.fading ? "fade" : ""].filter(Boolean).join(" ");
      return `<button type="button" class="${cls}" data-g="${gi}" data-v="${vi}"${!v.undo && !v.op ? " disabled" : ""}>${v.undo ? "↺ " : ""}${esc(valueText(v))}</button>`;
    }).join("");
    return `<span class="fg${g.grey ? " grey" : ""}${g.clear ? " fclear" : ""}${g.fading ? " fade" : ""}">${head}${vals}</span>`;
  }).join("");
}

function onChipTap(e) {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const gi = +b.dataset.g, g = B().drawn[gi];
  if (!g) return;
  if (b.dataset.v == null) {   // the title: the whole group off (or its ↺)
    if (g.undoAll) return undo(g.undoAll);
    if (g.off) return take(g, gi, null, g.off);
    return;
  }
  const vi = +b.dataset.v, v = g.values[vi];
  if (v.undo) return v.undo === B().cleared ? undoClear() : undo(v.undo);
  if (!v.op) return;
  if (v.op.op === "clearAll") return clearWithUndo();
  take(g, gi, vi, v.op);
}

// a value (vi) or the whole group (vi = null) out – with ↺ for a moment
function take(g, gi, vi, op) {
  const prev = api.state(), prevQuery = api.query(), sec = op.sec;
  const shownTitle = g.title != null ? trx(g.title) : null;
  // gpos: the place in the row – for the tail (Group by) its place within the tail
  const gpos = g.tail ? gi - B().drawn.findIndex(x => x.tail) : gi;
  const u = { title: g.title, shownTitle, base: baseTitle(g.title), group: vi === null, gpos, pos: vi ?? 0, tail: !!g.tail,
              texts: vi === null ? g.values.map(valueText) : [valueText(g.values[vi])],
              restore: sec === "search" ? () => api.setQuery(prevQuery) : () => api.set(withSection(api.state(), prev, sec)) };
  if (op.op === "ext") u.restore = op.take();
  else if (sec === "search") api.setQuery("");
  else api.set(Adv.apply(prev, op));
  B().undos.push(u);
  hold(u, () => { B().undos = B().undos.filter(x => x !== u); });
  drawChipsNow();
}
function hold(u, gone) {
  const o = api;
  setTimeout(() => as(o, () => {
    if (!isLive(u)) return;
    u.fading = true;
    drawChipsNow();
    setTimeout(() => as(o, () => { if (isLive(u)) { gone(); drawChipsNow(); } }), FADE_MS);
  }), UNDO_MS);
}
const isLive = u => B().undos.includes(u) || B().cleared === u;
function undo(u) {
  B().undos = B().undos.filter(x => x !== u);
  u.restore();
  drawChipsNow();
}
function clearWithUndo() {
  const snap = api.state();
  const groups = B().drawn.filter(g => !g.clear && !g.grey && !g.ext).map(g => ({ title: g.title, shownTitle: g.title != null ? trx(g.title) : null, texts: g.values.map(valueText) }));
  B().undos = [];
  B().cleared = { groups, restore: () => api.set(snap) };
  api.set(Adv.clearAll(snap));
  const c = B().cleared;
  hold(c, () => { if (B().cleared === c) B().cleared = null; });
  drawChipsNow();
  // its ↺ stays under the thumb (the last chip of the row but for Group by)
  api.chipsEl?.querySelector(".fclear")?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
}
function undoClear() {
  const c = B().cleared;
  B().cleared = null;
  c?.restore();
  drawChipsNow();
}

// ---------- the sheet ----------
let sheetEl = null, open = false, unspotAdv = null;
// per owner (bag): lastTap ({key, v, t, before}: the double tap), textField, textNeg

function ensureSheet() {
  if (sheetEl) return sheetEl;
  sheetEl = document.createElement("div");
  sheetEl.className = "sheet adv";
  sheetEl.id = "lib-adv";
  sheetEl.hidden = true;
  sheetEl.innerHTML = `<div class="grab" role="button" tabindex="0"></div><h2 id="adv-h"></h2><div class="advbody" id="adv-body"></div>`;
  $("veil").before(sheetEl);
  for (const [ev, fn] of [["click", onSheetTap], ["input", onSheetInput], ["keydown", onSheetKey], ["change", onSheetChange]])
    sheetEl.addEventListener(ev, e => { if (sheetOwner) as(sheetOwner, () => fn(e)); });
  return sheetEl;
}

export function openAdv(owner) {
  const o = ownerOf(owner);
  if (!o?.state()) return;
  sheetOwner = o;
  as(o, () => {
    game = api.game();
    ensureSheet();
    unfolded.clear();
    for (const k of filtering()) unfolded.add(k);   // what filters now is open, the rest folded
    renderSheet();
  });
  // the library's sheet comes from the top, right under the row with the search field, and stays its full size down to
  // the nav, scrolling inside (Oliver 17.11. + 29.11.2026); the handle then sits at its bottom edge. Other owners (the
  // deck editor): from below as before.
  // a drop-down of its own key (Oliver 29.11.): it opens under the row of "Advanced search (n)", which stays in view with
  // its arrow turned and is the sheet's heading then
  const top = o === libOwner, row = top ? $("lib-adv-b")?.closest(".lstrip") : null;
  const r = row?.offsetParent && !$("lib-adv-b").hidden ? row.getBoundingClientRect() : null;
  sheetEl.classList.toggle("fromtop", !!r);
  if (r) sheetEl.style.setProperty("--advtop", Math.round(r.bottom) + "px");
  const grab = sheetEl.querySelector(".grab");
  if (r) sheetEl.append(grab); else sheetEl.prepend(grab);
  (o.openSheet || libOwner?.openSheet)?.("lib-adv");
  if (r) $("lib-adv-b")?.setAttribute("aria-expanded", "true");   // its arrow turns (a drop-down, Oliver 29.11.)
  // the rest of the screen dims, but not its key (Oliver 29.11.: like the other drop-downs); a tap there closes
  unspotAdv?.(); unspotAdv = r ? spot($("lib-adv-b"), () => closeSheet()) : null;
  $("veil").classList.add("clear");   // no darkening behind this sheet (the list below stays readable)
  open = true;
  $("adv-body").scrollTop = 0;
}

// the order on the phone (Oliver 29.11.2026, "weird"): what one looks for most first – the card itself (type, colors,
// set, values, text), then the finer lists, then the collection side; "Display" (languages, foil, own cards …) last.
// Only the order – the sections and their rules are the desktop's (Adv.sections puts the rest after these).
const ORDER = ["types", "colors", "sets", "range", "text", "sub", "kw", "rarity", "super", "format", "reg", "count", "opts"];
function sectionsNow() {
  const v = vocab();
  return Adv.sections(game, { kind: api.state().kind || "library", order: ORDER, vocab: { sets: v.sets, sub: v.sub, kw: v.kw } }).filter(s => !s.hidden);
}
function heading() {
  const n = Adv.activeCount(api.state(), game);
  $("adv-h").textContent = word("Advanced search") + (n ? ` (${n})` : "");
}
function renderSheet() {
  heading();
  const note = vocab().none ? packNoteHtml("adv_nopack", " advnote") : "";   // ⑧: with why and „Load card data“
  // the library's "?" (the search field's syntax) – one folded line at the top, open stays open while sections redraw
  const h = api.help?.(), was = !!$("adv-body").querySelector(".advhelp[open]");
  const help = h ? `<details class="rs-fold advhelp"${was ? " open" : ""}><summary><b aria-hidden="true">?</b> ${esc(h.title)}</summary>${h.html}</details>` : "";
  $("adv-body").innerHTML = note + help + sectionsNow().map(sec => `<section class="as" data-k="${sec.key}">${sectionHtml(sec)}</section>`).join("");
  for (const el of $("adv-body").querySelectorAll(".as")) el.classList.toggle("off", isOff(el.dataset.k));
}
const isOff = key => key !== "opts" && !api.state().sections[key].on;
function rerender(key) {
  heading();
  const el = sheetEl?.querySelector(`.as[data-k="${key}"]`);
  if (!el) return;
  const role = document.activeElement && el.contains(document.activeElement) ? document.activeElement.dataset.role : null;
  el.innerHTML = sectionHtml(sectionsNow().find(s => s.key === key));
  el.classList.toggle("off", isOff(key));
  // a change can light or put out other sections' lamps too (e.g. "Clear all"): their headings follow
  const lit = filtering();
  for (const o of sheetEl?.querySelectorAll(".as") || []) {
    if (o === el) continue;
    const on = lit.has(o.dataset.k);
    o.querySelector(".ast")?.classList.toggle("on", on);
    o.querySelector(".ast .lamp")?.classList.toggle("on", on);
    const r = o.querySelector(".asr"); if (r) r.disabled = !on;
  }
  if (role) el.querySelector(`[data-role="${role}"]`)?.focus();
}

const seg = (act, items, cur) => `<div class="seg" data-act="${act}">${items.map(([v, l]) =>
  `<button type="button" data-v="${esc(v)}"${String(v) === String(cur) ? ' class="on"' : ""}>${esc(l)}</button>`).join("")}</div>`;
const segOf = (act, modes, cur) => seg(act, modes.map(m => [m.value, word(m.label)]), cur);
const num = v => (v == null ? "" : getLang() === "de" ? String(v).replace(".", ",") : String(v));

// Oliver 29.11.2026 ("das erschlägt mich"): every section folds like an accordion – a tap on its heading opens or closes
// it, nothing is switched on or off there any more. The lamp only SHOWS whether the section filters right now (it has a
// chip under the tools row); choosing something inside switches the section on by itself (advsearch touch), "Reset"
// clears it. Open on opening the sheet: the sections that filter; the rest folded.
const unfolded = new Set();
function filtering() {   // the sections with a chip – the same groups the row under the tools shows
  try { return new Set(Adv.chips(api.state(), game, "", { sets: vocab().sets }).filter(g => g.kind === "group").map(g => g.off?.sec).filter(Boolean)); }
  catch (e) { return new Set(); }
}
function sectionHtml(sec) {
  const S = api.state().sections[sec.key], lit = filtering().has(sec.key), open = unfolded.has(sec.key);
  const head = `<div class="ash"><button type="button" class="ast${lit ? " on" : ""}" data-act="fold" aria-expanded="${open}">` +
    `<span class="lamp${lit ? " on" : ""}"></span><span class="asn">${esc(word(sec.title))}</span><i class="asch" aria-hidden="true"></i></button>` +
    `<button type="button" class="asr" data-act="reset"${lit ? "" : " disabled"}>${esc(word("Reset"))}</button></div>`;
  return head + `<div class="asf${open ? " open" : ""}"><div class="asi"><div class="asb">${bodyHtml(sec, S)}</div></div></div>`;
}

function bodyHtml(sec, S) {
  switch (sec.kind) {
    case "type": case "format":   // every value on (bright) or off (dim, struck through); double tap = only this one
      return `<div class="pills${sec.columns > 1 ? " cols" : ""}">${sec.items.map(it => {
        const st = S.boxes[it.value] ?? 1;
        return `<button type="button" class="pill ${st === 2 ? "b2" : "b1"}" data-act="box" data-v="${esc(it.value)}" aria-pressed="${st !== 2}">${esc(word(it.label))}</button>`;
      }).join("")}</div>`;
    case "colors": {
      const dots = game === "mtg";   // Magic: the letters as round keys (W U B R G C M), the others by name
      const keys = sec.items.map(it => {
        const on = S.colors.includes(it.value);
        const name = it.name.startsWith("Color ") ? `${word("Color")} ${it.value}` : word(it.name);
        return dots ? `<button type="button" class="dot${on ? " on" : ""}" data-act="color" data-v="${esc(it.value)}" aria-pressed="${on}" aria-label="${esc(name)}">${esc(it.value)}</button>`
                    : `<button type="button" class="pill${on ? " on" : ""}" data-act="color" data-v="${esc(it.value)}" aria-pressed="${on}">${esc(name)}</button>`;
      }).join("");
      const hint = game === "mtg" ? `<p class="hint">${esc(t("adv_color_hint"))}</p>` : "";
      return `<div class="pills">${keys}</div>${segOf("mode", sec.modes, S.mode)}${hint}`;
    }
    case "sets": {
      const names = Object.fromEntries(vocab().sets.map(s => [s.code, s.name]));
      const chosen = S.codes.map(c => `<button type="button" class="pill on" data-act="setdel" data-v="${esc(c)}" title="${esc(names[c] || "")}">${esc(c.toUpperCase())} <i>×</i></button>`).join("");
      return `<input class="search" data-role="setq" type="search" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(word("+ Search set (name or code) …"))}">` +
        `<div class="sug" data-role="setsug"></div>` +
        seg("mode", [["or", word("OR")], ["and", word("AND")]], S.mode) +
        (chosen ? `<div class="pills">${chosen}</div>` : `<p class="hint">${esc(word("nothing selected yet"))}</p>`);
    }
    case "list": {
      const tags = S.states.map(([n, st]) => `<span class="tag${st === 2 ? " b2" : ""}"><button type="button" data-act="listtog" data-v="${esc(n)}">${st === 2 ? "≠ " : ""}${esc(n)}</button>` +
        `<button type="button" class="x" data-act="listdel" data-v="${esc(n)}" aria-label="${esc(word("Reset"))}">×</button></span>`).join("");
      return `<input class="search" data-role="listq" type="search" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(word(sec.placeholder || ""))}">` +
        `<div class="sug" data-role="listsug"></div>` +
        (tags ? `<div class="pills">${tags}</div>` : `<p class="hint">${esc(word("nothing selected yet"))}</p>`) + segOf("mode", sec.modes, S.mode);
    }
    case "range":
      return `<div class="rng">${sec.items.map(it => {
        const [lo, hi] = S.ranges[it.value] || [null, null];
        return `<div class="rrow"><span>${esc(word(it.label))}</span>` +
          `<input type="text" inputmode="decimal" data-role="lo-${esc(it.value)}" data-k="${esc(it.value)}" data-end="lo" value="${esc(num(lo))}" placeholder="${esc(t("adv_min"))}" aria-label="${esc(word(it.label))} ${esc(t("adv_min"))}">` +
          `<span class="dash">–</span>` +
          `<input type="text" inputmode="decimal" data-role="hi-${esc(it.value)}" data-k="${esc(it.value)}" data-end="hi" value="${esc(num(hi))}" placeholder="${esc(t("adv_max"))}" aria-label="${esc(word(it.label))} ${esc(t("adv_max"))}"></div>`;
      }).join("")}</div>`;
    case "count":
      return seg("count", sec.labels.map((l, i) => [i + 1, l]), S.n) + segOf("mode", sec.modes, S.mode);
    case "text": {
      if (!sec.items.some(f => f.value === B().textField)) B().textField = sec.items[0].value;
      const fields = sec.items.map(f => `<button type="button" class="pill${f.value === B().textField ? " on" : ""}" data-act="field" data-v="${esc(f.value)}">${esc(word(f.label))}</button>`).join("");
      const labels = Object.fromEntries(sec.items.map(f => [f.value, word(f.label)]));
      const have = S.texts.map(([f, x, neg], i) => `<button type="button" class="pill on" data-act="textdel" data-v="${i}">${esc((neg ? word("without ") : "") + (labels[f] || f))}: „${esc(x)}“ <i>×</i></button>`).join("");
      return `<div class="pills">${fields}</div>` +
        `<input class="search" data-role="textq" type="search" autocomplete="off" spellcheck="false" enterkeyhint="done" placeholder="${esc(word("Phrase, e.g. draw a card"))}">` +
        `<div class="trowl"><button type="button" class="pill${B().textNeg ? " on" : ""}" data-act="neg" aria-pressed="${B().textNeg}">${esc(word("does NOT contain"))}</button>` +
        `<button type="button" class="key add" data-act="textadd">${esc(word("+ Add"))}</button></div>` +
        (have ? `<div class="pills">${have}</div>` : "") +
        `<p class="hint">${esc(word("Each phrase becomes a chip. Several phrases must all match."))}</p>`;
    }
    case "options": {
      let h = "";
      for (const it of sec.items) {
        if (!optShown(it.key)) continue;
        if (it.kind === "langs") {
          h += `<p class="lbl">${esc(word("only cards in …"))}</p><div class="pills">${it.items.map(l => {
            const on = S.langs.includes(l.value);
            return `<button type="button" class="pill${on ? " on" : ""}" data-act="lang" data-v="${esc(l.value)}" aria-pressed="${on}" title="${esc(l.name)}">${esc(l.label)}</button>`;
          }).join("")}</div>` + seg("langMode", [["or", word("OR")], ["and", word("AND")]], S.langMode);
        } else if (it.kind === "foil") {
          h += `<div class="foilrow"><span class="lbl">${esc(word("Foil"))}</span>` +
            seg("foil", [["any", word("any")], ["only", word("only")], ["none", t("adv_foil_none")]], S.foil) + `</div>`;
        } else if (it.kind === "toggle") {
          const on = !!S[it.key];
          const inner = `<span class="lamp${on ? " on" : ""}"></span><span class="tl">${esc(word(it.label))}${it.tip ? `<small>${esc(word(it.tip))}</small>` : ""}</span>`;
          h += `<button type="button" class="trow${on ? " on" : ""}" data-act="tog" data-v="${esc(it.key)}" aria-pressed="${on}">${inner}</button>`;
        }
      }
      return h;
    }
  }
  return "";
}

// ---------- changes from the sheet ----------
function change(key, op) {
  api.set(Adv.apply(api.state(), { ...op, sec: key }));
  rerender(key);
}

function onSheetTap(e) {
  const b = e.target.closest("button");
  const el = b?.closest(".as");
  if (!b || !el) return;
  const key = el.dataset.k, S = api.state().sections[key];
  const sg = b.closest(".seg");
  const act = sg ? sg.dataset.act : b.dataset.act, v = b.dataset.v;
  switch (act) {
    case "on": return change(key, { op: "on", on: !S.on });
    case "fold": {   // only opens or closes – the state stays as it is
      const open = !unfolded.has(key);
      if (open) unfolded.add(key); else unfolded.delete(key);
      el.querySelector(".asf")?.classList.toggle("open", open);
      b.setAttribute("aria-expanded", String(open));
      return;
    }
    case "reset": return change(key, { op: "reset" });
    case "mode": return change(key, { op: "mode", mode: v });
    case "box": return boxTap(key, v);
    case "color": return colorTap(key, v);
    case "setadd": return change(key, { op: "add", codes: [v] });
    case "setdel": return change(key, { op: "set", code: v, on: false });
    case "listadd": return change(key, { op: "value", value: v, state: b.dataset.neg === "1" ? 2 : 1 });
    case "listtog": return change(key, { op: "value", value: v, state: (S.states.find(x => x[0] === v)?.[1] === 1) ? 2 : 1 });
    case "listdel": return change(key, { op: "value", value: v, state: 0 });
    case "count": return change(key, { op: "count", n: +v });
    case "field": B().textField = v; return rerender(key);
    case "neg": B().textNeg = !B().textNeg; return rerender(key);
    case "textadd": return textAdd(key, el);
    case "textdel": { const x = S.texts[+v]; if (x) change(key, { op: "remove", field: x[0], text: x[1], neg: !!x[2] }); return; }
    case "lang": return change(key, { op: "lang", code: v, on: !S.langs.includes(v) });
    case "langMode": return change(key, { op: "langMode", mode: v });
    case "foil": return change(key, { op: "foil", mode: v });
    case "tog": return change(key, { op: v, on: !S[v] });
  }
}

// TypeSection: a tap switches the value on/off; a second tap right after = the desktop's double click: only this value
// (again on the only one: all except it – Tri.prev = its state before the first tap)
function boxTap(key, v) {
  const now = Date.now(), before = api.state();
  if (B().lastTap?.key === key && B().lastTap.v === v && now - B().lastTap.t < DOUBLE_MS) {
    const base = B().lastTap.before, prev = base.sections[key].boxes[v] ?? 1;
    B().lastTap = null;
    api.set(Adv.apply(base, { sec: key, op: "solo", value: v, cycle: true, prev }));
    return rerender(key);
  }
  B().lastTap = { key, v, t: now, before };
  change(key, { op: "toggle", value: v });
}
// ColorSection: a tap = this color on/off; double tap = exactly this one, again = without it (all others, at most)
function colorTap(key, code) {
  const now = Date.now(), before = api.state();
  if (B().lastTap?.key === key && B().lastTap.v === code && now - B().lastTap.t < DOUBLE_MS) {
    const base = B().lastTap.before, C = base.sections.colors;
    B().lastTap = null;
    const all = Adv.GAME_DESC[game].colors.map(c => c[0]).filter(c => c !== "M");
    const op = C.colors === code && C.mode === "exact" ? { op: "colors", colors: all.filter(c => c !== code).join(""), mode: "atmost" }
                                                       : { op: "colors", colors: code, mode: "exact" };
    api.set(Adv.apply(base, { ...op, sec: key }));
    return rerender(key);
  }
  B().lastTap = { key, v: code, t: now, before };
  change(key, { op: "color", code, on: !before.sections.colors.colors.includes(code) });
}
function textAdd(key, el) {
  const inp = el.querySelector('[data-role="textq"]'), x = inp?.value.trim();
  if (!x) return;
  change(key, { op: "add", field: B().textField, text: x, neg: B().textNeg });
  const again = sheetEl.querySelector(`.as[data-k="${key}"] [data-role="textq"]`);
  if (again) { again.value = ""; again.focus(); }
}

function onSheetInput(e) {
  const inp = e.target, el = inp.closest?.(".as");
  if (!el) return;
  const role = inp.dataset.role;
  if (role === "setq") {
    const done = new Set(api.state().sections.sets.codes);
    el.querySelector('[data-role="setsug"]').innerHTML = setSuggest(inp.value).map(s =>
      `<button type="button" data-act="setadd" data-v="${esc(s.code)}"${done.has(s.code) ? ' class="done"' : ""}><b>${esc(s.code.toUpperCase())}</b><span>${esc(s.name)}</span><small>${esc(s.released.slice(0, 4))}</small></button>`).join("");
  } else if (role === "listq") {
    const neg = inp.value.trim().startsWith("-");
    el.querySelector('[data-role="listsug"]').innerHTML = listSuggest(el.dataset.k, inp.value).map(([n, c]) =>
      `<button type="button" data-act="listadd" data-v="${esc(n)}" data-neg="${neg ? 1 : 0}"><span>${neg ? "≠ " : ""}${esc(n)}</span><small>${c.toLocaleString("de-DE")}</small></button>`).join("");
  }
}

function onSheetKey(e) {
  if (e.key !== "Enter") return;
  const inp = e.target, el = inp.closest?.(".as");
  if (!el) return;
  const key = el.dataset.k, role = inp.dataset.role, text = inp.value;
  if (role === "setq") {   // qadvsearch.setEnter: the first suggestion, else a short code as typed
    e.preventDefault();
    const sug = setSuggest(text), q = text.trim().toLowerCase();
    const codes = sug.length ? [sug[0].code] : (q && !q.includes(" ") && q.length <= 6 ? [q] : []);
    if (codes.length) change(key, { op: "add", codes });
  } else if (role === "listq") {   // qadvsearch.listEnter
    e.preventDefault();
    const sug = listSuggest(key, text);
    if (sug.length) change(key, { op: "value", value: sug[0][0], state: text.trim().startsWith("-") ? 2 : 1 });
  } else if (role === "textq") {
    e.preventDefault();
    textAdd(key, el);
  } else if (inp.dataset.end) inp.blur();   // a number: Enter = done (change follows)
}

// a value field: on leaving it (or Enter); empty = open, comma or point
function onSheetChange(e) {
  const inp = e.target;
  if (!inp.dataset?.end) return;
  const row = inp.closest(".rrow"), el = inp.closest(".as"), k = inp.dataset.k;
  const read = end => {
    const s = row.querySelector(`[data-end="${end}"]`).value.trim().replace(",", ".");
    const n = s === "" ? null : Number(s);
    return n == null || !isFinite(n) || n < 0 ? null : n;
  };
  change(el.dataset.k, { op: "range", key: k, lo: read("lo"), hi: read("hi") });
}

// ---------- start ----------
export function initAdv(a) {
  libOwner = a;   // the object itself: drawChips(a) and drawChips() are the same owner
  if (!a.chipsEl) a.chipsEl = $("lib-advchips");
  api = libOwner;
  if (!document.querySelector("link[data-libadv]")) {
    const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href: "./css/lib-adv.css" });
    l.dataset.libadv = "1";
    document.head.appendChild(l);
  }
  bag(libOwner);   // its chips' taps
  whenClosed(() => { open = false; $("veil")?.classList.remove("clear"); $("lib-adv-b")?.setAttribute("aria-expanded", "false"); unspotAdv?.(); unspotAdv = null; });
  addEventListener("bc-pack", () => { if (open) renderSheet(); });   // ⑧: the pack came (or failed again)
}
