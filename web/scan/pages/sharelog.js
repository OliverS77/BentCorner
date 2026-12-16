// "Share image" of a log – the desktop's collection/share.py (recap card 1600×900: title, date, key figures, the
// counters, the biggest hit large and the next four beside it) on a canvas, in the desktop's colours. Shared through
// the phone's share menu (Web Share with a file), else downloaded as PNG (lead 03.11.). The logo: the horizontal
// lockup like the desktop's (Oliver via lead 03.11.). Magic card images without anything drawn over them (Scryfall).
import { allowed as imgAllowed } from "../logic/off.js";
import { grouped } from "../logic/stats.js";
import { sharedBack, backCanvas, backW } from "../logic/backs.js";
import { profile as profileRec, COLL as PROFILE_COLL } from "../logic/friends.js";

export const W = 1600, H = 900;
// the desktop's colours (collection/share.py, ui/look.py): a shared image is seen by others and looks the same whether
// it comes from the PC or the phone (lead 03.11.) – the app's greyscale rule is for the app, not for these images.
// The background: the desktop's grey look ("#0a0a0a"); its text colours are made for a dark image.
export const CYAN = "#62f2ff", AMBER = "#ffb347", PINK = "#ff5bd6", GREEN = "#46d17a", RED = "#ff4d5e", INK = "#eef1ff";
export const BG = "#0a0a0a", MUTED = "#8a91a8", CARD_BG = "#1b2033", CARD_TEXT = "#aab1c8";
export const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const GAP = 0.03;

// the most valuable cards of the log (share.hits) – copies of the same card once, with n
export const hits = (d, n = 5) => grouped((d.packs || []).flatMap(p => p.cards || []).slice()
  .sort((a, b) => (b.price || 0) - (a.price || 0))).slice(0, n);

// The profile at the top right of a shared image (share.py / deckshare._profile): the name and the card back the user
// chose. Never the default back – that one is a pixel copy of a game's own back, and a shared image never carries a logo
// or a brand (lead 03.11.); without a chosen back only the name. Neither: nothing.
export async function profileOf(store) {
  const p = profileRec(await store.global.get(PROFILE_COLL, "profile").catch(() => null));
  if (!p) return null;
  // a stored default (picked as "Magic", or a desktop profile – its ensure() stores the default) counts as not chosen
  const back = sharedBack(p.back);
  return p.name || back ? { name: p.name, back } : null;
}

// right: the image's right margin; top + h: the back; name/label: their font sizes and middles (the desktop's numbers)
export function drawProfile(g, prof, { right, top, h, gap, nameY, namePx, labelY, labelPx, label, ink, muted }) {
  if (!prof) return;
  let x = right;
  if (prof.back) {
    const bw = backW(h);
    g.drawImage(backCanvas(prof.back, h, 2), right - bw, top, bw, h);
    x = right - bw - gap;
  }
  g.save();
  g.textAlign = "right"; g.textBaseline = "middle";
  g.fillStyle = ink; g.font = `600 ${namePx}px "Barlow", sans-serif`;
  g.fillText(fit(g, prof.name || "", 360), x, nameY);
  g.fillStyle = muted; g.font = `400 ${labelPx}px "Inter", system-ui, sans-serif`;
  g.fillText(label, x, labelY);
  g.restore();
}

// an image for the canvas: only one the browser lets us read back (CORS) – else null (placeholder with the name)
export function loadImage(url) {
  return new Promise(ok => {
    if (!url || !imgAllowed(url)) return ok(null);   // (logic/off.js) images switched off: the placeholder with the name
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => ok(im);
    im.onerror = () => ok(null);
    im.src = url;
    setTimeout(() => ok(null), 6000);
  });
}

