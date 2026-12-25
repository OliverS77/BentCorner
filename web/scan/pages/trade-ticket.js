// Bent°Corner Web – trade tickets as images (T2, ports 02.11.2026; desktop tradeview.share_offer / show_ticket /
// receive_ticket, collection/ticket.py + tradelib.offer_image). No server: the PNG goes out through the phone's share
// menu (or as a download) and comes back in through "Import friend …".
//   shareTicket   the receipt (tradelib.offerLayout + drawOffer on a canvas) with the pixel code, plus the whole ticket as
//                 PNG text (ticket.withPngText) – the desktop reads both
//   receiveFile   an image -> the ticket (PNG text first, else the pixel code from the canvas' grey values); then like
//                 receive_ticket: not mine / offer from the other side (-> Trade offers) / my own offer again / closing
//                 ticket (-> the booking, trade-book.js) / redeemed before
// Not ported: a ticket photographed with the camera (ticket.decode_photo) – a screenshot or the PNG file works.
import { t, tr } from "../i18n.js";
import * as ticket from "../logic/ticket.js";
import * as offers from "../logic/offers.js";
import { offerLayout, drawOffer } from "../logic/tradelib.js";
import { samePrint } from "../logic/trade.js";
import { backCanvas, sharedBack } from "../logic/backs.js";
import { GAMES, game as gameInfo } from "../gamedata.js";
import { switchGame } from "../shell.js";
import { me, already, pricesNow } from "./trade-book.js";

let ctx = null;
export function initTicket(c) { ctx = c; }
// tradelib's receipt texts (trl_*) in the user's language (i18n/trade.js)
const tl = (key, vars = {}) => t(key, vars);

// the same print once with its count on the receipt (lead 02.11.: "2× Counterspell", trade.samePrint) – the ticket data
// keeps one line per copy

async function png(tk, mine, theirs, getRows, giveRows) {
  const code = await ticket.bits(tk).catch(() => null);
  // Core: cards and counts only on the receipt (lead 02.11.) – and so without the day's prices: no made-up 0,00 € totals
  const prices = await pricesNow() && !!ctx.prices?.day;
  const lay = offerLayout(mine, theirs, samePrint(getRows), samePrint(giveRows), { tk, code, t: tl, now: new Date(tk.t * 1000), prices });
  await Promise.all([document.fonts?.load?.('600 16px "Barlow"', "⇄✦"), document.fonts?.load?.('16px "Inter"', "⇄✦")]).catch(() => {});   // BC Symbols
  await document.fonts?.ready;
  const c = document.createElement("canvas");
  c.width = lay.W * 2; c.height = lay.H * 2;
  // both card backs next to the names (offer_image) – only one the person chose, never the default back: without one
  // the place stays empty, names and ⇄ stay in the middle (lead 03.11.)
  const own = b => (sharedBack(b) ? backCanvas(b, 52, 2) : null);
  drawOffer(c.getContext("2d"), lay, { scale: 2, backs: [own(mine[1]), own(theirs[1])] });
  const blob = await new Promise(ok => c.toBlob(ok, "image/png"));
  return ticket.withPngText(new Uint8Array(await blob.arrayBuffer()), JSON.stringify(tk));
}

// -> true when it went out (shared or downloaded), false when the share menu was closed
export async function shareTicket(tk, mine, theirs, getRows, giveRows) {
  const bytes = await png(tk, mine, theirs, getRows, giveRows);
  const file = new File([bytes], `Bent°Corner ${ticket.label(tk)}.png`, { type: "image/png" });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: file.name }); return true; }
  } catch (e) { if (e?.name === "AbortError") return false; }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file); a.download = file.name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  ctx.ui.toast(t("fr_saved", { name: file.name }));
  return true;
}

// review H2-7 (ports 10.11.): a ticket image is ~1–3 MP – a picture over 40 MP (or a file over 25 MB) isn't one and would
// only fill the tab's memory
export const IMG_MAX_PX = 40e6, IMG_MAX_BYTES = 25 << 20;
async function grayOf(file) {   // the picture's grey values for the pixel code (one value per pixel)
  const bmp = await createImageBitmap(file);
  if (bmp.width * bmp.height > IMG_MAX_PX) { bmp.close?.(); throw new Error("image too big"); }
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(bmp, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height).data, data = new Uint8Array(c.width * c.height);
  for (let i = 0; i < data.length; i++) data[i] = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
  return { data, width: c.width, height: c.height };
}

export const isTicket = file => ticket.isTicketFile(file?.name || "") || /^image\//.test(file?.type || "");

// -> {msg, bad?} | {offers: true} (open Trade offers) | {book: {t, prefer: null, have: true, wish: true}}
export async function receiveFile(file) {
  if ((file?.size || 0) > IMG_MAX_BYTES) return { msg: tr("This image doesn't contain a Bent°Corner trade ticket – or it was cropped. Best send the image unchanged."), bad: true };
  const bytes = new Uint8Array(await file.arrayBuffer());
  let tk = null;
  try { tk = await ticket.readImage(bytes, await grayOf(file).catch(() => null)); } catch (e) { tk = null; }
  if (!tk) return { msg: tr("This image doesn't contain a Bent°Corner trade ticket – or it was cropped. Best send the image unchanged."), bad: true };
  return receiveTicket(tk);
}

// a ticket already read – from an image above, or from the camera (scanner's logic/ticketphoto.js decodePhoto, the
// desktop's start_ticket): the same way on -> {offers: true} | {book: {t, prefer, have, wish}} | {msg, bad?}
export async function receiveTicket(tk) {
  // tradeview.receive_ticket: a game of the ticket this version can't use (hidden, off, not ready) -> say so; an offer
  // whose main game isn't the open one -> switch there and file it; a closing ticket is booked from the open game
  // (its other games' parts wait – bookings.bookMixed). A hidden or unknown game is never named.
  const g = ticket.gameOf(tk);
  const bad = ticket.gamesIn(tk).find(x => gameInfo(x)?.status !== "ready" || GAMES.find(y => y.key === x)?.hidden);
  if (bad) {
    const known = GAMES.find(x => x.key === bad && !x.hidden);
    return { msg: known ? t("tk_other_game", { game: known.name }) : t("tk_other_any"), bad: true };
  }
  if (g !== ctx.game.key && ticket.kind(tk) === "o" && !(await switchGame(g)))
    return { msg: t("tk_other_game", { game: gameInfo(g)?.name || g }), bad: true };
  const my = await me();
  const sd = ticket.side(tk, my.id);
  if (!sd) {
    const names = [(tk.f || ["", ""])[1], (tk.o || ["", ""])[1]].filter(Boolean).join(" ⇄ ");
    return { msg: t("tk_not_mine", { names }), bad: true };
  }
  if (ticket.kind(tk) === "o") {
    if (String((tk.f || [""])[0]) && my.id.startsWith(String(tk.f[0]))) {   // my own offer scanned again: just remember it
      await offers.recordSent(ctx.store.global, tk);
      return { offers: true };
    }
    await offers.recordReceived(ctx.store.global, tk, sd[2]);
    ctx.ui.toast(t("tk_offer_in", { name: sd[2][1] || "?" }));
    return { offers: true };
  }
  const old = await already(tk);
  if (old) return { msg: old, bad: true };
  return { book: { t: tk, prefer: null, have: true, wish: true } };
}

