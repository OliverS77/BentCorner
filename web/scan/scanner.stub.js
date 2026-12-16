// Stand-in for scanner.js (scanner's) while it doesn't exist yet: same API, fake results, no network.
// ?demo=ok|ask|none|hold fixes the answer (for screenshots), otherwise a hit every ~3 s and a question now and then.
// real Scryfall ids ("<print>_0"), so the card data (98's pack) fills in rarity, text, prices like for a real scan
const FAKE = [
  { id: "581b7327-3215-4a4f-b4ae-d9d4002ba882_0", name: "Llanowar Elves", set: "dom", number: "168", lang: "en" },
  { id: "4cbc6901-6a4a-4d0a-83ea-7eefa3b35021_0", name: "Sol Ring", set: "c21", number: "263", lang: "en" },
  { id: "435589bb-27c6-4a6d-9d63-394d5092b9d8_0", name: "Lightning Bolt", set: "m10", number: "146", lang: "de" },
];
const ASK = [["1920dae4-fb92-4f19-ae4b-eb3276b8dac7_0", "mh2", "267"], ["02da8709-4228-4fed-9d2d-781e686661df_0", "dmr", "45"],
             ["ce30f926-bc06-46ee-9f35-0cdf09a67043_0", "cmr", "395"], ["0c9a7cb0-5bff-48ff-b620-2838816ac9b5_0", "ema", "43"]]
  .map(([id, set, number], i) => ({ id, name: "Counterspell", set, number, lang: "en", image_small: "", score: 1 - i * 0.1 }));
const demo = new URLSearchParams(location.search).get("demo");
let n = 0, still = false;
// fake ms per stage (r.timing of scanner.js)
const T = () => ({ gate: 1.8, crop: 4.2, ocr: 61, model: 212 + (n % 9), search: 14.5, runs: 1 });
const wait = ms => new Promise(r => setTimeout(r, ms));
// the card's corners TL TR BR BL in video pixels (r.quad): where the test camera put it, else the frame turned a bit
function quad(rect) {
  const c = globalThis.BC_CARD || (rect && { cx: rect.x + rect.w / 2, cy: rect.y + rect.h / 2, w: rect.w, h: rect.h, rot: -0.012 });
  if (!c) return null;
  const cos = Math.cos(c.rot), sin = Math.sin(c.rot);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([sx, sy]) => {
    const x = sx * c.w / 2, y = sy * c.h / 2;
    return [Math.round(c.cx + x * cos - y * sin), Math.round(c.cy + x * sin + y * cos)];
  });
}

export const Scanner = {
  DATA_VERSION: "stub",
  setFocus() {},   // "Only these sets": nothing to rank in the stand-in
  twinIds() { return []; },
  DOWNLOAD_BYTES: 72 * 1048576,
  async init({ onProgress } = {}) {
    // ?demo=fail&step=download|cards|runtime|… : the start fails there (err.step as in scanner.js)
    const failAt = demo === "fail" ? new URLSearchParams(location.search).get("step") || "download" : "";
    const parts = { model: 24.5, index: 43.4, cards: 4.1, start: 0 };
    const fail = (step, msg) => { const e = new Error(msg || `stub: failed at ${step}`); e.step = step; throw e; };
    for (const [stage, size] of Object.entries(parts)) {
      const total = size * 1048576 || 1;
      if (failAt === "files" || (failAt === "runtime" && stage === "model")) fail(failAt);
      if (failAt && failAt !== "download" && stage === "start") fail(failAt);
      for (let i = 0; i <= 4; i++) {
        if (failAt === "download" && stage === "index" && i === 2) fail("download", "https://x/testapp/models/index.1234abcd.bin: 429");
        if (demo === "loading" && stage === "index" && i === 2) { onProgress?.(stage, total * 0.6, total); await wait(1e9); }
        onProgress?.(stage, total * i / 4, total);
        await wait(demo ? 0 : 120);
      }
    }
  },
  async scan(video, rect, { onStage } = {}) {
    await wait(80);
    n += 1;
    const q = demo === "none" ? null : quad(rect);
    if (q) onStage?.({ code: "found", quad: q });
    if (q && demo !== "found" && demo !== "hold") onStage?.({ code: "reading" });   // the lines, as scanner.js
    if (demo === "reading") await wait(1e9);
    if (demo === "fingerprint" || demo === "comparing") onStage?.({ code: "fingerprint" });
    if (demo === "fingerprint") await wait(1e9);
    if (demo === "comparing") { onStage?.({ code: "comparing", how: "comparing card images", quad: q }); await wait(1e9); }
    if (demo === "none") return { status: "empty", code: "empty", how: "", ms: 42, timing: T(), quad: null };
    if (demo === "fpload") return { status: "none", code: "fpload", how: "loading the fingerprint", ms: 30, timing: T(), quad: q };
    if (demo === "found") return { status: "none", code: "found", how: "", ms: 48, timing: T(), quad: q };
    if (demo === "hold") return { status: "none", code: "hold", how: "hold still", ms: 3, timing: { gate: 2.4 }, quad: q };
    if (demo === "name" || demo === "flash") {   // the lines read a name, nothing counts yet (the name preview, stagebar NAME_PREVIEW)
      const name = new URLSearchParams(location.search).get("step") || "Dwarven Shortsword";   // ?step=<name>: another one
      const gone = demo === "flash" && n > 25;   // a misread name: shown for a moment, then the lines read nothing known
      return { status: "none", code: "looking", how: "looking …", ms: 900, timing: T(), quad: q, read: { name, num: "", set: "", name_as: gone ? "" : name } };
    }
    if (demo === "ask" || (!demo && n % 97 === 0)) return { status: "ask", cands: ASK, code: "print", how: "Print not certain", ms: 120, timing: T(), quad: q };
    if (demo === "ok" || (!demo && n % 30 === 0 && !still)) {
      still = true;
      return { status: "ok", entry: FAKE[n % FAKE.length], code: "fingerprint", sim: 0.93, how: "fingerprint + image match", ms: 84, timing: T(), quad: q };
    }
    if (n % 30 === 10) still = false;    // "card taken away"
    return { status: "none", how: "", ms: 40 + (n % 7), timing: T(), quad: q };
  },
  diag() { return { isolated: !!globalThis.crossOriginIsolated, threads: 4, backend: "wasm", cores: navigator.hardwareConcurrency || 0, runsPerSec: 2.8 }; },
  confirm(entry) { still = true; },
  forget() { still = false; },
};