// ui/iconkit.draw_lockup: the card (icons/lockup-karte-*.svg, copied 1:1 from assets/logo) and BENT°CORNER in Barlow
// Semi Condensed SemiBold, one colour; card 1.2 × font size, moved −0.12 em, gap 0.16 em, tracking 0.03 em. right/bottom
// = where it ends; dark: on a dark background
const LOCKUP_INK = { dark: "#f2f2f3", light: "#161618" }, WORD = "BENT°CORNER";
export async function drawLockup(g, right, bottom, px, dark, opacity) {
  const svg = await loadImage(new URL(`../icons/lockup-karte-${dark ? "auf-dunkel" : "auf-hell"}.svg`, import.meta.url).href);
  g.save();
  g.globalAlpha = opacity;
  g.font = `600 ${px}px "Barlow", sans-serif`;
  if ("letterSpacing" in g) g.letterSpacing = `${0.03 * px}px`;
  const card = 1.2 * px, xText = card - 0.12 * px + 0.16 * px;
  const w = xText + g.measureText(WORD).width, h = card;
  const x0 = right - w, y0 = bottom - h;
  if (svg) g.drawImage(svg, x0 - 0.12 * px, y0, card, card);
  g.fillStyle = LOCKUP_INK[dark ? "dark" : "light"];
  g.textBaseline = "alphabetic";
  const cap = g.measureText("H").actualBoundingBoxAscent || px * 0.7;
  g.fillText(WORD, x0 + xText, y0 + h / 2 + cap / 2);   // caps centred on the card
  g.restore();
}

function rounded(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function fit(g, text, max) {
  if (g.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && g.measureText(s + "…").width > max) s = s.slice(0, -1);
  return s + "…";
}

function wrap(g, text, x, y, max, lh, lines = 4) {
  const words = String(text).split(/\s+/);
  let line = "", n = 0;
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (g.measureText(t).width > max && line) { g.fillText(line, x, y + n * lh); line = w; if (++n >= lines) return; }
    else line = t;
  }
  if (line) g.fillText(line, x, y + n * lh);
}

