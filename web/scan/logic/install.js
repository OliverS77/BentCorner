// The browser's own install offer (Android/Chrome/Edge: beforeinstallprompt) – caught early (app.js imports this first),
// otherwise it is missed before the setup's home screen step. Only kept: shown solely by „Install“ on that step (the
// window is the browser's, no pop-up of ours). iOS has no such event – the step explains Share → Add to Home Screen.
let offer = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); offer = e; });
  window.addEventListener("appinstalled", () => { offer = null; });
}
export const offered = () => !!offer;
export const standalone = () => typeof window !== "undefined" &&
  (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator?.standalone === true);
// -> "accepted" | "dismissed" | null (nothing offered)
export async function install() {
  if (!offer) return null;
  const o = offer;
  offer = null;   // one use only (the browser's rule)
  try { await o.prompt(); return (await o.userChoice)?.outcome || null; } catch (e) { return null; }
}
