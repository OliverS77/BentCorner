// The web app's GPL notices (the desktop's ui/qsetpages.gpl_notice; lead 03.11. – WEB-LUECKEN 230). A version may
// never say "GPL" without a link to ITS source code: with SOURCE_URL empty nothing is shown at all. Gordon 03.11.: the
// same repository (folder web/scan), a tag "web-v<version>" per release (tools/public/commit_public.py --web), pushed
// BEFORE the web upload. Set 16.12.2026 (round web-oeffnen, Oliver via Gordon, legal 16.12.): the web code is public
// from web package 0.9.14.117 on – the app links …/tree/web-v<its version>, the exact code state it runs.
export const SOURCE_URL = "https://github.com/OliverS77/BentCorner";
// the attribution of our additional terms (GPL-3.0 section 7(b)) – word for word in every language, never tr()
export const ATTRIBUTION = "Based on Bent°Corner – https://bentcorner.app";
export const COPYRIGHT = "Copyright (C) 2026 Oliver Schunn";

// -> the release's source address ("…/tree/web-v0.9.14.117") or "" (no notice). version: the shown one ("0.9.14.117
// Beta"); its number with up to four parts names the tag (a ship 0.9.14, a package 0.9.14.117 – logic/version.js)
export function sourceOf(url = SOURCE_URL, version = "") {
  const u = String(url || "").trim().replace(/\/+$/, "");
  if (!/^https:\/\//.test(u)) return "";
  return /^\d+\.\d+/.test(String(version)) ? `${u}/tree/web-v${String(version).match(/^\d+\.\d+(\.\d+){0,2}/)[0]}` : u;
}
