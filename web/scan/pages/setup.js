// Bent°Corner Web – first-run setup (lead 13.11.2026: „Setup schlanker 0.9.8“, Web = library's PC plan
// labs/_library/setup98/PLAN.md; plan labs/_ports/SETUP-098-WEB.md). Its own page, step by step on ONE page, at most one
// sentence per step – the rest behind „▸ More“:
//   lang    Choose your language (preset from the browser, a tap switches the page at once)
//   home    the web's own: the home screen page (pages/homescreen.js, Oliver 12.12.2026) – once, „Later“ goes on; left
//           out on a PC, when installed already or with nothing to show. #/setup/home shows that page alone (the last
//           row of „More“ while the web app is not on the home screen): nothing of the setup is read or written
//   games   several, none preselected, at least one – „Next“ makes the first one active and fetches all of them one
//           after another in the background (logic/prefetch – Web = Desktop games_on); the MB on the tiles
//   have    „I already have Bent°Corner“ (Fassung A A-5, lead 04.12.): ONE page in place of name + Orbit – see haveHtml
//   name    the name; the card back behind „▸ Card back“ (#/profile/back)
//   orbit   Core · Near · Full as before (consent, legal 03./04.11.); Full: the online backup on directly (Fassung A)
//   finish  no step: still loading (progress + ▶ the mini game) · ready (All set + Let's go) · stuck (Try again)
// From the games step on the line at the top right says what loads („Card data · 2 of 3 games · 42 %“) and offers
// „▶ Play“ while it loads: scanner's game (pages/scalper.js mount) in place of the step, „Back to setup“ above it.
// Leaving early: the next start opens the setup at its step again (logic/setup.js).
import { t, tr, esc, getLang, addShared, addTexts } from "../i18n.js";
import shared from "../i18n/shared.js";
import setupTexts from "../i18n/setup.js";
import profileTexts from "../i18n/profile.js";   // the name step says the profile's line too (legal 16.11.2026)
import * as orbit from "../logic/orbit.js";
import * as F from "../logic/friends.js";
import * as S from "../logic/setup.js";
import * as I from "../logic/install.js";
import { homeHtml as homePage } from "./homescreen.js";
import * as Games from "../gamedata.js";
import { backThumb } from "../logic/backs.js";
import { personal } from "../store.js";
import { changeLang } from "../shell.js";
import { sliderHtml, wireSlider, wayUpHtml, joinHtml } from "./orbitslider.js";
import { switchHtml, failedText, syncBuilt } from "./rescue-ui.js";
import { BETA } from "../logic/version.js";
import * as ACC from "./account-ui.js";   // „Koppeln neu“: the entry keys, the code field
import art from "../logic/scalperart.js";   // the mini game's name (art.title, from ui/scalper.py TITLE)
// „Daten online sichern, verschlüsselt“ (lead/legal 06.11.): preselected on in Full Orbit; Fassung A (A-10, Oliver 30.11.):
// "Next" turns it on directly – no protection code page any more (the tip comes once as the notice at the top);
// bkErr: it couldn't be turned on (nothing uploaded) – the line under the switch, "Next" again tries again
let bkPick = true, bkErr = false;
let hasAcc = false;   // legal 08.12. A3: an account here (signed in / made) – leaving Full Orbit then shows the backup's two lines
const acc = {};   // „Koppeln neu“: the account step inside Orbit (account-ui.js settingsHtml; RAM only) – acc.open while shown

