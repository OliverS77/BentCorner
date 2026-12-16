// Scan sounds – the desktop's scanner/scansound.py 1:1: short, quiet, only the highest matching one plays.
//   tick  every automatically counted card (one soft tone)
//   hit   price at or above the hit threshold (Settings → Scanning → "Hit from", the same as the hit glow)
//   rare  from 50 € (fixed, not configurable – always euros, whatever currency is shown)
//   wish  the card is on a wish list (0.9.9, Oliver via Gordon 14.11.2026) – before all others
// Volume (key „Ton“ on the scan page, 0–10, 0 = off – lead 14.11.: in the web straight through the audio gain): level 7
// (the default) is exactly the sound of before (factor 1.0); below and above on the desktop's quadratic curve. Kept on
// this device only (localStorage „bc-scan-volume“); whoever had the sounds off before stays at 0.
// Made here, not loaded: sine with quiet overtones, 4 ms attack, exponential decay (no third-party material). Setting
// "scan_sounds" (on by default) switches them off.

export const RARE_EUR = 50.0;

// per sound: [frequency Hz, onset s, decay s, volume]
export const NOTES = {
  tick: [[1046.5, 0.0, 0.028, 0.28]],                                     // C6, very short
  hit: [[1318.5, 0.0, 0.09, 0.30], [1975.5, 0.075, 0.12, 0.30]],          // E6 → B6, rising
  rare: [[1046.5, 0.0, 0.16, 0.23], [1318.5, 0.065, 0.16, 0.23],          // C6 E6 G6 C7 – a small arpeggio,
         [1568.0, 0.13, 0.18, 0.23], [2093.0, 0.195, 0.30, 0.26]],        // the last note rings out long
  wish: [[1568.0, 0.0, 0.22, 0.24], [2349.3, 0.11, 0.42, 0.24],          // G6 → D7, bell-like, a long tail –
         [3136.0, 0.11, 0.10, 0.05]],                                     // with a faint shimmer above: a star (desktop)
};

export const LEVELS = 10, DEFAULT_LEVEL = 7;
const VOL_KEY = "bc-scan-volume";
// level 0–10 -> factor: 7 = 1.0 (the sound of before), quadratic (0 → silent, 10 ≈ 2.0)
export const gain = level => (Math.max(0, Math.min(LEVELS, Math.round(+level) || 0)) / DEFAULT_LEVEL) ** 2;
// the level: this device's own, else from the old switch (scan_sounds off = 0)
export function levelOf(prefs = {}, ls = globalThis.localStorage) {
  let v = null;
  try { v = ls?.getItem(VOL_KEY); } catch (e) { /* private mode */ }
  if (v !== null && v !== undefined && v !== "" && Number.isFinite(+v)) return Math.max(0, Math.min(LEVELS, Math.round(+v)));
  return prefs.scan_sounds === false ? 0 : DEFAULT_LEVEL;
}
export function setLevel(level, ls = globalThis.localStorage) {
  const v = Math.max(0, Math.min(LEVELS, Math.round(+level) || 0));
  try { ls?.setItem(VOL_KEY, String(v)); if (v > 0) ls?.setItem(ON_KEY, String(v)); } catch (e) { /* private mode: for this visit only */ }
  return v;
}
// the old switch „Scan-Töne“ follows the slider (lead 14.11., like the desktop's scan_volume_on): off = 0, on = the
// last level that wasn't 0 (else 7) – one state, never two truths
const ON_KEY = "bc-scan-volume-on";
export function onLevel(ls = globalThis.localStorage) {
  let v = null;
  try { v = ls?.getItem(ON_KEY); } catch (e) { /* private mode */ }
  return v !== null && v !== undefined && +v > 0 ? Math.min(LEVELS, Math.round(+v)) : DEFAULT_LEVEL;
}
export const setOn = (on, ls = globalThis.localStorage) => setLevel(on ? onLevel(ls) : 0, ls);

// Which sound fits? Only the highest: wish (on a wish list) > rare (from 50 €) > hit (from the hit threshold) > tick.
export function kindFor(priceEur, hit, wish = false) {
  if (wish) return "wish";
  if (priceEur != null && priceEur >= RARE_EUR) return "rare";
  if (priceEur != null && hit != null && priceEur >= hit) return "hit";
  return "tick";
}

// the samples of a sound (mono, -1..1, peak 0.8) – the same formula as the desktop's _render
export function render(notes, rate = 44100) {
  const length = Math.max(...notes.map(([, start, tau]) => start + tau * 7));
  const n = Math.trunc(length * rate);
  const buf = new Float32Array(n);
  for (const [f, start, tau, amp] of notes) {
    const s0 = Math.trunc(start * rate);
    for (let i = 0; i < n - s0; i++) {
      const t = i / rate;
      const env = Math.min(1, t / 0.004) * Math.exp(-t / tau);
      if (env < 1e-4 && t > 0.01) break;
      const w = Math.sin(2 * Math.PI * f * t) + 0.22 * Math.sin(4 * Math.PI * f * t) + 0.06 * Math.sin(6 * Math.PI * f * t);
      buf[s0 + i] += amp * env * w;
    }
  }
  let peak = 1e-9;
  for (const x of buf) peak = Math.max(peak, Math.abs(x));
  const scale = Math.min(1, 0.8 / peak);
  for (let i = 0; i < n; i++) buf[i] = Math.max(-1, Math.min(1, buf[i] * scale));
  return buf;
}

// play a sound: one AudioContext (made on first use – the scan starts with a tap), the buffers made once; a new sound
// replaces the one still ringing (like winsound on the desktop). Never throws: no sound is better than a broken scan.
let ac = null, current = null;
const buffers = new Map();
export function play(kind, level = DEFAULT_LEVEL) {
  try {
    if (!(level > 0)) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC || !NOTES[kind]) return;
    ac = ac || new AC();
    if (ac.state === "suspended") ac.resume().catch(() => {});
    let b = buffers.get(kind);
    if (!b) {
      const data = render(NOTES[kind], ac.sampleRate);
      b = ac.createBuffer(1, data.length, ac.sampleRate);
      b.copyToChannel(data, 0);
      buffers.set(kind, b);
    }
    try { current?.stop(); } catch { /* already done */ }
    const src = ac.createBufferSource();
    src.buffer = b;
    const g = ac.createGain();
    g.gain.value = gain(level);
    src.connect(g).connect(ac.destination);
    src.start();
    current = src;
  } catch (e) { console.warn("scan sound:", e); }
}
