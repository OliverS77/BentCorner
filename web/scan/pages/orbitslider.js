// Bent°Corner Orbit slider (pages/orbitslider.js) – port of the desktop's OrbitSlider.qml + OrbitIcon.qml (lead 04.11.: structure, controls and
// texts 1:1 from the desktop, the picture after the website's Orbit graphic). Used by the profile and the setup.
// Top: the Orbit picture follows the handle. Below the track three columns of fixed width, each under its stop –
// everything always there, nothing comes or goes (no jumping height); selection = brightness, a tap on a column picks
// it too. Full Orbit's column carries the terms of use and the age. Then one shared small line with "More about it ›"
// (the details slide open right there). Leaving Full Orbit has a reserved place of fixed height: the sentence – in the
// profile with "Leave Full Orbit? [Stay] [Leave]" – only fades in and out.
// Moves only with transform and opacity: the level lives in the CSS variable --lv (0 … 2, in between while dragging or
// gliding), the handle, the filled track, the rings and their planets read it.
//
//   sliderHtml({ id, level, compact, leave, confirm, sync })   level 0–2 (the stop shown); leave: Full Orbit is on (the
//        reserved place exists); confirm: "Stay / Leave" in it; sync: the online backup is on – leaving turns sync off on
//        this device, the backup stays (lead/legal 08.12.2026, web = PC: no "Delete / Keep" question any more); two lines
//        say so: it stays, 183 days without access, delete under Settings → Account
//   wireSlider(el, { id, level, pick(i), decide(go) })     decide(false) = Stay; decide(true, false) = Leave (backup kept)
import { esc, tr, t, addShared, addTexts, outLinks } from "../i18n.js";
import * as orbit from "../logic/orbit.js";
import { SYNC } from "../logic/buildflags.js";
import { a as acText } from "./account-ui.js";
// legal 16.11.2026 (lead): Full Orbit's "what leaves the device" names the online backup too – word for word the desktop's
// orbit.OUT["full"] tail (qtquick system/orbit.py + locales/de.py). It stays a web text here until the next
// tools/export_web_i18n.py run from a de.py that has it: then OUT.full takes the desktop's whole sentence and this goes.
addTexts({ os_full_backup: ["With an account on top: your online backup and the sync between your devices, end-to-end encrypted as well.",
                            "Mit Konto zusätzlich: deine Online-Sicherung und der Abgleich deiner Geräte, ebenfalls Ende-zu-Ende verschlüsselt."] });   // legal 08.12.

// web texts the desktop doesn't have yet; the error line is a control (ports). The old E1 + "Online backup: [Delete] [Keep]"
// went 08.12.2026 (lead/legal: leaving keeps the backup, i18n/account.js ac_leave_stays / ac_leave_del)
const TERMS_LINE = "By turning it on, you agree to the <a href='{url}'>terms of use ›</a>";
addShared({
  // legal 04.11. (§ 305 II BGB): the explicit notice when stepping up to Full Orbit – grey, only then, next to the age row
  [TERMS_LINE]: [TERMS_LINE, "Mit dem Einschalten gelten die <a href='{url}'>Nutzungsbedingungen ›</a>"],
  "No connection – please try again.": ["No connection – please try again.", "Keine Verbindung – bitte versuch es noch mal."],
});

const TERMS = "/nutzung.html", PRIVACY = "/datenschutz.html#webapp";
const link = (s, url) => outLinks(tr(s, { url }).replace(/<a href='([^']*)'>/g, `<a href='$1' target='_blank' rel='noopener'>`));   // ↗ in place of ›
const calm = () => document.documentElement.classList.contains("calm") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const last = new Map();   // id -> the value last shown: a redraw glides on from there instead of jumping
const open = new Map();   // id -> "More about it" open

