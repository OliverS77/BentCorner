// libsodium.js 0.7.15 (ISC, vendor/) – ONE build for the whole app (review bloat B1, 08.11.2026): the "sumo" build, the
// only one with crypto_pwhash (Argon2id) for the protection code, pairing and rescue. Before, identity/devkeys loaded
// the standard build and guard/pairing/rescue the sumo one – with sync on both downloaded (724 KB more) and both
// started a WASM heap. Loaded on first use, once per page.
const SODIUM = "../vendor/sodium-sumo-0.7.15.mjs";
let loading = null;
export const lib = () => (loading ??= import(SODIUM).then(async m => { await m.default.ready; return m.default; }));
