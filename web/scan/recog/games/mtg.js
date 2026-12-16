// Magic: The Gathering – what the scanner (recog/scanner.js) needs to know about the card: its shape, where its lines
// sit (recog/ocr.js), how the collector line reads, which printed names it can load, where a print's image is.
// Key as on the desktop (games/__init__.py).

// the language code printed after the set ("TLE • JP") -> Scryfall's language; English = "" like a card whose line
// wasn't read (one row in the list either way)
const LANGS = {EN: "", DE: "de", FR: "fr", IT: "it", ES: "es", PT: "pt", JP: "ja", JA: "ja", KO: "ko", RU: "ru",
               CS: "zhs", CT: "zht"};

export default {
  key: "mtg",
  counts: true,             // SCAN° may count here (a text path reads the card) – false = only asks / greyed out
  aspect: 88 / 63,          // card height : width
  ocrMaxW: 480,             // the reader's widest input (recog/ocr.js maxWidthOf): measured, reads as at 640 (option4, 25.11.2026)
  // names compared without upper/lower case (lead 22.11.2026: a token's name is printed in small caps – „SOLDIER“ never met
  // „Soldier“, so the line alone had to wait for a second frame); 0 English names fall together by it (meta 14.11.)
  fold: t => t.toLowerCase(),
  // the lines as card fractions [x0, y0, x1, y1] and the row heights that count as a text line (card height fractions)
  // the name strip reaches far: a sleeve (or the table behind it) makes the found outline taller than the card
  name: {strip: [0.06, -0.06, 0.74, 0.26], min: 0.015, max: 0.07, thr: 0.05, pad: 0.3},
  // collector line (bottom left): two rows close together – number line "R 0262", set line "ECL • EN"
  line: [{strip: [0.02, 0.85, 0.34, 1.10], min: 0.006, max: 0.03, thr: 0.04, pad: 0.35, x1: 0.36, rows: 2},
    // a second try, only when the first gave no set code (recog/ocr.js tries the places in order; Web 0.9.11.107, Oliver's
    // video 21.11.2026: a thumb over the left edge keeps the outline on the text box – the set code's first letter „T|RK“
    // lay outside). A little left of the outline (the straightened card keeps CARD_PAD 0.12 around it). Not as the first
    // try: there a neighbour card's letters could turn a right code wrong (scene bench, lead 21.11.)
    {strip: [-0.04, 0.85, 0.34, 1.10], min: 0.006, max: 0.03, thr: 0.04, pad: 0.35, x1: 0.36, rows: 2}],
  // printed names in other languages (tools/web_index.py names-<lang>): "Sonniges Marschland" -> "Sunlit Marsh"
  nameLangs: ["de", "fr", "it", "es", "pt", "ja"],
  // names that never count by the name alone (scanner.js soloName; lead 25.11.2026): a card name that stands in another
  // card's type line ("Creature — Merfolk Wizard" – and Merfolk Wizard is a token with one print). A type line read
  // where the name belongs, its "Creature —" lost, would count that token. Bare letters, lower case; such a card still
  // counts by name + collector line, the line alone or the fingerprint. The list comes from the card database
  // (tools/web_solonot.py – run it before a package that touches recognition; the web's card list has no type lines)
  // <solo-not> 263 names, written by tools/web_solonot.py – not by hand
  soloNot: new Set([
    "alien alienangel alieninsect alienwarrior angel angeldemon angelwarrior assassin assemblyworker astarteswarrior aurochs avatar",
    "badger badgermole basilisk basri beast beeble beholder birdillusion birdsoldier blood brainiac brushwagg camel catbeast catbird",
    "catdragon catsoldier catwarrior centaur centaurarcher chandra chicago cleric clownrobot cockatrice conspiracy construct cyberman",
    "dalek demon demonberserker desert devil dinosaur dinosaurbeast dinosaurcat dinosaurdragon dinosaursoldier djinnmonk dragon dragonegg",
    "dragonillusion dragonspirit dragonturtle drake drone dwarf dwarfberserker earth eldrazi eldraziangel eldrazihorror elemental",
    "elementalbird elementalshaman elephant elfdruid elfknight elfwarrior elminster elves eyespy faerie faeriedragon faerienoble",
    "faerierogue forest forestdryad fractal froglizard fungus fungusbeast fungusdinosaur gargoyle garruk giant giantwarrior giantwizard",
    "gnome gnomesoldier goblin goblinassassin goblinberserker goblinconstruct goblinmutant goblinrogue goblinshaman goblinsoldier",
    "goblinwarrior goblinwizard golem gremlin griffin hamster harpy hellion hippo homarid homaridwarrior homunculus horror horse human",
    "humancitizen humancleric humanknight humanmonk humannoble humanrogue humansoldier humanwarrior humanwizard hydra illusion",
    "illusionvillain insect insectwarrior island juggernaut kavuscout kithkin kithkinsoldier knight kobold korally korsoldier korwarrior",
    "kraken leviathan lhurgoyf liliana lizard lizardwarrior manticore masticore mercenary merfolk merfolkwizard metathransoldier minion",
    "minotaur minotaurwarrior monkey moogle moonfolk mordenkainen mountain mouse mutant nightmare nightmarehorror ninja octopus",
    "ogreberserker ogreshaman ogrewarrior otter pegasus phelddagrif phyrexian phyrexianbeast phyrexiangoblin phyrexiangolem",
    "phyrexianhorror phyrexianhydra phyrexianinsect phyrexianjuggernaut phyrexianmite phyrexianmyr phyrexianwurm pirate plains plant",
    "plantelemental powerstone rabbit raccoon ratrogue rebel rhino rhinowarrior robot robothero robotvillain robotwarrior rogue saproling",
    "satyr scarecrow scorpiondragon serra servo shapeshifter shark sheep shrine skeleton skeletonpirate sliver snake soldier spawn sphinx",
    "spider spirit spiritcleric spiritwarrior squid squirrel swamp teferi theabyss thopter thrull treasure treefolk treefolkshaman",
    "treefolkwarrior troll trollwarrior tyranid tyranidgargoyle urzas vampire vampiredemon vampireknight vampirenoble vampirerogue",
    "varmint vehicle vengeance villain warrior weird whale wildfire wizard wraith zombie zombieassassin zombieberserker zombiedruid",
    "zombieemployee zombiegiant zombiehorror zombieknight zombiemutant zombieogre zombierogue zombiewarrior zombiewizard",
  ].join(" ").split(" ").filter(Boolean)),
  // </solo-not>

  // the collector line -> set code, number candidates (every prefix of the first digit run: a neighbouring digit may
  // stick to it, "R02620" -> 2620, 262, 26, 2) and the card's language; sets = the set codes of the loaded cards
  parseLine(num, set, sets) {
    const up = set.toUpperCase();
    const s = up.split(/[·*•.]/)[0].replace(/[^A-Z0-9]/g, "");
    const code = [5, 4, 3].map(n => s.slice(0, n)).find(c => c.length >= 3 && sets.has(c)) || null;
    // letters the model takes for digits ("C0o31" -> C0031, "RO0270" -> R00270, "Cooo1" -> C0001): o/O -> 0 from the
    // O's right before the first digit on, I/l/| -> 1 after it
    let at = num.search(/\d/);
    while (at > 0 && /[oO]/.test(num[at - 1])) at--;
    const fixed = at < 0 ? num : num.slice(0, at) + num.slice(at).replace(/[oO]/g, "0").replace(/[Il|]/g, "1");
    const m = fixed.match(/\d+/);
    const nums = m ? [...Array(m[0].length).keys()].map(k => m[0].slice(0, m[0].length - k).replace(/^0+/, "")).filter(Boolean)
                   : [];
    let lang = null;
    if (code) {
      const rest = up.replace(/[^A-Z0-9]/g, "").slice(up.replace(/[^A-Z0-9]/g, "").indexOf(code) + code.length);
      lang = LANGS[rest.slice(0, 2)] || null;
    }
    // the rarity letter right before the number ("R 0267" -> R, a token's "T 0003" -> T) and the digit run as read –
    // for the line alone (lineAlone below)
    const rar = at < 0 ? "" : (num.slice(0, at).replace(/[^A-Za-z]/g, "").slice(-1) || "").toUpperCase();
    // a token's line reads the main set („T 0003 / MSH“) – the card is in Scryfall's T<set>: offered as a second reading
    // (scanner.js lineRows tries line, then alts, and only prints of the READ name – lead 22.11.2026, Kapitälchen-Lücke:
    // with „SOLDIER“ read as a name, name + line must find the token)
    const alts = code && sets.has("T" + code) ? [{code: "T" + code, nums, lang}] : [];
    return {code, nums, lang, rar, run: m ? m[0] : "", alts};
  },

  // 141, the set rest (lead 26.11.2026; Gordon's phone runs: in 10 of 52 reading rounds – laid down 4 of 7 – the line's
  // first place lost the first character of both rows, „0139“ / „OB·EN“ for „C0139“ / „HOB·EN“. The number needs no
  // letter, but „OB“ is no set code: the next place was read, two more runs, ~0.55 s): the set row as read -> the ONE
  // set code among codes (the set codes of the prints of the name read in this round, scanner.js restLine) that it
  // shows without its first character, the language right behind it as on every line – or null. Narrow on purpose:
  // exactly one character lost, at least two left, a known language code must follow (it is the line's own shape),
  // two codes that fit = none. The language is read as always (the two letters behind the code), never guessed
  restLine(set, codes) {
    const all = set.toUpperCase().replace(/[^A-Z0-9]/g, "");
    const hits = [...codes].filter(c => c.length >= 3 && all.startsWith(c.slice(1))
                                        && LANGS[all.slice(c.length - 1, c.length + 1)] !== undefined);
    return hits.length === 1 ? {code: hits[0], lang: LANGS[all.slice(hits[0].length - 1, hits[0].length + 1)] || null} : null;
  },

  // the collector line alone – no name read (lead 21.11.2026, Oliver's video 03:14: the token's name „SØLDIER“ isn't
  // read, its line „T 0003 / MSH • EN“ is): which print the line stands for, or null. Only when nothing can slip:
  // the rarity letter read (C U R M L = the set's own card; T = a token: Scryfall's T<set> – „MSH 3“ is another card)
  // and a modern four-digit number read whole (a shorter run may have lost a digit: „026“ of „0267“). Two frames must
  // read it the same (scanner.js, AGREE); the set's promo twins still ask (exact)
  lineAlone(line) {
    if (!line.code || !line.rar || line.run.length !== 4) return null;
    const code = "CURML".includes(line.rar) ? line.code : line.rar === "T" ? "T" + line.code : null;
    const num = line.run.replace(/^0+/, "");
    return code && num ? {code, num} : null;
  },

  // sets whose prints of a card may read the same collector line (prerelease/promo P<set> with "s"/"p"/star numbers)
  twinSets: code => [code, "P" + code, code.startsWith("P") ? code.slice(1) : code],

  // a print's small image (stage 2 compares against it; the page shows it): Scryfall's own – no mirror of it without
  // Scryfall's explicit permission (their rules: no "simply proxy"); scanner.js imageUrl – {id} {0} {1} {face} {img};
  // the id "<uuid>_<face>" -> Scryfall's uuid
  img: "https://cards.scryfall.io/small/{face}/{0}/{1}/{id}.jpg",
  imgId: id => id.replace(/_\d+$/, ""),
  // a print's extra fields: its Scryfall id
  entry(id) {
    return {scryfall_id: id.replace(/_\d+$/, "")};
  },
};
