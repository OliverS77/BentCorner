// Bent°Corner Web – price history of a card (Oliver 16.12.2026: "load the history only when the chart is opened – one
// set file"). No DOM. The server (prices/webhist.py) writes one small file per game and set:
//   /dl/web/<game>/hist/<set>.json   {"format":1, "game", "set", "day", "e", "cols", "p": {"<print id>": {"usd": [[day, price], …]}}}
// day = days since 1970-01-01, a series holds only the days its price changed, up to "e" (like the desktop's
// cards/pricehist.py). At most 90 days (legal). Fetched only when the card page's "Prices" fold opens, kept on the
// device for the day (Cache Storage "bc-pricehist") and in memory for the session: a second opening asks nobody.
// Series per game – what the server may hand out (desktop: CM_HISTORY_MTG / NO_CM_HISTORY): TCGplayer only, in US$.
import * as Off from "./off.js";   // z14: prices / sources switched off

export const WINDOW = 90;                  // days (pricehist.WINDOW, legal: ≤ 90 days)
export const RANGES = [30, 90];            // the desktop's PriceData.RANGES
export const CACHE = "bc-pricehist";
const DAY_MS = 86400000;
// the normal and the foil series of each game (Yu-Gi-Oh! has no foil – its second price is the 1st Edition)
export const FIN = { mtg: ["usd", "usd_foil"], pokemon: ["usd", "usd_foil"], yugioh: ["usd", "usd_1st"] };

// set code -> file name, exactly like webhist.set_file: plain codes lower case, anything else "x" + hex of the UTF-8 bytes
const SAFE = /^[a-z0-9][a-z0-9_-]{0,23}$/;
export function setFile(code) {
  const s = String(code ?? "").toLowerCase();
  if (SAFE.test(s)) return s;
  return "x" + [...new TextEncoder().encode(s)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 60);
}
export const urlOf = (game, set, base = "/dl/web/") => `${base}${game}/hist/${setFile(set)}.json`;

// ---------- the hook: may the history be fetched at all? ----------
// Today: prices from Near Orbit on (logic/orbit.pricesOn) and the game not switched off (logic/off.js). The sources
// switch (z14) adds its gate below: the game's prices off, or the source the history is written from (the same daily
// prices as prices.json – games/sources.json) – then no request, no curve, legal's sentence instead (card.js).
const gates = [];
export function addGate(fn) { gates.push(fn); return () => { const i = gates.indexOf(fn); if (i >= 0) gates.splice(i, 1); }; }
export const HIST_SOURCE = { mtg: "scryfall", pokemon: "tcgcsv", yugioh: "ygoprodeck" };
export const histOff = game => Off.pricesOff(game) || Off.sourceOff(HIST_SOURCE[game] || "");
addGate(g => !histOff(g));
export function histAllowed({ priced, game, gameOff = false }) {
  if (!priced || gameOff || !FIN[game]) return false;
  return gates.every(g => { try { return g(game) !== false; } catch (e) { return false; } });
}

// ---------- reading a file ----------
const printKey = id => String(id ?? "").replace(/_\d+$/, "");   // the pack's card id "<print>_<face>" -> the print
const dayMs = d => d * DAY_MS + DAY_MS / 2;                      // noon UTC – the desktop's QTime(12, 0)

// [[day, price] changes …] up to `end` -> one point per day [[ms, price]] (the desktop's pricehist.series), the
// window's first day carries the price valid then
export function expand(points, end) {
  if (!Array.isArray(points) || !points.length) return [];
  const cut = end - WINDOW + 1;
  const out = [];
  for (let i = 0; i < points.length; i++) {
    const [day, price] = points[i];
    if (typeof day !== "number" || typeof price !== "number") continue;
    const next = i + 1 < points.length ? points[i + 1][0] : end + 1;
    for (let d = Math.max(day, cut); d < Math.max(day + 1, next) && d <= end; d++) out.push([dayMs(d), price]);
  }
  return out;
}

// the print's two series {n: [[ms, $]…], f: […]} from a set file – null when the file doesn't know the print
export function seriesOf(file, cardId, game) {
  const row = file?.p?.[printKey(cardId)];
  const [cn, cf] = FIN[game] || [];
  if (!row || typeof file.e !== "number") return null;
  const n = expand(row[cn], file.e), f = expand(row[cf], file.e);
  return n.length || f.length ? { n, f } : null;
}

