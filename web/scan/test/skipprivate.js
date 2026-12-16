// A few checks also read files that stay private (the helper mode, server tools, the old /testapp page …). The public
// source has only web/scan: there such a check is skipped with a clear reason instead of failing; the private
// repository has the files and runs it in full (web-export-rest, 16.12.2026).
//     test("…", { skip: missing(url or path, …) }, () => …)
import { existsSync } from "node:fs";
import { relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

// -> false when every file is there, else the reason node --test prints ("SKIP … not in this checkout …")
export function missing(...urls) {
  const gone = urls.map(u => u instanceof URL ? fileURLToPath(u) : String(u)).filter(p => !existsSync(p));
  return gone.length ? `${gone.map(p => relative(ROOT, p).replace(/\\/g, "/")).join(", ")} not in this checkout ` +
    "(private, not in the public source) – this check runs in the private repository" : false;
}
