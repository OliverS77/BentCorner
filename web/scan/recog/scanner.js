// Bent°Corner mobile scanner – recognition (SCAN°), runs completely on the phone: the camera image never leaves it.
// What differs per game (card shape, where its lines are, how they read, printed names, images) is the game's
// profile, games/<game>.js – this file is the same for all.
// First the card's lines (ocr.js): name + collector line (set + number) that belong together = this exact print, no
// model run, no download. Only when they can't be read: the fingerprint, with the same rules as the desktop app
// (scanner/aiscan.py), checked on the scan bench by tools/web_scan_sim.py:
//   fingerprint (DINOv2-small, quantized, ONNX Runtime Web/WASM) of the frame crop + 2 shifted crops
//   -> cosine search in the int8 index (tools/web_index.py) -> counts only when unambiguous, otherwise asks;
//   a hit with other prints of the same name + artist (same image) always asks – the phone reads no collector line.
// API (web/scan/app.js):
//   await Scanner.init({game, onProgress(stage, done, total)})   // game: "mtg" (default) | "pokemon" | "yugioh" | …
//                                     (keys as on the desktop); init again with another game = switch (the other
//                                     game's data is let go, runtime + line reader stay)
//                                     manifest: {files, base} – the files as /dl/web's manifest lists them (the
//                                     page has it already); without it: files.json next to the page
//                                     manifest.img {<game>: pattern} / images (pattern, or {<game>: pattern}, wins):
//                                     where a print's small image is – our mirror instead of the card sites (no
//                                     visitor's address goes there); pattern relative to the manifest's base, with
//                                     {id} {0} {1} (id, its first two characters), {face} (front/back), {img} (the
//                                     card data's image value); none: the profile's own (games/<game>.js img)
//                                     quiet: a failed start only rejects – no reset, no service worker away, no
//                                     reload (the lab and its helper mode: they share /testapp/ with the app)
//   Scanner.warm({manifest, base})   // optional, before init: only ONNX Runtime up (from the cache; ~0.6 s less
//                                     at init on a slow phone) – for a scan that is likely soon
//   Scanner.games() -> [{key, counts, ready}]   counts: SCAN° may count this game in the web (a text path reads it);
//                                     ready: its data is in this build (null = files.json not read yet)
//   const r = await Scanner.scan(video, frameRect, {onStage})   // frameRect {x, y, w, h} in video pixels;
//                                     onStage({code: "reading"}) before the lines, {code: "fingerprint"} before the model,
//                                     {code: "comparing", how} before stage 2 (images + model, ~1–2 s)
//   r = {status: "ok" | "ask" | "none" | "empty", entry, cands, code, how, ms, quad}   entry.game = the game's key
//       held (ask of a game not cleared to count – profile counts false): "line" | "fingerprint" = it would have counted
//       cands[0] that way (the lab measures a game by it)
//       quad: the card found anywhere in the picture (quad.js) – [[x, y] × 4] in video pixels, top-left, top-right,
//             bottom-right, bottom-left as the card stands – or null; onStage({code: "found", quad}) as soon as it's
//             there. The frame rect is only a hint then (among several cards it wins; no card found: as before)
//       code (for the page's own texts): loading | empty | hold | looking | counted | line | fingerprint | image |
//             twins | print | unsure
//   Scanner.confirm(entry)   // the user picked a candidate: counts it, the card lying there isn't counted again
//   Scanner.forget()         // the last card was removed from the list: it may be counted again
//   Scanner.diag()           // for the debug display: isolated, threads, backend, model runs per second
//   r.timing = {gate, crop, model, search, download, compare, runs} – ms per stage of this scan (debug display)
import * as Ocr from "./ocr.js";
import * as Quad from "./quad.js";
import { FindGate, W as GATE_W, H as GATE_H, changed as viewChanged } from "./findgate.js";
import mtg from "./games/mtg.js";
import yugioh from "./games/yugioh.js";
import pokemon from "./games/pokemon.js";
import lorcana from "./games/lorcana.js";
import { query } from "../logic/testhooks.js";
import * as FpAdd from "../logic/fpadd.js";
import { gate as imgGate } from "../logic/off.js";

const GAMES = {mtg, pokemon, yugioh, lorcana};
let game = mtg;          // the profile of the game being scanned (init({game}))
let listing = null;      // files.json's files (games(): which games' data this build has)
let imgPattern = null;   // where this game's small images are (init: images / manifest.img / the profile's img)
let imgBase = null;      // … relative to this

export const DATA_VERSION = "1";   // files.json carries the real version (checksums)

const SIZE = 224;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
const FP_NAME_GAP = 0.12;   // aiscan.py: rank 1 must lead the next other card by this much …
const FP_PRINT_GAP = 0.12;  // … and the next print of the same card
const TOPK = 8;
// the filtered scan ("Only these sets", aiscan.FOCUS_EPS): a window takes the chosen sets' ranking when its best print
// overall is at most this much better than the best in the sets (the full search stays the check)
const FOCUS_EPS = 0.02;
// … and with the name read, the chosen sets' print this far ahead of their other prints of the name is the card
// (aiscan.FOCUS_GAP, measured on the PC benches 25.12.2026) – instead of FP_PRINT_GAP against every set
const FOCUS_GAP = 0.06;
const ASK_MAX = 6;
const AGREE = 2;            // the same result twice in a row before it counts (a hand moving through)
const EMPTY_EDGES = 0.02;   // edge density below this = no card in the frame (aiscan: Canny mean / 255 < 0.02)
// stage 2 (when the fingerprint isn't unambiguous): the model's 256 patch tokens of the frame crop against those of
// the top candidates' images (Scryfall "small", fetched one at a time, cached) – score = mean over the crop's patches
// of the best matching patch. Measured on the bench (192 unclear frames + 213 held at an angle): ≥ 0.70 and 0.03
// ahead of the best candidate with another name – or ≥ 0.74 when all candidates share one name (then there's nothing
// to compare against: a wrong card scored 0.705 there) = 184 + 141 right, 0 wrong.
const PATCH_SURE = 0.70;
const PATCH_GAP = 0.03;
const PATCH_ALONE = 0.74;
const PATCH_CANDS = 3;
// the fingerprint (model 24 MB + index 43 MB in memory) is loaded only when a card needs it – the start is the line
// reader alone (a phone's page memory is small: Oliver's Android didn't start with both) – and let go again after this
// long without use while the line reader works
const FP_IDLE = 60000;
// Earlier and longer (lead 05.11.2026, the cold start: the first card needing the fingerprint was missed while it
// loaded, 1–3.5 s on a phone; after 60 s unused it went and the next such card waited again): on a device that says it
// has enough memory the fingerprint starts loading as soon as a card is in the picture and stays 5 min unused. A device
// that doesn't say (Safari: no navigator.deviceMemory – iOS ends tabs hard when memory runs short) keeps today's way
// until it is measured in WebKit.
const FP_EARLY_MEM = 4;          // GB (navigator.deviceMemory)
const FP_EARLY_UNKNOWN = false;  // a device that doesn't tell
// Web c (lead 15.11.2026): on such a device it now loads right after the start and stays while the scanner is open
// (no more 5 min let go – the next card after a pause waited again)
const fpEarly = () => { const m = globalThis.navigator?.deviceMemory; return m === undefined ? FP_EARLY_UNKNOWN : m >= FP_EARLY_MEM; };
const FP_RETRY = 30000;     // its load failed (memory): try again after this long, the lines keep scanning meanwhile
// its load showed no sign of life (download progress, a step done) for this long: given up, said in the log with the step
// it stood at; the lines scan on (Magic web hotfix, lead 20.11.2026 – a hung load kept the card at "Fingerprint" for
// ever, never a new try). A load given up that still finishes later is used then; never a second one beside it (memory)
const FP_STALL = 30000;
// the start (the line reader) may take this long; hangs it with several threads (some phones' browsers do), the page
// remembers it (THREADS_KEY) and reloads once – with one thread from then on. Hangs it with one thread: an error.
const START_LIMIT = 25000;
// … and from then on also without the proxy: ONNX Runtime normally runs in its own worker (ort.env.wasm.proxy – the
// sessions' start and every run off the page's thread: the line reader's start was a ~1 s freeze after the tap, CPU 4×)
const THREADS_KEY = "bc-scan-one-thread";
// the threads chosen by hand (lead 21.11.2026: measure 2 against 4 on the phone): ?threads=1|2|4 keeps it on this
// device, ?threads=auto forgets it – none: a phone 2, a computer 4 (as before). Without isolation always 1
const THREADS_PICK = "bc-scan-threads";
// the phone's way (lead 21.11.2026, Oliver's video: one frame took ~7 s): at most one model run per frame, stage 2
// only when nothing was read – set at the runtime's start (?phone on the local test server: the same on a PC)
let phone = false;
// 145 WebGPU, a measuring package (Oliver over Gordon 27.11.2026, lead's order; the plan: labs/scan-live/gpu4): the line
// reader – and only it – on ORT's WebGPU build when THIS start's address holds ?gpu=ocr. Nothing is kept on the device:
// a phone that froze must never walk into it again by itself. Standard: wasm, exactly as before – no navigator.gpu call,
// none of the three files (files.json "gpu", not in the shell list) fetched. The fingerprint stays on wasm (the lab,
// labs/scan-live/gpu: on WebGPU it differed ~6 % and was slower).
// The freeze (labs/scan-live/gpu3b, a PC): the first run in a browser profile without a shader cache spins inside
// ORT's wasm for ever and blocks this thread – no timer, no guard, no way back runs then. So the steps leave way marks
// that outlive a blocked page: before a step its name goes into localStorage (GPU_MARK) and into the loading list
// (one painted picture first), after it the mark is taken away. A start that finds a mark tells it – the log, the debug
// text's gpu line, the field BC_GPU – as „the last start with ?gpu=ocr stopped at …“. ?gpu=off forgets the mark.
// A failure that does NOT block (no navigator.gpu, no adapter, a session that won't start, a run that fails): the
// reader on wasm until the page starts again – a log line, no reload.
const GPU_MARK = "bc-scan-gpu-step";
let gpuWant = false, gpuOrt = null, gpuTried = false, gpuOff = "", gpuAdapter = "", gpuLast = null, gpuNote = null;
const gpuSteps = [];   // [step, ms at its start, ms at its end (-1: running)] from the page's start
// a start that fails clears this page's stored state once (caches + service worker of earlier builds) and reloads –
// before the one-thread try; set at that reset, cleared by a start that works. ?reset does the same by hand.
const RESET_KEY = "bc-scan-reset";
// fails it after that reset too: the page runs without its service worker (and its caches) from then on – everything
// straight from the network into memory, no offline (Chrome on Oliver's Android hung before any request, 2026-10-27);
// ?reset tries the service worker again. app.js doesn't register it while this is set.
export const NOSW_KEY = "bc-scan-nosw";
// why it was switched off (from 0.26): a mark without it came from 0.25, where Pokémon / Yu-Gi-Oh! ("no index", no
// defect) set it – the next good start takes it back once and registers the service worker again (lead 05.11.)
const NOSW_WHY_KEY = "bc-scan-swoff-why";
// every self-healing reload below marks itself for this tab (sessionStorage survives the reload): the start screen
// then says "Restarted – tap once more" instead of a bare "Download" that looks broken (app.js, same key)
const RESTART_KEY = "bc-scan-restarted";
// a step in ORT's worker didn't come back (ocr.js ortGuard): the page restarts SCAN° instead of standing still; a second
// stall within STALL_AGAIN_MS starts it with one thread (the way a hanging start already does – THREADS_KEY)
const STALL_KEY = "bc-scan-stalled-at", STALL_AGAIN_MS = 120000;
let stallSeen = false;
function stallRecover(what) {
  if (stallSeen || !globalThis.location) return;
  stallSeen = true;
  let last = 0;
  try { last = Number(sessionStorage.getItem(STALL_KEY)) || 0; sessionStorage.setItem(STALL_KEY, String(Date.now())); } catch (e) { /* no note */ }
  const again = Date.now() - last < STALL_AGAIN_MS;
  slog(`${what} stalled – SCAN° restarts the page${again ? " with one thread (stalled twice)" : ""}`);
  if (again) { try { localStorage.setItem(THREADS_KEY, "1"); } catch (e) { /* as it is */ } }
  restarting(again ? "one-thread" : "stall");
  setTimeout(() => location.reload(), 50);
}
function restarting(why) { try { sessionStorage.setItem(RESTART_KEY, why); } catch (e) { /* then without the note */ } }
// no step of the start (log line or download progress) for this long: it hangs (a browser storage that doesn't answer)
const STALL_LIMIT = 30000;
const FETCH_GAP = 150;      // ms between two Scryfall images (one at a time)
// the card must lie still before anything is computed (a hand moving through costs nothing): mean grey difference of
// a small thumbnail to the previous frame
const STILL_DIFF = 6;
// H1b (Oliver over Gordon/lead, 26.11.2026: nobody holds phone and card quite still at once – a card in the hand took
// 6.2 s to count on the phone, a card laid down 3.3 s, labs/scan-live/zeitstrahl-135): 4 restless frames, not 8.
// ?holdmax=<n> (1–20) only for measuring: 8 = as before H1b, 1 = the hard test
const HOLD_DEFAULT = 4;     // never still after this many frames (noise, a shaky hand): compute anyway, two frames must agree
const HOLD_MAX = (() => {
  try {
    const v = globalThis.location && query().has("holdmax") ? Number(query().get("holdmax")) : NaN;
    return Number.isInteger(v) && v >= 1 && v <= 20 ? v : HOLD_DEFAULT;
  } catch (e) { return HOLD_DEFAULT; }
})();
// H1a: the readings in which the NAME and the COLLECTOR LINE were both read on the card and name one print (not the
// line with the fingerprint, not a line or a name alone) – they count in a restless picture too, see „agreed“
// 141: … and the set rest (restLine below) – the name, the whole number and the set code but for its first character
const HOW_REST = "name + collector line (set rest)";
const READ_BOTH = new Set(["name + collector line", "collector line + name rest", HOW_REST]);
// H2 (lead 26.11.2026, Gordon's phone run on 139: swapping cards in the hand gained nothing – the look under „counted“
// read the new card's name, number and set right and ended with „looking“; it counted one whole round later, 1.6–4.5 s):
// the look itself counts when it read the name AND the collector line (READ_BOTH, as H1a) of a card with ANOTHER NAME
// than the counted one. Another print of the same name still takes the second reading (one misread digit of the
// number must never count the card lying there once more). ?recount=0 only for measuring: as before H2
const RECOUNT = (() => {
  try { return !(globalThis.location && query().get("recount") === "0"); } catch (e) { return true; }
})();
const NAME_SURE = 85;       // the name line against all card names (rapidfuzz ratio, as on the bench) …
const NAME_APART = 4;       // … and the next other name clearly further away
const CARD_PAD = 0.12;      // the straightened card keeps this much (of its size) of the picture around it (the strips
                            // reach a little beyond the card) …
const CARD_MAX = 900;       // … and is at most this tall (px) – the camera's own size when smaller

