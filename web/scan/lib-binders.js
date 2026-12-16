// Binders for other pages (the profile's "Your binders": pages/profile-binders.js, like the desktop's ProfilePage +
// BinderGrid) – the data, not the drawing. The binder itself: pages/binder.js (#/binder/<id>, another game's
// #/binder/<game>/<id>). Logic: logic/binders.js.
// All games like qprofile.binderTiles – but never a second card pack: another game's binder shows what it looked like
// the last time it was drawn in its own game (its summary in store(game) "binder_sum": images, value, have/n). The
// desktop does the same for other games' price alerts ("the others from what was saved").
//   await binderTiles(ctx)               [{key, game, chip, here, ready, id, name, cols, rows, cards, owned, value, art,
//                                        artUrl}] in the own order (settings "binder_order", keys "game:id", else the
//                                        newest first); value null without prices (Core Orbit); owned null: not known yet
//   onBinders(ctx, fn) -> off()          fn() after every change of the binders or the copies
//   openBinder(id, game)                 the binder's page (a view – "Edit" opens the editor)
//   await newBinder(ctx, name, cols, rows, game) -> id   (another game: it waits there, no switch – qprofile.newBinder)
//   await binderGames(ctx)               the games to create a binder in: the open one first, then those with data
//   await saveSums(ctx, list, bc)        the open game's binders -> its summary (only when something changed)
import * as B from "./logic/binders.js";
import * as Games from "./gamedata.js";
import { store } from "./store.js";
import { GAME_SHORT } from "./logic/sessions.js";
import { pricesOn } from "./logic/orbit.js";
import { priceIn } from "./logic/prefs.js";

export const SUM = "binder_sum";   // store(game) collection – one document {id: "sums", v: {<binder id>: summary}}
const ORDER = "binder_order";      // store.global settings, the desktop's key: ["mtg:<id>", "pokemon:<id>", …]

export const MAX_BINDERS = 8;   // qprofile.MAX_BINDERS: then no "+ New binder"
export const SIZES = B.SIZES;

// the price of a slot's card as the desktop's binder (r.eur, else r.eur_foil) – in the chosen currency; null: none
export function slotPrice(ctx, s) {
  const all = ctx.prices.get?.(s.sid + "_0")?.all;
  const cur = ctx.prefs?.currency || "EUR";
  return priceIn(all, cur, false) ?? priceIn(all, cur, true);
}
// what a binder's numbers need: the owned map, and whether there are prices at all (never in Core Orbit)
export async function binderCtx(ctx) {
  const [items, orbit] = await Promise.all([ctx.store.all("items"), ctx.store.global.get("settings", "orbit").catch(() => null)]);
  return { owned: B.ownedMap(items), items, priced: pricesOn(orbit) && !!ctx.prices.day };   // items: "from my collection" (W2)
}
export function binderValue(ctx, b, bc) {
  if (!bc.priced) return null;
  const prices = {};
  for (const s of b.slots || []) if (s?.sid) prices[s.sid] = slotPrice(ctx, s) || 0;
  return B.value(b, bc.owned, prices)[0];
}

export function onBinders(ctx, fn) {
  let tm = 0;
  const later = () => { clearTimeout(tm); tm = setTimeout(fn, 80); };
  const offs = [ctx.store.on?.(B.COLL, later), ctx.store.on?.("items", later)].filter(Boolean);
  return () => { clearTimeout(tm); for (const off of offs) off(); };
}

export function openBinder(id, game = null) {
  const other = game && game !== Games.activeGame()?.key;
  location.hash = "#/binder/" + (other ? encodeURIComponent(game) + "/" : "") + encodeURIComponent(id);
}

// a binder as another game will see it: the image of each card, the first card's big one, value, have / n
export function binderSum(ctx, b, bc) {
  const img = (sid, size) => ctx.cards.image(ctx.cards.get(sid + "_0"), size) || "";
  const imgs = {};
  for (const s of b.slots || []) if (s?.sid && !(s.sid in imgs)) imgs[s.sid] = img(s.sid, "small");
  const first = (b.slots || []).find(Boolean), [have, n] = B.progress(b, bc.owned);
  return { imgs, art: first ? img(first.sid, "normal") : "", value: binderValue(ctx, b, bc), have, n };
}
export async function saveSums(ctx, list, bc) {
  const old = (await ctx.store.get(SUM, "sums").catch(() => null))?.v || {};
  const v = Object.fromEntries(list.map(b => [b.id, binderSum(ctx, b, bc)]));
  if (JSON.stringify(v) !== JSON.stringify(old)) await ctx.store.put(SUM, { id: "sums", v });
}
export async function loadSum(game, id) {
  return (await store(game).get(SUM, "sums").catch(() => null))?.v?.[id] || null;
}

async function order(ctx) {
  const r = await ctx.store.global.get("settings", ORDER).catch(() => null);
  return Array.isArray(r?.v) ? r.v : [];
}

export async function binderTiles(ctx) {
  const act = Games.activeGame()?.key;
  const [bc, ord] = await Promise.all([binderCtx(ctx), order(ctx)]);
  const rows = [];
  for (const g of Games.list()) {
    const here = g.key === act, st = here ? ctx.store : store(g.key);
    const list = (await B.Binders.load(st).catch(() => null))?.list() || [];
    if (!list.length) continue;
    if (here) saveSums(ctx, list, bc).catch(e => console.warn("binder_sum:", e));
    const sums = here ? null : (await st.get(SUM, "sums").catch(() => null))?.v || {};
    for (const b of list) rows.push({ g: g.key, here, ready: g.status === "ready", b, sum: here ? binderSum(ctx, b, bc) : sums[b.id] || null });
  }
  return B.orderTiles(rows, ord).slice(0, MAX_BINDERS).map(({ g, here, ready, b, sum }) => {
    const first = (b.slots || []).find(Boolean), filled = (b.slots || []).filter(Boolean).length;
    return { key: `${g}:${b.id}`, game: g, chip: GAME_SHORT[g] || g.toUpperCase(), here, ready, id: b.id, name: b.name,
             cols: b.cols, rows: b.rows, cards: sum ? sum.n : filled, owned: sum ? sum.have : null,
             value: bc.priced ? (sum?.value ?? null) : null,
             art: here && first ? first.sid + "_0" : null, artUrl: here ? "" : sum?.art || "" };
  });
}

export async function binderGames(ctx) {
  const act = Games.activeGame()?.key, out = [act];
  for (const g of Games.list()) {
    if (g.key === act || g.status !== "ready") continue;
    const st = store(g.key);
    const has = (await B.Binders.load(st).catch(() => null))?.list().length || (await st.all("items").catch(() => [])).length;
    if (has) out.push(g.key);
  }
  return out.map(k => ({ key: k, chip: GAME_SHORT[k] || k.toUpperCase(), name: Games.game(k)?.name || k }));
}

export async function newBinder(ctx, name, cols = 3, rows = 3, game = null) {
  const act = Games.activeGame()?.key, g = game || act;
  if ((await binderTiles(ctx)).length >= MAX_BINDERS) return null;
  const bs = await B.Binders.load(g === act ? ctx.store : store(g));
  const b = bs.create(name, cols, rows);
  await bs.save();
  await ctx.store.global.put("settings", { id: ORDER, v: [...await order(ctx), `${g}:${b.id}`] });   // at the end of the order
  return b.id;
}
