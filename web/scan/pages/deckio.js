// Bent°Corner Web – the decks' part of Import/Export (the desktop's ui/importview.py fill_deck_export / fill_share_decks,
// ui/qimport.py _p_deck_export / _p_share_decks, collection/deckshare.py render). ports' Import page hangs them in
// (#/import/deck-export?ids=…, #/import/deck-image?ids=…; without ids: every deck of the open game, the newest first):
//   renderDeckExport(el, ctx, ids)   tick decks -> copy as text (Moxfield, Archidekt, Arena …) or save one .txt each
//   renderDeckShare(el, ctx, ids)    one deck: a big image (cover card, curve, roles, combos); several: the lineup;
//                                    heading, cover card ("Change cover card …"), share through the phone or save
// The image in the desktop's colours (collection/deckshare.py): mana colours for the lights, the glow and the identity –
// a shared image looks the same from the PC and the phone (lead 03.11.). The logo: the horizontal lockup (Oliver 03.11.).
// With Magic card images on it, the Fan Content notice (legal 03.11.). Combos: the local list of known pairs (as the
// desktop without Spellbook's cache).
import * as D from "../logic/decks.js";
import * as P from "../logic/deckpage.js";
import { coverRows } from "../logic/deckshare.js";
import { deckGame } from "../logic/deckgames.js";
import { Collection } from "../logic/collection.js";
import { pricesOn } from "../logic/orbit.js";
import { loadImage, drawLockup, share, BG, rgba, profileOf, drawProfile } from "./sharelog.js";
import { esc, tr, addShared, addTexts } from "../i18n.js";
import { ctOn, ctSet, ctHtml, ctText } from "./csvtext.js";
import shared from "../i18n/shared.js";

addShared(shared);
// its look (it runs inside ports' Import page): its own stylesheet, once
if (typeof document !== "undefined" && !document.querySelector("link[data-deckio]")) {
  const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href: new URL("../css/deckio.css", import.meta.url).href });
  l.dataset.deckio = "1";
  document.head.appendChild(l);
}
addTexts({
  di_saved_n: ["✓ {n} decklists saved (Downloads)", "✓ {n} Decklisten gespeichert (Downloads)"],
  di_saved: ["✓ Saved (Downloads)", "✓ Gespeichert (Downloads)"],
  di_clip_n: ["✓ {n} decklists on the clipboard – Moxfield & co. import one deck at a time, so paste them one by one.",
              "✓ {n} Decklisten in der Zwischenablage – Moxfield & Co. importieren je ein Deck, also einzeln einfügen."],
  di_save_n: ["Save {n} text files …", "{n} Textdateien speichern …"],
  di_csv: ["Save as table (CSV) …", "Als Tabelle (CSV) speichern …"],
  di_csv_n: ["Save {n} tables (CSV) …", "{n} Tabellen (CSV) speichern …"],
  di_none: ["No decks yet – build one under “Decks”.", "Noch keine Decks – bau eins unter „Decks“."],
  di_copy_failed: ["Copying didn't work – the browser didn't allow it.", "Kopieren ging nicht – der Browser hat es nicht erlaubt."],
  di_cover: ["Cover card: {names} ({how})", "Titelkarte: {names} ({how})"],
  di_n_decks: ["{n} decks", "{n} Decks"],
  di_plays: ["plays", "spielt"],
  di_share_name: ["My decks", "Meine Decks"],
  di_bracket_est: ["Bracket {n} (estimated)", "Bracket {n} (geschätzt)"],
  di_shared: ["Shared.", "Geteilt."],
});

