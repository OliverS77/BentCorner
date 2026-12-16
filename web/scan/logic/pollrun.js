// Sync without buttons in the app (lead/Oliver 07.11. „einfacher“, PC = web: performance's net/poll_ctl.py): one cheap
// question to the server per minute while the page is used (/v1/poll, logic/pollpace.js), every 15 min when nobody
// touched it for 30 min, nothing while it is hidden – and only when the answer says something changed does the vault
// exchange (logic/syncrunner.js) or the mailbox fetch (pages/relay-ui.js) follow.
//   boot()     once at the start (app.js), again after coupling / switching (it checks what is wanted each time)
//   event()    something the other devices or friends should see now (a log ended, a friend added, a ticket made or
//              sent, just paired): sync at once and ask
//   burst()    after an own friend action (request, accept): ask every 20 s for 5 min
// The old steps (vault every 3 min, mailbox every 3 min) stay as the way back: they run until the first answer, and
// again if the server doesn't know /v1/poll (404/405 – an older server). Hidden: the browser may freeze the page at
// once – own unsent changes go out as far as it lets them (syncrunner.hiding), the rest at the next opening.
import { Pace, wants, seconds, BURST, BURST_FOR } from "./pollpace.js";
import { SYNC, RELAY, SYNC_BASE, RELAY_BASE } from "./buildflags.js";

export const IDLE_AFTER = 30 * 60_000;
let pace = new Pace(), timer = null, busy = false, on = false, unsupported = false, burstUntil = 0, wired = false;
let lastTouch = Date.now(), client = null;
const visible = () => typeof document === "undefined" || document.visibilityState !== "hidden";
const clear = () => { if (timer !== null) { clearTimeout(timer); timer = null; } };

// built: only where the sync or the mailbox is built in AND has a server (the live build: neither – never a question)
let built = (SYNC || RELAY) && !!(SYNC_BASE || RELAY_BASE);
let deps = null;   // tests: {parts, client}
async function parts() {
  if (deps?.parts) return deps.parts();
  const [S, R, U] = await Promise.all([import("../store.js"), SYNC ? import("./syncrunner.js") : null,
    RELAY ? import("../pages/relay-ui.js") : null]);
  return { G: S.store(S.GLOBAL), R, U };
}
// the sync runs here (on, Full Orbit) / the mailbox is on
async function wanted({ R, U }) {
  const sync = !!R?.status().on;
  const mail = U ? await U.relayOn().catch(() => false) : false;
  return { sync, mail };
}
// both old step timers quiet (poll mode) or back (no /v1/poll)
async function quietOld(q) {
  const { R, U } = await parts();
  R?.quiet?.(q);
  U?.quiet?.(q);
}

export async function boot() {
  if (unsupported || !built) return;
  if (!wired && typeof addEventListener === "function") {
    wired = true;
    document.addEventListener("visibilitychange", () => { if (visible()) { lastTouch = Date.now(); ask(); } else clear(); });
    addEventListener("bc-syncevent", () => { event(); });   // a log ended, a ticket sent (scanpanel, trade-offers)
    // the Orbit level changed (profile / setup): the mailbox may be on now without the sync (the first friend) – ask at
    // once instead of waiting for the next start (lead 07.11.: else the old 3-min steps until then)
    addEventListener("bc-orbit", () => { ask(); });
    for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, () => {
      const long = Date.now() - lastTouch >= IDLE_AFTER;
      lastTouch = Date.now();
      if (long) ask();   // the first touch after a long pause: ask now, not in up to 15 min
    }, { passive: true });
  }
  if (on) await quietOld(true);
  ask(3000);
}

// ask at once (or after ms) – unless a question is on its way or the server asked for a pause
export function ask(ms = 0) {
  if (!built || unsupported || busy || !visible()) return;
  clear();
  const hold = pace.holdUntil * 1000 - Date.now();
  timer = setTimeout(tick, Math.max(ms, hold, 0));
}

function schedule() {
  if (unsupported || !visible()) return;
  clear();
  let wait;
  if (Date.now() < burstUntil && !pace.fails) wait = Math.max(BURST, pace.holdUntil - Date.now() / 1000);
  else wait = pace.next(Date.now() - lastTouch < IDLE_AFTER, Math.random() * 2 - 1);
  timer = setTimeout(tick, wait * 1000);
}

