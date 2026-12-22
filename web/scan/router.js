// Bent°Corner Web – the router: one hash URL per screen (#/lib, #/decks/abc?tab=main …), so the phone's back key
// steps back through the app instead of leaving it, and a link can open any page. Pages never touch the history
// themselves – they call ctx.nav (PAGES.md). An open sheet is one history step of its own (ui.js): back closes it.
import { takeBack, settled, sheetOpen, closeSheet } from "./ui.js";

let handler = null;       // (route) => void – the shell shows it
let current = null;

// one part of an address as text; a broken percent sign is kept as it stands (an unknown page then leads to the library)
export const decodePart = s => { try { return decodeURIComponent(s); } catch (e) { return String(s); } };

// "#/decks/abc123?tab=main" -> { key: "decks", path: ["abc123"], query: { tab: "main" }, hash }
export function parse(hash = location.hash) {
  const h = (hash || "").replace(/^#\/?/, "");
  const [p, q = ""] = h.split("?");
  const parts = p.split("/").filter(Boolean).map(decodePart);
  return { key: parts[0] || "", path: parts.slice(1), query: Object.fromEntries(new URLSearchParams(q)), hash: "#/" + h };
}

async function go(hash, replace = false) {
  await settled();                    // a sheet's history step is still being taken back
  if (sheetOpen()) closeSheet(), await settled();
  const target = "#/" + String(hash).replace(/^#?\/?/, "");
  if (target === location.hash) { dispatch(); return; }
  if (replace) history.replaceState(null, "", target); else history.pushState(null, "", target);
  dispatch();
}

function dispatch() {
  current = parse();
  handler?.(current);
}

export const nav = {
  go: hash => go(hash),
  replace: hash => go(hash, true),
  back: () => history.length > 1 ? history.back() : go("#/lib", true),
  get route() { return current; },
};

export function startRouter(onRoute, fallback) {
  handler = onRoute;
  addEventListener("popstate", () => {
    // the back key over a sheet comes back to the same address: only the sheet closes. A new address (a link, the
    // address bar) while a sheet is open: the sheet goes and the new screen comes
    const moved = current && parse().hash !== current.hash;
    if (!moved && takeBack()) return;   // only a sheet closed (or our own step taken back)
    if (moved && sheetOpen()) closeSheet(true);
    // a sheet's step left behind (it closed because the address changed): nothing to show there – one more back
    if (history.state?.sheet && !sheetOpen()) { if (moved) dispatch(); history.back(); return; }
    dispatch();
  });
  if (!parse().key) history.replaceState(null, "", "#/" + fallback);
  dispatch();
}
