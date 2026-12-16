// Setup 0.9.8 (lead 13.11.2026, Web = Desktop games_on): every game picked in the setup is fetched one after another in
// the background – the first is the active one, the others are there when the game is switched later. Only fetched:
// the service worker keeps /dl/web data and the page's big files (sw.js big()), nothing is parsed here.
//   plan(game, web, page, at)        -> [{url, size, shared}] – SCAN°'s files for the game (logic/scanfiles.pick, for
//                                       Magic the page's files.json) + its card data pack; shared = runtime/model (once)
//   sizes(games, web, page, at)      -> {game: bytes of its own files, shared: bytes of the shared ones} (the MB on step 3)
//   queue(games, plans, {fetchFn, onProgress}) -> Promise: fetches in order, onProgress({i, n, game, pct}) – a game's
//                                       pct over its bytes; the shared files count with the first game. Throws on a
//                                       failed file (the setup says „interrupted“ and offers „Try again“: what arrived
//                                       stays in the cache, so a new try only fetches the rest).
// No DOM, no storage – testable in node.
import { pick, isData } from "./scanfiles.js";

const abs = (path, base) => new URL(path, base).href;

export function plan(game, web, page, at = globalThis.location?.href) {
  const out = [], seen = new Set();
  const add = (url, size, shared) => { if (url && !seen.has(url)) { seen.add(url); out.push({ url, size: Number(size) || 0, shared }); } };
  const pageBase = new URL("./", at).href, webBase = new URL("/dl/web/", at).href;
  const scan = pick(game, web, page, at);
  if (scan) {
    for (const [k, e] of Object.entries(scan.files || scan)) if (e?.path) add(e.path, e.size, k.startsWith("common/"));
  } else if (game === "mtg") {   // Magic: the page's own files.json (model, index, meta, runtime …)
    for (const [k, e] of Object.entries(page?.files || {})) {
      if (!e?.path) continue;
      const gameFile = /^(index|scale|meta|names-[a-z]{2})$/.test(k) || k.startsWith("mtg/");
      add(abs(e.path, pageBase), e.size, !gameFile);
    }
  }
  const cards = web?.files?.[`${game}/cards`];   // the card data pack (98) – from /dl/web only
  if (cards && isData(`${game}/cards`, cards, game)) add(abs(cards.path, webBase), cards.size, false);
  return out;
}

export function sizes(games, web, page, at) {
  const r = { shared: 0 }, sharedSeen = new Set();
  for (const g of games) {
    r[g] = 0;
    for (const f of plan(g, web, page, at)) {
      if (f.shared) { if (!sharedSeen.has(f.url)) { sharedSeen.add(f.url); r.shared += f.size; } } else r[g] += f.size;
    }
  }
  return r;
}

// one file read to the end (the service worker keeps it on the way) – bytes counted for the progress
async function pull(fetchFn, url, onBytes) {
  const res = await fetchFn(url, { credentials: "same-origin" });
  if (!res.ok) throw Object.assign(new Error(`${url}: ${res.status}`), { status: res.status });
  if (!res.body?.getReader) { const b = await res.arrayBuffer(); onBytes(b.byteLength); return; }
  const rd = res.body.getReader();
  for (;;) { const { done, value } = await rd.read(); if (done) break; onBytes(value?.byteLength || 0); }
}

export async function queue(games, plans, { fetchFn = globalThis.fetch?.bind(globalThis), onProgress = () => {} } = {}) {
  const n = games.length, fetched = new Set();
  for (let i = 0; i < n; i++) {
    const game = games[i];
    const files = (plans[game] || []).filter(f => !fetched.has(f.url));
    const total = files.reduce((s, f) => s + f.size, 0) || 1;
    let got = 0;
    onProgress({ i: i + 1, n, game, pct: 0 });
    for (const f of files) {
      let mine = 0;
      await pull(fetchFn, f.url, b => {
        mine += b;
        // never more than the file's own size (compressed vs. unpacked) – 100 % only when the game is through
        onProgress({ i: i + 1, n, game, pct: Math.min(99, Math.floor(100 * (got + Math.min(mine, f.size)) / total)) });
      });
      got += f.size;
      fetched.add(f.url);
    }
    onProgress({ i: i + 1, n, game, pct: 100 });
  }
}