addShared(shared);
addTexts(setupTexts);
addTexts({ pf_name_why: profileTexts.pf_name_why });
// Fassung A (A-5, PC FirstRun.qml / onboarding._have – the PC's texts, legal frei 16.11./29.11./30.11.)
addTexts({
  su_first: ["Is this your first time with Bent°Corner?", "Nutzt du Bent°Corner zum ersten Mal?"],
  su_entry_new: ["New here", "Neu hier"], su_entry_have: ["I already have Bent°Corner", "Ich habe Bent°Corner schon"],
  su_have_h: ["Link a device", "Gerät verknüpfen"],
  su_link_line: ["Linking switches this device to Full Orbit – this includes syncing your devices and the online backup.",
                 "Verknüpfen schaltet dieses Gerät in den Ganzen Orbit – dazu gehören der Abgleich deiner Geräte und die Online-Sicherung."],
  su_no_other: ["No other device to hand?", "Kein anderes Gerät zur Hand?"],
  su_with_code: ["With your {key}", "Mit deinem {Key}"],
  su_restore_line: ["Loading the online backup switches this device to Full Orbit – from then on it syncs with your other devices and backs up online.",
                    "Das Laden der Online-Sicherung schaltet dieses Gerät in den Ganzen Orbit – ab dann gleicht es sich mit deinen anderen Geräten ab und sichert online."],
  su_tick_first: ["First switch on the switches above.", "Schalte zuerst die Schalter oben ein."],   // legal 04.12. (web: up to two switches)
  su_from_file: ["From a file", "Aus einer Datei"],
  su_new_after: ["I'm new after all", "Ich bin doch neu"],
});
// A-5: the way in ("new" | "have", kept as setup_entry); on the „have“ page: the switches turned Full Orbit on here
// (haveFull – never on beforehand, PC full_ok) and the level of before; the fold „No other device to hand?“ open
let entry = "new", haveFull = false, havePrev = null, otherOpen = false;

const COLL = "settings";
let ctx = null, root = null, step = "lang", pick = null;
let rec = null, prof = null, age = null;
let libOn = false;   // bib-teilen: the library goes to friends – legal's sentence at the Full Orbit choice (orb_lib)
// the way up to Full Orbit (variant B, Oliver 30.11.2026 – as on the profile): this visit's two switches, the blocks' flash
let ageTick = false, understood = false, flashAge = false, flashOk = false, okSeen = false;
let skip = [];            // steps left out on this device (home)
let solo = false;         // #/setup/home: the home screen page alone, from „More“
const homeNow = () => S.homeKind({ ua: navigator.userAgent, standalone: I.standalone(), prompt: I.offered(),
  touchMac: navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1 });
let picked = [];          // the games tapped, in order (the first is the active one)
let sizes = null;         // {game: bytes, shared: bytes} for the tiles
let gamesErr = false;     // „Pick at least one game.“
const opened = new Set(); // the „▸ More“ folds open over redraws
// the background download (stays when the page is left – it carries on)
const dl = { state: "idle", i: 0, n: 0, pct: 0 };   // idle · run · done · err
let game = null;          // Scalper: {stop, setDone} while it is shown

