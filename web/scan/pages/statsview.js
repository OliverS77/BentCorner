// Bent°Corner Web – the statistics (the desktop's StatsPage: ui/statsview.py layout + ChartView), made for the phone:
// tabs Logs · Trade · Collection, the filter (pack types, tags) for Logs, each tab as the desktop's questions
// ("Is opening worth it?" …) with a key statement, key figures and plain greyscale charts (bars, rings, a line).
// The numbers: logic/stats.js (charts.py/statsview.py 1:1). Orbit Core: no money at all, only counts (legal 03.11.).
import * as St from "../logic/stats.js";
import * as S from "../logic/sessions.js";
import { Collection, langShort } from "../logic/collection.js";
import { Trade } from "../logic/trade.js";
import { esc, tr, foldMore } from "../i18n.js";
import { veilHtml, PRICES_NOTE } from "../veil.js";

let ctx = null, view = null;
// what the user picked here (kept while the app runs): tab, pack types (null = those that count), tags, bar mode, log
const pick = { tab: "sessions", types: null, tags: [], filterOpen: false, bars: "total", cum: "then", sid: null };

export function bind(c, v) { ctx = c; view = v; }   // v: {root, money, priced, day, titleOf, cardsWord, go, redraw}

const t = (k, vars) => ctx.t(k, vars);
const packs = n => n === 1 ? t("ses_pack1") : t("ses_packs", { n });
const cards = n => n === 1 ? t("ses_card1") : t("ses_cards", { n });
// "1 foil", not "1 foils": the singular has its own key (<key>1)
const count = (key, n, vars = {}) => n === 1 ? t(key + "1", vars) : t(key, { n, ...vars });
const fact = (key, n) => [n === 1 ? t(key + "1") : t(key), String(n)];   // "1 Log", "2 Logs"
const pct = v => (v >= 0 ? "+" : "−") + Math.abs(v).toFixed(0) + " %";   // statsview._pct
const num = v => String(Math.round(v));
const shades = ["var(--hi)", "var(--text2)", "var(--muted)", "var(--dim)", "var(--line2)", "var(--line)"];
const dateShort = s => new Intl.DateTimeFormat(ctx.lang() === "de" ? "de-DE" : "en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(new Date(s * 1000));
const monthYear = s => new Intl.DateTimeFormat(ctx.lang() === "de" ? "de-DE" : "en-GB", { month: "2-digit", year: "numeric" }).format(new Date(s * 1000));

// ---------- building blocks ----------
// facts: [label, value, labelFirst] – "3 Logs", but "Since 11/2026"; text: the value is words ("Still empty"), smaller
const hero = (kicker, value, sentence, facts = [], text = false) =>
  `<div class="st-hero"><div class="st-kick">${esc(kicker)}</div><div class="st-big${text ? " text" : ""}">${esc(value)}</div>` +
  (sentence ? `<p class="st-say">${sentence}</p>` : "") +
  (facts.length ? `<div class="st-facts">${facts.map(([l, v, first]) => first ? `<span>${esc(l)} <b>${esc(v)}</b></span>` : `<span><b>${esc(v)}</b> ${esc(l)}</span>`).join("")}</div>` : "") + `</div>`;
const kpis = items => `<div class="st-kpis">` + items.map(([l, v, sub]) =>
  `<div class="st-kpi"><span class="st-kl">${esc(l)}</span><span class="st-kv">${esc(v)}</span>${sub ? `<span class="st-ks">${esc(sub)}</span>` : ""}</div>`).join("") + `</div>`;
const section = (n, q, say) => `<div class="st-sec"><span class="st-n">${n}</span><div><h3>${esc(q)}</h3><p>${esc(say)}</p></div></div>`;
const card = (title, sub, body, extra = "") => `<div class="st-card"><div class="st-ch"><b>${esc(title)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}${extra}</div>${body}</div>`;
const empty = () => `<p class="st-none">${esc(t("st_nodata"))}</p>`;
// horizontal bars: [label, value, extra, sid?] – value as money (or a count)
function hbars(rows, { money = true } = {}) {
  if (!rows.length) return empty();
  const max = Math.max(...rows.map(r => r[1]), 1e-9);
  return `<div class="st-hb">` + rows.map(([l, v, extra, sid]) =>
    `<${sid ? `button data-sid="${esc(sid)}"` : "div"} class="st-hr"><span class="st-hl">${esc(l)}</span><span class="st-hv">${esc(money ? view.money(v) : num(v))}</span>` +
    `<span class="st-track"><i style="width:${(v / max * 100).toFixed(1)}%"></i></span>${extra ? `<span class="st-hx">${esc(extra)}</span>` : ""}</${sid ? "button" : "div"}>`).join("") + `</div>`;
}
// a ring of shares with the key figure inside: parts [label, count]
function donut(parts, center, centerLabel) {
  parts = parts.filter(p => p[1]);
  if (!parts.length) return empty();
  const total = parts.reduce((s, p) => s + p[1], 0);
  let at = 0;
  const stops = parts.map(([, n], i) => { const a = at; at += n / total * 360; return `${shades[i % shades.length]} ${a.toFixed(2)}deg ${at.toFixed(2)}deg`; });
  return `<div class="st-donut"><div class="st-ring" style="background:conic-gradient(${stops.join(",")})"><div><b>${esc(center)}</b><span>${esc(centerLabel)}</span></div></div>` +
    `<div class="st-legend">${parts.map(([l, n], i) => `<span><i style="background:${shades[i % shades.length]}"></i>${esc(l)}<b>${num(n)}</b></span>`).join("")}</div></div>`;
}
// columns: the histogram's bins
function columns(h, unit) {
  if (!h.bins.length) return empty();
  const max = Math.max(...h.bins, 1);
  const lab = i => h.edges[i + 1] === Infinity ? `${h.edges[i]}+` : `${h.edges[i]}–${h.edges[i + 1]}`;
  return `<div class="st-cols">` + h.bins.map((n, i) => `<div class="st-col"><span class="st-cn">${n || ""}</span><i style="height:${(n / max * 100).toFixed(1)}%"></i>` +
    `<span class="st-cl">${esc(lab(i))}</span></div>`).join("") + `</div><p class="st-cap">${esc(t("st_hist_avg", { avg: view.money(h.avg), n: h.bins.reduce((a, b) => a + b, 0), unit }))}</p>`;
}
// a line over time: value (filled) and spend (line) – cumulative
function line(pts) {
  if (pts.length < 2) return empty();
  const W = 320, H = 140, max = Math.max(...pts.map(p => Math.max(p[1], p[2])), 1e-9);
  const x = i => (i / (pts.length - 1) * W).toFixed(1), y = v => (H - v / max * (H - 8)).toFixed(1);
  const val = pts.map((p, i) => `${x(i)},${y(p[1])}`).join(" "), paid = pts.map((p, i) => `${x(i)},${y(p[2])}`).join(" ");
  const last = pts[pts.length - 1];
  return `<svg class="st-line" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">` +
    `<polygon points="0,${H} ${val} ${W},${H}"/><polyline class="v" points="${val}"/>` +
    (last[2] ? `<polyline class="p" points="${paid}"/>` : "") + `</svg>` +
    `<div class="st-lk"><span><i class="v"></i>${esc(t("st_value_sum", { v: view.money(last[1]) }))}</span>` +
    (last[2] ? `<span><i class="p"></i>${esc(t("st_paid_sum", { v: view.money(last[2]) }))}</span>` : "") + `</div>`;
}
const seg = (name, modes, on) => `<span class="seg st-seg">${modes.map(([k, l]) => `<button data-${name}="${k}"${k === on ? ' class="on"' : ""}>${esc(l)}</button>`).join("")}</span>`;

// ---------- the page ----------
export async function draw(all) {
  const tabs = [["sessions", t("st_tab_logs")], ["trade", t("st_tab_trade")], ["collection", t("st_tab_coll")]];
  let html = `<div class="seg st-tabs">${tabs.map(([k, l]) => `<button data-sttab="${k}"${k === pick.tab ? ' class="on"' : ""}>${esc(l)}</button>`).join("")}</div>`;
  if (pick.tab === "trade") html += await tradeTab();
  else if (pick.tab === "collection") html += await collectionTab();
  else html += sessionsTab(all);
  return html;
}

function sessionsTab(all) {
  all = all.filter(S.countsInStats);   // like the desktop (app.py: set_sessions): no imports, no trades/purchases
  const game = ctx.game?.key || "mtg";
  const hit = Number(ctx.prefs?.hit ?? 0.5);
  const priceNow = view.priced && ctx.prices?.day ? c => ctx.prices.get(c.id, c.finish || (c.foil ? "foil" : "nonfoil"))?.eur ?? null : null;
  const d = St.sessionsTab(all, { types: pick.types, tags: pick.tags, hit, game, priceNow, packTypes: ptypes.length ? ptypes : undefined });
  let html = filterBar(d);
  if (!d.n) return html + hero(t("ses_sessions_h"), t("st_no_logs"), esc(t("st_no_logs_say")), [], true);
  const facts = [fact("ses_sessions_h", d.n)].concat(d.packsOn ? [fact("ses_packs_h", d.d.packs)] : [],
    [fact("ses_cards_h", d.d.cards)], d.since ? [[t("st_since"), monthYear(d.since), true]] : []);
  if (!view.priced) {   // Core: the counts and why the rest is missing (the desktop's Orbit sentence)
    return html + hero(t("ses_sessions_h"), String(d.n), "", facts) +
      veilHtml(PRICES_NOTE);   // Web-B: like the desktop's PriceVeil
  }
  const m = view.money;
  const say = d.profit !== null
    ? t((d.packsOn ? "st_say_paid_packs" : "st_say_paid_cards") + (d.n === 1 ? "1" : ""), { n: d.n, packs: d.d.packs, cards: d.d.cards, value: m(d.d.total) }) +
      ` <b>${esc(pct(d.ratio))}</b> ` + esc(t(d.ratio >= 0 ? "st_more_paid" : "st_less_paid"))
    : t((d.packsOn ? "st_say_value_packs" : "st_say_value_cards") + (d.n === 1 ? "1" : ""), { n: d.n, packs: d.d.packs, cards: d.d.cards });
  html += d.profit !== null ? hero(t("ses_balance"), (d.profit >= 0 ? "+" : "−") + m(Math.abs(d.profit)), say, facts)
                            : hero(t("st_value_pulled"), m(d.d.total), say, facts);
  const best = d.pulls[0];
  html += kpis((d.packsOn ? [[t("ses_avg_pack"), m(d.avg), t("st_across_packs", { p: packs(d.dp.packs) })],
                             [t("st_hit_rate"), `${d.rate.toFixed(0)} %`, count("st_packs_hit", d.packsHit, { v: m(hit) })]]
                          : [[t("st_avg_card"), m(d.d.cards ? d.d.total / d.d.cards : 0), cards(d.d.cards)],
                             [t("st_hits"), String(d.cardsHit), t("st_cards_hit", { v: m(hit) })]])
    .concat([[t("st_value_today"), d.now !== null ? m(d.now) : "–", d.change !== null ? pct(d.change) + t("st_since_open") : t("st_needs_prices")],
             [t("st_best_pull"), best ? m(best.price) : "–", best ? best.name : ""]]));
  // 1 – is it worth it?
  const bars = St.sessionBars(d.d.sessions, pick.bars);
  const barModes = bars.modes.map(k => [k, t("st_mode_" + k)]);
  html += section(1, t(d.packsOn ? "st_q_worth_packs" : "st_q_worth"), t(d.packsOn ? "st_q_worth_packs_say" : "st_q_worth_say"));
  html += card(t("st_per_log"), t("st_per_log_sub"), hbars(bars.rows.slice().reverse().map(r =>
    [`${dateShort(r.ts)} ${r.title}`.trim(), r.v, r.paid && bars.mode !== "euro" ? t("st_spent_x", { v: m(r.paid) }) : "", r.id]),
    { money: bars.mode !== "euro" }), seg("bars", barModes, bars.mode));
  html += card(t("st_cum"), t("st_cum_sub"), line(St.cumulative(d.d.sessions)));
  if (d.packsOn) html += card(t("st_by_type"), "", hbars(d.byType.map(r => [typeName(r.key), r.avg,
    packs(r.packs) + (r.today !== null ? " · " + t("st_today_avg", { v: m(r.today) }) + (r.change !== null ? ` (${pct(r.change)})` : "") : "")])));
  else html += card(t("st_rarities"), cards(Object.values(d.d.rarity).reduce((a, b) => a + b, 0)), rarityDonut(d.d.rarity, d.d.foil));
  // 2 – what's in the packs?
  let n = 2;
  if (d.packsOn) {
    html += section(n++, t("st_q_inside"), t("st_q_inside_say"));
    html += card(t("st_pack_values"), t("st_pack_values_sub"), columns(d.hist, t("ses_packs_h")));
    html += card(t("st_rarities"), cards(Object.values(d.d.rarity).reduce((a, b) => a + b, 0)), rarityDonut(d.d.rarity, d.d.foil));
    html += card(t("st_by_set"), t("st_by_set_sub"), hbars(d.bySet.map(r => [r.code, r.avg, t("st_set_x", { p: packs(r.packs), v: m(r.total) })])));
  }
  // 3 – highlights
  html += section(n++, t("st_q_high"), t("st_q_high_say"));
  html += card(t("st_top_pulls"), "", hbars(d.pulls.map(p => [p.name + (p.card.foil ? " ✦" : ""), p.price, `${p.code} · ${dateShort(p.ts)}`])));
  html += card(t("st_best_logs"), t("st_best_logs_sub"), hbars(d.best.map(s => [`${dateShort(s.started || 0)} ${view.titleOf(s)}`, s.stats.total,
    s.stats.packs ? t("st_best_x", { p: packs(s.stats.packs), v: m(s.stats.avg_pack) }) : cards(s.stats.cards), s.id])));
  // 4 – one log in detail
  const logs = [...d.data].sort((a, b) => (b.started || 0) - (a.started || 0));
  if (!logs.some(s => s.id === pick.sid)) pick.sid = logs[0]?.id || null;
  const one = St.detail(logs.find(s => s.id === pick.sid), d.avg, hit);
  html += section(n, t("st_q_one"), t(one?.isPacks ? "st_q_one_packs_say" : "st_q_one_say"));
  html += `<select class="search st-pick" data-pick>${logs.map(s => `<option value="${esc(s.id)}"${s.id === pick.sid ? " selected" : ""}>` +
    `${esc(`${dateShort(s.started || 0)} ${view.titleOf(s)} · ${m(s.stats.total)}`)}</option>`).join("")}</select>`;
  if (one) {
    const st = one.st;
    html += kpis((one.isPacks
      ? [[t("ses_value"), m(st.total), t("st_one_x", { p: packs(st.packs), c: cards(st.cards) })],
         [t("ses_avg_pack"), m(st.avg_pack), one.vs !== null ? pct(one.vs) + t("st_vs_avg") : ""],
         [t("st_hits"), String(one.hits), t("st_packs_hit2", { v: m(hit) })]]
      : [[t("ses_value"), m(st.total), cards(st.cards)],
         [t("st_avg_card"), m(st.cards ? st.total / st.cards : 0), ""],
         [t("st_hits"), String(one.hits), t("st_cards_hit", { v: m(hit) })]])
      .concat([[t("ses_balance"), st.profit !== null ? (st.profit >= 0 ? "+" : "−") + m(Math.abs(st.profit)) : "–",
                st.paid ? t("st_stake", { v: m(st.paid) }) : t("st_no_stake")]]));
    if (one.isPacks) html += card(t("st_pack_by_pack"), t("st_pack_by_pack_sub", { v: m(d.avg) }),
      hbars(one.packs.map((p, i) => [t("ses_pack_n", { n: i + 1 }), p.value, p.best ? `${p.best}${p.bestPrice ? " · " + m(p.bestPrice) : ""}` : ""])));
    html += card(t("st_one_best"), "", hbars(one.top.map(c => [(c.n > 1 ? `${c.n}× ` : "") + c.name + (c.foil ? " ✦" : ""), c.price,
      `${String(c.set || "").toUpperCase()}${c.rarity ? " · " + c.rarity[0].toUpperCase() + c.rarity.slice(1) : ""}`])));
  }
  return html;
}

// the pack types (the game's + your own, pages/sessions.js loads them): their names as the desktop shows them
let ptypes = [];
export function setPackTypes(list, label) { ptypes = list || []; ptLabel = label || (n => n); }
let ptLabel = n => n;
const typeName = k => { const x = ptypes.find(y => y.key === k) || St.PACK_TYPES.find(y => y.key === k); return x ? ptLabel(x.name) : k; };
const RAR = { mythic: "Mythic", rare: "Rare", uncommon: "Uncommon", common: "Common", special: "Special" };
const rarityDonut = (rar, foil) => {
  const total = Object.values(rar).reduce((a, b) => a + b, 0) || 1;
  return donut(St.RARITIES.map(k => [RAR[k], rar[k] || 0]), `${(foil / total * 100).toFixed(0)} %`, "Foil");
};

// the filter (Logs tab): pack types (only those in your logs; on = counts) and tags – brightness, no ticks
function filterBar(d) {
  if (!d.hasPacks && !d.tags.length) return "";
  const names = d.sel.map(typeName);
  const sum = d.hasPacks ? t("st_filter") + (names.length ? names.join(", ") : t("st_no_types")) + (pick.tags.length ? "  ·  " + pick.tags.join(", ") : "")
                         : t("st_filter") + (pick.tags.length ? pick.tags.join(", ") : t("st_all_logs"));
  let html = `<button class="key wide st-filter${pick.filterOpen ? " on" : ""}" data-stfilter>${esc(sum)}<span class="ses-chev">${pick.filterOpen ? "▴" : "▾"}</span></button>`;
  if (!pick.filterOpen) return html;
  html += `<div class="st-fpanel">`;
  if (d.hasPacks) html += `<div class="st-fl">${esc(t("st_pack_types"))}</div><div class="chips">` +
    d.present.map(k => `<button class="pill${d.sel.includes(k) ? " on" : ""}" data-sttype="${esc(k)}">${esc(typeName(k))}</button>`).join("") +
    `<button class="pill st-default" data-stdefault>${esc(t("st_default"))}</button></div>`;
  if (d.tags.length) html += `<div class="st-fl">${esc(t("st_tags"))}</div><div class="chips">` +
    d.tags.map(x => `<button class="pill${pick.tags.includes(x) ? " on" : ""}" data-sttag="${esc(x)}">${esc(x)}</button>`).join("") + `</div>`;
  html += `<p class="st-fnote">${esc(t(d.tags.length ? "st_tags_note" : "st_tags_where"))}</p></div>`;
  return html;
}

async function collectionTab() {
  const coll = await Collection.load(ctx.store);
  const c = St.collectionTab(coll.items);
  const m = view.money;
  if (!c.cards) return hero(t("st_coll"), t("st_still_empty"), esc(t("lt_coll_empty")), [], true) +
    foldMore(`<p class="st-say">${esc(t("st_coll_empty_say"))}</p>`);   // Weniger Text 2: the full sentence of before behind „More about it ›“
  const facts = [fact("ses_cards_h", c.cards), [t("st_unique"), String(c.unique)], fact("st_sets", c.sets),
                 fact("st_foils", c.foils), fact("st_langs", c.langs)];
  let html = view.priced
    ? hero(t("st_coll_value"), m(c.total), c.total ? t(c.unique > 10 ? "st_coll_say" : "st_coll_say_few", { n: c.cards, u: c.unique, s: c.sets, p: c.top10Share.toFixed(0) })
                                                     : t("st_coll_say0", { n: c.cards, s: c.sets }), facts)
    : hero(t("st_coll"), String(c.cards), "", facts);
  html += kpis((view.priced ? [[t("st_avg_card"), m(c.avg), t("st_all_cards")], [t("st_best_card"), c.best ? m(c.best.price) : "–", c.best?.name || ""]] : [])
    .concat([[t("st_foil_share"), `${c.foilShare.toFixed(0)} %`, count("st_foils_n", c.foils)],
             [t("st_not_en"), `${c.notEnglish.toFixed(0)} %`, count("st_langs_n", c.langs)]]));
  html += section(1, t("st_q_made"), t("st_q_made_say"));
  html += card(t("st_rarities"), "", donut(c.rarity.map(([k, n]) => [RAR[k] || k, n]), String(c.cards), t("ses_cards_h")));
  html += card(t("st_langs"), "", donut(c.languages.map(([k, n]) => [langShort(k), n]), String(c.langs), t("st_langs")));
  html += card(t("st_per_set"), "", hbars(c.bySet.map(([code, n]) => [code, n, ""]), { money: false }));
  if (!view.priced) return html + `<p class="ses-hint">${esc(tr("Core: Bent°Corner fetches no prices. Prices, marketplaces and price alerts come with Near Orbit."))}</p>`;
  html += section(2, t("st_q_value"), t("st_q_value_say"));
  html += card(t("st_top_cards"), "", hbars(c.top.map(it => [it.name + (it.foil ? " ✦" : ""), (it.foil ? it.eur_foil : it.eur) || 0,
    `${String(it.set || "").toUpperCase()} · ${langShort(it.lang)}`])));
  html += card(t("st_card_values"), t("st_card_values_sub"), columns(c.hist, t("ses_cards_h")));
  html += card(t("st_set_value"), "", hbars(c.setValue.map(([code, v, k]) => [code, v, cards(k)])));
  return html;
}

async function tradeTab() {
  const coll = await Collection.load(ctx.store);
  const tr_ = await Trade.load(ctx.store, coll);
  // what I want: the wishlists only (missing deck cards no longer count on their own – Oliver 08.12.2026, A6)
  // carddb.by_names: a card's price by its name (the first print of that exact name)
  // carddb.by_names: the newest normal print of that exact name (St.newestPrint) – its price comes with get() (a
  // search row carries none)
  const priceOf = name => {
    const c = (ctx.cards.find(name, { limit: 20 }) || []).find(x => x.name === name);
    if (!c) return null;
    const prints = ctx.cards.printsOf(c.id).map(r => ctx.cards.get(r.id) || r).filter(r => !r.lang || r.lang === "en");
    const p = St.newestPrint(prints.length ? prints : [ctx.cards.get(c.id) || c]);
    return p ? p.eur ?? p.eur_foil ?? null : null;
  };
  const d = St.tradeTab(coll.items, tr_, { priceOf });
  const m = view.money;
  if (d.empty) return hero(t("st_tab_trade"), t("st_trade_none"), esc(t("st_trade_none_say")), [], true);
  let say = t("st_trade_say", { n: d.tCount });
  if (d.sumMiss) say += " " + t(view.priced ? "st_trade_miss" : "st_trade_miss_np", { n: d.sumMiss, v: m(d.missValue) }) +
    (d.sumAvail ? " " + t(view.priced ? "st_trade_avail" : "st_trade_avail_np", { n: d.sumAvail, v: m(d.availValue) }) : "");
  const facts = [[t("st_for_trade"), String(d.tCount)], [t("st_missing"), String(d.sumMiss)], [t("st_friends"), String(d.friends)]];
  // the best partner (statsview: " Best match right now: <b>Anna</b>.") – in Core by the number of cards you get
  const fr = view.priced ? d.friendRows : [...d.friendRows].sort((a, b) => b.getN - a.getN);
  const best = fr[0] || null;
  if (best) say += " " + t("st_best_say", { name: `<b>${esc(best.name)}</b>` });
  let html = view.priced ? hero(t("st_trade_stock"), m(d.tValue), say, facts) : hero(t("st_trade_stock"), String(d.tCount), say, facts);
  if (view.priced) html += kpis([[t("st_trade_stock"), m(d.tValue), count("st_marked", d.tCount)],
                                 [t("st_wishlist"), m(d.missValue), count("st_missing_n", d.sumMiss)],
                                 [t("st_at_friends"), m(d.availValue), count("st_of_missing", d.sumAvail)],
                                 [t("st_best"), best ? best.name : "–", best ? t("st_best_get", { v: m(best.getSum) }) : t("st_best_none")]]);
  html += section(1, t("st_q_missing"), t("st_q_missing_say"));
  if (view.priced) html += card(t("st_missing_top"), "", hbars(d.missing.map(r => [r.name, r.value,
    r.who.length ? r.who.map(([nm, c]) => `${nm} (${c}×)`).join(", ") : t("st_nobody")])));
  html += card(t("st_where"), "", donut([[t("st_at_friends"), d.sumAvail], [t("st_nowhere"), d.sumMiss - d.sumAvail]],
    `${(d.sumAvail / Math.max(1, d.sumMiss) * 100).toFixed(0)} %`, t("st_available")));
  // "You get from …": a bar per friend (t_friends) – the desktop's hover text as the grey line under it
  if (fr.length) html += card(t("st_from"), "", hbars(fr.map(r => [r.name, view.priced ? r.getSum : r.getN,
    view.priced ? t("st_from_sub", { n: cards(r.getN), v: m(r.giveSum), k: cards(r.giveN) })
                : t("st_from_sub_np", { n: cards(r.getN), k: cards(r.giveN) })]),
    { money: view.priced }));
  html += section(2, t("st_q_offer"), t("st_q_offer_say"));
  if (view.priced) html += card(t("st_trade_top"), "", hbars(d.top.map(([it, n]) => [it.name + (it.foil ? " ✦" : ""), ((it.foil ? it.eur_foil : it.eur) || 0) * n,
    `${n}× · ${String(it.set || "").toUpperCase()}`])));
  html += card(t("st_trade_rar"), "", donut(d.rarity.map(([k, n]) => [RAR[k] || k, n]), String(d.tCount), t("ses_cards_h")));
  if (!view.priced) html += `<p class="ses-hint">${esc(tr("Core: Bent°Corner fetches no prices. Prices, marketplaces and price alerts come with Near Orbit."))}</p>`;
  return html;
}

// ---------- wiring ----------
export function wire(root) {
  const on = (sel, fn) => { for (const b of root.querySelectorAll(sel)) b.addEventListener("click", () => fn(b)); };
  on("[data-sttab]", b => { pick.tab = b.dataset.sttab; root.scrollTop = 0; view.redraw(); });
  on("[data-stfilter]", () => { pick.filterOpen = !pick.filterOpen; view.redraw(); });
  on("[data-sttype]", b => {
    const k = b.dataset.sttype, cur = pick.types ?? [...root.querySelectorAll("[data-sttype]")].filter(x => x.classList.contains("on")).map(x => x.dataset.sttype);
    pick.types = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k];
    view.redraw();
  });
  on("[data-stdefault]", () => { pick.types = null; pick.tags = []; view.redraw(); });
  on("[data-sttag]", b => { const x = b.dataset.sttag; pick.tags = pick.tags.includes(x) ? pick.tags.filter(y => y !== x) : [...pick.tags, x]; view.redraw(); });
  on("[data-bars]", b => { pick.bars = b.dataset.bars; view.redraw(); });
  on("button[data-sid]", b => view.go("#/sessions/" + encodeURIComponent(b.dataset.sid)));
  root.querySelector("[data-pick]")?.addEventListener("change", e => { pick.sid = e.target.value; view.redraw(); });
}
