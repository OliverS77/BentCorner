// Trade ticket – 1:1 port of the desktop's collection/ticket.py: a trade offer as an image Bent°Corner can read back.
//
// The image carries the data twice:
//   1. in full as text in the PNG file ("BentCornerTicket") – lost when a messenger recompresses the image;
//   2. as a pixel code at the bottom of the ticket (light/dark blocks like a tear-off edge) – survives downscaling
//      and JPEG. Layout: header (version, blocks, length) + data (zlib JSON without card names), each block with
//      Reed-Solomon parity bytes (rscode), XORed with a fixed pattern, row by row from bottom to top.
//
// Ticket: {v: 1, id, t, f: [profile ID, name] (who issued it), o: [profile ID, name] (to whom), a: cards from f to o,
// b: cards from o to f, x, n, k, m, g}. Card: [set, number, language, foil 0/1, count, name?, game?].
// The JSON is the same as the desktop's; the zlib stream may differ in its bytes (another compressor) – both sides
// read any zlib stream, so tickets travel both ways. Not ported: decode_photo (camera picture -> straightened strip;
// the web app's camera path does that part) – decodeGray reads a straightened/full-width picture.
import * as rscode from "./rscode.js";
import { hexId, pyRound } from "./py.js";
import { isGame, field, foilOk } from "./gamekeys.js";

export const VERSION = 1;
export const TEXT_KEY = "BentCornerTicket";

// Grid in the image (logical pixels): the receipt (portrait, 720 px wide – issued now) and the old landscape format
export class Layout {
  constructor(w, x0, m, maxRows) {
    this.W = w; this.X0 = x0; this.M = m; this.MAX_ROWS = maxRows;
    this.COLS = Math.floor((w - 2 * x0) / m);
  }
}
export const RECEIPT = new Layout(720, 40, 8, 110);
export const WIDE = new Layout(1200, 48, 6, 40);
export const LAYOUTS = [RECEIPT, WIDE];
export const BOTTOM = 30;   // distance from the lowest block row to the bottom edge of the image
const HEAD = 4, HEAD_SYM = 8;
export const ID_LEN = 12;   // in the pixel code the start of the profile ID is enough

// me/friend: [profile ID, name]; give: cards from me to friend, get: from friend to me. game: key of the open game.
// tradeId: same across all versions of a trade (default = ticket number), version: 1, 2 … for counter-offers,
// kind: "o" offer · "f" closing, money: € from me to friend (negative = friend pays).
export function create(me, friend, give, get, { tradeId = null, version = 1, kind = "o", money = 0.0, game = "mtg",
                                               now = Date.now() / 1000 } = {}) {
  const tid = hexId(8);
  const cur = game;
  const full = c => {   // every card with its game (if not given: the open one)
    c = cardOf(c);
    while (c.length < 6) c.push("");
    return c.slice(0, 6).concat([c.length > 6 && c[6] ? c[6] : cur]);
  };
  const a = give.map(full), b = get.map(full);
  const n = new Map();
  for (const c of a.concat(b)) n.set(c[6], (n.get(c[6]) || 0) + Math.trunc(Number(c[4] || 1)));
  // game of the ticket = the one with the most cards (tie: the open one); cards sorted from most to fewest
  const rank = [...n.keys()].map((x, i) => [x, i])
    .sort((p, q) => (n.get(q[0]) - n.get(p[0])) || ((p[0] !== cur) - (q[0] !== cur)) || p[1] - q[1]).map(x => x[0]);
  const g = rank.length ? rank[0] : cur;
  const norm = cards => cards.map((c, i) => [c, i]).sort((p, q) => rank.indexOf(p[0][6]) - rank.indexOf(q[0][6]) || p[1] - q[1])
    .map(([c]) => (c[6] === g ? c.slice(0, 6) : c));
  return { v: VERSION, id: tid, t: Math.trunc(now), f: [me[0] || "", me[1] || ""], o: [friend[0] || "", friend[1] || ""],
           a: norm(a), b: norm(b), x: tradeId || tid, n: Math.trunc(Number(version)), k: kind,
           m: Math.trunc(pyRound(Number(money || 0) * 100)), g };
}

