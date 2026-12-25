// Building blocks of the "Trade" page – port of the desktop's collection/tradelib.py without Qt:
//   Browser       one column of cards with search, filter chips, grid/list and checking/unchecking.
//                 Rows: {key, name, set, number, lang, foil, count, price, db, tags, checked (true/false/null)}.
//   offerLayout   the trade offer as a receipt (what goes where – the same coordinates as the desktop's image),
//   drawOffer     draws that onto a canvas 2D context; the page turns it into a PNG and adds the ticket text
//                 (ticket.withPngText) – with the pixel code at the bottom it reads back in on the desktop too.
// Texts: English keys (TEXTS); the page passes its own t(key, vars) with the German ones.

import { eur as euro } from "./deckshare.js";
import { pySum } from "./py.js";
import * as ticket from "./ticket.js";

// 1234.5 -> "1.234,50 €", no price -> "–"
export const eur = v => (v == null ? "–" : euro(v));

export const LANG_SHORT = {
  en: "EN", de: "DE", fr: "FR", it: "IT", es: "ES", pt: "PT", ja: "JP", ko: "KR",
  ru: "RU", zhs: "CS", zht: "CT", ph: "PH", th: "TH", id: "ID",
};

export const TEXTS = {
  trl_info: "{n} cards · {v}",
  trl_info_all: "(All: {v})",
  trl_nothing_found: "Nothing found – change the search or filters.",
  trl_offer: "TRADE OFFER",
  trl_completion: "COMPLETION",
  trl_ticket_kind: "TRADE TICKET",
  trl_counter: "COUNTEROFFER {n}",
  trl_trade: "TRADE",
  trl_gets: "{name} gets",
  trl_nothing: "nothing",
  trl_more: "… and {n} more (in the code)",
  trl_total: "TOTAL",
  trl_money: "+ {m} from {payer} to {payee}",
  trl_balance: "BALANCE FOR {name}",
  trl_prices: "Prices: Cardmarket trend, no guarantee",
  trl_prices_conv: "Prices: TCGplayer, converted, no guarantee",
  trl_prices_both: "Prices: Cardmarket trend, ≈ TCGplayer converted, no guarantee",
  trl_prices_tcg: "Prices: TCGplayer, no guarantee",
  trl_ticket: "TICKET",
  trl_redeem: "Redeem: Bent°Corner → Trade → Import",
};

