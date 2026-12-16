// THE loading card of the PC (qml/shaders/loadcard.frag, Oliver 31.10.2026) for the web app (lead 23.11.2026: while
// SCAN° starts). FRAG below is the PC shader word for word from "// tuned values" on – only Qt's frame (qt_TexCoord0, the
// uniform block) is replaced by HEAD. test/loadcard.test.js compares it with the PC file: the PC wins – change it there,
// then copy it here. Used by logic/loadcard.worker.js (its own thread: it keeps moving while SCAN° starts).
const HEAD = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float qt_Opacity;
uniform float time;
uniform float still;
uniform float dark;
uniform vec4 cardColor;
uniform vec4 tabColor;
uniform float leave;
uniform vec4 loadCard;
out vec4 fragColor;
`;
// the PC's bottom-up texture coordinate from the pixel (WebGL counts y from the bottom)
export const TEXCOORD = "    vec2 qt_TexCoord0 = vec2(gl_FragCoord.x / size.x, 1.0 - gl_FragCoord.y / size.y);\n";
export const BODY = `// tuned values (load-card animation, 31.10.2026)
const float ENTER = 0.3, UNFOLD_AT = 0.25, UNFOLD = 0.55, SHIM_AT = 0.9, SHIM = 0.75, NEXT = 1.6, GAP = 0.3;
const float START_SCALE = 1.28, LEAVE_SHRINK = 0.22, OVERSHOOT = 2.2, TILT_MAX = 20.0, FOLD_MAX = 35.0;
const float SHADE = 0.18, FLAP_SHADE = 1.0, GLINT = 1.15, GLINT_W = 1.4;
const float X0 = 25.0, X1 = 75.0, Y0 = 15.0, Y1 = 85.0, R = 5.0, VIEW = 130.0, PI = 3.14159265;

float clamp01(float t) { return clamp(t, 0.0, 1.0); }
float outCubic(float t) { return 1.0 - pow(1.0 - t, 3.0); }
float inOutSine(float t) { return -(cos(PI * t) - 1.0) / 2.0; }
float outBack(float t, float s) { return 1.0 + (s + 1.0) * pow(t - 1.0, 3.0) + s * pow(t - 1.0, 2.0); }
float hash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }

// coverage of an implicit edge f (< 0 inside), anti-aliased over one pixel
float cover(float f) { return clamp(0.5 - f / max(fwidth(f), 1e-4), 0.0, 1.0); }

float sdRoundBox(vec2 p, vec2 c, vec2 h, float r) {
    vec2 q = abs(p - c) - h + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// card outline, its top-right corner cut by the fold edge (F = 0: whole card)
float cardSd(vec2 q, float F) {
    float d = sdRoundBox(q, vec2(50.0, 50.0), vec2(25.0, 35.0), R);
    if (F > 0.01) d = max(d, ((q.x - (X1 - F)) - (q.y - Y0)) * 0.70710678);
    return d;
}

float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }

// flap: triangle A, B, tip with the tip rounded by a quadratic curve tb -> ta (control point tip)
float flapCover(vec2 q, vec2 A, vec2 B, vec2 tip, float r) {
    float s = sign(cross2(B - A, tip - A));
    if (abs(cross2(B - A, tip - A)) < 1e-3) return 0.0;   // edge-on
    float e1 = s * cross2(B - A, q - A), e2 = s * cross2(tip - B, q - B), e3 = s * cross2(A - tip, q - tip);
    float inside = min(cover(-e1 / length(B - A)), min(cover(-e2 / length(tip - B)), cover(-e3 / length(A - tip))));
    vec2 ta = tip + normalize(A - tip) * r, tb = tip + normalize(B - tip) * r;
    // barycentric coordinates in the small triangle (tb, tip, ta); outside the curve: (l1/2)^2 > l0*l2
    float area = cross2(tip - tb, ta - tb);
    if (abs(area) < 1e-4) return inside;
    float l1 = cross2(q - tb, ta - tb) / area;
    float l2 = cross2(tip - tb, q - tb) / area;
    float l0 = 1.0 - l1 - l2;
    if (l0 >= 0.0 && l1 >= 0.0 && l2 >= 0.0) {
        float f = l1 * l1 * 0.25 - l0 * l2;   // > 0 between the curve and the tip: not part of the flap
        inside *= cover(f);
    }
    return inside;
}