// opts: {title, sub, kpis: [[label, value, colour]], chips: [[text, colour]], bigLabel, money(v), image(card) -> url, game,
// credit}
export async function render(d, opts) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = BG; g.fillRect(0, 0, W, H);
  for (const [x, y, rad, colr] of [[W * 0.18, H * 0.2, 700, CYAN], [W * 0.9, H * 0.95, 800, PINK]]) {   // two soft lights
    const gl = g.createRadialGradient(x, y, 0, x, y, rad);
    gl.addColorStop(0, rgba(colr, 46 / 255)); gl.addColorStop(1, rgba(colr, 0));
    g.fillStyle = gl; g.fillRect(0, 0, W, H);
  }
  const font = (px, bold = true, display = true) => `${bold ? 600 : 400} ${px}px ${display ? '"Barlow", sans-serif' : '"Inter", system-ui, sans-serif'}`;
  g.textBaseline = "middle";
  // header
  g.fillStyle = INK; g.font = font(54);
  g.fillText(fit(g, opts.title, W - 520), 70, 87);
  g.fillStyle = MUTED; g.font = font(26, false, false);
  g.fillText(fit(g, opts.sub, W - 520), 72, 142);
  // the profile top right (share.py: back 96 high at 44, name 30 at 60–100, "opened" 20 at 100–130)
  drawProfile(g, opts.profile, { right: W - 70, top: 44, h: 96, gap: 20, nameY: 80, namePx: 30, labelY: 115, labelPx: 20,
                                 label: opts.profileLabel || "", ink: INK, muted: MUTED });
  // key figures on the left
  let y = 196;
  for (const [label, value, colr] of opts.kpis) {
    g.fillStyle = MUTED; g.font = font(22, false, false); g.fillText(String(label).toUpperCase(), 72, y + 15);
    g.fillStyle = typeof colr === "string" ? colr : INK; g.font = font(48); g.fillText(value, 70, y + 56);
    y += 92;
  }
  // counters (mythics, rares, foils) as coloured chips at the bottom (share.py: orange, gold, pink)
  let x = 72;
  g.font = font(22);
  for (const chip of opts.chips) {
    const [t, colr] = Array.isArray(chip) ? chip : [chip, INK];
    const w = g.measureText(t).width + 32;
    rounded(g, x, H - 120, w, 44, 22); g.fillStyle = rgba(colr, 40 / 255); g.fill(); g.strokeStyle = colr; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = colr; g.textAlign = "center"; g.fillText(t, x + w / 2, H - 98); g.textAlign = "left";
    x += w + 12;
  }
  // hits: the biggest large, the next four beside it
  const top = hits(d);
  const imgs = await Promise.all(top.map(e => loadImage(opts.image(e))));
  const shimmer = (opts.game || "mtg") !== "mtg";   // foil shimmer – never over Magic's images (Scryfall)
  const card = (rect, e, im) => {
    const [cx, cy, cw, ch] = rect, r = cw * 0.045;
    g.save(); rounded(g, cx, cy, cw, ch, r); g.clip();
    if (im) {   // never stretched (Scryfall): the image in its own proportions, centred in the 63:88 frame
      const k = Math.min(cw / im.naturalWidth, ch / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
      g.fillStyle = CARD_BG; g.fillRect(cx, cy, cw, ch);
      g.drawImage(im, cx + (cw - iw) / 2, cy + (ch - ih) / 2, iw, ih);
    }
    else {
      g.fillStyle = CARD_BG; g.fillRect(cx, cy, cw, ch);
      g.fillStyle = CARD_TEXT; g.font = font(Math.max(14, Math.round(cw * 0.08))); g.textAlign = "center"; g.textBaseline = "top";
      wrap(g, e.name || "?", cx + cw / 2, cy + ch * 0.4, cw - 24, Math.max(16, cw * 0.1));
      g.textAlign = "left"; g.textBaseline = "middle";
    }
    if (e.foil && (shimmer || !im)) {   // the rainbow shimmer of share.py
      const sg = g.createLinearGradient(cx, cy, cx + cw, cy + ch);
      for (const [k, cl] of [[0, PINK], [0.35, CYAN], [0.65, "#ffe66d"], [1, GREEN]]) sg.addColorStop(k, rgba(cl, 55 / 255));
      g.fillStyle = sg; g.fillRect(cx, cy, cw, ch);
    }
    g.restore();
  };
  if (top.length) {
    const bh = 600, bw = bh * 63 / 88, bx = 560, by = 210;
    const glow2 = g.createRadialGradient(bx + bw / 2, by + bh / 2, 0, bx + bw / 2, by + bh / 2, bw * 0.95);
    glow2.addColorStop(0, rgba(AMBER, 110 / 255)); glow2.addColorStop(1, rgba(AMBER, 0));   // the glow behind the biggest hit
    g.fillStyle = glow2; g.fillRect(bx - bw, by - bw * 0.6, bw * 3, bh + bw * 1.2);
    card([bx, by, bw, bh], top[0], imgs[0]);
    g.fillStyle = AMBER; g.font = font(24); g.textBaseline = "bottom";
    // no amount without a price (Orbit Core, legal 03.11.): "0" is not 0 €
    const p0 = top[0].price != null ? opts.money(top[0].price) : "";
    g.fillText(`${opts.bigLabel}${p0 ? "  ·  " + p0 : ""}${top[0].foil ? " ✦" : ""}${top[0].n > 1 ? `  ·  ${top[0].n}×` : ""}`,
      bx, by - GAP * bh);
    g.textBaseline = "middle";
    const sh = 280, sw = sh * 63 / 88;
    top.slice(1, 5).forEach((e, i) => {
      const cx = bx + bw + 50 + (i % 2) * (sw + 30), cy = 210 + Math.floor(i / 2) * (sh + 40);
      card([cx, cy, sw, sh], e, imgs[i + 1]);
      g.fillStyle = INK; g.font = font(20); g.textAlign = "center"; g.textBaseline = "top";
      const pe = e.price != null ? opts.money(e.price) : "";
      const label = [e.n > 1 ? `${e.n}×` : "", pe, e.foil ? "✦" : ""].filter(Boolean).join(" ");
      if (label) g.fillText(label, cx + sw / 2, cy + sh + GAP * sh);
      g.textAlign = "left"; g.textBaseline = "middle";
    });
  }
  // the image leaves the app: with a card image in it, Wizards' Fan Content Policy wants the notice (legal 03.11.) –
  // English, small and grey, like the rights notices in LICENSES; without one (only placeholders) it may go
  if (opts.credit && imgs.some(Boolean)) {   // one line along the bottom under the counters, left of the logo (share.py)
    g.fillStyle = MUTED; g.font = font(17, false, false); g.textBaseline = "middle";
    g.fillText(fit(g, opts.credit, W - 72 - 340), 72, H - 35);
  }
  // the brand bottom right: the long version, quiet (the desktop's draw_lockup(p, W − 70, H − 30, 22, …, 0.55))
  await drawLockup(g, W - 70, H - 30, 22, true, 0.55);   // "dark": the image is always dark (share.py)
  return new Promise(ok => c.toBlob(b => ok(b), "image/png"));
}

// share the PNG (the phone's share menu) or download it; -> "shared" | "saved" | "cancel"
export async function share(blob, name) {
  const file = new File([blob], `${name}.png`, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return "shared"; }
    catch (e) { if (e?.name === "AbortError") return "cancel"; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "saved";
}