// the picture (OrbitIcon.qml): the core, a track open at the top right with its planet in the gap (Near), a second,
// outer track a little further round (Full); the tracks still to come faint. Geometry as the desktop: R 60, 0.52 R / 0.86 R.
function arc(r, home, gap) {
  const a0 = home + gap, a1 = home - gap + Math.PI * 2, p = a => `${(60 + r * Math.cos(a)).toFixed(2)} ${(60 + r * Math.sin(a)).toFixed(2)}`;
  return `M ${p(a0)} A ${r} ${r} 0 1 1 ${p(a1)}`;
}
function picture() {
  const ring = (k, r, home) => {
    const gap = Math.max(0.28, 2.1 * 4.2 / r), px = (60 + r * Math.cos(home)).toFixed(2), py = (60 + r * Math.sin(home)).toFixed(2);
    return `<path class="os-ghost os-g${k}" d="${arc(r, home, gap)}"/>` +
      `<g class="os-ring os-r${k}"><path d="${arc(r, home, gap)}"/><circle class="os-planet" cx="${px}" cy="${py}" r="7.2"/></g>`;
  };
  return `<svg class="os-pic" viewBox="0 0 120 120" aria-hidden="true"><circle class="os-core" cx="60" cy="60" r="12"/>` +
    ring(1, 31.2, -Math.PI / 4) + ring(2, 51.6, -Math.PI / 4 - 0.42) + `</svg>`;
}

// between: html right under the columns, before the shared line (the setup's online backup switch, lead 06.11.)
// tiles (Oliver 30.11.2026, the phone): the three levels as tiles to swipe, one level each – its own picture, name, line
// and points; the one in the middle is chosen (as a tap on a tile). The track and the columns stay for tiles: false.
export function sliderHtml({ id, level, compact = false, leave = false, confirm = false, sync = false, between = "", tiles = true }) {
  const v = last.has(id) ? last.get(id) : level;
  const col = i => {
    const lv = orbit.LEVELS[i];
    return `<div class="os-col${i === level ? " on" : ""}" data-i="${i}">` +
      `<b>${esc(tr(orbit.NAMES[lv]))}</b><span class="os-short">${esc(tr(orbit.SHORT[lv]))}</span>` +
      orbit.POINTS[lv].map(p => `<span class="os-pt">${esc(tr(p))}</span>`).join("") +
      // a soft hyphen: on the SE it breaks as "Nutzungs-/bedingungen", never in the middle of a syllable (lead 04.11.)
      (lv === "full" ? `<span class="os-pt os-terms">${link("<a href='{url}'>Terms of use</a> · age 13+", TERMS).replace("Nutzungsbedingungen", "Nutzungs&shy;bedingungen")}</span>` : "") +
      `</div>`;
  };
  // leaving Full Orbit: both states stacked in one place – the bigger one sets its height, only the opacity changes;
  // with the online backup on: its two lines (it stays; where to delete it), the question stays "[Stay] [Leave]" (lead/legal 08.12.)
  const key = (k, text, on = false) => `<button type="button" class="pill${on ? " on" : ""}" data-os="${k}">${esc(tr(text))}</button>`;
  const rows = !confirm ? ""
    : `<div class="os-ask"><span>${esc(tr("Leave Full Orbit?"))}</span>${key("stay", "Stay")}${key("leave", "Leave", true)}</div>`;
  const leavePlace = leave
    ? `<div class="os-leave${level < 2 ? " shown" : ""}"><p>${esc(tr(orbit.LEAVE))}</p>` +
      (sync ? `<p>${esc(acText("ac_leave_stays"))}</p><p>${esc(acText("ac_leave_del"))}</p>` : "") +
      rows + `<p class="os-err" hidden></p></div>`
    : "";
  const more = open.get(id) === true;
  const tile = i => {
    const lv = orbit.LEVELS[i], on = i === level;
    return `<div class="os-tile${on ? " on" : ""}" data-i="${i}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}">` +
      `<span class="os-tpic" style="--lv:${i}">${picture()}</span>` +
      `<b>${esc(tr(orbit.NAMES[lv]))}</b><span class="os-short">${esc(tr(orbit.SHORT[lv]))}</span>` +
      orbit.POINTS[lv].map(p => `<span class="os-pt">${esc(tr(p))}</span>`).join("") +
      (lv === "full" ? `<span class="os-pt os-terms">${link("<a href='{url}'>Terms of use</a> · age 13+", TERMS)}</span>` : "") + `</div>`;
  };
  const chooser = tiles
    ? `<div class="os-tiles" role="radiogroup" aria-label="${esc(tr("Bent°Corner Orbit"))}">${[0, 1, 2].map(tile).join("")}</div>` +
      `<div class="os-dots" aria-hidden="true">${[0, 1, 2].map(i => `<i${i === level ? ' class="on"' : ""}></i>`).join("")}</div>`
    : null;
  return `<div class="os${compact ? " compact" : ""}${tiles ? " os-tilemode" : ""}" data-os-id="${esc(id)}" style="--lv:${v}">` +
    (chooser ?? (picture() +
    `<div class="os-track" role="slider" tabindex="0" aria-label="${esc(tr("Bent°Corner Orbit"))}" aria-valuemin="0" aria-valuemax="2" ` +
      `aria-valuenow="${level}" aria-valuetext="${esc(tr(orbit.NAMES[orbit.LEVELS[level]]))}">` +
      `<span class="os-line"></span><span class="os-fill"></span>` +
      [0, 1, 2].map(i => `<span class="os-stop os-s${i}" style="left:${(100 / 6 + i * 100 / 3).toFixed(3)}%"><i></i></span>`).join("") +
      `<span class="os-run"><span class="os-hdl"></span></span></div>` +
    `<div class="os-cols">${[0, 1, 2].map(col).join("")}</div>`)) +
    leavePlace +
    between +
    `<p class="os-foot">${esc(tr(orbit.FOOT))} <button type="button" class="os-more" aria-expanded="${more}">${esc(tr("More about it") + (more ? " ▴" : " ▾"))}</button></p>` +
    `<div class="os-details"${more ? "" : " hidden"}>` +
      orbit.LEVELS.map(lv => `<p><b>${esc(tr(orbit.NAMES[lv]))}:</b> ${esc(tr(orbit.OUT[lv]))}` +
        (lv === "full" && SYNC ? ` ${esc(t("os_full_backup"))}` : "") + `</p>`).join("") +   // the switch exists only with the sync
      `<p>${link("All details: <a href='{url}'>privacy policy</a>", PRIVACY)}</p></div>` +
    `</div>`;
}

