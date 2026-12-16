// Bent°Corner Web – Import/Export, the parts for trading (ports 03.11.2026, Nr. 11b), in the page like the desktop's
// ui/qimport.py, no sheets:
//   #/import/wishlist   _p_wishlist + importview.do_wishlist / pick_wishlist: pasted lines or a file -> game check
//                       (importguard, "Add anyway" like the import) -> names (importresolve, one line at a time) -> the
//                       main wishlist (an existing name gets the higher count) -> "✓ n cards on the wishlist" + not found
//   #/import/friends    _p_friend_export + importview.friend_export: format, trade lists (+ the whole library), wishlists
//                       (Bent°Corner format only), columns (Excel) -> "Save …" (share sheet or download)
// Selection = brightness (no ticks): a list that goes along is bright, the others dimmed. A list's row opens its cards.
import { esc, t, tr, foldMore } from "../i18n.js";
import * as orbit from "../logic/orbit.js";
import { Trade, MAIN_HAVE, TEXT_FORMATS, COLUMNS, PRESET_COLUMNS, columnsFor, buildExport, bentcornerBytes, exportCustom, exportText,
         exportDeckbox, readFile, samePrint } from "../logic/trade.js";
import { exportCsv } from "../logic/tradefile.js";
import { parseWishText, wishRows, realNames, addWishes, fileToWishText } from "../logic/wishimport.js";
import { resolve, guardItems } from "../logic/importresolve.js";
import { verdict, dbOf } from "../logic/importguard.js";
import { shownName, listCount } from "../logic/listops.js";
import { groupsOf } from "../logic/collection.js";
import * as F from "../logic/friends.js";
import { GAMES } from "../gamedata.js";

const MAX_BYTES = 25 * 1024 * 1024, SHOW_MISS = 12;
const wish = { text: "", info: null, guard: null };   // info: {added, missing}; guard: importguard's verdict
let fx = null;                                         // importview._friend_state, kept while the app runs
let fxOpen = "";                                       // the list whose cards are shown ("have:trade")
let fxMsg = "";

// ---------- wishlist ----------
export function drawWishlist(root, ctx) {
  const nick = k => GAMES.find(g => g.key === k)?.name || k;
  const v = wish.guard, i = wish.info;
  root.innerHTML = `
    <section class="io-sec">
      <h2 class="sec">${esc(t("io_t_wishlist"))}</h2>
      <p class="io-note">${esc(tr("One card per line, optionally with a count (“2 Sol Ring”). Or load a file."))}</p>
      <textarea class="io-paste wl-text" rows="9" placeholder="Sol Ring&#10;2 Arcane Signet&#10;Rhystic Study">${esc(wish.text)}</textarea>
      <div class="io-row dk-keys"><label class="key io-file"><input type="file" accept=".csv,.txt,.bentcorner,text/csv,text/plain" hidden>${esc(tr("Load file …"))}</label>` +
      `<button type="button" class="key primary wl-go">${esc(tr("Add to wishlist"))}</button></div>
      <div class="io-result" aria-live="polite">${i ? `<p class="io-ok">✓ ${esc(t(i.added === 1 ? "wl_added_one" : "wl_added", { n: i.added }))}</p>` +
        (i.missing.length ? `<p class="io-warn">${esc(tr("Not found: "))}${esc(i.missing.slice(0, SHOW_MISS).join(", "))}</p>` : "") : ""}` +
      (v ? `<div class="io-guard"><p>${esc(v.other ? t("io_guard_other", { other: nick(v.other), k: v.other_ok, n: v.n })
                                                 : t("io_guard_few", { game: ctx.game.name, k: v.ok, n: v.n }))}</p>
        <button class="key wide wl-force" type="button">${esc(t("io_anyway", { k: v.ok, n: v.n }))}</button></div>` : "") + `</div>
    </section>`;
  const $ = s => root.querySelector(s);
  $(".wl-text").addEventListener("input", e => { wish.text = e.target.value; });
  $(".io-file input").addEventListener("change", async e => {
    const f = e.target.files[0]; e.target.value = "";
    if (!f) return;
    if (f.size > MAX_BYTES) { ctx.ui.toast(t("io_too_big")); return; }
    const bytes = new Uint8Array(await f.arrayBuffer());
    try { wish.text = fileToWishText(await readFile(bytes)); }
    catch { wish.text = new TextDecoder("utf-8").decode(bytes).replace(/^﻿/, ""); }   // not a list: the text as it is
    Object.assign(wish, { info: null, guard: null });
    drawWishlist(root, ctx);
  });
  $(".wl-go").addEventListener("click", () => addToWishlist(root, ctx, false));
  $(".wl-force")?.addEventListener("click", () => addToWishlist(root, ctx, true));
}

