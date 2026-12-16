// Solo playtest ("Play" page) – 1:1 from the desktop's collection/playtest.py class Goldfish: shuffle, opening hand by
// the game's rules, mulligan, draw, prize cards, moving cards between the zones. No rules engine: you play both sides
// of nothing, the program only deals. Rules per game: logic/deckgames.js playtest ({hand, mulligan: "london" | "basic" |
// "bottom_any" | null, prizes, draw_first, bench, inkwell}).
// The chances (p_at_least …) live in logic/deckpage.js (the deck info shows them, as on the desktop since review .72).
//
// rng: {shuffle(array)} – Math.random by default; the tests hand in one that doesn't shuffle (as the Python fixture).
export const randomRng = {
  shuffle(a) {   // Fisher–Yates (the order differs from Python's random – only the rules have to match)
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  },
};

export const ZONES = ["hand", "play", "discard", "active", "bench", "inkwell"];

export class Goldfish {
  // cards: rows (one per copy) of the library; extra: Extra Deck (Yu-Gi-Oh!), not shuffled in; basic(row): a card that
  // makes a hand playable (Pokémon)
  constructor(cards, rules, { extra = [], basic = () => true, rng = randomRng } = {}) {
    this.all = [...cards]; this.rules = { ...rules }; this.extra = [...extra];
    this.basic = basic; this.rng = rng;
    this.newGame();
  }

  newGame() {
    this.library = [...this.all];
    this.rng.shuffle(this.library);
    this.hand = []; this.play = []; this.discard = []; this.prizes = [];
    this.active = []; this.bench = [];   // Pokémon: Active Pokémon (1) and Bench (rules.bench places)
    this.inkwell = [];                   // Lorcana: face-down cards (ink)
    this.mulligans = 0; this.toBottom = 0; this.revealed = [];
    this.choosing = false; this.aside = []; this.swapped = 0;   // Lorcana mulligan: picking cards for the bottom
    this.turn = 1;
    this.deal();
  }

  deal() {
    const r = this.rules;
    this.hand = this.take(r.hand ?? 7);
    if (r.mulligan === "basic") {   // Pokémon: no Basic Pokémon -> show, shuffle back, redraw (counted)
      while (!this.hand.some(c => this.basic(c)) && [...this.library, ...this.hand].some(c => this.basic(c))) {
        this.mulligans += 1;
        this.revealed = [...this.hand];
        this.library.push(...this.hand);
        this.rng.shuffle(this.library);
        this.hand = this.take(r.hand ?? 7);
      }
    }
    if (r.prizes) this.prizes = this.take(r.prizes);
    if (r.draw_first) this.draw();
  }

  take(n) {
    const got = this.library.slice(0, n);
    this.library = this.library.slice(n);
    return got;
  }

  // Magic London mulligan: hand back, shuffle, draw the full hand again – then one card per mulligan on the bottom
  // (putBack). Lorcana (bottom_any): the first call starts picking, the second finishes.
  // Other games: nothing.
  mulligan() {
    const r = this.rules;
    if (r.mulligan === "bottom_any") {
      if (this.choosing) {
        this.choosing = false;
        this.swapped = this.aside.length;
        this.hand.push(...this.take(this.swapped));
        this.library.push(...this.aside);
        this.aside = [];
        this.rng.shuffle(this.library);
        this.mulligans = 1;
      } else if (this.canMulligan()) this.choosing = true;
      return;
    }
    if (r.mulligan !== "london") return;
    this.library.push(...this.hand);
    this.rng.shuffle(this.library);
    this.hand = this.take(r.hand ?? 7);
    this.mulligans += 1;
    this.toBottom = this.mulligans;
  }

  canMulligan() {
    const m = this.rules.mulligan;
    if (m === "bottom_any") return this.choosing || (!this.mulligans && this.turn === 1);
    return m === "london";
  }

  // London mulligan: card i of the hand to the bottom of the library. Lorcana: set it aside while picking.
  putBack(i) {
    if (this.choosing && i >= 0 && i < this.hand.length) { this.aside.push(this.hand.splice(i, 1)[0]); return; }
    if (this.toBottom > 0 && i >= 0 && i < this.hand.length) { this.library.push(this.hand.splice(i, 1)[0]); this.toBottom -= 1; }
  }

  draw() { if (this.library.length) this.hand.push(this.library.shift()); }

  nextTurn() {
    this.turn += 1;
    this.draw();
  }

  takePrize(i = 0) { if (i >= 0 && i < this.prizes.length) this.hand.push(this.prizes.splice(i, 1)[0]); }

  // free places in a zone (Active: 1, Bench: rules.bench) – null = unlimited
  room(zone) {
    if (zone === "active") return 1 - this.active.length;
    if (zone === "bench") return (this.rules.bench ?? 5) - this.bench.length;
    return null;
  }

  // card i between hand / play / discard / active / bench / inkwell. A full Active spot or Bench takes nothing.
  move(from, i, to) {
    if (!ZONES.includes(from) || !ZONES.includes(to)) return false;
    const src = this[from], dst = this[to];
    const room = this.room(to);
    if (!(i >= 0 && i < src.length) || src === dst || (room !== null && room <= 0)) return false;
    dst.push(src.splice(i, 1)[0]);
    return true;
  }
}
