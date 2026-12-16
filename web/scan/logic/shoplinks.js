// cards/shoplinks.py market_links 1:1 – the shop links of a card, exactly the desktop's (no other partners, lead
// 02.11.): Cardmarket, TCGplayer, eBay, and for German users Kleinanzeigen; the main shop first (conditions.primaryShop).
// The card data's exact links (purchase_uris) when it has them, else a search by name.
import { primaryShop } from "./conditions.js";

export const SHOPS = [["cardmarket", "Cardmarket"], ["tcgplayer", "TCGplayer"], ["ebay", "eBay"], ["kleinanzeigen", "Kleinanzeigen"]];
// games/<game>.py market
export const MARKET = {
  mtg: { cardmarket: "Magic", tcgplayer: "magic", search_word: "mtg" },
  pokemon: { cardmarket: "Pokemon", tcgplayer: "pokemon", search_word: "pokemon" },
  yugioh: { cardmarket: "YuGiOh", tcgplayer: "yugioh", search_word: "yugioh" },
  lorcana: { cardmarket: "Lorcana", tcgplayer: "lorcana-tcg", search_word: "lorcana" },
};

// shoplinks._german: German app or euro (no currency = euro)
const german = (s, appLang) => appLang === "de" || (s.currency || "EUR") === "EUR";

// urllib.parse.quote_plus: everything but letters, digits and _.-~ encoded, spaces as +
export const quotePlus = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase())
  .replace(/%20/g, "+");
// urllib.parse.quote with safe "/" (the slug is letters, digits and hyphens anyway)
const quote = s => encodeURIComponent(s).replace(/[!'()*]/g, c => "%" + c.charCodeAt(0).toString(16).toUpperCase()).replace(/%2F/g, "/");

// "Kleinanzeigen puts the search in the path: words joined by hyphens, no punctuation."
export const slug = text => [...text.toLowerCase()].map(ch => /[\p{L}\p{N}]/u.test(ch) ? ch : " ").join("").split(/\s+/).filter(Boolean).join("-");

// _with_param: parse_qs (keep blanks) -> set the key -> urlencode(doseq) – Python's encoding (quote_plus), not the URL API's
const unq = s => decodeURIComponent(s.replace(/\+/g, " "));
function withParam(url, key, value) {
  const at = url.indexOf("?"), hashAt = url.indexOf("#");
  const base = at < 0 ? (hashAt < 0 ? url : url.slice(0, hashAt)) : url.slice(0, at);
  const query = at < 0 ? "" : url.slice(at + 1, hashAt > at ? hashAt : undefined);
  const frag = hashAt < 0 ? "" : url.slice(hashAt);
  const q = new Map();
  for (const part of query.split(/[&;]/)) {
    if (!part) continue;
    const i = part.indexOf("=");
    const k = unq(i < 0 ? part : part.slice(0, i)), v = i < 0 ? "" : unq(part.slice(i + 1));
    if (!q.has(k)) q.set(k, []);
    q.get(k).push(v);
  }
  q.set(key, [value]);
  const enc = [...q].flatMap(([k, vs]) => vs.map(v => quotePlus(k) + "=" + quotePlus(v))).join("&");
  return base + "?" + enc + frag;
}
// same page, straight to the foil offers (Scryfall's affiliate links carry the real URL in "u")
function foilUrl(key, url) {
  if (key === "cardmarket") return withParam(url, "isFoil", "Y");
  if (key === "tcgplayer") {
    const m = /[?&]u=([^&#]*)/.exec(url);
    const inner = m ? unq(m[1]) : null;
    return inner ? withParam(url, "u", withParam(inner, "Printing", "Foil")) : withParam(url, "Printing", "Foil");
  }
  return url;
}

// -> [{key, label, host, url, group: "main" | "local"}]
export function marketLinks(card, { settings = {}, appLang = "en", game = "mtg", foil = false } = {}) {
  card = card || {};
  const name = card.name || "";
  if (!name) return [];
  const face = name.split(" // ")[0];
  const setName = card.set_name || "";
  const uris = card.purchase_uris || {};
  const de = german(settings, appLang);
  const off = new Set(settings.shops_off || []);
  const lang = de ? "de" : "en";
  const mk = MARKET[game] || {};
  const word = mk.search_word || "";
  // review W8 (ports 10.11.): the card data's own links only as https:// – anything else (javascript:, data:) -> the search
  const web = u => (typeof u === "string" && /^https:\/\//i.test(u) ? u : "");
  let links = {
    cardmarket: web(uris.cardmarket) || `https://www.cardmarket.com/${lang}/${mk.cardmarket || ""}/Products/Search?searchString=${quotePlus(face)}`,
    tcgplayer: web(uris.tcgplayer) || `https://www.tcgplayer.com/search/${mk.tcgplayer || ""}/product?q=${quotePlus(face)}`,
    ebay: `https://www.ebay.${de ? "de" : "com"}/sch/i.html?_nkw=` +
      quotePlus(`${face} ${setName} ${foil ? "foil " : ""}${word}`.replace(/ {2}/g, " ").trim()),
    kleinanzeigen: "https://www.kleinanzeigen.de/s-" + quote(slug(`${face} ${foil ? "foil " : ""}${word}`)) + "/k0",
  };
  if (foil) links = Object.fromEntries(Object.entries(links).map(([k, u]) => [k, foilUrl(k, u)]));
  const hosts = { cardmarket: "cardmarket.com", tcgplayer: "tcgplayer.com", ebay: de ? "ebay.de" : "ebay.com", kleinanzeigen: "kleinanzeigen.de" };
  const first = primaryShop({ ...settings, lang: appLang });
  const order = de ? ["cardmarket", "tcgplayer", "ebay", "kleinanzeigen"] : ["tcgplayer", "cardmarket", "ebay"];
  if (order[0] !== first && order.includes(first)) { order.splice(order.indexOf(first), 1); order.unshift(first); }
  const label = Object.fromEntries(SHOPS);
  return order.filter(k => !off.has(k)).map(k => ({ key: k, label: label[k], host: hosts[k], url: links[k],
                                                     group: k === "kleinanzeigen" ? "local" : "main" }));
}

// legal/lead 02.11.: exactly one small sentence on where the links come from – and none when no link is shown.
// -> the English text (tr() gives the user's language) or "".
export const SCRYFALL_NOTE = "Shop links come from Scryfall and may carry Scryfall's partner code. Bent°Corner earns nothing from them.";
export const DIRECT_NOTE = "Shop links lead straight to the shops' own pages, without a partner code. Bent°Corner earns nothing from them.";
export function shopNote(card, links) {
  if (!links || !links.length) return "";
  const uris = (card && card.purchase_uris) || {};
  return uris.cardmarket || uris.tcgplayer ? SCRYFALL_NOTE : DIRECT_NOTE;
}
