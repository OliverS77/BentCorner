// SCAN°'s files for one game (Scanner.init({manifest})) – scanner 05.11.2026 (0.26: the helper mode only had Magic).
// The page's files.json carries Magic only (data/, models/ – already in the phone's cache); Pokémon and Yu-Gi-Oh!
// lie in /dl/web (98's manifest, keys "<game>/<name>"). For such a game: its files from /dl/web, the shared files
// (runtime, model, line reader) still the page's own – same build as the page's code, and no second download.
// null = files.json alone is right (as before). No imports: lab.html?helfer loads it (logic/ is on the bc_lab list).
const SHARED = ["model", "ocr", "ocr-chars", "ort", "ort-wasm", "ort-wasm-mjs"];
// The hard line (lead 07.11., like performance' list on the PC – new sets come by themselves from /dl/web): data never
// replaces code. From /dl/web only a game's card data by name (DATA) and only as data files (DATA_EXT) – never the
// runtime, the model, the line reader nor any .js/.mjs/.wasm/.onnx; those are the page's own (same build as its code).
// Missing in the page = SCAN° says "missing" (recog/scanner.js), never fetched from /dl/web.
export const DATA = /^(meta|cards|details|index|scale|index-add|meta-add|LICENSES|names-[a-z]{2})$/;   // -add: FP-ADD
const DATA_EXT = /\.(json|bin|txt)(\.gz)?$/i;
// review H3-4 (ports 10.11.): the path must have the server's own shape – „<game>/<name>.<sha8>.<ext>“ under /dl/web/,
// this game's folder, no scheme, no „..“ – never another host or a page outside /dl/web (its 410 switch)
export const pathOk = (p, key) => typeof p === "string" && p.startsWith(`${key}/`) && !p.includes("..") &&
  /^[a-z]+\/[A-Za-z0-9_.-]+\.[0-9a-f]{8}\.[a-z.]+$/.test(p);
export const isData = (k, e, key) => k.startsWith(`${key}/`) && DATA.test(k.slice(key.length + 1)) && DATA_EXT.test(String(e?.path || "").split(/[?#]/)[0]) &&
  pathOk(e?.path, key);
// image patterns from the manifest: only this site's own (our mirrors under /dl/…) – an address elsewhere is dropped
export function ownImages(img, at = globalThis.location?.href) {
  const out = {};
  for (const [g, p] of Object.entries(img || {})) {
    try { if (typeof p === "string" && new URL(p, new URL("/dl/web/", at)).origin === new URL(at).origin) out[g] = p; } catch (e) { /* dropped */ }
  }
  return out;
}

const has = (f, key) => !!f && (!!f[`${key}/meta`] || key === "mtg" && !!f.meta);
const abs = (e, base) => e?.path ? { ...e, path: new URL(e.path, base).href } : e;

// Magic (Oliver/lead 21.11.2026, video 03:14): the page's own Magic data were 01.10.'s and never refreshed – the scanner
// didn't know a card the library had (TRK 86). Now Magic too from /dl/web, like Pokémon and Yu-Gi-Oh! (new sets
// without a new app build), when /dl/web has all three of its fingerprint files – otherwise the page's (as before)
const FP_DATA = ["meta", "index", "scale"];
const webFp = (wf, key) => FP_DATA.every(n => isData(`${key}/${n}`, wf?.[`${key}/${n}`], key));

// web, page: /dl/web/manifest.json and the page's files.json as read; at: the page's address
export function pick(key, web, page, at = globalThis.location?.href) {
  const pf = page?.files, wf = web?.files;
  if (!has(wf, key) || has(pf, key) && !(key === "mtg" && webFp(wf, key))) return null;
  const webBase = new URL("/dl/web/", at).href, pageBase = new URL("./", at).href;
  const files = {};
  for (const [k, e] of Object.entries(wf)) if (isData(k, e, key)) files[k] = abs(e, webBase);
  for (const n of SHARED) {   // only ever the page's own
    const e = pf?.[`common/${n}`] || pf?.[n];
    if (e?.path) files[`common/${n}`] = abs(e, pageBase);
  }
  return { files, base: webBase, img: ownImages(web.img, at) };
}

// read both (no cache: a new build answers at once) – never throws, null as above; /dl/web's only with a valid web-key
// signature (A14, logic/webmanifest.js – loaded when needed, logic/ and vendor/ are on the bc_lab list)
export async function load(key) {
  const get = u => fetch(u, { cache: "no-cache", credentials: "same-origin" }).then(r => r.ok ? r.json() : null).catch(() => null);
  const signed = () => import("./webmanifest.js").then(M => M.readAll()).catch(() => null);
  const [web, page] = await Promise.all([signed(), get("./files.json")]);
  return pick(key, web, page);
}