const gk = ctx => ctx.game?.key || "mtg";
const rowOf = (ctx, sid) => ctx.cards.get(sid + "_0") || ctx.cards.get(sid) || null;
const rowsOf = (ctx, deck) => Object.fromEntries([...D.allIds(deck), ...(deck.cover ? [deck.cover] : [])].map(s => [s, rowOf(ctx, s)]).filter(([, r]) => r));
async function decksOf(ctx) {
  await ctx.cards.ready?.catch?.(() => null);
  return (await D.load(ctx.store)).sort((a, b) => (b.updated || 0) - (a.updated || 0));
}
// the decks preset by the address: the given ids – else (export) the first one, as fill_deck_export
const preset = (decks, ids, fallbackFirst) => {
  const have = new Set(decks.map(d => d.id));
  const pre = (ids || []).filter(i => have.has(i));
  return new Set(pre.length ? pre : fallbackFirst && decks[0] ? [decks[0].id] : []);
};
const fmtName = (ctx, key) => tr(deckGame(gk(ctx)).formatName(key));
function deckRow(ctx, d, on) {
  const n = d.cards.reduce((s, c) => s + ((c.board || "main") === "main" ? c.count : 0), 0) + (d.commanders || []).length;
  return `<button class="lrow di-deck${on ? " on" : ""}" data-did="${esc(d.id)}"><span class="lamp${on ? " on" : ""}"></span>` +
    `<span class="di-name">${esc(d.name)}<small>${esc([fmtName(ctx, d.format), `${n} ${tr("Cards")}`].filter(Boolean).join(" · "))}</small></span></button>`;
}
const searchBox = (q, ph) => `<input class="search di-q" type="search" data-q value="${esc(q)}" placeholder="${esc(ph)}">`;
const match = (d, q) => !q || d.name.toLowerCase().includes(q.toLowerCase());

