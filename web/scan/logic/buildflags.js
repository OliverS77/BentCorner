// What a dist was built for – only tools/web_dist.py changes it, never by hand (lead 06.11.2026).
// SYNC_TEST: the sync test version for Oliver's first PC ↔ phone test (/testapp/sync/, built with --sync-test) – web_dist
//            also gives every bc- name of the page code (database, caches, small settings) its own prefix, so the test
//            version never reads or writes the app's data on the same phone (one origin, one IndexedDB).
// SYNC:      ALL sync and online-backup surfaces (devices page, setup switch, settings → backup, the Orbit card, the
//            sync running) – off in web-all, on in the test version, on with the big 0.9.7 (lead 06.11.).
// SYNC_BASE: the vault server's base URL – empty here; the test version gets its test instance, the big 0.9.7 the real
//            server. No server path is written anywhere else (vaultnet takes it from here).
export const SYNC_TEST = false;
export const SYNC = false;
export const SYNC_BASE = "";
// RELAY / RELAY_BASE: friends through the mailbox (logic/relay.js) – off/empty in web-all, the test version speaks to the
// test box (never the real mailbox), the big 0.9.7 to the real one.
export const RELAY = false;
export const RELAY_BASE = "";
// SPHERE: the turning sphere for coupling (showing it and reading it with the camera) – off (lead/Oliver 11.11., U5:
// „Code reicht“): a device shows only the text code and the other types it. The code stays for later (like the PC's
// PHONE_CAMERA); never changed by web_dist.
export const SPHERE = false;