export default {
  key: "setup",
  title: "su_title",
  nav: "more",
  back: false,
  async init(c) {
    ctx = c;
    // the browser's offer can come after the page stands (and goes once installed): the home page shows what is true now
    for (const ev of ["beforeinstallprompt", "appinstalled"]) addEventListener(ev, () => setTimeout(() => {
      if (step === "home" && root?.isConnected && !root.closest("[hidden]") && !game) draw();
    }, 0));
    addEventListener("hashchange", () => { if (!location.hash.startsWith("#/setup")) stopGame(); });   // the game ends with the page
  },
  async show(el, params) {
    root = el;
    solo = params?.path?.[0] === "home";
    if (solo) {   // from „More“: the page alone – installed meanwhile or nothing to show: back to the library
      stopGame();
      if (!S.homeOffered(homeNow())) { ctx.nav.replace("#/lib"); return; }
      step = "home";
      draw();
      root.scrollTo?.(0, 0);
      return;
    }
    ageTick = false; understood = false; okSeen = false;   // never kept from an earlier visit (legal 30.11.)
    const g = ctx.store.global;
    const get = k => g.get(COLL, k).catch(() => null);
    let setup, gp;
    let ent, back, son;
    [setup, rec, prof, age, gp, ent, back, son] = await Promise.all([get("setup"), get("orbit"), get("profile"), get("orbit_age"), get("games_pick"),
      get("setup_entry"), get("setup_back"), get("sync_on")]);
    hasAcc = son?.v === true;
    entry = syncBuilt() && ent?.v === "have" ? "have" : "new";
    haveFull = false; havePrev = null;
    // A-5: back from Settings → Data (the jump of „No other device to hand?“, nothing loaded yet): the „have“ page again
    if (back?.v === "have" && S.stepOf(setup) === S.DONE) { setup = S.withStep("have"); await g.put(COLL, setup); await g.del(COLL, "setup_back").catch(() => {}); }
    picked = Array.isArray(gp?.v) ? gp.v : [];
    skip = (S.homeOffered(homeNow()) ? [] : ["home"]).concat(S.entrySkip(entry));
    step = S.current(setup);
    if (skip.includes(step)) step = S.next(step, skip);
    pick = null;
    // a real first install: the profile is made now with Sternennacht (lead 04.12.2026) – once, stored for good; the
    // name step only adds the name (F.withName keeps the back)
    if (S.firstInstall(setup, prof, (await personal().catch(() => ({ any: true }))).any)) {
      prof = F.newUser();
      await g.put(COLL, prof);
      // bib-teilen (Oliver 16.12.2026, legal 16.12.): a new user shares the library with the friends they accept – only
      // here, never over a stored value (orbit.newUserLibrary)
      await orbit.newUserLibrary(g).catch(e => console.warn("library default:", e));
    }
    libOn = await orbit.libSharedNow(g).catch(() => false);
    if (!S.stepOf(setup)) await g.put(COLL, S.withStep(step));   // started: from now on the next start comes back here
    // back after a reload past the games step: the download goes on (what arrived is in the cache – quick)
    if (dl.state === "idle" && S.gamesOk(picked) && S.STEPS.indexOf(step) > S.STEPS.indexOf("games")) startDownload();
    draw();
  },
  onLang() { if (root?.isConnected && !root.closest("[hidden]") && !game) draw(); },
};

async function go(s) {
  stopGame();
  hasAcc = (await ctx.store.global.get(COLL, "sync_on").catch(() => null))?.v === true;   // signed in / made on the way (A3)
  if (step === "have" && s !== "have") {   // leaving the „have“ page: its field goes; not linked -> the level of before
    if (s !== S.DONE && s !== "finish") await haveOff();
    // the switches never stay on for the next visit (legal 30.11., as show() does; scanner 12.12.: „Back“ then „Next“
    // showed both on with Full Orbit already off) – the age stays answered (orbit_age), so only „Understood“ comes again
    ageTick = false; understood = false; okSeen = false;
  }
  step = S.STEPS.includes(s) ? s : S.DONE;
  await ctx.store.global.put(COLL, S.withStep(step));
  if (step === S.DONE) { ctx.nav.go("#/start"); return; }
  pick = null;
  gamesErr = false;
  draw();
  root.scrollTo?.(0, 0);
}

const keys = (...b) => `<div class="su-keys">${b.join("")}</div>`;
const key = (act, label, on = false, extra = "") => `<button type="button" class="key${on ? " on" : ""}" data-su="${act}"${extra}>${esc(label)}</button>`;
const more = (id, title, body) => `<details class="su-more" data-more="${id}"${opened.has(id) ? " open" : ""}><summary>${esc(title)}</summary>${body}</details>`;

function langHtml() {
  const l = getLang();
  return `<h2>${esc(t("su_lang_h"))}</h2>` +
    `<div class="su-keys su-langs">${key("lang-de", "Deutsch", l === "de")}${key("lang-en", "English", l === "en")}</div>` +
    // A-5 (PC FirstRun.qml): the way in – only where the sync is built in
    (syncBuilt() ? `<p class="su-text su-first">${esc(t("su_first"))}</p><div class="su-keys su-entry">` +
      key("entry-new", ACC.a("ac_first"), entry === "new") + key("entry-have", ACC.a("ac_have"), entry === "have") + `</div>` : "") +
    keys(key("next", tr("Next"), true));
}

