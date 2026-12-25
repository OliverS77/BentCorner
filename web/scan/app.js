// Bent°Corner Scan – the shell around the scanner (scanner.js, by scanner): start/loading, camera with the card frame,
// counting, the print question, the session list. Every scan run is a session like on the desktop (scansession.js).
// Everything stays on the phone.
import * as Install from "./logic/install.js";   // first: the browser's install offer comes early (setup 0.9.8, the home screen page)
import { initLang, setLang, getLang, t, tr, apply, esc, eur, money, addTexts } from "./i18n.js";
import { fromRecords, priceIn } from "./logic/prefs.js";
import { pricesOn, friendsShown } from "./logic/orbit.js";
import * as Sound from "./logic/scansound.js";
import { initLib, loadLib, renderLib, libAdopt } from "./lib.js";
import * as Sess from "./scansession.js";
import * as WB from "./wishbar.js";   // wish card hits (0.9.9)
import * as Panel from "./scanpanel.js";
import * as Conditions from "./logic/conditions.js";
import { langShort } from "./logic/collection.js";
import { initShell, showScreen, relabel, nav, switchGame } from "./shell.js";
import { setThumb, toast, openSheet, closeSheet, whenClosed, sheet, secret, busy } from "./ui.js";
import { store, GLOBAL, moveIn, persist, personal, onDbWait, retryDrops, finishWipe } from "./store.js";
import * as Setup from "./logic/setup.js";
import * as Games from "./gamedata.js";
import { focusCodes } from "./logic/scansets.js";
import { Stager, codeOf, STEPS, STEPS_SHORT, previewOf, previewAt } from "./logic/stagebar.js";
import { version as shellVersion, versionLine, blockReload } from "./update.js";
blockReload("scan", () => !!stream);   // the camera runs: never reloaded by itself (0.9.9)
import { SYNC, RELAY } from "./logic/buildflags.js";
import * as Hooks from "./logic/testhooks.js";
import * as CamRes from "./logic/camres.js";
import * as ThreadPick from "./logic/threadpick.js";
import * as ReloadNote from "./logic/reloadnote.js";
import * as PreUpdate from "./logic/preupdate.js";   // the copy before an update (0.9.15 d)
import { VERSION } from "./logic/version.js";
import { wireLoadCard, loadCardLine } from "./logic/loadcard.js";   // the PC's loading card while SCAN° starts (0.9.11.117)

