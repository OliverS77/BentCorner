// Bent°Corner Scan – "Set completion" of the library, made for the phone: how much of each set do you own? The
// calculation is the desktop's (logic/completion.js = cards/completion.py); this file draws what CompletionPanel.qml /
// ui/qcompletion.py show, as a sheet: the measure (Booster cards / All printings / Rare & mythic only), the sort
// (Progress / Name / Date / Missing €), then one row per set (family) – name, code, a grey bar, have / total, percent and
// "Missing €" (only with prices: in Core Orbit no € at all). A tap on a set picks it (bright, like the desktop's
// selection); below the list stay the desktop's two keys: "Show" (the set in the library: "All cards" with this set as
// the set filter, show_set) and "Missing (n) → List" (qcompletion.missingTo: the missing prints of the picked set onto a
// wish or own list – the targets open in place, plus a new own list "Missing: <set>"; lib-lists.js / logic/listops.js).
// Measure and sort are kept on this phone (the desktop keeps them in its settings).
// W3 (lead 14.11.2026): tapping the sort that is on again reverses it (the desktop's column header: again = reversed,
// ↑/↓ beside it); the picked set opens its missing cards right below its row (the desktop's lower panel:
// "n cards missing · € (complete set: €)", then "#number  name  ·  price", with the set code in a family).
import { t, esc, money } from "./i18n.js";
import * as Comp from "./logic/completion.js";
import { word } from "./lib-adv.js";
import { whenClosed } from "./ui.js";
import { missingTargets, missingTo } from "./lib-lists.js";
import { query } from "./logic/testhooks.js";
import { packNoteHtml } from "./packnote.js";

const $ = id => document.getElementById(id);
const NS = query().get("fresh");
const KEY = "bc-scan-lib" + (NS ? `-test-${NS}` : "") + "-sets";

let api = null;            // from lib.js: cards() (raw), rows() (every print as a card row), items(), pricesOn(), version(), showSet(codes), openSheet
let sheetEl = null, open = false;
let pref = { mode: "booster", sort: "progress", rev: false };
const MISS_MAX = 3000;     // qcompletion.missing shows the first 3000 too
const openFams = new Set();
let memo = null;           // [key, families]
let picked = null;         // "f:<code>" (a family) | "s:<code>" (a set) – the desktop's selected node
let choosing = false;      // the targets of "Missing → List" are open

function loadPref() {
  try { const p = JSON.parse(localStorage.getItem(KEY) || "null"); if (p) pref = { ...pref, ...p }; } catch (e) { /* private mode */ }
  if (!Comp.MODES.some(m => m[0] === pref.mode)) pref.mode = "booster";
  if (!Comp.SORTS.some(m => m[0] === pref.sort)) pref.sort = "progress";
  pref.rev = pref.rev === true;
}
function savePref() { try { localStorage.setItem(KEY, JSON.stringify(pref)); } catch (e) { /* private mode */ } }

function ensureSheet() {
  if (sheetEl) return sheetEl;
  sheetEl = document.createElement("div");
  sheetEl.className = "sheet adv sets";
  sheetEl.id = "lib-sets";
  sheetEl.hidden = true;
  sheetEl.innerHTML = `<div class="grab"></div><h2 id="sets-h"></h2><div class="advbody" id="sets-body"></div><div class="sfoot" id="sets-foot"></div>`;
  $("veil").before(sheetEl);
  sheetEl.addEventListener("click", onTap);
  return sheetEl;
}

export function openSets() {
  ensureSheet();
  render();
  api.openSheet("lib-sets");
  $("veil").classList.add("clear");
  open = true;
  $("sets-body").scrollTop = 0;
}
export function refreshSets() { if (open) render(); }

// the families of the open game (computed again only when the copies, the pack, the prices or the measure changed)
function families() {
  const cards = api.cards();
  const prices = api.pricesOn();
  const key = `${api.version()}|${cards?.size || 0}|${prices ? api.priceDay() : ""}|${pref.mode}`;
  if (memo?.[0] !== key) {
    const rows = api.rows();
    const data = Comp.compute(rows, api.items(), pref.mode, prices ? { price: r => r.eur } : {});
    const catalog = Object.entries(cards?.pack?.sets || {}).map(([code, v]) => ({ code, name: v?.[0] || "", parent: v?.[2] || null }));
    memo = [key, Comp.families(data, catalog)];
  }
  const fams = memo[1];
  const sort = pref.sort === "missing" && !prices ? "progress" : pref.sort;
  Comp.sortSets(fams, sort);
  for (const f of fams) Comp.sortSets(f.sets, sort);
  if (pref.rev) { fams.reverse(); for (const f of fams) f.sets.reverse(); }
  return fams;
}

