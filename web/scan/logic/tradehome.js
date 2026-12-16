// The Lists page's home (Oliver 29.11.2026): your lists' folders as boxes, two per row – pictogram, name, how many; a box
// opens its folder (data-open). Pure (no DOM), so test/tradehome.test.js checks it in node.
//
// ALERTS_BOX: the grey "Price alerts" box – Oliver wanted it 29.11. as a greyed dummy (not in the web yet). Gordon 30.11.:
// OFF in the live package until Oliver confirms; "keep it" = set this to true (one line + test/tradehome.test.js).
// When shown it is a plain picture: no button, no focus, no tap, hidden from screen readers (lead 30.11.).
export const ALERTS_BOX = false;

// ov: listsOverview() sections ({ kind, title, lists }); icons: kind -> SVG inner markup; esc/num from the page
export function homeHtml(ov, { icons, esc, num, alertsTitle, alerts = ALERTS_BOX }) {
  const pic = kind => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[kind] || ""}</svg>`;
  const box = s => `<button type="button" class="tr-box" data-open="${esc(s.kind)}">${pic(s.kind)}<b>${esc(s.title)}</b>` +
    `${s.lists.length == null ? "" : `<small>${num(s.lists.length)}</small>`}</button>`;
  const off = alerts ? `<div class="tr-box off" aria-hidden="true">${pic("alerts")}<b>${esc(alertsTitle)}</b></div>` : "";
  return `<div class="tr-home">${ov.map(box).join("")}${off}</div>`;
}
