// Trade offers – 1:1 port of the desktop's collection/offers.py (parity: test/offers.test.js, tools/web_offers_fixture.py).
// Every ticket-based trade has a trade ID and versions (offer, counter-offer …). Independent of the lists; the booking
// itself is done by bookings.js. Stored in store.global, collection "offers" – one document per trade (the desktop keeps
// one file for all games, data/my-data/offers.json; the tickets carry their game).
//
// Offer: {id (trade ID), partner: [profile ID, name], status, versions: [ticket …], created, updated}
// Status: "sent" (I sent the latest version) · "received" (the latest came from the other side) ·
//         "accepted" (accepted, closing ticket sent/read in) · "declined" · "withdrawn" ·
//         "closing" (the friend accepted – their closing ticket came through the mailbox, mine to book; desktop 0.9.7)
export const COLL = "offers";
export const OPEN = ["sent", "received", "closing"];
// the desktop's texts (tr keys in de.py: the English ones)
export const STATUS_TEXT = { sent: "Sent – waiting for an answer", received: "Received – your answer",
                             accepted: "Completed", declined: "Declined", withdrawn: "Withdrawn", closing: "Accepted – book it" };

const clean = ({ _t, _k, g, c, ...o }) => o;   // the store's own fields
const nowS = () => Date.now() / 1000;

// in the order they were made (the desktop file's list order)
export async function load(store) {
  return (await store.all(COLL)).map(clean).sort((a, b) => (a.created || 0) - (b.created || 0));
}

export async function get(store, tradeId) {
  const o = await store.get(COLL, String(tradeId));
  return o ? clean(o) : null;
}

async function put(store, t, partner, status, { now = nowS(), archive = null } = {}) {
  const tid = t.x || t.id;
  let o = await get(store, tid);
  if (o == null) o = { id: tid, partner: [...partner], status, versions: [], created: now };
  if (!o.versions.some(v => v.id === t.id)) o.versions.push(t);
  o.versions = o.versions.map((v, i) => [v, i])
    .sort((a, b) => ((Math.trunc(Number(a[0].n || 1)) - Math.trunc(Number(b[0].n || 1))) || ((a[0].t || 0) - (b[0].t || 0)) || a[1] - b[1]))
    .map(x => x[0]);
  Object.assign(o, { status, updated: now, partner: partner && partner[1] ? [...partner] : o.partner });
  await store.put(COLL, o);
  if (archive) await archive(t, status, { partner: o.partner });
  return o;
}

// offers._put: a version with a status (accept_offer stores the closing ticket as "accepted")
export const record = (store, t, partner, status, opts) => put(store, t, partner, status, opts);
// I shared an offer (or counter-offer) as a ticket.
export const recordSent = (store, t, opts) => put(store, t, t.o || ["", ""], "sent", opts);
// Read in an offer from the other side (not booked yet).
export const recordReceived = (store, t, partner, opts) => put(store, t, partner, "received", opts);

export async function setStatus(store, tradeId, status, now = nowS()) {
  const o = await get(store, tradeId);
  if (o) await store.put(COLL, { ...o, status, updated: now });
}

export const latest = o => ((o && o.versions) || [null]).slice(-1)[0] ?? null;

// open ones first, then by last change
export async function sortedOffers(store) {
  return (await load(store)).map((o, i) => [o, i])
    .sort((a, b) => ((!OPEN.includes(a[0].status)) - (!OPEN.includes(b[0].status))) || ((b[0].updated || 0) - (a[0].updated || 0)) || a[1] - b[1])
    .map(x => x[0]);
}

// ---------- tickets through the mailbox (logic/relay.js; desktop collection/offers.py, lead/legal 06.11.) ----------
// how sending went – a quiet line in the offer: {ok, status, t}
export async function setMail(store, tradeId, info) {
  const o = await get(store, tradeId);
  if (o) await store.put(COLL, { ...o, mail: { ...info } });
}

// a ticket a friend sent (relay.apply checked: issued by them, to me) -> "received" (offer / counter-offer filed),
// "closing" (they accepted: their closing ticket waits for me to book it) or null (old, already here, already booked)
export async function fromMailbox(store, t, myId, side) {
  const sd = side(t, myId);
  if (!sd) return null;
  const o = await get(store, t.x || t.id);
  if (o && o.versions.some(v => v.id === t.id)) return null;   // the same ticket as an image, or sent twice
  // review H2-3 (08.11.): a trade ID isn't secret (the receipt prints it) – only the trade's own partner continues it
  const was = (o?.partner || [""])[0], from = (sd[2] || [""])[0];
  if (o && was && from !== was) return null;
  if ((t.k || "f") === "o") {
    if (o && ["accepted", "declined", "withdrawn"].includes(o.status)) return null;   // over on my side
    await put(store, t, sd[2], "received");
    return "received";
  }
  if (o && o.status === "accepted") return null;
  // review H2-8 (ports 10.11.): „Accepted – book it“ only for a closing ticket that mirrors the trade's latest version
  // (cards, counts and money from my side) – one without an offer here, or a different deal, is filed as an offer to
  // answer („received“): never booked from a „they accepted“ that isn't what was on the table
  if (!o || !sameDeal(latest(o), t, myId, side)) {
    await put(store, t, sd[2], "received");
    return "received";
  }
  await put(store, t, sd[2], "closing");
  return "closing";
}

// two tickets of one trade, seen from my side: the same cards (set, number, language, finish, count, name) given and
// got, and the same money – in any order
export function sameDeal(x, y, myId, side) {
  const a = x && side(x, myId), b = y && side(y, myId);
  if (!a || !b) return false;
  const cards = l => JSON.stringify((l || []).map(c => [0, 1, 2, 3, 4, 5].map(i => String(i === 3 ? (c[3] ? 1 : 0) : c[i] ?? ""))).sort());
  const money = (t, sd) => { const m = Math.trunc(Number(t.m || 0)); return JSON.stringify(sd[2]) === JSON.stringify(t.o || ["", ""]) ? m : -m; };
  return cards(a[0]) === cards(b[0]) && cards(a[1]) === cards(b[1]) && money(x, a) === money(y, b);
}

// the friend withdrew their offer or declined mine (ticket_gone) – only an open trade with that friend -> marked?
export async function goneFromMailbox(store, tradeId, friendPid, why = "withdrawn") {
  const o = await get(store, tradeId);
  if (!o || !OPEN.includes(o.status) || (o.partner || [""])[0] !== friendPid) return false;
  await setStatus(store, tradeId, why === "declined" ? "declined" : "withdrawn");
  return true;
}
