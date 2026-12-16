// S7 (performance's desk-s7-busy 90890c31, lead 08.11., PC = web): an ID switch („Remove device“, „New code“) never
// overlaps a running job (sync exchange, mailbox round, minute question) – in this tab or another one (Web Locks):
//   job(fn)        runs fn under the shared lock; a tab holds ONE shared lock while any of its jobs runs (nested or
//                  side by side – never a second request that could queue behind a waiting switch and hang)
//   idSwitch(fn)   runs fn under the exclusive lock: waits for running jobs at most waitMs (60 s), else throws
//                  {kind: "sync_busy"} and nothing changed; new jobs wait until the switch is through
//   switching()    a switch runs in this tab (a 410 meanwhile changes nothing – rekey.movedAway; the fallback
//                  without Web Locks)
const NAME = "bc-idswitch";
const locks = () => globalThis.navigator?.locks || null;
let depth = 0, held = null, release = null, busy = false;

export const switching = () => busy;

export async function job(fn) {
  const L = locks();
  if (!L) return fn();
  if (depth === 0) {
    held = new Promise(granted => {
      L.request(NAME, { mode: "shared" }, () => new Promise(r => { release = r; granted(); }));
    });
  }
  depth++;
  try { await held; return await fn(); }
  finally { if (--depth === 0) { release?.(); release = null; held = null; } }
}

export async function idSwitch(fn, { waitMs = 60_000 } = {}) {
  const L = locks();
  const run = async () => { busy = true; try { return await fn(); } finally { busy = false; } };
  if (!L) return run();
  const ac = new AbortController(), tm = setTimeout(() => ac.abort(), waitMs);
  try {
    return await L.request(NAME, { mode: "exclusive", signal: ac.signal }, () => { clearTimeout(tm); return run(); });
  } catch (e) {
    if (e?.name === "AbortError") throw Object.assign(new Error("your devices are syncing right now"), { kind: "sync_busy" });
    throw e;
  } finally { clearTimeout(tm); }
}