const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // InOutCubic like the desktop

export function wireSlider(el, { id, level, pick, decide }) {
  const box = el.querySelector(`[data-os-id="${CSS.escape(id)}"]`);
  if (!box) return;
  const track = box.querySelector(".os-track");
  const strip = box.querySelector(".os-tiles");
  if (strip) wireTiles(box, strip, level, pick);
  let live = last.has(id) ? last.get(id) : level, dragging = false, raf = 0;
  const show = v => {
    live = v; last.set(id, v);
    box.style.setProperty("--lv", v.toFixed(4));
    const s = Math.round(v);
    for (const c of box.querySelectorAll(".os-col")) c.classList.toggle("on", +c.dataset.i === s);
    box.querySelector(".os-leave")?.classList.toggle("shown", s < 2);
  };
  const glide = to => {   // the desktop's Behavior on live: 520 ms InOutCubic – without motion: straight there
    cancelAnimationFrame(raf);
    if (calm() || Math.abs(to - live) < 0.001) return show(to);
    const from = live, t0 = performance.now(), ms = 520 * Math.min(1, Math.abs(to - from));
    const step = now => { const t = Math.min(1, (now - t0) / Math.max(ms, 200)); show(from + (to - from) * ease(t)); if (t < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
  };
  glide(level);
  if (track) {
  const vOf = x => { const r = track.getBoundingClientRect(); return Math.max(0, Math.min(2, ((x - r.left) - r.width / 6) * 3 / r.width)); };
  const settle = () => {
    if (!dragging) return;
    dragging = false;
    const v = Math.round(live);
    glide(v);
    if (v !== level) pick(v);
  };
  track.addEventListener("pointerdown", e => {
    if (e.button > 0) return;
    cancelAnimationFrame(raf);
    dragging = true;
    try { track.setPointerCapture(e.pointerId); } catch { /* */ }
    box.classList.add("drag");
    show(vOf(e.clientX));
  });
  track.addEventListener("pointermove", e => { if (dragging) show(vOf(e.clientX)); });
  const up = () => { box.classList.remove("drag"); settle(); };
  track.addEventListener("pointerup", up);
  track.addEventListener("pointercancel", up);   // taken away after all (the page scrolls): the nearest stop counts
  track.addEventListener("keydown", e => {
    const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const v = level + d;
    if (v >= 0 && v <= 2) pick(v);
  });
  }
  for (const c of box.querySelectorAll(".os-col")) c.addEventListener("click", e => {
    if (e.target.closest("a")) return;   // the terms link opens, it doesn't pick
    const i = +c.dataset.i;
    if (i !== level) { glide(i); pick(i); }
  });
  box.querySelector(".os-more").addEventListener("click", () => {
    const on = !(open.get(id) === true);
    open.set(id, on);
    const b = box.querySelector(".os-more");
    b.textContent = tr("More about it") + (on ? " ▴" : " ▾");   // one key, one arrow everywhere – PC the same (lead 05.12.)
    b.setAttribute("aria-expanded", String(on));
    box.querySelector(".os-details").hidden = !on;
  });
  const place = box.querySelector(".os-leave");
  if (place) {
    const err = place.querySelector(".os-err");
    const run = async (go, del) => {
      for (const b of place.querySelectorAll("button")) b.disabled = true;
      try { await decide(go, del); }
      catch (e) {   // the server didn't answer: nothing changed, the question stays (F1–F3 are ours, plain words)
        console.warn("orbit leave:", e);
        err.textContent = tr("No connection – please try again.");
        err.hidden = false;
        for (const b of place.querySelectorAll("button")) b.disabled = false;
      }
    };
    place.querySelector("[data-os=stay]")?.addEventListener("click", () => run(false));
    place.querySelector("[data-os=leave]")?.addEventListener("click", () => run(true, false));   // the backup stays (lead/legal 08.12.)
  }
}

// the tiles: the strip snaps one tile into the middle; when a swipe comes to rest, that level is picked (as a tap)
function wireTiles(box, strip, level, pick) {
  const tiles = [...strip.querySelectorAll(".os-tile")];
  const at = i => tiles[i].offsetLeft - (strip.clientWidth - tiles[i].offsetWidth) / 2;
  const near = () => {
    const mid = strip.scrollLeft + strip.clientWidth / 2;
    let best = 0;
    tiles.forEach((t, i) => { if (Math.abs(t.offsetLeft + t.offsetWidth / 2 - mid) < Math.abs(tiles[best].offsetLeft + tiles[best].offsetWidth / 2 - mid)) best = i; });
    return best;
  };
  const mark = i => {
    tiles.forEach((t, k) => { t.classList.toggle("on", k === i); t.setAttribute("aria-checked", String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    box.querySelectorAll(".os-dots i").forEach((d, k) => d.classList.toggle("on", k === i));
    box.querySelector(".os-leave")?.classList.toggle("shown", i < 2);
  };
  strip.scrollLeft = at(level);
  requestAnimationFrame(() => { strip.scrollLeft = at(level); });   // laid out by now
  let user = false, tmr = 0;
  for (const ev of ["pointerdown", "touchstart", "wheel"]) strip.addEventListener(ev, () => { user = true; }, { passive: true });
  strip.addEventListener("scroll", () => {
    mark(near());
    clearTimeout(tmr);
    tmr = setTimeout(() => { const i = near(); if (user && i !== level) { user = false; pick(i); } }, 180);
  }, { passive: true });
  tiles.forEach((t, i) => t.addEventListener("click", e => {
    if (e.target.closest("a") || i === level) return;   // the terms link opens, it doesn't pick
    user = false;
    strip.scrollTo({ left: at(i), behavior: calm() ? "auto" : "smooth" });
    pick(i);
  }));
  strip.addEventListener("keydown", e => {
    const d = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const v = level + d;
    if (v >= 0 && v <= 2) pick(v);
  });
}

// the grey line on the way up to Full Orbit (legal 04.11.) – the pages put it right above the age row
export const termsLine = () => `<p class="orb-note orb-terms">${link(TERMS_LINE, TERMS)}</p>`;

// The way up to Full Orbit (Oliver 30.11.2026 via Gordon: variant B; legal's sentence and rules 30.11.): two framed blocks
// like the PC's consent line – the 13+ block (terms line, orbit.AGE as a switch, AGE_NOTE) and the „Understood“ block
// (legal's sentence, its switch). Both switches never on beforehand; only both together switch Full Orbit on (the page
// does that – never by itself). With the age already answered on this device (orbit.ageOk – it stays on the device,
// not in the sync, not in backup files) the 13+ block goes and the „Understood“ block carries the terms line (way a, as
// the PC's age_ok). flash: the block lights up twice (only its shadow – nothing moves; less motion: just lit).
//   attr: the pages' own data attribute (profile data-act, setup data-su); the switches are "age" and "ok"
//   hint: the grey line under the „Understood“ block that the switch switches Full Orbit on (the profile, legal 30.11.;
//         in the setup "Next" does it)
// legal 05.12.: without „Keep in mind:“ / „Bedenke:“ in front (Oliver: short), the rest word for word – PC orbit.SEE
addTexts({ orb_see: ["Friends see your name, your card back and the names of your lists, binders and decks – and can report them to us.",
                     "Freunde sehen deinen Namen, deine Kartenrückseite und die Namen deiner Listen, Binder und Decks – und können sie uns melden."],
           // bib-teilen (legal 16.12.2026, word for word; PC orbit.LIB_SEE): after orb_see while the library is shared
           orb_lib: ["Friends you accept see your library. You can turn that off per friend.",
                     "Freunde, die du annimmst, sehen deine Bibliothek. Das kannst du je Freund abschalten."],
           orb_ok_key: ["Understood", "Verstanden"],   // legal: „Verstanden“, not „Einverstanden“
           // legal 30.11.2026: on the profile the switches turn Full Orbit on themselves – the grey line under the block says so
           orb_join_hint: ["This switches on Full Orbit.", "Damit schaltest du den Ganzen Orbit ein."],
           // legal 12.12.2026, word for word: Full Orbit without the age answer sends nothing to the box (logic/boxgate.js)
           orb_paused: ["Sync is paused until you confirm your age.", "Der Abgleich ruht, bis du dein Alter bestätigt hast."],
           orb_age_go: ["Confirm age", "Alter bestätigen"],
           // legal 12.12.2026, word for word: a tap on something that needs the box – a small line with a link, no 13+ block
           // (Oliver). {a}…{/a} is the link: (a) not in Full Orbit, (b) in Full Orbit without the age answer
           gate_orbit: ["This needs {a}Full Orbit{/a}.", "Dafür brauchst du den {a}Ganzen Orbit{/a}."],
           gate_age: ["Confirm {a}your age{/a} first.", "Bestätige dafür erst {a}dein Alter{/a}."] });
// legal's sentence above a Full Orbit choice (PC orbit.see): orb_see – plus orb_lib while the library goes to friends
export const seeText = (lib = false) => esc(t("orb_see")) + (lib ? " " + esc(t("orb_lib")) : "");
// the one place for „tap → hint“: state "age" (Full Orbit, the age answer missing) or "orbit" (not in Full Orbit)
export const gateHint = state => esc(t(state === "age" ? "gate_age" : "gate_orbit"))
  .replace("{a}", `<a href="${state === "age" ? orbit.AGE_PAGE : orbit.FULL_ORBIT_PAGE}">`).replace("{/a}", "</a>");
// the sentence where a sync or backup state would stand (legal 12.12.2026: never „syncs“ / „backed up“ in this state),
// with the way to the 13+ block; the same as the strip's content (the library, app.js)
const ageGo = () => `<a class="orb-agego" href="${orbit.AGE_PAGE}">${esc(t("orb_age_go"))} ›</a>`;
export const pausedLine = () => `<p class="orb-paused orb-pausedline">${esc(t("orb_paused"))} ${ageGo()}</p>`;
export const pausedStrip = () => `<span>${esc(t("orb_paused"))}</span><b>${esc(t("orb_age_go"))} ›</b>`;
// Already in Full Orbit without an age answer on this device (someone from before the question – the PC asks them once,
// app.py orbit_once): legal's sentence and the 13+ block, never on beforehand – no „Understood“, no terms line (the step
// was taken before); the switch only stores the Yes, the level stays (lead/legal 30.11.2026; up to 152 the profile asked)
export function ageLaterHtml({ ageTick = false, flash = false, attr = "data-act", lib = false }) {
  return `<div class="orb-consent orb-age13 orb-later${flash ? " flash" : ""}"><p class="orb-paused">${esc(t("orb_paused"))}</p>` +
    `<p class="orb-see">${seeText(lib)}</p>` +
    `<label class="orb-sw"><input type="checkbox" role="switch" ${attr}="age"${ageTick ? " checked" : ""}><i aria-hidden="true"></i>` +
    `<span>${esc(tr(orbit.AGE))}</span></label><p class="orb-note orb-agenote">${esc(tr(orbit.AGE_NOTE))}</p></div>`;
}
// What shows under the tiles – one place for the profile and the setup, so every state is tested (Gordon 30.11.2026):
//   kind "join"  on the way up to Full Orbit (picked, not on yet): the 13+ block (only without an age answer) and the
//                „Understood“ block (joinHtml) – the switches never on beforehand; both switch it on
//   kind "later" profile, already Full, no age answer: legal's sentence with the link to the Orbit page's 13+ block
//   kind "note"  profile, already Full with the age answered: legal's sentence for good, grey, no switch (legal 30.11.:
//                word for word, never twice – not where it already stands in a block with a switch)
//   kind "none"  anything else (Core/Near; the setup outside the way up – it never is in Full Orbit before „Next“)
export function wayUpHtml({ page = "profile", cur, pick = null, ageOk = false, ageTick = false, understood = false,
                            flashAge = false, flashOk = false, attr = page === "setup" ? "data-su" : "data-act", lib = false }) {
  const joining = pick === "full" && cur !== "full";
  if (joining) return { kind: "join", html: joinHtml({ askAge: !ageOk || ageTick, ageTick, understood, flashAge, flashOk, attr, hint: page === "profile", lib }) };
  const idle = !pick || pick === cur;
  if (page !== "profile" || !idle || cur !== "full") return { kind: "none", html: "" };
  if (!ageOk) return { kind: "later", html: pausedLine() };   // the 13+ block lives only on the Orbit page (Oliver 12.12.2026)
  return { kind: "note", html: `<p class="orb-note orb-seenote">${seeText(lib)}</p>` };
}

// lib: the library sentence too (only the Orbit choice passes it – not linking/the account page, where joining an account
// switches an untouched default off: orbit.libraryJoin)
export function joinHtml({ askAge, ageTick = false, understood = false, flashAge = false, flashOk = false, attr = "data-act", hint = false, lib = false }) {
  const sw = (k, on, text) => `<label class="orb-sw"><input type="checkbox" role="switch" ${attr}="${k}"${on ? " checked" : ""}>` +
    `<i aria-hidden="true"></i><span>${text}</span></label>`;
  return (askAge ? `<div class="orb-consent orb-age13${flashAge ? " flash" : ""}">${termsLine()}${sw("age", ageTick, esc(tr(orbit.AGE)))}` +
      `<p class="orb-note orb-agenote">${esc(tr(orbit.AGE_NOTE))}</p></div>` : "") +
    `<div class="orb-consent orb-ok${flashOk ? " flash" : ""}">${askAge ? "" : termsLine()}<p class="orb-see">${seeText(lib)}</p>` +
    sw("ok", understood, esc(t("orb_ok_key"))) + (hint ? `<p class="orb-note orb-joinhint">${esc(t("orb_join_hint"))}</p>` : "") + `</div>`;
}

// forget the remembered position (the page was left: next time it starts at the saved level)
export function resetSlider(id) { last.delete(id); open.delete(id); }
