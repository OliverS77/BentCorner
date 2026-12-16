// Texts of the price alerts (pages/trade-alerts.js, the bell on the card page) that the desktop builds with a variable
// (legacy_de / de.py RULES) or keeps as a German key (legacy_de TEXTS) – word for word the desktop's (collection/alarms.py,
// qml/pages/TradePage.qml, qtquick). The plain English ones come through i18n/shared.txt (tr()).
export default {
  al_empty: ["No price alerts yet – click the bell on a card.", "Noch keine Preisalarme – klick an einer Karte auf die Glocke."],
  al_below: ["below {v}", "unter {v}"],
  al_above: ["above {v}", "über {v}"],
  al_drop: ["drops by {n} %", "fällt um {n} %"],
  al_rise: ["rises by {n} %", "steigt um {n} %"],
  al_fin_any: ["normal, else foil", "normal, sonst Foil"],
  al_fin_n: ["normal only", "nur normal"],
  al_fin_f: ["foil only", "nur Foil"],
  al_daily: ["Daily price", "Tagespreis"],
  al_avg7: ["Ø 7 days", "Ø 7 Tage"],
  al_avg30: ["Ø 30 days", "Ø 30 Tage"],
  al_note_list: ["Measured against the price when the alert was created (new cards of the list: from the first check). Each card reports once when it crosses the limit.",
                 "Gemessen am Preis beim Anlegen des Alarms (neue Karten der Liste: ab dem ersten Prüfen). Jede Karte meldet sich einmal, wenn sie die Grenze überschreitet."],
  al_unknown: ["I don't know “{name}” – please use the exact card name.", "„{name}“ kenne ich nicht – bitte den genauen Kartennamen."],
};
