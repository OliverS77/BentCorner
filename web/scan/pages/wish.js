// Details of the last wish card hit (0.9.9, Oliver 14.11.2026: in the web a full screen of its own, #/wish) – the
// desktop's second bar: every list with its own „Undo“ (or „· stays“ where auto-remove is off), then the friends who
// are looking for this card. Nothing is sent – the friends' names come from their documents here (legal).
import { esc } from "../i18n.js";
import * as WB from "../wishbar.js";

let ctx = null, root = null, off = null;
const t = (k, v) => ctx.t(k, v);

export default {
  key: "wish",
  title: "wh_details",
  nav: "scan",
  back: true,
  async init(c) { ctx = c; },
  async show(el) {
    root = el;
    off?.();
    off = WB.onChange(() => { if (visible()) draw(); });
    draw();
  },
  onLang() { if (visible()) draw(); },
};
const visible = () => root?.isConnected && !root.closest("[hidden]");

function draw() {
  const v = WB.view();
  if (!v) { root.innerHTML = ""; ctx.nav.back(); return; }
  let html = "";
  if (v.rows.length) {
    html += `<h2 class="wd-h">${esc(t("wh_lists"))}</h2><div class="wd-rows">` + v.rows.map(r =>
      `<div class="wd-row${r.undone ? " undone" : ""}"><span class="wd-name">${esc(r.name)}</span>` +
      (r.took ? (r.undone ? `<span class="wd-note">${esc(r.link)}</span>`
                          : `<button class="key wd-undo" data-list="${esc(r.id)}">${esc(r.link)}</button>`)
              : `<span class="wd-note">· ${esc(r.note)}</span>`) + `</div>`).join("") + `</div>`;
  }
  if (v.friends.length) {
    html += `<h2 class="wd-h">${esc(t("wh_friends"))}</h2><div class="wd-rows">` +
      v.friends.map(f => `<div class="wd-row"><span class="wd-name">${esc(f.name)}</span></div>`).join("") + `</div>`;
  }
  root.innerHTML = `<div class="wd">${html}</div>`;
  for (const b of root.querySelectorAll(".wd-undo")) b.addEventListener("click", () => WB.undo(b.dataset.list));
}
