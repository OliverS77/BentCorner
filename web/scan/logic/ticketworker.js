// The scan page's ticket mode decodes in here (logic/ticketphoto.decodePhoto, ~1 s per picture on a slower phone):
// the page stays responsive meanwhile – Cancel always answers. In: {id, width, height, data: Uint8Array} (grey values,
// transferred). Out: {id, tk} (the ticket or null).
import { decodePhoto } from "./ticketphoto.js";

self.onmessage = async e => {
  const { id, width, height, data } = e.data;
  let tk = null;
  try { tk = await decodePhoto({ width, height, data }); } catch (err) { tk = null; }
  self.postMessage({ id, tk });
};
