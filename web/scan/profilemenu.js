// The way to Profile · Edit · Devices on the phone (Oliver after the sync test T1, lead 06.11.) – like the desktop's
// profile button menu: a small round profile button (your card back) top right on every screen, a small list right
// under it (Oliver chose this variant 07.11.). „Devices“ only where the sync is built in (logic/buildflags.js SYNC –
// #/devices exists only then). No dimming, ≥ 44 px.
// It never covers anything (lead 07.11.): the first row of every screen keeps room for it, and as soon as the screen is
// scrolled down it fades out – back at the top it is there again (the pages scroll inside, not the document).
// A „code lost“ request from another device runs (legal A5, lead 07.11.): a dot at the button and at „Devices“ – the
// notice itself is on Your devices (and Settings → Online backup); the asking device gets no dot (its own request).
// The same dot while the online backup's expiry warning applies (legal/lead 07.11., logic/expiry.js) – its frame is
// on Your devices too.
import { tr, t, esc, addTexts } from "./i18n.js";
import { nav } from "./router.js";
import * as Flags from "./logic/buildflags.js";

// Fassung A (A-1, PC ProfileMenu.qml 14e1a216): the entry is called like the page
addTexts({ pm_devices: ["Your devices", "Deine Geräte"] });
const items = () => [["profile", "#/profile", tr("Profile")], ["edit", "#/profile/name", tr("Edit")]]
  .concat(Flags.SYNC === true ? [["devices", "#/devices", t("pm_devices")]] : []);

async function backThumb(size) {
  const [{ store }, F, B] = await Promise.all([import("./store.js"), import("./logic/friends.js"), import("./logic/backs.js")]);
  const p = F.profile(await store("*").get(F.COLL, "profile").catch(() => null));
  return B.backThumb(p?.back, size);
}

let btn = null, orb = null, box = null, dot = null, marked = false;
// Oliver 29.11.2026 (live round): two square keys top right like the PC's – Orbit (its symbol, no word) and the profile
// (your card back), the profile in the corner; a lamp under the key whose area is open. Orbit leads to the Orbit page
// (#/orbit: everything with friends, out of "Lists" – Oliver 29./30.11.2026).
const ORB_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle class="f" cx="12" cy="12" r="3.5"/>' +
  '<path d="M20.19 10.63A8.3 8.3 0 1 1 13.37 3.81"/><circle class="f" cx="17.87" cy="6.13" r="2.2"/></svg>';   // = shell.js ICON.trade
