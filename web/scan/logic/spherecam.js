// The sphere at the camera (Sync W4): the PC turns the sphere, the phone films it – frames as 8-bit gray to
// performance's reader in a worker (sphere.worker.js), one frame at a time (frames meanwhile are skipped, the reader uses
// each frame's own time). The code comes back as the picture's bytes -> pairing.codeOfPicture.
//   readSphere({video, onCode, onFrame?, frames?}) -> {stop()}
//     video    the <video> the page shows (the camera stream goes there)
//     onCode   (code "XXXXX XXXXX") once – then the camera stops
//     onFrame  ({n, reading}) after each frame the reader took (the page may show that it is reading)
//     frames   tours/tests only: [{data (gray), width, height, t}] instead of the camera (web/scan/test/sphere.fixture.json)
import { codeOfPicture } from "./pairing.js";

const SHORT = 480;   // the shorter side the reader gets (performance's vectors: 640 × 480)

export function readSphere({ video, onCode, onFrame = null, onError = null, frames = null }) {
  let stopped = false, stream = null, busy = false, raf = 0;
  const worker = new Worker(new URL("./sphere.worker.js", import.meta.url), { type: "module" });
  const canvas = document.createElement("canvas"), g = canvas.getContext("2d", { willReadFrequently: true });
  const t0 = performance.now();
  const stop = () => {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(raf);
    if (video && "cancelVideoFrameCallback" in video && raf) try { video.cancelVideoFrameCallback(raf); } catch (e) { /* gone */ }
    for (const tr of stream?.getTracks() || []) tr.stop();
    if (video) video.srcObject = null;
    worker.terminate();
  };
  worker.onmessage = e => {
    const m = e.data;
    if (m.type === "done") { busy = false; onFrame?.({ n: m.n, reading: m.reading }); if (frames) feedFake(); }
    else if (m.type === "read") {
      let code = null;
      try { code = codeOfPicture(m.payload); } catch (err) { onError?.(err); }
      stop();
      if (code) onCode(code);
    }
  };
  worker.onerror = e => { onError?.(e); stop(); };
  worker.postMessage({ type: "start", period: 4.0 });

  const send = (data, width, height, t) => { busy = true; worker.postMessage({ type: "frame", data: data.buffer, width, height, t }, [data.buffer]); };
  function grab() {
    if (stopped) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    if (vw && vh && !busy) {
      const k = SHORT / Math.min(vw, vh), w = Math.round(vw * k), h = Math.round(vh * k);
      if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
      g.drawImage(video, 0, 0, w, h);
      const rgba = g.getImageData(0, 0, w, h).data, gray = new Uint8Array(w * h);
      for (let i = 0, j = 0; j < gray.length; i += 4, j++) gray[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
      send(gray, w, h, (performance.now() - t0) / 1000);
    }
    raf = "requestVideoFrameCallback" in video ? video.requestVideoFrameCallback(grab) : requestAnimationFrame(grab);
  }
  let fi = 0;
  function feedFake() {
    if (stopped || busy || fi >= frames.length) return;
    const f = frames[fi++];
    send(Uint8Array.from(f.data), f.width, f.height, f.t);
  }

  if (frames) feedFake();
  else navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
  }).then(s => {
    if (stopped) { for (const tr of s.getTracks()) tr.stop(); return; }
    stream = s;
    video.srcObject = s;
    video.play().catch(() => {});
    grab();
  }, err => { onError?.(err); stop(); });
  return { stop };
}
