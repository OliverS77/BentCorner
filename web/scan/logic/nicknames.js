// Device nicknames (Oliver/lead 12.11.2026, PC = web: library's system/nicknames.py): a device without a typed name is
// „<adj> <adj> <noun>“ – „Großer Mutiger Fuchs“ / „Tall Brave Fox“ – in the app's language, DE with the noun's gender
// ending. ONE list for PC and web: logic/nicknames.json is the PC's system/nicknames.json byte for byte (the test checks
// HASH). Stored as indices nick: [a1, a2, n] in the device's */devices entry; the device number stays internal.
//   load()                      the list (fetched once; in node read from the file)
//   render(nick, lang)          -> the name in "de" | "en", or "" for no valid nick
//   draw({taken, names})        -> a new nick: a1 ≠ a2, not in taken (Set of keys), not like a typed name (EN/DE, casefold)
//   fallback(dev, k = 0)        -> the nick of an entry without one (an older device) – exactly as on the PC: sha256(dev)
//                                  bytes 0–3 / 4–7 / 8–11 big-endian (x, y, z): a1 = x % A, a2 = the (y % K)-th adjective of
//                                  another grp, n = z % N; k > 0 (a clash in the list): sha256(dev + "#" + k)
//   resolve(devs)               -> the devices with d.nickShown – never two the same in one list (lead 12.11.): own nicks
//                                  first, the earlier (added, dev) keeps a clashing one; the others' fallback steps on
export const HASH = "d371febeeb659f84512ecdcd77ef23c5c78a8ff4683cbea5bc33d67184e0d2c7";   // v2 (lead's review 12.11.)
let L = null;

export async function load() {
  if (L) return L;
  const url = new URL("./nicknames.json", import.meta.url);
  if (url.protocol === "file:") L = JSON.parse((await import("node:fs")).readFileSync(url, "utf-8"));   // tests
  else L = await (await fetch(url)).json();
  return L;
}
export const loaded = () => L;
export const key = nick => (Array.isArray(nick) ? nick.join(",") : "");

export function valid(nick, list = L) {
  if (!list || !Array.isArray(nick) || nick.length !== 3 || !nick.every(Number.isInteger)) return false;
  const [a1, a2, n] = nick, A = list.adj.length, N = list.noun.length;
  return a1 >= 0 && a1 < A && a2 >= 0 && a2 < A && a1 !== a2 && n >= 0 && n < N && grpOk(a1, a2, list);
}
// v2: the two adjectives never from the same group (grp – „Großer Riesiger …“ never)
const grpOk = (a1, a2, list) => (list.adj[a1].grp ?? a1) !== (list.adj[a2].grp ?? a2);
export function render(nick, lang = "en", list = L) {
  if (!valid(nick, list)) return "";
  const [a1, a2, n] = nick, noun = list.noun[n];
  if (lang === "de") { const g = { m: 0, f: 1, n: 2 }[noun.g] ?? 0; return `${list.adj[a1].de[g]} ${list.adj[a2].de[g]} ${noun.de}`; }
  return `${list.adj[a1].en} ${list.adj[a2].en} ${noun.en}`;
}
const fold = s => String(s || "").trim().toLocaleLowerCase("de").replace(/\s+/g, " ");
const clashesName = (nick, names, list) => names.has(fold(render(nick, "en", list))) || names.has(fold(render(nick, "de", list)));

export function draw({ taken = new Set(), names = new Set(), list = L, rnd = null } = {}) {
  const A = list.adj.length, N = list.noun.length;
  const r = rnd || (m => { const x = new Uint32Array(1); crypto.getRandomValues(x); return x[0] % m; });
  for (let i = 0; i < 5000; i++) {
    const a1 = r(A), a2 = r(A), n = r(N);
    if (a1 === a2 || !grpOk(a1, a2, list)) continue;
    const nick = [a1, a2, n];
    if (!taken.has(key(nick)) && !clashesName(nick, names, list)) return nick;
  }
  throw new Error("no free nickname");   // 60 × 59 × 60 – never in a real list
}

const be32 = (b, i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
export async function fallback(dev, k = 0, list = L) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(k ? `${dev}#${k}` : String(dev))));
  const A = list.adj.length, N = list.noun.length;
  // v2 (library 12.11.): a2 = the (y % K)-th of the K adjectives (in list order) whose grp isn't a1's
  const a1 = be32(h, 0) % A, other = list.adj.map((_, i) => i).filter(i => grpOk(a1, i, list));
  const a2 = other[be32(h, 4) % other.length], n = be32(h, 8) % N;
  return [a1, a2, n];
}

export async function resolve(devs, list = L) {
  if (!list) list = await load();
  const names = new Set(devs.filter(d => d?.name).map(d => fold(d.name)));
  const taken = new Set();
  const order = [...devs].sort((x, y) => (Number(x.added) || 0) - (Number(y.added) || 0) || (String(x.dev) < String(y.dev) ? -1 : 1));
  const shown = new Map();
  for (const d of order) {   // own nicks first: the earlier keeps a clashing one
    if (d.name || !valid(d.nick, list) || taken.has(key(d.nick))) continue;
    taken.add(key(d.nick)); shown.set(d, d.nick);
  }
  for (const d of order) {   // the rest (no nick, or a clash): the fallback, stepping on until free
    if (d.name || shown.has(d)) continue;
    let k = 0, nick = await fallback(d.dev || "", 0, list);
    while ((taken.has(key(nick)) || clashesName(nick, names, list)) && k < 50) nick = await fallback(d.dev || "", ++k, list);
    taken.add(key(nick)); shown.set(d, nick);
  }
  return devs.map(d => (shown.has(d) ? { ...d, nickShown: shown.get(d) } : d));
}
