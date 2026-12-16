// „Report a bug or send feedback“ (Gordon/Oliver 12.12.2026, the public beta): a mail to hello@bentcorner.app that
// the user's own mail program opens – the app sends nothing itself and collects nothing. The template carries what
// helps to find a bug: the app's version and the device as the browser itself names it (system + browser), nothing
// else. The user sees it all in the mail and can delete any line before sending.
export const FEEDBACK_MAIL = "hello@bentcorner.app";

// "Android 14 · Chrome 131" – from the browser's own answers; unknown parts drop out, nothing made up
export function deviceLine(nav = globalThis.navigator) {
  const ua = String(nav?.userAgent || "");
  const m = re => (ua.match(re) || [])[1] || "";
  const os = /Android/.test(ua) ? `Android ${m(/Android (\d+)/)}`.trim()
    : /iPhone|iPad|iPod/.test(ua) ? `iOS ${m(/OS (\d+)_/)}`.trim()
    : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /CrOS/.test(ua) ? "ChromeOS" : /Linux/.test(ua) ? "Linux" : "";
  const browser = /Firefox\//.test(ua) ? `Firefox ${m(/Firefox\/(\d+)/)}`
    : /Edg\//.test(ua) ? `Edge ${m(/Edg\/(\d+)/)}`
    : /OPR\//.test(ua) ? `Opera ${m(/OPR\/(\d+)/)}`
    : /SamsungBrowser\//.test(ua) ? `Samsung Internet ${m(/SamsungBrowser\/(\d+)/)}`
    : /Chrome\//.test(ua) ? `Chrome ${m(/Chrome\/(\d+)/)}`
    : /Safari\//.test(ua) ? `Safari ${m(/Version\/(\d+)/)}`.trim() : "";
  return [os, browser.trim()].filter(Boolean).join(" · ");
}

// the mailto: link – subject with the version, the body: a first line to write under, then version and device
export function feedbackHref({ subject, ask, versionLabel, version, deviceLabel, device = deviceLine() }) {
  const body = [ask, "", "", "—", `${versionLabel}: ${version}`, device ? `${deviceLabel}: ${device}` : ""].filter(l => l !== false).join("\n").trimEnd();
  return `mailto:${FEEDBACK_MAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// no mail program (PC system/feedback.py: the address is copied + a hint): a browser can't ask whether a program takes
// mailto: – but one that opens takes the focus or hides the page. Nothing of that within `ms` -> onNone(). Call it in the
// tap itself; -> stop (the page left before)
export function watchOpened({ onNone, ms = 1500, win = globalThis, doc = globalThis.document } = {}) {
  let done = false;
  const left = () => { done = true; stop(); };
  const vis = () => { if (doc?.visibilityState === "hidden") left(); };
  const timer = win.setTimeout(() => { if (!done) { done = true; stop(); onNone(); } }, ms);
  function stop() { win.clearTimeout(timer); win.removeEventListener?.("blur", left); win.removeEventListener?.("pagehide", left); doc?.removeEventListener?.("visibilitychange", vis); }
  win.addEventListener?.("blur", left); win.addEventListener?.("pagehide", left); doc?.addEventListener?.("visibilitychange", vis);
  return () => { done = true; stop(); };
}

// the address to the clipboard; -> true if it went (the browser may not allow it any more after the tap: false)
export async function copyMail(clip = globalThis.navigator?.clipboard) {
  try { await clip.writeText(FEEDBACK_MAIL); return true; } catch (e) { return false; }
}

// the tap on the feedback row: the mail program opens -> nothing else; none within `ms` -> the address copied only
// then (lead 12.12.: never over what the user had there when the program opens) and say(copied) for the one line
export function feedbackTap({ say, clip = globalThis.navigator?.clipboard, ...w } = {}) {
  return watchOpened({ ...w, onNone: async () => say(await copyMail(clip)) });
}