// Fassung A (A-5): the „have“ page – legal's line, the web's Full Orbit switches (both on = Full Orbit now), the code field
// of „Your devices“ (mounted into .su-join), folded „No other device to hand?“ with the two jumps, „I'm new after all“
// „Koppeln neu“ (library's PLAN 1, 08.12.2026): the code field + „Sign in“ first; the backup file under „Other ways“
// (D, Oliver/legal 09.12.2026: no coupling code any more – PC = web)
const signin = {};
function haveHtml() {
  // D (lead 09.12., PC = web): both sides have data – the join question alone in place of the switches and the field
  if (signin.join) return `<h2>${esc(t("su_have_h"))}</h2><div class="su-signin">${ACC.signinHtml(signin)}</div>`;
  // .148 (Oliver/legal 11.12.): Full Orbit already on here with the age confirmed (e.g. after emptying) – no 13+ and no
  // „Understood“ again; the field is on at once
  const already = orbit.level(rec) === "full" && orbit.ageOk(age);
  if (already && !haveFull) { haveFull = true; havePrev = "full"; }
  return `<h2>${esc(t("su_have_h"))}</h2><p class="su-text">${esc(t("su_link_line"))}</p>` +
    (already ? "" : joinHtml({ askAge: !orbit.ageOk(age) || ageTick, ageTick, understood, attr: "data-su" })) +
    `<div class="su-signin">${ACC.signinHtml({ ...signin, off: !haveFull })}</div>` + (haveFull ? "" : `<p class="su-note">${esc(t("su_tick_first"))}</p>`) +
    `<details class="rs-fold su-other"${otherOpen ? " open" : ""}><summary>${esc(ACC.a("ac_other_ways"))}</summary><div class="rs-fold-in">` +
    keys(key("to-file", t("su_from_file") + " ›")) + `</div></details>` +
    keys(key("back", tr("Back")), key("new", t("su_new_after")));
}
// both switches on: Full Orbit now (the level of before kept); one off again: that level back – never once linked
async function haveSwitch() {
  const ok = understood && (ageTick || orbit.ageOk(age));
  if (ok && !haveFull) {
    havePrev = orbit.level(rec);
    if (havePrev !== "full") { rec = orbit.choose(rec, "full"); await ctx.store.global.put(COLL, rec); dispatchEvent(new Event("bc-orbit")); }
    haveFull = true;
  } else if (!ok && haveFull) await haveOff();
}
async function haveOff() {
  const linked = (await ctx.store.global.get(COLL, "sync_on").catch(() => null))?.v === true;
  if (haveFull && havePrev && havePrev !== "full" && !linked) { rec = orbit.choose(rec, havePrev); await ctx.store.global.put(COLL, rec); dispatchEvent(new Event("bc-orbit")); }
  haveFull = false; havePrev = null;
}
// lead 04.12.: the jump counts as the end of the setup (the games are picked) – the back arrow comes here again while
// nothing was loaded (setup_back, cleared by a load)
async function jump(what) {
  await ctx.store.global.put(COLL, { id: "setup_back", v: "have" });
  step = S.DONE;
  await ctx.store.global.put(COLL, S.withStep(S.DONE));
  (await import("./rescue-ui.js")).jumpFromSetup(what);
  ctx.nav.go("#/settings/data");
}

// „Done“ and „Later“ both go on (marketing's two keys): the page comes once, never again by itself
function homeHtml() {
  return homePage(homeNow(), { offered: I.offered() }) + keys(key("next", t("su_home_done"), true), key("skip", t("su_home_later")));
}

