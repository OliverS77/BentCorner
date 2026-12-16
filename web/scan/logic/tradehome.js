// The Lists page's home (Oliver 29.11.2026): your lists' folders as boxes, two per row – pictogram, name, how many; a box
// opens its folder (data-open). Pure (no DOM), so test/tradehome.test.js checks it in node.
// „Price alerts“ is a folder like the others since web-preisalarme (16.12.2026; before: a grey dummy, ALERTS_BOX) – its
// count is the desktop's "triggered/all" (s.count, a text); the lists' folders count their lists.

// ov: [{ kind, title, lists, count? }]; icons: kind -> SVG inner markup; esc/num from the page
export function homeHtml(ov, { icons, esc, num }) {
  const pic = kind => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[kind] || ""}</svg>`;
  const small = s => (s.count != null ? `<small>${esc(s.count)}</small>` : s.lists?.length == null ? "" : `<small>${num(s.lists.length)}</small>`);
  const box = s => `<button type="button" class="tr-box" data-open="${esc(s.kind)}">${pic(s.kind)}<b>${esc(s.title)}</b>${small(s)}</button>`;
  return `<div class="tr-home">${ov.map(box).join("")}</div>`;
}