async function addToWishlist(root, ctx, anyway) {
  const lines = parseWishText(wish.text);
  if (!lines.length) return;
  const btn = root.querySelector(".wl-go");
  btn.disabled = true;
  try {
    await ctx.cards.ready;
    const data = ctx.cards.raw?.() || null, game = ctx.game.key;
    const v = data ? verdict(guardItems(wishRows(lines)), { [game]: dbOf(data) }, game) : null;
    if (v && (v.other || v.few) && !anyway) { Object.assign(wish, { guard: v, info: null }); drawWishlist(root, ctx); return; }
    const found = realNames(lines, row => resolve([row], data, { game, fits: v.fits }), !!data);
    const tr0 = await Trade.load(ctx.store);
    const { items, added } = addWishes(tr0.wishes(null, true), found);
    tr0.saveWishes(items);
    await tr0.save();
    Object.assign(wish, { text: "", guard: null, info: { added, missing: lines.filter((_, k) => !found[k]).map(l => l.name) } });
    drawWishlist(root, ctx);
  } catch (e) {
    console.warn("wishlist import:", e);
    btn.disabled = false;
    ctx.ui.toast(t("io_failed"));
  }
}

// ---------- for friends (trade file) ----------
function freshState(tr0) {   // importview._friend_state
  return { fmt: TEXT_FORMATS[orbit.FILE_FRIENDS ? 0 : 1][0], have: new Set(tr0.lists("have").filter(x => x.id === MAIN_HAVE).map(x => x.id)),
           all: false, wish: new Set(tr0.lists("wish").filter(x => !x.example).map(x => x.id)), cols: new Set(PRESET_COLUMNS.excel) };
}

export async function drawFriendExport(root, ctx) {
  const items = await ctx.store.all("items");
  const tr0 = await Trade.load(ctx.store, { items });
  fx ||= freshState(tr0);
  const own = fx.fmt === "bentcorner";
  const lists = kind => tr0.lists(kind).slice().sort((a, b) => (a.id === "main" || a.id === MAIN_HAVE ? 0 : 1) - (b.id === "main" || b.id === MAIN_HAVE ? 0 : 1) ||
                                                      shownName(a, tr).toLowerCase().localeCompare(shownName(b, tr).toLowerCase()));
  const row = (kind, x) => {
    const key = kind + ":" + x.id, on = fx[kind].has(x.id), open = fxOpen === key;
    const lines = open ? mergedLines(tr0.listEntries(kind, x.id, items)) : [];
    return `<div class="fx-item${on ? " on" : ""}"><button type="button" class="fx-pick" data-kind="${kind}" data-id="${esc(x.id)}" aria-pressed="${on}">` +
      `<b>${esc(shownName(x, tr))}</b><small>${esc(t("fx_cards", { n: listCount(tr0, kind, x.id, items) }))}</small></button>` +
      `<button type="button" class="fx-open${open ? " open" : ""}" data-open="${esc(key)}" aria-expanded="${open}" aria-label="${esc(t("fx_look"))}">›</button></div>` +
      (open ? `<ul class="fx-lines">${lines.length ? lines.map(e => `<li>${e.count}× ${esc(e.name)} <span>· ${esc(e.set ? `${String(e.set).toUpperCase()} #${e.number}` : tr("any version"))}${e.foil ? " · Foil" : ""}</span></li>`).join("")
                                                    : `<li><span>${esc(t("fx_empty"))}</span></li>`}</ul>` : "");
  };
  root.innerHTML = `
    <section class="io-sec fx">
      <h2 class="sec">${esc(tr("Share collection"))}</h2>
      <p class="io-note">${esc(t("lt_small"))}</p>${foldMore(`<p class="io-note">${esc(tr("The file is small enough for WhatsApp & co. Your friend imports it under “Trade” – send a new one later and their copy simply gets updated."))}</p>`)}
      <label class="io-field"><span>${esc(t("fx_format"))}</span><select class="search fx-fmt">${TEXT_FORMATS.filter(([k]) => k !== "bentcorner" || orbit.FILE_FRIENDS).map(([k, lb]) =>
        `<option value="${k}"${k === fx.fmt ? " selected" : ""}>${esc(t("fx_fmt_" + k))}</option>`).join("")}</select></label>
      <h3 class="fx-h">${esc(tr("Trade lists (what you offer – shown to your friend under “Has”)"))}</h3>
      <div class="fx-lists">${lists("have").map(x => row("have", x)).join("")}
        <div class="fx-item${fx.all ? " on" : ""}"><button type="button" class="fx-pick fx-all" aria-pressed="${fx.all}"><b>${esc(tr("Include my library (whole collection)"))}</b>` +
        `<small>${esc(tr("Shown under “… 's library” for your friend – to browse"))}</small></button></div></div>
      ${own ? `<h3 class="fx-h">${esc(tr("Send wishes along (so they see what you're looking for)"))}</h3>
      <div class="fx-lists">${lists("wish").map(x => row("wish", x)).join("") || `<p class="io-note">${esc(t("fx_no_wish"))}</p>`}</div>` : ""}
      <p class="io-note">${esc(tr("Several lists are merged into one."))}</p>
      ${fx.fmt === "excel" ? `<h3 class="fx-h">${esc(tr("Columns"))}</h3><div class="fx-cols">${columnsFor(ctx.game.key).map(([k]) =>
        `<button type="button" class="pill sm fx-col${fx.cols.has(k) ? " on" : ""}" data-col="${k}" aria-pressed="${fx.cols.has(k)}">${esc(t("fx_col_" + k))}</button>`).join("")}</div>` : ""}
      ${fxMsg ? `<p class="io-bad fx-msg">${esc(fxMsg)}</p>` : ""}
      <button type="button" class="key wide primary fx-save">${esc(tr("Save …"))}</button>
    </section>`;
  const again = () => drawFriendExport(root, ctx);
  root.querySelector(".fx-fmt").addEventListener("change", e => { fx.fmt = e.target.value; fxMsg = ""; again(); });
  root.querySelectorAll(".fx-pick[data-kind]").forEach(b => b.addEventListener("click", () => {
    const s = fx[b.dataset.kind], id = b.dataset.id;
    s.has(id) ? s.delete(id) : s.add(id);
    fxMsg = ""; again();
  }));
  root.querySelector(".fx-all").addEventListener("click", () => { fx.all = !fx.all; fxMsg = ""; again(); });
  root.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => { fxOpen = fxOpen === b.dataset.open ? "" : b.dataset.open; again(); }));
  root.querySelectorAll("[data-col]").forEach(b => b.addEventListener("click", () => {
    fx.cols.has(b.dataset.col) ? fx.cols.delete(b.dataset.col) : fx.cols.add(b.dataset.col); again();
  }));
  root.querySelector(".fx-save").addEventListener("click", () => saveFriendFile(root, ctx));
}