let ort = null, session = null, inputName = "pixel_values";
let fpUrls = null, fpLoading = null, fpUsed = 0, fpFailed = -Infinity;
let fpGen = 0;          // a load belongs to the game it began for (switchTo counts on): a late one of another is dropped
let fpAlive = 0, fpStep = "";   // the running load's last sign of life (ms) and the step it is at (the log says it)
let fpStuck = null;     // a load given up (FP_STALL) that hasn't ended yet
let fpGaveUp = false;   // the last load was given up: the lines alone until one works
// P8 (lead 22.11.2026): when and why the fingerprint loaded, and how long it took – the debug display shows it
let fpWhy = "early (enough memory)", fpLoad = null;
let fpLoader = () => loadFp(), fpStallMs = FP_STALL;   // tests: a fake load, a short limit (_fpTest)
// FP-ADD (docs/FP-ADD-FORMAT.md): the add-on that belongs to this main index – {url, count, dead} or null
let fpAdd = null;
let addGap = false;   // an FP-ADD add-on is listed but not merged: its new prints are unknown – no name alone
export const _addGap = v => { addGap = v; };   // tests only: an add-on that was listed but not merged
let rows = null, scale = null, cards = null, dim = 384, count = 0, groups = null;
// the card row of each index row – a game with one fingerprint per image, not per print (Yu-Gi-Oh!); null = the same
let fpCard = null;
let setInfo = null;      // what a profile knows per set from meta.sets (Pokémon: sizes – games/pokemon.js narrow)
let canvas = null, ctx = null;   // created on the first frame (the module also loads without a page: tests in Node)
let byFace = null, bySN = null, sets = null, namesByLen = null;   // lookups for the lines (load())
// the names as the name line is compared with them (the profile's fold: Yu-Gi-Oh!'s small caps read as capitals,
// spaces lost – "BLUE-EYESWHITEDRAGON") -> the name
let nameKey = null;
const fold = t => game.fold ? game.fold(t) : t;
// printed names in other languages (tools/web_index.py names-<lang>, the profile's nameLangs): "Sonniges Marschland"
// -> "Sunlit Marsh"; a language is loaded when the browser speaks it or a collector line shows it ("FIC • DE")
let printed = null, nameUrls = {};
// spellings that stand for two DIFFERENT cards (a printed name = another card's English name, also only after the
// profile's fold – French „Vendetta“ is Vengeance): never the name alone (lead 22.11.2026, Kapitälchen-Lücke)
let clashKeys = new Set();
const namesIn = new Map();   // lang -> its loading (once – a failed one isn't fetched again every frame)
const namesDone = new Set();   // … the languages whose names are in (a failed or running one blocks the name alone)
let lastKey = null;           // the spelling nameIn matched last (the name alone checks its neighbours)
let lastThumb = null, holds = 0, lastRead = null;
// the card search only when the picture changed (findgate.js); for the frame it was searched in
const gate = new FindGate();
let gateRect = "";
// an empty picture (few edges, as empty() reads the frame) needs no search at all
const EMPTY_FIRST = true;
let line = {code: null, nums: [], lang: null};   // the collector line of the running scan (its language -> entry.lang)
let lastId = null, lastName = null, history = [], counted = false;
// P9: the last line-alone reading still waiting for its second ({row, at: [x, y, height]}), rounds read again meanwhile
let aloneHit = null, aloneWaits = 0;
// 128 (3a, phone 25.11.2026: a first reading that gave nothing went straight on to the fingerprint and the image match –
// 3–7 s without a decision – and the NEXT reading counted): with ?reread=1 a phone reads the lines once more first. Once
// per card (reread, reset with the card: empty picture, another place, another face, a decision, forget). It never
// changes WHAT counts. A MEASURING SWITCH ONLY, off by default (REREAD_N 0 = the way of 0.9.11.127): on the PC bench it
// showed no gain and cost a card whose line can't be read one failed reading more – estimated +2–3 s on average, up to
// +12 s (labs/scan-live/mess3a/r2). Whether it helps a card lying still, only the phone can show.
const REREAD_N = 0, REREAD_MAX = 2;   // ?reread=<n> counts up to 2 (a typing slip must not read for ever)
let reread = 0;
const ALONE_WAIT_N = 3;   // a phone reads the line again at most this many rounds before the model runs (lead 22.11.2026)
// where the counted card lies (quad centre + height): another card laid somewhere else is a new card even when the
// picture never went empty; the counted one only moved (same id) isn't counted again
let countedAt = null, moved = false;
// 126 (lead 24./25.11.2026, phone: 3 scans a second and a warm device while nothing happens): resting rounds. The whole
// picture as the search gate's thumbnail is the only thing looked at while it stays the same and
//   – the table is empty (the last round said so), or
//   – the counted card lies still and its face was compared and matched since the picture last changed.
// Such a round runs no search, no empty/still check and no face comparison (r.rest), and the page waits longer after it
// (pauseAfter). Any change of the picture (a card laid, taken away, swapped, a hand) ends it with the very next round.
let sameView = false, restEmpty = false, settled = false;
// 131 (Oliver over Gordon, 25.11.2026: does the image comparison eat the time the reading lacks?): ?nofp=1 – A MEASURING
// SWITCH ONLY, off by default (without it everything as 0.9.11.130). With it this session scans like a game without
// fingerprints (profile fingerprint: false – Lorcana's way): the model and its index are neither fetched nor loaded, no
// model run, no image match. It takes ways to count away ("name + fingerprint", "line + fingerprint") and adds none:
// what counts, counts by the reading rules alone; nothing read = "looking", never a question; a name read whose print
// the line doesn't settle asks among that name's prints.
const fpOff = (() => { try { return !!globalThis.location && query().get("nofp") === "1"; } catch (e) { return false; } })();
const hasFp = g => g.fingerprint !== false && !fpOff;
// 132 (Oliver over Gordon, 25.11.2026: a thing that is no card in the picture – a tripod plate – got „which card?“ with
// cards offered; „fatal“): NO OFFER WITHOUT EVIDENCE. Nothing read on the card (no name, no usable collector line) and
// the image comparison not clear (decide() not ok – FP_NAME_GAP – and byPatches() not ok – PATCH_SURE / PATCH_GAP /
// PATCH_ALONE) -> no question, no candidates: „looking“. A clear image without anything read asks as before. The price,
// taken by Oliver: an unreadable card with a weak image gets no question any more – the search is its way.
// … and the brake of both (131's ?nofp=1 and 132): nothing ends such a picture any more (the question used to hold the
// scanner there). After BLANK_N rounds in a row without evidence on a picture staying the same, the rounds rest – no
// search, no reading, no model – for BLANK_REST_MS, then ONE round looks again; without evidence again the rest doubles
// (up to BLANK_REST_MAX). The picture is the whole view's thumbnail at the first such round (findgate's measure):
// any change – a card laid, a hand – ends it with the very next round.
const BLANK_N = 2, BLANK_REST_MS = 4000, BLANK_REST_MAX = 16000;
let blank = 0, blankAt = 0, blankMs = BLANK_REST_MS, blankThumb = null, viewThumb = null;
const blankClear = () => { blank = 0; blankMs = BLANK_REST_MS; blankThumb = null; };
function blankHit() {   // this round ended without evidence
  if (!blankThumb) blankThumb = viewThumb;
  if (++blank < BLANK_N) return;
  if (blank > BLANK_N) blankMs = Math.min(blankMs * 2, BLANK_REST_MAX);
  blankAt = performance.now();
}
const blankRest = now => blankThumb && blank >= BLANK_N && now - blankAt < blankMs;
// 135 (lead 26.11.2026, P0 labs/scan-live/rahmen-p0 and s0314): a round in which nothing was read used to compute to its
// end – model, then the image match of up to three candidates – although the picture had changed long since (Gordon's
// phone: a card lay still 4.2 and 4.4 s while the round of the empty place before it went on). Now such a round looks at
// the picture again BETWEEN its steps – before the model, before the shifted crops, before the image match and before
// each of its candidates, never inside a model run – and gives itself up when the whole view's thumbnail is no longer the
// one of its first picture (findgate's measure, as the search gate and the brake). Giving up returns „looking“ and
// writes NO state: nothing of the old picture can reach the next card (gaveUp below is the only way out – it must stay
// that bare; test/abbruch.test.js). Rounds in which a name or the line was read are not touched: they decide.
// GIVEUP_MAX: a picture that never rests (camera noise, exposure hunting) would never let the model run – after this
// many rounds given up in a row the next one computes to its end.
export const GIVEUP_MAX = 3;
let givenUp = 0;
const STOP = Symbol("the picture changed");
// the picture now against this round's first. onCheck: the replay bench moves its camera picture on here (the page: none)
function viewMoved(video0, onCheck) {
  onCheck?.();
  if (!viewThumb || givenUp >= GIVEUP_MAX) return false;
  const vw = video0.videoWidth || video0.width, vh = video0.videoHeight || video0.height;
  return viewChanged(grey(video0, {x: 0, y: 0, w: vw, h: vh}, GATE_W, GATE_H), viewThumb);
}
function gaveUp(t0) {
  givenUp++;
  return {status: "none", code: "looking", how: "looking … (the picture changed – starting over)", ms: performance.now() - t0, gaveUp: true};
}
const REST_AGE = 10000;           // ms: while resting the search's safety net (findgate MAX_AGE 1.5 s) is this wide
// the page's round time while resting. Measured (labs/scan-live/drossel, sequence "ruhe"): a counted card at 1000 ms starts
// reading a card swapped in up to 0.8 s later, at 500 ms no later than before – and 500 already saves most
export const REST_COUNTED_MS = 500, REST_EMPTY_MS = 250;
// how long the page waits from one round's start to the next (ms): app.js's loop and the replay bench use the same rule
// ?rest=<ms>, ?reread=<n> only for measuring (labs/scan-live/drossel, mess3a; on the phone: cold against cold)
const qms = (k, d) => { const v = globalThis.location ? Number(query().get(k)) : NaN; return globalThis.location && query().has(k) && v >= 0 && v <= 5000 ? v : d; };
// 143 (Oliver over Gordon, 27.11.2026: „the same card counts again only after 2 s WITHOUT A CARD in the picture“; the
// plan and its numbers: labs/scan-live/keine). Until now the counted card was only let go when the search gave no
// outline AND the frame held under 2 % edges (EMPTY_EDGES) – Oliver's mat holds 2.1–6.4 %, and the search often reports
// a false outline on it (a cable, a seam): the same card laid again didn't count. Now also: NOTHING LIKE A CARD in the
// picture, round after round, for GONE_MS and at least GONE_N rounds. A round sees nothing like a card when
//   the frame holds few edges (under GONE_EDGES)  AND  (the search gave no outline  OR  the box around its outline holds
//   few edges too – a false outline on the table).
// Measured (thousandths): a card lying or in the hand 267–395 in its outline's box and 216–294 in the frame; the empty
// mat 23–87 in a false outline's box and 21–64 in the frame; a card pushed aside keeps its outline at 83–352.
// What it does NOT let go: a hand over the card or in the frame (edges), a card pushed aside but still seen (its
// outline), a patterned table (the frame never falls under the limit – there as before 143). One other round in
// between starts the time anew – one blurred picture never does it. It counts nothing itself: it only forgets the
// counted card, exactly as the empty frame does (away()).
// ?gone=0 switches it off, ?gone=<ms> sets the time (measuring only, as ?rest).
export const GONE_EDGES = 0.08, GONE_N = 3;
const GONE_MS = qms("gone", 2000);
// rounds in a row that saw nothing like a card and when the first began; what the last look saw (null: not looked –
// no card is counted, or switched off) as [outline 1/0, edges in its box, edges in the frame] in thousandths
let goneN = 0, goneAt = 0, goneIs = null, goneSaw = null;
// 150 C (Gordon/lead 28.11.2026, labs/scan-live/waerme): A MEASURING SWITCH ONLY, off unless the address says ?onegrab=1
// (no test hook: it works on bentcorner.app). Every stage of a round takes the camera picture itself today – the gate's
// thumbnail, the search, the still check, „still there?“, the face, the straightened strips: each a drawImage(video)
// into a small surface that is read back. On a phone each of them cost 80–300 ms where the PC needs next to nothing
// (Nothing A142, 149: gate 196 · find 306 · gone 169 · face 84 ms – a round under a counted card held in the hand took
// 528–847 ms and the phone computed 84–97 % of the time). With the switch the round takes the camera picture ONCE into
// a surface of its own and every stage reads from that; all of them then see the SAME picture (today a later stage may
// see the next one already). Only „did the picture change while I worked?“ (viewMoved, after the page's onCheck) takes
// the camera picture anew – into the same copy, so the steps after it go on with the newest picture as they do today.
// Off, the round is the one of 149. Whether it helps only a phone can show: timing „grab“ is the one fetch
const ONE_GRAB = (() => { try { return !!globalThis.location && query().get("onegrab") === "1"; } catch (e) { return false; } })();
let grabC = null, grabX = null;
function grab(video) {
  const t0 = performance.now();
  const w = video.videoWidth || video.width, h = video.videoHeight || video.height;
  if (!grabC) { grabC = document.createElement("canvas"); grabX = grabC.getContext("2d", {willReadFrequently: true}); }
  if (grabC.width !== w || grabC.height !== h) { grabC.width = w; grabC.height = h; }
  grabX.drawImage(video, 0, 0, w, h);
  grabC.videoWidth = w; grabC.videoHeight = h;   // the round's log line names the picture's size as a video's
  lap("grab", t0);
  return grabC;
}
// the round's copy and its options: before „did the picture change?“ the copy is taken anew (after the page's own onCheck)
function oneGrab(camera, opts) {
  const copy = grab(camera), page = opts?.onCheck;
  return [copy, {...opts, onCheck: () => { page?.(); grab(camera); }}];
}
export function pauseAfter(r) {
  if (r?.rest) return r.code === "counted" ? qms("rest", REST_COUNTED_MS) : REST_EMPTY_MS;
  return r?.code === "counted" ? 250 : 60;
}
// 124 (Oliver 24.11.2026, Chrome Android: Beorn's Hospitality laid where Ravenhill Flock lay, the picture never empty – 35 s
// on "counted"): the counted card's face as a small grey thumbnail. While counted, a card lying still whose face no longer
// matches it is another card (FACE_N calm frames in a row) -> looked at again; the same card wobbled or tilted matches
// again once it rests, and if it is read anyway, moved + lastId keep it from counting twice
const FACE_W = 16, FACE_H = 22;
const FACE_SAME = 0.15;     // correlation of the two faces (-1..1): below = another card – s0314/o1124: same card down to 0.26 (restless hand), another -0.07–0.03 (labs/scan-live/wechsel)
const FACE_N = 2;
let countedFace = null, faceOff = 0, faceLast = null, faceHold = 0;
// 136 (lead 26.11.2026, Gordon's phone run + labs/scan-live/ausschnitte-135: another card held in the hand in the counted
// one's place – the face comparison called it the same card for 23 s, 58 camera pictures, values 0.22–0.58 against the
// same card's 0.24–0.79; no limit tells them apart, while the text of the new card read right in 53 of the 58 pictures).
// So under „counted“ the lines are read again now and then – only when the whole picture has changed since the last
// look (a card lying still never is: the rest of 126 stays as it is), in a round whose face was compared (calm, or
// HOLD_MAX restless frames), first RECHECK_MS[0] after the count, then – the same card or nothing clear read – after
// the next, longer step. It only READS: no model, no image match, no question, nothing counted, no blankHit. Text that
// names ANOTHER card by the rules that count (a result „ok“ from the lines) lifts „counted“ like a changed face does;
// the next round then reads and counts by the unchanged rules. lastId and askedKey stay: the same card never counts twice.
// ?recheck=<ms> (measuring): one fixed distance instead of the steps; 0 = every compared round (hard test).
export const RECHECK_MS = [700, 1500, 3000, 6000];
let recheckThumb = null, recheckAt = 0, recheckStep = 0;
const recheckWait = () => qms("recheck", RECHECK_MS[Math.min(recheckStep, RECHECK_MS.length - 1)]);
const recheckDue = now => !!(recheckThumb && viewThumb && now - recheckAt >= recheckWait() && viewChanged(viewThumb, recheckThumb));
const recheckArm = () => { recheckThumb = viewThumb; recheckAt = performance.now(); };
// the question asked for the card lying there (its candidates): the same question after a wobble isn't asked again
let askedKey = null;   // the open question: its candidates, sorted, joined by |
const MOVED = 0.35;         // of the card's height

// start log (test): every step of the start and the first scans, kept in localStorage (survives a reload or a crashed
// tab) – /testapp/?startlog shows it at the top of the page, diag().log carries the last lines
const LOG_KEY = "bc-scan-startlog";
const T00 = performance.now();
let logged = 0, fails = 0, unlogged = 0;   // unlogged: scans since the last logged one (P8)
let roundN = 0;   // 136: counts the rounds for the measuring field
// JS memory of the page (Chrome only) – for the start log: where does a phone run out?
const heap = () => performance.memory ? ` [heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB]` : "";

let alive = 0;   // the start's last sign of life (slog, download progress) – the stall guard in init()

const flag = k => { try { return localStorage.getItem(k) === "1"; } catch (e) { return false; } };

// S1 (lead 23.11.2026): the start's steps, each once per page – „start: <step> …“ in the log (its own +ms since the page
// opened), the time itself for the page (BC_SCAN_TIMES: ms from opening the scan page – app.js)
const marks = {};
let markHook = null;
export const startMarks = () => ({...marks});
export function onMark(fn) { markHook = fn; }
export function mark(k, note = "") {
  if (marks[k] != null) return;
  marks[k] = performance.now();
  slog(`start: ${k}${note}`);
  try { markHook?.(k); } catch (e) { /* the page's display only */ }
}

export const ocrRuns = () => Ocr.lastRuns?.() || [];   // M1: the last recognizer runs for the debug text

export function slog(msg) {
  alive = performance.now();
  const line = `${new Date().toISOString().slice(11, 19)} +${Math.round(performance.now() - T00)}ms ${msg}`;
  console.log("[scan]", line);
  try {
    const all = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
    all.push(line);
    localStorage.setItem(LOG_KEY, JSON.stringify(all.slice(-120)));
  } catch (e) { /* private mode */ }
}
export function startLog() {
  try { return JSON.parse(localStorage.getItem(LOG_KEY) || "[]"); } catch (e) { return []; }
}
if (globalThis.document) {
  const mem = performance.memory ? ` heap ${Math.round(performance.memory.usedJSHeapSize / 1e6)}/${Math.round(performance.memory.jsHeapSizeLimit / 1e6)} MB` : "";
  slog(`--- page ${location.pathname}${location.search} | ${navigator.userAgent} | cores ${navigator.hardwareConcurrency} ` +
       `mem ${navigator.deviceMemory || "?"} GB${mem} | isolated ${globalThis.crossOriginIsolated} | ` +
       `sw ${!!navigator.serviceWorker?.controller}`);
  storageCheck(true);
  addEventListener("error", e => slog(`window error: ${e.message} @ ${e.filename}:${e.lineno}`));
  addEventListener("unhandledrejection", e => slog(`unhandled: ${e.reason && (e.reason.stack || e.reason.message || e.reason)}`));
  addEventListener("pagehide", () => slog("pagehide"));
  if (query().has("reset")) {
    try { localStorage.removeItem(RESET_KEY); localStorage.removeItem(NOSW_KEY); localStorage.removeItem(NOSW_WHY_KEY); } catch (e) { /* ignore */ }
    reset("?reset");
  }
  if (query().has("startlog")) {
    const show = () => {
      const pre = document.createElement("pre");
      pre.style.cssText = "position:fixed;inset:0 0 auto 0;max-height:60vh;overflow:auto;z-index:99999;margin:0;" +
                          "padding:8px;background:#000;color:#9f9;font:11px/1.35 monospace;white-space:pre-wrap;user-select:text";
      pre.textContent = startLog().join("\n");
      document.body.append(pre);
    };
    document.readyState === "loading" ? addEventListener("DOMContentLoaded", show) : show();
  }
}
// the page's storage on this phone (diag().storage): ask once that the browser keeps it (persist – otherwise it may
// clear the cache when space runs low), then how much is used of what the browser allows
let store = null;
async function storageCheck(ask = false) {
  try {
    const persisted = ask && navigator.storage?.persist ? await navigator.storage.persist()
                                                        : !!(await navigator.storage?.persisted?.());
    const e = await navigator.storage?.estimate?.();
    if (!e) return;
    store = {usage: Math.round(e.usage / 1e6), quota: Math.round(e.quota / 1e6), persisted};
    slog(`storage ${store.usage}/${store.quota} MB persisted ${persisted}`);
  } catch (err) { /* not offered by this browser */ }
}

let T = null;            // ms per stage of the running scan (r.timing)
const recent = [];       // [time, model runs] of the last scans – runs per second for diag()
const lap = (k, t0) => { if (T) T[k] = (T[k] || 0) + performance.now() - t0; };

function surface(w, h) {
  if (!canvas) {
    canvas = document.createElement("canvas");
    ctx = canvas.getContext("2d", {willReadFrequently: true});
  }
  canvas.width = w; canvas.height = h;
  return ctx;
}

// a failed answer (429/5xx) may sit in the browser's HTTP cache for a year (the server once marked its rejections
// immutable – Chrome on Oliver's Android, 2026-10-27): once more past that cache, which also replaces the bad entry
async function fresh(url) {
  const r = await fetch(url);
  if (r.ok) return r;
  slog(`${url.split("/").pop()}: ${r.status}, once more past the browser cache`);
  return fetch(url, {cache: "reload"});
}

// keep = false: only fetched so the service worker keeps it (offline) – read through and dropped, nothing stays in
// memory; already in the cache = nothing to do
const sizes = new Map();   // url -> {size, raw} of the files list (initSteps)