export const english = (key, vars = {}) =>
  (TEXTS[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

const count = r => Math.trunc(Number(r.count || 1)) || 1;

// The value of a side's rows, or null („–“) when it has cards and none of them has a price: 0,00 € would claim they
// are worth nothing (z51). No cards: 0. The desktop's tradelib.rows_sum.
export const rowsSum = rows => (rows.length && rows.every(r => r.price == null) ? null
  : rows.reduce((s, r) => s + (r.price || 0) * count(r), 0));   // added up one by one like the desktop (not sum())

// ---------- Cards of one column ----------
// settings: a plain object (the page keeps it); onChange() after every change, onChecks() when what is
// checked or visible changes (totals depend on it).
export class Browser {
  constructor(settings, key, { checkable = false, t = english, onChange = () => {}, onChecks = () => {} } = {}) {
    Object.assign(this, { settings, key, checkable, t, onChange, onChecks });
    this.allRows = []; this.rows = []; this.filters = []; this.exclusive = []; this.active = new Set();
    this.search = ""; this.info = ""; this.empty = ""; this.emptyText = "";
    const m = settings[`browse_${key}`];
    this.mode = m === "grid" || m === "list" ? m : "grid";
  }

  // --- Data ---
  setRows(rows, emptyText = "") {
    this.allRows = rows;
    this.emptyText = emptyText;
    this.refresh();
  }

  // filters: [[key, label, test(row)]] – several on = all must match.
  // exclusive: groups of keys that cannot be on at the same time (turning one on turns the others off).
  setFilters(filters, exclusive = []) {
    this.filters = filters;
    this.exclusive = exclusive.map(x => new Set(x));
    const keys = new Set(filters.map(f => f[0]));
    this.active = new Set([...this.active].filter(k => keys.has(k)));
    this.onChange();
  }

  setSearch(text) {
    if (text !== this.search) {
      this.search = text;
      this.refresh();
    }
  }

  chip(key, on) {
    if (on) {
      this.active.add(key);
      for (const group of this.exclusive)
        if (group.has(key)) for (const k of group) if (k !== key) this.active.delete(k);
    } else {
      this.active.delete(key);
    }
    this.refresh();
    this.onChecks();
  }

  shownRows() {
    const words = this.search.toLowerCase().split(/\s+/).filter(Boolean);
    const tests = this.filters.filter(f => this.active.has(f[0])).map(f => f[2]);
    return this.allRows.filter(r => {
      const hay = `${r.name} ${r.set} ${r.number}`.toLowerCase();
      if (words.length && !words.every(w => hay.includes(w))) return false;
      return tests.every(fn => fn(r));
    });
  }

  // checked cards that the filter currently shows
  checkedRows() {
    return this.shownRows().filter(r => r.checked);
  }

  refresh() {
    const rows = this.rows = this.shownRows();
    const n = rows.reduce((s, r) => s + count(r), 0);
    const valOf = rs => (rowsSum(rs) === null ? null : pySum(rs.map(r => (r.price || 0) * count(r)))), val = valOf(rows);
    if (this.checkable) {   // price of the checked cards, followed by all
      const ck = rows.filter(r => r.checked), chk = valOf(ck);
      this.info = this.t("trl_info", { n, v: eur(chk) }) + " " + this.t("trl_info_all", { v: eur(val) });
    } else {
      this.info = this.t("trl_info", { n, v: eur(val) });
    }
    this.empty = rows.length ? "" : (this.allRows.length ? this.t("trl_nothing_found") : this.emptyText);
    this.onChange();
  }

  setMode(mode, save = true) {
    this.mode = mode === "grid" || mode === "list" ? mode : "grid";
    if (save) this.settings[`browse_${this.key}`] = this.mode;
    this.onChange();
  }

  // --- Checking ---
  toggle(r) {
    r.checked = !r.checked;
    this.refresh();
    this.onChecks();
  }

  checkAll(on) {
    for (const r of this.shownRows()) r.checked = on;
    this.refresh();
    this.onChecks();
  }
}

// ---------- money in a ticket (desktop tradelib.money_text, lead/legal 06.11.2026) ----------
// The amount as the proposal of whoever made this version – also in Orbit's Core: a sum a friend entered is no market
// value, hiding it would hide part of the deal. No card values, no sums, no balance. -> [key, vars] for the page's t()
// (i18n/trade.js tw_*), or null without money.
export function moneyText(tk, myId) {
  const m = tk ? ticket.moneyFromMe(tk, myId) : 0.0;   // + I pay, − I get
  if (Math.abs(m) < 0.01) return null;
  if (ticket.kind(tk) === "f") {   // closing ticket: the deal is agreed – who pays whom, nobody "wants" (lead 06.11.)
    const sd = ticket.side(tk, myId), other = (sd && sd[2][1]) || "";
    if (m > 0) return other ? ["tw_you_pay", { v: eur(m), name: other }] : ["tw_you_pay_friend", { v: eur(m) }];
    return other ? ["tw_pays_you", { v: eur(-m), name: other }] : ["tw_friend_pays_you", { v: eur(-m) }];
  }
  if ((tk.f || ["", ""])[0] === myId) {   // my own version
    const other = (tk.o || ["", ""])[1] || "?";
    return m > 0 ? ["tw_you_add", { v: eur(m) }] : ["tw_you_want", { v: eur(-m), name: other }];
  }
  const name = (tk.f || ["", ""])[1] || "?";
  return m < 0 ? ["tw_adds", { v: eur(-m), name }] : ["tw_wants", { v: eur(m), name }];
}

// The receipt's price line (legal 25.12.2026, word for word; the desktop's tradelib.price_line): the source of the values
// printed above it, both sides. "converted" only where a value really is (≈, r.est). Rows without a price count only when
// none has one. game: the open game (a row of another game carries its own). -> the key for t()
export function priceLine(rows, game = "mtg") {
  const priced = rows.filter(r => r.price), all = priced.length ? priced : rows;
  const tcg = r => !!r.est || (r.game || game) === "yugioh";
  if (!all.some(tcg)) return "trl_prices";
  if (!all.every(tcg)) return "trl_prices_both";
  return priced.some(r => r.est) ? "trl_prices_conv" : "trl_prices_tcg";
}

// ---------- Trade offer as an image (trade ticket) ----------
export const OFFER_COLORS = { bg: "#0a0a0a", paper: "#151515", ink: "#ededed", muted: "#8e8e8e", line: "#2e2e2e",
                              dash: "#3a3a3a", code: "#c9c9c9" };
const SHOW = 30;   // this many cards per side are printed legibly on the receipt (the code carries all)
const ROW = 50;
const pad2 = n => String(n).padStart(2, "0");
const stamp = d => `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

// me/friend: [name, card back]. Rows: [{name, set, number, count, price, lang, foil}]. tk: ticket (ticket.create),
// code: await ticket.bits(tk) (null if the ticket is too large – then no pixel code, like the desktop).
// -> {W, H, cut, ops}: ops in logical pixels, drawn in this order –
//   ["paper", [[x, y] …]]  ["dash", y]  ["back", i, x, y, h]  ["line", x1, y1, x2, y2]  ["hole", x, y, r]
//   ["text", x, y, w, h, "left|center|right", "top|center", text, px, color, bold, display, wrap, elideWidth]
//   ["mod", x, y, edge] (one light block of the pixel code)
// prices: false (Orbit Core, lead 02.11.): cards and counts only – no prices, totals or balance; an amount the partners
// entered themselves is still printed (lead/legal 06.11.: part of the deal, not a value – as the desktop)
export function offerLayout(me, friend, getRows, giveRows, { tk = null, code = null, t = english, now = new Date(), prices = true } = {}) {
  const C = OFFER_COLORS;
  const W = ticket.RECEIPT.W;
  const L = 40, R = W - 40;
  const stub = code ? ticket.bandHeight(code[0]) + 96 : 40;
  const sideH = rows => 40 + Math.max(1, Math.min(rows.length, SHOW)) * ROW + (rows.length > SHOW ? 26 : 0) + (prices ? 50 : 14);
  const money = tk ? Math.trunc(Number(tk.m || 0)) / 100 : 0.0;
  const H = 262 + sideH(getRows) + sideH(giveRows) + (Math.abs(money) >= 0.01 ? 40 : 0) + (prices ? 96 : 20) + stub;
  const ops = [];
  const text = (x, y, w, h, ha, va, s, px, color = C.ink, bold = false, display = false, wrap = false, elide = 0) =>
    ops.push(["text", x, y, w, h, ha, va, s, px, color, bold, display, wrap, elide]);
  const cut = H - stub;
  // paper: jagged at top and bottom (torn-off receipt)
  const tooth = 12, pts = [[8, tooth]];
  for (let x = 8.0; x < W - 8; x += tooth) pts.push([Math.min(W - 8, x + tooth / 2), 0], [Math.min(W - 8, x + tooth), tooth]);
  pts.push([W - 8, H - tooth]);
  for (let x = W - 8.0; x > 8; x -= tooth) pts.push([Math.max(8, x - tooth / 2), H], [Math.max(8, x - tooth), H - tooth]);
  ops.push(["paper", pts]);
  // header
  text(L, 34, R - L, 34, "center", "center", "BENT°CORNER", 30, C.ink, false, true);
  let kind = t("trl_offer");
  if (tk) {
    const n = Math.trunc(Number(tk.n || 1)) || 1;
    kind = ticket.kind(tk) === "f" ? t("trl_completion") : (n === 1 ? t("trl_ticket_kind") : t("trl_counter", { n }));
  }
  text(L, 72, R - L, 20, "center", "top", kind + "  ·  " + stamp(now), 13, C.muted, true);
  if (tk) text(L, 94, R - L, 20, "center", "top", t("trl_trade") + " " + String(tk.x || tk.id || "").toUpperCase(), 13, C.muted);
  ops.push(["dash", 126]);
  [me, friend].forEach((p, i) => ops.push(["back", i, Math.trunc(i === 0 ? L : R - 40), 142, 52]));
  text(L + 56, 140, R - L - 112, 64, "center", "center", `${me[0]}  ⇄  ${friend[0]}`, 26, C.ink, false, true, true);
  ops.push(["dash", 222]);
  let y = 238;
  const sums = [];
  [[t("trl_gets", { name: me[0] }), getRows], [t("trl_gets", { name: friend[0] }), giveRows]].forEach(([title, rows], k) => {
    text(L, y, R - L, 22, "left", "top", `0${k + 1} — ` + title.toUpperCase(), 13, C.muted, true);
    y += 40;
    const total = rowsSum(rows);
    for (const r of rows.slice(0, SHOW)) {
      const n = count(r);
      text(L, y, R - L - 110, 24, "left", "center", `${n}×  ${r.name}`, 17, C.ink, true, false, false, R - L - 120);
      if (prices) text(L, y, R - L, 24, "right", "center", eur(r.price == null ? null : r.price * n), 17);
      const extra = `${r.set} #${r.number}` + (r.foil ? " · Foil" : "") +
        ((r.lang || "en") !== "en" ? ` · ${LANG_SHORT[r.lang] || ""}` : "");
      text(L + 34, y + 24, R - L - 34, 18, "left", "center", extra, 14, C.muted);
      y += ROW;
    }
    if (!rows.length) {
      text(L, y, R - L, 24, "left", "top", t("trl_nothing"), 16, C.muted);
      y += ROW;
    }
    if (rows.length > SHOW) {
      text(L, y, R - L, 22, "left", "top", t("trl_more", { n: rows.length - SHOW }), 14, C.muted);
      y += 26;
    }
    if (prices) {
      ops.push(["line", L, y + 6, R, y + 6]);
      text(L, y + 12, R - L, 28, "left", "center", t("trl_total"), 13, C.muted, true);
      text(L, y + 12, R - L, 28, "right", "center", eur(total), 22, C.ink, false, true);
      y += 50;
    } else y += 14;
    sums.push(total);
  });
  if (Math.abs(money) >= 0.01) {   // money on top (from f to o, reversed if negative)
    // a side without a name is me (my profile has none): the same name as in the header (desktop 06.11.)
    let payer = (tk.f || ["", ""])[1] || me[0], payee = (tk.o || ["", ""])[1] || me[0], m = money;
    if (m < 0) [payer, payee, m] = [payee, payer, -m];
    text(L, y, R - L, 30, "left", "center", t("trl_money", { m: eur(m), payer, payee }), 17, C.ink, true);
    y += 40;
  }
  ops.push(["dash", y + 10]);
  if (prices) {
    // balance from me's point of view: gets − gives − what me adds on top (m > 0: f pays o)
    const mePays = tk && (tk.f || ["", ""])[1] === me[0] ? money : -money;
    const diff = sums.includes(null) ? null : sums[0] - sums[1] - mePays;   // a side without a value: no balance
    text(L, y + 22, R - L, 30, "left", "center", t("trl_balance", { name: me[0] }).toUpperCase(), 13, C.muted, true);
    text(L, y + 22, R - L, 30, "right", "center", (diff > 0.005 ? "+" : "") + eur(diff), 22, C.ink, false, true);
    text(L, y + 58, R - L, 18, "center", "top", t(priceLine([...getRows, ...giveRows], tk?.g)), 12, C.muted);
  }
  if (tk) {
    // stub: ticket number, hint, below it the pixel code (light blocks on the paper)
    for (const x of [8, W - 8]) ops.push(["hole", x, cut, 14]);
    ops.push(["dash", cut]);
    text(L, cut + 20, R - L, 22, "center", "top", t("trl_ticket") + "  Nº " + ticket.label(tk), 15, C.ink, true);
    text(L, cut + 46, R - L, 20, "center", "top", t("trl_redeem"), 13, C.muted);
    if (code) code[1].forEach((v, i) => {
      if (!v) return;
      const [bx, by, m] = ticket.moduleRect(i, H);
      ops.push(["mod", bx + 0.5, by + 0.5, m - 1]);
    });
  }
  return { W, H, cut, ops };
}

