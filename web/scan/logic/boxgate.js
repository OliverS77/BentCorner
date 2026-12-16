// The one gate in front of the box (Gordon / legal 12.12.2026, like the PC's net/boxbase.py): nothing goes to /v1
// unless Full Orbit is on AND the age is answered on this device (orbit.isJoined – the same check as „Create account“
// and the ID gate). Both senders ask here before every request: vaultClient (logic/vaultnet.js) and relayClient
// (logic/relay.js) – there is no third one (test/boxgate.test.js keeps it so).
// FREE: what must work outside Full Orbit too – leaving, deleting, reporting and blocking (the PC's CATCHUP plus
// „Delete online“ in every Orbit, legal 08.12.; report and block: legal 12.12.). ONE list, here; a change goes through legal.
export const FREE = new Set([
  "/v1/dev/leave",     // signing this device off
  "/v1/forget",        // „Delete everything, online too“
  "/v1/vault/del",     // „Delete online“ – the backup kept after leaving Full Orbit
  "/v1/rescue/del",    //   and its sealed key
  "/v1/board/del",     // taking back what was shared when Full Orbit is left
  "/v1/report",        // reporting what a friend shared – must always get through
  "/v1/block",         // blocking (and lifting it) – the server must know even after Full Orbit was left
]);
const pathOf = p => { const s = String(p ?? ""); const i = s.search(/[?#]/); return i < 0 ? s : s.slice(0, i); };

// joined on this device? Read fresh each time (the user may switch at any moment); anything unreadable = shut
let joinedFn = async () => {
  try {
    const [S, O] = await Promise.all([import("../store.js"), import("./orbit.js")]);
    return (await O.isJoined(S.store(S.GLOBAL))) === true;
  } catch (e) { return false; }
};
export function _setJoined(fn) { joinedFn = fn; }   // tests: the device's state without a browser store

export class GateError extends Error {
  constructor(path) { super("Full Orbit and the age answer first – nothing sent"); Object.assign(this, { kind: "orbit", status: 0, body: {}, path }); }
}
// L4b fix (lead 13.12.2026): a wipe record that couldn't be read at the start holds back EVERY request, the free ones
// too, until store.finishWipe knows (store.wipeHeld) – never the old account's sync over a cut-off wipe
let heldFn = async () => {
  try { const S = await import("../store.js"); return S.wipeHeld?.() === true; } catch (e) { return false; }
};
export function _setHeld(fn) { heldFn = fn; }   // tests
export class HoldError extends Error {
  constructor(path) { super("a wipe is still to be checked – nothing sent"); Object.assign(this, { kind: "wipe", status: 0, body: {}, path }); }
}
export async function allowed(path) { return FREE.has(pathOf(path)) || (await joinedFn()) === true; }
// before a request: throws GateError (kind „orbit“) when the path is shut – the caller's fetch never runs
export async function check(path) {
  if ((await heldFn()) === true) throw new HoldError(pathOf(path));
  if (await allowed(path)) return;
  try { shutFn?.(pathOf(path)); } catch (e) { /* the page's own trouble – the request stays held back */ }
  throw new GateError(pathOf(path));
}
// the page's hook: called with the path each time a request is held back (app.js leads to the 13+ block after a tap)
let shutFn = null;
export function onShut(fn) { shutFn = fn; }
// what runs by itself in the background (the minute question, the sync, fetching friends' posts) – held back quietly;
// everything else is something the user asked for
export const QUIET = new Set(["/v1/poll", "/v1/register", "/v1/fetch", "/v1/ack", "/v1/vault/get", "/v1/vault/put",
  "/v1/board/get", "/v1/dev/list", "/v1/rescue/get"]);
export const quiet = path => { const p = pathOf(path); return QUIET.has(p) || p.startsWith("/v1/key/"); };