function gamesHtml() {
  const list = Games.list().filter(g => g.status === "ready");
  const tile = g => {
    const on = picked.includes(g.key), mb = sizes?.[g.key] ? `<small>${esc(t("su_games_mb", { mb: S.mb(sizes[g.key]) }))}</small>` : "";
    return `<button type="button" class="key su-game${on ? " on" : ""}" data-game="${g.key}" aria-pressed="${on}"><span>${esc(g.name)}</span>${mb}</button>`;
  };
  return `<h2>${esc(t("su_games_h"))}</h2>` +
    `<div class="su-games">${list.map(tile).join("")}</div>` +
    (sizes?.shared ? `<p class="su-note">${esc(t("su_games_shared", { mb: S.mb(sizes.shared) }))}</p>` : "") +
    (gamesErr ? `<p class="su-note su-err">${esc(t("su_games_min"))}</p>` : "") +
    more("games", t("su_more"), `<p class="su-text">${esc(t("su_games_more"))}</p>`) +
    keys(key("back", tr("Back")), key("next", tr("Next"), true));
}

function nameHtml() {
  const p = F.profile(prof);
  return `<h2>${esc(t("su_name_h"))}</h2>` +
    `<label class="su-name"><span>${esc(tr("Your name or nickname"))}</span>` +
    `<input class="search" type="text" autocomplete="nickname" spellcheck="false" enterkeyhint="done" maxlength="${F.NAME_MAX}" value="${esc(p?.name || "")}"></label>` +
    `<p class="su-note">${esc(t("pf_name_why"))}</p>` +   // legal 16.11.2026: the profile's short line here too
    more("back", t("su_back_more"), `<a class="su-back" href="#/profile/back">${backThumb(p?.back, 56)}<span>${esc(tr("Your card back"))}</span><b class="chev" aria-hidden="true">›</b></a>`) +
    keys(key("back", tr("Back")), key("skip", tr("Later")), key("next", tr("Next"), true));
}

// the desktop's setup step (onboarding._friends): the same slider as on the profile – it only moves, the level applies
// with "Next"; back here after Full Orbit was set, what leaving does fades in under it (no question: "Next" decides)
function orbitHtml() {
  const lv = pick || orbit.level(rec);
  // Full Orbit picked and not on yet: the two blocks (orbitslider.js joinHtml – the terms line inside); "Next" switches it
  // on only with both switches (the 13+ one only while this device has no Yes yet), else it stays and the missing one lights
  const joining = lv === "full" && orbit.level(rec) !== "full";
  const first = joining && !okSeen;
  okSeen = joining;
  const ageRow = wayUpHtml({ page: "setup", cur: orbit.level(rec), pick: lv, ageOk: orbit.ageOk(age), ageTick, understood, lib: libOn,
                             flashAge: flashAge || first, flashOk: flashOk || first }).html;
  flashAge = flashOk = false;
  if (acc.open) return `<h2>${esc(ACC.a("ac_title"))}</h2><div class="su-acc st-account"></div>`;   // filled by drawAcc()
  return `<h2>${esc(t("su_orbit_h"))}</h2>` +
    sliderHtml({ id: "setup", level: orbit.LEVELS.indexOf(lv), leave: orbit.level(rec) === "full", sync: hasAcc,
                 between: syncBuilt() ? switchHtml(lv, bkPick) + (bkErr ? `<p class="su-note su-err">${esc(failedText())}</p>` : "") : "" }) + ageRow +
    more("orbit", t("su_more"), `<p class="su-text">${esc(tr("Orbit is everything around your collection: prices, marketplaces, friends and trading. The rings show how far your data travels."))}</p>`) +
    keys(key("back", tr("Back")), key("next", tr("Next"), true));
}

// the account step: „Create account“ (intro lines), then the code page (red lines, Done) – Done goes on in the setup;
// „Back“ (before creating) returns to the slider with the switch
let accDraw = 0;   // .148: overlapping draws – only the newest writes (an older one must never cover the key page)
async function drawAcc() {
  const el = root?.querySelector(".su-acc");
  if (!el) return;
  const n = ++accDraw, h = await ACC.settingsHtml(acc) + (acc.made ? "" : keys(key("acc-back", tr("Back"))));
  if (n !== accDraw || !el.isConnected) return;
  el.innerHTML = h;
  ACC.wireSettings(el, acc, drawAcc, { onDone: () => { for (const k of Object.keys(acc)) delete acc[k]; go(S.next("orbit", skip)); } });
  el.querySelector('[data-su="acc-back"]')?.addEventListener("click", () => { acc.open = false; draw(); });
}

