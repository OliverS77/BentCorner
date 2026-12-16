// Bent°Corner Web – the home screen page (Oliver 12.12.2026 via Gordon/lead, docs/entscheidungen/web-beta.md): one
// page for both phones, only the three steps differ. Texts: i18n/setup.js su_home_* (marketing's version 2, word for
// word, legal ok 12.12.). The pictures are our own drawings – no other company's mark is copied (legal): the share sign
// is a tray with an arrow, the menu three dots, our icon the card.
//   homeHtml(kind, { offered }) -> the page's body without its keys (pages/setup.js adds „Done · Later“)
//     kind     logic/setup.js homeKind: "ios" | "prompt" | "android"
//     offered  the browser's own install offer is there (logic/install.js) – then ONE key „Install“ and no steps; the
//              window is the browser's, opened only by that tap (legal: never without a tap)
// What is still open until Oliver's iPhone test stands in ONE place each: the menu names in i18n/setup.js, the iPhone's
// note about the separate storage behind logic/setup.js HOME_IOS_NOTE.
import { t, esc } from "../i18n.js";
import { HOME_IOS_NOTE } from "../logic/setup.js";

const pic = body => `<div class="pic"><svg viewBox="0 0 150 92" aria-hidden="true">${body}</svg></div>`;
const SHARE = `<path class="ink hi" d="M68 72v10h14V72M75 76V63M70.5 67l4.5-4.5 4.5 4.5"/>`;
// the share sign inside a caption, where marketing's text has ⬆ (a font would show it as it likes – ours is drawn)
const SHARE_IN_TEXT = `<svg class="su-share" viewBox="0 0 16 18" aria-hidden="true"><path d="M3 9v7h10V9M8 11V2M4.5 5.5L8 2l3.5 3.5"/></svg>`;
const CARD = (x, y) => `<path class="ink hi" d="M${x} ${y}h9l4 4v12h-13zM${x + 9} ${y}v4h4"/>`;

const PICS = {
  // a browser's bottom bar; the share sign lit
  ios1: () => `<path class="ink dim" d="M8 20H142M8 30H96M8 40H120"/><path class="fill" d="M0 58H150V92H0z"/>` +
    `<path class="ink dim" d="M22 71l-6 5 6 5M44 71l6 5-6 5M112 70h10v11h-10zM132 69h8v8h-8zM129 72h8v8"/>` + SHARE + `<circle class="glow" cx="75" cy="73" r="15"/>`,
  // the sheet with its rows; ours carries the plus in a box
  ios2: () => `<path class="ink dim" d="M14 14H98M124 10v8M120 14h8"/><rect class="fill" x="8" y="30" width="134" height="28" rx="8"/>` +
    `<rect class="glow" x="8" y="30" width="134" height="28" rx="8"/><text class="lbl" x="16" y="47.5">${esc(t("su_home_i2p"))}</text>` +
    `<path class="ink hi" d="M120 37h14v14h-14zM127 40.5v7M123.5 44h7"/><path class="ink dim" d="M14 74H86M124 70v8M120 74h8"/>`,
  // the home screen: grey squares, our card lands between them
  ios3: () => `<g class="fill"><rect x="14" y="12" width="26" height="26" rx="7"/><rect x="50" y="12" width="26" height="26" rx="7"/><rect x="110" y="12" width="26" height="26" rx="7"/>` +
    `<rect x="14" y="52" width="26" height="26" rx="7"/><rect x="50" y="52" width="26" height="26" rx="7"/><rect x="86" y="52" width="26" height="26" rx="7"/></g>` +
    `<g transform="rotate(-6 97 23)"><rect class="own" x="82" y="8" width="30" height="30" rx="8"/>${CARD(91, 15)}</g>` +
    `<path class="ink hi" d="M120 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM134 60v6M131 63h6"/>`,
  // a browser's top bar: the address and three dots
  and1: () => `<path class="fill" d="M0 0H150V34H0z"/><rect class="ink dim" x="12" y="9" width="92" height="16" rx="8"/><path class="ink dim" d="M112 12h10v10h-10z"/>` +
    `<g class="dots"><circle cx="135" cy="11" r="1.9"/><circle cx="135" cy="17" r="1.9"/><circle cx="135" cy="23" r="1.9"/></g><circle class="glow" cx="135" cy="17" r="13"/>` +
    `<path class="ink dim" d="M10 50H140M10 62H104M10 74H124"/>`,
  and2: () => `<path class="ink dim" d="M14 14H90M14 78H80"/><rect class="fill" x="8" y="30" width="134" height="28" rx="8"/><rect class="glow" x="8" y="30" width="134" height="28" rx="8"/>` +
    `<text class="lbl" x="40" y="47.5">${esc(t("su_home_a2p"))}</text><path class="ink hi" d="M17 36h12v16h-12zM23 40v6.5M20 44l3 3 3-3"/>`,
  // the browser's small question; the right answer is ours
  and3: () => `<rect class="ink dim" x="12" y="10" width="126" height="72" rx="10"/><rect class="own" x="22" y="20" width="24" height="24" rx="6"/><path class="ink hi" d="M29 26h7l3 3v9h-10zM36 26v3h3"/>` +
    `<path class="ink dim" d="M54 27H120M54 37H98"/><text class="lbl dim" x="24" y="68.5">${esc(t("su_home_a3c"))}</text>` +
    `<rect class="fill" x="78" y="56" width="52" height="19" rx="9.5"/><rect class="glow" x="78" y="56" width="52" height="19" rx="9.5"/>` +
    `<text class="lbl" x="104" y="68.5" text-anchor="middle">${esc(t("su_home_a3p"))}</text>`,
};
const ARROW = (top, d) => `<svg class="arrow" style="top:${top}px" viewBox="0 0 44 44" aria-hidden="true"><path d="${d}"/></svg>`;

const caption = key => esc(t(key)).replace("⬆", SHARE_IN_TEXT);
const steps = pre => `<ol class="su-hsteps">` +
  [1, 2, 3].map(n => `<li><b class="n" aria-hidden="true">${n}</b>${pic(PICS[pre + n]())}<span class="tx">${caption(`su_home_${pre[0]}${n}`)}</span></li>`).join("") +
  ARROW(78, "M8 6C30 8 34 22 20 34M20 34l1-9M20 34l9-2") + ARROW(182, "M10 6C32 10 32 24 20 34M20 34l0-9M20 34l9-3") + `</ol>`;

export function homeHtml(kind, { offered = false } = {}) {
  const ios = kind === "ios";
  return `<div class="su-home"><h2>${esc(t("su_home_h"))}</h2><p class="su-text">${esc(t("su_home_sub"))}</p>` +
    (ios ? steps("ios")
         : offered ? `<div class="su-keys"><button type="button" class="key on" data-su="install">${esc(t("su_install"))}</button></div>` : steps("and")) +
    (ios && HOME_IOS_NOTE ? `<p class="su-hnote"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3l8 14H2zM10 8.5v4M10 14.6v.2"/></svg><span>${esc(t("su_home_ios_note"))}</span></p>` : "") +
    `<p class="su-note">${esc(t("su_home_foot"))}</p></div>`;
}
