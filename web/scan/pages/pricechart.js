// Bent°Corner Web – the price chart in the card page's "Prices" fold, made like the desktop's PriceChart.qml:
// legend on top (a tap hides / shows a line), 30 d / 90 d on the right, TCGplayer dashed, normal light, foil gold,
// the chosen finish bold and the other dimmed; touching the plot shows the day and the prices (the desktop: hover).
// The web doesn't convert currencies yet (web-fxeur) – the axis is in US$, as the source gives it.
// The file is fetched only here, when the fold opens (logic/pricehist.js: one request per set and day).
import * as PH from "../logic/pricehist.js";
import { esc } from "../i18n.js";

const H = 200;   // the plot's height (the desktop: 230 under the legend)
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// the desktop's z1 dates: „15.12.26“ / „15 Dec 26“ (full year in the touch label)
export function dayText(ms, de, fullYear = false) {
  const d = new Date(ms), y = fullYear ? String(d.getUTCFullYear()) : String(d.getUTCFullYear() % 100).padStart(2, "0");
  if (de) return `${String(d.getUTCDate()).padStart(2, "0")}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${y}`;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${y}`;
}
export function money(v, de) {
  const s = v.toFixed(2);
  return de ? `${s.replace(".", ",")} $` : `$${s}`;
}

// the plot as SVG – pure (tests draw it without a page). L = lines (pricehist.lines), w = width in px
export function plotSvg(L, w, { de = false, hx = -1, empty = "" } = {}) {
  const width = Math.max(200, Math.round(w)), left = 52, top = 26, right = width - 8, bottom = H - 22;
  if (!L.length) return `<svg class="ph-svg" viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img">` +
    `<text x="${width / 2}" y="${H / 2}" text-anchor="middle" class="ph-dimt">${esc(empty)}</text></svg>`;
  let t0 = Infinity, t1 = 0, lo = Infinity, hi = 0;
  for (const l of L) for (const [t, v] of l.pts) { t0 = Math.min(t0, t); t1 = Math.max(t1, t); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = Math.max((hi - lo) * 0.12, hi * 0.03, 0.05);
  lo = Math.max(0, lo - pad); hi += pad;
  const span = Math.max(1, t1 - t0);
  const X = t => left + (right - left) * (t - t0) / span, Y = v => bottom - (bottom - top) * (v - lo) / (hi - lo);
  let s = `<svg class="ph-svg" viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="img">`;
  for (let k = 0; k < 4; k++) {   // four grid lines with their price
    const v = lo + (hi - lo) * k / 3, y = Y(v).toFixed(1);
    s += `<line x1="${left}" x2="${right}" y1="${y}" y2="${y}" class="ph-grid${k ? "" : " base"}"/>` +
      `<text x="${left - 6}" y="${(+y + 3).toFixed(1)}" text-anchor="end" class="ph-dimt">${esc(money(v, de))}</text>`;
  }
  s += `<text x="${left}" y="${bottom + 16}" class="ph-dimt">${esc(dayText(t0, de))}</text>` +
    `<text x="${right}" y="${bottom + 16}" text-anchor="end" class="ph-dimt">${esc(dayText(t1, de))}</text>`;
  // dimmed ones first, the chosen finish on top
  for (const l of [...L.filter(x => x.dim), ...L.filter(x => !x.dim)]) {
    const d = l.pts.map(([t, v], i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(v).toFixed(1)}`).join("");
    s += `<path d="${d}" class="ph-line${l.foil ? " foil" : ""}${l.dim ? " dim" : ""}"/>`;
  }
  if (hx >= left && hx <= right) {   // touched: the day and the prices of every shown line
    const t = t0 + (hx - left) / (right - left) * span;
    let label = dayText(t, de, true);
    s += `<line x1="${hx}" x2="${hx}" y1="${top}" y2="${bottom}" class="ph-cursor"/>`;
    for (const l of L) {
      let best = null;
      for (const p of l.pts) if (!best || Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
      if (!best) continue;
      s += `<circle cx="${X(best[0]).toFixed(1)}" cy="${Y(best[1]).toFixed(1)}" r="3.5" class="ph-dot${l.foil ? " foil" : ""}"/>`;
      label += `   ${l.name} ${money(best[1], de)}`;
    }
    s += `<text x="${right}" y="14" text-anchor="end" class="ph-label">${esc(label)}</text>`;
  }
  return s + `</svg>`;
}

const legendHtml = (L, hidden) => L.map(l =>
  `<button type="button" class="ph-leg${hidden.has(l.key) ? " off" : ""}${l.dim ? " dim" : ""}" data-phleg="${l.key}" aria-pressed="${!hidden.has(l.key)}">` +
  `<svg width="16" height="12" aria-hidden="true"><line x1="0" x2="16" y1="6" y2="6" class="ph-line${l.foil ? " foil" : ""}"/></svg>` +
  `${esc(l.name)}</button>`).join("");

// fill the fold's chart box: state "loading" first, then the chart or the quiet sentence. opts:
//   game, cardId, set, foil (the card shows foil), de, t (texts), names {n, f}, days, onDays(days), allowed (gate)
export async function fill(box, opts) {
  const { t } = opts;
  if (!box) return;
  // not allowed: empty – or, when the prices are switched off (z14), legal's sentence in one line (opts.offText)
  if (!opts.allowed) { box.innerHTML = opts.offText ? `<p class="cd-fine ph-none">${esc(opts.offText)}</p>` : ""; return; }
  box.innerHTML = `<p class="cd-fine ph-wait">${esc(t("ph_loading"))}</p>`;
  const res = await PH.loader().get(opts.game, opts.set);
  if (!box.isConnected) return;
  const series = res.state === "ok" ? PH.seriesOf(res.file, opts.cardId, opts.game) : null;
  if (!PH.drawable(series)) {
    box.innerHTML = `<p class="cd-fine ph-none">${esc(t(res.state === "error" ? "ph_error" : "ph_none"))}</p>`;
    return { state: res.state, drawn: false };
  }
  const st = { finish: PH.pickFinish(series, opts.foil), days: opts.days || 90, hidden: new Set(), hx: -1 };
  const draw = () => {
    const all = PH.lines(series, { finish: st.finish, days: st.days, names: opts.names });
    const shown = all.filter(l => !st.hidden.has(l.key));
    box.innerHTML = `<div class="ph" data-ph>` +
      `<div class="ph-top"><div class="ph-legs">${legendHtml(all, st.hidden)}</div>` +
      `<div class="ph-ranges">${PH.RANGES.map(d => `<button type="button" class="pill${st.days === d ? " on" : ""}" data-phdays="${d}" aria-pressed="${st.days === d}">${esc(t("ph_days", { n: d }))}</button>`).join("")}</div></div>` +
      `<div class="ph-plot" data-phplot>${plotSvg(shown, box.clientWidth || 320, { de: opts.de, hx: st.hx, empty: t("ph_nofin") })}</div>` +
      `<p class="cd-fine ph-src">${esc(t("ph_src"))}</p></div>`;
  };
  draw();
  box.onclick = e => {
    const leg = e.target.closest("[data-phleg]"), days = e.target.closest("[data-phdays]");
    if (leg) {   // the legend: a tap hides / shows that line (the desktop's legend click)
      const k = leg.dataset.phleg;
      if (st.hidden.has(k)) st.hidden.delete(k); else st.hidden.add(k);
      draw();
    } else if (days) { st.days = +days.dataset.phdays; opts.onDays?.(st.days); draw(); }
  };
  // touch / mouse on the plot: the day under the finger
  const at = e => {
    const plot = box.querySelector("[data-phplot]");
    if (!plot) return;
    const r = plot.getBoundingClientRect(), x = (e.touches?.[0]?.clientX ?? e.clientX) - r.left;
    st.hx = Math.round(x);
    plot.innerHTML = plotSvg(PH.lines(series, { finish: st.finish, days: st.days, names: opts.names }).filter(l => !st.hidden.has(l.key)),
      box.clientWidth || 320, { de: opts.de, hx: st.hx, empty: t("ph_nofin") });
  };
  box.onpointerdown = box.onpointermove = e => { if (e.target.closest("[data-phplot]") && (e.pointerType !== "mouse" || e.type === "pointermove" || e.buttons)) at(e); };
  box.onpointerleave = () => { if (st.hx >= 0) { st.hx = -1; draw(); } };
  return { state: "ok", drawn: true };
}
