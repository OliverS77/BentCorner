// Open trades of a state set aside (legal/lead 07.11.2026; ports' store.asideTickets / dropAsideTicket – the desktop's
// ui/joinui.py _ticket_items): under [View], legal's line, one row per trade (partner, date, cards each way, the agreed
// amount) with [Delete] – two taps, nothing else: a trade is never brought back.
import { tr, esc, getLang } from "../i18n.js";

const T = {
  line: "You can only view and delete open trades from this saved state. What still applies is shown under Trades.",
  row: "Trade with {partner}, {date}: {what}",
  give: "you give {cards}", take: "you get {cards}",
  pay: "you pay {amount}", paid: "{partner} pays {amount}",   // lead 07.11.: money from the partner – „bekommst“ never twice
  ask: "Tap again to delete this trade from the state set aside – the current one under Trades stays.",
  one: "1 card", many: "{n} cards", del: "Delete",
};
export const TEXTS = T;

const p2 = n => String(n).padStart(2, "0");
function day(t) {
  const ms = Number(t) < 1e12 ? Number(t) * 1000 : Number(t);   // seconds (desktop) or ms
  if (!ms) return "–";
  const d = new Date(ms);
  return getLang() === "de" ? `${p2(d.getDate())}.${p2(d.getMonth() + 1)}.${d.getFullYear()}` : `${d.getDate()} ${d.toLocaleString("en", { month: "short" })} ${d.getFullYear()}`;
}
const count = rows => (rows || []).reduce((s, r) => s + (Array.isArray(r) && r.length > 4 ? Number(r[4]) || 1 : 1), 0);
const cards = n => n === 1 ? tr(T.one) : tr(T.many).replace("{n}", n);
const euro = c => (Math.abs(c) / 100).toLocaleString(getLang() === "de" ? "de-DE" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

export function ticketLine(tk) {
  const partner = tk.partner || "–", give = count(tk.give), take = count(tk.get);
  const what = [give && tr(T.give).replace("{cards}", cards(give)), take && tr(T.take).replace("{cards}", cards(take))]
    .filter(Boolean).join(", ");   // zero parts left out (lead)
  const m = Number(tk.money) || 0;   // cents: + I pay, − the partner pays (the user's amount, no market value)
  const pay = m > 0 ? tr(T.pay).replace("{amount}", euro(m)) : m < 0 ? tr(T.paid).replace("{partner}", partner).replace("{amount}", euro(m)) : "";
  return tr(T.row).replace("{partner}", partner).replace("{date}", day(tk.t)).replace("{what}", [what, pay].filter(Boolean).join(" · "));
}

// tickets: store.asideTickets(id); armed(tid) -> the first tap was given
export function ticketsHtml(id, tickets, armed) {
  if (!tickets?.length) return "";
  let h = `<p class="why">${esc(tr(T.line))}</p>`;
  for (const tk of tickets) {
    const on = armed(tk.id);
    h += `<div class="dv-ticket"><p class="why">${esc(ticketLine(tk))}</p>` + (on ? `<p class="why">${esc(tr(T.ask))}</p>` : "") +
      `<button type="button" class="key${on ? " armed" : ""}" data-tk="${esc(tk.id)}" data-aside="${esc(id)}">${esc(tr(T.del))}</button></div>`;
  }
  return h;
}

// arm(key) -> true on the second tap (devices.js' two-tap rule); drop(id, tid) deletes exactly that trade
export function wireTickets(root, { arm, drop }) {
  for (const b of root.querySelectorAll("[data-tk][data-aside]")) b.addEventListener("click", () => {
    if (arm(`tk:${b.dataset.aside}:${b.dataset.tk}`)) drop(b.dataset.aside, b.dataset.tk);
  });
}

export const ASIDE_TICKET_TEXTS = Object.values(T);
