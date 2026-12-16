// The thread count the scanner starts with, chosen in the debug display (lead 22.11.2026: Oliver's link with ?threads=1
// lost its query on the way through the gate – a button needs no address). The same stored value as ?threads=1|2|4|auto
// (recog/scanner.js THREADS_PICK); it takes effect when the scanner starts, so the page reloads after a pick.
//   pick(v)  "1" | "2" | "4" -> stored; "auto" -> removed (the scanner's own choice: phone 1 since T4, computer 4)
//   picked() the stored value ("1" | "2" | "4") or "auto"
export const KEY = "bc-scan-threads";
export const CHOICES = ["1", "2", "auto"];

const store = s => s ?? (typeof localStorage !== "undefined" ? localStorage : null);

export function pick(v, s) {
  const st = store(s);
  if (!st) return false;
  try {
    if (v === "auto") st.removeItem(KEY);
    else if (/^[124]$/.test(String(v))) st.setItem(KEY, String(v));
    else return false;
    return true;
  } catch (e) { return false; }   // private mode: nothing kept
}

export function picked(s) {
  try { const v = store(s)?.getItem(KEY); return /^[124]$/.test(v || "") ? v : "auto"; } catch (e) { return "auto"; }
}
