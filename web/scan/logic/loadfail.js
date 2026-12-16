// A part of the app that didn't load (z17, 16.12.2026 – z2's finding): a module fetched once without a connection (a dead
// spot on the phone, the server turning one away) fails for good in this page – the browser keeps the failed import. The
// page stayed empty without a word (shell.js dropped the error inside the page change). Now one quiet band under the game
// bar with „Reload“ right beside – in the flow (bentcorner 16.12.): the screens start below it (body.loadfail-on grows --tabs
// by its height --lf), nothing floats over the page, no shadow, no pop-up. A reload fetches the module anew.
//   isLoadFail(e)              -> true for a module that didn't load (Chrome/Edge, Firefox, Safari wording)
//   loadFailLine(doc, t, esc)  shows the line once (a second failure changes nothing); its key reloads the page
const RX = /dynamically imported module|importing a module script failed|error loading dynamically imported module|failed to load module script/i;

export const isLoadFail = e => !!e && RX.test(String(e?.message ?? e));

export function loadFailLine(doc, t, esc, reload = () => location.reload()) {
  let el = doc.getElementById("load-fail");
  if (el && !el.hidden) return el;
  if (!el) {
    el = doc.createElement("div");
    el.id = "load-fail"; el.className = "loadfail"; el.setAttribute("role", "status");
    doc.body.append(el);
  }
  el.innerHTML = `<span>${esc(t("load_part_failed"))}</span><button type="button" class="dbwait-go">${esc(t("db_reload"))}</button>`;
  el.querySelector("button").addEventListener("click", () => reload());
  el.hidden = false;
  // in the flow: the screens move down by the band's height (ui.css body.loadfail-on), also when it wraps anew
  const fit = () => doc.body.style.setProperty("--lf", `${el.offsetHeight || 0}px`);
  doc.body.classList.add("loadfail-on");
  fit();
  if (typeof ResizeObserver === "function") new ResizeObserver(fit).observe(el);
  return el;
}
