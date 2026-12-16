// Yu-Gi-Oh! – what the scanner (recog/scanner.js) needs to know about the card (see games/mtg.js). Its line is the
// set code under the artwork, "LOB-EN001": set + region (= language) + number in one row – the print exactly, up to
// the rarity (a Starlight Rare reads the same: the print question). Key as on the desktop (games/__init__.py).
// The fingerprints are one per image (tools/web_index.py --game yugioh): rarities and reprints share it.

// the region in the set code -> the card's language and the regions its number may be stored under in the card data
// (YGOPRODeck: the European TCG prints share the English numbers, "DE040" = "EN040"; old codes had one letter,
// "LOB-G001"; no region at all = the first North American prints, "LOB-001")
const REGIONS = {
  EN: ["", ["EN", "E"]], E: ["", ["E", "EN"]], DE: ["de", ["EN", "DE", "G"]], G: ["de", ["G", "EN", "DE"]],
  FR: ["fr", ["EN", "FR", "F"]], F: ["fr", ["F", "EN", "FR"]], IT: ["it", ["EN", "IT", "I"]], I: ["it", ["I", "EN", "IT"]],
  PT: ["pt", ["PT", "EN", "P"]], P: ["pt", ["P", "PT", "EN"]], SP: ["es", ["SP", "S", "EN"]], S: ["es", ["S", "SP", "EN"]],
  JP: ["ja", ["JP", "JA"]], JA: ["ja", ["JA", "JP"]], KR: ["ko", ["KR", "K"]], K: ["ko", ["K", "KR"]], AE: ["", ["AE"]],
};
// OCR: letters for digits in the number part and the other way round in the region
const DIGIT = {O: "0", D: "0", Q: "0", I: "1", L: "1", "|": "1", Z: "2", S: "5", B: "8", G: "6"};

export default {
  key: "yugioh",
  counts: false,            // asks only until Oliver's Yu-Gi-Oh! photos show the set code reads right (plan §2)
  aspect: 86 / 59,
  // the name: the bar at the top, left of the attribute symbol
  name: {strip: [0.05, -0.02, 0.84, 0.16], min: 0.018, max: 0.075, thr: 0.05, pad: 0.3},
  // the set code "LOB-EN001", one row, tried in this order (rows from the top in each: the type line
  // "[DRAGON/NORMAL]" follows right under it; the parser picks the code out of whatever else the row holds):
  //   right under the artwork, right-aligned (most cards) – only that part of the row: the code is a quarter of the
  //   card's width, over the whole width its text pixels are too few to count as a row
  //   left under the artwork (Link monsters)   ·   bottom left (Pendulum monsters, under the text box)
  line: [
    {strip: [0.50, 0.69, 0.97, 0.78], min: 0.008, max: 0.035, thr: 0.03, pad: 0.4, x1: 0.97, rows: 1, tries: 3},
    {strip: [0.04, 0.69, 0.52, 0.78], min: 0.008, max: 0.035, thr: 0.03, pad: 0.4, x1: 0.52, rows: 1, tries: 2},
    {strip: [0.03, 0.90, 0.60, 1.00], min: 0.008, max: 0.035, thr: 0.03, pad: 0.4, x1: 0.60, rows: 1, tries: 2},
  ],
  nameLangs: ["de", "fr", "it", "es", "pt", "ja"],
  // the name is set in small caps: the reader returns capitals, often without the spaces – compared without case,
  // spaces and punctuation ("BLUE-EYESWHITEDRAGON" = "Blue-Eyes White Dragon")
  fold: t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),

  // "LOB-EN001" -> {code: "LOB", nums: ["EN001", "E001", …] (as the card data stores them, leading zeros of a plain
  // number dropped like scanner.js's keys), lang, alts: other readings} – every place in the row where a set code
  // stands, with its hyphen first (the reader often loses it: "26YCENP01"); the name decides which one is meant
  // (scanner.js lineRows: a print of the read name under that set + number)
  parseLine(text, _unused, sets) {
    const up = (text || "").toUpperCase().replace(/[–—_~]/g, "-").replace(/[^A-Z0-9-| ]/g, "").replace(/ +/g, " ");
    const found = [];
    for (const hyphen of [true, false]) {
      for (let i = 0; i < up.length; i++) {
        for (let k = 5; k >= 2; k--) {
          const raw = up.slice(i, i + k);
          if (raw.length < k || /[- ]/.test(raw)) continue;
          // a zero read for an O ("L0B") – and the set code must stand alone on its left
          const code = [raw, raw.replace(/0/g, "O")].find(c => sets.has(c));
          // first pass: "LOB-EN001" as printed (alone on its left, the hyphen read); then anywhere in the row
          if (!code || hyphen && (i > 0 && /[A-Z0-9]/.test(up[i - 1]) || up[i + k] !== "-")) continue;
          const rest = up.slice(i + k).replace(/^ ?-? ?/, "").replace(/ /g, "");
          const reading = this.number(rest);
          if (reading && !found.some(f => f.code === code && f.nums[0] === reading.nums[0])) found.push({code, ...reading});
        }
      }
    }
    return found.length ? {...found[0], alts: found.slice(1, 6)} : {code: null, nums: [], lang: null};
  },
  // what follows the set code -> {nums, lang}: region (2 letters, 1 old letter or none) + 3 characters, letters read for
  // digits tried as digits too ("EN00l", "ENOO1"), a letter may be real ("ENP01", "EN10K") – the card data decides
  number(rest) {
    const nums = [];
    let lang = null;
    for (const r of [2, 1, 0]) {
      const region = rest.slice(0, r), num = rest.slice(r, r + 3);
      if (num.length < 3 || !/\d/.test(num.replace(/[A-Z|]/g, c => DIGIT[c] ?? "x"))) continue;
      if (r < 2 && !/[\d|]/.test(num[0].replace(/[A-Z]/, c => DIGIT[c] ?? c))) continue;   // only "EN" may hide a letter
      const [lg, stored] = r ? REGIONS[region] || [null, null] : ["", [""]];
      if (!stored) continue;
      const fixed = num.replace(/[A-Z|]/g, c => DIGIT[c] ?? c), firstTwo = num.slice(0, 2).replace(/[A-Z|]/g, c => DIGIT[c] ?? c) + num[2];
      for (const d of new Set([num, firstTwo, fixed])) {
        for (const st of stored) {
          const n = st ? st + d : d.replace(/^0+/, "");
          if (n && !nums.includes(n)) nums.push(n);
        }
      }
      if (lang === null) lang = lg;
    }
    return nums.length ? {nums, lang} : null;
  },
  twinSets: code => [code],
  // the rarity's suffix ("EN040-StR") isn't printed in the code: prints that differ only there read the same
  lineNum: number => number.split("-")[0].toUpperCase(),

  // the small image (our server): {img} = the passcode (meta.cards[i][5]); /dl/web's manifest may name another
  img: "https://bentcorner.app/dl/packs/yugioh/img-small/{img}.jpg",
};
