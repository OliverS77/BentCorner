// Which print is it most likely? – 1:1 from the desktop's carddb.print_likeliness and panels.CardPanel.confusion
// (the other versions while editing a counted card: what the scanner most likely mixed up first).

// sort key "most likely print first": the image match's pick, then prints that exist in this finish (prerelease
// promos: foil only), booster prints before promos / The List, then cheaper (more of them around), then newer
export function likeliness(r, { pick = null, foil = false, game = "mtg" } = {}) {
  const code = String(r.set_code || r.set || "").toLowerCase();
  const rid = String(r.id || "").replace(/_[^_]*$/, "");
  let fin = r.finishes || "";
  fin = typeof fin === "string" ? fin.split(",") : [...fin];   // Python: "".split(",") == [""] – counts as "another finish"
  const otherFinish = fin.length > 0 && (foil ? !fin.includes("foil") && !fin.includes("etched") : !fin.includes("nonfoil"));
  const promo = !!(r.promo_types && r.promo_types.length) || code === "plst" || (game === "mtg" && code.length === 4 && code.startsWith("p"));
  const price = (foil ? r.eur_foil : r.eur) || r.eur || r.usd || 1e9;
  const newer = [...String(r.released || "")].map(c => String.fromCodePoint(0x10FFFF - c.codePointAt(0))).join("");
  return [pick === null || rid !== String(pick).replace(/_[^_]*$/, ""), otherFinish, !r.booster, promo, price, newer];
}

// "97s" -> "97", The List "AKH-97" -> "97" (the set code in front isn't part of it)
export const coreNumber = n => [...String(n || "").split("-").pop()].filter(c => c >= "0" && c <= "9").join("");

// confusion key of another version c of the edited card e: same image (twins: ids of the scanner's image group) or the
// same core number first, then the most likely print
export function confusion(c, e, twins = new Set(), game = "mtg") {
  const num = coreNumber(e.number);
  const twin = twins.has(String(c.id || "").replace(/_[^_]*$/, "")) || (!!num && coreNumber(c.number) === num);
  return [!twin, ...likeliness(c, { foil: !!e.foil, game })];
}

// Python's tuple comparison (False < True, numbers, strings by code point)
export function cmpKey(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const x = a[i], y = b[i];
    if (x === y) continue;
    if (typeof x === "boolean" || typeof x === "number") return Number(x) < Number(y) ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return a.length - b.length;
}

// panels.open_edit: the edited print first, then the others by confusion
export function otherVersions(list, e, twins, game) {
  return list.map((c, i) => [c.id !== e.id, confusion(c, e, twins, game), i])
    .sort((a, b) => (a[0] - b[0]) || cmpKey(a[1], b[1]) || a[2] - b[2]).map(x => list[x[2]]);
}