const AT = { orb: h => /^#\/orbit(\/|$|\?)/.test(h), pm: h => /^#\/(profile|devices)(\/|$|\?)/.test(h) };
// called by the shell on every page change too (the router uses pushState – no hashchange then)
export function lamps() {
  const h = location.hash || "";
  orb?.classList.toggle("here", AT.orb(h));
  btn?.classList.toggle("here", AT.pm(h));
}

// another device's request runs: settings sync_guard.request (noteGuard on every exchange), not this device's own
export async function requestRuns() {
  if (Flags.SYNC !== true) return false;
  const { store, GLOBAL } = await import("./store.js");
  const G = store(GLOBAL);
  const r = (await G.get("settings", "sync_guard").catch(() => null))?.v?.request;
  if (!r?.until) return false;
  const mine = (await G.get("settings", "sync_guard_mine").catch(() => null))?.v;
  return Number(mine?.until) !== Number(r.until);
}
async function expiring() {
  if (Flags.SYNC !== true) return false;
  const [{ store, GLOBAL }, E] = await Promise.all([import("./store.js"), import("./logic/expiry.js")]);
  return !!(await E.expiry(store(GLOBAL)));
}
// a new device asks to join (B5): until „Your devices“ was opened while it runs (remembered per device + until – library)
export async function joinAsks() {
  if (Flags.SYNC !== true) return false;
  const { store, GLOBAL } = await import("./store.js");
  const G = store(GLOBAL);
  const reqs = (await G.get("settings", "sync_dev_request").catch(() => null))?.v || [];
  const seen = (await G.get("settings", "sync_dev_request_seen").catch(() => null))?.v || [];
  return reqs.some(q => !seen.includes(`${q.dev}:${q.until}`));
}
// „Auf {Gerät} wurde ein Schutz-Code eingerichtet.“ (13.11.) went under D (lead 09.12., PC = web since „Koppeln neu“: a new key
// from another device shows only the V2 hint in Settings › Account) – no pulse for it any more
async function mark() {
  const asks = (await requestRuns().catch(() => false)) || (await joinAsks().catch(() => false));
  marked = asks || (await expiring().catch(() => false));
  dot.hidden = !marked;
  dot.classList.toggle("pulse", asks);   // a request (lead 07.11.: the profile button and Settings pulse)
  box?.querySelector('[data-href="#/devices"]')?.classList.toggle("dot", marked);
  box?.querySelector('[data-href="#/devices"]')?.classList.toggle("pulse", asks);
}
export async function mountButton() {
  if (btn) return;
  btn = document.createElement("button");
  btn.type = "button"; btn.className = "pm-btn"; btn.setAttribute("aria-label", tr("Profile")); btn.setAttribute("aria-expanded", "false");
  orb = document.createElement("button");
  orb.type = "button"; orb.className = "pm-orb"; orb.setAttribute("aria-label", "Orbit"); orb.innerHTML = ORB_SVG;
  orb.addEventListener("click", e => { e.stopPropagation(); closeBox(); nav.go("#/orbit"); });
  document.body.appendChild(orb);
  document.body.appendChild(btn);
  lamps();
  addEventListener("hashchange", lamps);
  dot = document.createElement("span");   // outside the button: the button clips its round picture
  dot.className = "pm-dot"; dot.hidden = true; dot.setAttribute("aria-hidden", "true");
  document.body.appendChild(dot);
  mark();
  addEventListener("bc-syncstate", mark);
  addEventListener("bc-guard", mark);   // declined or asked on this device (pages/reqnote.js)
  addEventListener("hashchange", mark);
  const draw = async () => { btn.innerHTML = await backThumb(30); };
  await draw();
  addEventListener("bc-profile", draw);
  // the drop-down as in 0.9.11.150 (Gordon 30.11.2026: Oliver's "straight to the profile" is held back – with the sync
  // on, "Devices" with the device-request dot lives in it; it comes back with a place for the devices)
  btn.addEventListener("click", e => { e.stopPropagation(); box ? closeBox() : openBox(); });
  addEventListener("hashchange", closeBox);
  // scrolled anywhere on the shown screen: hide while not at the top (scroll doesn't bubble – listen while capturing)
  addEventListener("scroll", e => { if (e.target instanceof Element && e.target.offsetParent !== null) away(e.target.scrollTop > 8); },
                   { capture: true, passive: true });
  addEventListener("hashchange", () => setTimeout(() => away(scrolledNow()), 60));
}

const SCREENS = ".page:not([hidden]), .screen:not([hidden])";
// a new screen may come back scrolled (kept position): look once at its scrolling parts
function scrolledNow() {
  for (const s of document.querySelectorAll(SCREENS))
    for (const el of s.querySelectorAll("*")) if (el.scrollTop > 8 && el.offsetParent !== null) return true;
  return false;
}
function away(on) {
  if (!btn || btn.classList.contains("away") === on) return;
  btn.classList.toggle("away", on);
  orb?.classList.toggle("away", on);
  dot?.classList.toggle("away", on);
  btn.tabIndex = on ? -1 : 0;
  btn.setAttribute("aria-hidden", on ? "true" : "false");
  if (on) closeBox();
}

function openBox() {
  box = document.createElement("div");
  box.className = "pm-box"; box.setAttribute("role", "menu");
  box.innerHTML = items().map(([k, h, label]) => `<button type="button" class="pm-item${k === "devices" && marked ? " dot" : ""}" role="menuitem" data-href="${h}">${esc(label)}</button>`).join("");
  document.body.appendChild(box);
  btn.setAttribute("aria-expanded", "true");
  for (const b of box.querySelectorAll("[data-href]")) b.addEventListener("click", () => { closeBox(); nav.go(b.dataset.href); });
  setTimeout(() => addEventListener("click", outside), 0);
}

function outside(e) { if (box && !box.contains(e.target)) closeBox(); }

function closeBox() {
  removeEventListener("click", outside);
  box?.remove(); box = null;
  btn?.setAttribute("aria-expanded", "false");
}