// the chart's lines (the desktop's PriceData.lines_all): both finishes, the chosen one bold, the other dimmed, cut to
// the time range. names {n, f}. -> [{key, name, foil, dim, pts}]
export function lines(series, { finish = "n", days = 90, names = { n: "TCGplayer", f: "TCGplayer Foil" } } = {}) {
  const out = [];
  for (const k of ["n", "f"]) {
    let pts = series?.[k] || [];
    if (days && pts.length) { const cut = pts[pts.length - 1][0] - days * DAY_MS; pts = pts.filter(p => p[0] >= cut); }
    if (pts.length) out.push({ key: k, name: names[k], foil: k === "f", dim: k !== finish, pts });
  }
  return out;
}
// which finish to show first: the one the card shows, else the one with data (PriceData.set_card)
export function pickFinish(series, foil) {
  const want = foil ? "f" : "n";
  if (series?.[want]?.length) return want;
  return series?.n?.length ? "n" : "f";
}
// enough to draw a curve? (one day is a dot, not a history)
export const drawable = series => !!series && Math.max(series.n?.length || 0, series.f?.length || 0) >= 2;

// ---------- loading: memory -> device (same day) -> one request ----------
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

// the loader – injected for tests: fetch, caches (Cache Storage or null), now() -> Date
export function makeLoader({ fetch: f = globalThis.fetch?.bind(globalThis), caches: cs = globalThis.caches || null,
  now = () => new Date(), base = "/dl/web/" } = {}) {
  const mem = new Map();   // "<game>/<set>" -> Promise<{state: "ok"|"none"|"error"|"gone", file}>
  let requests = 0;
  async function open() { try { return cs ? await cs.open(CACHE) : null; } catch (e) { return null; } }
  async function fromDevice(c, url) {
    try { const r = c && await c.match(url); return r ? { day: r.headers.get("x-bc-day") || "", file: await r.json() } : null; }
    catch (e) { return null; }
  }
  async function keep(c, url, file, day) {
    if (!c) return;
    try {
      await c.put(url, new Response(JSON.stringify(file), { headers: { "content-type": "application/json", "x-bc-day": day } }));
      // older than two days: out (sets looked at once don't pile up)
      const old = new Date(now().getTime() - 2 * DAY_MS);
      for (const req of await c.keys()) {
        const r = await c.match(req);
        if ((r?.headers.get("x-bc-day") || "") < ymd(old)) await c.delete(req);
      }
    } catch (e) { /* storage full / blocked: the session's memory still has it */ }
  }
  async function load(game, set) {
    const url = new URL(urlOf(game, set, base), location.href).href;   // a page always has its address (z23: no fallback)
    const today = ymd(now());
    const c = await open();
    const kept = await fromDevice(c, url);
    if (kept && kept.day === today && kept.file?.p) return { state: "ok", file: kept.file };
    let r;
    try {
      requests++;
      r = await f(url, { cache: "no-cache", credentials: "same-origin" });
    } catch (e) {   // offline: yesterday's file is better than nothing
      return kept?.file?.p ? { state: "ok", file: kept.file, stale: true } : { state: "error" };
    }
    if (r.status === 404) return { state: "none" };    // no history for this set (yet)
    if (r.status === 410) return { state: "gone" };    // the game is switched off on the server
    if (!r.ok) return kept?.file?.p ? { state: "ok", file: kept.file, stale: true } : { state: "error" };
    let file;
    try { file = await r.json(); } catch (e) { return { state: "error" }; }
    if (file?.format !== 1 || file.game !== game || typeof file.p !== "object" || !file.p) return { state: "error" };
    await keep(c, url, file, today);
    return { state: "ok", file };
  }
  return {
    get(game, set) {
      const k = `${game}/${setFile(set)}`;
      if (!mem.has(k)) {
        const p = load(game, set);
        mem.set(k, p);
        p.then(v => { if (v.state === "error") mem.delete(k); });   // a failed try may be repeated with the next opening
      }
      return mem.get(k);
    },
    get requests() { return requests; },
    clear() { mem.clear(); },
  };
}

let shared = null;
export const loader = () => (shared ||= makeLoader());
export function _setLoader(l) { shared = l; }   // tests
