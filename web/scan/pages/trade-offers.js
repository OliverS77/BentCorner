// Bent°Corner Web – Orbit → "Trade offers" (T3, ports 02.11.2026; desktop qtrade.py offers folder + tradeview
// accept_offer / decline_offer / withdraw_offer / edit_offer_in_trade, collection/offers.py → logic/offers.js).
// One row per trade (open ones first): partner, status, date, ticket Nº + version, what you get / give. The keys as on the
// desktop – received: Accept · Counteroffer … · Decline; sent: Show ticket · Change … · Withdraw; else: Show ticket.
//   Accept        a closing ticket (same trade ID and version), booked here after the inline confirmation (trade-book.js),
//                 then shown to send back (the partner books it too)
//   Counteroffer / Change   inline under the row like the desktop's dialog (qtrade._counter_dialog, library 03.11.): every
//                 card with − n + (0 = out, dimmed until shared), money (in Core only the friend's amount, kept or
//                 taken out – lead/legal 06.11.), the sum; "Share as ticket" = the
//                 next version (logic/counter.js = tradeview.counter_offer); "Add cards (Orbit) …" = the friend's Trade
//                 tab, where "Share as ticket" becomes the next version (needs their trade file)
import { t, tr, esc, getLang, money as fmt, addTexts, foldMore } from "../i18n.js";
import * as CO from "../logic/counter.js";
import { GAME_SHORT } from "../logic/sessions.js";
import * as offers from "../logic/offers.js";
import * as ticket from "../logic/ticket.js";
import { Trade } from "../logic/trade.js";
import { me, cardsDb, pricesNow, needPack, packReady, bookingHtml, wireBooking } from "./trade-book.js";
import { shareTicket } from "./trade-ticket.js";
import { moneyText, rowsSum } from "../logic/tradelib.js";
import { cardsText } from "../lib-lists.js";
import * as RL from "./relay-ui.js";   // tickets through the mailbox (lead 07.11., desktop qtrade.py / qimport._offer_mail)
// under the send key (legal 07.11., library e6f87bb7: the mailbox now answers within the minute while used – W1)
addTexts({ of_arrives: ["Usually arrives within a minute if the other side is using Bent°Corner right now.",
                        "Kommt meist innerhalb einer Minute an, wenn die andere Seite Bent°Corner gerade benutzt."] });

let ctx = null;
let ask = null;   // {tid, c (booking), final} – "Accept" open under this row | {tid, msg}
let sending = "";  // the trade whose ticket is on its way through the mailbox
let edit = null;  // {tid, give, get, money, drop} – the counter-offer open under this row (copies of the offer's cards;
                  // drop: Core's "Remove amount")
export function initOffers(c) { ctx = c; RL.init(c); }
export const resetOffers = () => { ask = null; edit = null; };
const G = () => ctx.store.global;

export async function openCount() { return (await offers.load(G())).filter(o => offers.OPEN.includes(o.status)).length; }

// receipt rows from ticket cards (prices only outside Core)
async function rowsOf(cards) {
  const db = cardsDb(), prices = await pricesNow();
  return cards.map(c => {
    const r = db(String(c[0]).toLowerCase(), String(c[1]));
    const price = prices && r ? (c[3] && r.eur_foil != null ? r.eur_foil : r.eur) ?? null : null;
    return { name: c[5] || r?.name || `${String(c[0]).toUpperCase()} #${c[1]}`, set: String(c[0]).toUpperCase(), number: String(c[1]),
             count: Math.trunc(Number(c[4] || 1)), price, lang: c[2] || "en", foil: !!c[3] };
  });
}
let sharing = false;   // the share keys wait for the card data: one ticket, however often they are tapped
async function show(tk) {   // show_ticket: the image again (to share), from my side
  const my = await me(), sd = ticket.side(tk, my.id);
  if (!sd) return;
  if (sharing) return;
  sharing = true;
  const there = await packReady().finally(() => { sharing = false; });
  if (!there) { ctx.ui.toast(t("load_failed")); return; }   // no ticket before the card data is there
  await shareTicket(tk, [my.name, null], [sd[2][1] || "", null], await rowsOf(sd[1]), await rowsOf(sd[0]));
}

