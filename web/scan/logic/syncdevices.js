// The own devices (lead 07.11.2026; the desktop's syncrun._record_device / devices / sync_has_others, desk-duties
// 73b2579d + 67d0f3b9): sync kind "*/devices" – each device writes its own entry {name, kind, seen}; "seen" is the day
// (ms) and only grows (MAX), written at most once a day. „Deine Geräte“ lists them; the delete page asks only if there
// are others (in doubt: ask – also when this device joined by a code or one of its codes was fetched: sync_paired).
//
//   record({io, state, dev, G, now})  this device's entry when name/kind changed or a new day began -> ops made
//   devices(state, me)                -> [{dev, name, kind, seen, me}], this device first, then the newest
//   hasOthers({G, state, me})         -> true if there are (or may be) other own devices
//   deviceName / setDeviceName        how this device calls itself (settings device_name – stays on this device;
//                                     the name a removed device sees)
import { diffOps } from "./syncops.js";

export const DAY_MS = 86400 * 1000;
const KIND = "*/devices";
const getS = async (G, id) => (await G.get("settings", id).catch(() => null))?.v ?? null;

// a phone browser or a computer's (the text says "Handy" / "PC")
export function kindOfThis(ua = globalThis.navigator?.userAgent || "") {
  return /Mobi|Android|iPhone|iPad|iPod/i.test(ua) ? "phone" : "pc";
}
// „Spitzname + Art“ (Oliver 30.11.2026, PC = web: performance' desk-devname, DEVICE-KEYS §5 „dos“): the device's own system –
// ONLY when the browser says it clearly, else nothing. Only one of these words is stored (sealed in the device list, legal
// 30.11.): never the user agent itself, no model, no device id. An iPad's Safari says „Macintosh“ – with touch: nothing.
export const DOS = ["android-phone", "android", "iphone", "ipad", "windows", "mac", "linux", "chromeos"];
export function dosOf(ua = globalThis.navigator?.userAgent || "", touchPoints = globalThis.navigator?.maxTouchPoints || 0) {
  ua = String(ua || "");
  if (/iPhone|iPod/.test(ua)) return "iphone";
  if (/iPad/.test(ua)) return "ipad";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "android-phone" : "android";   // Google: Android without „Mobile“ = tablet
  if (/CrOS/.test(ua)) return "chromeos";
  if (/Windows NT/.test(ua)) return "windows";
  if (/Macintosh/.test(ua)) return Number(touchPoints) > 1 ? null : "mac";
  if (/Linux/.test(ua)) return "linux";
  return null;
}
function defaultName(ua = globalThis.navigator?.userAgent || "") {
  return /iPhone/i.test(ua) ? "iPhone" : /iPad/i.test(ua) ? "iPad" : /Android/i.test(ua) ? "Android" : "Browser";
}
export async function deviceName(G) { return String((await getS(G, "device_name")) || defaultName()).slice(0, 60); }
export async function setDeviceName(G, name) {
  const n = String(name || "").split(/\s+/).filter(Boolean).join(" ").slice(0, 60);
  if (n) await G.put("settings", { id: "device_name", v: n }); else await G.del("settings", "device_name").catch(() => {});
}

// „Device N“ (DEVICE-KEYS §5, the desktop's syncrun.device_number – the same on every device): the number a device
// keeps. Without one: the largest + 1. Two with the same number (added at nearly the same time, or offline): the one
// with the larger (added, dev) moves on to the largest + 1, the other keeps its own – no other device's number jumps.
export function deviceNumber(dev, view) {
  const me = view[dev] || {}, mine = Number(me.n || 0);
  const others = Object.entries(view).filter(([k]) => k !== dev);
  const top = Math.max(0, ...others.map(([, e]) => Number(e?.n || 0)));
  if (!mine) return top + 1;
  const rank = [Number(me.added || 0), dev];
  const lower = ([k, e]) => Number(e?.n || 0) === mine && (Number(e?.added || 0) < rank[0] || (Number(e?.added || 0) === rank[0] && k < rank[1]));
  return others.some(lower) ? Math.max(top, mine) + 1 : mine;
}