// ---------- export as text ----------
export async function renderDeckExport(el, ctx, ids = null) {
  const decks = await decksOf(ctx);
  const st = { sel: preset(decks, ids, true), q: "", info: "", text: await ctOn(ctx) };
  const draw = () => {
    if (!decks.length) { el.innerHTML = `<p class="di-note">${esc(ctx.t("di_none"))}</p>`; return; }
    const n = st.sel.size;
    el.innerHTML = `<div class="di"><p class="di-note">${esc(tr("Tick decks – as text that Moxfield, Archidekt, Arena and most other sites can import. Several decks: one file each."))}</p>` +
      searchBox(st.q, tr("Search decks …")) + `<div class="list di-list">${decks.filter(d => match(d, st.q)).map(d => deckRow(ctx, d, st.sel.has(d.id))).join("")}</div>` +
      `<div class="di-keys"><button class="key on" data-clip${n ? "" : " disabled"}>${esc(tr("Copy to clipboard"))}</button>` +
      `<button class="key" data-file${n ? "" : " disabled"}>${esc(n <= 1 ? tr("Save as text file …") : ctx.t("di_save_n", { n }))}</button>` +
      `<button class="key" data-csv${n ? "" : " disabled"}>${esc(n <= 1 ? ctx.t("di_csv") : ctx.t("di_csv_n", { n }))}</button></div>` +
      `<div class="io-ctext">${ctHtml(ctx, true, st.text)}</div>` +
      (st.info ? `<p class="di-info">${esc(st.info)}</p>` : "") + `</div>`;
  };
  const texts = () => decks.filter(d => st.sel.has(d.id)).map(d => [d, D.toText(d, rowsOf(ctx, d))]);
  el.onclick = async ev => {
    const b = ev.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.did) { const id = b.dataset.did; if (st.sel.has(id)) st.sel.delete(id); else st.sel.add(id); st.info = ""; return draw(); }
    if (b.dataset.ctext !== undefined) { st.text = !st.text; await ctSet(ctx, st.text); return draw(); }
    if (b.dataset.csv !== undefined) {   // our own CSV, one per deck (logic/deckcsv.js = decks.to_csv)
      const { toCsv } = await import("../logic/deckcsv.js");
      const chosen = decks.filter(d => st.sel.has(d.id)), used = new Set();
      for (const d of chosen) {
        let stem = d.name.replace(/[<>:"/\\|?*]+/g, "").trim().slice(0, 80) || "deck", name = `${stem}.csv`, k = 2;
        while (used.has(name)) name = `${stem} (${k++}).csv`;
        used.add(name);
        download(new Blob([toCsv(d, rowsOf(ctx, d), ctText(ctx, st.text))], { type: "text/csv;charset=utf-8" }), name);
        await new Promise(r => setTimeout(r, 250));
      }
      st.info = chosen.length === 1 ? ctx.t("di_saved") : ctx.t("di_saved_n", { n: chosen.length });
      return draw();
    }
    const items = texts();
    if (!items.length) return;
    if (b.dataset.clip !== undefined) {
      const text = items.length === 1 ? items[0][1] : items.map(([d, t]) => `// ${d.name}\n${t}`).join("\n\n");
      try {
        await navigator.clipboard.writeText(text);
        st.info = items.length === 1 ? tr("✓ In the clipboard – e.g. paste it in Moxfield under “Import”.") : ctx.t("di_clip_n", { n: items.length });
      } catch { st.info = ctx.t("di_copy_failed"); }
    } else if (b.dataset.file !== undefined) {   // one .txt per deck (the browser saves to Downloads)
      const used = new Set();
      for (const [d, t] of items) {
        let stem = d.name.replace(/[<>:"/\\|?*]+/g, "").trim().slice(0, 80) || "deck", name = `${stem}.txt`, k = 2;
        while (used.has(name)) name = `${stem} (${k++}).txt`;
        used.add(name);
        download(new Blob([t], { type: "text/plain;charset=utf-8" }), name);
        await new Promise(r => setTimeout(r, 250));
      }
      st.info = items.length === 1 ? ctx.t("di_saved") : ctx.t("di_saved_n", { n: items.length });
    }
    draw();
  };
  el.oninput = ev => { if (ev.target.matches("[data-q]")) { st.q = ev.target.value; const pos = ev.target.selectionStart; draw(); const q = el.querySelector("[data-q]"); q.focus(); try { q.setSelectionRange(pos, pos); } catch { /* search */ } } };
  draw();
}
function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ---------- the deck image ----------
export async function renderDeckShare(el, ctx, ids = null) {
  const decks = await decksOf(ctx);
  const coll = await Collection.load(ctx.store);
  const own = P.ownedMaps(coll.items);
  const priced = pricesOn(await ctx.store.global.get("settings", "orbit").catch(() => null));
  const st = { sel: preset(decks, ids, false), q: "", title: "", coverOpen: false, coverQ: "", url: "", blob: null, info: "", tok: 0 };
  const chosen = () => decks.filter(d => st.sel.has(d.id));
  const items = () => chosen().map(d => {
    const rows = rowsOf(ctx, d), a = D.analyze(d, rows, own.id, own.name, { game: gk(ctx), db: ctx.cards.deckDb?.(d.format) });
    return { name: d.name, format: fmtName(ctx, d.format), bracket: d.format === "commander" ? a.bracket : null, covers: coverRows(d, rows),
             identity: a.identity || [..."WUBRG"].filter(c => a.colors?.[c]).join(""), curve: a.curve, roles: a.roles,
             combos: (a.combos || []).length, game_changers: a.game_changers, count: a.count, size: a.size, price: a.price,
             avg_mv: a.avg_mv, owned_pct: a.count ? Math.round(100 * a.owned / a.count) : null, built: !!d.built };
  });
  const render = async () => {
    const tok = ++st.tok;
    const its = items();
    if (st.url) URL.revokeObjectURL(st.url);
    st.url = ""; st.blob = null;
    draw();
    if (!its.length) return;
    const blob = await drawDeckImage(its, { ctx, title: st.title, priced, game: gk(ctx) });
    if (tok !== st.tok) return;
    st.blob = blob; st.url = blob ? URL.createObjectURL(blob) : "";
    draw();
  };
  const coverList = d => {   // importview.cover_rows: the default first, then every card of the deck once
    const rows = rowsOf(ctx, d), q = st.coverQ.trim().toLowerCase(), seen = new Set();
    const out = [["", "↺  " + tr("Default (commander or suggestion)")]];
    for (const sid of [...(d.commanders || []), ...d.cards.map(c => c.sid)]) {
      const r = rows[sid];
      if (!r || seen.has(r.name) || (q && !r.name.toLowerCase().includes(q))) continue;
      seen.add(r.name);
      out.push([sid, (d.cover === sid ? "✓  " : "") + r.name]);
    }
    return out;
  };
  const draw = () => {
    if (!decks.length) { el.innerHTML = `<p class="di-note">${esc(ctx.t("di_none"))}</p>`; return; }
    const ch = chosen(), one = ch.length === 1;
    let html = `<div class="di"><p class="di-note">${esc(tr("One deck: a big image with cover card, curve, roles and combos. Several decks: your lineup side by side. You write the message yourself in the chat."))}</p>` +
      searchBox(st.q, tr("Search decks …")) + `<div class="list di-list">${decks.filter(d => match(d, st.q)).map(d => deckRow(ctx, d, st.sel.has(d.id))).join("")}</div>` +
      `<label class="di-field"><span>${esc(tr("Heading"))}</span><input class="search" data-title maxlength="80" value="${esc(st.title)}" placeholder="${esc(one ? tr("Deck name") : tr("My lineup"))}"></label>`;
    if (one) {
      const d = ch[0], rows = rowsOf(ctx, d), cov = coverRows(d, rows);
      const how = d.cover ? tr("own choice") : d.commanders?.length ? tr("Commander") : tr("Suggestion");
      html += `<div class="di-cover"><span>${esc(ctx.t("di_cover", { names: cov.map(r => r.name).join(" + ") || "–", how }))}</span>` +
        `<button class="key${st.coverOpen ? " on" : ""}" data-coveropen>${esc(tr("Change cover card …"))}</button></div>`;
      if (st.coverOpen) {
        html += `<input class="search di-q" type="search" data-coverq value="${esc(st.coverQ)}" placeholder="${esc(tr("Search a card in the deck …"))}">` +
          `<div class="list di-covers">${coverList(d).map(([sid, text]) => `<button class="lrow" data-cover="${esc(sid)}"><span>${esc(text)}</span></button>`).join("")}</div>`;
      }
    }
    html += ch.length ? (st.url ? `<img class="di-img" alt="" src="${st.url}">` : `<div class="di-img wait"></div>`)
                      : `<p class="di-note">${esc(tr("Tick at least one deck above."))}</p>`;
    html += `<div class="di-keys"><button class="key on" data-share${st.blob ? "" : " disabled"}>${esc(tr("Share image"))}</button></div>` +
      (st.info ? `<p class="di-info">${esc(st.info)}</p>` : "") + `</div>`;
    el.innerHTML = html;
  };
  let tm = null;
  el.oninput = ev => {
    const t = ev.target, keep = () => { const pos = t.selectionStart, sel = t.dataset.q !== undefined ? "[data-q]" : t.dataset.coverq !== undefined ? "[data-coverq]" : "[data-title]";
      draw(); const n = el.querySelector(sel); n?.focus(); try { n?.setSelectionRange(pos, pos); } catch { /* search */ } };
    if (t.matches("[data-q]")) { st.q = t.value; keep(); }
    else if (t.matches("[data-coverq]")) { st.coverQ = t.value; keep(); }
    else if (t.matches("[data-title]")) { st.title = t.value; clearTimeout(tm); tm = setTimeout(() => render().then(() => { const n = el.querySelector("[data-title]"); n?.focus(); }), 400); }
  };
  el.onclick = async ev => {
    const b = ev.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.did) {
      const id = b.dataset.did;
      if (st.sel.has(id)) st.sel.delete(id); else st.sel.add(id);
      if (st.sel.size !== 1) st.coverOpen = false;
      st.info = "";
      return render();
    }
    if (b.dataset.coveropen !== undefined) { st.coverOpen = !st.coverOpen; st.coverQ = ""; return draw(); }
    if (b.dataset.cover !== undefined) {   // pick_cover: saved on the deck – the tile shows the same title card
      const d = chosen()[0];
      if (!d) return;
      if (b.dataset.cover) d.cover = b.dataset.cover; else delete d.cover;
      await D.save(ctx.store, d);
      st.coverOpen = false;
      return render();
    }
    if (b.dataset.share !== undefined && st.blob) {
      const how = await share(st.blob, (st.title || (chosen().length === 1 ? chosen()[0].name : ctx.t("di_share_name"))).replace(/[^\w\- ]+/g, "").slice(0, 60) || "bentcorner");
      st.info = how === "saved" ? ctx.t("di_saved") : how === "shared" ? ctx.t("di_shared") : "";
      draw();
    }
  };
  draw();
  render();
}

// ---------- drawing (collection/deckshare.py render: _single / _lineup) ----------
const W = 1600, H = 900;
const CREDIT = { mtg: "Card images © Wizards of the Coast · via Scryfall · unofficial fan content" };
// deckshare.py: Magic's mana colours (games/base.py color_hex), its greys
const MANA = { W: "#f4ecc8", U: "#4a90d9", B: "#8c7f86", R: "#e0553d", G: "#3f9b5a", C: "#b6b6b6", M: "#d7b46a" };
const INK = "#eeeeee", MUTED = "#8e8e8e", DIM = "#5e5e5e";
export async function drawDeckImage(items, { ctx, title = "", priced = true, game = "mtg" } = {}) {
  if (!items.length) return null;
  title = String(title || "").trim();
  const imgOf = r => (game === "mtg" && r ? ctx.cards.image(r, "normal") : "");
  const covers = items.flatMap(it => (it.covers || []).slice(0, 2));
  const pics = new Map(await Promise.all(covers.map(async r => [r.id, await loadImage(imgOf(r))])));
  const money = v => priced ? ctx.money({ eur: v, usd: v }) : "";
  const one = items.length === 1;
  let w = W, h = H, cols = 1, rowsN = 1, ch = 640, cw = ch * 63 / 88, gap = 46;
  if (!one) {
    cols = Math.min(items.length, 5); rowsN = Math.ceil(items.length / cols);
    ch = cols <= 4 ? 430 : 380; cw = ch * 63 / 88;
    w = Math.max(1200, Math.round(2 * 70 + cols * cw + (cols - 1) * gap));
    h = Math.round(190 + rowsN * (ch + 140) + 40);
  }
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  const font = (px, bold = true, display = true) => `${bold ? 600 : 400} ${px}px ${display ? '"Barlow", sans-serif' : '"Inter", system-ui, sans-serif'}`;
  // the background: two soft lights in the deck's colours (colourless: grey) – _background
  const ident = one ? (items[0].identity || "") : [..."WUBRG"].filter(c => items.some(it => (it.identity || "").includes(c))).join("");
  const lights = [...ident].map(c => MANA[c]);
  if (!lights.length) lights.push("#9a9a9a");
  g.fillStyle = BG; g.fillRect(0, 0, w, h);
  for (const [x, y, rad, colr] of [[w * 0.42, h * 0.45, w * 0.42, lights[0]], [w * 0.95, h * 0.95, w * 0.45, lights[lights.length - 1]]]) {
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, rgba(colr, 40 / 255)); gr.addColorStop(1, rgba(colr, 0));
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }
  const fit = (text, max) => { let s = String(text || ""); if (g.measureText(s).width <= max) return s; while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1); return s + "…"; };
  const rounded = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + ww, y, x + ww, y + hh, r); g.arcTo(x + ww, y + hh, x, y + hh, r); g.arcTo(x, y + hh, x, y, r); g.arcTo(x, y, x + ww, y, r); g.closePath(); };
  const card = (x, y, ww, hh, r, name, glow = null) => {   // glow: a mana colour behind the cover card
    if (glow) { const gr = g.createRadialGradient(x + ww / 2, y + hh / 2, 0, x + ww / 2, y + hh / 2, ww); gr.addColorStop(0, rgba(glow, 70 / 255)); gr.addColorStop(1, rgba(glow, 0)); g.fillStyle = gr; g.fillRect(x - ww, y - ww * 0.5, ww * 3, hh + ww); }
    const im = r ? pics.get(r.id) : null, rad = ww * 0.045;
    g.save(); rounded(x, y, ww, hh, rad); g.clip();
    g.fillStyle = "#1e1e1e"; g.fillRect(x, y, ww, hh);
    if (im) { const k = Math.min(ww / im.naturalWidth, hh / im.naturalHeight); g.drawImage(im, x + (ww - im.naturalWidth * k) / 2, y + (hh - im.naturalHeight * k) / 2, im.naturalWidth * k, im.naturalHeight * k); }
    else { g.fillStyle = "#aaaaaa"; g.font = font(Math.max(14, Math.round(ww * 0.07))); g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(fit(name, ww - 28), x + ww / 2, y + hh / 2); g.textAlign = "left"; }
    g.restore();
  };
  const pips = (x, y, idt, size = 30) => {   // the identity as round mana symbols (_pips)
    g.font = font(Math.round(size * 0.55)); g.textAlign = "center"; g.textBaseline = "middle";
    [...(idt || "C")].forEach((ch2, i) => {
      const cx = x + i * (size + 6) + size / 2, cy = y + size / 2;
      g.beginPath(); g.arc(cx, cy, size / 2, 0, Math.PI * 2); g.fillStyle = MANA[ch2] || MANA.C; g.fill();
      g.fillStyle = "#111111"; g.fillText(ch2, cx, cy + 1);
    });
    g.textAlign = "left"; g.textBaseline = "middle";
    return (ident || "C").length * (size + 6);
  };
  const label = (x, y, text) => { g.fillStyle = MUTED; g.font = font(19, false, false); g.textBaseline = "middle"; g.fillText(String(text).toUpperCase(), x, y + 13); };
  const sub = it => [it.format || "", it.bracket ? ctx.t("di_bracket_est", { n: it.bracket }) : ""].filter(Boolean).join("  ·  ");
  g.textBaseline = "middle";
  if (one) {
    const it = { ...items[0], name: title || items[0].name };
    g.fillStyle = INK; g.font = font(54); g.fillText(fit(it.name, W - 560), 64, 82);
    g.fillStyle = MUTED; g.font = font(25, false, false); g.fillText(sub(it), 66, 135);
    const kpis = [[tr("Cards"), `${it.count || 0}` + (it.size ? ` / ${it.size}` : "")]]
      .concat(priced ? [[tr("Value"), money(it.price || 0)]] : [],
              [[tr("Ø mana value"), ctx.lang() === "de" ? (it.avg_mv || 0).toFixed(2).replace(".", ",") : (it.avg_mv || 0).toFixed(2)]],
              it.owned_pct != null ? [[tr("I own"), `${it.owned_pct} %`]] : []);
    let y = 196;
    for (const [l, v] of kpis) { label(66, y, l); g.fillStyle = INK; g.font = font(46); g.fillText(v, 64, y + 53); y += 92; }
    label(66, y + 6, tr("Colors")); pips(66, y + 38, it.identity);
    // built: a quiet chip at the bottom
    g.font = font(20); const bt = it.built ? tr("BUILT") : tr("NOT BUILT"), bw = g.measureText(bt).width + 30;
    const bcol = it.built ? "#e6e6e6" : "#8e8e8e";   // _chip: a tinted fill, a ring, the text in its colour
    rounded(66, H - 118, bw, 40, 20); g.fillStyle = rgba(bcol, 36 / 255); g.fill(); g.strokeStyle = bcol; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = bcol; g.textAlign = "center"; g.fillText(bt, 66 + bw / 2, H - 98); g.textAlign = "left";
    // the cover card(s) in the middle – a partner behind, lower (its artist/© line stays visible)
    const cv = it.covers || [], cx = 640;
    let rightX;
    const glow = MANA[(it.identity || "C")[0]];
    if (cv.length >= 2) { card(cx + 70, 250, cw * 0.9, ch * 0.9, cv[1], cv[1].name); card(cx - 40, 190, cw * 0.9, ch * 0.9, cv[0], cv[0].name, glow); rightX = cx + 70 + cw * 0.9 + 60; }
    else if (cv.length) { card(cx - 40, 196, cw, ch, cv[0], cv[0].name, glow); rightX = cx - 40 + cw + 70; }
    else rightX = cx + cw + 30;
    // right: curve, roles, combos, Game Changers
    const x = rightX, ww = W - rightX - 64;
    y = 196;
    label(x, y, tr("Mana curve"));
    const curve = (it.curve || []).slice(0, 8).concat(Array(8).fill(0)).slice(0, 8), top = Math.max(...curve, 1), bw2 = (ww - 7 * 8) / 8;
    curve.forEach((n, i) => {
      const bh = Math.max(96 * n / top, 3), bx = x + i * (bw2 + 8);
      rounded(bx, y + 36 + 96 - bh, bw2, bh, 3); g.fillStyle = n ? "#d8d8d8" : "#2a2a2a"; g.fill();
      g.fillStyle = DIM; g.font = font(15, false, false); g.textAlign = "center"; g.fillText(i === 7 ? "7+" : String(i), bx + bw2 / 2, y + 146); g.textAlign = "left";
    });
    y += 182;
    label(x, y, tr("Roles"));
    const roles = it.roles || {}, shownRoles = [["Ramp", "Ramp"], ["Kartenziehen", tr("Card draw")], ["Removal", "Removal"], ["Board Wipes", tr("Board wipes")]];
    const rtop = Math.max(...shownRoles.map(([k]) => roles[k] || 0), 10);
    y += 34;
    for (const [k, l] of shownRoles) {
      const n = roles[k] || 0;
      g.fillStyle = "#bdbdbd"; g.font = font(18, false, false); g.fillText(l, x, y + 12);
      rounded(x + 150, y + 7, ww - 200, 10, 5); g.fillStyle = "#2a2a2a"; g.fill();
      if (n) { rounded(x + 150, y + 7, Math.max(10, (ww - 200) * Math.min(1, n / rtop)), 10, 5); g.fillStyle = "#d8d8d8"; g.fill(); }
      g.fillStyle = INK; g.font = font(18); g.textAlign = "right"; g.fillText(String(n), x + ww, y + 12); g.textAlign = "left";
      y += 34;
    }
    y += 18;
    label(x, y, tr("Combos")); g.fillStyle = INK; g.font = font(40); g.fillText(String(it.combos || 0), x, y + 50);
    const gcs = it.game_changers || [];
    if (gcs.length) {
      y += 92; label(x, y, tr("Game Changers")); y += 34;
      let cx2 = x;
      for (const name of gcs.slice(0, 4).concat(gcs.length > 4 ? [`+${gcs.length - 4}`] : [])) {
        g.font = font(16); const t = fit(name, ww - 40), tw = g.measureText(t).width + 30;
        if (cx2 + tw > x + ww && cx2 > x) { cx2 = x; y += 46; }
        const gcol = name.startsWith("+") ? "#8e8e8e" : "#d0d0d0";
        rounded(cx2, y, tw, 36, 18); g.fillStyle = rgba(gcol, 36 / 255); g.fill(); g.strokeStyle = gcol; g.lineWidth = 1.4; g.stroke();
        g.fillStyle = gcol; g.textAlign = "center"; g.fillText(t, cx2 + tw / 2, y + 18); g.textAlign = "left";
        cx2 += tw + 8;
      }
    }
  } else {   // the lineup
    g.fillStyle = INK; g.font = font(50); g.fillText(fit(title || tr("My lineup"), w - 520), 64, 81);
    g.fillStyle = MUTED; g.font = font(24, false, false); g.fillText(ctx.t("di_n_decks", { n: items.length }), 66, 130);
    const rowW = cols * cw + (cols - 1) * gap;
    items.forEach((it, i) => {
      const cI = i % cols, rI = Math.floor(i / cols), inRow = Math.min(cols, items.length - rI * cols);
      const x0 = inRow < cols ? (w - (inRow * cw + (inRow - 1) * gap)) / 2 : (w - rowW) / 2;
      const x = x0 + cI * (cw + gap), y = 190 + rI * (ch + 140);
      const cv = it.covers || [], partner = cv.length >= 2;
      if (partner) card(x + 26, y + 22, cw, ch, cv[1], cv[1].name);
      card(x, y, cw, ch, cv[0] || null, cv[0]?.name || it.name);
      const dy = partner ? 24 : 0;
      g.textAlign = "center";
      g.fillStyle = INK; g.font = font(24); g.fillText(fit(it.name, cw + 20), x + cw / 2, y + ch + 36 + dy);
      g.fillStyle = MUTED; g.font = font(18, false, false); g.fillText(sub(it), x + cw / 2, y + ch + 67 + dy);
      g.textAlign = "left";
      const pw = (it.identity || "C").length * 28 - 6;
      pips(x + cw / 2 - pw / 2, y + ch + 88 + dy, it.identity, 22);
    });
  }
  // with Magic card images on it: the rights holders' notice (legal 03.11.), small and grey, bottom left
  if (CREDIT[game] && [...pics.values()].some(Boolean)) {
    g.fillStyle = MUTED; g.font = font(17, false, false); g.textBaseline = "middle"; g.fillText(fit(CREDIT[game], w - 72 - 340), 66, h - 35);
  }
  // the profile top right (deckshare._profile: back 84 high at 46, name 28 at 56–94, "plays" 19 at 94–122)
  drawProfile(g, await profileOf(ctx.store), { right: w - 64, top: 46, h: 84, gap: 18, nameY: 75, namePx: 28, labelY: 108,
                                               labelPx: 19, label: tr("plays"), ink: INK, muted: MUTED });
  await drawLockup(g, w - 56, h - 26, 22, true, 0.5);   // the image is always dark
  return new Promise(ok => c.toBlob(b => ok(b), "image/png"));
}