export async function offersHtml() {
  const list = await offers.sortedOffers(G()), my = await me();
  if (!list.length) return `<p class="why">${esc(t("lt_offers"))}</p>` + foldMore(`<p class="why">${esc(t("of_empty"))}</p>`, "lt_how");
  const rows = [];
  for (const o of list) {
    const lt = offers.latest(o), sd = lt && ticket.side(lt, my.id);
    const n = cards => cards.reduce((s, c) => s + Math.trunc(Number(c[4] || 1)), 0);
    const mt = lt && moneyText(lt, my.id);   // an amount is part of the deal – visible in Core too (lead/legal 06.11.)
    const what = sd ? [t("sw_count", { a: cardsText(n(sd[1])), b: cardsText(n(sd[0])) }), mt ? t(...mt) : ""].filter(Boolean).join(" · ") : "";
    const when = new Date((o.updated || o.created || 0) * 1000).toLocaleDateString(getLang());
    const st = o.status, who = o.partner?.[1] || "?";
    let keys = st === "received" ? [["accept", tr("Accept")], ["counter", tr("Counteroffer …")], ["decline", tr("Decline")]]
      : st === "closing" ? [["book", tr("Book")], ["show", tr("Show ticket")]]   // they accepted through the mailbox: book it here
      : st === "sent" ? [["show", tr("Show ticket")], ["change", tr("Change …")], ["withdraw", tr("Withdraw")]]
      : [["show", tr("Show ticket")]];
    // a ticket I issued, to a friend on the mailbox: "Send to <name>" first, the image stays as the other way (lead 06.11.)
    const mine = lt && String(lt.f?.[0] || "") === String(my.id), mail = o.mail || {};
    // delivered: the key stays, dimmed, with the line below (desktop); again only where it wasn't delivered
    const code = mine && ["sent", "accepted"].includes(st) ? await RL.mailCode(o.partner?.[0]) : null;
    if (code) keys = [["send", sending === o.id ? tr("Sending …") : tr("Send to {name}", { name: who })], ...keys];
    const sendOff = sending === o.id || !!mail.ok;
    // a quiet line, never a window: full (507) says so with the name, anything else says nothing more (403 – legal 06.11.)
    const line = mail.ok && code ? tr("Sent to {name} through the mailbox.", { name: who })
      : mail.t && !mail.ok && (offers.OPEN.includes(st) || st === "accepted")
        ? (mail.status === 507 ? tr("Couldn't be delivered – {name}'s mailbox is full. Try again later or send the ticket as an image.", { name: who })
          : tr("Couldn't be delivered.")) : "";
    let h = `<div class="tr-offer${offers.OPEN.includes(st) ? "" : " done"}">` +
      `<div class="tr-oh"><b>${esc(o.partner?.[1] || "?")}</b><span>${esc(t("of_" + (st === "sent" && mail.t && !mail.ok ? "undelivered" : st)))}</span></div>` +
      `<small>${esc([lt ? `Nº ${ticket.label(lt)} · v${lt.n || 1}` : "", when].filter(Boolean).join(" · "))}</small>` +
      (what ? `<p>${esc(what)}</p>` : "") + (line ? `<p class="why tr-mail" role="status">${esc(line)}</p>` : "") +
      `<div class="tr-fkeys">${keys.map(([k, s]) => `<button type="button" class="key${(ask?.tid === o.id && (k === "accept" || k === "book")) || (edit?.tid === o.id && (k === "counter" || k === "change")) || (k === "send" && !sendOff) ? " on" : ""}" data-of="${k}" data-tid="${esc(o.id)}"${k === "send" && sendOff ? " disabled" : ""}` +
        `${k === "counter" || k === "change" ? ` aria-expanded="${edit?.tid === o.id}"` : ""}>${esc(s)}</button>`).join("")}</div>`;
    if (keys.some(([k]) => k === "send")) h += `<p class="why tr-arrives">${esc(t("of_arrives"))}</p>`;
    if (edit?.tid === o.id) h += await editHtml(o);
    if (ask?.tid === o.id) h += ask.c ? await bookingHtml(ask.c) : `<p class="tr-imp">${esc(ask.msg)}</p>`;
    rows.push(h + `</div>`);
  }
  return `<div class="tr-offers">${rows.join("")}</div>`;
}

