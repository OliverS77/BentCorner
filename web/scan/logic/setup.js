// First-run setup (lead 13.11.2026: „Setup schlanker 0.9.8“, Web = library's PC plan labs/_library/setup98/PLAN.md – at most
// one sentence per step, the rest behind „▸ More“). Its own page #/setup, step by step on ONE page:
//   lang     Choose your language (preset from the browser)
//   home     the web's own (PC: storage location): the home screen page (Oliver 12.12.2026) – the same page on both
//            phones, three drawn steps (iOS „Share → Add to Home Screen“, Android the browser's own install offer or
//            its menu); once, „Later“ goes on; left out on a PC, when installed already, or with nothing to show
//   (lang also asks „Is this your first time?“ – Fassung A A-5: [New here] [I already have Bent°Corner])
//   games    which games (several, none preselected, at least one) – the download starts on „Next“ (no restart in the
//            web: from here on, unlike the PC where library keeps the games in the first window)
//   have     only for „I already have Bent°Corner“ (Fassung A A-5, PC onboarding._have): link a device on ONE page – in
//            place of name + Orbit; „I'm new after all“ goes to name + Orbit
//   name     the name; the card back behind „▸ Card back“
//   orbit    Core · Near · Full (consent as before) – Full: the online backup goes on directly (no code page, Fassung A)
//   finish   not a step: still loading (progress, Scalper) or „All set“ + Let's go
// Stats and "background / start with Windows" don't exist in the web; the old backup step went (Settings → Data has it).
// The step is kept in the global store as {id: "setup", v: step} – who leaves before the end lands there again. Who
// already has a name or an Orbit level (asked) never sees it (legal 03.11.: nobody is reset). Pure – no DOM.
export const STEPS = ["lang", "home", "games", "have", "name", "orbit", "finish"];
// the steps left out for the way in: "have" -> name + Orbit go, otherwise „have“ (A-5)
export const entrySkip = entry => (entry === "have" ? ["name", "orbit"] : ["have"]);
export const DONE = "done";
// the steps of the setup before 0.9.8 – someone in the middle of it lands on the matching new one
const OLD = { profile: "name", backup: "finish" };
const norm = v => OLD[v] || v;
export const stepOf = rec => { const v = norm(rec?.v); return STEPS.includes(v) || v === DONE ? v : null; };
export const withStep = s => ({ id: "setup", v: STEPS.includes(s) ? s : DONE });

// does the start open #/setup? setup = the "setup" record, profile = {v: {name}}, orbit = {level, asked}
export function due(setup, profile, orbit) {
  const s = stepOf(setup);
  if (s) return s !== DONE;
  return !String(profile?.v?.name || "").trim() && !orbit?.asked;
}
// a real first install (lead 04.12.2026, Sternennacht for new users): the setup never started, no profile yet, no
// personal data (any = store.personal().any) – only then the new user's back is stored once. Not on an existing
// profile; joining another device or bringing back a backup replaces the profile later (it isn't done here)
export const firstInstall = (setup, profile, any) => !stepOf(setup) && !profile?.v?.id && !any;
// the step to show (a fresh start: the first)
export const current = setup => { const s = stepOf(setup); return s && s !== DONE ? s : STEPS[0]; };
// skip = steps left out on this device (home when there is nothing to offer)
export const next = (s, skip = []) => { let i = STEPS.indexOf(s) + 1; while (skip.includes(STEPS[i])) i++; return STEPS[i] || DONE; };
export const prev = (s, skip = []) => { let i = STEPS.indexOf(s) - 1; while (i > 0 && skip.includes(STEPS[i])) i--; return STEPS[Math.max(0, i)]; };
// „Step n of N“ – finish is no step, a left-out one isn't counted
export function counter(s, skip = []) {
  const counted = STEPS.filter(x => x !== "finish" && !skip.includes(x));
  return { n: counted.indexOf(s) + 1, of: counted.length };
}

// the home screen page (Oliver 12.12.2026, docs/entscheidungen/web-beta.md) – on phones only, never on a PC:
//   "installed"  started from the home screen: nothing to do
//   "ios"        iPhone/iPad in Safari: Share → Add to Home Screen
//   "prompt"     an Android browser offered its own install: one key
//   "android"    Chrome on Android without that offer: the three steps through its menu
//   null         a PC (Chrome/Edge there offer an install too – no page), or a browser we have no steps for
export function homeKind({ ua = "", standalone = false, prompt = false, touchMac = false } = {}) {
  if (standalone) return "installed";
  const ios = /iPhone|iPad|iPod/i.test(ua) || touchMac;   // iPadOS presents itself as a Mac (with touch)
  if (ios) return /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua) ? "ios" : null;
  if (!/Android/i.test(ua)) return null;
  if (prompt) return "prompt";
  return /Chrome\//.test(ua) && !/EdgA|SamsungBrowser|OPR\/|Firefox/i.test(ua) ? "android" : null;
}
// is there a page to show (the setup's step, the last row of „More“)?
export const homeOffered = kind => kind === "ios" || kind === "prompt" || kind === "android";
// the iPhone's note „Safari and the home screen keep separate collections“ – on while the separate storage holds
// (sources say so; Oliver tests on his iPhone). Not separate after all: false here, nothing else to change
export const HOME_IOS_NOTE = true;
// the games step: at least one (library: „Pick at least one game.“), in the order tapped – the first is the active one
export const gamesOk = picked => Array.isArray(picked) && picked.length > 0;
export function togglePick(picked, key) {
  const p = Array.isArray(picked) ? picked : [];
  return p.includes(key) ? p.filter(k => k !== key) : [...p, key];
}
// MB for the tiles (lead: on mobile data you see what comes) – one decimal under 10, else whole
export const mb = bytes => { const m = (Number(bytes) || 0) / 1e6; return m < 10 ? m.toFixed(1) : String(Math.round(m)); };
