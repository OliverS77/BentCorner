// How hard a protect code the user chose is to guess (Oliver 07.11.2026: own codes allowed, minimum strength; lead: ONE
// rule for desktop and web). 1:1 the desktop's collection/codestrength.py (performance, desk-duties da54ab65 – the rule
// is in its module text), checked against docs/web/codestrength-vectors.json (exact millibits). Runs only on the
// device; the code never leaves it. The word list: assets/codewords.txt.gz (zxcvbn-ts language lists, see LICENSES.txt).
//
//   strength(text, words) -> {bits, mbits, score 0..3, ok}     ok: at least MIN_BITS (60); words: Map word -> rank
//   loadWords()            -> the Map (fetched once, gzip)
import { normRescue, RESCUE_LEN } from "./rescue.js";

export const MIN_BITS = 60;
const MAX_LEN = 256, PIECE = 24;
const LEET = { 4: "a", "@": "a", 3: "e", 1: "i", "!": "i", 0: "o", 5: "s", $: "s", 7: "t", "+": "t", 8: "b", 9: "g", 2: "z" };
const ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "qwertzuiop", "yxcvbnm", "1234567890"];
const SEPARATORS = " -_.";   // between words: an attacker tries only a few

export const mb = x => Math.floor(Math.log2(x) * 1000 + 0.5);

export function pool(c) {
  if (SEPARATORS.includes(c)) return 4;
  if ((c >= "a" && c <= "z") || (c >= "A" && c <= "Z")) return 26;
  if (c >= "0" && c <= "9") return 10;
  if (c.codePointAt(0) < 128) return 33;
  return 100;
}

// Python's str.isalpha / isupper for one code point
const isAlpha = c => /\p{L}/u.test(c), isUpper = c => /\p{Uppercase}/u.test(c);
function caseCost(orig) {
  const letters = Array.from(orig).filter(isAlpha);
  const up = letters.filter(isUpper).length;
  if (up === 0) return 0;
  if (up === letters.length || (up === 1 && isUpper(letters[0]))) return 1000;
  return 1000 * Math.min(up, letters.length - up);
}

const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const okDay = (d, m, y) => y >= 1900 && y <= 2039 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m);
function isDate(d) {
  if (d.length === 6) {
    const y = +d.slice(4);
    return okDay(+d.slice(0, 2), +d.slice(2, 4), y < 40 ? 2000 + y : 1900 + y);
  }
  return d.length === 8 && (okDay(+d.slice(0, 2), +d.slice(2, 4), +d.slice(4)) || okDay(+d.slice(6), +d.slice(4, 6), +d.slice(0, 4)));
}

// -> the cheapest millibits of a single piece (orig: the piece as typed, low: lower-cased), or null
function piece(orig, low, wl) {
  const cps = Array.from(low), n = cps.length;
  const best = [];
  const cc = caseCost(orig);
  const r = wl.get(low);
  if (r) best.push(mb(r) + cc);
  const un = cps.map(c => LEET[c] ?? c).join("");
  if (un !== low && wl.get(un)) best.push(mb(wl.get(un)) + cc + 1000);
  const rv = [...cps].reverse().join("");
  if (rv !== low && wl.get(rv)) best.push(mb(wl.get(rv)) + cc + 1000);
  if (new Set(cps).size === 1) best.push(mb(pool(cps[0])) + mb(n));
  const steps = new Set(cps.slice(1).map((c, i) => c.codePointAt(0) - cps[i].codePointAt(0)));
  const digits = /^\p{Nd}+$/u.test(low), az = cps.every(c => c >= "a" && c <= "z");
  if (steps.size === 1 && (steps.has(1) || steps.has(-1)) && (digits || az)) best.push(mb(pool(cps[0])) + mb(n) + (steps.has(-1) ? 1000 : 0));
  if (ROWS.some(row => row.includes(low) || row.includes(rv))) best.push(mb(44) + mb(n));
  if (/^[0-9]+$/.test(low)) {
    if (n === 4 && +low >= 1900 && +low <= 2039) best.push(mb(140));
    if ((n === 6 || n === 8) && isDate(low)) best.push(mb(36500));
  }
  return best.length ? Math.min(...best) : null;
}

export function strength(text, words) {
  let code;
  try { code = normRescue(text); } catch (e) { return { bits: 0, mbits: 0, score: 0, ok: false }; }
  const raw = String(text ?? "").toUpperCase().split(/[\s\x1c-\x1f]+/).join("").replaceAll("-", "");
  let total;
  if (code === raw && Array.from(code).length === RESCUE_LEN + 1) total = 119000;   // the generated format: random
  else {
    const cps = Array.from(code).slice(0, MAX_LEN), low = cps.map(c => c.toLowerCase()), n = cps.length;
    const cost = [0];
    for (let j = 1; j <= n; j++) {
      let m = cost[j - 1] + mb(pool(cps[j - 1]));
      for (let i = Math.max(0, j - PIECE); i < j - 2; i++) {
        const p = piece(cps.slice(i, j).join(""), low.slice(i, j).join(""), words);
        if (p !== null && cost[i] + p < m) m = cost[i] + p;
      }
      cost.push(m);
    }
    total = cost[n];
  }
  const bits = Math.floor(total / 1000);
  return { bits, mbits: total, score: bits < 40 ? 0 : bits < MIN_BITS ? 1 : bits < 80 ? 2 : 3, ok: bits >= MIN_BITS };
}

// the word list: line number = rank (empty lines count too, like the desktop's enumerate)
export function wordsOf(textContent) {
  const out = new Map();
  textContent.split("\n").forEach((w, i) => { if (w) out.set(w, i + 1); });
  return out;
}
let loading = null;
export function loadWords(url = new URL("../assets/codewords.txt.gz", import.meta.url)) {
  return (loading ??= (async () => {
    const r = await fetch(url);
    if (!r.ok) throw new Error("word list " + r.status);
    const text = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).text();
    return wordsOf(text);
  })().catch(e => { loading = null; throw e; }));   // no connection: the next try fetches again
}
