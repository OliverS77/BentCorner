// Settings search (ui/qsettings.py): the search text and the words people search for that the settings say differently
// (qsettings.SYNONYMS – only those that lead to something on the web's settings page; both languages, lower case).
//   terms(query) -> [the text, its synonyms …]     matches(text, terms) -> does a part of the page contain one of them
export const SYNONYMS = {
  backup: ["sicherung"], sichern: ["sicherung"], sicherung: ["backup"],
  datenschutz: ["privatsphäre"], privacy: ["privacy"],
  dunkel: ["aussehen"], dark: ["appearance"], hell: ["aussehen"], light: ["appearance"], theme: ["appearance", "aussehen"],
  farbe: ["aussehen", "farbe"], color: ["appearance", "color"], skin: ["appearance", "aussehen"],
  animation: ["motion", "bewegung"], animationen: ["bewegung"],
  kamera: ["scan"], camera: ["scan"], webcam: ["scan"],
  preis: ["preis", "währung"], price: ["price", "currency"], euro: ["währung", "currency"],
  shop: ["shop", "marktplätze"], cardmarket: ["cardmarket"], tcgplayer: ["tcgplayer"],
  update: ["update"], version: ["version"],
  sprache: ["sprache"], language: ["language"],
  lizenz: ["drittanbieter"], lizenzen: ["drittanbieter"], license: ["third-party"], licenses: ["third-party"],
  freund: ["freunde", "orbit"], friend: ["friends", "orbit"], freunde: ["freunde", "orbit"], friends: ["friends", "orbit"],
  speicher: ["daten", "mb"], storage: ["data", "mb"], löschen: ["löschen"], delete: ["delete"],
  spiel: ["spiel"], game: ["game"], scalper: ["scalper"],
  kaffee: ["coffee"], spende: ["coffee"], spenden: ["coffee"], donate: ["coffee"],
};

export function terms(query) {
  const q = String(query || "").trim().toLowerCase();
  return q ? [...new Set([q, ...(SYNONYMS[q] || [])])] : [];
}

export const matches = (text, ts) => { const s = String(text || "").toLowerCase(); return ts.some(x => s.includes(x)); };
