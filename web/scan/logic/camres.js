// The camera's size (lead 22.11.2026, Oliver's Nothing Phone 2a: cards only read when they fill the screen). The page
// asks for 1920×1080 as "ideal" – a browser may give less (720p, 480p) and say nothing. Here:
//   raise(track)  – fewer than 1920 px on the long side: ask once more with a minimum (1920×1080, then 1280×720,
//                   each both ways round).
//                   A browser that can't keeps the track as it was (applyConstraints fails, nothing changes) –
//                   then the next step is tried, and when none works the camera simply stays as it came.
//   info(track)   – what was asked, what came, what the camera could ({w, h, fps, maxW, maxH, zoom, tried}) for the
//                   debug display (a line the user copies out to us: "camera 1080×1920 …").
export const ASK = { w: 1920, h: 1080 };
// each size in both orientations: a browser may count width along the sensor (landscape) or along the picture (portrait)
const STEPS = [{ w: 1920, h: 1080 }, { w: 1080, h: 1920 }, { w: 1280, h: 720 }, { w: 720, h: 1280 }];

const longSide = s => Math.max(s?.width || 0, s?.height || 0);
const settings = tr => { try { return tr.getSettings ? tr.getSettings() : {}; } catch (e) { return {}; } };
const caps = tr => { try { return tr.getCapabilities ? tr.getCapabilities() : {}; } catch (e) { return {}; } };

// -> "" (not needed), "1920×1080 ok", "1280×720 ok" or "no" (none taken) – kept for info()
export async function raise(track) {
  if (!track?.applyConstraints) return "";
  const got = longSide(settings(track));
  if (!got || got >= ASK.w) return "";
  const c = caps(track), most = Math.max(c.width?.max || 0, c.height?.max || 0);
  for (const s of STEPS) {
    const long = Math.max(s.w, s.h);
    if (long <= got) break;                  // no better than what came
    if (most && most < long) continue;       // the camera says it can't
    try {
      await track.applyConstraints({ facingMode: { ideal: "environment" },
                                     width: { min: s.w, ideal: s.w }, height: { min: s.h, ideal: s.h } });
      if (longSide(settings(track)) >= long) return (raise.last = `${s.w}×${s.h} ok`);
    } catch (e) { /* OverconstrainedError: the track stays as it was – try the next step */ }
  }
  return (raise.last = "no");
}
raise.last = "";

export function info(track, video) {
  const s = settings(track), c = caps(track);
  const w = video?.videoWidth || s.width || 0, h = video?.videoHeight || s.height || 0;
  return { w, h, fps: s.frameRate ? Math.round(s.frameRate) : 0,
           maxW: c.width?.max || 0, maxH: c.height?.max || 0, zoom: c.zoom?.max || 0, tried: raise.last };
}

// "1080×1920 · 30 fps · max 4000×3000 · zoom 8× · asked 1920×1080, 2nd try 1920×1080 ok" – words: the page's own
// language for "asked" / "2nd try" (P8: the German debug display said "asked")
export function line(i, words = { asked: "asked", second: "2nd try" }) {
  if (!i || !i.w) return "";
  return [`${i.w}×${i.h}`, i.fps ? `${i.fps} fps` : "", i.maxW ? `max ${i.maxW}×${i.maxH}` : "",
          i.zoom > 1 ? `zoom ${i.zoom}×` : "",
          `${words.asked} ${ASK.w}×${ASK.h}` + (i.tried ? `, ${words.second} ${i.tried}` : "")].filter(Boolean).join(" · ");
}