async function fetchBytes(url, stage, onProgress, keep = true, size = 0) {
  if (!keep && (flag(NOSW_KEY) || globalThis.caches && await within(caches.match(url).catch(() => null), 5000))) {
    onProgress?.(stage, size, size);   // without the service worker nothing keeps it: fetched when needed instead
    return null;
  }
  // A14: each file checked ONCE (scanner 10.11.: not at every start from the cache) – the checked ones are noted;
  // a file the service worker only kept (keep = false: read through, nothing held) is checked at its first real use
  const want = keep ? sizes.get(url)?.sha256 : null;
  const cached = want ? checked().has(want) : false;
  const r = await fresh(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  // /dl/web may send a file gzipped (Content-Encoding – the manifest's "gz"): Content-Length is then the packed size,
  // the body the unpacked bytes ("raw" in the manifest) – progress in packed bytes, the buffer as big as the unpacked
  const known = sizes.get(url);
  const total = known?.raw || Number(r.headers.get("content-length")) || 0;
  const shown = known?.size && known.raw ? known.size / known.raw : 1;
  const reader = r.body.getReader();
  // size known (the usual case): read straight into one buffer – the pieces plus a copy would need the file twice in
  // memory for a moment, too much for a phone with the 43 MB index
  let buf = total && keep ? new Uint8Array(total) : null;
  const parts = [];
  let done = 0;
  for (;;) {
    const {value, done: end} = await reader.read();
    if (end) break;
    if (!keep) { /* dropped */ }
    else if (buf && done + value.length <= total) buf.set(value, done);
    else {
      if (buf) { parts.push(buf.subarray(0, done)); buf = null; }   // longer than announced: pieces after all
      parts.push(value);
    }
    done += value.length;
    alive = performance.now();
    onProgress?.(stage, Math.round(done * shown), Math.round(total * shown));
  }
  if (!keep) return null;
  let out;
  if (buf) out = done === total ? buf : buf.subarray(0, done);
  else {
    out = new Uint8Array(done);
    let at = 0;
    for (const p of parts) { out.set(p, at); at += p.length; }
  }
  if (want && !cached) {
    if (!(await sameSha(out, want))) {
      slog(`${url.split("/").pop()}: file check failed`);
      await forgetCached(url);   // the service worker kept the wrong bytes on the way: gone again
      throw new Error(`${url}: file check failed`);
    }
    noteChecked(want);
  }
  return out;
}

// tests only (A14, scanner 10.11.): one /dl/web file through fetchBytes with its manifest sha256
export async function _fetchChecked(url, sha256) { sizes.set(url, {size: 0, raw: 0, sha256}); return fetchBytes(url, "test", null, true); }

// the sha256 values already checked on this device (the newest 64 – a file's name carries its hash, a new file = new hash)
const CHECKED_KEY = "bc-scan-checked";
function checked() { try { return new Set(JSON.parse(localStorage.getItem(CHECKED_KEY) || "[]")); } catch (e) { return new Set(); } }
function noteChecked(sha) {
  try { localStorage.setItem(CHECKED_KEY, JSON.stringify([...checked().add(sha)].slice(-64))); } catch (e) { /* private mode: checked again next time */ }
}

// the manifest's sha256 – over the unpacked bytes (a file that still came gzipped: unpacked for the check only)
// scanner 10.11.: crypto.subtle exists only in a secure context – over http in the LAN (web_local --lan) nothing is
// checked (said once in the log), as before; on https it is always there. No DecompressionStream (iOS < 16.4): false.
let noCheckSaid = false;
async function sameSha(bytes, want) {
  if (!globalThis.crypto?.subtle) {
    if (!noCheckSaid) { noCheckSaid = true; slog("no file check (not a secure context)"); }
    return true;
  }
  const hex = async b => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), x => x.toString(16).padStart(2, "0")).join("");
  if ((await hex(bytes)) === String(want).toLowerCase()) return true;
  if (!(bytes[0] === 0x1f && bytes[1] === 0x8b)) return false;
  try {
    const raw = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    return (await hex(raw)) === String(want).toLowerCase();
  } catch (e) { return false; }
}
async function forgetCached(url) {
  try { for (const n of await caches.keys()) await (await caches.open(n)).delete(url); } catch (e) { /* no caches */ }
}

// /dl/web sends .json gzipped with Content-Encoding (the browser has unpacked it already), files.json builds the plain
// .json.gz – packed or not
async function gunzipJson(bytes) {
  if (!(bytes[0] === 0x1f && bytes[1] === 0x8b)) return JSON.parse(new TextDecoder().decode(bytes));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(stream).text());
}

// files.json (tools/web_build.py): logical name -> file name with its checksum (the server caches them forever)
export async function files(base = new URL("../", import.meta.url)) {   // the page's folder (this file: recog/)
  const r = await fetch(new URL("files.json", base), {credentials: "same-origin", cache: "no-cache"});
  if (!r.ok) throw new Error(`files.json: ${r.status}`);
  return r.json();
}

// a 65-byte ONNX model (Identity, one float): creating it brings ONNX Runtime up – the .wasm compiled, its threads
const TINY = new Uint8Array([8, 8, 66, 4, 10, 0, 16, 13, 58, 55, 10, 16, 10, 1, 120, 18, 1, 121, 34, 8, 73, 100, 101,
  110, 116, 105, 116, 121, 18, 1, 103, 90, 15, 10, 1, 120, 18, 10, 10, 8, 8, 1, 18, 4, 10, 2, 8, 1, 98, 15, 10, 1, 121,
  18, 10, 10, 8, 8, 1, 18, 4, 10, 2, 8, 1]);
let warming = null;

// Scanner.warm({manifest, base}): only the runtime, no card data, no model – the page calls it when a scan is likely
// soon (a returning user, the app idle). Measured at CPU 4×: the scan's start 0.6 s shorter; ~16 MB wasm memory +
// the compiled code + the threads. Only from the cache (never a 14 MB download for it); never fails – init does
// whatever is left
export function warm({manifest = null, base = new URL("../", import.meta.url)} = {}) {
  if (ort || warming || flag(NOSW_KEY)) return warming || Promise.resolve();
  warming = (async () => {
    if (manifest) base = new URL(manifest.base, location.href);
    const f = manifest ? manifest.files : (await files(base)).files;
    const key = name => f[`common/${name}`] ? `common/${name}` : name;
    if (!f[key("ort")] || !f[key("ort-wasm")]) return;
    const url = name => new URL(f[key(name)].path, base).href;
    if (!globalThis.caches || !await within(caches.match(url("ort-wasm")).catch(() => null), 3000)) return;
    const t0 = performance.now();
    await runtime(url);
    const s = await Ocr.ortGuard(() => ort.InferenceSession.create(TINY, {executionProviders: ["wasm"]}), {ms: Ocr.ORT_CREATE_MS, what: "runtime warm-up"});
    s.release().catch(() => {});
    slog(`warm: runtime up in ${Math.round(performance.now() - t0)} ms${heap()}`);
  })().catch(e => slog(`warm FAILED (init tries again): ${e && (e.message || e)}`));
  return warming;
}

// the step a failed start stopped at – the page can say what's missing: files | runtime | download | cards | ocr | model
// (Scanner.init() rejects with err.step; a download error's message names the file and the HTTP status)
let initStep = "files";

export async function init({game: key = "mtg", onProgress, manifest = null, images = null, quiet = false,
                            base = new URL("../", import.meta.url), noFp = false} = {}) {
  noFallback = !!quiet;
  noEarlyFp = !!noFp;   // preloading in the background (app.js): never the fingerprint ahead
  if (!GAMES[key]) throw Object.assign(new Error(`unknown game ${key}`), {step: "files"});
  if (key !== game.key || cards) switchTo(GAMES[key]);
  const own = typeof images === "string" ? images : images?.[key];
  imgPattern = own || manifest?.img?.[key] || GAMES[key].img || "";
  imgBase = manifest && !own ? new URL(manifest.base, location.href).href : location.href;
  let guard = null;
  try {
    slog(`init: service worker ${flag(NOSW_KEY) ? "off (nosw)" : navigator.serviceWorker?.controller ? "on" : "not yet"}`);
    await Promise.race([initSteps({onProgress, base, manifest}), new Promise((_, no) => {
      guard = setInterval(() => {
        if (performance.now() - alive > STALL_LIMIT) no(new Error(`start hangs (${initStep}, nothing for ${STALL_LIMIT / 1000} s)`));
      }, 1000);
    })]);
    try { localStorage.removeItem(RESET_KEY); } catch (e) { /* ignore */ }
    if (!noFallback) healNosw();
  } catch (e) {
    slog(`init FAILED at ${initStep}: ${e && (e.stack || e.message || e)}`);
    // Magic's card data from /dl/web (0.9.11.104) didn't come (404, 503 „web-zu“, a wrong file): the page's own Magic data
    // as before 104 – once, before any reset (lead 21.11.2026: Magic never depends on /dl/web)
    if (pageRetry(key, manifest, initStep, e)) {
      clearInterval(guard);
      slog("init: /dl/web's Magic data failed – the page's own (files.json) instead");
      return init({game: key, onProgress, manifest: null, images, quiet, base});
    }
    if (e && typeof e === "object" && !e.step) e.step = initStep;
    if (!noFallback && !e?.missing) await fallback(`${initStep}: ${e && (e.message || e)}`);
    throw e;
  } finally {
    clearInterval(guard);
  }
}

// Magic started with /dl/web's files and it failed while fetching or reading the card data – try the page's own: true.
// Never for another game (only /dl/web has its data), never without a manifest (that IS the page's), never for a
// missing runtime/model (the page's own – a second try fails the same)
export function pageRetry(key, manifest, step, e) {
  return key === "mtg" && !!manifest && !e?.missing && (step === "download" || step === "cards");
}

// a failed start's next try (each once, a fresh page): stored state away -> without the service worker -> (one
// thread, the watchdog in initSteps) -> the error on the page
// init({quiet}) – the lab and its helper mode: a failed start only rejects. They share /testapp/ with the app: a reset
// there would clear the app's SCAN° (~94 MB) and its service worker (0.26, ports' find)
let noFallback = false;
async function fallback(why) {
  if (noFallback) return;
  if (!resetDone()) await reset(why);
  if (!flag(NOSW_KEY)) {
    slog(`no service worker from now on (${why}), reload`);
    try { localStorage.setItem(NOSW_KEY, "1"); localStorage.setItem(NOSW_WHY_KEY, String(why).slice(0, 200)); } catch (e) { return; }
    await within(unregister(), 3000);
    restarting("nosw");
    location.reload();
    await new Promise(() => {});
  }
}

// a good start on a phone 0.25 switched off (the mark without a reason – see NOSW_WHY_KEY): the mark away, the
// service worker back (app.js registers it the same way). Once: a real defect sets the mark again, now with its reason
export function healNosw() {
  try {
    if (localStorage.getItem(NOSW_KEY) !== "1" || localStorage.getItem(NOSW_WHY_KEY)) return false;
    localStorage.removeItem(NOSW_KEY);
    localStorage.setItem(NOSW_WHY_KEY, "healed " + new Date().toISOString().slice(0, 10));
  } catch (e) { return false; }
  slog("service worker on again (0.25's mark without a reason)");
  navigator.serviceWorker?.register(new URL("../sw.js", import.meta.url).href, {scope: new URL("../", import.meta.url).href}).catch(() => {});
  return true;
}

// a promise that may never settle (a hanging browser storage): wait for it at most ms
const within = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);

async function unregister() {
  try { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); } catch (e) { /* ignore */ }
}

function resetDone() {
  try { return !!localStorage.getItem(RESET_KEY); } catch (e) { return true; }   // can't remember it: never loop
}

// everything this page stored except the start log and settings: the caches (all bc-scan-*), the service worker – then
// a fresh page fetches the current build from the network (~94 MB once more)
export async function reset(why) {
  slog(`reset (${why}): caches + service worker, reload`);
  try { localStorage.setItem(RESET_KEY, String(Date.now())); localStorage.removeItem(THREADS_KEY); } catch (e) { /* ignore */ }
  // the service worker first (then the reload surely goes to the network), each step at most a few seconds
  await within(unregister(), 3000);
  await within((async () => {
    try { for (const k of await caches.keys()) if (k.startsWith("bc-scan-")) await caches.delete(k); } catch (e) { /* ignore */ }
  })(), 5000);
  restarting("reset");
  location.replace(location.pathname + location.search.replace(/[?&]reset\b[^&]*/, "").replace(/^&/, "?"));
  await new Promise(() => {});
}

// ONNX Runtime Web: the module, its .wasm, the threads
async function runtime(url) {
  slog("init: import ort");
  ort = await import(url("ort"));
  ort.env.wasm.wasmPaths = {wasm: url("ort-wasm"), mjs: url("ort-wasm-mjs")};
  // ORT fetches its .wasm itself: make sure no failed answer is cached for it (fresh() replaces one)
  await fresh(url("ort-wasm")).then(r => r.body?.cancel()).catch(() => {});
  // threads only with cross-origin isolation (COOP/COEP on /testapp/) – otherwise one thread, slower but fine
  let oneThread = false;
  try { oneThread = localStorage.getItem(THREADS_KEY) === "1"; } catch (e) { /* private mode: try threads */ }
  // a phone: 1 (T4 – its reading was fastest with one; every thread costs page memory), a computer 4
  const mobile = navigator.userAgentData?.mobile ?? /Android|iPhone|iPad|Mobile/.test(navigator.userAgent);
  phone = mobile || (!!globalThis.location && query().has("phone"));
  let picked = 0;
  try {
    const t = globalThis.location ? query().get("threads") : null;   // not a test hook: works on bentcorner.app
    if (t === "auto") localStorage.removeItem(THREADS_PICK);
    else if (/^[124]$/.test(t || "")) localStorage.setItem(THREADS_PICK, t);
    picked = Number(localStorage.getItem(THREADS_PICK)) || 0;
  } catch (e) { /* private mode: as before */ }
  ort.env.wasm.numThreads = globalThis.crossOriginIsolated && !oneThread
    ? Math.min(picked || (mobile ? 1 : 4), navigator.hardwareConcurrency || 2) : 1;   // T4 (lead 23.11.2026): a phone reads fastest with 1 (Oliver 1958/2336/2905 ms at 1/2/4)
  // its own worker (see THREADS_KEY) – not after a start that failed, not with ?noproxy (test page)
  ort.env.wasm.proxy = !oneThread && typeof Worker !== "undefined"
    && !(globalThis.location && query().has("noproxy"));
  try {
    const g = globalThis.location ? query().get("gpu") : null;
    gpuWant = g === "ocr";
    if (g === "off") localStorage.removeItem(GPU_MARK);
    gpuLast = gpuStalled(localStorage.getItem(GPU_MARK));
  } catch (e) { /* private mode: no marks */ }
  if (gpuLast) slog(`gpu: THE LAST START WITH ?gpu=ocr STOPPED AT „${gpuLast.step}“ (${gpuLast.when}) – the page froze or was closed there`);
  if (gpuWant) slog("init: gpu wanted for the line reader (?gpu=ocr in this address)");
  gpuTell();
  slog(`init: threads ${ort.env.wasm.numThreads}, proxy ${ort.env.wasm.proxy} (mobile ${mobile}, one-thread mark ${oneThread}), downloads`);
}

// a stored way mark -> {step, when} or null (anything else in the store: nothing)
export function gpuStalled(raw) {
  try {
    const m = JSON.parse(raw || "null");
    if (!m || typeof m.step !== "string" || !Number.isFinite(m.at)) return null;
    return {step: m.step.replace(/[^\w ()-]/g, "").slice(0, 40), when: new Date(m.at).toLocaleString()};
  } catch (e) { return null; }
}
// gpuMark(step) sets the mark, gpuMark(null, step) takes it away – only the one that set it (a reading run may have
// set its own while a step was ending)
let gpuMarked = null;
const gpuMark = (step, mine = gpuMarked) => {
  try {
    if (step) { gpuMarked = step; localStorage.setItem(GPU_MARK, JSON.stringify({step, at: Date.now()})); }
    else if (mine === gpuMarked) { gpuMarked = null; localStorage.removeItem(GPU_MARK); }
  } catch (e) { /* private mode */ }
};
// written only, read nowhere (for a recorder on the phone, as the measuring field): where the reader runs and how the steps went
function gpuTell(note) {
  globalThis.BC_GPU = {way: Ocr.runsOn(), wanted: gpuWant, adapter: gpuAdapter, steps: gpuSteps, off: gpuOff, last: gpuLast};
  if (note != null) gpuNote?.(note);
}
export function onGpu(fn) { gpuNote = fn; }   // the page's loading list shows the step (app.js)
// one painted picture (at most 120 ms – a hidden page paints none)
const painted = () => new Promise(r => {
  const t = setTimeout(r, 120);
  globalThis.requestAnimationFrame?.(() => globalThis.requestAnimationFrame(() => { clearTimeout(t); r(); }));
});
const GPU_STEPS = ["adapter", "runtime", "session", "first run"];
async function gpuStep(name, fn) {
  const row = [name, Math.round(performance.now()), -1];
  gpuSteps.push(row);
  gpuMark(name);
  gpuTell(`${GPU_STEPS.indexOf(name) + 1}/${GPU_STEPS.length} ${name} …`);
  await painted();   // the step's name is on the screen before this thread may block
  try { return await fn(); }
  finally { row[2] = Math.round(performance.now()); gpuMark(null, name); gpuTell(); }
}
export function gpuFailed(what, e) {
  gpuOff = `${what}: ${e && (e.message || e)}`.slice(0, 120);
  gpuMark(null);   // a failure is no freeze
  slog(`gpu: ${what} FAILED – the line reader on wasm until the next start: ${e && (e.message || e)}`);
  gpuTell("off – wasm");
}
// ORT's WebGPU build, or null – brought up once per page (its wasm: 27 MB, the first time from the net)
async function gpuRuntime() {
  if (!gpuWant || gpuOff) return null;
  if (gpuTried) return gpuOrt;
  gpuTried = true;
  try {
    if (!globalThis.navigator?.gpu) throw new Error("no navigator.gpu");
    const adapter = await gpuStep("adapter", () => within(navigator.gpu.requestAdapter().catch(() => null), 5000));
    if (!adapter) throw new Error("no WebGPU adapter");
    gpuAdapter = [adapter.info?.vendor, adapter.info?.architecture].filter(Boolean).join(" ") || "adapter";
    const page = new URL("../", import.meta.url), g = (await files(page)).gpu || {};
    for (const k of ["ort-gpu", "ort-gpu-wasm", "ort-gpu-mjs"]) if (!g[k]) throw new Error(`no ${k} in this build`);
    const url = k => new URL(g[k].path, page).href;
    const m = await gpuStep("runtime", () => Ocr.ortGuard(() => import(url("ort-gpu")), {ms: Ocr.ORT_CREATE_MS, what: "gpu runtime"}));
    m.env.wasm.wasmPaths = {wasm: url("ort-gpu-wasm"), mjs: url("ort-gpu-mjs")};
    m.env.wasm.numThreads = 1;   // WebGPU does the work; no threads, no worker (the GPU device lives on the page)
    m.env.wasm.proxy = false;
    gpuOrt = m;
    slog(`gpu: runtime up (${gpuAdapter})`);
  } catch (e) { gpuFailed("runtime", e); }
  return gpuOrt;
}
// each reading run on WebGPU leaves its mark too (the model's input width; 0: the run is over) – a later freeze is told as well
let gpuRunMark = null;
const gpuRun = w => { if (w) gpuMark(gpuRunMark = `run (width ${w})`); else gpuMark(null, gpuRunMark); };
// the debug field shows the line only then (everyone else's field stays as it was)
export const gpuShown = () => gpuWant || !!gpuLast;
// the debug text: where the reader runs, the steps, a fall back, a freeze of the last start
export const gpuLine = () => `ocr ${Ocr.runsOn()}` + (gpuAdapter ? ` (${gpuAdapter})` : "") +
  (gpuWant ? " · ?gpu=ocr in this address" : " · ?gpu=ocr in the address tries WebGPU for that start") +
  (gpuSteps.length ? " · steps " + gpuSteps.map(([n, a, b]) => `${n} ${b < 0 ? "RUNNING" : `${b - a} ms`}`).join(", ") : "") +
  (gpuOff ? ` · fell back to wasm: ${gpuOff}` : "") +
  (gpuLast ? ` · THE LAST START WITH ?gpu=ocr STOPPED AT „${gpuLast.step}“ (${gpuLast.when})` : "");

