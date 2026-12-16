// Pokémon TCG – what the scanner (recog/scanner.js) needs to know about the card (see games/mtg.js). Its line is the
// number "025/198" at the bottom (left on newer cards, right on older ones; Scarlet & Violet adds "SVI EN" before
// it) – no set code the card data knows (TCGdex's ids aren't printed), so name + number point to the prints in any
// set (anySet), and the fingerprint picks among reprints. Key as on the desktop (games/__init__.py).

// the language after the printed set abbreviation ("SVI DE 025/198") -> the card's language
const LANGS = {EN: "", DE: "de", FR: "fr", IT: "it", ES: "es", PT: "pt"};
const ASIAN = new Set(["ja", "zhs", "zht", "th", "id", "ko"]);
const DIGIT = {O: "0", D: "0", Q: "0", I: "1", L: "1", "|": "1", Z: "2", S: "5", B: "8"};

export default {
  key: "pokemon",
  counts: false,            // asks only until real Pokémon photos show the number reads right (plan §2)
  aspect: 88 / 63,
  anySet: true,
  // the name: top left (a stage label "BASIC"/"STAGE 1" may stand above it; HP on the right)
  name: {strip: [0.05, -0.03, 0.70, 0.15], min: 0.018, max: 0.075, thr: 0.05, pad: 0.3},
  // the number: bottom left, then bottom right – one row each, from the bottom (the text above is longer)
  line: [
    {strip: [0.02, 0.88, 0.50, 1.04], min: 0.008, max: 0.035, thr: 0.03, pad: 0.4, x1: 0.50, rows: 1, tries: 3},
    {strip: [0.50, 0.88, 0.98, 1.04], min: 0.008, max: 0.035, thr: 0.03, pad: 0.4, x1: 0.98, rows: 1, tries: 2},
  ],
  nameLangs: ["de", "fr", "it", "es", "pt"],
  // names in capitals/with symbols on some cards ("Pikachu ex", "M Charizard-EX"): compared without case and spaces
  fold: t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""),

  // "SVI EN 025/198" / "4/102" / "TG01/TG30" -> {code: null (any set), nums: ["25"] (as the card data's keys: leading
  // zeros dropped), total: 198, lang}
  parseLine(text) {
    const up = (text || "").toUpperCase();
    const none = {code: null, nums: [], lang: null};
    // the number may have a printed prefix ("TG03", "GG12", "SV045", "RC5", "H12"); letters before it otherwise are the
    // set abbreviation and language ("PFL EN 125/094", read as "PFLEN125/094"); the first place that has a digit
    const NUM = /((?:TG|GG|SV|RC|H)?[0-9OQDILZSB|]{1,3}[A-Z]?)\s*[/1lI|]\s*((?:TG|GG|SV|RC|H)?[0-9OQDILZSB]{2,3})(?![0-9])/g;
    const fix = s => s.replace(/^(TG|GG|SV|RC|H)?(.*)$/, (_, p = "", d) => p + d.replace(/[A-Z|]/g, c => DIGIT[c] ?? c));
    const lang = (up.match(/(EN|DE|FR|IT|ES|PT)\s?[0-9OQ]{1,3}\s?\//) || [])[1];
    for (const m of up.matchAll(NUM)) {
      if (!/\d/.test(m[1])) continue;   // "SWSH143" isn't "5H/43"
      const num = fix(m[1]), total = fix(m[2]);
      if (!/\d/.test(num) || !/\d{2,3}$/.test(total)) continue;
      const plain = n => n.replace(/^([A-Z]*)0+(?=\d)/, "$1");
      // a leading O is a zero; a leading I/l before the digits is mostly a stroke of the picture ("l91/119") – without
      // it first, with it second
      const stroke = /^[IL|]\d/.test(m[1]) ? [plain(num.slice(1))] : [];
      return {code: null, nums: [...new Set([...stroke, plain(num), num.replace(/^0+/, "")])].filter(Boolean),
              total: Number(total.replace(/\D/g, "")), lang: lang ? LANGS[lang] : null};
    }
    // black star promos: "SWSH143", "SM210", "SVP 045" – no total
    const p = up.match(/(SWSH|SVP|SM|XY|BW|DP|HGSS)\s?([0-9OQ]{2,3})(?![0-9])/);
    if (!p) return none;
    const d = p[2].replace(/[OQ]/g, "0");
    return {code: null, nums: [...new Set([p[1] + d, d.replace(/^0+/, "")])], total: 0, lang: null};
  },
  // the name line may start with the card's stage ("BASIC", "STAGE 1", "VMAX", "TRAINER") – read glued to the name
  // ("BASIGAbra", "TAGEIAccelgor"): the name without it is tried too (scanner.js nameOf)
  nameTexts(t) {
    const out = [t];
    let s = t;
    for (let k = 0; k < 2; k++) {
      const cut = s.replace(/^\s*(B?ASI[CG]|S?TA?GE?S?\s*[12IL]|VMAX|VSTAR|V-?UNION|TRAINER|MEGA|RESTORED|BREAK)[\s:.\/]*/i, "");
      if (cut === s || cut.length < 3) break;
      out.push(s = cut);
    }
    return out;
  },
  // name + number in several sets: western prints first (below), the total after the slash keeps the sets it fits – a set can't print "/198" with
  // fewer cards, and one whose commons end at 198 (or that ends there) is the one ("10/102" = Base Set, not Base Set 2
  // "10/130"); meta.sets = [highest number, highest common/uncommon] (tools/web_index.py)
  narrow(rows, line, {cards, sets}) {
    // the reader knows Latin letters only: a name it matched is a western print's – Japanese/Chinese/Thai/Indonesian
    // prints (the same image under the same number, often) only when nothing else is left (meta.cards[i][6] = language)
    const west = rows.filter(i => !ASIAN.has(cards[i][6]));
    if (west.length) rows = west;
    const T = line.total;
    if (!T || !sets) return rows;
    const of = i => sets[cards[i][2]];
    const fit = rows.filter(i => !of(i) || of(i)[0] >= T);
    const exactly = fit.filter(i => of(i) && (of(i)[1] === T || of(i)[0] === T));
    return exactly.length ? exactly : fit.length ? fit : rows;
  },
  // the small image: only from our mirror, which /dl/web's manifest names ({img} = TCGdex's path, meta.cards[i][5]).
  // Without the manifest's entry there is no image – never TCGdex itself (legal G18, 16.11.2026)
  img: "",
  // the scanner doesn't fetch other sites' card images to compare (stage 2): TCGdex isn't ours to load every phone's
  // questions onto – the fingerprint's order is the order of the question
  compare: false,
};
