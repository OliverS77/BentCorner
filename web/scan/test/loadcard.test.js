// The web's loading card is the PC's (lead 23.11.2026: "the PC wins"): the shader word for word, the logo card's values,
// the colours and the still pictures – a change on the PC shows up here as a failing test (copy it over, then).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BODY, FRAG, TEXCOORD, LOAD_CARD, CARD, TAB_LIGHT, TAB_DARK } from "../logic/loadcard-gl.js";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = path.join(WEB, "../..");
const read = f => fs.readFileSync(path.join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const hex = c => "#" + c.slice(0, 3).map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");

test("the shader is the PC's, word for word from the tuned values on", () => {
  const pc = read("qml/shaders/loadcard.frag");
  assert.equal(BODY, pc.slice(pc.indexOf("// tuned values")).trimEnd() + "\n");
  assert.ok(FRAG.startsWith("#version 300 es"));
  assert.equal(FRAG.split(TEXCOORD).length, 2, "the texture coordinate goes in once, at the top of main()");
});

test("the logo card first – brand/loadcard.json", () => {
  const b = JSON.parse(read("brand/loadcard.json"));
  assert.deepEqual(LOAD_CARD, [b.corner, b.fold, b.tilt, 1]);
});

test("the colours of Loading.qml", () => {
  const qml = read("qml/components/Loading.qml");
  assert.equal(hex(CARD), /cardColor: "(#[0-9a-f]{6})"/.exec(qml)[1]);
  const [, light, dark] = /tabColor: T\.light \? "(#[0-9a-f]{6})" : "(#[0-9a-f]{6})"/.exec(qml);
  assert.equal(hex(TAB_LIGHT), light);
  assert.equal(hex(TAB_DARK), dark);
});

test("the still pictures are the brand's", () => {
  for (const look of ["auf-hell", "auf-dunkel"])
    assert.equal(read(`web/scan/icons/loading-still-${look}.svg`), read(`brand/logo/loading-still-${look}.svg`));
});

test("the service worker keeps the card for offline", () => {
  const sw = read("web/scan/sw.js");
  for (const f of ["logic/loadcard.js", "logic/loadcard-gl.js", "logic/loadcard.worker.js", "icons/loading-still-auf-hell.svg",
                   "icons/loading-still-auf-dunkel.svg"])
    assert.ok(sw.includes(`"./${f}"`), f);
});

test("software drawing gets the still picture – real graphics chips the drawn card (lead 23.11.)", async () => {
  const { SOFTWARE } = await import("../logic/loadcard-gl.js");
  for (const r of ["Google SwiftShader", "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)",
                   "llvmpipe (LLVM 15.0.7, 256 bits)", "Microsoft Basic Render Driver", "softpipe"])
    assert.ok(SOFTWARE.test(r), r);
  for (const r of ["Adreno (TM) 740", "Mali-G78 MC14", "Apple GPU", "ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)",
                   "PowerVR Rogue GE8320", "Samsung Xclipse 920"])
    assert.ok(!SOFTWARE.test(r), r);
});

test("the debug text says which form ran (webgl | still | off)", () => {
  assert.match(read("web/scan/app.js"), /loadcard: \$\{loadCardLine\(\)\}/);
});