// ---------- the counter-offer (qtrade._counter_dialog), inline ----------
const eur = v => (v == null ? "–" : fmt(v, "EUR"));
async function editHtml(o) {
  const priced = await pricesNow();
  const [gr, vr] = [await rowsOf(edit.get), await rowsOf(edit.give)];
  const row = (side, c, r, i) => {
    const n = Math.trunc(Number(c[4] || 0)), game = c[6] && c[6] !== ctx.game.key ? GAME_SHORT[c[6]] || String(c[6]).toUpperCase() : "";
    return `<div class="tr-crow${n ? "" : " off"}"><span class="tr-cn"><b>${esc(r.name)}</b>` +
      `<small>${esc([game, `${r.set} #${r.number}`, r.foil ? "Foil" : "", priced && r.price != null ? eur(r.price) : ""].filter(Boolean).join(" · "))}</small></span>` +
      `<span class="tr-cq"><button type="button" class="key" data-cq="-1" data-cs="${side}" data-ci="${i}" aria-label="−"${n ? "" : " disabled"}>−</button>` +
      `<b class="q">${n}×</b><button type="button" class="key" data-cq="1" data-cs="${side}" data-ci="${i}" aria-label="+"${n < 99 ? "" : " disabled"}>+</button></span></div>`;
  };
  const block = (side, title, cards, rows) => `<p class="tr-ch">${esc(title)}</p>` +
    (cards.length ? cards.map((c, i) => row(side, c, rows[i], i)).join("") : `<p class="why">${esc(tr("nothing"))}</p>`);
  const n = cards => cards.reduce((s, c) => s + Math.trunc(Number(c[4] || 0)), 0);
  // the day's prices aren't there and a card has none: no sum („–“), as logic/tradeswap.js balance
  const v = (cards, rows) => {
    const inIt = cards.map((c, i) => ({ price: rows[i].price, count: Math.trunc(Number(c[4] || 0)) })).filter(r => r.count > 0);
    return !ctx.prices?.day && inIt.some(r => r.price == null) ? null : rowsSum(inIt);
  };
  let sum = esc(t("sw_count", { a: cardsText(n(edit.get)), b: cardsText(n(edit.give)) }));
  if (priced) sum += ` · <b>${esc(tr("You get"))}</b> ${esc(eur(v(edit.get, gr)))} · <b>${esc(tr("You give"))}</b> ${esc(eur(v(edit.give, vr)))}` +
    (Math.abs(edit.money) >= 0.01 ? esc(` · ${edit.money > 0 ? tr("you pay") : tr("you get")} ${eur(Math.abs(edit.money))}`) : "");
  let h = `<div class="tr-cedit" role="group" aria-label="${esc(tr("Change trade offer"))}">` +
    block("give", tr("You give"), edit.give, vr) + block("get", tr("You get"), edit.get, gr);
  if (priced) {   // money as in the Trade tab (+ you pay, − you get) – never in Core
    const pay = edit.money >= 0;
    h += `<p class="tr-ch">${esc(tr("Money (+ you pay, − you get)"))}</p>` +
      `<div class="tr-cash"><div class="seg" role="group"><button type="button" data-cpay="1" class="${pay ? "on" : ""}">${esc(tr("you pay"))}</button>` +
      `<button type="button" data-cpay="0" class="${pay ? "" : "on"}">${esc(tr("you get"))}</button></div>` +
      `<input class="search tr-cmoney" type="number" inputmode="decimal" min="0" step="0.5" value="${Math.abs(edit.money) || ""}" aria-label="€"><span>€</span></div>` +
      `<p class="why">${esc(tr("Bent°Corner handles no payments – you settle the amount yourselves."))}</p>`;
  } else {   // Core: nothing new can be entered – the friend's amount as their proposal, kept or taken out (desktop core_money)
    const lt = offers.latest(o), mt = lt && moneyText(lt, (await me()).id);
    if (mt) h += `<div class="tr-cash tr-cmon">` + (edit.drop
      ? `<span>${esc(t("tw_without"))}</span><button type="button" class="key" data-ce="keep">${esc(t("tw_keep"))}</button>`
      : `<span>${esc(t(...mt))}</span><button type="button" class="key" data-ce="drop">${esc(t("tw_remove"))}</button>`) +
      `</div>` + (edit.drop ? "" : `<p class="why">${esc(t("tw_pay_note"))}</p>`);
  }
  return h + `<p class="tr-sum">${sum}</p><div class="tr-fkeys">` +
    `<button type="button" class="key" data-ce="add" data-tid="${esc(o.id)}">${esc(tr("Add cards (Orbit) …"))}</button>` +
    `<button type="button" class="key" data-ce="cancel">${esc(tr("Cancel"))}</button>` +
    `<button type="button" class="key on" data-ce="share" data-tid="${esc(o.id)}">${esc(tr("Share as ticket"))}</button></div></div>`;
}

