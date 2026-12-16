// Bent°Corner Web – Import/Export (Gordon). The desktop's import tab for the collection and its export, in the page
// (no sheet, no dimming – Oliver's no-pop-up rule):
//   #/import   Import: a file (.csv/.txt) or pasted list -> read (logic/tradefile, as trade.read_file) -> game check
//              (logic/importguard) -> resolve (logic/importresolve, as importview.resolve) -> preview, the missing lines
//              by reason -> "Add to collection" = one import log (logic/importlog, scanner's, as importview.do_collection)
//              Export: the collection as ManaBox / Moxfield / Excel CSV, byte for byte as collection.export_csv
// Friends' .bentcorner files come in through Profile & friends (legal), the whole-app backup lives in Settings.
// ports 03.11.2026 (Nr. 11): like the desktop's importview TABS/EXPORT_TABS/GROUPS – #/import lists the three groups,
// a row opens its part: #/import/collection · coll-export · deck (deck list -> scanner's importDeck) · deck-export and
// deck-image (scanner's pages/deckio.js, ?ids=a,b). Parts the web hasn't (Set packages; Your ID until friends by ID) aren't
// listed; Share log / Trade offer / A friend's collection lead to where the web has them.
// Nr. 11b: #/import/wishlist and #/import/friends (pages/import-trade.js).
import { esc, t, tr, foldMore } from "../i18n.js";
import * as orbit from "../logic/orbit.js";
import { isUrl, site, importDeck } from "../logic/deckimport.js";
import { ownedMaps } from "../logic/deckpage.js";
import { deckGame } from "../logic/deckgames.js";
import { renderDeckExport, renderDeckShare } from "./deckio.js";
import { drawWishlist, drawFriendExport } from "./import-trade.js";
import { readText, parseText, exportCsv, EXPORT_FORMATS, MAGIC, NoNameColumn } from "../logic/tradefile.js";
import { resolve, guardItems } from "../logic/importresolve.js";
import { verdict, dbOf } from "../logic/importguard.js";
import { importIntoCollection } from "../logic/importlog.js";
import { Collection, groupsOf, langShort } from "../logic/collection.js";
import * as conditions from "../logic/conditions.js";
import { GAMES } from "../gamedata.js";
import { ctOn, ctSet, ctHtml, ctText } from "./csvtext.js";

const MAX_BYTES = 25 * 1024 * 1024, MAX_ROWS = 200000, SHOW_OK = 500, SHOW_MISS = 200;
let ctx = null, root = null, state = null;   // state: {title, rows, res, v, force}
let sub = "", ids = null;                   // the open part (#/import/<sub>) and ?ids= for the deck parts
const dk = { url: "", info: "", name: "", format: null, text: "" };   // the deck list form (importview.deck)
const fmtKey = { id: "export_format" };

export default {
  key: "import",
  title: "pg_import",
  nav: "more",
  back: true,
  async init(c) { ctx = c; },
  async show(el, p) {
    root = el;
    sub = p?.path?.[0] || "";
    ids = p?.query?.ids ? String(p.query.ids).split(",").filter(Boolean) : null;
    draw();
  },
  onGame() { state = null; if (root?.isConnected) draw(); },
  onLang() { if (root?.isConnected) draw(); },
};

// ---------- the parts (importview.GROUPS: what you own · decks · trading with friends) ----------
// [key, icon, title, sub, where] – where: #/import/<key> unless given
const GROUPS = [
  ["io_g_coll", [["collection", "▦"], ["coll-export", "▦"]]],
  ["io_g_decks", [["deck", "◆"], ["deck-export", "◆"], ["deck-image", "▣"], ["session-share", "☰", "#/sessions"]]],
  ["io_g_trade", [["friend", "⇄", "#/orbit"], ["friends", "⇄"], ["wishlist", "☆"], ["offer", "⇆", "#/orbit"]]],
];