// the level "Next" saves: the tapped one – Full only with both switches (the age answered + „Understood“, variant B),
// otherwise the saved one
const ready = () => orbit.ageOk(age) && understood;
function chosen() {
  const want = pick || orbit.level(rec);
  return want === "full" && orbit.level(rec) !== "full" && !ready() ? orbit.level(rec) : want;
}

// not a step: the progress while loading (with the game), „All set“ when everything is there, „Try again“ when stuck
function finishHtml() {
  const bar = `<div class="su-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${dl.pct}"><i style="width:${dl.pct}%"></i></div>`;
  if (dl.state === "err") return `<h2>${esc(t("su_fin_wait"))}</h2><p class="su-text">${esc(t("su_fin_err"))}</p>` +
    keys(key("retry", t("try_again"))) + keys(key("back", tr("Back")), key("done", tr("Let's go"), true));
  if (dl.state === "run") return `<h2>${esc(t("su_fin_wait"))}</h2>` + `<p class="su-note su-load">${esc(loadText())}</p>` + bar +
    (canPlay() ? keys(key("play", "▶ " + art.title, false, ' style="text-transform: none"')) : "") + keys(key("back", tr("Back")), key("done", tr("Let's go"), true));
  return `<h2>${esc(t("su_fin_ok"))}</h2>` + keys(key("back", tr("Back")), key("done", tr("Let's go"), true));
}

// ---------- the background download (games picked) ----------
let scalper = null;   // scanner's module once loaded – „▶ Play“ only when it has mount()
const canPlay = () => dl.state === "run" && typeof scalper?.mount === "function";
const loadText = () => (dl.n > 1 ? t("su_load", { i: dl.i, n: dl.n, pct: dl.pct }) : t("su_load_one", { pct: dl.pct }));
function topLine() {
  if (dl.state === "idle") return "";
  const txt = dl.state === "done" ? `✓ ${tr("Everything downloaded")}` : dl.state === "err" ? `⚠ ${t("su_load_err")}` : `⟳ ${loadText()}`;
  return `<span class="su-bg${dl.state === "run" ? " busy" : ""}">${esc(txt)}</span>` +
    (canPlay() && !game ? `<button type="button" class="pill sm su-play" data-su="play">▶ ${esc(t("su_play"))}</button>` : "");
}
function refreshLoad() {   // only the line and the bar – no full redraw per chunk
  if (!root?.isConnected) return;
  const top = root.querySelector(".su-right");
  if (top) { top.innerHTML = topLine(); top.querySelector('[data-su="play"]')?.addEventListener("click", playGame); }
  const bar = root.querySelector(".su-bar i");
  if (bar) bar.style.width = dl.pct + "%";
  const line = root.querySelector(".su-load");
  if (line) line.textContent = loadText();
}
async function startDownload() {
  if (dl.state === "run" || !S.gamesOk(picked)) return;
  Object.assign(dl, { state: "run", i: 1, n: picked.length, pct: 0 });
  if (!scalper) import("./scalper.js").then(m => { scalper = m; refreshLoad(); }).catch(() => {});
  try {
    const { plans } = await Games.downloadPlans(picked);
    const P = await import("../logic/prefetch.js");
    await P.queue(picked, plans, { onProgress: p => { Object.assign(dl, { i: p.i, n: p.n, pct: p.pct }); refreshLoad(); } });
    dl.state = "done";
    game?.setDone?.(true);
  } catch (e) {
    console.info("setup download:", e?.status ?? e?.message ?? e);
    dl.state = "err";
  }
  if (root?.isConnected && !game) draw(); else refreshLoad();
}