// Game of the ticket (tickets without one: Magic).
// review H2-4 (08.11., library's PC collection/ticket.py valid() 1:1): a ticket in shape or not at all – nothing is
// shortened; a violation discards it (the image says „no ticket“, the mailbox doesn't file it)
const ID = /^[A-Za-z0-9_-]{1,40}$/;
const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const noTag = s => typeof s === "string" && !/[<>]/.test(s);
const person = p => Array.isArray(p) && p.length === 2 && typeof p[0] === "string" && p[0].length <= 64 && noTag(p[1]) && p[1].length <= 80;
function cardOk(c) {
  if (!Array.isArray(c) || c.length < 4 || c.length > 7) return false;
  if (!field(c[0]) || !field(c[1]) || !field(c[2])) return false;
  if (c.length > 3 && !foilOk(c[3])) return false;
  if (c.length > 4 && !isInt(c[4], 1, 999)) return false;
  if (c.length > 5 && c[5] != null && !(noTag(c[5]) && c[5].length <= 200)) return false;
  if (c.length > 6 && c[6] && !isGame(c[6])) return false;
  return true;
}
export function valid(t) {
  if (!t || typeof t !== "object" || Array.isArray(t) || t.v !== VERSION) return false;
  if (typeof t.id !== "string" || !ID.test(t.id) || ("x" in t && t.x != null && !(typeof t.x === "string" && ID.test(t.x)))) return false;
  if (t.g != null && t.g !== "" && !isGame(t.g)) return false;
  if (!person(t.f) || !person(t.o)) return false;
  if (!Array.isArray(t.a) || !Array.isArray(t.b) || t.a.length + t.b.length > 2000) return false;
  if (![...t.a, ...t.b].every(cardOk)) return false;
  if ("n" in t && t.n != null && !isInt(t.n, 1, 1000)) return false;
  if ("k" in t && t.k != null && t.k !== "o" && t.k !== "f") return false;
  if ("m" in t && t.m != null && !(typeof t.m === "number" && Number.isFinite(t.m) && Math.abs(t.m) <= 1e9)) return false;
  return true;
}

export const gameOf = t => t.g || "mtg";

// Game of a card in the ticket: its own (7th field) or the ticket's.
export const cardGame = (c, t) => (Array.isArray(c) && c.length > 6 && c[6] ? c[6] : null) || gameOf(t);

// All games of a ticket (the ticket's own first).
export function gamesIn(t) {
  const out = [gameOf(t)];
  for (const c of (t.a || []).concat(t.b || [])) { const g = cardGame(c, t); if (!out.includes(g)) out.push(g); }
  return out;
}

// "o" offer, "f" closing – tickets without a kind count as closing (they were booked directly).
export const kind = t => t.k || "f";

// Money from my point of view in €: positive = I pay, negative = I receive.
export function moneyFromMe(t, myId) {
  const m = Math.trunc(Number(t.m || 0)) / 100;
  const sd = side(t, myId);
  if (sd === null) return 0.0;
  const o = t.o || ["", ""];
  return sd[2] === o || JSON.stringify(sd[2]) === JSON.stringify(o) ? m : -m;
}

// copy dict (collection item) -> ticket card; a card that is already a list stays as it is
export function cardOf(c) {
  if (Array.isArray(c)) return [...c];
  const out = [String(c.set || "").toLowerCase(), String(c.number || ""), c.lang || "en", c.foil ? 1 : 0,
               Math.trunc(Number(c.count || 1)), c.name || ""];
  return c.game ? out.concat([c.game]) : out;
}

// Ticket number for display: 7F3A-21C9.
export function label(t) {
  const i = String(t.id || "").toUpperCase();
  return i.length >= 8 ? `${i.slice(0, 4)}-${i.slice(4, 8)}` : i;
}

// From my point of view: -> [give, get, partner [ID, name]] or null if the ticket does not concern me.
export function side(t, myId) {
  const me = pid => {
    pid = String(pid || "");
    return !!pid && !!myId && (pid.length < myId.length ? myId.startsWith(pid) : pid === myId);
  };
  if (me((t.o || [""])[0])) return [t.b || [], t.a || [], t.f || ["", ""]];
  if (me((t.f || [""])[0])) return [t.a || [], t.b || [], t.o || ["", ""]];
  return null;
}