async function initSteps({onProgress, base, manifest}) {
  initStep = "files";
  slog("init: files.json");
  // the files: the page's files.json, or a manifest the page already has ({files, base}: /dl/web's, same fields)
  if (manifest) base = new URL(manifest.base, location.href);
  const f = listing = manifest ? manifest.files : (await files(base)).files;
  // the game's data as "<game>/<name>", the shared files as "common/<name>" – both also under the old plain names
  // (builds before the games: Magic's data, the shared files)
  const own = name => f[`${game.key}/${name}`] ? `${game.key}/${name}` : game.key === "mtg" && f[name] ? name : null;
  const key = name => own(name) || (f[`common/${name}`] ? `common/${name}` : name);
  const url = name => new URL(f[key(name)].path, base).href;
  for (const e of Object.values(f)) if (e?.path) {
    const u = new URL(e.path, base);
    // A14 (ports 10.11., scanner's OK): /dl/web's files carry the signed manifest's sha256 (over the unpacked bytes) –
    // checked in fetchBytes; the page's own files are the same build as this code (no check, as before)
    sizes.set(u.href, {size: e.size, raw: e.raw, sha256: u.pathname.startsWith("/dl/web/") ? e.sha256 || null : null});
  }
  // a game without fingerprints (profile fingerprint: false – Lorcana: the line reads the card) needs only
  // its cards
  const fp = hasFp(game);
  for (const k of fp ? ["index", "scale", "meta"] : ["meta"]) {
    // missing: the game isn't in these files (no /dl/web, an old build) – not a broken phone: never a reset
    if (!own(k)) throw Object.assign(new Error(`no ${k} for ${game.key} in this build`), {missing: true});
  }
  // the runtime (and the model) only from the page (logic/scanfiles.js, lead 07.11.: data never replaces code) –
  // missing is "missing", never a reset
  for (const k of fp ? ["ort", "ort-wasm", "ort-wasm-mjs", "model"] : ["ort", "ort-wasm", "ort-wasm-mjs"]) {
    if (!f[key(k)]) throw Object.assign(new Error(`no ${k} in this build`), {missing: true});
  }
  initStep = "runtime";
  // a warm() underway: ONNX Runtime can't be brought up twice at once (one that hangs: the fallback, then without it)
  if (warming && !await within(warming.then(() => true), START_LIMIT)) throw new Error("runtime start hangs (warm)");
  if (!ort) await runtime(url);   // it stays when the game changes
  slog(`init: game ${game.key}`);
  fpUrls = fp ? {model: url("model"), index: url("index")} : null;
  nameUrls = Object.fromEntries((game.nameLangs || []).filter(l => own(`names-${l}`)).map(l => [l, url(`names-${l}`)]));
  initStep = "download";
  // the fingerprint's files only into the cache now (first start: the one download, then offline) – not into memory
  const reader = !Ocr.ready();   // the line reader is the same for all games: once
  let [, , sc, meta, ocr, ocrChars] = await Promise.all([
    fp ? fetchBytes(url("model"), "model", onProgress, false, f[key("model")].size) : null,
    fp ? fetchBytes(url("index"), "index", onProgress, false, f[key("index")].size) : null,
    fp ? fetchBytes(url("scale"), "scale", onProgress) : null,
    fetchBytes(url("meta"), "cards", onProgress),
    reader && f[key("ocr")] ? fetchBytes(url("ocr"), "ocr", onProgress) : null,
    reader && f[key("ocr-chars")] ? fetchBytes(url("ocr-chars"), "ocr-chars", onProgress) : null,
  ]);
  slog(`init: downloaded meta ${meta.length} ocr ${ocr ? ocr.length : 0}${heap()}`);
  // the line reader's session starts now, while the cards unpack: its first start brings the runtime up (the .wasm
  // compiled, the threads), mostly off this thread – measured at CPU 4×: 1.6–2.3 s one after the other, see perf notes
  slog(`init: create ocr session${heap()}`);
  const ocrGpu = ocr && ocrChars ? await gpuRuntime() : null;   // 145: null without ?gpu=ocr (nothing is looked at then)
  const ocrUp = ocrGpu ? gpuStep("session", () => Ocr.init(ort, ocr, JSON.parse(new TextDecoder().decode(ocrChars)), {gpu: ocrGpu, gpuFailed, gpuRun}))
    : ocr && ocrChars ? Ocr.init(ort, ocr, JSON.parse(new TextDecoder().decode(ocrChars))) : null;
  ocrUp?.catch(() => {});   // awaited below (a failure there: scanning without it)
  // S1/S3: the session's time, then one warm-up run in the background (never awaited – the cards unpack meanwhile)
  ocrUp?.then(() => {
    mark("ocrSession");
    const warm = () => Ocr.warm().then(ms => mark("ocrWarm", ` (${Math.round(ms)} ms)`));
    // 145: on WebGPU the first run builds the shaders – the step the PC froze at
    (Ocr.runsOn() === "webgpu" ? gpuStep("first run", warm).then(() => gpuTell(Ocr.runsOn() === "webgpu" ? "on" : "off – wasm")) : warm())
      .catch(e => slog(`ocr warm-up FAILED: ${e && (e.message || e)}`));
  }, () => {});
  initStep = "cards";
  meta = await gunzipJson(meta);
  fpAdd = null; addGap = false;
  // FP-ADD: only the new rows of new card data – both files or none; read after the main index when it is THIS main
  // index (sha256 from the listing – /dl/web's over the unpacked bytes, the page's own: the file). Anything that doesn't
  // fit: a log line, and the main index alone scans as before (never a message to the user)
  if (fp && own("index-add") && own("meta-add")) {
    addGap = true;
    try {
      const add = await gunzipJson(await fetchBytes(url("meta-add"), "cards", onProgress));
      const e = f[key("index-add")], rowsAt = e.raw ?? e.size;
      const why = FpAdd.check(meta, add, f[key("index")].sha256) || (rowsAt !== add.count * add.dim ? "index-add size" : null);
      if (why) slog(`init: FP-ADD ignored (${why})`);
      else {
        await fetchBytes(url("index-add"), "index", onProgress);   // into the cache now like the main index (offline later)
        const m = FpAdd.mergeMeta(meta, add);
        meta = m.meta;
        fpAdd = {url: url("index-add"), count: add.count, dead: m.dead};
        addGap = false;
        slog(`init: FP-ADD ${add.count} rows, ${add.cards.length} cards${m.dead.length ? `, ${m.dead.length} base rows dropped` : ""}`);
      }
    } catch (e) {
      slog(`init: FP-ADD not read (${e && (e.message || e)}) – the main index alone`);
    }
  }
  if (fp) {   // strict check (lead 30.11.): meta + scale with exactly 384, the main index's listed size = its rows × 384 – before any use
    const bad = binCheck(meta, sc, null, null, FP_DIM);
    if (bad) throw binFail(`${game.key} cards`, bad);
    const e = f[key("index")], rowsWant = (meta?.count ?? 0) - (fpAdd?.count ?? 0), at = e ? (e.raw ?? e.size) : null;
    if (at != null && at !== rowsWant * FP_DIM) throw binFail(`${game.key} index`, `listed ${at} bytes, ${rowsWant} rows`);
  }
  await loadSliced(null, sc, meta);
  slog(`init: cards loaded (${count})${heap()}`);
  onProgress?.("start", 0, 1);
  let step = initStep = "ocr";
  const start = (async () => {
    // test page only: ?hangthreads plays a browser whose start hangs with several threads (the fallback above)
    if (globalThis.location && query().has("hangthreads") && ort.env.wasm.numThreads > 1) {
      await new Promise(() => {});
    }
    // the line reader is a help, not a must: when it doesn't start on this phone, the fingerprint alone scans (then
    // it's needed from the start)
    try {
      await ocrUp;
      ocr = null;
      slog(`init: ocr session ${Ocr.ready() ? "ok" : "not in this build"}${heap()}`);
    } catch (e) {
      slog(`init: ocr session FAILED, scanning without it: ${e && (e.message || e)}`);
    }
    if (!Ocr.ready()) {
      if (!fp) throw new Error(`no line reader – ${game.key} has no fingerprint to scan with`);
      step = initStep = "model";
      await loadFp();
    }
  })();
  const threads = ort.env.wasm.numThreads;
  let failed = null;
  const done = await Promise.race([start.then(() => true, e => { failed = e; return true; }),
                                   new Promise(r => setTimeout(() => r(false), START_LIMIT))]);
  if (!done || failed) {
    console.error("scanner start", step, threads, failed);
    slog(`init: ${failed ? "error" : "timeout"} at ${step} with ${threads} threads: ${failed && (failed.message || failed)}`);
    await fallback(`${failed ? "error" : "timeout"} at ${step}`);   // old stored state? no service worker? (first)
    // several threads or the worker don't work in this browser: once more with one thread, on the page itself (a
    if (!noFallback && (threads > 1 || ort.env.wasm.proxy)) {   // fresh page – the runtime can't switch)
      try { localStorage.setItem(THREADS_KEY, "1"); } catch (e) { /* then the error below */ }
      try {
        if (localStorage.getItem(THREADS_KEY) === "1") { restarting("one-thread"); location.reload(); await new Promise(() => {}); }
      } catch (e) { /* then the error below */ }
    }
    throw failed || new Error(`start took too long (${step}, ${threads} thread${threads > 1 ? "s" : ""})`);
  }
  onProgress?.("start", 1, 1);
  slog(`init: done${heap()}`);
  // enough memory: the fingerprint right after the start, from the phone's cache (init fetched it) – the first card
  // that needs it never waits (Web c, lead 15.11.); after the line reader, never both at once (Oliver's Android)
  if (fp && fpEarly() && Ocr.ready() && !noEarlyFp) { fpWhy = "right after the start (enough memory)"; startFp(); }
  // S2 (lead 23.11.2026): the phone's languages' printed names only after the first reading (English names the first
  // card) – or when the page is idle a while (preloading with no card yet); a card read in another language loads its
  // list right away as before (parseLine -> loadNames). Added in slices (addNamesSliced): no long block on the page
  namesLater = [...new Set((navigator.languages || [navigator.language || ""]).map(l => l.slice(0, 2).toLowerCase()))];
  const idle = globalThis.requestIdleCallback || (f => setTimeout(f, 1));
  setTimeout(() => idle(flushNames, {timeout: 2000}), NAMES_LATER_MS);
  // opened in the open (not preloading): someone waits on the scan page – the names right away, as in 0.9.11.116 (lead
  // 23.11.2026: a German phone, the app opened, straight to the scan page: the first card was 0.8–4 s later than in 116)
  if (!noEarlyFp) flushNames();
  storageCheck();
}

// the fingerprint: model + index into memory (from the cache – init fetched them)
async function loadFp() {
  const gen = fpGen, add = fpAdd, urls = fpUrls;
  const step = s => { fpStep = s; fpAlive = performance.now(); };
  const life = () => { fpAlive = performance.now(); };
  step("download");
  const tLoad = performance.now();
  fpLoad = {state: "loading", ms: 0, why: fpWhy};
  slog(`fingerprint: load (${fpWhy})${heap()}`);
  // the add-on's rows may fail (a broken cache, offline and evicted): then without them, never no fingerprint at all
  const [model, index, more] = await Promise.all([fetchBytes(urls.model, "fp", life), fetchBytes(urls.index, "fp", life),
                                                  add ? fetchBytes(add.url, "fp", life).catch(() => null) : null]);
  step("rows");
  {   // strict check (lead 30.11.): the real index bytes = the main index's rows × 384, before the first view on them
    const want = add ? count - add.count : count, bad = dim !== FP_DIM ? `dim ${dim}` : index.byteLength !== want * FP_DIM ? `index ${index.byteLength} bytes` : null;
    if (bad) throw binFail(`${game.key} index`, bad);
  }
  let r = null;
  if (add) {   // FP-ADD: the main index's rows, then the add-on's (a base row with the add-on's id: all 0)
    const n = count - add.count;
    r = FpAdd.withRows(new Int8Array(index.buffer, index.byteOffset, n * dim),
                       more && new Int8Array(more.buffer, more.byteOffset, more.length), add.count, dim, add.dead);
    if (r.dropped) slog(`fingerprint: FP-ADD rows dropped (${r.dropped}) – the main index alone, the add-on's cards by their lines only`);
  }
  step("session");
  const s = await Ocr.ortGuard(() => ort.InferenceSession.create(model, {executionProviders: ["wasm"], graphOptimizationLevel: "all"}),
                                {ms: Ocr.ORT_CREATE_MS, what: "fingerprint session"});
  if (gen !== fpGen) { s.release().catch(() => {}); slog("fingerprint: a late load of another game dropped"); return; }
  rows = r ? r.rows : new Int8Array(index.buffer, index.byteOffset, count * dim);
  session = s;
  inputName = session.inputNames[0];
  fpUsed = performance.now();
  fpGaveUp = false;
  fpLoad = {state: "ready", ms: performance.now() - tLoad, why: fpLoad?.why || fpWhy};
  slog(`fingerprint: ready after ${Math.round(fpLoad.ms)} ms${heap()}`);
}

// true = the fingerprint is there; otherwise its load starts (once – in the background, scans go on with the lines)
function needFp() {
  fpUsed = performance.now();
  if (!session) fpWhy = "the lines didn't settle a card";
  return startFp();
}
// its load started without counting as "used" (a card came into the picture – fpEarly)
function startFp() {
  if (session) return true;
  if (!fpLoading && !fpStuck && performance.now() - fpFailed > FP_RETRY) {
    fpUsed = performance.now();
    fpAlive = performance.now(); fpStep = "start";
    const load = fpLoader();
    let guard = null;
    const stall = new Promise((_, no) => {
      guard = setInterval(() => {
        if (performance.now() - fpAlive > fpStallMs) no(Object.assign(new Error(`gave up at ${fpStep} (no progress for ${fpStallMs / 1000} s)`), {stalled: true}));
      }, Math.min(1000, fpStallMs / 4));
    });
    fpLoading = Promise.race([load, stall]).catch(e => {
      fpFailed = performance.now();
      if (e && e.stalled) {   // the load may still end: then it is used (loadFp sets it), until then no second one
        fpGaveUp = true;
        fpStuck = load;
        load.catch(x => slog(`fingerprint: the given-up load failed too: ${x && (x.message || x)}`))
            .finally(() => { if (fpStuck === load) fpStuck = null; });
      } else if (!session) rows = null;
      fpLoad = {state: "failed", ms: 0, why: fpLoad?.why || fpWhy};
      slog(`fingerprint: load FAILED: ${e && (e.message || e)}${heap()}`);
    }).finally(() => { clearInterval(guard); fpLoading = null; });
  }
  return false;
}
// the fingerprint's load was given up (FP_STALL) and nothing works yet: the lines alone (diag, the page's tests)
export const fpGivenUp = () => fpGaveUp && !session;
// tests only: a fake load (sets fpStep/fpAlive through the step function it gets) and a short stall limit; start() =
// startFp(), state() = what the guard decided
export const _fpTest = (loader, stallMs) => {
  fpLoader = () => loader(s => { fpStep = s; fpAlive = performance.now(); });
  fpStallMs = stallMs; fpLoading = null; fpStuck = null; fpGaveUp = false; fpFailed = -Infinity; session = null;
  return {start: () => startFp(), retryNow: () => { fpFailed = -Infinity; },
          state: () => ({loading: !!fpLoading, stuck: !!fpStuck, gaveUp: fpGaveUp, step: fpStep}),
          done: () => fpLoading || Promise.resolve()};
};

// not used for a while and the lines do the work: give its memory back (needFp() loads it again)
// – except on a device with enough memory (fpEarly): there it stays as long as the scanner is open (Web c, lead 15.11.)
async function idleFp() {
  if (!session || fpLoading || !Ocr.ready() || fpEarly() || performance.now() - fpUsed < FP_IDLE) return;
  const s = session;
  session = null; rows = null;
  try { await s.release(); } catch (e) { /* gone anyway */ }
  slog(`fingerprint: let go after ${FP_IDLE / 1000} s unused${heap()}`);
}

// another game: its profile, and nothing of the last one stays (cards, names, fingerprint, the running card)
function switchTo(g) {
  if (session) { const s = session; session = null; s.release().catch(() => {}); }
  game = g; rows = null; cards = null; fpUrls = null; fpLoading = null; fpFailed = -Infinity; fpAdd = null; addGap = false;
  fpGen++; fpStuck = null; fpGaveUp = false;
  printed = null; namesVer++; nameUrls = {}; namesIn.clear(); namesDone.clear(); refCache.clear(); imgPattern = null; imgBase = null;
  line = {code: null, nums: [], lang: null};
  lastThumb = null; holds = 0; lastId = null; lastName = null; history = []; counted = false; countedAt = null; moved = false; aloneHit = null; aloneWaits = 0; reread = 0; countedFace = null; faceOff = 0; faceHold = 0; askedKey = null;
  goneN = 0; goneIs = null; goneSaw = null;
  gate.reset();
}

// which games SCAN° knows: counts = may count in the web, ready = this build has its data (null: not known yet)
export function games() {
  return Object.values(GAMES).map(g => ({key: g.key, counts: !!g.counts,
    ready: listing ? !!(listing[`${g.key}/meta`] || g.key === "mtg" && listing.meta) : null}));
}

// Strict check of the fingerprint data (lead 30.11.2026 – before the first data-key set, Gordon): BEFORE any access, no copy
// of a big buffer (the index only by its length, never value by value; the scale's 384 values are read once). A signed
// manifest can carry a well-formed sha256 of a malformed file – this catches the shape: dim 384, count, cards / fp,
// scale = 384 finite values > 0 (1536 bytes), index = rows × 384 bytes. -> null when fine, else a short reason.
// rowsWant: the main index's rows (count without an FP-ADD's rows); index/sc may be null (not loaded here). dimWant: the real
// start asks for exactly FP_DIM (init, loadFp); loading() alone checks the shape against m.dim (tests load toy fingerprints)
export const FP_DIM = 384;
export function binCheck(m, sc = null, index = null, rowsWant = null, dimWant = null) {
  if (!m || typeof m !== "object" || !Array.isArray(m.cards)) return "meta";
  const n = m.count;
  if (sc || index || dimWant != null) {   // fingerprint bytes come along, or the real start asks for them (init always hands a fingerprint game's scale over; card-only loads – tests, games without one – skip)
    const d = m.dim;
    if (dimWant != null ? d !== dimWant : !(Number.isInteger(d) && d >= 1 && d <= 4096)) return `dim ${d}`;
    if (!Number.isInteger(n) || n < 1) return `count ${n}`;
    if (m.fp) {   // one row per image (Yu-Gi-Oh!): each row names its card
      if (!Array.isArray(m.fp) || m.fp.length !== n) return "fp length";
      for (let i = 0; i < n; i++) { const c = m.fp[i]; if (!Number.isInteger(c) || c < 0 || c >= m.cards.length) return "fp range"; }
    } else if (m.cards.length !== n) return `cards ${m.cards.length} != count ${n}`;
  }
  if (sc) {
    if (sc.byteLength !== m.dim * 4) return `scale ${sc.byteLength} bytes`;
    const v = new DataView(sc.buffer, sc.byteOffset, sc.byteLength);
    for (let d = 0; d < m.dim; d++) { const x = v.getFloat32(d * 4, true); if (!Number.isFinite(x) || !(x > 0)) return `scale value ${d}`; }
  }
  if (index && index.byteLength !== (rowsWant ?? n) * m.dim) return `index ${index.byteLength} bytes`;
  return null;
}
const binFail = (what, why) => { slog(`${what}: file check failed (${why})`); return new Error(`${what}: file check failed (${why})`); };