const $ = id => document.getElementById(id);
// L4b (lead 12.12.2026): the storage waits for another tab (a delete it holds, or the start's open behind such a delete) –
// one line at the top, above everything (also the veil), with „Reload“ right beside; it goes by itself once it is through.
// No pop-up. Registered before main() opens the storage, so a start that hangs says why instead of an empty page.
function dbWaitLine(on) {
  let el = $("db-wait");
  if (!on) { if (el) el.hidden = true; return; }
  if (!el) {
    el = document.createElement("div");
    el.id = "db-wait"; el.className = "agestrip dbwait"; el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.innerHTML = `<span>${esc(t("db_wait_tab"))}<br>${esc(t("db_wait_close"))}</span><button type="button" class="dbwait-go">${esc(t("db_reload"))}</button>`;
  el.querySelector("button").addEventListener("click", () => location.reload());
  el.hidden = false;
}
onDbWait(dbWaitLine);
const Q = Hooks.query();   // test hooks only on localhost (review H3-5)
// ?report (results to the test server) only works locally – never on the real server
const REPORT = Q.has("report") && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const NS = Q.get("fresh") ? `-test-${Q.get("fresh")}` : "";   // test page: every frame its own storage
const LIST_KEY = "bc-scan-list" + NS;
const STARTED_KEY = "bc-scan-started" + NS;

let Scanner = null;
let gpuNote = "";   // 145: the WebGPU step of this start for the loading list (scanner.js onGpu) – empty without ?gpu=ocr
let stream = null, track = null, wakeLock = null;
let scanning = false, asking = false;
let paused = false;   // Pause by hand (the desktop's bar, Space): SCAN° stops, the camera keeps running – not kept

// the scan list from before sessions (localStorage) – only read once more for libAdopt
function oldList() {
  try { return JSON.parse(localStorage.getItem(LIST_KEY) || "[]"); } catch (e) { return []; }
}
const total = () => Sess.total();

// ---------- scanner module: the real one, until it exists the stub ----------
// Loaded only when scanning is near (a touch on a Scan key, the download, the scan screen) – the library never
// carries SCAN° along. ?demo (test page) loads its stub right away.
let scannerLoad = null;
function ensureScanner() {
  return scannerLoad ||= loadScanner().then(m => { m.onGpu?.(note => { gpuNote = note; renderSpec(); }); return (Scanner = m); })
    .catch(e => { scannerLoad = null; throw e; });
}
async function loadScanner() {
  if (!Q.has("demo")) {
    try { const m = await import("./scanner.js"); return m.Scanner || m; } catch (e) { console.warn("scanner.js:", e); }
  }
  // the stub only exists locally (not in the build): without it the real scanner, "demo" can't run here
  try { return (await import("./scanner.stub.js")).Scanner; }
  catch (e) { console.warn("demo:", e); setTimeout(() => toast(t("demo_missing")), 800); const m = await import("./scanner.js"); return m.Scanner || m; }
}

// the build's files (tools/web_build.py): sizes per part for the home screen, the version; the stub knows its own
let build = { version: "", code: "", files: {} };
async function loadBuild() {
  try {
    const r = await fetch("./files.json", { credentials: "same-origin", cache: "no-cache" });
    const j = await r.json();
    build = { version: j.version || "", code: j.code || "", files: j.files || {} };
  } catch (e) { /* no build yet (stub) */ }
  const n = Object.values(build.files).reduce((n, x) => n + (x.size || 0), 0);
  return n || Scanner?.DOWNLOAD_BYTES || 0;   // the stub (?demo) knows its own
}

// ---------- home screen ----------
// as scanner.js reports them ("scale" and "ocr-chars" count into the bar only; "ocr" shows once it has a size –
// a build without the text recognition has none). The files behind each row give its size before the download.
const STAGES = ["model", "index", "ocr", "cards", "start"];
const STAGE_FILES = { model: ["model"], index: ["index"], ocr: ["ocr", "ocr-chars"], cards: ["meta", "scale"],
                      start: ["ort", "ort-wasm", "ort-wasm-mjs"] };
const prog = Object.fromEntries([...STAGES, "scale"].map(s => [s, { done: 0, total: 0 }]));
let dlBytes = 0;
const stageSize = s => STAGE_FILES[s].reduce((n, k) => n + (build.files[k]?.size || 0), 0)
                    || (s === "start" ? 0 : prog[s].total);

function renderSpec() {
  const rows = STAGES.filter(s => s !== "ocr" || prog.ocr.total || stageSize("ocr")).map(s => {
    const p = prog[s], size = stageSize(s);
    const done = s !== failedStage && (aiReady || (p.done >= p.total && p.total));
    const v = s === failedStage ? t("missing")
            : done ? (size ? `${mb(size)} MB · ${t("ready")}` : t("ready"))
            : p.total >= 65536 ? `${mb(p.done)} / ${mb(p.total)} MB`     // "start" counts steps, not bytes
            : p.total ? t("loading") : size ? `${mb(size)} MB` : t("waiting");
    return `<div><span>${esc(t("stage_" + s))}</span><b class="${done || s === failedStage ? "" : "dim"}">${esc(v)}</b></div>`;
  });
  if (gpuNote) rows.push(`<div><span>WebGPU</span><b class="dim">${esc(gpuNote)}</b></div>`);   // 145: only with ?gpu=ocr
  $("spec").innerHTML = rows.join("");
  $("bar").style.width = `${pct()}%`;
  if (dlState === "loading") $("go").textContent = t("loading_pct", { p: pct() });   // librarys Befund 23.11.: the key stood at 0 %
  startingStatus();
  barShown();
  if (dlState === "loading") goButton("loading");
}
// the bar only while there is something to show (lead 16.11.2026): not empty before the download, gone when done
function barShown() { $("bar").parentElement.hidden = aiReady || (dlState !== "loading" && !pct()); }
const mb = b => (b / 1048576).toLocaleString(getLang(), { maximumFractionDigits: 1 });
function pct() {
  if (aiReady) return 100;
  const all = Object.values(prog).reduce((a, p) => [a[0] + p.done, a[1] + p.total], [0, 0]);
  const whole = Math.max(all[1], dlBytes);    // stages report their size only once they start
  return whole ? Math.min(100, Math.floor(100 * all[0] / whole)) : 0;
}

// Full Orbit without the age answer on this device (a backup file brings the level, never the age): the sync is paused
// (logic/boxgate.js sends nothing), everything local goes on. One quiet strip above the bottom nav on every page that
// has it – the age question itself lives only on the Orbit page (legal + Oliver 12.12.2026: no second place, no card).
// Not under the camera (the strip would stand in the picture) and not on the Orbit page (it says it itself). The pages
// move up by the strip's height (ui.css body.strip-on), so it covers no key and no last row. No pop-up.
async function ageHint() {
  const strip = $("age-strip");
  if (!strip) return;
  const O = await import("./logic/orbit.js"), g = store(GLOBAL);
  const need = O.needsAge(await g.get("settings", "orbit").catch(() => null), await g.get("settings", "orbit_age").catch(() => null));
  ageNeeded = need;
  const h = location.hash;   // the hash, not the section: the screen may still slide in
  const show = need && !/^#\/(scan|life)(\/|$|\?)/.test(h) && !h.startsWith(O.FULL_ORBIT_PAGE) && $("gate-hint").hidden;
  if (show) strip.innerHTML = (await import("./pages/orbitslider.js")).pausedStrip();
  strip.hidden = !show;
  placeStrip();
}
// the room above the nav: whichever line stands there (the strip or the tap line), the pages end above it
function placeStrip() {
  const el = [$("age-strip"), $("gate-hint")].find(x => x && !x.hidden);
  document.body.classList.toggle("strip-on", !!el);
  if (el) document.body.style.setProperty("--strip", (el.offsetHeight + 10) + "px");
}
// a tap on something that needs the box while the gate is shut (sign in, add a friend, share …): a small line with a
// link to the Orbit page instead of „No connection“ or nothing at all (legal + Oliver 12.12.2026) – no 13+ block here,
// no pop-up, nothing to close: it stays until the next tap elsewhere or another page. Two states, one text place
// (orbitslider.gateHint). Only right after a tap (the browser's user activation) and never for what runs by itself
// (boxgate.QUIET); sharing in the background says it once a visit. The line sits where the library's strip sits.
let ageNeeded = false, gateTold = false;
function gateHintOff() {
  const el = $("gate-hint");
  if (!el || el.hidden) return;
  el.hidden = true; el.innerHTML = "";
  ageHint();   // the library's strip comes back
}
async function wireGate() {
  const [Gate, O, S] = await Promise.all([import("./logic/boxgate.js"), import("./logic/orbit.js"), import("./pages/orbitslider.js")]);
  Gate.onShut(path => {
    if (Gate.quiet(path) || navigator.userActivation?.isActive !== true) return;
    if (location.hash.startsWith(O.FULL_ORBIT_PAGE)) return;   // that page says it itself
    if (path === "/v1/board/put") { if (gateTold) return; gateTold = true; }
    const el = $("gate-hint");
    el.innerHTML = S.gateHint(ageNeeded ? "age" : "orbit");
    el.hidden = false;
    $("age-strip").hidden = true;   // one line at this place
    placeStrip();
  });
  addEventListener("pointerdown", e => { if (!e.target?.closest?.("#gate-hint")) gateHintOff(); }, true);
  addEventListener("hashchange", gateHintOff);
}

function sizeHint() {
  $("size-hint").textContent = dlBytes && !aiReady ? t("size_hint", { mb: Math.round(dlBytes / 1048576) }) : "";
  $("size-hint").hidden = !$("size-hint").textContent;
}

// the app's basics: version, offline, the storage this page uses (the browser's estimate), licenses
let storage = null, shellVer = "";
function renderInfo() {
  infoRows();
  shellVersion().then(v => { if (v && v !== shellVer) { shellVer = v; infoRows(); } });   // the same as under More → Update
  navigator.storage?.estimate?.().then(e => {     // the storage afterwards (it can take a moment)
    if (e && e.quota) { storage = { u: Math.round(e.usage / 1048576), q: Math.round(e.quota / 1048576) }; infoRows(); }
  }).catch(() => {});
}
function infoRows() {
  const n = v => v.toLocaleString(getLang());
  const rows = [
    [t("info_version"), versionLine({ code: build.code, version: build.version || Scanner?.DATA_VERSION }) || "–"],
    [t("info_offline"), t(aiReady ? "offline_yes" : "offline_after")],
    storage ? [t("info_storage"), t("storage_val", { u: n(storage.u), q: n(storage.q) })] : null,
  ].filter(Boolean).map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`);
  rows.push(`<div><a class="lic" href="#/help/licenses">${esc(t("licenses"))}</a>` +
            `<b class="dim">›</b></div>`);
  $("info").innerHTML = rows.join("");
}

// after "Loading failed" the next tap reloads the page once: then the newest service worker answers for sure
// (an old one could have been the cause, e.g. the one that failed on a full page storage)
let reloadOnRetry = false;
// a reload that healed the start (recog/scanner.js: caches cleared, without the service worker, one thread – or the
// retry above) marks itself for this tab: the start screen says so once, the key alone would look broken
const RESTART_KEY = "bc-scan-restarted";
function restartNote() {
  let why = null;
  try { why = sessionStorage.getItem(RESTART_KEY); sessionStorage.removeItem(RESTART_KEY); } catch (e) { /* none */ }
  if (why) $("start-note").hidden = false;
}

let errText = null;     // () => the shown error, again after a language switch
function showError(text) {
  errText = text;
  const el = $("start-err");
  el.textContent = text();
  el.hidden = false;
}

// one key: "Download" loads the AI (progress in the rows above), then it says "Scan" – the scan screen opens the
// camera by itself. A failed download names its step (err.step of scanner.js) and marks that row "missing".
let aiReady = false;
// the scan start for others on the page (lead 23.11.2026, library's loading card): window.BC_SCAN_STATE "idle" | "loading"
// | "ready" | "failed" from the page's load on, and a "bc-scan-state" event {state, pct, background} on each change
window.BC_SCAN_STATE = "idle";
let scanBg = false;
function scanState(state, extra = {}) {
  window.BC_SCAN_STATE = state;
  try { document.dispatchEvent(new CustomEvent("bc-scan-state", { detail: { state, pct: pct(), background: scanBg, ...extra } })); }
  catch (e) { /* no listener needed */ }
}
// S1 (lead 23.11.2026): the start's steps in ms from opening the scan page – window.BC_SCAN_TIMES {open, camera, ocrSession,
// names: {<lang>}, ocrWarm, loop, firstRead}; a step before the opening (preloaded) is negative. The log has them too.
let openAt = null;
const appMarks = {};
function appMark(k) {
  if (appMarks[k] != null) return;
  appMarks[k] = performance.now();
  Scanner?.mark?.(k);   // its log line (scanner.js keeps the first time; the page's own is the one here)
  scanTimes();
}
function scanTimes() {
  if (openAt == null) return;
  const all = { ...(Scanner?.startMarks?.() || {}), ...appMarks }, out = { open: 0, names: {} };
  for (const [k, t] of Object.entries(all)) {
    if (k.startsWith("names-")) out.names[k.slice(6)] = Math.round(t - openAt);
    else out[k] = Math.round(t - openAt);
  }
  window.BC_SCAN_TIMES = out;
}
let failedStage = "";
let dlState = "idle";
const STEP_STAGE = { runtime: "start", cards: "cards", ocr: "start", model: "start" };

function goButton(state) {     // idle | loading | ready | retry
  dlState = state;
  const b = $("go");
  b.disabled = state === "loading";
  b.dataset.t = { idle: "download", loading: "loading_pct", ready: "scan", retry: "try_again" }[state];
  b.textContent = t(b.dataset.t, { p: pct() });
  barShown();
}

function loadError(e) {
  const step = e && e.step;
  if (e?.missing) { failedStage = ""; return t("err_nogame", { game: Games.activeGame()?.name || "" }); }   // no reset: a game, not the phone
  if (step === "download") {
    // the first stage that didn't finish; the message ends with the HTTP status when the server answered
    failedStage = STAGES.find(s => prog[s].total && prog[s].done < prog[s].total)
               || STAGES.find(s => s !== "ocr" && !prog[s].total) || "model";
    const code = /:\s*(\d{3})\b/.exec(String(e.message || ""));
    return t("err_download", { stage: t("stage_" + failedStage), http: code ? ` (HTTP ${code[1]})` : "" });
  }
  failedStage = STEP_STAGE[step] || "";
  return step && TEXT_HAS("err_" + step) ? t("err_" + step) : t("load_failed");
}
const TEXT_HAS = key => t(key) !== key;

let initPromise = null, initGame = null;
function initScanner({ noFp = false } = {}) {
  if (!initPromise) {
    initGame = Games.activeGame().key;
    initPromise = Promise.all([Games.imagePatterns(), Games.scanManifest(initGame)]).then(([images, manifest]) => Scanner.init({
      game: initGame,
      ...(manifest ? { manifest } : {}),   // Pokémon / Yu-Gi-Oh!: /dl/web's files (files.json has Magic only)
      onProgress(stage, done, total) { prog[stage] = { done, total }; renderSpec(); scanState("loading"); },
      noFp,   // preloading: never the fingerprint ahead
      ...(images ? { images } : {}),   // card images from our mirror when the manifest names it (else SCAN°'s default)
    })).catch(e => { initPromise = null; throw e; });
  }
  return initPromise;
}

async function download({ background = false } = {}) {
  if (aiReady) return true;
  if (dlState === "loading" && initPromise) {   // already on its way (preloading): this caller waits for it, in the open
    scanBg = scanBg && background;
    scanState("loading");   // someone waits in the open now: background false
    try { await initPromise; } catch (e) { /* the running start says what failed */ }
    return aiReady;
  }
  scanBg = background;
  if (reloadOnRetry) {   // the newest service worker answers for sure – the reload says why (RESTART_KEY)
    try { sessionStorage.setItem(RESTART_KEY, "retry"); } catch (e) { /* then without the note */ }
    location.reload();
    return false;
  }
  $("start-note").hidden = true;
  $("start-err").hidden = true;
  failedStage = "";
  goButton("loading");
  try {
    const t0 = performance.now();
    scanState("loading");
    const S = await ensureScanner();
    S.onMark?.(scanTimes);
    await initScanner({ noFp: background });
    if (REPORT) report({ status: "init", ms: Math.round(performance.now() - t0) });
  } catch (e) {
    console.error(e);
    scanState("failed");
    if (background && $("scan").hidden) { goButton("idle"); return false; }   // preloading: the start page says it when used
    reloadOnRetry = true;
    showError(() => loadError(e));
    renderSpec();
    goButton("retry");
    return false;
  }
  aiReady = true;
  scanState("ready");
  // librarys Befund 23.11.: no „SCAN° startet … 79 %“ after ready – the usual status now. 126: drawn also when the stage
  // itself didn't change (phone test 25.11.: reloaded with the „Last log“ panel open, the loop waits – „… 78 %“ stayed)
  if (!$("scan").hidden) { stage("empty"); renderStage(); }
  renderSpec();
  sizeHint();
  renderInfo();
  goButton("ready");
  return true;
}

function onGo() {
  if (aiReady) nav.go("#/scan");
  else download();
}

// the scan screen: the camera comes on by itself, back home turns it off
// SCAN° not started in this visit: after a first scan (STARTED_KEY) it starts here, alongside the camera, from the
// phone's cache; a first visit – or a cache the browser emptied (much to load again) – goes to the download screen,
// where the size and "best over Wi-Fi" stand and the progress shows
async function openScan() {
  const starting = !aiReady;
  if (starting && (!wasStarted() || await bigDownloadAhead())) {
    nav.replace("#/start");
    if (wasStarted()) download();
    return;
  }
  $("start-err").hidden = true;
  if (!window.isSecureContext || !navigator.mediaDevices) { nav.replace("#/start"); showError(() => t("no_https")); return; }
  show("scan");
  if (openAt == null) openAt = performance.now();   // S1: the first opening of the scan page
  const ready = starting ? download() : Promise.resolve(true);
  if (starting) startingStatus();
  try {
    await openCamera();
    appMark("camera");
  } catch (e) {
    console.error(e);
    closeCamera();
    nav.replace("#/start");
    showError(() => t("no_camera"));
    return;
  }
  if (!(await ready)) { closeCamera(); nav.replace("#/start"); return; }   // the start screen says what failed
  if ($("scan").hidden) return;      // left meanwhile
  try { localStorage.setItem(STARTED_KEY, "1"); } catch (e) { /* ignore */ }
  // old versions of the large files can go – in Orbit Core without the price index (legal 20.12.2026: no price fetch in Core)
  store(GLOBAL).get("settings", "orbit").then(r => pricesOn(r), () => false)
    .then(p => navigator.serviceWorker?.controller?.postMessage({ prune: true, prices: p }));
  scanning = true;
  appMark("loop");
  Scanner.flushNames?.();   // S2: the deferred languages now, in slices, while the first card comes
  loop();
  Sess.enrichLater(() => { if (!$("list").hidden) renderList(); renderLast(); },   // the card data, after SCAN° started,
                   () => $("scan").hidden || (!asking && !cardInView));                // in a pause between cards
}
// Vorladen allowed here and now? Magic active, SCAN° complete in the cache, no „save data“, not under 4 GB (where told)
async function preloadOk() {
  if (Games.activeGame().key !== "mtg") return false;
  if (navigator.connection?.saveData) return false;
  if (typeof navigator.deviceMemory === "number" && navigator.deviceMemory < 4) return false;
  return aiStored();
}
let fpOffTimer = null;
const FP_OFF_HIDDEN_MS = 120000;   // the fingerprint model goes after 2 min in the background (lead 23.11.2026)
const wasStarted = () => { try { return localStorage.getItem(STARTED_KEY) === "1" && !Q.has("fresh"); } catch (e) { return false; } };
const startingStatus = () => { if (!$("scan").hidden && !aiReady) $("how").textContent = t("scan_starting", { p: pct() }); };

// what SCAN° would still have to fetch from the network for the active game (not in the phone's cache): more than a
// few MB = the download screen
const START_FILES = ["model", "index", "ocr", "ort-wasm", "meta"];
// the files SCAN° starts the game with: /dl/web's for Pokémon / Yu-Gi-Oh! (absolute paths), else files.json
const startListing = async g => (await Games.scanManifest(g).catch(() => null))?.files || build.files;
// SCAN° lies complete on this phone (every start file in the cache) – not loaded in this visit yet, but no download
async function aiStored() {
  if (aiReady) return true;
  try {
    const c = await caches.open("bc-scan-data");
    const g = Games.activeGame().key, f = await startListing(g);
    if (!Object.keys(f).length) return false;
    for (const n of START_FILES) {
      const e = f[`${g}/${n}`] || f[`common/${n}`] || (g === "mtg" ? f[n] : null);
      if (e?.path && !(await c.match(new URL(e.path, location.href).href))) return false;
    }
    return true;
  } catch (e) { return false; }
}

async function bigDownloadAhead() {
  try {
    const c = await caches.open("bc-scan-data");
    const g = Games.activeGame().key, f = await startListing(g);
    let open = 0;
    for (const n of START_FILES) {
      const e = f[`${g}/${n}`] || f[`common/${n}`] || (g === "mtg" ? f[n] : null);
      if (e?.path && !(await c.match(new URL(e.path, location.href).href))) open += e.size || 0;
    }
    return open > 5 * 1048576;
  } catch (e) { return false; }
}

// ---------- camera ----------
async function openCamera() {
  if (stream) return;
  const t0 = performance.now();
  const wasParked = camParked;
  camParked = false;
  // 128, only for measuring on the phone (lead 25.11.2026: the camera service is the biggest load, ~150 % CPU – is there
  // a camera state that costs less and reads as well?): ?cam=720 asks for 1280×720, ?fps=15 for 15 pictures a second.
  // Without them everything is as before. What really came stands in the debug display's camera line.
  const cam720 = Q.get("cam") === "720", camFps = [10, 15, 24].includes(Number(Q.get("fps"))) ? Number(Q.get("fps")) : 0;
  stream = Q.has("fakecam") ? await fakeCamera() : await navigator.mediaDevices.getUserMedia({
    audio: false,
    video: { facingMode: { ideal: "environment" }, width: { ideal: cam720 ? 1280 : 1920 }, height: { ideal: cam720 ? 720 : 1080 },
             ...(camFps ? { frameRate: { ideal: camFps, max: camFps } } : {}) },
  });
  track = stream.getVideoTracks()[0];
  const v = $("video");
  v.srcObject = stream;
  v.play().catch(() => {});
  // the size arrives with the first frame; the loop waits for it anyway (frameRect), so don't hang here
  await Promise.race([new Promise(r => v.videoWidth ? r() : v.addEventListener("loadedmetadata", r, { once: true })), sleep(2000)]);
  // less than asked (Firefox on Android may give 720p and say nothing): once more with a minimum – kept as it was when not
  if (cam720 || camFps) {   // the measuring switch: no second try for more, and the log says it was asked for
    CamRes.raise.last = `measuring switch${cam720 ? " cam=720" : ""}${camFps ? " fps=" + camFps : ""}`;
    Scanner?.slog?.(`camera: ${CamRes.line(CamRes.info(track, v))}`);
  }
  // no second try with a switch: its applyConstraints names only side and size – the frame rate asked for would be gone
  if (!Q.has("fakecam") && !cam720 && !camFps) {
    const tried = await CamRes.raise(track);
    if (tried) Scanner?.slog?.(`camera: ${CamRes.line(CamRes.info(track, v))}`);   // the copied debug text has it anyway
  }
  const caps = track.getCapabilities ? track.getCapabilities() : {};
  $("torch").hidden = !caps.torch;
  layout();
  try { wakeLock = await navigator.wakeLock?.request("screen"); } catch (e) { /* not offered */ }
  v.removeAttribute("poster");   // the still picture of a parked camera: the live picture is there again
  if (wasParked) Scanner?.slog?.(`camera: back after the pause, ${Math.round(performance.now() - t0)} ms`);
  if (paused) armPauseCam();     // opened while paused (came back from the background, the scan page opened again)
}

// ---------- 127 (lead 25.11.2026, phone: "Pause" stopped SCAN° but the camera ran on – camera service ~166 % CPU, 43 °C):
// after PAUSE_CAM_MS of Pause the camera is released, the way it already goes when the page is hidden. The last picture
// stays as a still (the video's poster – never a black frame); "Resume" opens the camera again and the loop starts.
// The torch goes with the camera, its key shows it. A question standing meanwhile stays as it is (asking is not touched).
const PAUSE_CAM_MS = Hooks.ON && Q.has("pausecam") ? Number(Q.get("pausecam")) || 20000 : 20000;   // ?pausecam=<ms>: tests, localhost only
let camParked = false, pauseCamTimer = null;
function armPauseCam() {
  clearTimeout(pauseCamTimer);
  pauseCamTimer = setTimeout(parkCamera, PAUSE_CAM_MS);
}
// the picture on the screen now as the video's poster (shown while the video has no stream)
function keepStill() {
  const v = $("video");
  if (!v.videoWidth) return;
  try {
    const c = document.createElement("canvas");
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext("2d").drawImage(v, 0, 0);
    v.poster = c.toDataURL("image/jpeg", 0.8);
  } catch (e) { /* no still: the frame's own dark background */ }
}
function parkCamera() {
  pauseCamTimer = null;
  if (!paused || !stream) return;
  keepStill();
  closeCamera();
  camParked = true;
  Scanner?.slog?.(`camera: released after ${Math.round(PAUSE_CAM_MS / 1000)} s of pause`);
}
async function unparkCamera() {
  if (!camParked || document.hidden || $("scan").hidden && $("list").hidden) return;
  try { await openCamera(); scanning = true; loop(); }
  catch (e) { console.error(e); closeCamera(); nav.replace("#/start"); showError(() => t("no_camera")); }
}

// test page only: a table with a card as the "camera" (portrait 1080×1920, card slightly turned, ~70 % of the
// width). ?fakecam=<image url> puts that card image there, ?fakecam=none an empty table, otherwise a drawn stand-in.
async function fakeCamera() {
  const c = Object.assign(document.createElement("canvas"), { width: 1080, height: 1920 });
  const g = c.getContext("2d");
  const src = Q.get("fakecam");
  let img = null;
  if (src && src !== "none") {    // first frame = card
    img = new Image(); img.crossOrigin = "anonymous"; img.src = src; await img.decode().catch(() => {});
  }
  const draw = () => {
    const grad = g.createRadialGradient(430, 860, 50, 540, 960, 1300);
    grad.addColorStop(0, "#3a3836"); grad.addColorStop(1, "#141413");
    g.fillStyle = grad; g.fillRect(0, 0, 1080, 1920);
    // the ticket tours: a phone screen with a trade ticket held into the picture (window.BC_FAKE_IMG, an image)
    const ph = Hooks.fake("BC_FAKE_IMG");
    if (ph && ph.naturalWidth) {
      const pw = 760, k = (pw - 40) / ph.naturalWidth, phh = ph.naturalHeight * k + 40;
      g.save(); g.translate(540, 930); g.rotate(0.05);
      g.fillStyle = "#0b0b0c"; g.fillRect(-pw / 2 - 18, -phh / 2 - 60, pw + 36, phh + 120);
      g.drawImage(ph, -pw / 2 + 20, -phh / 2 + 20, pw - 40, phh - 40);
      g.restore();
      return;
    }
    // the card where a person puts it: on the frame (BC_FRAME, once the page has laid it out), barely turned
    // ?tilt: beside the frame and clearly turned (the outline of the found card, not the frame)
    const f = window.BC_FRAME, tilt = Q.has("tilt");
    const w = (f ? f.w * 1080 : 740) * (tilt ? 0.92 : 1), h = w * 88 / 63;
    const cx = (f ? (f.x + f.w / 2) * 1080 : 540) + (tilt ? 90 : 0), cy = (f ? (f.y + f.h / 2) * 1920 : 900) + (tilt ? 70 : 0);
    const rot = tilt ? 0.16 : -0.012;
    window.BC_CARD = { cx, cy, w, h, rot };     // where the card lies, in video pixels (the stub's quad)
    g.save();
    g.translate(cx, cy);
    g.rotate(rot);
    if (img && img.complete && img.naturalWidth) g.drawImage(img, -w / 2, -h / 2, w, h);
    else if (src !== "none") {
      g.fillStyle = "#1b1b1c"; g.fillRect(-w / 2, -h / 2, w, h);
      const k = h / 1033;    // the stand-in's parts are laid out for a 740 × 1033 card
      const part = (y, hh, col) => { g.fillStyle = col; g.fillRect(-w / 2 + 34 * k, -h / 2 + y * k, w - 68 * k, hh * k); };
      part(34, 56, "#6d6a63"); part(106, 400, "#4f5f66"); part(520, 46, "#5c5a55"); part(580, 300, "#77736a"); part(900, 28, "#55524c");
    }
    g.restore();
  };
  draw();
  setInterval(draw, 200);    // a live picture: the stream needs new frames
  return c.captureStream(5);
}

function closeCamera() {
  scanning = false;
  if (stream) stream.getTracks().forEach(tr => tr.stop());
  stream = track = null;
  $("video").srcObject = null;
  $("torch").classList.remove("on");   // 127: the light went with the camera
  wakeLock?.release?.().catch(() => {});
  wakeLock = null;
}

async function toggleTorch() {
  if (!track) return;
  const on = !$("torch").classList.contains("on");
  try {
    await track.applyConstraints({ advanced: [{ torch: on }] });
    $("torch").classList.toggle("on", on);
  } catch (e) { $("torch").hidden = true; }
}

// ---------- the card frame (never drawn – the part read when no card edge is found): 70 % of the width, 63:88,
// centred between the top keys and the status bar ----------
function layout() {
  const W = innerWidth, H = innerHeight;
  const topEnd = document.querySelector(".top").getBoundingClientRect().bottom;
  const botStart = $("status").getBoundingClientRect().top;   // the status bar sits on top of the bottom panel
  let w = 0.7 * W, h = w * 88 / 63;
  const room = botStart - topEnd - 90;           // 30 above, the "+1 · counted" chip below (12 + 40 + 8: never under the bar)
  // an open panel (scanpanel.js) took the room: the frame steps aside until it closes (the camera keeps running)
  const tight = room < 140;   // (the same place as before the bar: room counts 30 px more for the chip now)
  $("frame").classList.toggle("away", tight);
  $("chip").classList.toggle("away", tight);
  // a tall question (scanpanel.js) pushes the bottom panel up: the bar would reach under the top keys – it steps aside
  $("status").classList.toggle("away", botStart < topEnd + 8);
  if (h > room) { h = Math.max(120, room); w = h * 63 / 88; }
  const x = (W - w) / 2, y = topEnd + 30 + Math.max(0, (room - h) / 2);
  Object.assign($("frame").style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
  $("chip").style.top = `${y + h + 12}px`;
  frameRect();    // BC_FRAME right away (the test camera lays its card on it)
}

// frame on screen -> rectangle in video pixels (the video fills the screen with object-fit: cover)
function frameRect() {
  const v = $("video");
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw || !vh) return null;
  const box = v.getBoundingClientRect();
  const s = Math.max(box.width / vw, box.height / vh);          // cover
  const ox = (box.width - vw * s) / 2, oy = (box.height - vh * s) / 2;
  const f = $("frame").getBoundingClientRect();
  const x = (f.left - box.left - ox) / s, y = (f.top - box.top - oy) / s;
  const r = { x: Math.round(x), y: Math.round(y), w: Math.round(f.width / s), h: Math.round(f.height / s) };
  window.BC_FRAME = { x: r.x / vw, y: r.y / vh, w: r.w / vw, h: r.h / vh };   // as a fraction of the video
  return r;
}

// ---------- the found card: r.quad of scanner.js (video pixels, TL TR BR BL as the card stands) on the screen ----------
// drawn over the video (object-fit: cover like frameRect), the card's top edge a little stronger; without a new quad
// it fades after QUAD_KEEP_MS. It is all that's drawn over the camera (the frame itself is never shown).
const QUAD_KEEP_MS = 400;
function drawQuad(q, now = false) {
  const svg = $("quad");
  if (!q || q.length !== 4) {
    clearTimeout(drawQuad.tm);
    const off = () => svg.classList.add("off");
    if (now) off(); else drawQuad.tm = setTimeout(off, QUAD_KEEP_MS);
    return;
  }
  const v = $("video");
  const vw = v.videoWidth, vh = v.videoHeight;
  if (!vw || !vh) return;
  const box = v.getBoundingClientRect();
  const s = Math.max(box.width / vw, box.height / vh);
  const ox = box.left + (box.width - vw * s) / 2, oy = box.top + (box.height - vh * s) / 2;
  const pts = q.map(([x, y]) => `${(ox + x * s).toFixed(1)},${(oy + y * s).toFixed(1)}`);
  svg.setAttribute("viewBox", `0 0 ${innerWidth} ${innerHeight}`);
  $("quad-p").setAttribute("points", pts.join(" "));
  $("quad-top").setAttribute("points", pts.slice(0, 2).join(" "));
  clearTimeout(drawQuad.tm);
  drawQuad.tm = setTimeout(() => drawQuad(null, true), QUAD_KEEP_MS * 2);   // no answer for a while: gone
  svg.classList.remove("off");
}

// ---------- scan loop ----------
let loopId = 0;
let cardInView = false;   // the last scan saw a card (then nothing else heavy may run – enrichLater waits)
async function loop() {
  const me = ++loopId;    // only the newest loop runs (coming back from the background starts a new one)
  while (scanning && me === loopId) {
    if (ticketOn && !paused && !document.hidden && !$("scan").hidden) { await ticketStep(); continue; }
    if (asking || paused || document.hidden || $("scan").hidden) { await sleep(150); continue; }
    const rect = frameRect();
    if (!rect) { await sleep(100); continue; }
    let r;
    const t0 = performance.now();
    try {
      Scanner.setFocus?.(focusCodes(Sess.figures()?.info));   // "Only these sets" (recognizer.focus_sets) – cached per choice
      r = await Scanner.scan($("video"), rect, { onStage: s => {
        if (me !== loopId) return;
        if (s.quad) { drawQuad(s.quad); cardInView = true; }
        stage(s.code);
      } });
    } catch (e) { console.error(e); await sleep(300); continue; }
    if (!scanning || me !== loopId) break;
    if (paused) continue;   // paused while it looked: this result doesn't count
    if (REPORT) report({ status: r.status, code: r.code, sim: r.sim, ms: Math.round(performance.now() - t0),
                                   top: r.entry ? `${r.entry.name} ${r.entry.set} ${r.entry.number}` : undefined,
                                   cands: (r.cands || []).map(c => `${c.name} ${c.set} ${c.number}`), timing: r.timing, read: r.read });
    drawQuad(r.quad);
    cardInView = !!r.quad;
    status(r);
    note(r);
    if (r.status === "ok" && r.entry) {
      // SCAN° counted a card itself: a question still standing belongs to another card – it goes without counting
      // anything (125: a tap on one of its tiles counted a second, wrong card)
      if (Panel.panelMode() === "print") Panel.close(true);
      const prev = reloadNote && newestCard();
      logCount(r.entry, r.code);
      counted(r.entry, null, true);
      // SCAN°'s first own count after the start: the same card as before a reload? (then a note with "Undo")
      if (reloadNote) { const now = newestCard(); if (reloadNote.first(prev, now)) sameAfterReload(now.added); reloadNote = null; }
    }
    else if (r.status === "ask" && r.cands && r.cands.length) Panel.askPrint(r.cands, r.read?.name || "", r.loupe || null);
    if (Q.has("once") && (r.status === "ok" || r.status === "ask")) break;   // test: stand still after the decision
    const spent = performance.now() - t0;
    // leave the phone some air; a settled card lying there only needs ~4 checks per second (until it's taken away) –
    // and while nothing changes at all only one (126: Scanner.pauseAfter, resting rounds)
    await sleep(Math.max(0, (Scanner.pauseAfter?.(r) ?? (r.code === "counted" ? 250 : 60)) - spent));
  }
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- the ticket mode ("New log" → Trade ticket → "Scan trade ticket", the desktop's start_ticket): the camera
// looks for a trade ticket instead of cards. Each picture -> grey values -> logic/ticketphoto.decodePhoto (the desktop's
// decode_photo); the next try only after the last one is done. A ticket -> trade-ticket.receiveTicket like an imported
// image: an offer opens Orbit's "Trade offers", a closing ticket is booked right in the panel (trade-book.js), a message
// (not yours, other game, booked before) stays as a line and it keeps looking. Cancel or leaving the page ends it –
// SCAN° goes on as before. "Load image …" stays beside it. ----------
let ticketOn = false, tkMods = null, tkPanel = null, tkBadAt = 0, tkWorker = null, tkSeq = 0;
const tkTimes = [];          // ms per try (debug, ?fresh tours)
// the picture's long side at most this (px): the size the desktop's synthetic bench uses – smaller loses tickets
// (labs/ticket-synth 05.11.: 1280 → 45 of 63, ¾ → 42, ½ → 38, 0 wrong each); a phone's 1920 × 1080 comes down to it
const TK_MAX = 1280;
// decodePhoto in a worker (logic/ticketworker.js): the page stays responsive; without workers on the main thread
function tkDecode(gray) {
  try { tkWorker ||= new Worker(new URL("./logic/ticketworker.js", import.meta.url), { type: "module" }); }
  catch (e) { tkWorker = false; }
  if (!tkWorker) return tkMods.TP.decodePhoto(gray);
  const id = ++tkSeq;
  return new Promise(ok => {
    const on = e => { if (e.data.id !== id) return; tkWorker.removeEventListener("message", on); ok(e.data.tk); };
    tkWorker.addEventListener("message", on);
    tkWorker.postMessage({ id, ...gray }, [gray.data.buffer]);
  });
}
async function startTicket() {
  const [TP, TT, TB, txt] = await Promise.all([import("./logic/ticketphoto.js"), import("./pages/trade-ticket.js"),
                                               import("./pages/trade-book.js"), import("./i18n/trade.js")]);
  addTexts(txt.default);   // Orbit's texts (the booking, "not yours" …) – the shell loads them only with the Orbit page
  const c = ctx();
  TT.initTicket(c); TB.initBook(c);
  await Games.cardsApi.ready;   // the booking names the cards from the card data ("1× Sol Ring · C21 #263")
  tkMods = { TP, TT, TB };
  Scanner?.forget?.();
  drawQuad(null, true);
  tkPanel = Panel.ticketScan(stopTicket);
  ticketOn = true;
  stage("ticket");
}
function stopTicket() {
  if (!ticketOn && !tkPanel) return;
  ticketOn = false; tkPanel = null;
  Scanner?.forget?.();
  stage("empty");
}
function endTicket() { if (tkPanel) Panel.close(true); stopTicket(); }
async function ticketStep() {
  const v = $("video");
  if (!v.videoWidth || performance.now() - tkBadAt < 1500) { await sleep(100); return; }
  const k = Math.min(1, TK_MAX / Math.max(v.videoWidth, v.videoHeight));
  const w = Math.round(v.videoWidth * k), h = Math.round(v.videoHeight * k);
  const cv = ticketStep.cv ||= document.createElement("canvas");
  cv.width = w; cv.height = h;
  const g = cv.getContext("2d", { willReadFrequently: true });
  const t0 = performance.now();
  g.drawImage(v, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, data = new Uint8Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);   // as trade-ticket.grayOf
  let tk = null;
  try { tk = await tkDecode({ width: w, height: h, data }); } catch (e) { console.warn("ticket:", e); }
  const ms = performance.now() - t0;
  tkTimes.push(Math.round(ms));
  if (tkTimes.length > 50) tkTimes.shift();
  if (Q.has("fresh")) window.__tkTimes = { times: [...tkTimes], size: [w, h], worker: !!tkWorker };
  if (!ticketOn) return;
  if (!tk) { await sleep(16); return; }
  const r = await tkMods.TT.receiveTicket(tk);
  if (!ticketOn) return;
  if (r.offers) {
    endTicket();
    (await import("./pages/trade.js")).openOffers();
    nav.go("#/orbit");   // trade offers live on the Orbit page now (29.11.2026)
    return;
  }
  const el = tkPanel;
  if (r.book) {   // found: stop looking, the booking in the panel
    ticketOn = false;
    stage("empty");
    const box = el.querySelector("[data-tkbook]");
    el.querySelector("[data-tkmsg]").textContent = "";
    el.querySelector(".pkeys")?.setAttribute("hidden", "");   // the booking has its own Cancel / Book trade
    const draw = async () => {
      box.innerHTML = await tkMods.TB.bookingHtml(r.book);
      tkMods.TB.wireBooking(box, r.book, draw, () => { endTicket(); renderLast(); });   // booked or cancelled: back to SCAN°
      requestAnimationFrame(() => layout());
    };
    await draw();
    return;
  }
  el.querySelector("[data-tkmsg]").textContent = r.msg || "";   // not yours / other game / booked before: it keeps looking
  tkBadAt = performance.now();
}

// test only (?report): every result to the local test server (dev: coop_server.py writes them down)
function report(o) {
  if (!REPORT) return;
  fetch("./__log", { method: "POST", body: JSON.stringify({ t: Math.round(performance.now()), page: Q.get("fresh"), ...o }) })
    .catch(() => {});
}

// ---------- the status bar (logic/stagebar.js): the desktop's status tile – its steps, calmed like there (a stage
// shows after 0.3 s and stays 0.6 s, so "hold still" no longer flickers in from the 2nd refused frame) ----------
const stager = new Stager();
let rawStage = "";
let previewName = "";   // the name the lines read while the card is still being checked (stagebar previewOf)
const now = () => performance.now() / 1000;
function stage(code) {
  if (!code || paused && code !== "paused") return;
  if (ticketOn && code !== "ticket") return;   // a card scan still running when the ticket mode began says nothing   // a scan still running when Pause was tapped says nothing more
  if (code === "found") { if (stager.found(now())) renderStage(); return; }
  rawStage = code;
  if (stager.feed(code, now())) renderStage();
}
setInterval(() => { if (!$("scan").hidden && stager.tick(now())) renderStage(); }, 150);   // the desktop's 150 ms tick

// the chain's columns: every word long, else every word short, else only the segments (never one word cut alone) –
// a word only counts as fitting with STEP_GAP px to spare, so two never touch (lead 05.11.: Pro Max de)
const STEP_GAP = 5;
function buildChain() {
  const el = $("chain");
  el.innerHTML = STEPS.map(() => `<span class="st"><b></b><i></i></span>`).join("");
  fitChain();
}
function fitChain() {
  const el = $("chain");
  const bs = [...el.querySelectorAll("b")];
  if (!bs.length || $("scan").hidden) return;
  for (const list of [STEPS, STEPS_SHORT, null]) {
    bs.forEach((b, i) => { b.innerHTML = list ? `<span>${esc(tr(list[i]).toUpperCase())}</span>` : ""; });
    if (!list || bs.every(b => b.firstChild.offsetWidth <= b.clientWidth - STEP_GAP)) break;
  }
}
function renderStage() {
  const v = stager.view();
  const el = $("chain");
  if (!el.firstChild) buildChain();
  el.classList.toggle("off", v.step < 0);
  [...el.children].forEach((c, i) => { c.className = "st " + v.steps[i]; });
  $("lamp").className = "lamp" + (v.code === "counted" ? " on" : v.code === "paused" ? " off" : v.step >= 0 ? " busy" : "");
  const [kind, key] = v.text;
  setHow(previewName && previewAt(v) ? t("scan_checking", { name: previewName }) : kind === "tr" ? tr(key) : t(key));
}
// the text changes by fading (opacity only) – nothing else moves
function setHow(text) {
  const how = $("how");
  if (how.textContent === text && !how.classList.contains("fade")) return;
  clearTimeout(setHow.tm);
  how.classList.add("fade");
  setHow.tm = setTimeout(() => { how.textContent = text; how.classList.remove("fade"); }, 120);
}

// ---------- debug display: tap the status line. Numbers the user reads out to us: isolated/threads/backend from
// Scanner.diag(), mean ms per stage over the last 10 scans that ran it (r.timing), scans and model runs per second.
// A tap on the panel copies it as text. ----------
const DIAG_KEY = "bc-scan-debug";
const DIAG_N = 10;
const STAGE_ORDER = ["gate", "crop", "ocr", "ocr-runs", "ocr-name", "ocr-line", "ocr-rec", "model", "search", "download", "compare"];   // ocr-*: P8
const lastTimings = [];   // [{...r.timing, ms, at}] newest last
let diagOpen = Q.has("debug");
try { diagOpen = diagOpen || localStorage.getItem(DIAG_KEY) === "1"; } catch (e) { /* ignore */ }

const stageTimes = new Map();   // stage -> its last 10 values (a settled card runs only the gate for minutes)
let lastRead = null;      // r.read of scanner.js: what the lines said {name, num, set, …}
function note(r) {
  if (r.read) lastRead = r.read;
  lastTimings.push({ ms: r.ms, runs: r.timing?.runs ?? 0, at: performance.now() });
  if (lastTimings.length > 20) lastTimings.shift();
  for (const [k, v] of Object.entries(r.timing || {})) {
    if (k === "runs" || typeof v !== "number") continue;
    const a = stageTimes.get(k) || [];
    a.push(v);
    if (a.length > DIAG_N) a.shift();
    stageTimes.set(k, a);
  }
  if (diagOpen) renderDiag();
}

// 128: the measuring switches in the address that are in effect (the debug display and its copied text name them)
const MEASURE = ["reread", "cam", "fps", "rest", "ocrmaxw", "ocrminw", "nofp", "onegrab"];
const measureLine = () => MEASURE.filter(k => Q.has(k)).map(k => `${k}=${Q.get(k)}`).join(" ");

function diagData() {
  const d = Scanner?.diag?.() || {};
  const recent = lastTimings.slice(-DIAG_N);
  // per stage the last 10 scans that ran it; total and runs/scan over the last 10 scans
  const avg = v => v && v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  const extra = [...stageTimes.keys()].filter(k => !STAGE_ORDER.includes(k));
  const stages = [...STAGE_ORDER, ...extra].map(k => [k, avg(stageTimes.get(k))]).filter(([k, v]) => v != null || k === "ocr");
  const span = lastTimings.length > 1 ? (lastTimings.at(-1).at - lastTimings[Math.max(0, lastTimings.length - 20)].at) / 1000 : 0;
  const scansPerSec = span ? (Math.min(20, lastTimings.length) - 1) / span : 0;
  const last = k => avg(recent.map(x => x[k] ?? 0));
  return { d, stages, total: last("ms"), runs: last("runs"), scansPerSec, n: recent.length };
}

const fmt = v => v == null ? "–" : v >= 100 ? String(Math.round(v)) : v.toFixed(1);

function renderDiag() {
  const { d, stages, total, runs, scansPerSec, n } = diagData();
  const yes = d.isolated == null ? "?" : t(d.isolated ? "yes" : "no");
  const head = [`${t("diag_isolated")} ${yes}`, `${d.threads ?? "?"} ${t("diag_threads")}`, d.backend || "?",
                d.cores ? `${d.cores} ${t("diag_cores")}` : "",
                d.storage ? t("diag_storage", { u: d.storage.usage, q: d.storage.quota }) : "",
                d.noServiceWorker ? t("diag_nosw") : "",
                measureLine() ? `? ${measureLine()}` : ""].filter(Boolean);
  const cam = track ? CamRes.line(CamRes.info(track, $("video")), { asked: t("diag_asked"), second: t("diag_try2") }) : "";
  // P8: the fingerprint model – loaded when, how long it took (the line reader alone doesn't need it)
  const fp = d.nofp ? t("diag_fp_nofp") : d.fp ? (d.fp.state === "ready" ? t("diag_fp_ready", { s: (d.fp.ms / 1000).toFixed(1) })
                   : d.fp.state === "loading" ? t("diag_fp_loading") : t("diag_fp_failed")) : t("diag_fp_off");
  $("diag").innerHTML =
    `<div class="hd">${head.map(esc).join(" · ")}</div>` +
    `<div class="rates"><span>${esc(t("diag_scans"))} <b>${fmt(scansPerSec)}</b></span>` +
    `<span>${esc(t("diag_runs"))} <b>${fmt(d.runsPerSec)}</b></span>` +
    `<span>${esc(t("diag_runs_scan"))} <b>${fmt(runs)}</b></span></div>` +
    `<div class="st">${stages.map(([k, v]) => `<div><span>${esc(k)}</span><b>${fmt(v)}</b></div>`).join("")}` +
    `<div class="sum"><span>${esc(t("diag_total"))}</span><b>${fmt(total)}</b></div></div>` +
    `<div class="rd"><span>${esc(t("diag_read"))}</span> <b>${esc(readLine())}</b></div>` +
    (cam ? `<div class="rd cam"><span>${esc(t("diag_camera"))}</span> <b>${esc(cam)}</b></div>` : "") +
    `<div class="rd cam"><span>${esc(t("diag_model"))}</span> <b>${esc(fp)}</b>` +
    (d.unlogged ? ` · ${esc(t("diag_unlogged", { n: d.unlogged }))}` : "") + `</div>` +
    // 145: the WebGPU measuring switch – where the line reader runs, the steps, a freeze of the last start (not translated: a measuring line)
    (Scanner?.gpuShown?.() ? `<div class="rd cam"><span>gpu</span> <b>${esc(Scanner.gpuLine())}</b></div>` : "") +
    // the last lines of scanner.js's start log (diag().log; the copy has all of them)
    ((d.log || []).length ? `<div class="lg">${d.log.slice(-4).map(l => `<div>${esc(l)}</div>`).join("")}</div>` : "") +
    // the thread count to start with (applies after the reload) – the one in effect stands in the head line
    `<div class="rd thr"><span>${esc(t("diag_threads_pick"))}</span> ` +
    ThreadPick.CHOICES.map(v => `<button type="button" data-thr="${v}" class="${ThreadPick.picked() === v ? "on" : ""}">${esc(v === "auto" ? t("diag_auto") : v)}</button>`).join("") +
    `</div>` +
    `<div class="ft">${esc(t("diag_foot", { n }))}</div>`;
}

// "Oko, the Ringleader · 305 · OTJ" – what the last read lines said (– for a part not read)
function readLine() {
  if (!lastRead) return "–";
  return [lastRead.name, lastRead.num, (lastRead.set || "").toUpperCase(), (lastRead.lang || "").toUpperCase()].map(x => x || "–").join(" · ");
}

function diagText() {
  const { d, stages, total, runs, scansPerSec } = diagData();
  return [`isolated ${d.isolated} · threads ${d.threads} · ${d.backend} · cores ${d.cores} · ${navigator.userAgent}`,
          `storage ${d.storage ? `${d.storage.usage}/${d.storage.quota} MB persisted ${d.storage.persisted}` : "?"} · service worker ${d.noServiceWorker ? "off (nosw)" : "on"}`,
          `scans/s ${fmt(scansPerSec)} · runs/s ${fmt(d.runsPerSec)} · runs/scan ${fmt(runs)}`,
          `ms (mean of ${DIAG_N}): ` + stages.map(([k, v]) => `${k} ${fmt(v)}`).join(" · ") + ` · total ${fmt(total)}`,
          `read: ${lastRead ? JSON.stringify(lastRead) : "–"}`,
          `camera: ${track ? CamRes.line(CamRes.info(track, $("video"))) || "?" : "off"}`,
          `measuring switches: ${measureLine() || "none"}`,
          `start times (ms from opening the scan page): ${window.BC_SCAN_TIMES ? JSON.stringify(window.BC_SCAN_TIMES) : "–"} · state ${window.BC_SCAN_STATE} · loadcard: ${loadCardLine()}`,
          // M1 (lead 23.11.2026): the last recognizer runs – part · model input W×48 · ms · text
          `gpu: ${Scanner?.gpuLine?.() || "–"}`,
          `ocr runs (last ${(Scanner?.ocrRuns?.() || []).length}): ` + (Scanner?.ocrRuns?.() || []).map(r => `${r.part} ${r.W}×48 ${r.ms}ms „${r.txt}“`).join(" | "),
          `fingerprint: ${d.nofp ? "OFF by ?nofp=1 (no model, no image match)" : d.fp ? `${d.fp.state}${d.fp.state === "ready" ? ` after ${Math.round(d.fp.ms)} ms` : ""} (${d.fp.why})` : "not loaded"}` +
            ` · rounds not logged since the last log line: ${d.unlogged ?? "?"}`,
          ...(d.log || []).map(l => `log: ${l}`)].join("\n");
}

function toggleDiag() {
  diagOpen = !diagOpen;
  try { localStorage.setItem(DIAG_KEY, diagOpen ? "1" : "0"); } catch (e) { /* ignore */ }
  $("diag").hidden = !diagOpen;
  if (diagOpen) renderDiag();
}

async function copyDiag() {
  try { await navigator.clipboard.writeText(diagText()); toast(t("copied")); } catch (e) { /* nothing more to try */ }
}

function status(r) {
  if (paused) { previewName = ""; return pausedStatus(); }
  const name = previewOf(r, previewName);
  stage(codeOf(r, rawStage));
  if (name !== previewName) { previewName = name; renderStage(); }   // the name comes and goes within a stage
  $("ms").textContent = diagOpen && r.ms != null ? `${Math.round(r.ms)} ms` : "";   // timings: debug only (lead)
}

// ---------- Pause / Resume (scan_ctl.toggle_pause / set_paused) ----------
// paused: the card lying there is forgotten (session.on_empty) – what lies there after Resume is a new card, as on the
// desktop
function setPaused(on) {
  paused = on;
  const b = $("pause");
  b.classList.toggle("on", on);
  b.setAttribute("aria-pressed", String(on));
  b.setAttribute("aria-label", on ? tr("Resume") : t("pause"));
  b.title = on ? tr("Resume scanning (Space)") : tr("Pause scanning (Space)");
  if (on) {
    Scanner?.forget?.();
    drawQuad(null, true);
    cardInView = false;
    pausedStatus();
    if (stream) armPauseCam();   // 127: the camera goes after PAUSE_CAM_MS of pause
  } else {
    clearTimeout(pauseCamTimer); pauseCamTimer = null;
    stage("empty");
    unparkCamera();              // 127: released meanwhile – it comes back
  }
}
function pausedStatus() {
  stage("paused");
  $("ms").textContent = "";
}

// ---------- counting ----------
// into the session (one entry per copy); the list shows one row per print AND language (a Japanese Oko is not the
// English one)
const foreign = lang => lang && lang !== "en";   // only those get a language mark

// how: {finish} chosen in the print question. An unclear language (logic/scanlang.js) asks right after – the card is
// counted already (in the default language for now), the question only settles its language
// auto: counted by SCAN° (not by hand) – only those make a sound, like the desktop's scan sounds
// 125: every count in the start log (the copied debug text) – card, set, number and the way it came
// (line | fingerprint | image = SCAN° itself, question, search)
const logCount = (entry, way) => Scanner?.slog?.(`count: ${entry.name} · ${(entry.set || "").toUpperCase()} · ${entry.number} · ${way || "?"}`);
function counted(entry, how = null, auto = false) {
  const r = Sess.count(entry, how);
  // the desktop's hit (Settings → "Hit from", euros): a longer, brighter glow; the sound by price (scansound.kindFor)
  const price = priced ? Sess.entryOf(r.added)?.price ?? null : null;
  feedback(Sound.kindFor(price, prefs.hit) !== "tick");
  // a wish card (0.9.9): only a card that is really counted asks the wish lists; its sound „wish“ goes before all
  // others (the check is local and quick – the sound waits for it); the level from the key „Ton“ (0 = off)
  const e = Sess.entryOf(r.added);
  WB.check(r.added, e).then(wish => { if (auto) Sound.play(Sound.kindFor(price, prefs.hit, wish), Sound.levelOf(prefs)); })
    .catch(() => {});
  renderLast();
  if (r.ask) Panel.askLang(r.added, r.ask);
}

// the card that lay there before a reload, counted once more (logic/reloadnote.js; lead 25.11.2026: the list outlives the
// reload, the scanner's memory doesn't): counted like any card, with a note – "Undo" takes this one copy out again. The
// scanner keeps it as counted (no forget), or it would come right back
let reloadNote = null;
const newestCard = () => Sess.session()?.cardsView()[0] || null;
function sameAfterReload(added) {
  toast(t("same_reload"), { label: t("p_undo"), run: () => {
    if (Panel.panelMode() === "lang") Panel.close(true);   // its language question goes with it
    const tok = Sess.remove(added);
    if (!tok) return;
    WB.cardRemoved(added);
    renderLast();
  } });
}

// „Ton“ (0.9.9): the key shows the level (0 = struck through); a tap grows it into a vertical slider 0–10 right below
// it (no window – lead 14.11.), a tap on the key again folds it; each step plays the tick at the new level
function soundKey() {
  const key = $("sound-key"), col = $("sound-col"), r = $("sound-r");
  const show = () => {
    const v = Sound.levelOf(prefs); $("sound-n").textContent = String(v); $("sound").classList.toggle("off", v === 0); r.value = String(v);
    key.setAttribute("aria-label", t("wh_sound")); $("sound-off").textContent = t("wh_off");   // the texts come with wishbar's init
  };
  key.addEventListener("click", () => {
    col.hidden = !col.hidden;
    key.setAttribute("aria-expanded", String(!col.hidden));
    $("sound").classList.toggle("open", !col.hidden);
    show();
  });
  r.addEventListener("input", () => { Sound.setLevel(r.value); show(); Sound.play("tick", Sound.levelOf(prefs)); });
  show();
}

function feedback(isHit = false) {
  for (const f of [$("frame"), $("quad")]) {
    f.classList.add("hit");
    setTimeout(() => f.classList.remove("hit"), 60);
    if (isHit) { f.classList.add("bighit"); clearTimeout(f.bigTm); f.bigTm = setTimeout(() => f.classList.remove("bighit"), 1400); }
  }
  const chip = $("chip");
  chip.textContent = t("counted");
  chip.hidden = false;
  clearTimeout(feedback.tm);
  feedback.tm = setTimeout(() => { chip.hidden = true; }, 1100);
  navigator.vibrate?.(30);
}

function renderTop() {
  const el = $("tophit");
  const was = el.hidden;
  el.hidden = !priced;   // no prices (Orbit Core): no biggest hit – then never, so the frame never moves
  if (!priced) return;
  const e = Sess.figures()?.hit;
  el.classList.toggle("empty", !e);
  const key = e ? `${e.id}:${e.added}` : "";
  if (key && key !== renderTop.key && renderTop.key !== undefined && !was) {   // a new biggest hit: the glow (not on first paint)
    el.classList.remove("new"); void el.offsetWidth; el.classList.add("new");
  }
  renderTop.key = key;
  el.dataset.added = e ? String(e.added) : "";
  $("tophit-name").textContent = e ? e.name : t("nothing_yet");
  $("tophit-price").textContent = e ? eur(e.price) : "";
  setThumb($("tophit-img"), e ? e.img : "");
  if (was && !el.hidden && !$("scan").hidden) layout();   // its place came (prices on): the frame takes the rest once
}

function renderLast() {
  renderTop();
  const n = total();
  $("count").textContent = n;
  $("count-lb").textContent = t(n === 1 ? "card" : "cards");
  $("undo").disabled = !n;
  $("end-log").disabled = !n;
  const f = Sess.figures();
  // the log's value under the count; opening boosters: the current pack and its value
  const planned = f?.info?.packs_planned ? ` / ${f.info.packs_planned}` : "";   // "Pack 3 / 10" (ScanTiles: Packs  n / planned)
  $("count-val").textContent = !f || !n ? "" : f.packsShown ? `${t("p_pack", { n: f.pack + planned })}${priced ? " · " + eur(f.packTotal) : ""}` : cash(f.total);
  const last = Sess.session()?.cardsView()[0];
  const meta = document.querySelector("#last .meta");
  lastAdded = last ? last.added : null;
  const fin = $("last-fin");
  if (!last) {
    meta.classList.add("empty");
    $("last-name").textContent = t("nothing_yet");
    $("last-sub").textContent = t("session", { n: 0 });
    setThumb($("last-img"), "");
    fin.hidden = true;
    return;
  }
  meta.classList.remove("empty");
  $("last-name").textContent = last.name;
  $("last-sub").innerHTML = subLine(last) + (last.price != null && priced ? ` · ${esc(eur(last.price))}` : "");
  setThumb($("last-img"), last.img);
  // the finish, one tap to the next (the desktop's F): only where the print has more than one
  const F = Sess.finishes();
  fin.hidden = F.options(last).length < 2;
  fin.textContent = F.short(last);
  fin.classList.toggle("on", !!F.option(last).foil);
}
let lastAdded = null;

const subLine = e => `<b>${esc((e.set || "").toUpperCase())}</b> · ${esc(e.number)}${foreign(e.lang) ? " · " + esc(e.lang.toUpperCase()) : ""}`;

function undo() {
  const e = Sess.undoLast();
  if (e) toast(t("undone", { name: e.name }));
  if (e) WB.cardRemoved(e.added);   // the wish hit card taken back: every list it came off gets it back
  Scanner?.forget?.();    // the card lying there may be counted again
  renderLast();
}

// ---------- the print question: scanpanel.js (Panel.askPrint) – this sheet version stays only for old tests ----------
let askSheet = false;   // the old sheet question is open (only it may let the loop run again when the sheets close)
function openAsk(cands, code) {
  asking = true; askSheet = true;
  // one name in several prints -> "Which print?", different names -> "Which card?" (by the names: "unsure" also
  // comes for several prints of one card)
  const card = new Set(cands.map(c => c.name)).size > 1;
  $("ask-h").dataset.t = card ? "which_card" : "which_print";
  $("ask-why").dataset.t = card ? "which_card_why" : "which_print_why";
  apply($("ask"));
  const tiles = $("tiles");
  tiles.innerHTML = "";
  const sorted = cands.slice(0, 6).sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
  for (const c of sorted) {
    const b = document.createElement("button");
    b.className = "tile";
    b.innerHTML = `<div class="img"></div><div class="nm">${esc(c.name)}</div>` +
                  `<div class="sub">${esc((c.set || "").toUpperCase())} · ${esc(c.number)}${foreign(c.lang) ? " · " + esc(c.lang.toUpperCase()) : ""}</div>`;
    b.addEventListener("click", () => { Scanner.confirm(c); closeSheet(); logCount(c, "question"); counted(c); });
    tiles.appendChild(b);
  }
  openSheet("ask");
  // the image: the card data's (98's pack) when it's there, else what the scanner sent
  const img = c => Games.cardsApi.get(c.id)?.img || c.image_small || Games.cardsApi.image(c);
  for (const [i, b] of [...tiles.children].entries()) setThumb(b.querySelector(".img"), img(sorted[i]));
}

// ---------- list ----------
// one row per copy that looks the same (scansession.rows): chips for finish, condition and language (a tap: the next
// finish / condition, as the desktop's F / Z), − takes the newest copy out (with Undo), + counts it once more; a tap on
// the card opens its editor right under the row – the rows below make room (nothing dims)
// opening boosters: the list per pack, newest first – the pack being opened unfolded, older ones folded (a tap on the
// head folds/unfolds, like ScanTiles.qml); otherwise one list
const packOpen = new Map();
function renderList() {
  const rows = $("rows"), list = Sess.rows(), f = Sess.figures();
  rows.innerHTML = "";
  $("empty-list").hidden = list.length > 0;
  $("tot").textContent = !list.length ? "" : total() === 1 ? t("list_total_1") : t("list_total", { n: total(), k: list.length });
  if (!f?.packsShown || !list.length) { for (const r of list) rows.append(...rowEls(r)); return; }
  for (const p of Sess.packList()) {
    const cur = p.n === f.pack, open = packOpen.has(p.n) ? packOpen.get(p.n) : cur;
    const head = document.createElement("button");
    head.className = "lpack" + (cur ? " cur" : "");
    head.setAttribute("aria-expanded", String(open));
    head.innerHTML = `<span><i class="ses-chev">${open ? "▾" : "▸"}</i>${esc((tr("Pack") + " " + p.n).toUpperCase())}</span>` +
      `<span>${esc(p.cards + " " + tr("cards") + (priced ? " · " + eur(p.total) : ""))}</span>`;
    head.addEventListener("click", () => { packOpen.set(p.n, !open); renderList(); });
    rows.append(head);
    if (!open) continue;
    if (!p.rows.length) {
      const empty = document.createElement("div");
      empty.className = "lpack-empty";
      empty.textContent = tr("Open the pack – its cards come here");
      rows.append(empty);
    }
    for (const r of p.rows) rows.append(...rowEls(r));
  }
}
function rowEls(r) {
  const F = Sess.finishes();
  {
    const e = r.entries[0];
    const li = document.createElement("div");
    li.className = "li";
    const fin = F.options(e).length > 1 ? `<button class="pill sm${F.option(e).foil ? " on" : ""}" data-fin>${esc(F.short(e))}</button>` : "";
    li.innerHTML = `<div class="lcol"><button class="lcard"><div class="thumb"></div><div class="meta"><div class="nm">${esc(r.name)}</div>` +
                   `<div class="sub">${subLine({ ...r, lang: "" })}${r.value != null && priced ? ` · ${esc(eur(r.value))}` : ""}</div></div></button>` +
                   `<div class="lchips">${r.out ? `<span class="pill sm lout">↗ ${esc(t("p_out"))}</span>` : ""}${fin}<button class="pill sm" data-cond>${esc(condShort(e))}</button>` +
                   `<button class="pill sm" data-lang>${esc(langShort(e.lang))}</button></div></div>` +
                   `<div class="qty"><button class="key" data-d="-1" aria-label="−">−</button><div class="q">${r.qty}</div>` +
                   `<button class="key" data-d="1" aria-label="+">+</button></div>`;
    const ed = document.createElement("div");
    ed.className = "led";
    ed.hidden = true;
    li.querySelector("[data-fin]")?.addEventListener("click", () => { Sess.cycleFinish(e.added); renderList(); renderLast(); });
    li.querySelector("[data-cond]").addEventListener("click", () => { Sess.cycleCond(e.added); renderList(); });
    li.querySelector("[data-lang]").addEventListener("click", () => Panel.editCard(e.added, ed));
    li.querySelector(".lcard").addEventListener("click", () => Panel.editCard(e.added, ed));
    li.querySelector('[data-d="1"]').addEventListener("click", () => { Sess.duplicate(e.added); renderList(); renderLast(); });
    li.querySelector('[data-d="-1"]').addEventListener("click", () => Panel.removeWithUndo(e.added));
    setThumb(li.querySelector(".thumb"), r.img);
    return [li, ed];
  }
}
const condShort = e => Conditions.short(e);   // NM / EX … on the user's scale, "PSA 10", the note

function listText() {
  return Sess.rows().map(r => `${r.qty} ${r.name} (${(r.set || "").toUpperCase()}) ${r.number}${foreign(r.lang) ? ` [${r.lang.toUpperCase()}]` : ""}`).join("\n");
}

async function share() {
  const text = listText();
  if (!text) return;
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
  } catch (e) { if (e.name === "AbortError") return; }
  try { await navigator.clipboard.writeText(text); toast(t("copied")); } catch (e) { /* nothing more to try */ }
}

// ---------- screens (the router's: shell.js calls enter) ----------
function enter(name) {
  if (name === "scan") return openScan();
  show(name);
  if (name === "start" && wasStarted() && !aiReady && dlState === "idle") download();   // SCAN° was here: get it ready
}
function show(name) {
  showScreen(name);      // shell.js: hides the others, slides it in, lights the nav
  if (name === "scan") { layout(); renderLast(); Panel.scanShown(); fitChain(); }
  if (name === "list") renderList();
  if (name === "lib") renderLib();
  if (name === "start") renderInfo();
}

function langButtons() {
  for (const b of document.querySelectorAll("#lang button")) b.classList.toggle("on", b.dataset.lang === getLang());
}

// ---------- wiring ----------
// a slow start (big library, slow phone): the loading sign once it takes longer than BOOT_SIGN_MS – a quick start
// never shows it. (A cover in index.html from the first paint cost ~200 ms on the start, even standing still.)
const BOOT_SIGN_MS = 600;
let bootHide = null, bootOver = false;
const bootTimer = setTimeout(async () => { const h = await busy(""); if (bootOver) h(); else bootHide = h; }, BOOT_SIGN_MS);
function bootDone() {
  bootOver = true;
  clearTimeout(bootTimer);
  bootHide?.();
  PreUpdate.booted();   // 0.9.15 d: this start is through – no „hang“ for this run
}

// ---------- settings (logic/prefs.js): one live object, conditions bound to it, pages read ctx.prefs ----------
let prefs = fromRecords([]);
// Orbit Core fetches no prices: then the scan screen shows no € either (legal 03.11.; the stored prices stay)
let priced = true;
let friendsOn = false;   // Web-B (Oliver 06.11.): trade tickets (camera, image) only in Full Orbit
const cash = v => priced ? eur(v) : "";
async function loadPrefs() {
  try { prefs = fromRecords(await store(GLOBAL).all("settings")); } catch (e) { console.warn("prefs:", e); }
  try { const rec = await store(GLOBAL).get("settings", "orbit"); priced = pricesOn(rec); friendsOn = friendsShown(rec); }
  catch { priced = true; friendsOn = false; }
  Conditions.bind({ ...prefs, lang: getLang() });   // scale, default condition, main shop – like the desktop's bind
  document.documentElement.classList.toggle("calm", !!prefs.reduce_motion);
  dispatchEvent(new CustomEvent("bc-prefs"));
}

async function main() {
  // 0.9.15 d (Oliver 10.12.2026, PC = web): the first start of a new version copies the data, checked, BEFORE anything
  // else touches it (a cut-off wipe too); later starts note this run's errors for the line „Go back to before the update?“
  // ?ver= only on this PC's test server (the tours play an update without building two packages)
  await PreUpdate.atStart({ version: Q.get("ver") || VERSION, S: await import("./store.js") });
  // L4b part 2: a wipe a reload or a closed tab cut off is finished first – before anything reads the settings
  // (language and look come back with it, the window's note is in place when the account part asks)
  try { await finishWipe(); } catch (e) { console.error("finish wipe:", e); }
  initLang();
  await loadPrefs();
  store(GLOBAL).on("settings", loadPrefs);
  if (Q.get("lang") === "de" || Q.get("lang") === "en") { setLang(Q.get("lang")); Conditions.bind({ ...prefs, lang: getLang() }); }
  apply();
  langButtons();
  if (Q.has("demo")) await ensureScanner();
  dlBytes = await loadBuild();
  sizeHint();
  renderSpec();
  renderInfo();
  const relang = () => {
    Conditions.bind({ ...prefs, lang: getLang() });   // "Like my shop" depends on the language (conditions.py: i18n.LANG)
    langButtons(); renderSpec(); sizeHint(); gateHintOff(); ageHint(); renderInfo(); goButton(dlState); renderLast(); renderLib(); relabel();
    fitChain(); if (stager.shown) renderStage();
    if (diagOpen) renderDiag();
    if (SYNC) import("./pages/account-ui.js").then(A => A.relangLock()).catch(() => {});   // the whole window (Koppeln neu)
    dispatchEvent(new Event("bc-lang"));   // notices drawn outside the pages (expirynote) follow the language (legal 10.12.)
    if (errText && !$("start-err").hidden) $("start-err").textContent = errText();
  };
  document.querySelectorAll("#lang button").forEach(b => b.addEventListener("click", () => { setLang(b.dataset.lang); relang(); }));
  // the storage: once moved in from localStorage, then the active game's library
  persist();
  try { await moveIn(); } catch (e) { console.error(e); toast(t("lib_full")); }
  retryDrops();   // side databases whose delete another tab held last time (L4b) – not awaited
  await Games.loadActive();
  Games.checkOff();
  $("go").addEventListener("click", onGo);
  ageHint();
  wireGate();
  addEventListener("hashchange", () => { setTimeout(ageHint, 60); });   // the strip: only on the library
  addEventListener("bc-orbit", () => { ageHint(); });
  store(GLOBAL).on("settings", () => { ageHint(); });   // a backup file loaded, the age answered on another page
  // a finger on a Scan key: the module loads while the tap finishes (only the code – SCAN° starts on the scan screen)
  for (const sel of ['[data-nav="scan"]', "#go", "#lib-scan"]) for (const ev of ["pointerdown", "touchstart"])
    document.querySelector(sel)?.addEventListener(ev, () => ensureScanner().catch(() => {}), { passive: true });
  initLib({ setThumb, toast, openSheet, closeSheet, scan: () => nav.go("#/scan"), copyChanged: Sess.editBySrc,
           cards: Games.cardsApi, prices: Games.pricesApi, busy: () => scanning || !!stream });
  await loadLib(store(Games.activeGame().key));
  bootDone();   // the library is drawn: the first-paint loading sign may go
  libAdopt(oldList());
  await openSession(Games.activeGame().key);
  reloadNote = ReloadNote.start(newestCard());   // the list as it was loaded
  // 125: only the old sheet question gives the loop free again – any other sheet closing ("More", …) while the panel's
  // question stands let SCAN° count on beside it (phone test 25.11.2026: a wrong card in the log)
  whenClosed(() => { if (askSheet) { askSheet = false; asking = false; } });
  goButton("idle");
  $("torch").addEventListener("click", toggleTorch);
  $("pause").addEventListener("click", () => setPaused(!paused));
  $("tophit").addEventListener("click", () => { const a = $("tophit").dataset.added; if (a) Panel.editCard(Number(a)); });
  setPaused(false);
  // Space = Pause/Resume (the desktop's key) – on the scan screen, not while typing or on a key that has the focus
  addEventListener("keydown", e => {
    if (e.code !== "Space" || $("scan").hidden || e.repeat) return;
    const el = e.target;
    if (el && (el.closest?.("input, textarea, select, button, [contenteditable]"))) return;
    e.preventDefault();
    setPaused(!paused);
  });
  $("status").addEventListener("click", toggleDiag);
  // a tap on the panel copies it – except on the thread buttons: they store the pick and reload (the scanner reads it at start)
  $("diag").addEventListener("click", e => {
    const b = e.target.closest?.("[data-thr]");
    if (!b) { copyDiag(); return; }
    if (!ThreadPick.pick(b.dataset.thr)) return;
    // 126: a ?threads=… in the address would win over the pick after the reload („auto“ came back with 2) – it goes
    const u = new URL(location.href);
    if (u.searchParams.has("threads")) { u.searchParams.delete("threads"); location.replace(u.href); } else location.reload();
  });
  $("diag").hidden = !diagOpen;
  $("undo").addEventListener("click", undo);
  // the panel (scanpanel.js): questions and settings make room in the bottom bar; the scanner pauses meanwhile
  Panel.initPanel({
    pause: () => { asking = true; },
    resume: () => { asking = false; },
    layout: () => { if (!$("scan").hidden) layout(); },
    confirm: c => Scanner?.confirm?.(c),
    forget: () => Scanner?.forget?.(),
    counted: (c, how, way) => { logCount(c, way); counted(c, how); },
    changed: () => { renderLast(); if (!$("list").hidden) renderList(); },
    // settings "collection_auto" (the desktop's: "Default in the End log dialog", on): Gordon's settings page sets it
    collectionAuto: async () => prefs.collection_auto !== false,   // Settings → "Default in the End log dialog"
    priced: () => priced,
    friends: () => friendsOn,
    openLog: sid => nav.go("#/sessions/" + sid),
    go: h => nav.go(h),
    ticket: () => friendsOn ? startTicket().catch(e => { console.error(e); stopTicket(); }) : null,
  });
  // test pages only (?fresh=…): the screenshot tour drives the real flow through these (no camera needed)
  // library's Undo/Redo swapped the running log (an ended log runs again, or ends again): draw it
  addEventListener("bc-scanlog", () => { renderLast(); if (!$("list").hidden) renderList(); });
  if (Q.has("fresh")) window.__bcScan = { counted, renderLast, renderList, Panel, Sess, Games, show,
    ticket: () => ({ on: ticketOn, panel: !!tkPanel, asking, stage: stager.view().code }) };
  $("log-set").addEventListener("click", () => Panel.panelMode() === "log" ? Panel.close() : Panel.logSettings());
  soundKey();
  $("hand-search").addEventListener("click", () => Panel.panelMode() === "search" ? Panel.close() : Panel.search(""));
  $("last-card").addEventListener("click", () => { if (lastAdded != null) Panel.editCard(lastAdded); });
  $("last-fin").addEventListener("click", () => { if (lastAdded != null) { Sess.cycleFinish(lastAdded); renderLast(); } });
  $("open-list").addEventListener("click", () => nav.go("#/scan/list"));
  $("close-list").addEventListener("click", () => nav.back());
  $("share").addEventListener("click", share);
  // "End" – the log ends, its cards into the library (as on the desktop), Undo in the toast
  $("clear").addEventListener("click", () => Panel.endLog());
  $("end-log").addEventListener("click", () => Panel.endLog());
  // no candidate: the card lying there counts as settled – no new question until it's taken away
  const settle = () => { if (!$("more").hidden) return; if (!$("ask").hidden) Scanner?.confirm(null); closeSheet(); };   // "More": shell.js
  $("ask-none").addEventListener("click", settle);
  $("ask-skip").addEventListener("click", settle);
  $("veil").addEventListener("click", settle);
  addEventListener("resize", () => { if (!$("scan").hidden) { layout(); fitChain(); } });
  document.addEventListener("visibilitychange", async () => {
    clearTimeout(fpOffTimer);
    // hidden: the camera off now (as before); the fingerprint model after FP_OFF_HIDDEN_MS – OCR and the cards stay (lead 23.11.)
    if (document.hidden) {
      if (paused && stream) { keepStill(); camParked = true; }   // 127: paused and hidden – parked until "Resume"
      clearTimeout(pauseCamTimer); pauseCamTimer = null;
      closeCamera(); fpOffTimer = setTimeout(() => Scanner?.releaseFp?.(), FP_OFF_HIDDEN_MS); return;
    }
    if (camParked && paused) return;                // 127: still paused – the camera stays off
    if (!$("scan").hidden || !$("list").hidden) {   // came back: camera on again
      try { await openCamera(); scanning = true; loop(); } catch (e) { nav.replace("#/start"); showError(() => t("no_camera")); }
    }
  });
  // not when scanner.js switched it off after failed starts (NOSW_KEY: everything from the network, ?reset undoes it)
  let nosw = false;
  try { nosw = localStorage.getItem("bc-scan-nosw") === "1"; } catch (e) { /* ignore */ }
  if (!("serviceWorker" in navigator)) { /* nothing */ }
  else if (nosw) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.unregister())).catch(() => {});
  else navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {});
  // started before (data cached): load it right away, still on Start – the camera only on "Scan"
  let before = false;
  try { before = localStorage.getItem(STARTED_KEY) === "1"; } catch (e) { /* ignore */ }
  if (Q.has("fresh")) before = false;                // test hooks: ?autostart, ?screen=list
  // the router: the URL's screen, or – none given – the first visit's setup (pages/setup.js, the desktop's onboarding
  // part 2; lead 03.11.), its download screen, later the library. Who has a name, an Orbit level or data already never
  // sees the setup (legal 03.11.: nobody is reset); started and left: back there on the next start until "Let's go"
  let first = before ? "lib" : "start";
  if (!Q.has("autostart") && !Q.has("download") && !Q.has("screen")) {
    try {
      const g = store(GLOBAL), get = k => g.get("settings", k).catch(() => null);
      const [su, pr, ob] = await Promise.all([get("setup"), get("profile"), get("orbit")]);
      if (Setup.due(su, pr, ob) && (Setup.stepOf(su) || !(await personal()).any)) first = "setup";
    } catch (e) { console.warn("setup:", e); }
  }
  WB.init(ctx());
  wireLoadCard();   // follows scanner's bc-scan-state from now on
  initShell({
    enter, ctx, onLang: relang, aiReady: () => aiReady, aiStored,
    leaveScan: () => { endTicket(); closeCamera(); drawQuad(null, true); },   // no ticket mode left behind
    onGame: async g => {
      if (initGame && initGame !== g.key && dlState !== "loading") { initPromise = null; aiReady = false; goButton("idle"); renderSpec(); }   // SCAN° for the new game: on the next scan
      await loadLib(store(g.key)); await openSession(g.key); announceSets(g.key);
      pending();   // parts of mixed trades waiting for this game (Mehrspiel f)
    },
  }, first);
  // „Koppeln neu“ (lead 08.12.2026): removed here / the account deleted on another device – a whole window over everything,
  // at the start and as soon as the sync learns it
  if (SYNC) {
    const lock = () => import("./pages/account-ui.js").then(A => A.showLock()).catch(e => console.warn("account lock:", e));
    lock();
    addEventListener("bc-syncstate", lock);
  }
  setTimeout(() => announceSets(Games.activeGame().key), 1500);   // after the start screen settled
  setTimeout(pending, 3000);   // a part of a mixed trade waiting for the game that opened (Mehrspiel f)
  // SCAN° was used here before: once the page has settled, only its runtime comes up (Scanner.warm – from the cache,
  // ~2 MB of page memory, no model, no card data), so the scan screen is ready sooner. Everything else starts there.
  // Vorladen (lead 23.11.2026, Oliver: SCAN° ready while the app is open): when the page is idle, Magic is the game and
  // everything is in the cache – the line reader and the cards come up in the background (no fingerprint model; in slices
  // where it can). Not with „save data“, not under 4 GB where the browser says (Firefox doesn't: it preloads). Else as
  // before: only the runtime (Scanner.warm, ~2 MB).
  if (wasStarted() && !Q.has("demo")) {
    const warm = async () => {
      try {
        if (!aiReady && dlState === "idle" && !Q.has("nopreload") && await preloadOk()) { download({ background: true }); return; }
        (await ensureScanner()).warm?.();
      } catch (e) { console.warn("warm:", e); }
    };
    "requestIdleCallback" in window ? requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 1500);
  }
  restartNote();
  // the sync test version only (web_dist --sync-test): the sync runs app-wide once switched on (pages/devices.js)
  if (SYNC) import("./logic/syncrunner.js").then(m => m.boot()).catch(e => console.warn("sync:", e));
  // the mailbox (friends, tickets) – only where it's built in (buildflags RELAY), fetched at the desktop's pace
  if (RELAY) import("./pages/relay-ui.js").then(m => m.boot(ctx())).catch(e => console.warn("relay:", e));
  // the minute question for both (lead 07.11. „einfacher“): after them, it quiets their own steps once it answers
  if (SYNC || RELAY) setTimeout(() => import("./logic/pollrun.js").then(m => m.boot()).catch(e => console.warn("poll:", e)), 0);
  if (Q.has("autostart")) { if (await download()) nav.go("#/scan"); }   // test hook: straight to scanning
  else if (Q.has("download")) await download();
  if (Q.get("screen") === "list") { await sleep(1500); if (!$("scan").hidden) nav.go("#/scan/list"); }
  if (Q.get("screen") === "lib") nav.replace("#/lib");
}

// parts of mixed trades waiting for the open game (pages/pending.js – loaded only when something waits), then the line
// about received cards that never arrived or can't be booked yet (pages/tradefixnote.js)
async function pending() {
  const again = () => loadLib(store(Games.activeGame().key));
  try {
    const xs = await store(GLOBAL).all("pending_trades");
    if (xs.some(x => x && x.game === Games.activeGame().key) && await (await import("./pages/pending.js")).runPending(ctx())) again();
  } catch (e) { console.warn("pending:", e); }
  try { await (await import("./pages/tradefixnote.js")).run(ctx(), again); } catch (e) { console.warn("missing cards:", e); }
}

// the active game's running session (resumed) – the library reloads after each save, in the background
let libLoad = null;
async function openSession(key) {
  await Sess.openSession(store(key), key, Games.cardsApi, {
    defaultLang: () => prefs.card_lang || "en",   // Settings → Card language (where the print exists – scanlang)
    saved: err => {
      if (err) { toast(t("lib_full")); return; }
      clearTimeout(libLoad);   // a scan run: once at the end, not after every card
      libLoad = setTimeout(() => loadLib(store(Games.activeGame().key)), 400);
    },
  });
  // a log still open from before the update was ended (its cards stay in the library): say so once, quietly
  const old = Sess.takeLegacyNote();
  if (old) toast(t("legacy_ended"), { label: t("p_open"), run: () => nav.go("#/sessions/" + old.sid) });
}

// "New set: X" – once per set and game, quietly (a toast); seen ones in the global settings "seen-sets"
async function announceSets(key) {
  try {
    const g = store(GLOBAL), seen = (await g.get("settings", "seen-sets"))?.ids || [];
    const fresh = (await Games.newSets(key)).filter(x => x?.code && !seen.includes(`${key}/${x.code}`));
    if (!fresh.length) return;
    const names = fresh.map(x => x.name || x.code.toUpperCase());
    toast(fresh.length === 1 ? t("new_set", { name: names[0] })
                             : t("new_sets", { names: names.slice(0, 2).join(", ") + (names.length > 2 ? ` +${names.length - 2}` : "") }));
    await g.put("settings", { id: "seen-sets", ids: [...seen, ...fresh.map(x => `${key}/${x.code}`)].slice(-300) });
  } catch (e) { console.error(e); }
}

// what every page gets (PAGES.md) – game and store follow the active game
function ctx() {
  return {
    get game() { return Games.activeGame(); },
    t, lang: getLang, nav, switchGame,
    get store() { const s = store(Games.activeGame().key); s.global = store(GLOBAL); s.forGame = k => store(k); return s; },
    cards: Games.cardsApi,
    prices: Games.pricesApi,
    get prefs() { return prefs; },   // read-only for pages; the settings page writes records (logic/prefs.record)
    // "0.9.14 · SCAN° c8252461" – the same as the home screen's version row (update.js versionLine)
    version: async () => versionLine(build) || "–",
    // a price row ({eur, usd, eur_foil …}) in the chosen currency, formatted – "" when there is none
    money: (p, foil = false) => { const v = priceIn(p, prefs.currency, foil); return v === null ? "" : money(v, prefs.currency); },
    ui: { thumb: setThumb, toast, sheet, secret },
    // the scan screen, for the Log page: after "End log …" or a change on the running log it shows the new state
    scan: { changed: (ended = false) => { if (ended) Scanner?.forget?.(); renderLast(); if (!$("list").hidden) renderList(); },
            collectionAuto: async () => prefs.collection_auto !== false },
  };
}

// pictures drawn on a canvas (ticket, share images) only get the symbols when BC Symbols is loaded – fetch it early (5 KB)
document.fonts?.load?.('600 16px "Barlow"', "⇄✦⚙").catch(() => {});
document.fonts?.load?.('16px "Inter"', "⇄✦⚙").catch(() => {});
main();
