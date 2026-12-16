// The same card again after a reload (lead 25.11.2026): the scan list outlives a reload, the scanner's memory of the
// card lying there does not – SCAN° counts that card once more. It is counted (never left out silently), with a note
// and "Undo". Only SCAN°'s own first count after the start, and only while the list's newest copy is the loaded one
// (or the list is empty: a new log started in the "Last log" question).
//   const note = start(newest)   newest = the list's newest copy when the page loaded ({id, lang, added}) or null
//   note.first(prev, now)        once, at SCAN°'s first own count: prev = the newest copy before that count (null = empty), now = the
//                                copy just counted -> true = the same print in the same language as before the reload
export function start(newest) {
  let before = newest && newest.id != null ? { id: newest.id, lang: newest.lang || "", added: newest.added } : null;
  let open = true;
  return {
    first(prev, now) {
      if (!open) return false;
      open = false;
      const b = before;
      before = null;
      if (!b || !now) return false;
      // the list got another newest copy since the start (counted by hand, by the question): not the reload's card any more.
      // An empty list is fine – "Start new log" in the question after the start, or the old copy taken out by hand
      if (prev && prev.added !== b.added) return false;
      return now.id === b.id && (now.lang || "") === b.lang;
    },
  };
}