// the cards (+ the index when given) in memory (also for tests in Node: load(index bytes, scale bytes, meta object[,
// game key]))
export function load(index, sc, m, key) {
  for (const _ of loading(index, sc, m, key)) { /* all at once */ }
}

// the same in slices of at most SLICE_MS, the page breathing in between (init: 113 000 Magic prints were one task of
// ~0.6 s at CPU 4× – the page froze right after the tap on Scan; performance's web audit 2026-10-29)
const SLICE_MS = 25;
const breathe = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
async function loadSliced(index, sc, m, key) {
  let t = performance.now();
  for (const _ of loading(index, sc, m, key)) {
    if (performance.now() - t < SLICE_MS) continue;
    await breathe();
    t = performance.now();
  }
}

// load's steps: yields every few thousand prints / names (a place to breathe)
function* loading(index, sc, m, key) {
  const bad = binCheck(m, sc, index);   // strict check first: nothing taken over from a malformed file (lead 30.11.)
  if (bad) throw binFail(`${key || game.key} cards`, bad);
  if (key && GAMES[key] && key !== game.key) switchTo(GAMES[key]);
  dim = m.dim; count = m.count; cards = m.cards; fpCard = m.fp || null; setInfo = m.sets || null;
  focusOnly = null; focusKey = null;   // new index: the chosen sets' rows are built again
  if (index) rows = new Int8Array(index.buffer, index.byteOffset, count * dim);
  scale = sc ? new Float32Array(sc.buffer.slice(sc.byteOffset, sc.byteOffset + dim * 4)) : null;
  groups = new Map();   // group number -> rows (prints with the same name + artist)
  byFace = new Map(); bySN = new Map(); sets = new Set();
  const add = (m, k, i) => (m.get(k) || m.set(k, []).get(k)).push(i);
  // 113 000 Magic prints at the scan's start: no string work a print doesn't need (CPU 4×: 0.53 -> see perf notes)
  const setUp = new Map();
  for (let i = 0; i < cards.length; i++) {
    if (i % 2048 === 2047) yield;
    const c = cards[i];
    if (c[4]) add(groups, c[4], i);
    const face = c[1];
    if (face.includes(" // ")) for (const f of face.split(" // ")) add(byFace, f, i);
    else add(byFace, face, i);
    let s = setUp.get(c[2]);
    if (s === undefined) { setUp.set(c[2], s = c[2].toUpperCase()); sets.add(s); }
    let n = c[3];
    if (n[0] === "0") n = n.replace(/^0+/, "");
    if (/[^0-9A-Z]/.test(n)) n = n.toUpperCase();
    add(bySN, s + "|" + n, i);
  }
  namesByLen = []; bagsByLen = []; namesVer++; nameKey = new Map(); soloKeys = null; clashKeys = new Set();
  let k = 0;
  for (const n of byFace.keys()) {
    if (++k % 2048 === 0) yield;
    keyFor(n);
  }
  printed = new Map();
  if (m.aliases) addNames(m.aliases);   // names as the line reads them ("A Case for K9" without its quote marks)
}

// S2: the deferred languages (init) – loaded once, after the first reading or when idle
let namesLater = null, noEarlyFp = false;
const NAMES_LATER_MS = 8000;   // no reading by then (preloading, or nothing in the frame): load them in the page's idle time
export function flushNames() {   // also app.js when the scan loop starts (a German first card: at most a round later)
  const l = namesLater;
  namesLater = null;
  if (l) for (const x of l) loadNames(x);
}
// addNames in slices of SLICE_MS (a whole language: ~40 000 names – one long block at CPU 6×, lead 23.11.)
async function addNamesSliced(pairs) {
  let t = performance.now();
  for (let i = 0; i < pairs.length; i += 2000) {
    addNames(pairs.slice(i, i + 2000));
    if (performance.now() - t > SLICE_MS) { await breathe(); t = performance.now(); }
  }
}
// the fingerprint given back now (the page was in the background a while – app.js; it loads again when needed)
export async function releaseFp() {
  if (!session || fpLoading) return false;
  const s = session;
  session = null; rows = null;
  try { await s.release(); } catch (e) { /* gone anyway */ }
  fpLoad = null;
  slog(`fingerprint: let go (page in the background)${heap()}`);
  return true;
}

// [[printed name, English name], …] -> matched by nameOf like the English names (an English name of the same
// spelling keeps its own card)
export function addNames(pairs) {
  for (const [p, face] of pairs) {
    if (byFace.has(p) && p !== face && byFace.has(face)) clashKeys.add(fold(p));   // the same spelling as another card
    if (byFace.has(p) || printed.has(p) || !byFace.has(face)) continue;
    printed.set(p, face); namesVer++;
    keyFor(p);
  }
}

// a name into the lookup by its folded spelling (the first name of a spelling keeps it)
function keyFor(n) {
  const k = fold(n);
  if (!k) return;
  if (nameKey.has(k)) {   // a spelling already taken: by another card's name? then it's ambiguous (clashKeys)
    const was = nameKey.get(k);
    if ((printed?.get(was) || was) !== (printed?.get(n) || n)) clashKeys.add(k);   // (printed: null while English names load)
    return;
  }
  nameKey.set(k, n); namesVer++;
  soloKeys = null;   // the name alone's neighbours are built again
  (namesByLen[k.length] ||= []).push(k);
}

// a name read but not known while its language's names are still on their way (a German first card): this reading waits for
// them – at most NAMES_WAIT_MS – and then knows it (name + line in one frame, as in 0.9.11.116) instead of reading on
// without it (lead 23.11.2026). The card's own language when its line says it, else the languages still loading.
const NAMES_WAIT_MS = 8000;
export async function namesFor(read, lang) {   // (exported for the tests)
  if (!read) return null;
  const langs = (lang ? [lang] : [...namesIn.keys()]).filter(l => namesIn.has(l) && !namesDone.has(l));
  if (!langs.length) return null;
  const t0 = performance.now();
  let timer = null;
  await Promise.race([Promise.all(langs.map(l => namesIn.get(l))), new Promise(r => { timer = setTimeout(r, NAMES_WAIT_MS); })]);
  clearTimeout(timer);
  const name = nameOf(read);
  slog(`names: the reading waited ${Math.round(performance.now() - t0)} ms for ${langs.join("+")} -> ${name ? "known" : "still unknown"}`);
  return name;
}

function loadNames(lang) {
  if (!nameUrls[lang] || namesIn.has(lang)) return;
  trackNames(lang, fetchBytes(nameUrls[lang], `names-${lang}`).then(gunzipJson));
}

// a language's names on their way (pairs: a promise of [[printed, English], …]); exported for the tests
export function trackNames(lang, pairs) {
  const t0 = performance.now();
  const p = pairs.then(async list => {
    await addNamesSliced(list);
    namesDone.add(lang);
    slog(`names ${lang}: ${list.length}`);
    mark(`names-${lang}`, ` (${Math.round(performance.now() - t0)} ms)`);
  }).catch(e => slog(`names ${lang} FAILED: ${e && (e.message || e)}`));
  namesIn.set(lang, p);
  return p;
}

// ---------- the card's lines -> card ----------
const faces = i => cards[i][1].split(" // ");
const baseNum = n => n.replace(/[^0-9]/g, "").replace(/^0+/, "");
const idBase = i => cards[i][0].replace(/_\d+$/, "");

// rapidfuzz's ratio: 100 · 2·LCS / (len a + len b)
function ratio(a, b) {
  const m = a.length, n = b.length;
  if (!m || !n) return 0;
  let prev = new Uint16Array(n + 1), cur = new Uint16Array(n + 1);
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    }
    [prev, cur] = [cur, prev];
  }
  return 200 * prev[n] / (m + n);
}

// the name line -> a card name (English, also when it's printed in another loaded language), only when it's clearly
// that one (NAME_SURE, the next name NAME_APART behind)
// 146 (lead 28.11.2026, labs/scan-live/runde: the search ran twice per reading round with the same text – once while the
// name line is read (ocr.js isName), once for the match – against ~54 000 names, on a phone ~170–260 ms each): what a
// text gave is remembered (with lastKey, which the name alone needs). The search has no language of its own – it looks
// at every name loaded – so everything remembered goes the moment the names change: a name or a printed name added
// (addNames: a language arrived), the cards loaded again, another game (namesVer). At most NAME_MEMO texts, oldest out
const NAME_MEMO = 64;
const nameMemo = new Map();
let namesVer = 0, memoVer = -1;
export function nameOf(text, full = false) {
  if (full) return nameOfNow(text, true);   // tests only: every name computed, nothing remembered
  if (memoVer !== namesVer) { nameMemo.clear(); memoVer = namesVer; }
  const hit = nameMemo.get(text);
  if (hit) { lastKey = hit[1]; return hit[0]; }
  const name = nameOfNow(text, false);
  if (nameMemo.size >= NAME_MEMO) nameMemo.delete(nameMemo.keys().next().value);
  nameMemo.set(text, [name, lastKey]);
  return name;
}
export const _nameMemo = () => ({size: nameMemo.size, ver: namesVer});   // tests only

function nameOfNow(text, full) {
  // a profile may give other ways to read the line (Pokémon: without the stage label glued to the name)
  if (game.nameTexts) {
    for (const t of game.nameTexts(text)) { const n = nameIn(t, full); if (n) return n; }
    return null;
  }
  return nameIn(text, full);
}

// 146, the filter before the full comparison. ratio(a, b) = 200 · LCS(a, b) / (len a + len b), and a common subsequence
// can't hold a letter more often than BOTH texts hold it: LCS(a, b) <= sum over all letters of min(count in a, count in
// b). That stays true when letters share a bucket (lower case, then char code mod BAG – the sum can only grow), so
//   bound(a, b) = 200 · sum over buckets of min(count a, count b) / (len a + len b)  >=  ratio(a, b)   – always.
// The counts of every name are kept per name length (bagsByLen, built at the first search of that length). A name whose
// bound is under the bar is skipped; its ratio is under the bar too. Counts fit a byte (texts and names over 255
// letters, or a name whose lower case has another length, are not filtered – bagsOf / bagOf give null)
const BAG = 41;
let bagsByLen = [];   // name length -> {n: names counted, data: Uint8Array(n · BAG) | null}
const bagOf = t => {
  const s = t.toLowerCase();
  if (s.length > 255) return null;
  const b = new Uint8Array(BAG);
  for (let i = 0; i < s.length; i++) b[s.charCodeAt(i) % BAG]++;
  return b;
};
function bagsOf(len) {
  const list = namesByLen[len], had = bagsByLen[len];
  if (had && had.n === list.length) return had.data;
  if (len > 255) { bagsByLen[len] = {n: list.length, data: null}; return null; }
  const from = had && had.data ? had.n : 0;
  const data = new Uint8Array(list.length * BAG);
  if (from) data.set(had.data);
  for (let i = from; i < list.length; i++) {
    const s = list[i].toLowerCase();
    if (s.length !== len) { bagsByLen[len] = {n: list.length, data: null}; return null; }
    for (let j = 0, at = i * BAG; j < len; j++) data[at + s.charCodeAt(j) % BAG]++;
  }
  bagsByLen[len] = {n: list.length, data};
  return data;
}
// the buckets a text has letters in – the sum of the minima only needs those
const bagAt = b => { const at = []; if (b) for (let j = 0; j < BAG; j++) if (b[j]) at.push(j); return at; };

function nameIn(text, full = false) {
  lastKey = null;
  text = fold(text.trim());
  if (text.length < 3) return null;
  const lo = Math.floor(text.length * 0.73), hi = Math.ceil(text.length * 1.36);   // ratio >= 85 needs a similar length
  // 146: a name that can't reach NAME_SURE - NAME_APART is not compared. The result is the same as with every name
  // compared: (1) the name found needs ratio >= NAME_SURE, so it is never skipped, and it stays the first of the best
  // (the order is unchanged); (2) another name only keeps it from being found with ratio >= best - NAME_APART >=
  // NAME_SURE - NAME_APART, so no such name is skipped either; (3) when no name reaches NAME_SURE the answer is null
  // with or without the skipped ones
  const tb = full ? null : bagOf(text), tj = bagAt(tb), bar = NAME_SURE - NAME_APART;
  let best = null, bs = 0, second = 0;
  for (let len = lo; len <= hi; len++) {
    const list = namesByLen[len];
    if (!list) continue;
    const bags = tb ? bagsOf(len) : null, both = text.length + len;
    for (let i = 0; i < list.length; i++) {
      if (bags) {
        let c = 0;
        for (let q = 0, at = i * BAG; q < tj.length; q++) { const a = tb[tj[q]], b = bags[at + tj[q]]; c += a < b ? a : b; }
        if (200 * c / both < bar) continue;
      }
      const n = list[i], r = ratio(text, n);
      if (r > bs) { second = bs; bs = r; best = n; } else if (r > second) second = r;
    }
  }
  if (bs < NAME_SURE || second >= bs - NAME_APART) return null;
  lastKey = best;
  const n = nameKey.get(best);
  return printed.get(n) || n;
}

// the name line against the print the collector line alone points to: true when the text reads as a card name
// (NAME_SURE, unique or not) and none of those names is this card's (a face, or a loaded printed name of one).
// Text that is no name at all (rules text, a few letters) never clashes – the line alone stays as it was
export function nameClash(text, row, full = false) {   // full: tests only – every name compared
  if (!text || row == null) return false;
  const t = fold(String(text).trim()).toLowerCase();   // small caps (a token's name) read as capitals
  if (t.length < 3) return false;
  const own = new Set(faces(row));
  const lo = Math.floor(t.length * 0.73), hi = Math.ceil(t.length * 1.36);
  // 146: only a name with ratio >= NAME_SURE does anything here – one whose bound (see nameIn) is under it is skipped
  const tb = full ? null : bagOf(t), tj = bagAt(tb);
  let other = false;
  for (let len = lo; len <= hi; len++) {
    const list = namesByLen[len];
    if (!list) continue;
    const bags = tb ? bagsOf(len) : null, both = t.length + len;   // (bagsOf: only when lower case keeps the length)
    for (let i = 0; i < list.length; i++) {
      if (bags) {
        let c = 0;
        for (let q = 0, at = i * BAG; q < tj.length; q++) { const a = tb[tj[q]], b = bags[at + tj[q]]; c += a < b ? a : b; }
        if (200 * c / both < NAME_SURE) continue;
      }
      const k = list[i];
      if (ratio(t, k.toLowerCase()) < NAME_SURE) continue;
      const n = nameKey.get(k);
      if (own.has(printed.get(n) || n)) return false;
      other = true;
    }
  }
  return other;
}

// P9 (lead 22.11.2026): the name line's rest confirms the card the collector line alone points to – measured against
// runs of whole words of a name („Smaug, the Great Calamity“ -> „greatcalamity“ …), since a misread name is mostly a part
// of it („Creat Calamlly“). Fits when the best run of this card's names (faces, loaded printed names) reaches REST_MIN and
// every run of every OTHER card stays REST_GAP below. Source: labs\scan-live\p9\rest2.out – Oliver's Smaug readings and
// the bench's line-alone rests (14 cases): right rests 7–28 ahead, rules text / noise 0 or behind. Small sample.
const REST_MIN = 70, REST_GAP = 5, REST_LEN = 6;   // ratio (0–100), its lead over the next card, letters at least
const bareRun = t => t.replace(/[^\p{L}\p{N}]/gu, "");
const RUN_WORDS = 3;   // other cards' runs: at most this many words (memory: all runs of en + de were ~28 MB, lead 22.11.)
const runsOf = (k, most = Infinity) => {
  const w = k.split(/[\s,\-]+/).map(bareRun).filter(Boolean), out = new Set();
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j <= Math.min(w.length, i + most); j++) out.add(w.slice(i, j).join(""));
  return out;
};
// other cards' runs by length: runIdx.byLen[len] = {runs: [string], owners: [index into runIdx.names]} – built at the
// first use after load/addNames (only lengths near the rest's are looked at)
let runIdx = null;
export const _runIdxSize = () => runIdx ? runIdx.count : 0;   // tests / measurement only
function buildRuns() {
  const names = [], at = new Map(), byLen = [];
  let count = 0;
  for (const [k, n] of nameKey) {
    const face = printed.get(n) || n;
    let id = at.get(face);
    if (id === undefined) { id = names.length; names.push(face); at.set(face, id); }
    for (const r of runsOf(k.toLowerCase(), RUN_WORDS)) {
      const b = byLen[r.length] ||= {runs: [], owners: []};
      b.runs.push(r); b.owners.push(id); count++;
    }
  }
  return {names, byLen, count, size: nameKey.size};
}
export function restFits(text, row) {
  if (!text || row == null) return false;
  const q = bareRun(fold(String(text)).toLowerCase());
  if (q.length < REST_LEN) return false;
  const own = new Set(faces(row));
  let best = 0;
  for (const [k, n] of nameKey) if (own.has(printed.get(n) || n)) for (const r of runsOf(k.toLowerCase())) best = Math.max(best, ratio(q, r));
  if (best < REST_MIN) return false;
  if (!runIdx || runIdx.size !== nameKey.size) runIdx = buildRuns();
  const lo = Math.floor(q.length * 0.45), hi = Math.ceil(q.length * 2.2), bar = best - REST_GAP;   // others can't reach the bar
  for (let len = lo; len <= hi; len++) {
    const b = runIdx.byLen[len];
    if (!b) continue;
    for (let i = 0; i < b.runs.length; i++) {
      if (own.has(runIdx.names[b.owners[i]])) continue;
      if (ratio(q, b.runs[i]) > bar) return false;
    }
  }
  return true;
}

// P6: a read name + a read set code (or the line's other readings, line.alts) -> the name's only print there, or null. Never
// when a set code one character away (replaced, added, dropped) also holds the name: a single misread letter would count it
const CODE_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
function codesNear(code) {
  const out = new Set();
  for (let i = 0; i < code.length; i++) {
    out.add(code.slice(0, i) + code.slice(i + 1));
    for (const c of CODE_CHARS) out.add(code.slice(0, i) + c + code.slice(i + 1));
  }
  for (let i = 0; i <= code.length; i++) for (const c of CODE_CHARS) out.add(code.slice(0, i) + c + code.slice(i));
  out.delete(code);
  return out;
}
export function nameSet(name, line) {
  const prints = byFace.get(name) || [];
  if (!prints.length) return null;
  for (const {code} of [line, ...(line.alts || [])]) {
    if (!code) continue;
    const fam = new Set(game.twinSets ? game.twinSets(code) : [code]);
    const here = prints.filter(i => fam.has(cards[i][2].toUpperCase()));
    if (here.length !== 1) continue;
    const near = codesNear(code);
    if (prints.some(i => { const c = cards[i][2].toUpperCase(); return !fam.has(c) && near.has(c); })) return null;
    line.hit = {code, lang: line.lang};
    return here[0];
  }
  return null;
}

