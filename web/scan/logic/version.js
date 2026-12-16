// The web app's version – ONE place (Oliver 12.12.2026 for the public beta; the plan of 13.11.): only
// tools/web_dist.py writes it into a dist (--version 0.9.14 for a ship, 0.9.14.N for a test package; --beta), never by
// hand. Here in the repo it stays empty: a local build shows "work state" – never a made-up number. sw.js' SHELL
// (bc-scan-shell-vN) is only the cache name and is shown nowhere any more (it read as "0.24").
// VERSION: shown in Settings → About & legal, on the home screen's info rows and in „Your devices“ ("Web app · 0.9.14").
// BETA:    the public beta under /webapp – the word „Beta“ behind the version, its line in About and in „More“.
export const VERSION = "";
export const BETA = false;