// this device's entry (DEVICE-KEYS §5, PC = web): kind, os "web", ver (the web package, „0.27“) when they change, seen
// (the day) at most once a day; n and added once. The name only the first time (settings device_name or null =
// „Device N“) – afterwards any own device renames any device (rename); a rename from elsewhere mirrors into the settings
export async function record({ io, state, dev, G, now = Date.now(), ver = "", rid = null }) {
  if (!dev) return 0;
  const day = Math.floor(now / DAY_MS) * DAY_MS;
  const view = state.view(KIND);
  const have = state.present(KIND, dev) ? state.value(KIND, dev) : null;
  // rid: this device's id in the server's registry (B5, logic/devkeys.js – the PC's syncrun field) once registered
  const want = { kind: kindOfThis(), os: "web", ver: ver || have?.ver || null, seen: day, rid: rid || have?.rid || null };
  want.dos = dosOf();   // „Spitzname + Art“ (30.11.): one word of DOS or null (null drops out in clean())
  // its own number and date are remembered here (performance desk-devnum, PC = web: my_n / my_added): an entry missing
  // from the list (a takeover snap, a new vault) comes back with exactly these; a joining device takes join_n (next_n)
  const myN = Number(await getS(G, "sync_my_n")) || 0, myAdded = Number(await getS(G, "sync_my_added")) || 0;
  if (!have) Object.assign(want, { name: String((await getS(G, "device_name")) || "").slice(0, 60) || null, added: myAdded || day });
  else Object.assign(want, { name: have.name ?? null, added: have.added || myAdded || day });
  const seedN = Number(have?.n) || myN || Number(await getS(G, "sync_join_n")) || 0;
  want.n = deviceNumber(dev, { ...view, [dev]: { ...(have || {}), n: seedN, added: want.added } });
  if (want.n !== myN) await G.put("settings", { id: "sync_my_n", v: want.n });
  // nicknames (Oliver/lead 12.11., PC = web): this device's own [a1, a2, n] – kept once drawn; a joining one brings the
  // nick drawn in its joining step (sync_join_nick); a clash with another device's nick: the larger (added, dev) draws anew
  want.nick = await ownNick({ G, dev, view, have, added: want.added });
  if (want.added !== myAdded) await G.put("settings", { id: "sync_my_added", v: want.added });
  if (have) {   // renamed on another device: this device's own setting follows
    if (have.name) { if ((await getS(G, "device_name")) !== have.name) await G.put("settings", { id: "device_name", v: have.name }); }
    else if ((await getS(G, "device_name")) !== null) await G.del("settings", "device_name").catch(() => {});
  }
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  if (have && (have.seen || 0) >= day && ["kind", "os", "dos", "ver", "n", "added", "rid", "nick"].every(k => same(have[k], want[k]))) return 0;
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  const old = have ? { [dev]: clean(have) } : {};
  let made = [];
  await io.ops(clock => (made = diffOps(clock, KIND, old, { [dev]: clean({ ...want, seen: Math.max(want.seen, have?.seen || 0) }) })));
  for (const o of made) state.apply(o);
  return made.length;
}

async function ownNick({ G, dev, view, have, added }) {
  const NK = await import("./nicknames.js"), list = await NK.load();
  const others = Object.entries(view).filter(([k]) => k !== dev).map(([k, e]) => ({ dev: k, ...(e || {}) }));
  const before = o => (Number(o.added) || 0) < added || ((Number(o.added) || 0) === added && o.dev < dev);
  const takenBy = nick => others.some(o => NK.key(o.nick) === NK.key(nick) && before(o));
  const names = new Set(others.filter(o => o.name).flatMap(o => [String(o.name).trim().toLocaleLowerCase("de").replace(/\s+/g, " ")]));
  const clash = nick => takenBy(nick) || names.has(NK.render(nick, "en", list).toLocaleLowerCase("de")) || names.has(NK.render(nick, "de", list).toLocaleLowerCase("de"));
  const mine = await getS(G, "sync_my_nick"), joined = await getS(G, "sync_join_nick");
  let nick = [have?.nick, mine, joined].find(x => NK.valid(x, list) && !clash(x)) || null;
  if (!nick) nick = NK.draw({ taken: new Set(others.map(o => NK.key(o.nick)).filter(Boolean)), names, list });
  if (NK.key(nick) !== NK.key(mine)) await G.put("settings", { id: "sync_my_nick", v: nick });
  return nick;
}

// after „remove one“ (B5, performance: the remaining devices keep n / name / added): their entries again in the new vault
// (as own ops – the next exchange sends them); kept = the old list without the removed ones -> ops made
export async function carry({ io, kept }) {
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  const want = Object.fromEntries(Object.entries(kept).map(([k, e]) => [k, clean(e)]));
  if (!Object.keys(want).length) return 0;
  return io.ops(clock => diffOps(clock, KIND, {}, want));
}

// any own device renames any device in the list (PC = web); empty = back to „Device N“ -> ops made (the name alone)
export async function rename({ io, state, dev, name, G = null, me = null }) {
  const n = String(name || "").split(/\s+/).filter(Boolean).join(" ").slice(0, 60) || null;
  const have = state.present(KIND, dev) ? state.value(KIND, dev) : null;
  if (!have || (have.name ?? null) === n) return 0;
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));
  let made = [];
  await io.ops(clock => (made = diffOps(clock, KIND, { [dev]: clean(have) }, { [dev]: clean({ ...have, name: n }) })));
  for (const o of made) state.apply(o);
  if (G && dev === me) { if (n) await G.put("settings", { id: "device_name", v: n }); else await G.del("settings", "device_name").catch(() => {}); }
  return made.length;
}

export function devices(state, me) {
  const view = state.view(KIND);
  return Object.entries(view).map(([dev, e]) => ({ ...e, dev, me: dev === me, n: Number(e.n) || deviceNumber(dev, view) }))
    .sort((a, b) => (a.me === b.me ? 0 : a.me ? -1 : 1) || (b.seen || 0) - (a.seen || 0) || (a.dev < b.dev ? -1 : a.dev > b.dev ? 1 : 0));
}

export async function hasOthers({ G, state, me }) {
  return devices(state, me).length > 1 || (await getS(G, "sync_paired")) === true;
}
