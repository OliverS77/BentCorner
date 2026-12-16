// Disney Lorcana – what the scanner (recog/scanner.js) needs to know about the card (see games/mtg.js). Ported from
// the desktop (games/lorcana.py): the line "123/204 · EN · 5" at the bottom left = number / set size · language · set
// (promos: the grouping "P1" instead of the size, which then is the set) + the name in the middle. No fingerprint:
// line + name read = the print. Locations lie turned (landscape) – not read here, they ask. Greyed out in the web until
// the game is cleared (plan §2: no packs until the publisher answers). Key as on the desktop (games/__init__.py).

const LANGS = {EN: "", DE: "de", FR: "fr", IT: "it", JA: "ja", JP: "ja"};
const SEP = "[^A-Za-z0-9]+";
const NUM = "\\d[\\dOo]{0,2}";
const TOTAL = "\\d[\\dOoD]{0,2}";   // set size: only decides which part names the set – never the card itself
const FOOT = new RegExp(`(?<![A-Za-z0-9])((?:D(?=\\d))?${NUM}[A-Ea-e]?)\\s*/\\s*([A-Za-z]{1,3}\\d{0,3}|${TOTAL})${SEP}` +
                        `([A-Za-z]{2})${SEP}([QqPp]?\\d{1,2})(?![A-Za-z0-9])`);
const FOOT_PROMO = new RegExp(`(?<![A-Za-z0-9])\\d{1,2}\\s*[A-Za-z]{2,4}${SEP}([A-Za-z]{2})${SEP}(${NUM})\\s*/\\s*` +
                              `([A-Za-z]{1,3}\\d{0,2})(?![A-Za-z0-9])`);
const digits = s => s.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");

export default {
  key: "lorcana",
  counts: false,
  fingerprint: false,
  aspect: 88 / 63,
  // name + version in the middle of the upright card (desktop NAME_BAND 0.42–0.75)
  name: {strip: [0.04, 0.50, 0.96, 0.72], min: 0.018, max: 0.07, thr: 0.05, pad: 0.3},
  line: {strip: [0.0, 0.88, 0.50, 1.00], min: 0.008, max: 0.035, thr: 0.03, pad: 0.4, x1: 0.50, rows: 1, tries: 3},
  nameLangs: ["de", "fr", "it"],
  // the name and its version ("Elsa – Snow Queen") read in one line, or the name alone
  fold: t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),

  // = games/lorcana.py footer_parse -> {code: set ("1", "Q1", "P1"), nums: [number ("5", "4A")], lang}
  parseLine(text) {
    let lang, number, code;
    let m = FOOT_PROMO.exec(text || "");
    if (m) {
      [lang, number, code] = [m[1].toUpperCase(), digits(m[2]), m[3].toUpperCase()];
    } else {
      m = FOOT.exec(text || "");
      if (!m) return {code: null, nums: [], lang: null};
      let total;
      [number, total, lang, code] = [m[1], m[2].toUpperCase(), m[3].toUpperCase(), m[4].toUpperCase()];
      if (number[0] === "D") number = "0" + number.slice(1);   // leading 0 read as D ("D1/D23")
      const variant = /[A-Za-z]$/.test(number) && !/[Oo]$/.test(number);   // 4a – an O at the end is a zero
      number = variant ? digits(number.slice(0, -1)) + number.slice(-1).toUpperCase() : digits(number);
      const numeric = /^\d+$/.test(digits(total)) || /^\d/.test(total) && /^\d+$/.test(digits(total.replace(/D/g, "0")));
      if (!numeric) code = total;   // the promo grouping is the set
    }
    if (!(lang in LANGS)) return {code: null, nums: [], lang: null};
    return {code, nums: [number.replace(/^0+(?=\d)/, "")], lang: LANGS[lang]};
  },
  img: "{img}",   // the card data's image URL as it is (meta.cards[i][5]); /dl/web's manifest may name a mirror
};