// ---------- Bytes ----------
// For the pixel code: without card names, profile IDs shortened.
export function compact(t) {
  const cut = (s, n) => [...String(s)].slice(0, n).join("");   // Python slices by code points
  const out = { v: t.v, id: t.id, t: t.t, f: [cut(t.f[0], ID_LEN), cut(t.f[1], 24)], o: [cut(t.o[0], ID_LEN), cut(t.o[1], 24)],
                a: t.a.map(c => c.slice(0, 5)), b: t.b.map(c => c.slice(0, 5)) };
  if (t.g && t.g !== "mtg") out.g = t.g;   // game (Magic: omitted – like old tickets)
  for (const key of ["a", "b"]) {   // cards from other games: [index, game]
    const other = t[key].map((c, i) => [i, c]).filter(([, c]) => c.length > 6 && c[6]).map(([i, c]) => [i, c[6]]);
    if (other.length) out["g" + key] = other;
  }
  for (const k of ["x", "n", "k", "m"]) {   // trade ID, version, kind, money (missing in old tickets)
    const v = t[k];
    if (!(v === undefined || v === null || v === "" || v === 0 || v === false) || (k === "k" && v)) out[k] = v;
  }
  return out;
}

const nsymOf = n => Math.max(10, (Math.floor(n / 4) + 1) & ~1);
const sizes = (total, blocks) => [...Array(blocks).keys()].map(i => Math.floor(total / blocks) + (i < total % blocks ? 1 : 0));