// Draws a layout onto a canvas 2D context g (canvas size W·scale × H·scale). backs: [image or null, image or null]
// for the two card backs (drawn at the height in the op, width by aspect ratio). fonts: CSS families.
export function drawOffer(g, lay, { scale = 2, backs = [null, null], fonts = { text: "Inter", display: "Barlow" } } = {}) {
  const C = OFFER_COLORS;
  g.save();
  g.scale(scale, scale);
  g.fillStyle = C.bg;
  g.fillRect(0, 0, lay.W, lay.H);
  const font = (px, bold, display) =>
    display ? `600 ${px}px ${fonts.display}` : `${bold ? 700 : 300} ${px}px ${fonts.text}`;
  for (const op of lay.ops) {
    const [kind] = op;
    if (kind === "paper") {
      g.beginPath();
      op[1].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fillStyle = C.paper;
      g.fill();
    } else if (kind === "dash" || kind === "line") {
      g.beginPath();
      if (kind === "dash") {
        g.strokeStyle = C.dash; g.lineWidth = 2; g.setLineDash([6, 8]);   // Qt dash pattern [3, 4] × pen width 2
        g.moveTo(40, op[1]); g.lineTo(lay.W - 40, op[1]);
      } else {
        g.strokeStyle = C.line; g.lineWidth = 1; g.setLineDash([]);
        g.moveTo(op[1], op[2]); g.lineTo(op[3], op[4]);
      }
      g.stroke();
      g.setLineDash([]);
    } else if (kind === "back") {
      const img = backs[op[1]];
      if (img) {
        const h = op[4], w = h * ((img.width || 1) / (img.height || 1));
        g.drawImage(img, op[2], op[3], w, h);
      }
    } else if (kind === "hole") {
      g.beginPath();
      g.arc(op[1], op[2], op[3], 0, 2 * Math.PI);
      g.fillStyle = C.bg;
      g.fill();
    } else if (kind === "mod") {
      g.fillStyle = C.code;
      g.fillRect(op[1], op[2], op[3], op[3]);
    } else if (kind === "text") {
      const [, x, y, w, h, ha, va, s, px, color, bold, display, wrap, elide] = op;
      g.font = font(px, bold, display);
      g.fillStyle = color;
      g.textAlign = ha;
      g.textBaseline = "middle";
      const lines = wrap ? wrapLines(g, s, w) : [elide ? elideText(g, s, elide) : s];
      const lh = px * 1.2;
      const top = va === "center" ? y + (h - lines.length * lh) / 2 : y;
      const ax = ha === "left" ? x : ha === "right" ? x + w : x + w / 2;
      lines.forEach((ln, i) => g.fillText(ln, ax, top + lh * (i + 0.5)));
    }
  }
  g.restore();
}

function elideText(g, s, width) {
  if (g.measureText(s).width <= width) return s;
  let lo = 0, hi = s.length;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (g.measureText(s.slice(0, mid) + "…").width <= width) lo = mid; else hi = mid - 1;
  }
  return s.slice(0, lo) + "…";
}

function wrapLines(g, s, width) {
  const out = [];
  let cur = "";
  for (const w of s.split(" ")) {
    const next = cur ? cur + " " + w : w;
    if (cur && g.measureText(next).width > width) { out.push(cur); cur = w; } else cur = next;
  }
  if (cur || !out.length) out.push(cur);
  return out;
}