// ---------- the name alone (Oliver 14.11.2026, lead's rule) ----------
// A name read with no collector line counts on its own – no fingerprint – only when a misread can't have made it:
// the card has exactly one print (after FP-ADD: the merged cards), no other loaded name (English or a loaded printed
// language) is at most SOLO_APART letters away, the line read is exactly the name (bare letters; lead 15.11.: a miscount
// then takes 3 misread letters, not 2), and no name list is
// still loading or failed. Checked at the moment of the decision, for this one name (~5–10 ms, r.timing.solo).
const SOLO_APART = 2;
const SOLO_READ = 0;   // 1 let two lucky misreads through (Cooperate -> "coosecrate" -> Consecrate)
const SOLO_MIN = 5;   // a short name is too easily another one

// Levenshtein distance, given up above cap (-> cap + 1)
export function editDistance(a, b, cap) {
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  let prev = new Uint16Array(b.length + 1).map((_, j) => j), cur = new Uint16Array(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    let low = cur[0];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < low) low = cur[j];
    }
    if (low > cap) return cap + 1;
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

// The distances are always taken on the bare letters and digits, lower case – also in games whose lookup keeps case
// and punctuation (Magic): a read that drops a "!" or a comma must not land on a name that differs only by it.
const bare = t => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
let soloKeys = null;   // bare length -> [[bare spelling, lookup key], …] – built at the first name alone after load/addNames

function soloIndex() {
  if (soloKeys) return soloKeys;
  soloKeys = [];
  for (const k of nameKey.keys()) {
    const b = bare(k);
    (soloKeys[b.length] ||= []).push([b, k]);
  }
  return soloKeys;
}

// may this name count alone? (read = the name line as read, line = the collector line as read)
export function soloName(name, read, line) {
  const key = lastKey;
  if (!name || !key) return false;
  if (clashKeys.has(key)) return false;   // this spelling is also another card's name
  const own = bare(key);
  if (own.length < SOLO_MIN) return false;
  // a name that stands in other cards' type lines (the profile's soloNot, Magic): never alone
  if (game.soloNot && (game.soloNot.has(own) || name.split(" // ").some(f => game.soloNot.has(bare(f))))) return false;
  if ((byFace.get(name) || []).length !== 1) return false;
  if (addGap) return false;   // the add-on's new prints (another print of this name?) aren't in
  if ([...namesIn.keys()].some(l => !namesDone.has(l))) return false;   // a list still loading (or failed)
  if (line.lang && line.lang !== "en" && !namesDone.has(line.lang)) return false;
  if (editDistance(bare(read || ""), own, SOLO_READ) > SOLO_READ) return false;
  const idx = soloIndex();
  for (let len = own.length - SOLO_APART; len <= own.length + SOLO_APART; len++) {
    for (const [b, k] of idx[len] || []) {
      if (k === key) continue;
      const n = nameKey.get(k);
      if ((printed.get(n) || n) === name) continue;   // the same card's name in another language
      if (editDistance(own, b, SOLO_APART) <= SOLO_APART) return false;
    }
  }
  return true;
}

// a reading of the line that can point to prints: a set code – or numbers alone where the game prints no set code
const lineOk = l => !!(l.code || game.anySet && l.nums.length);

// the collector line (its rows as read) -> {code: set code, nums: number candidates, lang} (the game's profile)
export function parseLine(num, set) {
  return game.parseLine(num, set, sets);
}

// 141, the set rest (lead 26.11.2026, the profile's restLine – Magic only): the line's first place read the number but
// the set code without its first character; with the NAME read in this very round the code is still certain when
// exactly one set code among that name's prints fits and the WHOLE number as read (no shortened candidate, no token
// set) is a print of the name in it. Then this is the line – the next place isn't read. -> the line, or null
export function restLine(name, l, setText) {
  if (!game.restLine || !name || l.code || !l.run) return null;
  const hit = game.restLine(setText, new Set((byFace.get(name) || []).map(i => cards[i][2].toUpperCase())));
  const num = l.run.replace(/^0+/, "");
  if (!hit || !num) return null;
  const rest = {code: hit.code, nums: [num], lang: hit.lang, rar: l.rar, run: l.run, alts: [], rest: true};
  return lineRows(name, rest).length ? rest : null;
}

// prints with the same name whose collector line reads the same (the profile's twinSets: Magic's promos P<set>)
function lineTwins(i) {
  const num = (game.lineNum || baseNum)(cards[i][3]), code = cards[i][2].toUpperCase();
  const alt = new Set(game.twinSets ? game.twinSets(code) : [code]);
  return byFace.get(faces(i)[0]).filter(j => idBase(j) !== idBase(i) && alt.has(cards[j][2].toUpperCase())
                                             && (game.lineNum || baseNum)(cards[j][3]) === num);
}

// rows the collector line points to for a name (read, or the fingerprint's): the first number candidate with a print
// of that name. Without a read name (the fingerprint's) only when exactly one candidate fits – never set + number alone
export function lineRows(name, line, sure = true) {
  // a profile may read the row several ways (line.alts – Yu-Gi-Oh!'s code without its hyphen): the first that fits
  // the name; line.hit = that reading (its language goes on the entry)
  // a game whose line has no set code (Pokémon: "025/198" – profile anySet): the name's prints with that number, in
  // any set (several: the fingerprint picks among them, scanOnce)
  for (const {code, nums, lang} of [line, ...(line.alts || [])]) {
    if (!name || !code && !(game.anySet && nums.length)) continue;
    const of = code ? x => bySN.get(`${code}|${x}`) || []
                    : x => (byFace.get(name) || []).filter(i => cards[i][3].replace(/^0+/, "").toUpperCase() === x);
    const hits = nums.map(x => of(x).filter(i => faces(i).includes(name))).filter(r => r.length);
    let rows = sure || hits.length === 1 ? hits[0] || [] : [];
    if (rows.length > 1 && !code && game.narrow) rows = game.narrow(rows, line, {cards, sets: setInfo});
    if (rows.length) { line.hit = {code, lang}; return rows; }
  }
  return [];
}

// all prints of a name for the question, the fingerprint's order first; sets chosen and the card is from there (a list
// ranked among them, focused()): only their prints, and the suggestion's stamped twin in the promo set
export function printsOf(name, list) {
  const seen = new Set(), out = [];
  const row = i => ({set: cards[i][2], number: cards[i][3]});
  const offered = i => !list.focus || focusSets.has(String(cards[i][2]).toLowerCase()) || stampTwins(row(i), row(list[0][0]));
  for (const [i, s] of list) if (faces(i).includes(name) && !seen.has(i)) { seen.add(i); out.push(entry(i, s)); }
  for (const i of byFace.get(name) || []) {
    if (out.length >= ASK_MAX) break;
    if (!seen.has(i) && offered(i)) { seen.add(i); out.push(entry(i)); }
  }
  return out.slice(0, ASK_MAX);
}

// a small grey thumbnail of a part of the picture
function grey(video, r, W, H) {
  const ctx = surface(W, H);
  ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const g = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return g;
}

// does the card lie still? (a small grey thumbnail against the previous frame's)
function still(video, r) {
  const t0 = performance.now();
  const W = 24, H = 33;
  const ctx = surface(W, H);
  ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const g = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  let diff = Infinity;
  if (lastThumb) {
    diff = 0;
    for (let i = 0; i < g.length; i++) diff += Math.abs(g[i] - lastThumb[i]);
    diff /= g.length;
  }
  lastThumb = g;
  lap("gate", t0);
  return diff < STILL_DIFF;
}

function entry(i, score = 0) {
  const [id, name, set, number] = cards[i];
  // the language printed on the card's line – only when that line belongs to this card's set ("" = not read)
  const {code, lang: lg} = line.hit || line;
  const lang = lg && (code === null && game.anySet || code === set.toUpperCase()) ? lg : "";
  return {...game.entry?.(id, cards[i]), image_small: imageUrl(id, cards[i]), id, name, set, number, lang, score,
          row: i, game: game.key};
}

// a print's small image: the pattern (init) filled in – "" when the card data has none ({img} empty)
export function imageUrl(id, row) {
  const pat = imgPattern ?? game.img ?? "";
  const img = row?.[5] ?? "";
  if (!pat || pat.includes("{img}") && !img) return "";
  const k = game.imgId ? game.imgId(id) : id;
  const url = pat.replace(/\{(id|0|1|face|img)\}/g, (_, t) =>
    t === "id" ? k : t === "0" ? k[0] : t === "1" ? k[1] : t === "face" ? (/_1$/.test(id) ? "back" : "front") : img);
  // (logic/off.js) "" when this game's images are switched off, and never a source's own host
  try { return imgGate(new URL(url, imgBase || globalThis.location?.href).href); } catch (e) { return imgGate(url); }
}

// the frame crop and two variants (a little smaller, shifted) – a hand never holds the card exactly
function crops(rect) {
  const out = [rect];
  for (const [dx, dy] of [[0.03, 0.02], [-0.03, -0.02]]) {
    const w = rect.w * 0.94, h = rect.h * 0.94;
    out.push({x: rect.x + (rect.w - w) / 2 + dx * rect.w, y: rect.y + (rect.h - h) / 2 + dy * rect.h, w, h});
  }
  return out;
}

function pixels(video, r) {
  const t0 = performance.now();
  const ctx = surface(SIZE, SIZE);
  ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, SIZE, SIZE);
  const d = ctx.getImageData(0, 0, SIZE, SIZE).data;
  const out = new Float32Array(3 * SIZE * SIZE);
  for (let p = 0, n = SIZE * SIZE; p < n; p++) {
    for (let ch = 0; ch < 3; ch++) out[ch * n + p] = (d[p * 4 + ch] / 255 - MEAN[ch]) / STD[ch];
  }
  lap("crop", t0);
  return out;
}

// edge density of a small grey crop (cheap): the share of its points with an edge
function edgeShare(video, r) {
  const W = 64, H = 88;
  const ctx = surface(W, H);
  ctx.drawImage(video, r.x, r.y, r.w, r.h, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const g = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  let edges = 0;
  for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) {
    const i = y * W + x;
    if (Math.abs(g[i] - g[i - 1]) + Math.abs(g[i] - g[i - W]) > 40) edges++;
  }
  return edges / (W * H);
}

// is there a card at all? (every frame)
function empty(video, r) {
  const t0 = performance.now();
  const share = edgeShare(video, r);
  lap("gate", t0);
  return share < EMPTY_EDGES;
}

// the card is away: the next one may count (also the same card again)
function away() {
  lastId = null; lastName = null; history = []; counted = false; holds = 0; countedAt = null; moved = false; aloneHit = null; aloneWaits = 0; reread = 0;
  countedFace = null; faceOff = 0; faceHold = 0; askedKey = null;
}

// 143: has nothing like a card been in the picture for GONE_MS? Looked at only while a card is counted (or locked after
// it moved); `same` = the picture is the one of the last look (the search gate or the brake said so) – its answer holds
function gone(video, frameRect, quad, same, now) {
  if (!GONE_MS || !counted && lastId == null) { goneN = 0; goneIs = null; goneSaw = null; return false; }
  if (goneIs == null || !same) {
    const t0 = performance.now();
    const frame = edgeShare(video, frameRect), box = quad ? edgeShare(video, boxOf(quad)) : 0;
    lap("gone", t0);
    goneIs = frame < GONE_EDGES && box < GONE_EDGES;
    goneSaw = [quad ? 1 : 0, Math.round(box * 1000), Math.round(frame * 1000)];
  }
  if (!goneIs) { goneN = 0; return false; }
  if (!goneN++) goneAt = now;
  return goneN >= GONE_N && now - goneAt >= GONE_MS;
}

function unit(v) {
  let s = 0;
  for (let k = 0; k < v.length; k++) s += v[k] * v[k];
  s = Math.sqrt(s) || 1;
  return v.map(a => a / s);
}

// model on n prepared images -> {vecs: class tokens (normalized), patches(i): the 256 patch tokens of image i}
async function model(x, n) {
  const t0 = performance.now();
  const out = await Ocr.ortGuard(() => session.run({[inputName]: new ort.Tensor("float32", x, [n, 3, SIZE, SIZE])}), {ms: 2 * Ocr.ORT_RUN_MS, what: "model run"});
  lap("model", t0);
  if (T) T.runs = (T.runs || 0) + n;
  const o = out[session.outputNames[0]];
  const tokens = o.dims.length === 3 ? o.dims[1] : 1;
  const at = i => i * tokens * dim;
  return {
    vecs: Array.from({length: n}, (_, i) => unit(o.data.slice(at(i), at(i) + dim))),
    patches: i => {
      const out = new Float32Array((tokens - 1) * dim);
      for (let t = 1; t < tokens; t++) out.set(unit(o.data.slice(at(i) + t * dim, at(i) + (t + 1) * dim)), (t - 1) * dim);
      return out;
    },
  };
}

async function fingerprints(video, rects) {
  const n = rects.length, x = new Float32Array(n * 3 * SIZE * SIZE);
  rects.forEach((r, i) => x.set(pixels(video, r), i * 3 * SIZE * SIZE));
  return model(x, n);
}

// mean over the crop's patches of the best matching reference patch (both normalized: dot = cosine)
function patchScore(q, r) {
  const n = q.length / dim, m = r.length / dim;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    let best = -1;
    for (let j = 0; j < m; j++) {
      let s = 0;
      for (let d = 0, a = i * dim, b = j * dim; d < dim; d++) s += q[a + d] * r[b + d];
      if (s > best) best = s;
    }
    sum += best;
  }
  return sum / n;
}

// patch tokens of a candidate's image (Scryfall "small" – the images the index was built from), cached
const refCache = new Map();
let lastFetch = 0;
async function refPatches(e) {
  if (refCache.has(e.id)) return refCache.get(e.id);
  const wait = lastFetch + FETCH_GAP - performance.now();
  if (wait > 0) await new Promise(r => setTimeout(r, wait));
  lastFetch = performance.now();
  let out = null;
  try {
    const t0 = performance.now();
    const r = e.image_small ? await fetch(e.image_small, {mode: "cors", credentials: "omit"}) : null;
    const bmp = r?.ok ? await createImageBitmap(await r.blob()) : null;
    lap("download", t0);
    if (bmp) {
      const ctx = surface(SIZE, SIZE);
      ctx.drawImage(bmp, 0, 0, SIZE, SIZE);
      const d = ctx.getImageData(0, 0, SIZE, SIZE).data, n = SIZE * SIZE, x = new Float32Array(3 * n);
      for (let p = 0; p < n; p++) for (let ch = 0; ch < 3; ch++) x[ch * n + p] = (d[p * 4 + ch] / 255 - MEAN[ch]) / STD[ch];
      out = (await model(x, 1)).patches(0);
    }
  } catch (err) { /* offline / blocked: no stage 2 for this one */ }
  if (refCache.size > 200) refCache.delete(refCache.keys().next().value);
  refCache.set(e.id, out);
  return out;
}

// stage 2: the candidates' images decide – the best one only counts when it's clearly the card (PATCH_SURE) and
// clearly ahead of the best candidate with another name (PATCH_GAP). -> {status: "ok", row, sim} or null
async function byPatches(crop, cands, stop = null) {
  const scored = [];
  for (const c of cands.slice(0, PATCH_CANDS)) {
    if (scored.length && stop?.()) return STOP;   // 135: before each further candidate
    const r = await refPatches(c);
    const t0 = performance.now();
    if (r) scored.push([patchScore(crop, r), c]);
    lap("compare", t0);
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b[0] - a[0]);
  const [best, card] = scored[0];
  const other = scored.find(([, c]) => c.name !== card.name);
  if (other ? best < PATCH_SURE || best - other[0] < PATCH_GAP : best < PATCH_ALONE) return null;
  return {status: "ok", row: card.row, sim: best, patch: true};
}

// cosine search in the int8 index -> [[card row, similarity] …] best first. only: fingerprint rows to search among
// (the filtered scan) – its own small loop, the full one stays as it is (performance 03.11.: no branch per row there)
export function search(vec, k = TOPK, only = null) {
  const t0 = performance.now();
  const q = new Float32Array(dim);
  for (let d = 0; d < dim; d++) q[d] = vec[d] * scale[d] / 127;
  if (only) return searchOnly(q, k, only, t0);
  const top = [];   // small sorted list, worst last
  for (let i = 0, at = 0; i < count; i++, at += dim) {
    let s = 0;
    for (let d = 0; d < dim; d++) s += q[d] * rows[at + d];
    if (top.length < k || s > top[top.length - 1][1]) {
      let j = top.length < k ? top.length : k - 1;
      while (j > 0 && top[j - 1][1] < s) { if (j < k) top[j] = top[j - 1]; j--; }
      top[j] = [i, s];
    }
  }
  lap("search", t0);
  return fpCard ? top.map(([i, s]) => [fpCard[i], s]) : top;
}

function searchOnly(q, k, only, t0) {
  const top = [];
  for (let n = 0; n < only.length; n++) {   // ascending rows: the memory is read forwards
    const i = only[n], at = i * dim;
    let s = 0;
    for (let d = 0; d < dim; d++) s += q[d] * rows[at + d];
    if (top.length < k || s > top[top.length - 1][1]) {
      let j = top.length < k ? top.length : k - 1;
      while (j > 0 && top[j - 1][1] < s) { if (j < k) top[j] = top[j - 1]; j--; }
      top[j] = [i, s];
    }
  }
  lap("search-focus", t0);
  return fpCard ? top.map(([i, s]) => [fpCard[i], s]) : top;
}

// "Only these sets" (recognizer.focus_sets, fingerprint.rows_of_sets): the fingerprint rows of these set codes,
// ascending, built once per choice; [] / null = no filter
let focusOnly = null, focusKey = null, focusSets = new Set();
export function setFocus(codes) {
  const key = (codes || []).join(",");
  if (key === focusKey) return;
  focusKey = key;
  focusOnly = null;
  focusSets = new Set((codes || []).map(c => String(c).toLowerCase()));
  if (!key || !cards) return;
  const want = focusSets, out = [];
  for (let j = 0; j < count; j++) {
    const r = fpCard ? fpCard[j] : j;
    if (want.has(String(cards[r][2]).toLowerCase())) out.push(j);
  }
  if (out.length) focusOnly = Int32Array.from(out);
}
export const focusRows = () => focusOnly ? focusOnly.length : 0;

// the prints with the same image as this one (the scanner's image groups: same name + artist) – "Another print" puts
// them first (panels.confusion's aiscan.uncertain_prints); [] before the index is loaded
export function twinIds(id) {
  if (!cards || !groups) return [];
  const want = String(id).replace(/_[^_]*$/, "");
  const i = cards.findIndex(c => String(c[0]).replace(/_[^_]*$/, "") === want);
  const g = i >= 0 ? cards[i][4] : 0;
  return g ? (groups.get(g) || []).map(j => String(cards[j][0]).replace(/_[^_]*$/, "")) : [];
}