async function pipe(bytes, stream) {
  const out = await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer();
  return new Uint8Array(out);
}
// review H2-7 (ports 10.11.): unpacking stops at a limit – a tiny ticket that would inflate to gigabytes (a „zip bomb“)
// is refused instead of filling the tab's memory. -> the bytes, or throws {kind: "too_big"}
export async function inflateCapped(bytes, max, format = "deflate") {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const parts = [];
  let n = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    n += value.length;
    if (n > max) { reader.cancel().catch(() => {}); throw Object.assign(new Error("unpacked data too big"), { kind: "too_big" }); }
    parts.push(value);
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
export const TICKET_MAX = 1 << 20;   // a ticket's text: far below 1 MB (the pixel code carries a few KB)
export const zlibCompress = bytes => pipe(bytes, new CompressionStream("deflate"));
export const zlibDecompress = bytes => inflateCapped(bytes, TICKET_MAX);

// The JSON the pixel code carries (json.dumps(…, separators=(",", ":"), ensure_ascii=False))
export const compactJson = t => JSON.stringify(compact(t));

export async function toBytes(t) {
  const body = await zlibCompress(new TextEncoder().encode(compactJson(t)));
  let blocks = 1;
  while (Math.max(...sizes(body.length, blocks)) + nsymOf(Math.max(...sizes(body.length, blocks))) > 255) blocks += 1;
  const out = [...rscode.encode([VERSION, blocks, body.length >> 8, body.length & 255], HEAD_SYM)];
  let pos = 0;
  for (const n of sizes(body.length, blocks)) {
    out.push(...rscode.encode(body.subarray(pos, pos + n), nsymOf(n)));
    pos += n;
  }
  return Uint8Array.from(out);
}

// Fixed scrambling pattern (so the code looks evenly "pixelated", even with many zeros).
export function mask(n) {
  let x = 0x2f6b;
  const out = new Array(n);
  for (let i = 0; i < n; i++) {
    x = Number((BigInt(x) * 1103515245n + 12345n) & 0x7fffffffn);
    out[i] = (x >> 16) & 1;
  }
  return out;
}

// -> [rows, [0/1 …]] for the grid; row 0 is the lowest. null if the ticket is too large.
export async function bits(t, lay = RECEIPT) {
  const data = await toBytes(t);
  const raw = [];
  for (const b of data) for (let k = 0; k < 8; k++) raw.push((b >> (7 - k)) & 1);
  const rows = Math.ceil(raw.length / lay.COLS);
  if (rows > lay.MAX_ROWS) return null;
  while (raw.length < rows * lay.COLS) raw.push(0);
  const m = mask(raw.length);
  return [rows, raw.map((a, i) => a ^ m[i])];
}

export const bandHeight = (rows, lay = RECEIPT) => rows * lay.M + BOTTOM;

// Block i -> [x, y, edge length] in logical pixels (imgH = logical image height).
export function moduleRect(i, imgH, lay = RECEIPT) {
  const r = Math.floor(i / lay.COLS), c = i % lay.COLS;
  return [lay.X0 + c * lay.M, imgH - BOTTOM - (r + 1) * lay.M, lay.M];
}

// ---------- Reading ----------
// gray: {data: Uint8Array|Uint8ClampedArray (one byte per pixel), width, height}
function sample(gray, s, dy, start, count, lay) {
  const { data, width: w, height: h } = gray;
  const rad = Math.max(1, Math.trunc(lay.M * s * 0.22));
  const out = [];
  for (let i = start; i < start + count; i++) {
    const r = Math.floor(i / lay.COLS), c = i % lay.COLS;
    const cx = Math.trunc(pyRound((lay.X0 + (c + 0.5) * lay.M) * s));
    const cy = Math.trunc(pyRound(h - (BOTTOM + (r + 0.5) * lay.M) * s + dy));
    if (!(rad <= cx && cx < w - rad && rad <= cy && cy < h - rad)) return null;
    let sum = 0, n = 0;
    for (let y = cy - rad; y <= cy + rad; y++) for (let x = cx - rad; x <= cx + rad; x++) { sum += data[y * w + x]; n++; }
    out.push(sum / n);
  }
  return out;
}

function bitsOf(vals) {
  const s = [...vals].sort((a, b) => a - b);
  const k = Math.floor(vals.length / 10);
  const thr = (s[k] + s[s.length - k - 1]) / 2;
  return vals.map(v => (v > thr ? 1 : 0));
}

function toBytesOfBits(bitlist) {
  const out = [];
  for (let i = 0; i < bitlist.length - 7; i += 8) {
    let b = 0;
    for (let k = 0; k < 8; k++) b |= bitlist[i + k] << (7 - k);
    out.push(b);
  }
  return Uint8Array.from(out);
}

// Pixel code from a grayscale picture (ticket at full width) -> ticket (without card names) or null.
export async function decodeGray(gray, layouts = LAYOUTS) {
  for (const lay of layouts) {
    const t = await decodeGrayIn(gray, lay);
    if (t !== null) return t;
  }
  return null;
}

async function decodeGrayIn(gray, lay) {
  const s = gray.width / lay.W;
  const headBits = (HEAD + HEAD_SYM) * 8;
  for (let dy of [0, -0.35, 0.35, -0.7, 0.7]) {
    dy *= lay.M * s;
    let vals = sample(gray, s, dy, 0, headBits, lay);
    if (vals === null) continue;
    let m = mask(headBits);
    let head;
    try { head = rscode.decode(toBytesOfBits(bitsOf(vals).map((a, i) => a ^ m[i])), HEAD_SYM); } catch (e) { continue; }
    const [ver, blocks, hi, lo] = head;
    if (ver !== VERSION || !blocks) continue;
    const sz = sizes((hi << 8) | lo, blocks);
    const total = headBits + sz.reduce((acc, n) => acc + (n + nsymOf(n)) * 8, 0);
    vals = sample(gray, s, dy, 0, total, lay);
    if (vals === null) continue;
    m = mask(total);
    const all = bitsOf(vals).map((a, i) => a ^ m[i]);
    const data = toBytesOfBits(all.slice(headBits));
    let t;
    try {
      const body = [];
      let pos = 0;
      for (const n of sz) {
        const k = n + nsymOf(n);
        body.push(...rscode.decode(data.subarray(pos, pos + k), nsymOf(n)));
        pos += k;
      }
      t = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await zlibDecompress(Uint8Array.from(body))));
    } catch (e) { continue; }
    if (t && typeof t === "object" && !Array.isArray(t) && t.v === VERSION) return expand(t);
  }
  return null;
}