async function saveFriendFile(root, ctx) {
  const prof = F.profile(await ctx.store.global.get(F.COLL, "profile").catch(() => null));
  if (!prof?.name) { location.hash = "#/profile/name"; return; }   // the name first – friends see it (Orbit's export too)
  const { fmt, all: library } = fx, chosen = [...fx.have].sort();
  const what = fmt === "bentcorner" ? (chosen.length ? "lists" : library ? "all" : "none")   // trade lists in "c", library apart
                                    : (library ? "all" : chosen.length ? "lists" : "none");   // other formats: a single list
  if (what === "none" && fmt !== "bentcorner") { fxMsg = tr("Please choose the whole collection or at least one list."); return drawFriendExport(root, ctx); }
  const items = await ctx.store.all("items");
  const tr0 = await Trade.load(ctx.store, { items });
  const have = what === "lists" ? tr0.haveItems(items, chosen) : null;
  const kind = { all: tr("Collection"), lists: tr("Trade cards"), none: tr("Wishlist") }[what];
  const ext = { bentcorner: ".bentcorner", text: ".txt" }[fmt] || ".csv";
  const name = F.fileName(`${prof.name} – ${kind}`).replace(/\.bentcorner$/, ext);
  let body, type = "text/csv;charset=utf-8";
  if (fmt === "bentcorner") {
    const wl = [...fx.wish].sort();
    body = await bentcornerBytes(buildExport(prof, items, what, wl.length ? tr0.wishes(wl) : null, null, have, library));
    type = "application/octet-stream";
  } else {
    await ctx.cards.ready;
    const groups = exportGroups(items, have), setNames = {}, db = {};
    for (const g of groups) {
      const c = ctx.cards.get(g.id);
      if (!c) continue;
      if (c.set_name) setNames[String(c.set).toLowerCase()] = c.set_name;
      db[g.sid] = c;
      g.rarity ||= c.rarity || ""; g.eur ??= c.eur ?? null; g.eur_foil ??= c.eur_foil ?? null;
    }
    const rec = await ctx.store.global.get("settings", "orbit").catch(() => null);
    const shown = orbit.withoutPrices(groups, rec);   // Core: the price columns stay, empty (Web-B)
    groups.splice(0, groups.length, ...shown);
    if (fmt === "manabox" || fmt === "moxfield") body = exportCsv(groups, fmt, setNames);
    else if (fmt === "deckbox") body = exportDeckbox(groups);
    else if (fmt === "text") { body = exportText(groups); type = "text/plain;charset=utf-8"; }
    else {
      const cols = columnsFor(ctx.game.key).map(([k]) => k).filter(k => fx.cols.has(k));
      body = exportCustom(groups, cols.length ? cols : ["count", "name"], db, ctx.game.key);
    }
  }
  const file = new File([body], name, { type });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return; }
  } catch (e) { if (e?.name === "AbortError") return; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  ctx.ui.toast(t("fx_saved", { name: file.name }));
}

// qimport._list_lines, sorted by name – the same print once with its count (the desktop lists every copy on its own)
const mergedLines = entries => samePrint(entries).sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()));

// tradeview.export_groups: the collection's groups – only the chosen lists' copies with the list's count (have = [[copy, n]])
export function exportGroups(items, have = null) {
  const groups = groupsOf(items);
  if (have === null) return groups;
  const byUid = new Map(have.map(([it, n]) => [it.uid, n]));
  return groups.map(g => ({ ...g, count: g.items.reduce((s, it) => s + (byUid.get(it.uid) || 0), 0) })).filter(g => g.count > 0);
}