// ---------- the mini game in place of the step (scanner: mount(el, {onBack, onGo}) -> {stop, setDone}) ----------
function playGame() {
  if (!canPlay() || !root) return;
  const body = root.querySelector(".su-step");
  if (!body) return;
  body.innerHTML = "";
  game = scalper.mount(body, { onBack: () => { stopGame(); draw(); }, onGo: () => { stopGame(); draw(); } });
  refreshLoad();
}
function stopGame() { if (game) { try { game.stop?.(); } catch (e) { /* gone */ } game = null; } }

// the home page is done: the setup goes on; alone (from „More“) it goes back where it came from
function leaveHome() {
  if (!solo) return go(S.next("home", skip));
  if (history.length > 1) ctx.nav.back(); else ctx.nav.replace("#/lib");
}

function draw() {
  if (!root) return;
  if (game) { refreshLoad(); return; }
  if (solo) { root.innerHTML = `<div class="su-step" data-step="home">${homeHtml()}</div>`; wire(); return; }
  const c = S.counter(step, skip);
  const counter = step === "finish" ? "" : esc(t("su_step", { n: c.n, of: c.of }));
  root.innerHTML = `<div class="su-top"><span class="su-n">${counter}</span><span class="su-right">${topLine()}</span></div>` +
    // the public beta (logic/version.js BETA, legal 12.12.2026): the mark stands above every setup page, the full
    // sentence only on the first one (Oliver 12.12.) – a line, never a pop-up
    (BETA ? `<p class="su-note su-beta"><span class="betaname">Bent°Corner <b class="betamark">Beta</b></span>` +
      (step === S.STEPS[0] ? `<br>${esc(t("beta_line"))}` : "") + `</p>` : "") +
    `<div class="su-step" data-step="${step}">` +
    ({ lang: langHtml, home: homeHtml, games: gamesHtml, have: haveHtml, name: nameHtml, orbit: orbitHtml, finish: finishHtml }[step] || langHtml)() + `</div>`;
  for (const d of root.querySelectorAll("details.su-more")) d.addEventListener("toggle", () => { if (d.open) opened.add(d.dataset.more); else opened.delete(d.dataset.more); });
  root.querySelector('.su-right [data-su="play"]')?.addEventListener("click", playGame);
  if (step === "games" && !sizes) Games.downloadPlans(Games.list().filter(g => g.status === "ready").map(g => g.key))
    .then(r => { sizes = r.sizes; if (step === "games" && !game) draw(); }).catch(() => {});
  wire();
}