// Pixel code -> ticket: attach the card games from "ga"/"gb" back onto the cards.
export function expand(t) {
  for (const key of ["a", "b"]) {
    const list = t["g" + key] || [];
    delete t["g" + key];
    for (const [i, g] of list) {
      const cards = t[key] || [];
      if (i >= 0 && i < cards.length && Array.isArray(cards[i])) {
        const c = cards[i];
        while (c.length < 6) c.push("");
        c.length = 6;
        c.push(g);
      }
    }
  }
  return t;
}

// ---------- The PNG text (the full ticket, read first) ----------
const CRC = (() => {
  const tab = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; tab[n] = c >>> 0; }
  return tab;
})();
function crc32(bytes) {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const u32 = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];
const latin1 = bytes => String.fromCharCode(...bytes);

// The text stored under `key` in a PNG file (tEXt, zTXt or iTXt – as Qt writes and reads them) -> string | null
export async function pngText(bytes, key = TEXT_KEY) {
  bytes = new Uint8Array(bytes);
  if (!PNG_SIG.every((v, i) => bytes[i] === v)) return null;
  for (let p = 8; p + 12 <= bytes.length;) {
    const len = u32(bytes, p), type = latin1(bytes.subarray(p + 4, p + 8)), body = bytes.subarray(p + 8, p + 8 + len);
    p += 12 + len;
    if (type === "IEND") break;
    if (!["tEXt", "zTXt", "iTXt"].includes(type)) continue;
    const z = body.indexOf(0);
    if (z < 0 || latin1(body.subarray(0, z)) !== key) continue;
    try {
      if (type === "tEXt") return latin1(body.subarray(z + 1));
      if (type === "zTXt") return latin1(await zlibDecompress(body.subarray(z + 2)));
      const compressed = body[z + 1];
      let q = body.indexOf(0, z + 3);       // language tag
      q = body.indexOf(0, q + 1);           // translated keyword
      const text = body.subarray(q + 1);
      return new TextDecoder().decode(compressed ? await zlibDecompress(text) : text);
    } catch (e) { return null; }
  }
  return null;
}

// PNG bytes + the ticket as text (an iTXt chunk before IEND, UTF-8) -> new PNG bytes (the desktop reads it back)
export function withPngText(bytes, text, key = TEXT_KEY) {
  bytes = new Uint8Array(bytes);
  let end = -1;
  for (let p = 8; p + 12 <= bytes.length;) {
    const len = u32(bytes, p);
    if (latin1(bytes.subarray(p + 4, p + 8)) === "IEND") { end = p; break; }
    p += 12 + len;
  }
  if (end < 0) throw new Error("not a PNG file");
  const enc = new TextEncoder();
  const data = Uint8Array.from([...enc.encode("iTXt"), ...enc.encode(key), 0, 0, 0, 0, 0, ...enc.encode(text)]);
  const len = data.length - 4;
  const crc = crc32(data);
  const chunk = Uint8Array.from([len >>> 24, (len >>> 16) & 255, (len >>> 8) & 255, len & 255, ...data,
                                 crc >>> 24, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255]);
  const out = new Uint8Array(bytes.length + chunk.length);
  out.set(bytes.subarray(0, end));
  out.set(chunk, end);
  out.set(bytes.subarray(end), end + chunk.length);
  return out;
}

// Ticket from an image file's bytes: first the text in the PNG file, otherwise the pixel code (gray = the decoded
// picture as {data, width, height}, from the page's canvas). -> ticket or null
export async function readImage(bytes, gray = null) {
  const txt = await pngText(bytes);
  if (txt) {
    try {
      const t = JSON.parse(txt);
      if (valid(t)) return t;   // H2-4: in shape or no ticket
    } catch (e) { /* the pixel code then */ }
  }
  const t = gray ? await decodeGray(gray) : null;
  return t && valid(t) ? t : null;
}

export const isTicketFile = name => /\.(png|jpe?g|webp|bmp)$/i.test(String(name));
