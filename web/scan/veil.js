// (class orb-veil – .veil is the app's dimming layer)
// The quiet note IN PLACE of what a level doesn't have (Web-B, like the desktop's PriceVeil.qml – Oliver/legal 06.11.):
// part of the page, no pop-up, no dimming; „Change level“ only leads to the Orbit slider (#/profile) – the user moves it
// himself. Greys only, keys ≥ 44 px.
//   veilHtml(text)   a whole area (price alerts, friends, trade offers, card prices): the sentence + the key
//   shortHtml()      a narrow place (a value line, a deck's sum): one quiet link „Prices from Near Orbit ›“
import { tr, esc } from "./i18n.js";

export const PRICES_NOTE = "Prices are available from Near Orbit on – nothing from your collection goes out.";
export const FRIENDS_NOTE = "Friends are available in Full Orbit.";
export const TRADE_NOTE = "Friends and trading are available in Full Orbit.";

export function veilHtml(text = PRICES_NOTE) {
  return `<div class="orb-veil" role="note"><p>${esc(tr(text))}</p>` +
         `<a class="key veil-key" href="#/profile">${esc(tr("Change level"))}</a></div>`;
}

export function shortHtml() {
  return `<a class="veil-short" href="#/profile">${esc(tr("Prices from Near Orbit"))} ›</a>`;
}