function draw() {
  if (!sub) return drawOverview();
  if (sub === "collection") return drawCollection();
  if (sub === "coll-export") return drawExport();
  if (sub === "deck") return drawDeck();
  if (sub === "deck-export") return renderDeckExport(root, ctx, ids);
  if (sub === "deck-image") return renderDeckShare(root, ctx, ids);
  if (sub === "wishlist") return drawWishlist(root, ctx);
  if (sub === "friends") return drawFriendExport(root, ctx);
  ctx.nav.replace("#/import");   // an unknown part: the list
}

// Web-B (Oliver 06.11., like the desktop's importview.groups): friends by file only with orbit.FILE_FRIENDS (off), the
// trade offer (ticket image) only in Full Orbit; "For friends" without the trade file is the plain export
async function drawOverview() {
  const rec = await ctx.store.global.get("settings", "orbit").catch(() => null);
  if (!root?.isConnected) return;
  const keep = ([k]) => !(k === "friend" && !orbit.FILE_FRIENDS) && !(k === "offer" && !orbit.friendsShown(rec));
  const label = k => k === "friends" && !orbit.FILE_FRIENDS ? "friends_plain" : k;
  root.innerHTML = GROUPS.map(([g, rows]) => `<h2 class="io-gh">${esc(t(g))}</h2><div class="list io-groups">` +
    rows.filter(keep).map(([k, icon, where]) => `<a class="lrow io-tab" href="${where || "#/import/" + k}"><i class="io-ic" aria-hidden="true">${icon}</i>` +
      `<span><b>${esc(t("io_t_" + label(k)))}</b><small>${esc(t("io_s_" + label(k)))}</small></span><b class="chev">›</b></a>`).join("") + `</div>`).join("");
}

// ---------- your collection: import (Gordon's) ----------
function drawCollection() {
  root.innerHTML = `
    <section class="io-sec">
      <h2 class="sec">${esc(t("io_in"))}</h2>
      <p class="io-note">${esc(t("lt_import"))}</p>${foldMore(`<p class="io-note">${esc(t("io_in_note", { game: ctx.game.name }))}</p>`)}
      <div class="io-row">
        <label class="key wide io-file"><input type="file" accept=".csv,.txt,.bentcorner,text/csv,text/plain" hidden>${esc(t("io_pick"))}</label>
      </div>
      <textarea class="io-paste" rows="4" placeholder="${esc(t("io_paste_ph"))}"></textarea>
      <button class="key wide io-check" type="button">${esc(t("io_check"))}</button>
      <div class="io-result" aria-live="polite"></div>
    </section>`;
  root.querySelector(".io-file input").addEventListener("change", e => { const f = e.target.files[0]; e.target.value = ""; if (f) readFile(f); });
  root.querySelector(".io-check").addEventListener("click", () => {
    const txt = root.querySelector(".io-paste").value;
    if (txt.trim()) take(t("io_pasted"), () => ({ kind: "text", data: parseText(txt) }));
  });
  drawResult();
}

// ---------- your collection: export (Gordon's) ----------
function drawExport() {
  root.innerHTML = `
    <section class="io-sec">
      <h2 class="sec">${esc(t("io_out"))}</h2>
      <p class="io-note">${esc(t("io_out_note"))}</p>
      <div class="io-fmts" role="radiogroup" aria-label="${esc(t("io_out"))}"></div>
      <div class="io-ctext"></div>
      <button class="key wide io-save" type="button">${esc(t("io_save"))}</button>
      <p class="io-note io-backup">${esc(t("io_backup"))}</p>
    </section>`;
  root.querySelector(".io-save").addEventListener("click", saveExport);
  root.querySelector(".io-ctext").addEventListener("click", async e => {   // „mit Kartentext“ (pages/csvtext.js)
    const b = e.target.closest("[data-ctext]");
    if (!b || b.disabled) return;
    await ctSet(ctx, !(await ctOn(ctx)));
    drawFormats();
  });
  drawFormats();
}

