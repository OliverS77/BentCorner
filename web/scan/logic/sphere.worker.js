// The sphere reader off the main thread (module worker): camera frames in, the code out.
//   in:  {type: "start", period?}                        – a new reading (forgets the frames so far)
//        {type: "frame", data: ArrayBuffer (8-bit gray, transferred), width, height, t (s)}
//   out: {type: "done", n, ms, reading}                  – after every frame: send the next one only then (frames
//                                                           arriving meanwhile are dropped by the sender, the reader
//                                                           uses each frame's own t)
//        {type: "read", payload: Uint8Array, ms}         – the code (Reed-Solomon accepted); the reader stops
import { Reader } from "./sphere.js";

let reader = null, finished = false;

self.onmessage = e => {
  const m = e.data;
  if (m.type === "start") {
    reader = new Reader({ period: m.period || 4.0 });
    finished = false;
    return;
  }
  if (m.type !== "frame" || !reader || finished) return;
  const t0 = performance.now();
  const before = reader.hyp;
  const out = reader.add({ data: new Uint8Array(m.data), width: m.width, height: m.height }, m.t);
  const ms = performance.now() - t0;
  self.postMessage({ type: "done", n: reader.n, ms, reading: reader.hyp !== before });
  if (out) {
    finished = true;
    self.postMessage({ type: "read", payload: out, ms });
  }
};