const seg = (act, items, cur, arrow = "") => `<div class="seg" data-act="${act}">${items.map(([v, l]) =>
  `<button type="button" data-v="${esc(v)}"${v === cur ? ' class="on"' : ""}>${esc(l)}${v === cur && arrow ? `<i class="sdir">${arrow}</i>` : ""}</button>`).join("")}</div>`;
// the arrow beside the sort that is on: ↓ its own order (progress, date and missing € highest first, name A–Z), ↑ reversed
const arrow = () => pref.rev ? "↑" : "↓";

// the picked node's missing cards, opened below its row
function missHtml(node, multi) {
  const prices = api.pricesOn();
  const n = node.missing.length;
  const sum = prices && node.missing_value != null ? money(node.missing_value, "EUR") : "";
  const all = prices && node.total_value != null ? money(node.total_value, "EUR") : "";
  let h = `<div class="smiss">`;
  if (!n) return h + `<p class="smh">${esc(t("sets_complete"))}</p></div>`;
  const one = n === 1 ? "1" : "";
  h += `<p class="smh">${esc(sum ? t("sets_missing_v" + one, { n: num(n), v: sum }) : t("sets_missing_n" + one, { n: num(n) }))}` +
       (all ? ` <span>${esc(t("sets_complete_set", { v: all }))}</span>` : "") + `</p><ul>`;
  for (const m of node.missing.slice(0, MISS_MAX)) {
    const price = prices ? m.eur ?? m.eur_foil ?? null : null;
    h += `<li><span class="mn">${multi ? esc(String(m._set || "").toUpperCase()) + " " : ""}#${esc(m.number)}</span>` +
         `<span class="mname">${esc(m.name)}</span>${price ? `<span class="mp">${esc(money(price, "EUR"))}</span>` : ""}</li>`;
  }
  return h + `</ul>${n > MISS_MAX ? `<p class="smh">… ${esc(num(n - MISS_MAX))}</p>` : ""}</div>`;
}
const pct = n => Math.round(n.have / Math.max(1, n.total) * 100);
const num = n => Number(n || 0).toLocaleString(document.documentElement.lang === "de" ? "de-DE" : "en-US");

function rowHtml(n, label, codes, level, fam) {
  const p = pct(n), done = n.have >= n.total, key = (fam ? "f:" : "s:") + n.code;
  const miss = api.pricesOn() && n.missing_value ? money(n.missing_value, "EUR") : "";
  const exp = fam && n.sets?.length > 1;
  return `<div class="srow${level ? " sub" : ""}${done ? " done" : ""}${picked === key ? " on" : ""}">` +
    `<button type="button" class="sgo" data-act="pick" data-key="${esc(key)}" aria-pressed="${picked === key}">` +
    `<span class="sn"><b>${esc(label)}</b><small>${esc(codes.map(c => c.toUpperCase()).join(", "))}</small></span>` +
    `<span class="sp">${p} %</span>` +
    `<span class="sbar"><i style="width:${p}%"></i></span>` +
    `<span class="sh">${num(n.have)} / ${num(n.total)}</span>` +
    (miss ? `<span class="sm">${esc(word("Missing €").replace(" €", ""))} ${esc(miss)}</span>` : "") +
    `</button>` +
    (exp ? `<button type="button" class="sexp" data-act="toggle" data-code="${esc(n.code)}" aria-expanded="${openFams.has(n.code)}">${openFams.has(n.code) ? "▾" : "▸"}</button>` : "") +
    `</div>`;
}

