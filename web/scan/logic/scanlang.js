// Which language a counted card gets – the desktop's rule (scanner/recognizer.py _lang_vote / _check_lang /
// _take_log_lang), for what the phone can read: SCAN° reads the language from the card's collector line (entry.lang)
// or it doesn't.
//   1. a language read clearly (the collector line of this card's set) wins – always;
//   2. the print exists in only one language (or the card data doesn't know): that one / the default – no question;
//   3. unclear: the log's language (Scan settings → Language), if the print exists in it;
//   4. unclear: like the last cards of this log (their language was read or answered), if the print exists in it;
//   5. otherwise ask (the language question) – never a guess. 0 falsely sure stays the first rule.
// -> {lang, why: "read" | "only" | "default" | "log" | "last"} or {ask: [languages]}

export function decide({ read = "", langs = [], logLang = null, lastLang = null, defaultLang = "en" } = {}) {
  if (read) return { lang: read, why: "read" };
  if (langs.length === 0) return { lang: defaultLang, why: "default" };
  if (langs.length === 1) return { lang: langs[0], why: "only" };
  if (logLang && langs.includes(logLang)) return { lang: logLang, why: "log" };
  if (lastLang && langs.includes(lastLang)) return { lang: lastLang, why: "last" };
  return { ask: orderLangs(langs, defaultLang) };
}

// the question's order: the default language first, then English, then as the card data lists them
export function orderLangs(langs, defaultLang = "en") {
  const first = [defaultLang, "en"].filter((l, i, a) => langs.includes(l) && a.indexOf(l) === i);
  return [...first, ...langs.filter(l => !first.includes(l))];
}

// "like the last cards": the language the log's last card settled on (read, answered, the log's or the last cards' –
// as the desktop's _set_lang_checked: per log, survives empty frames) – {sid, lang}. A card with only one language or
// no language data doesn't set it (nothing was decided there).
export function noteLast(prev, sid, why, lang) {
  return ["read", "answer", "log", "last"].includes(why) ? { sid, lang } : prev;
}
export const lastFor = (last, sid) => (last && last.sid === sid ? last.lang : null);