async function tick() { return (await import("./idlock.js")).job(tickNow); }   // S7
async function tickNow() {
  timer = null;
  if (!built || busy || unsupported || !visible()) return;
  const P = await parts();
  const w = await wanted(P);
  if (!w.sync && !w.mail) { on = false; return; }   // nothing to ask for: boot() starts again (coupling, the mailbox on)
  const seed = (await P.G.get("settings", "sync_seed").catch(() => null))?.v;
  if (!seed) return schedule();
  busy = true;
  let res = null;
  try {
    if (!client) client = deps?.client || (await import("./vaultnet.js")).vaultClient({ base: SYNC_BASE || RELAY_BASE });
    res = await client.poll(seed);
  } catch (e) {
    busy = false;
    if (e?.status === 404 || e?.status === 405) {   // an older server: the old steps go on as before
      unsupported = true;
      on = false;
      await quietOld(false);
      return;
    }
    if (e?.status === 410 && w.sync) P.R.now();   // this address moved / was removed: the vault path follows it
    pace.failed(e?.retryAfter || 0);
    return schedule();
  }
  busy = false;
  const first = !on;
  on = true;
  pace.ok(seconds(res.every));
  if (first) await quietOld(true);
  const mine = { version: (await P.G.get("settings", "sync_ver").catch(() => null))?.v || 0,
                 guard: (await P.G.get("settings", "sync_guard").catch(() => null))?.v || null, ...w };
  if ("dev_request" in res) await devNote(P.G, res, seed).catch(e => console.info("device requests:", e?.status || e));
  // D: the box's device list changed – the account key is sealed again at the next exchange for a device new there
  if ("reg_version" in res) await (await import("./keyshare.js")).regSeen(P.G, res.reg_version).catch(() => {});
  // .143: the list changed (e.g. „Delete online“ on another device signed this one out) – syncrunner lists before it fetches
  if ("reg_version" in res) P.R?.regNote?.(res.reg_version);
  const go = wants(res, mine);
  // 0.9.15 (box VAULT_NEED_DEV): not enrolled here – no vault_version / box_n came, nothing to compare; an exchange would
  // only get 403 (syncrunner joins first anyway). Enrolled but refused (dropped by „Delete online“): the normal path –
  // syncrunner lists before it fetches. A delete marker: the normal path too (no vault left). PC = web (net/poll_ctl.py)
  if (res.dev_required && !res.deleted && !(await (await import("./devkeys.js")).registered({ seed }).catch(() => false))) {
    go.sync = false;
    go.mail = false;
  }
  // the protection code's state from the poll too (not only from vault/get): a device whose join request waits doesn't
  // exchange – „Your ID“ must still know whether to offer „Take over with protection code“ (library desk-foreign)
  if ("guard" in res) {
    await (await import("./sync.js")).noteGuard(P.G, res).catch(() => {});
    if ((res.guard?.set === true) !== (mine.guard?.set === true)) dispatchEvent(new Event("bc-syncstate"));
  }
  if (go.sync) P.R.now();
  if (go.mail || (w.mail && P.U.autoDue?.())) P.U.pollNow();   // parcels wait, or the shared lists' 5-min step
  schedule();
}

// B5 join requests (box 84c2b58: /v1/poll dev_request): other devices' requests -> settings sync_dev_request (the frame
// „New device“ on Your devices); this device waiting -> sync_join_wait {until} until it is let in (registered) or declined
async function devNote(G, res, seed) {
  const DK = await import("./devkeys.js");
  const me = (await DK.mine()).dev_id, reqs = Array.isArray(res.dev_request) ? res.dev_request : [];
  const others = reqs.filter(r => (r.dev_id || r.dev) !== me).map(r => ({ dev: r.dev_id || r.dev, since: r.since || r.t || 0, until: r.until || 0 }));
  const old = (await G.get("settings", "sync_dev_request").catch(() => null))?.v || [];
  if (JSON.stringify(old) !== JSON.stringify(others)) {
    await G.put("settings", { id: "sync_dev_request", v: others });
    dispatchEvent(new Event("bc-syncstate"));
  }
  const pend = await DK.pending();
  if (!pend) return;
  const mineReq = reqs.find(r => (r.dev_id || r.dev) === me);
  if (mineReq) { await G.put("settings", { id: "sync_join_wait", v: { until: mineReq.until || 0 } }); return; }
  const list = (await DK.listing({ net: client, seed }))?.list || [];
  if (list.some(r => r.dev_id === me)) {   // let in (allowed, or 14 days passed)
    await DK.moved(pend);
    await G.del("settings", "sync_join_wait");
    (await parts()).R?.now?.();   // 0.9.15: now the vault opens for this device (box VAULT_NEED_DEV)
  } else {   // declined: this device doesn't sync; the data here stays
    await G.put("settings", { id: "sync_join_wait", v: { declined: true } });
    const S = await import("../store.js");
    await S.setSync(false);
    (await import("./syncrunner.js")).stop();
  }
  dispatchEvent(new Event("bc-syncstate"));
}

export async function event() {
  if (!built) return;
  const { R } = await parts();
  if (R?.status().on) R.now();
  ask();
}

export function burst() { if (!built) return; burstUntil = Date.now() + BURST_FOR * 1000; ask(); }

// tests only
export function _setDeps(d, b = built) { deps = d; built = b; }
export function _reset() { clear(); pace = new Pace(); busy = false; on = false; unsupported = false; burstUntil = 0; client = null; }
export const _state = () => ({ on, unsupported, busy, fails: pace.fails, timer: timer !== null, built });
export const _tick = () => tick();
