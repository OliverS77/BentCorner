// A counter-offer (ui/tradeview.py counter_offer, the dialog qtrade._counter_dialog): the next version of a trade with
// changed counts per card and money – a card with 0 is out. give/get: my point of view, null = as in the offer; the
// card rows keep everything else (also c[6] = their game in a trade over several games).
//   sides(t, myId) -> {give, get, money} | null      the offer's cards (copies to edit) and money, from my point of view
//   counterOffer(o, me, give, get, money, {game, now}) -> the new ticket | null    (o: the offer record, me: {id, name})
import * as ticket from "./ticket.js";
import * as offers from "./offers.js";

const int = v => Math.trunc(Number(v || 0));

export function sides(t, myId) {
  const sd = t && ticket.side(t, myId);
  if (!sd) return null;
  return { give: sd[0].map(c => [...c]), get: sd[1].map(c => [...c]), money: ticket.moneyFromMe(t, myId) };
}

export function counterOffer(o, me, give = null, get = null, money = null, { game = "mtg", now } = {}) {
  const t = o && offers.latest(o);
  const sd = t && ticket.side(t, me.id);
  if (!sd) return null;
  const [g0, r0, partner] = sd;
  const keep = cards => cards.filter(c => int(c[4]) > 0);
  return ticket.create([me.id, me.name], [partner[0], partner[1]], keep(give ?? g0), keep(get ?? r0),
                       { tradeId: o.id, version: int(t.n || 1) + 1, money: money ?? ticket.moneyFromMe(t, me.id), game,
                         ...(now != null ? { now } : {}) });
}

// a card's count in the editor: 0 … 99 (the desktop's spin box)
export const step = (n, d) => Math.min(99, Math.max(0, int(n) + d));