vec4 over(vec4 dst, vec3 col, float a) { return vec4(col * a + dst.rgb * (1.0 - a), a + dst.a * (1.0 - a)); }

void main() {
    // which card, how far
    float T = still > 0.5 ? ENTER : max(time, 0.0);   // still: the logo card laid down, flap still folded over
    float period = NEXT + GAP;
    float k = floor(T / period);
    float t = T - k * period;
    float corner = loadCard.x, F = loadCard.y, rot = loadCard.z;   // the first card: the logo (brand/)
    if (k > 0.5 || loadCard.w < 0.5) {
        corner = floor(hash(k) * 4.0);
        F = mix(min(15.0, FOLD_MAX), FOLD_MAX, hash(k + 17.0));
        rot = (hash(k + 41.0) < 0.5 ? -1.0 : 1.0) * mix(min(5.0, TILT_MAX), TILT_MAX, hash(k + 73.0));
    }
    float enter = outCubic(clamp01(t / ENTER));
    float u = still > 0.5 ? 0.0 : clamp01((t - UNFOLD_AT) / UNFOLD);
    float unf = inOutSine(u);
    float str = outBack(u, OVERSHOOT);
    float shim = still > 0.5 ? 0.0 : clamp01((t - SHIM_AT) / SHIM);
    float alpha = enter, sc = START_SCALE - (START_SCALE - 1.0) * enter;
    float l = still < 0.5 && t > NEXT ? inOutSine(clamp01((t - NEXT) / GAP)) : 0.0;   // fades and sinks back, then the next one
    l = max(l, inOutSine(clamp01(leave)));                    // or now, because loading is done
    alpha *= 1.0 - l; sc *= 1.0 - LEAVE_SHRINK * l;
    if (alpha <= 0.001) { fragColor = vec4(0.0); return; }
    float a = radians(rot * (1.0 - str));

    // screen point -> card space (unmirrored P) -> local space with the fold top right (Q)
    vec2 s = (qt_TexCoord0 - 0.5) * VIEW;
    vec2 p = vec2(cos(a) * s.x + sin(a) * s.y, -sin(a) * s.x + cos(a) * s.y) / sc + 50.0;
    vec2 m = vec2((corner == 0.0 || corner == 3.0) ? -1.0 : 1.0, (corner == 2.0 || corner == 3.0) ? -1.0 : 1.0);
    vec2 q = 50.0 + m * (p - 50.0);

    bool isFlat = unf >= 0.999;
    vec3 fg = cardColor.rgb;
    vec4 col = vec4(0.0);
    float body = cover(cardSd(q, isFlat ? 0.0 : F));
    col = over(col, fg, body);
    vec2 d = vec2(X1 - X0, Y1 - Y0);   // soft shade: light top left -> darker bottom right
    col = over(col, vec3(0.0), body * SHADE * clamp01(dot(q - vec2(X0, Y0), d) / dot(d, d)));

    if (!isFlat) {   // the flap swings around the hinge A-B: tip from the mirrored corner (back up) to the real corner
        vec2 A = vec2(X1 - F, Y0), B = vec2(X1, Y0 + F), Mid = (A + B) * 0.5, inner = vec2(X1 - F, Y0 + F);
        float kk = cos(PI * unf);
        vec2 tip = Mid + (inner - Mid) * kk;
        bool back = kk > 0.0;
        float r = min(R, 0.45 * length(tip - A));
        // the flap always lies within the whole card – nearly edge-on its triangle collapses onto the hinge line and
        // every point of that line (far beyond the card) would get half coverage: a hairline through the picture
        float fl = flapCover(q, A, B, tip, r) * cover(cardSd(q, 0.0) - 1.0);
        col = over(col, back ? tabColor.rgb : fg, fl);
        float up = 1.0 - abs(kk);
        col = over(col, back ? vec3(0.0) : vec3(1.0), fl * (back ? 0.25 : 0.5) * up * FLAP_SHADE);
        if (!back) {   // close the hairline seam along the hinge
            float seam = abs(cross2(normalize(B - A), q - A)) - 0.3;
            col = over(col, fg, cover(seam) * cover(cardSd(q, 0.0)));
        }
    }

    if (shim > 0.0 && shim < 1.0) {   // double-stripe glint, always top left -> bottom right of the screen
        float inCard = cover(cardSd(p, 0.0));
        vec2 g0 = vec2(X0 - 10.0, Y0 - 14.0), g1 = vec2(X1 + 10.0, Y1 + 14.0);
        float g = clamp01(dot(p - g0, g1 - g0) / dot(g1 - g0, g1 - g0));
        float ps = inOutSine(shim), sh = -0.25 + 1.5 * ps, am = sin(PI * shim);
        float light = (dark > 0.5 ? 1.0 : 0.75) * GLINT, w = GLINT_W;
        float off[6] = float[](sh - 0.12 * w, sh - 0.075 * w, sh - 0.03 * w, sh + 0.005 * w, sh + 0.03 * w, sh + 0.055 * w);
        float val[6] = float[](0.0, light * am, 0.0, 0.0, light * 0.9 * am, 0.0);
        // like a canvas gradient: only stops inside 0..1, padded with the first/last of them
        float v = 0.0; bool anyStop = false; float po = 0.0, pv = 0.0; float first = 0.0, last = 0.0; bool done = false;
        for (int i = 0; i < 6; i++) {
            if (off[i] <= 0.0 || off[i] >= 1.0) continue;
            if (!anyStop) { anyStop = true; first = val[i]; if (g <= off[i]) { v = val[i]; done = true; } }
            else if (!done && g <= off[i]) { v = mix(pv, val[i], (g - po) / max(off[i] - po, 1e-5)); done = true; }
            po = off[i]; pv = val[i]; last = val[i];
        }
        if (anyStop && !done) v = last;
        col = over(col, vec3(1.0), inCard * min(1.0, v));
    }
    fragColor = col * alpha * qt_Opacity;
}
`;
export const FRAG = HEAD + BODY.replace("void main() {\n", "void main() {\n" + TEXCOORD);
const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

const rgba = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).concat(1);
// colours like the PC's Loading.qml: the card hsl(240 3% 50%) in both looks, the back of the flap darker in the dark look
export const CARD = rgba("#7c7c83"), TAB_LIGHT = rgba("#8a8a8e"), TAB_DARK = rgba("#5f5f63");
// brand/loadcard.json (corner 1 = top right, fold 21, tilt -7) and w = 1: the logo card comes first
export const LOAD_CARD = [1, 21, -7, 1];

// software drawing (no graphics chip): the shader runs on the processor and took SCAN°'s start +17–24 % at CPU 6×
// (labs/web-loadcard/mess, lead 23.11.: then the floating still picture)
export const SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i;
// card(canvas, {any}) -> draw({time, dark, leave}) and free(), or null without WebGL2 or with software drawing
// (any: true takes software drawing too – only for measuring on the PC)
export function card(canvas, { any = false } = {}) {
  const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false, depth: false, stencil: false,
                                           failIfMajorPerformanceCaveat: !any });
  if (!gl) return null;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || "");
  if (!any && SOFTWARE.test(renderer)) { gl.getExtension("WEBGL_lose_context")?.loseContext(); return null; }
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog) || "link");
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(["size", "qt_Opacity", "time", "still", "dark", "cardColor", "tabColor", "leave", "loadCard"]
    .map(n => [n, gl.getUniformLocation(prog, n)]));
  gl.uniform1f(u.qt_Opacity, 1);
  gl.uniform1f(u.still, 0);
  gl.uniform4fv(u.cardColor, CARD);
  gl.uniform4fv(u.loadCard, LOAD_CARD);
  return {
    draw({ time, dark, leave }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(u.size, canvas.width, canvas.height);
      gl.uniform1f(u.time, time);
      gl.uniform1f(u.dark, dark ? 1 : 0);
      gl.uniform4fv(u.tabColor, dark ? TAB_DARK : TAB_LIGHT);
      gl.uniform1f(u.leave, leave);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free() { gl.getExtension("WEBGL_lose_context")?.loseContext(); },   // the context goes now, not when the GC wants
  };
}