function render() {
  $("sets-h").textContent = word("Set completion");
  const cards = api.cards();
  if (!cards?.pack) { $("sets-body").innerHTML = packNoteHtml("sets_nopack", " advnote"); $("sets-foot").innerHTML = ""; return; }
  const prices = api.pricesOn();
  const sorts = Comp.SORTS.filter(([k]) => k !== "missing" || prices).map(([k, l]) => [k, word(l)]);
  const fams = families();
  let h = `<section class="as">${seg("mode", Comp.MODES.map(([k, l]) => [k, word(l)]), pref.mode)}` +
          `<div class="sorow"><span class="lbl">${esc(word("Sort by"))}</span>${seg("sort", sorts, pref.sort === "missing" && !prices ? "progress" : pref.sort, arrow())}</div>` +
          (fams.some(f => f.sets.length > 1) ? `<p class="hint">${esc(word("One copy per collector number counts. Related sets are grouped (▸ expand)."))}</p>` : "") +
          `</section>`;
  if (!fams.length) h += `<p class="advnote">${esc(t("sets_none"))}</p>`;
  else {
    h += `<section class="slist">`;
    const pk = pickedNode(fams);
    const after = (node, multi) => pk?.node === node ? missHtml(node, multi) : "";
    for (const f of fams) {
      if (f.sets.length === 1) { const s = f.sets[0]; h += rowHtml(s, s.name || s.code.toUpperCase(), [s.code], 0, false) + after(s, false); continue; }
      h += rowHtml(f, f.name || f.code.toUpperCase(), f.sets.map(s => s.code), 0, true) + after(f, true);
      if (openFams.has(f.code)) for (const s of f.sets) h += rowHtml(s, s.name || s.code.toUpperCase(), [s.code], 1, false) + after(s, false);
    }
    h += `</section>`;
  }
  $("sets-body").innerHTML = h;
  renderFoot(fams);
}

// the picked node: {node, codes}
function pickedNode(fams) {
  if (!picked) return null;
  const [k, code] = [picked.slice(0, 1), picked.slice(2)];
  for (const f of fams) {
    if (k === "f" && f.code === code && f.sets.length > 1) return { node: f, codes: f.sets.map(x => x.code) };
    const s = (k === "s" || f.sets.length === 1) && f.sets.find(x => x.code === code);
    if (s) return { node: s, codes: [s.code] };
  }
  return null;
}
// "Show" and "Missing (n) → List" (CompletionPanel.qml's two keys) – and, opened, the target lists
function renderFoot(fams) {
  const foot = $("sets-foot");
  const pk = pickedNode(fams);
  const n = pk ? new Set(pk.node.missing.map(m => m.name)).size : 0;
  let h = `<div class="skeys"><button type="button" class="key" data-act="show"${pk ? "" : " disabled"}>${esc(word("Show"))}</button>` +
          `<button type="button" class="key wide${choosing && n ? " on" : ""}" data-act="tolist"${n ? "" : " disabled"} title="${esc(word("Missing cards of the set (exactly these prints) onto a wish or own list"))}">${esc(t("sets_tolist", { n }))}</button></div>`;
  if (choosing && n) {
    h += `<div class="stargets">`;
    for (const sec of missingTargets()) {
      h += `<p class="sec">${esc(word(sec.title))}</p>` + sec.lists.map(x =>
        `<button type="button" class="stgt" data-act="to" data-lid="${esc(x.id)}">${esc(x.name)}</button>`).join("");
    }
    const name = pk.node.name || pk.node.code.toUpperCase();
    h += `<button type="button" class="stgt new" data-act="to" data-lid="">+ ${esc(t("sets_tolist_new", { name: t("lists_missing_name", { name }) }))}</button></div>`;
  }
  foot.innerHTML = h;
}

function onTap(e) {
  const b = e.target.closest("button");
  if (!b) return;
  const sg = b.closest(".seg");
  const act = sg ? sg.dataset.act : b.dataset.act;
  if (act === "mode") { pref.mode = b.dataset.v; savePref(); return render(); }
  if (act === "sort") {   // the one that is on again = reversed (the desktop's header); another one starts in its own order
    if (b.classList.contains("on")) pref.rev = !pref.rev; else { pref.sort = b.dataset.v; pref.rev = false; }
    savePref(); return render();
  }
  if (act === "toggle") { const c = b.dataset.code; if (openFams.has(c)) openFams.delete(c); else openFams.add(c); return render(); }
  if (act === "pick") { picked = picked === b.dataset.key ? null : b.dataset.key; choosing = false; return render(); }
  const pk = pickedNode(families());
  if (act === "show" && pk) return api.showSet(pk.codes);
  if (act === "tolist") { choosing = !choosing; return render(); }
  if (act === "to" && pk) {
    choosing = false;
    const node = pk.node;
    missingTo(b.dataset.lid || null, node.missing, node.name || node.code.toUpperCase(), node.code)
      .then(r => { api.toast?.(r.n ? t("sets_tolist_done", { n: r.n, name: r.name }) : t("sets_tolist_none", { name: r.name })); render(); })
      .catch(err => { console.error(err); api.toast?.(String(err.message || err)); });
  }
}

export function initSets(a) {
  api = a;
  addEventListener("bc-pack", () => { if (open) render(); });   // ⑧
  loadPref();
  whenClosed(() => { open = false; });
}