// the friend on the mailbox learns that I withdrew my offer / declined theirs (tradeview._mail_gone) – quietly
async function gone(tid, why) {
  const o = await offers.get(G(), tid), lt = o && offers.latest(o), code = lt && await RL.mailCode(o.partner?.[0]);
  if (!code) return;
  const R = await import("../logic/relay.js");
  await R.sendTicketGone({ G: G(), net: R.relayClient(), code, x: tid, n: Math.trunc(Number(lt.n || 1)), why }).catch(() => {});
}

// openFriend(fid, offer, myId): the friend's Trade tab with this offer as context (pages/trade-friends.js)
export function wireOffers(root, redraw, openFriend) {
  if (edit) needPack(edit, redraw);
  const on = (k, fn) => { for (const b of root.querySelectorAll(`[data-of="${k}"]`)) b.addEventListener("click", () => fn(b.dataset.tid)); };
  on("decline", async tid => { await offers.setStatus(G(), tid, "declined"); await gone(tid, "declined"); ask = null; redraw(); });
  on("withdraw", async tid => { await offers.setStatus(G(), tid, "withdrawn"); await gone(tid, "withdrawn"); ask = null; redraw(); });
  on("send", async tid => {   // relay_send_ticket: the latest ticket into the friend's mailbox, the result as a quiet line
    if (sending) return;
    const o = await offers.get(G(), tid), code = o && await RL.mailCode(o.partner?.[0]);
    if (!code) return;
    sending = tid; redraw();
    const R = await import("../logic/relay.js");
    let res;
    try { res = await R.sendTicket({ G: G(), net: R.relayClient(), code, ticket: offers.latest(o) }); }
    catch (e) { res = { ok: false, status: e?.status || 0 }; }
    await offers.setMail(G(), tid, { ok: !!res.ok, status: res.status || 0, t: Math.trunc(Date.now() / 1000) });
    dispatchEvent(new Event("bc-syncevent"));   // a ticket sent: own devices see it now (logic/pollrun.js)
    sending = ""; redraw();
  });
  on("book", async tid => {   // the friend's closing ticket (they accepted): book it after the confirmation
    if (ask?.tid === tid) { ask = null; redraw(); return; }
    const o = await offers.get(G(), tid), lt = o && offers.latest(o);
    if (!lt) return;
    ask = { tid, c: { t: lt, prefer: null, have: true, wish: true, was: o.status }, closing: true };
    redraw();
  });
  on("show", async tid => { const o = await offers.get(G(), tid); if (o) await show(offers.latest(o)); });
  on("accept", async tid => {   // accept_offer: the closing ticket, booked after the confirmation
    if (ask?.tid === tid) { ask = null; redraw(); return; }
    const o = await offers.get(G(), tid), lt = o && offers.latest(o), my = await me(), sd = lt && ticket.side(lt, my.id);
    if (!sd) return;
    const final = ticket.create([my.id, my.name], [sd[2][0], sd[2][1]], sd[0], sd[1],
                                { tradeId: o.id, version: Math.trunc(Number(lt.n || 1)), kind: "f", money: ticket.moneyFromMe(lt, my.id), game: ctx.game.key });
    ask = { tid, c: { t: final, prefer: null, have: true, wish: true, was: o.status }, final, partner: sd[2] };
    redraw();
  });
  const change = async tid => {   // edit_offer_in_trade – needs the friend's trade file
    const o = await offers.get(G(), tid), my = await me();
    if (!o) return;
    const items = await ctx.store.all("items");
    if (!(await Trade.load(ctx.store, { items })).friend(o.partner[0])) { ask = { tid, msg: t("of_need_file") }; redraw(); return; }
    ask = null;
    openFriend(o.partner[0], o, my.id);
  };
  const open = async tid => {   // the counter-offer under the row – a second tap closes it
    if (edit?.tid === tid) { edit = null; redraw(); return; }
    const o = await offers.get(G(), tid), my = await me(), s = o && CO.sides(offers.latest(o), my.id);
    if (!s) return;
    ask = null;
    edit = { tid, ...s };
    redraw();
  };
  on("counter", open);
  on("change", open);
  for (const b of root.querySelectorAll("[data-cq]")) b.addEventListener("click", () => {   // − n +: only the count changes
    const c = edit[b.dataset.cs][+b.dataset.ci];
    c[4] = CO.step(c[4], +b.dataset.cq);
    redraw();
  });
  for (const b of root.querySelectorAll("[data-cpay]")) b.addEventListener("click", () => {
    const v = Math.abs(edit.money); edit.money = b.dataset.cpay === "1" ? v : -v; redraw();
  });
  root.querySelector(".tr-cmoney")?.addEventListener("change", e => {
    const v = Math.max(0, Math.round((parseFloat(String(e.target.value).replace(",", ".")) || 0) * 100) / 100);
    edit.money = edit.money < 0 ? -v : v; redraw();
  });
  root.querySelector('[data-ce="cancel"]')?.addEventListener("click", () => { edit = null; redraw(); });
  root.querySelector('[data-ce="drop"]')?.addEventListener("click", () => { edit.drop = true; redraw(); });
  root.querySelector('[data-ce="keep"]')?.addEventListener("click", () => { edit.drop = false; redraw(); });
  root.querySelector('[data-ce="add"]')?.addEventListener("click", e => { const tid = e.currentTarget.dataset.tid; edit = null; change(tid); });
  root.querySelector('[data-ce="share"]')?.addEventListener("click", async e => {   // tradeview.counter_offer, then show_ticket
    const ed = edit, mailed = await offers.get(G(), e.currentTarget.dataset.tid).then(x => RL.mailCode(x?.partner?.[0]));
    if (!mailed) {   // it goes out as an image right away: not recorded as sent before the card data is there
      if (sharing) return;
      sharing = true;
      const there = await packReady().finally(() => { sharing = false; });
      if (!there) { ctx.ui.toast(t("load_failed")); return; }
    }
    if (!edit || edit !== ed) return;   // closed meanwhile
    const o = await offers.get(G(), ed.tid), my = await me();
    const nt = o && CO.counterOffer(o, { id: my.id, name: my.name }, edit.give, edit.get,   // Core: keep the amount (null) or "Remove amount" (0)
                                      (await pricesNow()) ? edit.money : (edit.drop ? 0 : null), { game: ctx.game.key });
    if (!nt) return;
    await offers.recordSent(G(), nt);
    edit = null;
    redraw();
    if (!(await RL.mailCode(o.partner?.[0]))) await show(nt);   // a mailbox friend: "Send to <name>" in the row instead
  });
  const c = ask?.c;
  if (c) wireBooking(root, c, redraw, async b => {
    const a = ask;
    ask = null;
    if (b && a.closing) await offers.setStatus(G(), a.tid, "accepted");   // the friend's closing ticket: booked, done
    else if (b) {
      await offers.record(G(), a.final, a.partner, "accepted");
      // to send back – then the other side books too; a mailbox friend: "Send to <name>" in the row instead of the image
      if (!(await RL.mailCode(a.partner?.[0]))) await show(a.final);
    }
    redraw();
  }, () => ask?.c === c);
}