// ---------- deck list (qimport._p_deck + importview.do_deck): a link only says how, the text becomes a new deck ----------
function drawDeck() {
  const fmts = deckGame(ctx.game.key).formats || [];
  if (!fmts.some(([k]) => k === dk.format)) dk.format = fmts[0]?.[0] || null;
  root.innerHTML = `
    <section class="io-sec">
      <h2 class="sec">${esc(tr("Import deck list"))}</h2>
      <div class="io-row io-url"><input class="search dk-url" type="url" inputmode="url" autocomplete="off" spellcheck="false" value="${esc(dk.url)}" placeholder="${esc(tr("Paste a link to a public deck list"))}">` +
      `<button type="button" class="key dk-load">${esc(tr("Load"))}</button></div>
      ${dk.info ? `<p class="io-note dk-info">${esc(dk.info)}</p>` : ""}
      <label class="io-field"><span>${esc(t("dk_name"))}</span><input class="search dk-name" type="text" autocomplete="off" maxlength="80" value="${esc(dk.name)}"></label>
      ${fmts.length ? `<label class="io-field"><span>Format</span><select class="search dk-format">${fmts.map(([k, n]) => `<option value="${esc(k)}"${k === dk.format ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>` : ""}
      <textarea class="io-paste dk-text" rows="10" placeholder="${esc(t("dk_list_ph"))}">${esc(dk.text)}</textarea>
      <div class="io-row dk-keys"><button type="button" class="key dk-clear" title="${esc(tr("Reset link, list and name"))}">${esc(tr("Clear"))}</button>` +
      `<button type="button" class="key primary dk-go">${esc(t("dk_import"))}</button></div>
    </section>`;
  const $ = s => root.querySelector(s);
  $(".dk-url").addEventListener("input", e => { dk.url = e.target.value; });
  $(".dk-name").addEventListener("input", e => { dk.name = e.target.value; });
  $(".dk-text").addEventListener("input", e => { dk.text = e.target.value; });
  $(".dk-format")?.addEventListener("change", e => { dk.format = e.target.value; });
  $(".dk-load").addEventListener("click", () => {   // load_url: Moxfield/Archidekt don't allow fetching (ALLOWED) – say how
    const u = dk.url.trim();
    dk.info = !u ? "" : !isUrl(u) ? t("dk_no_link") : t("dk_ask", { site: site(u) || u.replace(/^https?:\/\//, "").split("/")[0] });
    drawDeck();
  });
  $(".dk-clear").addEventListener("click", () => { Object.assign(dk, { url: "", info: "", name: "", text: "" }); drawDeck(); });
  $(".dk-go").addEventListener("click", importDeckList);
}

async function importDeckList() {
  if (!dk.text.trim()) return;
  const btn = root.querySelector(".dk-go");
  btn.disabled = true;
  try {
    await ctx.cards.ready;
    const coll = await Collection.load(ctx.store);
    const folder = (await ctx.store.global.get("settings", "deck_folder").catch(() => null))?.v || null;   // the Decks page's open folder
    const { deck, missing } = await importDeck(ctx.store, { name: dk.name, format: dk.format, text: dk.text, game: ctx.game.key,
                                                          cards: ctx.cards.raw(), own: ownedMaps(coll.items), folder, title: tr("Imported deck") });
    if (missing.length) ctx.ui.toast((missing.length === 1 ? tr("1 card not found: ") : t("dk_missing", { n: missing.length })) + missing.slice(0, 8).join(", ") + (missing.length > 8 ? " …" : ""));
    Object.assign(dk, { url: "", info: "", name: "", text: "" });
    ctx.nav.go("#/decks/" + encodeURIComponent(deck.id));
  } catch (e) {
    console.warn("deck import:", e);
    btn.disabled = false;
    ctx.ui.toast(t("io_failed"));
  }
}

async function drawFormats() {
  const box = root.querySelector(".io-fmts");
  const cur = (await ctx.store.global.get("settings", fmtKey.id).catch(() => null))?.fmt || "manabox";
  box.innerHTML = EXPORT_FORMATS.map(([k, label]) =>
    `<button type="button" class="key small io-fmt${k === cur ? " on" : ""}" role="radio" aria-checked="${k === cur}" data-fmt="${k}">${esc(t("io_fmt_" + k) || label)}</button>`).join("");
  box.querySelectorAll("[data-fmt]").forEach(b => b.addEventListener("click", async () => {
    await ctx.store.global.put("settings", { id: fmtKey.id, fmt: b.dataset.fmt });
    drawFormats();
  }));
  const ct = root.querySelector(".io-ctext");
  if (ct) ct.innerHTML = ctHtml(ctx, cur === "excel", await ctOn(ctx));
}

function drawResult() {
  const box = root?.querySelector(".io-result");
  if (!box) return;
  if (!state) { box.innerHTML = ""; return; }
  if (state.error) { box.innerHTML = `<p class="io-bad">${esc(state.error)}</p>`; return; }
  const { res, v, title } = state, ok = res.ok, miss = res.missing;
  const cards = ok.reduce((n, x) => n + x.count, 0);
  // importview.guard_line: another game fits better / only few found – never switches by itself, "Import anyway" instead
  // (verdict: ok = lines this game confirms, n = lines)
  const guard = !!(v.other || v.few) && !state.force;
  const nick = k => GAMES.find(g => g.key === k)?.name || k;
  const reasons = {};
  for (const m of miss) (reasons[m.why] ||= []).push(m);
  box.innerHTML = `
    <p class="io-file-name">${esc(title)}</p>
    <p class="io-sum">${esc(t(cards === 1 ? "io_sum_one" : "io_sum", { n: cards, k: ok.length, m: miss.length }))}</p>
    ${guard ? `<div class="io-guard"><p>${esc(v.other ? t("io_guard_other", { other: nick(v.other), k: v.other_ok, n: v.n })
                                                     : t("io_guard_few", { game: ctx.game.name, k: v.ok, n: v.n }))}</p>
      <button class="key wide io-force" type="button">${esc(t("io_anyway", { k: v.ok, n: v.n }))}</button></div>` : ""}
    ${miss.length ? `<details class="io-miss" ${guard ? "" : "open"}><summary>${esc(t("io_missing", { m: miss.length }))}</summary>
      ${Object.entries(reasons).map(([why, list]) => `<h3>${esc(t("io_why_" + why))}</h3><ul>${list.slice(0, SHOW_MISS).map(m =>
        `<li>${m.count}× ${esc(m.name)}${m.set ? ` · ${esc(m.set)}` : ""}${m.number ? ` #${esc(m.number)}` : ""}</li>`).join("")}${list.length > SHOW_MISS ? `<li>…</li>` : ""}</ul>`).join("")}
      </details>` : ""}
    ${ok.length ? `<h3 class="io-found">${esc(t("io_found", { k: ok.length }))}</h3><ul class="io-list">${ok.slice(0, SHOW_OK).map(x => `<li>${x.count}× ${esc(x.card.name)} <span>· ${esc(String(x.card.set).toUpperCase())} #${esc(x.card.number)} · ${esc(langShort(x.lang))}${x.foil ? " · Foil" : ""}${x.cond ? " · " + esc(conditions.short({ cond: x.cond })) : ""}${x.named ? " · " + esc(t("io_named")) : ""}</span></li>`).join("")}${ok.length > SHOW_OK ? `<li>… ${esc(t("io_more", { n: ok.length - SHOW_OK }))}</li>` : ""}</ul>` : ""}
    ${ok.length && !guard ? `<button class="key wide primary io-add" type="button">${esc(t(cards === 1 ? "io_add_one" : "io_add", { n: cards }))}</button>` : ""}`;
  box.querySelector(".io-force")?.addEventListener("click", () => { state.force = true; drawResult(); });
  box.querySelector(".io-add")?.addEventListener("click", add);
}

// ---------- import ----------
async function readFile(f) {
  if (f.size > MAX_BYTES) { state = { error: t("io_too_big") }; drawResult(); return; }
  const buf = new Uint8Array(await f.arrayBuffer());
  const magic = new TextEncoder().encode(MAGIC);
  if (buf.length >= magic.length && magic.every((b, i) => buf[i] === b)) { state = { error: t("io_friend_file") }; drawResult(); return; }
  take(f.name, () => readText(new TextDecoder("utf-8").decode(buf)));
}

async function take(title, read) {
  let parsed;
  try { parsed = read(); }
  catch (e) { state = { error: t(e instanceof NoNameColumn ? "io_no_name" : "io_unknown") }; drawResult(); return; }
  const rows = parsed.data || [];
  if (!rows.length) { state = { error: t("io_empty") }; drawResult(); return; }
  if (rows.length > MAX_ROWS) { state = { error: t("io_too_many", { n: MAX_ROWS }) }; drawResult(); return; }
  root.querySelector(".io-result").innerHTML = `<p class="io-note">${esc(t("io_loading"))}</p>`;
  await ctx.cards.ready;
  const data = ctx.cards.raw?.() || null;
  const game = ctx.game.key, db = data ? dbOf(data) : null;
  const v = db ? verdict(guardItems(rows), { [game]: db }, game) : { ok: 0, n: rows.length, other: null, few: false, fits: false };
  state = { title, rows, v, res: resolve(rows, data, { game, fits: v.fits }), force: false };
  drawResult();
}

async function add() {
  const { res, title } = state;
  const btn = root.querySelector(".io-add");
  btn.disabled = true;
  try {
    // the resolver reads the bare pack; ctx.cards.get adds today's prices (none in Core Orbit) – as a scan's card row
    const rows = res.ok.map(x => ({ ...x, card: ctx.cards.get(x.card.id) || x.card }));
    const out = await importIntoCollection(ctx.store, rows, t("io_log_title", { name: title }), { game: ctx.game.key });
    ctx.ui.toast(t("io_added", { n: out.n }));
    state = null;
    root.querySelector(".io-paste").value = "";
    drawResult();
  } catch (e) {
    console.warn("import:", e);
    btn.disabled = false;
    ctx.ui.toast(t("io_failed"));
  }
}

// ---------- export ----------
async function saveExport() {
  const fmt = (await ctx.store.global.get("settings", fmtKey.id).catch(() => null))?.fmt || "manabox";
  const coll = await Collection.load(ctx.store);
  if (!coll.items.length) { ctx.ui.toast(t("io_nothing")); return; }
  await ctx.cards.ready;
  const setNames = {};
  const groups = groupsOf(coll.items).map(g => {
    const c = ctx.cards.get(g.id);
    if (c?.set_name) setNames[String(c.set).toLowerCase()] = c.set_name;
    return { ...g, rarity: g.rarity || c?.rarity || "", eur: g.eur ?? c?.eur ?? null, eur_foil: g.eur_foil ?? c?.eur_foil ?? null };
  });
  // „mit Kartentext“: our own CSV only, the cards as the pages see them (logic/exporttext.js picks the columns)
  const opt = fmt === "excel" ? ctText(ctx, await ctOn(ctx), Object.fromEntries(groups.map(g => [g.sid, ctx.cards.get(g.id)]))) : null;
  const rec = await ctx.store.global.get("settings", "orbit").catch(() => null);
  const text = exportCsv(orbit.withoutPrices(groups, rec), fmt, setNames, undefined, opt);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.download = `sammlung_${fmt}_${new Date().toISOString().slice(0, 10)}.csv`;   // app.py export_collection's name
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  ctx.ui.toast(t("io_saved", { n: groups.length }));
}
