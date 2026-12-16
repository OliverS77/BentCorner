// Test hooks (review H3-5, 08.11.2026): ?fresh, ?fakecam, ?autostart, ?download, ?screen, ?reset, ?hangthreads … and
// the tours' globals only on this PC's own test server (localhost) – like ?report. On bentcorner.app a link with them
// does nothing (no wiped SCAN°, no 94 MB on mobile data, no drawn camera counting into the real library).
//   ON        the page runs on localhost
//   query()   the page's URL parameters – without the hooks when not ON
//   fake(n)   globalThis[n] when ON, else null (BC_FAKE_IMG, BC_FAKE_SPHERE)
export const HOOKS = ["fresh", "fakecam", "autostart", "download", "screen", "reset", "startlog", "noproxy", "hangthreads",
  "once", "tilt", "demo", "step", "seed", "report", "phone", "ver"];
export const isLocal = host => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(String(host || ""));
export const ON = typeof location !== "undefined" && isLocal(location.hostname);
export function query(search = typeof location !== "undefined" ? location.search : "", on = ON) {
  const q = new URLSearchParams(search);
  if (!on) for (const k of HOOKS) q.delete(k);
  return q;
}
export const fake = name => (ON ? globalThis[name] ?? null : null);