// aiscan._stamp_twins: two prints the collector line can't tell apart – the same number apart from a stamp letter
// (46 / 46s, 46p), the promo in "p" + the set or in the set itself. Magic only (Oliver)
export function stampTwins(a, b) {
  if (game.key !== "mtg") return false;
  const base = n => String(n ?? "").toLowerCase().replace(/[sp★†]+$/, "");
  const sa = String(a.set).toLowerCase(), sb = String(b.set).toLowerCase();
  return base(a.number) === base(b.number) && String(a.number) !== String(b.number) && (sa === sb || sa === "p" + sb || sb === "p" + sa);
}
// the stamp's usual place (aiscan.STAMP_BOX: modern prerelease stamps, bottom left of the art), enlarged from the
// frame that is already on the phone – for the print question ("The stamp sits here"); nothing leaves the phone
const STAMP_BOX = [0.04, 0.40, 0.42, 0.62];
function loupeOf(video, r) {
  try {
    const [x0, y0, x1, y1] = STAMP_BOX, sw = (x1 - x0) * r.w, sh = (y1 - y0) * r.h;
    const k = Math.min(4, 420 / Math.max(1, sw)), w = Math.round(sw * k), h = Math.round(sh * k);
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    c.getContext("2d").drawImage(video, r.x + x0 * r.w, r.y + y0 * r.h, sw, sh, 0, 0, w, h);
    return c.toDataURL("image/jpeg", 0.85);
  } catch { return null; }
}

// aiscan._try with focus: the chosen sets' ranking – only where the card is from there (at most FOCUS_EPS behind the
// best overall) and the print has no twin with the same image (those settle as "twins", the focus would hide them)
export function focused(vec) {
  const gl = search(vec);
  if (!focusOnly) return gl;
  const fl = search(vec, TOPK, focusOnly);
  if (!fl.length || !gl.length || gl[0][1] - fl[0][1] > FOCUS_EPS) return gl;
  const g = cards[fl[0][0]][4];
  if (g && (groups.get(g) || []).length > 1) return gl;
  fl.focus = true;   // ranked among the chosen sets (printClear, printsOf)
  return fl;
}

// the name is read and the best print has it: is it clearly this print? (the next print of the same card far enough behind)
export function printClear(list) {
  const [top, sim] = list[0];
  const same = list.slice(1).find(([i]) => cards[i][1] === cards[top][1]);
  return !same || sim - same[1] >= (list.focus ? FOCUS_GAP : FP_PRINT_GAP);
}

// the app's _clear_fingerprint: rank 1 leads the next other card and the next print of the same card
export function decide(lists) {
  const best = lists.reduce((b, l, i) => (l[0][1] > lists[b][0][1] ? i : b), 0);
  const found = lists[best];
  const [top, sim] = found[0];
  const name = cards[top][1];
  const other = found.slice(1).find(([i]) => cards[i][1] !== name);
  const same = found.slice(1).find(([i]) => cards[i][1] === name);
  if (other && sim - other[1] >= FP_NAME_GAP && sim - (same ? same[1] : other[1]) >= FP_PRINT_GAP) {
    return {status: "ok", row: top, sim};
  }
  const seen = new Set(), cands = [];
  for (const [i, s] of lists.flat().sort((a, b) => b[1] - a[1])) {
    if (!seen.has(i)) { seen.add(i); cands.push(entry(i, s)); }
    if (cands.length >= ASK_MAX) break;
  }
  return {status: "ask", cands, sim};
}

// 141 (lead 26.11.2026, „counting faster“): on Gordon's phone a waiting round takes 290–406 ms from round to round while
// scanOnce itself takes 62–96 ms of it (the round field's ms) – the rest lies before it, in the search for the card, and no
// recorder saw it (it samples every 100 ms and misses whole rounds). So the last LAPS_N rounds are kept, each as
// [n, start, end, find, ms, code]: the round's number (as in the round field), performance.now() at the start and the end of scan(),
// the ms of the card search (gate + Quad.find), the ms of scanOnce and the round's code. Numbers and the code only – no
// card, no text that was read. Written only, read nowhere (BC_LAPS, for a recorder on the phone)
// 143: … and behind them what the look for „nothing like a card“ saw in this round (gone() above): outline 1/0, edges in
// its box, edges in the frame (thousandths; -1 each: not looked) and the rounds in a row that saw nothing like a card
// 144 (lead 27.11.2026, before WebGPU is measured on the phone): … and behind those what the reading of this round cost,
// five numbers (readLap below): ms of the name part, ms of the collector line's part, ms of matching (the line parsed, the
// name looked up, its prints found – and the check of a name alone), the recognizer's runs and the ms of those runs
// alone; -1 each in a round that read nothing. ocr.js measured the four already (the debug text shows them), only
// matching is new: two more looks at the clock in a round that reads
// 145: … and last where the line reader ran when the round ended: 0 wasm, 1 webgpu (?gpu=ocr)
const LAPS_N = 50;
const laps = [];
export const readLap = t => t["ocr-runs"] == null ? [-1, -1, -1, -1, -1]
  : [t["ocr-name"] || 0, t["ocr-line"] || 0, (t.match || 0) + (t.solo || 0), t["ocr-runs"], t["ocr-rec"] || 0];
export async function scan(video, frameRect, opts) {
  const tScan = performance.now();
  T = {runs: 0};
  if (ONE_GRAB) [video, opts] = oneGrab(video, opts);   // 150: ?onegrab=1 – the round works on its one copy of the camera picture
  lastRead = null;
  sameView = false;
  let r, quad = null;
  try {
    if (cards) {   // the card anywhere in the picture (the page draws its outline right away)
      const t1 = performance.now();
      const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height;
      const key = [vw, vh, frameRect.x, frameRect.y, frameRect.w, frameRect.h].map(Math.round).join(",");
      if (key !== gateRect) { gate.reset(); gateRect = key; }
      const resting = restEmpty || counted && settled;
      viewThumb = grey(video, {x: 0, y: 0, w: vw, h: vh}, GATE_W, GATE_H);
      if (blankThumb && viewChanged(viewThumb, blankThumb)) blankClear();
      if (blankRest(t1)) {   // 131/132: the picture that gave no evidence, unchanged – rest
        quad = gate.quad;
        r = {status: "none", code: "looking", how: "looking … (resting, no evidence of a card)", ms: performance.now() - t1, rest: true};
      } else if (gate.need(viewThumb, t1, resting ? REST_AGE : undefined, resting ? Infinity : undefined)) {
        quad = EMPTY_FIRST && empty(video, {x: 0, y: 0, w: vw, h: vh}) ? null : Quad.find(video, vw, vh, frameRect, game.aspect);
        gate.store(quad, t1);
      } else { quad = gate.quad; sameView = true; }
      lap("find", t1);
      // 143: nothing like a card for 2 s – the counted card is let go (this round is the empty frame's round)
      if (gone(video, frameRect, quad, sameView || !!r, t1)) {
        away();
        r = {status: "empty", code: "empty", how: "no card in the frame (nothing like a card for a while – the counted one may count again)", ms: performance.now() - t1, gone: true};
      }
      if (quad) opts?.onStage?.({code: "found", quad});
    }
    if (!r) r = await scanOnce(video, frameRect, opts, quad);
    if (!r.gaveUp && (r.status !== "none" || r.code === "counted")) givenUp = 0;   // 135: only rounds given up IN A ROW count
    r.quad = quad;
  } catch (e) {
    if (fails++ < 5) slog(`scan FAILED: ${e && (e.stack || e.message || e)}`);
    if (e?.stalled) stallRecover(e.what);
    T = null;
    throw e;
  }
  if (logged < 8 || (r.status === "ok" || r.status === "ask") && logged < 30) {
    logged++;
    // P8: the rounds in between aren't logged (only the first 8, then ok/ask) – how many there were
    slog(`scan: ${r.status}/${r.code} ${Math.round(r.ms)} ms video ${video.videoWidth}x${video.videoHeight} ` +
         `rect ${Math.round(frameRect.w)}x${Math.round(frameRect.h)} runs ${T.runs}` +
         (T["ocr-runs"] != null ? ` ocr ${T["ocr-runs"]} runs` : "") + (unlogged ? ` · ${unlogged} rounds not logged before` : ""));
    unlogged = 0;
  } else unlogged++;
  if (lastRead) r.read = lastRead;   // what the lines said (debug display)
  r.timing = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Math.round(v)]));
  const now = performance.now();
  recent.push([now, T.runs]);
  while (recent.length && recent[0][0] < now - 5000) recent.shift();
  T = null;
  // 136 (lead 26.11.2026): the round just ended, for a recorder on the phone (Gordon's reads it per camera picture) – the
  // status line shows „looking“ for four different rounds. Written only, read nowhere; no card, no text that was read
  globalThis.BC_ROUND = {n: ++roundN, status: r.status, code: r.code, how: r.how, ms: Math.round(r.ms), rest: !!r.rest, recheck: r.recheck || 0};
  laps.push([roundN, Math.round(tScan), Math.round(now), r.timing.find || 0, Math.round(r.ms), r.code, ...(goneSaw || [-1, -1, -1]), goneN, ...readLap(r.timing), Ocr.runsOn() === "webgpu" ? 1 : 0]);
  if (laps.length > LAPS_N) laps.shift();
  globalThis.BC_LAPS = laps;
  return r;
}

// for the debug display (tap on the status line): why is it slow on this phone?
export function diag() {
  const span = recent.length > 1 ? (recent[recent.length - 1][0] - recent[0][0]) / 1000 : 0;
  let fallback = false;
  try { fallback = localStorage.getItem(THREADS_KEY) === "1"; } catch (e) { /* ignore */ }
  return {isolated: !!globalThis.crossOriginIsolated, threads: ort ? ort.env.wasm.numThreads : 0, backend: "wasm",
          oneThreadFallback: fallback, log: startLog().slice(-12), storage: store, noServiceWorker: flag(NOSW_KEY),
          cores: navigator.hardwareConcurrency || 0, phone, fp: fpLoad, nofp: fpOff, unlogged,
          runsPerSec: span ? +(recent.reduce((n, [, r]) => n + r, 0) / span).toFixed(1) : 0};
}

// the card straightened (quad.js) with a little of the table around it -> {src: canvas, rect: the card in it}
function cardView(video, quad) {
  const t0 = performance.now();
  const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height;
  // only the part of the picture the card is in (+ the pad) is read out
  const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]);
  const mw = (Math.max(...xs) - Math.min(...xs)) * CARD_PAD, mh = (Math.max(...ys) - Math.min(...ys)) * CARD_PAD;
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - mw)), y0 = Math.max(0, Math.floor(Math.min(...ys) - mh));
  const x1 = Math.min(vw, Math.ceil(Math.max(...xs) + mw)), y1 = Math.min(vh, Math.ceil(Math.max(...ys) + mh));
  const ctx = surface(x1 - x0, y1 - y0);
  ctx.drawImage(video, x0, y0, x1 - x0, y1 - y0, 0, 0, x1 - x0, y1 - y0);
  const data = ctx.getImageData(0, 0, x1 - x0, y1 - y0);
  const q = quad.map(([x, y]) => [x - x0, y - y0]);
  const tall = (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2;
  const ch = Math.round(Math.min(CARD_MAX, Math.max(200, tall))), cw = Math.round(ch / game.aspect);
  const k = 1 + 2 * CARD_PAD;
  const rect = {x: cw * CARD_PAD, y: ch * CARD_PAD, w: cw, h: ch};
  // 147: with the lines' reader up only what it reads is straightened now (ocr.js regions, WARP_EDGE pixels around each
  // – drawing a strip larger may look a pixel past its edge); the whole card when someone asks for it: full()
  const parts = Ocr.ready() ? Ocr.regions(rect, game).map(([ax, ay, bx, by]) =>
    [Math.floor(ax) - WARP_EDGE, Math.floor(ay) - WARP_EDGE, Math.ceil(bx) + WARP_EDGE, Math.ceil(by) + WARP_EDGE]) : [];
  const src = Quad.warpPart(data, q, -CARD_PAD, -CARD_PAD, 1 + CARD_PAD, 1 + CARD_PAD, Math.round(cw * k), Math.round(ch * k),
                            parts.length ? parts : null);
  lap("warp", t0);
  return {src, rect, full: () => {
    const t1 = performance.now();
    if (!Quad.warpRest()) return;
    lap("warp", t1);
    if (T) T["warp-rest"] = 1;   // (debug: this round straightened the rest too)
  }};
}
const WARP_EDGE = 8;

// 133 (lead 25./26.11.2026, P0 labs/scan-live/rahmen-p0): how far the outline leans – its long sides against the picture's
// vertical, 0° (upright) … 90° (lying across). A thing that is no card lay across where the cards are laid (a tripod plate,
// Gordon's phone recording: 34.5–75°; on the PC 39–73° in 41 pictures), while every card read or counted lay within 21°
// (10 benches 283 pictures, three recordings 172). Shape alone (side ratio, opposite sides, corners) did not tell them apart.
// So: an outline leaning more than TILT_MAX on which NOTHING is read gets no model run and no image match – the round ends
// after the reading. A leaning card is still read and counts as before (turned bench pictures count up to ~60°); only the
// question for a leaning card with nothing readable is gone. One plate was the only counter-example measured – no more.
export const TILT_MAX = 30;   // degrees: between the cards (≤ 21°) and the plate (≥ 34.5°)
export const tiltOf = q => {
  const dx = q[3][0] - q[0][0] + q[2][0] - q[1][0], dy = q[3][1] - q[0][1] + q[2][1] - q[1][1];
  return Math.atan2(Math.abs(dx), Math.abs(dy)) * 180 / Math.PI;
};
const centre = q => [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4];
const heightOf = q => (Math.hypot(q[3][0] - q[0][0], q[3][1] - q[0][1]) + Math.hypot(q[2][0] - q[1][0], q[2][1] - q[1][1])) / 2;

// a card somewhere else than the counted one lay ([centre x, centre y, height])? – the same picture (findgate.js gives
// the last search's quad again) never is
export function movedAway(quad, at) {
  const c = centre(quad);
  return Math.hypot(c[0] - at[0], c[1] - at[1]) > MOVED * at[2];
}

// the quad's box in the picture (the still gate watches it)
function boxOf(quad) {
  const xs = quad.map(p => p[0]), ys = quad.map(p => p[1]);
  return {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)};
}

// 124: the card's face – the inner part of its box (no background at the corners of a turned card), grey, zero mean
export function faceOf(video, quad) {
  const b = boxOf(quad), mx = b.w * 0.1, my = b.h * 0.08;
  const g = grey(video, {x: b.x + mx, y: b.y + my, w: b.w - 2 * mx, h: b.h - 2 * my}, FACE_W, FACE_H);
  const f = new Float32Array(g.length);
  let m = 0;
  for (let i = 0; i < g.length; i++) m += g[i];
  m /= g.length;
  for (let i = 0; i < g.length; i++) f[i] = g[i] - m;
  return f;
}

// how alike two faces are: their correlation (1 = the same picture, ~0 = unrelated; a flat face counts as unlike)
export function faceCorr(a, b) {
  let ab = 0, aa = 0, bb = 0;
  for (let i = 0; i < a.length; i++) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return aa > 0 && bb > 0 ? ab / Math.sqrt(aa * bb) : 0;
}
const faceSame = () => { const q = Number(query().get("facesame")); return q > -1 && q < 1 && query().has("facesame") ? q : FACE_SAME; };