function wire() {
  const on = (k, fn) => root.querySelector(`.su-step [data-su="${k}"]`)?.addEventListener("click", fn);
  const name = root.querySelector(".su-name input");
  const keepName = async () => {   // userprofile.ensure: the ID once, the name as typed (≤ 40)
    if (!name) return;
    const v = name.value.trim();
    if (v === (F.profile(prof)?.name || "") || (!v && !F.profile(prof))) return;
    prof = F.withName(prof, v);
    await ctx.store.global.put(COLL, prof);
  };
  name?.addEventListener("change", keepName);
  name?.addEventListener("keydown", e => { if (e.key === "Enter") name.blur(); });
  for (const l of ["de", "en"]) on("lang-" + l, () => { if (getLang() !== l) changeLang(l); draw(); });
  for (const e of ["new", "have"]) on("entry-" + e, async () => {   // A-5: the way in, kept (the next start comes back to it)
    entry = e;
    await ctx.store.global.put(COLL, { id: "setup_entry", v: e });
    skip = skip.filter(x => !["have", "name", "orbit"].includes(x)).concat(S.entrySkip(e));
    draw();
  });
  on("new", async () => {   // „I'm new after all“: name + Orbit instead of this page
    entry = "new";
    await ctx.store.global.put(COLL, { id: "setup_entry", v: "new" });
    skip = skip.filter(x => !["have", "name", "orbit"].includes(x)).concat(S.entrySkip("new"));
    go("name");
  });
  const si = root.querySelector(".su-signin");
  const wireSi = () => ACC.wireSignin(si, signin, { onDone: () => go(S.next("have", skip)),
    redraw: () => { if (!!signin.join !== !!si.querySelector(".ac-join")) return draw(); si.innerHTML = ACC.signinHtml({ ...signin, off: !haveFull }); wireSi(); } });
  if (si) wireSi();
  on("to-file", () => jump("file"));
  root.querySelector(".su-other")?.addEventListener("toggle", e => { otherOpen = e.target.open; });
  // the browser's own window, opened by this tap only (legal 12.12.); taken: on – not taken: the page stays, the
  // offer is used up, so it now shows the three steps
  on("install", async () => { const r = await I.install(); if (r === "accepted") leaveHome(); else draw(); });
  for (const b of root.querySelectorAll(".su-game")) b.addEventListener("click", () => {
    picked = S.togglePick(picked, b.dataset.game); gamesErr = false; draw();
  });
  on("back", () => go(S.prev(step, skip)));
  on("skip", () => (solo ? leaveHome() : go(S.next(step, skip))));   // "Later" / "Skip": nothing saved for this step
  on("next", async () => {
    if (solo) return leaveHome();
    if (step === "name") await keepName();
    if (step === "games") {
      if (!S.gamesOk(picked)) { gamesErr = true; draw(); return; }
      await ctx.store.global.put(COLL, { id: "games_pick", v: picked });
      if (Games.activeGame()?.key !== picked[0]) await ctx.switchGame(picked[0]).catch(() => {});
      startDownload();
    }
    if (step === "orbit") {   // onboarding._friends.next_: Full only with the switches – else "Next" waits, the missing block lights
      if ((pick || orbit.level(rec)) === "full" && orbit.level(rec) !== "full" && !ready()) {
        flashAge = !orbit.ageOk(age); flashOk = !understood;
        draw();
        return;
      }
      const next = orbit.choose(rec, chosen());
      if (next) { rec = next; await ctx.store.global.put(COLL, next); dispatchEvent(new Event("bc-orbit")); }
      const A = await import("../logic/syncaccount.js");
      const st = syncBuilt() ? await A.backupState({ G: ctx.store.global }).catch(() => null) : null;
      // „Koppeln neu“ (Oliver 08.12.: no way without a code): the account and its code page here, then on
      if (syncBuilt() && orbit.level(rec) === "full" && bkPick && !st?.active) { acc.open = true; draw(); return; }
    }
    go(S.next(step, skip));
  });
  if (step === "orbit" && acc.open) drawAcc();
  if (step === "orbit") wireSlider(root, { id: "setup", level: orbit.LEVELS.indexOf(pick || orbit.level(rec)),
                                           pick: i => {
                                             pick = orbit.LEVELS[i];
                                             if (pick !== "full") { ageTick = false; understood = false; okSeen = false; }
                                             draw();
                                           }, decide: () => {} });
  root.querySelector('[data-sync="flip"]')?.addEventListener("click", () => { bkPick = !bkPick; bkErr = false; draw(); });
  // the two switches (only on this device; Full Orbit is saved with "Next"); turning one lights the other if it still waits
  root.querySelector('.su-step [data-su="age"]')?.addEventListener("change", async e => {
    ageTick = e.target.checked;
    if (ageTick) { age = orbit.withAge(); await ctx.store.global.put(COLL, age); flashOk = !understood; }
    if (step === "have") await haveSwitch();
    draw();
  });
  root.querySelector('.su-step [data-su="ok"]')?.addEventListener("change", async e => {
    understood = e.target.checked;
    if (understood) flashAge = !orbit.ageOk(age);
    if (step === "have") await haveSwitch();
    draw();
  });
  on("play", playGame);
  on("retry", () => { dl.state = "idle"; startDownload(); draw(); });
  on("done", () => go(S.DONE));
}