async function scanOnce(video0, frameRect, {onStage, onCheck} = {}, quad = null) {
  const t0 = performance.now();
  if (!cards || !Ocr.ready() && (!hasFp(game) || !needFp())) {
    return {status: "none", code: "loading", how: "loading", ms: 0};
  }
  await idleFp();
  if (!sameView) { restEmpty = false; settled = false; }
  // 126: the same picture as in the round that found the table empty – nothing to look at
  if (sameView && restEmpty && !quad) return {status: "empty", code: "empty", how: "no card in the frame", ms: performance.now() - t0, rest: true};
  // 126: the counted card lies as it lay when its face was last compared – nothing to look at
  if (sameView && counted && settled) {
    return {status: "none", code: "counted", how: "already counted – take the card away for the next one", ms: performance.now() - t0, rest: true};
  }
  if (!quad && empty(video0, frameRect)) {   // card taken away: the next one may count (also the same card again)
    restEmpty = true;
    away();
    return {status: "empty", code: "empty", how: "no card in the frame", ms: performance.now() - t0};
  }
  if (counted && quad && countedAt) {   // a card somewhere else now: look again (the counted one won't count twice)
    if (movedAway(quad, countedAt)) {
      counted = false; history = []; moved = true; countedAt = null; aloneHit = null; aloneWaits = 0; reread = 0; countedFace = null; faceOff = 0;
    }
  }
  faceLast = null;
  let faceOk = false;
  let recheck = false, recount = false;
  if (counted && quad && countedFace) {   // 124: another card laid in the same place? (only a card lying still is compared)
    // a hand never quite still (Oliver's video: 5 frames a second, hardly ever calm): compared anyway after HOLD_MAX
    // restless frames, like the reading itself; restless frames don't reset the count, a matching face does
    if (still(video0, boxOf(quad)) || ++faceHold >= HOLD_MAX) {
      faceHold = 0;
      const tf = performance.now();
      const c = faceCorr(faceOf(video0, quad), countedFace);
      lap("face", tf);
      faceLast = c;
      faceOff = c < faceSame() ? faceOff + 1 : 0;
      faceOk = faceOff === 0;
      if (faceOff >= FACE_N) {
        slog(`counted: the face changed (${c.toFixed(2)}) – another card? looked at again`);
        counted = false; history = []; moved = true; countedAt = null; aloneHit = null; aloneWaits = 0; reread = 0; countedFace = null; faceOff = 0;
      }
    }
  }
  if (counted) {   // the card lying there is settled: only watch for the frame to empty (battery – no model run)
    if (!countedFace) lastThumb = null;
    settled = faceOk || !countedFace;   // 126: compared and the same card (no face kept: nothing to compare) -> rest
    recheck = !!(quad && countedFace && faceLast != null && recheckDue(t0));   // 136: the lines once more
    if (!recheck) {
    return {status: "none", code: "counted", how: "already counted – take the card away for the next one",
            ms: performance.now() - t0, ...(faceLast != null ? {face: +faceLast.toFixed(3)} : {})};
    }
  }
  if (recheck) onStage = null;   // 136: the status line stays „counted“ while the lines are read
  if (fpEarly() && hasFp(game) && !session) { fpWhy = "a card in the picture (enough memory)"; startFp(); }   // a card in the picture: the fingerprint on its way already
  const calm = still(video0, quad ? boxOf(quad) : frameRect);
  // 136: a look under „counted“ never ends as „hold“ and leaves the hold count alone (its face was compared: calm, or
  // HOLD_MAX restless frames – on a phone the still gate here may see the next camera picture already)
  if (!calm && !recheck && ++holds < HOLD_MAX) {   // moving: nothing to compute yet (the page shows "hold still" from the 2nd time)
    return {status: "none", code: "hold", how: "hold the card still", ms: performance.now() - t0};
  }
  if (calm && !recheck) holds = 0;
  // from here on one card only: the straightened one (name and line can't come from two cards), or the frame's part
  const view = quad ? cardView(video0, quad) : {src: video0, rect: frameRect};
  const video = view.src;
  // 147: the whole straightened card – the fingerprint's crops and the loupe take it; the reading above them only needs
  // its strips (cardView). Every use of `video` below the reading has whole() right before it
  const whole = () => { view.full?.(); };
  frameRect = view.rect;
  // 1) the lines: name + collector line that belong together = this exact print
  let name = null, rowsOfLine = [];
  line = {code: null, nums: [], lang: null};
  if (Ocr.ready()) {
    onStage?.({code: "reading"});   // the status bar: reading the lines
    const t1 = performance.now();
    let readName = null;   // 141: the name this round's reading settled on (the set rest needs it while the line is read)
    const txt = await Ocr.read(video, frameRect, game, {
      isName: t => { const n = nameOf(t); if (n) readName = n; return !!n; },
      isLine: (n, st) => { const l = parseLine(n, st); return lineOk(l) || !!restLine(readName, l, st); }});
    if (txt.name || txt.num) mark("firstRead");
    if (namesLater) flushNames();   // S2: after the first reading
    lap("ocr", t1);
    if (T && txt.stats) {   // P8: what the reading cost – runs, and ms of name / line / the recognizer runs themselves
      T["ocr-runs"] = txt.stats.runs; T["ocr-name"] = txt.stats.nameMs; T["ocr-line"] = txt.stats.lineMs; T["ocr-rec"] = txt.stats.recMs;
      if (txt.stats.capped) T["ocr-cap"] = txt.stats.capped;   // 148: line runs this round did not make (the debug display shows it when it happens)
      if (txt.stats.nameCapped) T["ocr-ncap"] = txt.stats.nameCapped;   // 149: name candidates this round did not read
    }
    const tm = performance.now();   // 144: matching, for the measuring field (readLap)
    line = parseLine(txt.num, txt.set);
    if (line.lang) loadNames(line.lang);   // a card in another language: its names (for this frame, see namesFor)
    name = nameOf(txt.name) || await namesFor(txt.name, line.lang);
    if (!line.code && name && name === readName) line = restLine(name, line, txt.set) || line;   // 141
    lastRead = {...txt, name_as: name || ""};
    rowsOfLine = lineRows(name, line);
    lap("match", tm);
    if (line.lang) lastRead.lang = line.lang;
  }
  let res = null;
  // one print – or several of a game without set codes (Pokémon's reprints with the same number): the fingerprint
  // picks among those below
  const several = name && !line.code && rowsOfLine.length > 1 ? rowsOfLine : null;
  if (name && rowsOfLine.length && !several) res = exact(rowsOfLine[0], 1, line.rest ? HOW_REST : "name + collector line");
  // P6 (lead 22.11.2026, Oliver's Magnificent End: „Magnificen nd · C00 · HOB“ – name and set read, the number lost): the name's
  // only print in that set (with its promo twin set) – unless a set one character away holds the name too (16.5 % of such
  // prints have one: labs/scan-live/p6/setrisk.out). Like the line alone it needs a second reading of the same (alone)
  if (!res && name && line.code && !rowsOfLine.length && game.counts) {
    const row = nameSet(name, line);
    if (row != null) res = {...exact(row, 1, "name + set"), alone: true};
  }
  if (!res && name && !rowsOfLine.length && game.counts) {   // the name alone (soloName) – two frames must agree
    const t2 = performance.now();
    if (soloName(name, lastRead?.name, line)) res = {status: "ok", row: byFace.get(name)[0], sim: 1, solo: true};
    lap("solo", t2);
  }
  // the collector line alone (lead 21.11.2026): no name read, the line points to exactly one print – no model run; two
  // frames must read it the same (below: alone never counts from one frame)
  if (!res && !name && game.counts) {
    const row = lineAlone(line);
    // … unless the name line plainly reads as another card (lead 22.11.2026: a small card, „T 0003“ read as T0001 ->
    // Wall while the name line said SOLDIER – only not clear enough for nameOf, which wants it unique)
    if (row != null && !nameClash(lastRead?.name, row)) {
      // P9 (lead 22.11.2026, Oliver's Smaug: „Creat Calamlly“ + „C0109 · HOB“): the name line's rest plainly fits this card
      // and no other card better – then one frame is enough (rest = the line's card confirmed by what's left of its name)
      const fits = restFits(lastRead?.name, row);
      res = {...exact(row, 1, fits ? "collector line + name rest" : "collector line alone"), alone: !fits};
    }
  }
  // 136: the look under „counted“ ends here – another card named by the lines lifts it, everything else stays
  if (recheck) {
    recheckArm();
    if (res && res.status === "ok" && lastId != null && cards[res.row][0] !== lastId) {
      slog(`counted: the lines read another card (${cards[res.row][1]}) – looked at again`);
      counted = false; history = []; moved = true; countedAt = null; aloneHit = null; aloneWaits = 0; reread = 0; countedFace = null; faceOff = 0;
      // … and what the look read is the FIRST of the two readings that must agree (AGREE): the next round reads again and
      // counts only when it reads the same card – without waiting for a calm picture once more (a hand never is; r1 of
      // labs/scan-live/nachlesen: 8 waiting rounds and two reading rounds passed before the new card counted)
      history = [cards[res.row][0]]; holds = HOLD_MAX;
      recheckThumb = null;
      // H2: name AND collector line of a card with another name – this look counts it (below, by the unchanged rules:
      // nothing between here and „agreed“ runs for a result from the lines, „both“ agrees, the guards after it stay)
      recount = RECOUNT && !!game.counts && !!res.exact && !res.alone && READ_BOTH.has(res.how)
                && lastName != null && cards[res.row][1] !== lastName;
      if (!recount) return {status: "none", code: "looking", how: "looking … (the lines read another card than the counted one)", ms: performance.now() - t0, recheck: 2};
    }
    if (!recount) {
      recheckStep++;
      return {status: "none", code: "counted", how: "already counted – take the card away for the next one", ms: performance.now() - t0, recheck: 1};
    }
  }
  // P9: on a phone, while a line-alone reading waits for its second frame (aloneHit), the next frames read again – no
  // model run in between (Oliver's Smaug 22.11.: model rounds of 3.4 s broke the pair, 14 s and 64 s to count)
  if (!res && phone && aloneHit && !name && aloneWaits < ALONE_WAIT_N && hasFp(game)) {
    aloneWaits++;
    return {status: "none", code: "reading", how: "reading the line again …", ms: performance.now() - t0};
  }
  // 128: the lines gave nothing – with ?reread=1 (measuring switch, off by default) a phone reads once more before the fingerprint
  if (!res && phone && reread < Math.min(REREAD_MAX, qms("reread", REREAD_N)) && hasFp(game)) {
    reread++;
    return {status: "none", code: "reading", how: "reading the lines again …", ms: performance.now() - t0};
  }
  // 2) the fingerprint of the frame crop – as a check of what was read, or alone (loaded when first needed)
  if (!res && !hasFp(game)) {   // nothing to check against: a read name asks among its prints
    if (!name) {
      if (fpOff) blankHit();   // 131: the brake of ?nofp=1 (no name, no decision)
      return {status: "none", code: "looking", how: "looking …", ms: performance.now() - t0};
    }
    res = {status: "ask", cands: printsOf(name, []), sim: 0, code: "unsure"};
  }
  // 133: a leaning outline with nothing read on it – no model, no image match (TILT_MAX); counts towards the rest
  if (!res && !name && !lineOk(line) && quad && tiltOf(quad) > TILT_MAX) {
    blankHit();
    return {status: "none", code: "looking", how: "looking … (leaning outline, nothing read)", ms: performance.now() - t0};
  }
  // still loading: said as such ("Loading a comparison image …"); the card lying there is looked at again next frame
  if (!res && !needFp()) {
    // its load was given up (FP_STALL, the log says where): no "loading" for ever – the lines alone, looking on
    if (fpGivenUp()) return {status: "none", code: "reading", how: "the lines alone (fingerprint given up)", ms: performance.now() - t0};
    return {status: "none", code: "fpload", how: "loading the fingerprint", ms: performance.now() - t0};
  }
  // 135: nothing read – such a round gives itself up between its steps when the picture is no longer its first
  const unread = !res && !name && !lineOk(line);
  if (unread && viewMoved(video0, onCheck)) return gaveUp(t0);
  const all = crops(frameRect);
  if (!res) onStage?.({code: "fingerprint"});   // the lines didn't settle it: the fingerprint runs
  const first = res ? null : (whole(), await fingerprints(video, all.slice(0, 1)));
  let lists = first ? first.vecs.map(focused) : [];
  if (!res && several) {   // name + number read, the number in several sets: the fingerprint's order among them
    const ranked = several.map(i => [i, lists[0].find(([j]) => j === i)?.[1] ?? -1]).sort((a, b) => b[1] - a[1]);
    const [[best, sim], next] = ranked;
    res = sim > 0 && lists[0][0][0] === best && sim - next[1] >= FP_PRINT_GAP
      ? {status: "ok", row: best, sim}
      : {status: "ask", cands: ranked.slice(0, ASK_MAX).map(([i, s]) => entry(i, Math.max(s, 0))), sim, code: "print",
         how: "which print? – please choose"};
  }
  if (!res && (name || lineOk(line))) {
    const [top, sim] = lists[0][0];
    if (name && faces(top).includes(name)) {   // name read and the fingerprint agrees: it decides the print
      res = printClear(lists[0]) ? {status: "ok", row: top, sim}
          : {status: "ask", cands: printsOf(name, lists[0]), sim, code: "print", how: "which print? – please choose"};
    } else if (name) {   // name and fingerprint disagree: ask (never count against what's written on the card)
      const both = [...printsOf(name, lists[0]).slice(0, 3), ...lists[0].map(([i, s]) => entry(i, s))];
      res = {status: "ask", cands: both.filter((c, k) => both.findIndex(d => d.id === c.id) === k).slice(0, ASK_MAX),
             sim, code: "unsure"};
    } else {   // only the collector line: counts when it points to exactly one print of the fingerprint's card
      const m = lineRows(faces(top)[0], line, false);
      if (m.length === 1 || m.length && line.code) res = exact(m[0], sim, "collector line + fingerprint");
    }
  }
  if (!res) res = decide(lists);
  // nothing read and the first crop not clear: the shifted crops, then stage 2 (as before – a clear first crop is 1
  // model run; Web c, lead 15.11.: always 1 for a found card lost the right card in 6 of 240 tilted frames)
  if (res.status !== "ok" && !res.code && !phone) {   // a phone: one model run per frame (21.11.)
    if (unread && viewMoved(video0, onCheck)) return gaveUp(t0);
    lists = lists.concat((whole(), await fingerprints(video, all.slice(1))).vecs.map(focused));
    res = decide(lists);
  }
  // stage 2 – takes a moment on a phone (images + model): say so; not for a game whose images aren't ours (compare)
  if (res.status !== "ok" && !res.code && game.compare !== false && !(phone && (name || lineOk(line)))) {
    if (unread && viewMoved(video0, onCheck)) return gaveUp(t0);
    onStage?.({code: "comparing", how: "comparing card images …"});
    const p = await byPatches(first.patches(0), res.cands, unread ? () => viewMoved(video0, onCheck) : null);
    if (p === STOP) return gaveUp(t0);
    res = p || res;
  }
  if (unread) givenUp = 0;   // 135: this round computed to its end
  // 132: no offer without evidence – nothing read and no clear image: no question, no candidates (see BLANK_N)
  if (res.status !== "ok" && !name && !lineOk(line)) {
    blankHit();
    return {status: "none", code: "looking", how: "looking … (nothing read, no clear image)", ms: performance.now() - t0};
  }
  // the web's rule (WEBAPP-1.0-PLAN §2): nothing read on the card = never counted, only asked (the fingerprint and the
  // image match only order the candidates)
  const ask = (r, extra) => {
    const seen = new Set([r.row]), cands = [entry(r.row, r.sim)];
    for (const [i, s] of lists.flat().sort((a, b) => b[1] - a[1])) {
      if (cands.length >= ASK_MAX) break;
      if (!seen.has(i)) { seen.add(i); cands.push(entry(i, s)); }
    }
    return {status: "ask", cands, sim: r.sim, code: "unsure", how: "not sure which card – please choose", ...extra};
  };
  if (res.status === "ok" && !(name || lineOk(line))) res = ask(res);
  if (res.status === "ok" && !res.exact) {
    const g = cards[res.row][4];
    if (g) {   // other prints with the same image: the phone can't tell them apart – ask, the hit first
      const twins = groups.get(g).filter(i => i !== res.row).slice(0, ASK_MAX - 1);
      res = {status: "ask", cands: [entry(res.row, res.sim), ...twins.map(i => entry(i))], sim: res.sim,
             code: "twins", how: "same image in several prints"};
    }
  }
  // a game not cleared for counting yet (its profile's counts) asks too – held: what it would have counted (the lab
  // measures a game by it)
  if (res.status === "ok" && !game.counts) res = ask(res, {held: res.exact ? "line" : "fingerprint"});
  // stamp twins left to the user: the stamp's place, enlarged (aiscan: out["loupe"]); a back face has no stamp
  if (res.status === "ask" && res.cands.some((a, i) => res.cands.some((b, j) => i < j && stampTwins(a, b)))
      && !/_1$/.test(String(res.cands[0].id))) {
    const lp = (whole(), loupeOf(video, frameRect));
    if (lp) res = {...res, loupe: lp};
  }
  const key = res.status === "ok" ? cards[res.row][0] : res.status === "ask" ? res.cands[0].name : null;
  history = [...history, key].slice(-AGREE);
  // what the lines say exactly (name + collector line, or collector line + fingerprint) needs no second frame; nor
  // does a question among the prints of a READ name (lead 21.11.2026: on a phone two frames took 14 s – the card was
  // gone; a question counts nothing, the user picks). The line alone needs two (a misread digit)
  const named = res.status === "ask" && name && res.cands.some(c => c.row != null && faces(c.row).includes(name));
  // P9 (lead 22.11.2026): the line alone also agrees with its last reading when rounds without a valid line lay between
  // („neutral“) – as long as the card didn't move (movedAway against where the first reading lay) and no other card came
  const again = res.status === "ok" && res.alone && aloneHit && aloneHit.row === res.row && quad && !movedAway(quad, aloneHit.at);
  if (res.alone && !again) { aloneHit = quad ? {row: res.row, at: [...centre(quad), heightOf(quad)]} : null; aloneWaits = 0; }
  // H1a (Oliver over Gordon/lead, 26.11.2026): name AND collector line read = this print – it counts at once, in a
  // restless picture too (until now the first right reading of a card held in the hand waited for a second one: a
  // tripod with the card laid down is the dream case, not the usual one). The price Oliver has seen and taken: a
  // readable card only carried through the picture counts
  const both = res.status === "ok" && res.exact && !res.alone && READ_BOTH.has(res.how);
  const agreed = key && (((res.exact && !res.alone) || named) && calm
                         || both
                         || (history.length === AGREE && history.every(h => h === key)) || again);
  const ms = performance.now() - t0;
  if (!agreed) return {status: "none", code: "looking", how: "looking …", ms};
  if (counted) return {status: "none", code: "counted", how: "already counted – take the card away for the next one", ms};
  if (quad) { countedAt = [...centre(quad), heightOf(quad)]; countedFace = faceOf(video0, quad); faceOff = 0; faceHold = 0; }
  recheckArm();   // 136
  if (res.status === "ok" && moved && cards[res.row][0] === lastId) {   // the counted card, only moved
    counted = true;
    return {status: "none", code: "counted", how: "already counted – take the card away for the next one", ms};
  }
  // looked at again (moved: the face changed or the card was laid elsewhere) but it is the card lying there before – settled
  // already, nothing counted or asked twice (hard test ?facesame=0.99, labs/scan-live/wechsel/hard.out): a question whose
  // candidates hold the counted card, a question sharing a candidate with the open one, or a card the open question offers
  const askKey = res.status === "ask" ? (res.cands || []).map(c => c.id).sort().join("|") : null;
  const id = res.status === "ok" ? cards[res.row][0] : null;
  if (moved && (askKey && (askedKey && res.cands.some(c => askedKey.split("|").includes(c.id)) || lastId && res.cands.some(c => c.id === lastId))
                || id && askedKey && askedKey.split("|").includes(id))) {
    counted = true;
    return {status: "none", code: "counted", how: "already counted – take the card away for the next one", ms};
  }
  askedKey = askKey;
  moved = false; aloneHit = null; aloneWaits = 0; reread = 0;
  if (res.status === "ok") {
    counted = true; lastId = cards[res.row][0]; lastName = cards[res.row][1];
    recheckStep = 0;   // 136: a card counted – the steps start anew
    const code = res.exact || res.solo ? "line" : res.patch ? "image" : "fingerprint";
    return {status: "ok", entry: entry(res.row, res.sim), code, sim: res.sim,
            how: res.exact ? res.how : res.solo ? "name alone (one print)"
               : `${res.patch ? "image match" : "fingerprint"} ${res.sim.toFixed(2)}`, ms, ...(recount ? {recheck: 3} : {})};
  }
  counted = true;   // the question is open for this card – it's settled by confirm() or by taking it away
  recheckThumb = null;   // 136: no look under an open question (125 holds it)
  return {status: "ask", cands: res.cands, code: res.code || "unsure", sim: res.sim,
          how: res.how || "not sure which card – please choose", ms, ...(res.held ? {held: res.held} : {})};
}

// the collector line alone -> the one print it stands for, or null (the profile's lineAlone says which set + number;
// a game without it: never). Exactly one print, never a guess among several
export function lineAlone(line) {
  const at = game.lineAlone?.(line);
  if (!at) return null;
  const rows = bySN.get(`${at.code.toUpperCase()}|${at.num.toUpperCase()}`) || [];
  if (rows.length !== 1) return null;
  line.hit = {code: at.code, lang: line.lang};
  return rows[0];
}

// an exact print from the collector line – unless a promo of the same card reads the same: then ask among them
function exact(row, sim, how) {
  const twins = lineTwins(row);
  if (!twins.length) return {status: "ok", row, sim, exact: true, how};
  return {status: "ask", cands: [entry(row, sim), ...twins.slice(0, ASK_MAX - 1).map(i => entry(i))], sim,
          code: "print", how: "which print? – please choose"};
}

// the user picked a candidate – or none of them / skipped (e = null): either way this card is settled until it's
// taken away (no new question for the same card)
export function confirm(e) {
  counted = true; lastId = e?.id || null; lastName = e?.name || null;
}

export function card(i) { return entry(i); }

export function forget() {
  settled = false; blankClear();
  recheckThumb = null; recheckStep = 0;   // 136
  goneN = 0; goneIs = null; goneSaw = null;   // 143
  counted = false; history = []; lastId = null; lastName = null; moved = false; aloneHit = null; aloneWaits = 0; reread = 0; countedFace = null; faceOff = 0; faceHold = 0; askedKey = null;
}
