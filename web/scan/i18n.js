// The few texts of the web scanner, German and English (like the app: English is the source, German beside it).
import { KEY } from "./i18n/account.js";
const TEXTS = {
  title: ["Scan Magic<br>cards", "Magic-Karten<br>scannen"],
  intro: ["Recognizes Magic cards right on your phone with the camera. Nothing is uploaded.",
          "Erkennt Magic-Karten direkt auf dem Handy mit der Kamera. Nichts wird hochgeladen."],
  start_details: ["Details", "Details"],   // the start page's technical rows (files, version, storage) fold away behind it
  sec_phone: ["On this device", "Auf diesem Gerät"],
  sec_app: ["App", "App"],
  info_version: ["Version", "Version"],
  ver_work: ["work state", "Arbeitsstand"],   // a local build without web_dist --version (update.js shownVersion)
  // the public beta (Oliver 12.12.2026), legal's wording 12.12., verbatim. beta_line: the setup only – "lives only in
  // this browser" is true there, but not for someone with an account and online backup; beta_short: the lasting
  // places (About & legal, „More“)
  beta_line: ["Beta: bugs are possible. Your collection lives only in this browser. Save it as a file.",
              "Beta: Fehler sind möglich. Deine Sammlung liegt nur in diesem Browser. Sichere sie als Datei."],
  beta_short: ["Beta: bugs are possible. Save your collection as a file.",
               "Beta: Fehler sind möglich. Sichere deine Sammlung als Datei."],
  // feedback by mail (Gordon/Oliver 12.12.2026; wording with legal): the app sends nothing itself – logic/feedback.js
  feedback: ["Report a bug or send feedback", "Fehler melden oder Rückmeldung"],
  feedback_subject: ["Bent°Corner web app {v} – feedback", "Bent°Corner Web-App {v} – Rückmeldung"],
  feedback_ask: ["What happened? (Write here.)", "Was ist passiert? (Hier schreiben.)"],
  feedback_ver: ["Version", "Version"], feedback_dev: ["Device", "Gerät"],
  // no mail program opened (PC: „No mail program found. The address {mail} is copied.“ – the web can't be sure: a question)
  feedback_nomail: ["No mail program opened? The address {mail} is copied.", "Kein Mail-Programm aufgegangen? Die Adresse {mail} ist kopiert."],
  feedback_nomail_write: ["No mail program opened? Write to {mail}.", "Kein Mail-Programm aufgegangen? Schreib an {mail}."],
  info_offline: ["Offline", "Offline"],
  offline_yes: ["works", "nutzbar"],
  offline_after: ["after the download", "nach dem Download"],
  info_storage: ["Storage used", "Speicher belegt"],
  storage_val: ["{u} of {q} MB", "{u} von {q} MB"],
  tab_start: ["Start", "Start"],
  scan: ["Scan", "Scannen"],
  loading_pct: ["Loading … {p} %", "Wird geladen … {p} %"],
  scan_starting: ["SCAN° is starting … {p} %", "SCAN° startet … {p} %"],
  how_found: ["Card found …", "Karte gefunden …"],
  reprint_hint: ["If a card exists in several prints with the same image, you pick yours with a tap.",
                 "Gibt es eine Karte in mehreren Drucken mit gleichem Bild, wählst du deinen per Tipp."],
  size_hint: ["Loads about {mb} MB once – best over Wi-Fi.", "Lädt einmalig ca. {mb} MB – am besten im WLAN."],
  // the last row of „More“ while the web app is not on the home screen (marketing's version 2, legal ok 12.12.2026)
  more_home: ["Add to home screen", "Auf den Home-Bildschirm"],
  download: ["Download", "Herunterladen"],
  ai_ready: ["SCAN° ready", "SCAN° bereit"],
  try_again: ["Try again", "Nochmal versuchen"],
  restarted: ["Restarted to fix the start – please tap once more.", "Neu gestartet – bitte noch einmal tippen."],
  start_camera: ["Start camera", "Kamera starten"],
  camera_opening: ["Opening camera …", "Kamera wird geöffnet …"],
  missing: ["missing", "fehlt"],
  loading: ["Loading …", "Wird geladen …"],
  ready: ["ready", "fertig"],
  waiting: ["waiting", "wartet"],
  after: ["Afterwards", "Danach"],
  offline: ["works offline", "offline nutzbar"],
  stage_model: ["SCAN° Engine", "SCAN° Engine"],
  stage_index: ["Card index", "Kartenindex"],
  stage_cards: ["Card data", "Kartendaten"],
  stage_ocr: ["Text recognition", "Texterkennung"],
  stage_start: ["Starting SCAN°", "SCAN° starten"],
  no_camera: ["No camera access. Allow the camera for this page in the browser settings and try again.",
              "Kein Zugriff auf die Kamera. Erlaube die Kamera für diese Seite in den Browser-Einstellungen und versuch es noch einmal."],
  no_https: ["The camera only works over https.", "Die Kamera geht nur über https."],
  // L4b (lead 12.12.2026): a delete or the start's open waits for another tab that still holds the storage – two short lines, the key beside
  db_wait_tab: ["Bent°Corner is still open in another tab.", "Bent°Corner ist noch in einem anderen Tab offen."],
  db_wait_close: ["Close it, then reload.", "Schließ ihn, dann neu laden."],
  db_reload: ["Reload", "Neu laden"],
  // z17: a part of the app didn't load (a dead spot) – the quiet line at the top, „Reload“ beside (logic/loadfail.js)
  load_part_failed: ["Part of the app didn't load – check the connection, then reload.", "Ein Teil der App hat nicht geladen – Verbindung prüfen, dann neu laden."],
  load_failed: ["Loading failed – check the connection and try again.", "Laden fehlgeschlagen – Verbindung prüfen und nochmal versuchen."],
  // a failed download names its step (err.step of scanner.js)
  err_files: ["Couldn't fetch the file list – check the connection and try again.",
              "Dateiliste nicht erreichbar – Verbindung prüfen und nochmal versuchen."],
  err_nogame: ["SCAN° can't scan {game} here right now – please try again later.",
               "SCAN° kann {game} hier gerade nicht scannen – bitte später noch einmal versuchen."],
  err_download: ["Download stopped at “{stage}”{http} – check the connection and try again.",
                 "Download bei „{stage}“ abgebrochen{http} – Verbindung prüfen und nochmal versuchen."],
  err_runtime: ["SCAN° doesn't load in this browser. Try again; if it stays, try Chrome or Safari.",
                "SCAN° lädt in diesem Browser nicht. Nochmal versuchen; bleibt es so, Chrome oder Safari probieren."],
  err_cards: ["The card data couldn't be read. Try again – it loads fresh.",
              "Die Kartendaten ließen sich nicht lesen. Nochmal versuchen – sie laden dann neu."],
  err_ocr: ["Starting SCAN° (text recognition) didn't work on this device. Close other apps and try again.",
            "SCAN°-Start (Texterkennung) klappt auf diesem Gerät nicht. Andere Apps schließen und nochmal versuchen."],
  err_model: ["Starting SCAN° (image recognition) didn't work on this device. Close other apps and try again.",
              "SCAN°-Start (Bilderkennung) klappt auf diesem Gerät nicht. Andere Apps schließen und nochmal versuchen."],
  counted: ["+1 · counted", "+1 · gezählt"],
  cards: ["cards", "Karten"],
  card: ["card", "Karte"],
  nothing_yet: ["Nothing scanned yet", "Noch nichts gescannt"],
  pause: ["Pause", "Pause"],   // the desktop's bar item (same word in German)
  top_hit: ["Biggest hit", "Größter Treffer"],   // ScanTiles "Biggest hit" (locales/de.py)
  session: ["Log · {n} cards", "Log · {n} Karten"],
  list: ["List", "Liste"],
  list_total: ["{n} cards · {k} different", "{n} Karten · {k} versch."],
  list_total_1: ["1 card", "1 Karte"],
  list_empty: ["No cards yet – scan one.", "Noch keine Karten – scann eine."],
  licenses: ["Third-party notices", "Hinweise zu Drittanbietern"],
  only_here: ["Stored on this device only.", "Nur auf diesem Gerät gespeichert."],
  share: ["Share", "Teilen"],
  copied: ["Copied", "Kopiert"],
  clear: ["New log", "Neues Log"],
  clear_q: ["Start a new log?", "Neues Log starten?"],
  clear_why: ["This log ends and is kept under Logs – the cards stay in your library.",
              "Dieses Log endet und bleibt unter Logs gespeichert – die Karten bleiben in deiner Bibliothek."],
  cancel: ["Cancel", "Abbrechen"],
  undone: ["Removed: {name}", "Entfernt: {name}"],
  same_reload: ["Same card as before reloading", "Dieselbe Karte wie vor dem Neuladen"],
  // scanner.js codes the status bar says in the web's own words (logic/stagebar.js; the rest are the desktop's)
  how_unsure: ["Which card?", "Welche Karte?"],
  how_hold: ["Hold still …", "Ruhig halten …"],
  // the name the lines read while SCAN° is still checking the card (stagebar NAME_PREVIEW) – nothing is counted yet
  scan_checking: ["{name} – checking …", "{name} – prüfe …"],
  // a card SCAN° hasn't settled for 12 s (stagebar STUCK, lead 20./21.11.2026): a line, no pop-up – the magnifier
  // beside it; it still looks (never "can't read" – it may yet count)
  scan_stuck: ["Still looking – hold still or use the search", "Sucht noch – ruhig halten oder Suche nutzen"],
  // debug display
  yes: ["yes", "ja"],
  no: ["no", "nein"],
  diag_isolated: ["isolated", "isoliert"],
  diag_threads: ["threads", "Threads"],
  diag_cores: ["cores", "Kerne"],
  diag_nosw: ["no service worker", "ohne Service Worker"],
  diag_storage: ["storage {u} of {q} MB", "Speicher {u} von {q} MB"],
  diag_scans: ["scans/s", "Scans/s"],
  diag_runs: ["runs/s", "Läufe/s"],
  diag_runs_scan: ["runs/scan", "Läufe/Scan"],
  diag_read: ["read", "gelesen"],
  diag_camera: ["camera", "Kamera"],
  diag_threads_pick: ["threads at start", "Threads beim Start"],
  diag_auto: ["auto", "auto"],
  diag_asked: ["asked", "angefragt"],
  diag_try2: ["2nd try", "2. Versuch"],
  diag_model: ["model", "Modell"],
  diag_fp_ready: ["ready ({s} s to load)", "bereit ({s} s geladen)"],
  diag_fp_loading: ["loading …", "lädt …"],
  diag_fp_failed: ["load failed", "Laden fehlgeschlagen"],
  diag_fp_off: ["not loaded", "nicht geladen"],
  diag_fp_nofp: ["nofp – off (no fingerprint, no image match)", "nofp – aus (kein Fingerabdruck, kein Bildvergleich)"],
  diag_unlogged: ["{n} rounds not logged", "{n} Runden ohne Log"],
  diag_total: ["total", "gesamt"],
  diag_foot: ["ms · mean of the last 10 · tap = copy", "ms · Mittel der letzten 10 · Tipp = kopieren"],
  which_print: ["Which print?", "Welcher Druck?"],
  which_print_why: ["Name is certain, the print isn't – tap yours.", "Name sicher, Druck nicht – tippe auf deinen."],
  which_card: ["Which card?", "Welche Karte?"],
  which_card_why: ["Not sure – tap yours.", "Nicht sicher – tippe auf deine."],
  none_of_these: ["None of these", "Keine davon"],
  skip: ["Skip", "Überspringen"],
  // library (lib.js)
  tab_lib: ["Library", "Bibliothek"],
  mode_mine: ["My collection", "Meine Sammlung"],
  mode_all: ["All cards", "Alle Karten"],
  mode_alt: ["Alt-arts", "Alt-Arts"],
  lib_search: ["Search", "Suchen"],   // without "…": the narrow field cut it to "Search ." (Oliver 29.11.)
  // what a sort does (ui/qlibrary.SORT_DESC; word for word the desktop's English in locales/legacy_de.py – German source,
  // so not through the tr() bridge, which reads locales/de.py)
  sortd_relevance: ["With search text: name matches first, then type line, rules text, artist … Without search text: alphabetically.",
                    "Mit Suchtext: Treffer im Namen zuerst, dann Typzeile, Regeltext, Künstler … Ohne Suchtext: alphabetisch."],
  sortd_count: ["your collection: most copies first, ties alphabetically", "deine Sammlung: meiste Exemplare zuerst, bei gleicher Anzahl alphabetisch"],
  sortd_name: ["alphabetical by card name", "alphabetisch nach Kartenname"],
  sortd_price: ["by the card's price", "nach Preis der Karte"],
  sortd_set: ["by set release, then by collector number", "nach Erscheinen des Sets, darin nach Kartennummer"],
  sortd_new: ["collection: most recently added · all cards: most recently released", "Sammlung: zuletzt hinzugefügt · alle Karten: zuletzt erschienen"],
  sortd_type: ["creature, planeswalker, instant, sorcery, artifact, enchantment, battle, land",
               "Kreatur, Planeswalker, Spontanzauber, Hexerei, Artefakt, Verzauberung, Schlacht, Land"],
  sortd_mv: ["by mana value", "nach Manawert"],
  sortd_color: ["white, blue, black, red, green, multicolored, colorless", "Weiß, Blau, Schwarz, Rot, Grün, mehrfarbig, farblos"],
  sortd_rarity: ["mythic, rare, uncommon, common", "Mythic, Rare, Uncommon, Common"],
  lb_close: ["Close the list", "Liste schließen"],
  // Undo / Redo for the whole app (logic/undo.js; the desktop's words, its labels in both languages)
  redo: ["Redo", "Wiederholen"],
  undo_cleared_game: ["not after switching the game", "nach dem Spielwechsel nicht mehr"],   // Undo.clearedWhy() – the grey reason on the empty Undo row
  undo_collection: ["Collection", "Sammlung"], undo_lists: ["Lists", "Listen"], undo_wishlist: ["Wishlist", "Wunschliste"],
  undo_binders: ["Binders", "Binder"], undo_decks: ["Decks", "Decks"], undo_friends: ["Friends", "Freunde"],
  undo_offer: ["Trade offer", "Tauschangebot"], undo_trade: ["Trade", "Tausch"], undo_log: ["End log", "Log beenden"],
  // "?" in the library: the desktop's search syntax (ui/searchbox.SYNTAX_HELP, its English in locales/legacy_de.py),
  // one row per example for the phone
  syn_title: ["Search field syntax", "Suchfeld-Syntax"],   // the "?" line at the top of the Advanced search
  lib_sets_key: ["Sets", "Sets"],   // the „⋯“ list's key for Set completion (the page's title stays)
  lib_tools: ["Tools", "Werkzeuge"],   // v2: the „⋯“ key next to the sorting (its name for screen readers)
  syn_head: ["Search field syntax (Enter turns it into chips):", "Suchfeld-Syntax (Enter macht daraus Chips):"],
  syn_type: ["type / subtype / supertype", "Typ / Untertyp / Übertyp"],
  syn_kw: ["keyword", "Keyword"],
  syn_oracle: ["rules text contains", "Regeltext enthält"],
  syn_name: ["name / artist / flavor text", "Name / Künstler / Flavor-Text"],
  syn_color: ["colors: includes / exactly / at most (w u b r g c m)", "Farben: enthält / genau / höchstens (w u b r g c m)"],
  syn_num: ["mana value, power, toughness, price", "Manawert, Stärke, Widerstand, Preis"],
  syn_rar: ["rarity, set, legal in format", "Seltenheit, Set, legal in Format"],
  syn_year: ["year the print came out", "Erscheinungsjahr des Drucks"],
  syn_minus: ["minus in front = exclude", "Minus davor = ausschließen"],   // the desktop adds "(red ✕)" – the web has no red
  syn_rest: ["Everything else is searched as free text in name, rules text, type, artist …",
             "Alles andere wird als freier Text in Name, Regeltext, Typ, Künstler … gesucht."],
  lib_count: ["{n} cards", "{n} Karten"],
  lib_count_1: ["1 card", "1 Karte"],
  // the card page's "My lists" (pages/cardlists.js – qml MyLists): the desktop's fold title is German in its code
  // ("Meine Listen"); de.py RULES "(.+?) entries"
  cd_mylists: ["My lists", "Meine Listen"],
  cd_entries: ["{n} entries", "{n} Einträge"],
  cd_list_none: ["none", "keine"],
  // The mini game (pages/scalper.js; its name = art.title): the intro is de.py's (its key has a line break, shared.txt can't hold it);
  // the touch words are the web's own (the desktop says click/space) – a phone deviation (lead 02.11.)
  sc_intro: ["Collect boosters, shoot the scalpers –\ndon't let any cross the line.", "Sammle Booster ein, schieß die Scalper ab –\nlass keinen über die Linie."],
  sc_tap_start: ["Tap to start", "Tippen zum Starten"],
  sc_tap_on: ["Tap – continue", "Tippen – weiter"],
  sc_tap_again: ["Tap – again", "Tippen – nochmal"],
  sc_touch: ["Finger: move · keep it down: shoot", "Finger: bewegen · liegen lassen: schießen"],
  sc_pause: ["Pause", "Pause"],
  sc_go_on: ["Continue", "Weiter"],
  // binders (pages/binder.js, lib-binders.js): de.py RULES "(.+?) owned" / "(.+?) missing"; the phone shows one page at a time
  bnd_title: ["Binder", "Binder"],
  bnd_page: ["Page {a} of {n}", "Seite {a} von {n}"],
  bnd_have: ["{n} owned", "{n} da"],
  bnd_missing: ["{n} missing", "{n} fehlen"],
  // several cards at once (lib-select.js, ui/qselect.py – the desktop's f-strings, its words)
  sel_hint: ["Tap cards to choose them", "Tippe Karten an, um sie zu wählen"],
  sel_n: ["{n} cards chosen", "{n} Karten gewählt"],
  sel_more: ["More …", "Weitere …"],   // the choice bar's rarer actions (All · None · Change · trash) – "More" alone is the main nav's
  sel_cards: ["{n} cards", "{n} Karten"],
  sel_to: ["{n} cards → {name}", "{n} Karten → {name}"],
  sel_trade: ["{n} cards marked for trade", "{n} Karten zum Tausch markiert"],
  sel_changed: ["{n} copies changed", "{n} Kopien geändert"],
  sel_trashed: ["{n} copies in the trash – restore them under Logs → Trash", "{n} Kopien im Papierkorb – wiederherstellen unter Logs → Papierkorb"],
  sel_trash_q: ["Put {n} copies in the trash? They stay there for {days} days and can be restored (Logs → Trash).",
                "{n} Kopien in den Papierkorb legen? Sie bleiben dort {days} Tage und lassen sich wiederherstellen (Logs → Papierkorb)."],
  bnd_wished: ["{n} missing cards added to the wish list", "{n} fehlende Karten auf die Wunschliste gesetzt"],   // qbinder's toast
  bnd_none: ["This binder doesn't exist (any more).", "Diesen Binder gibt es nicht (mehr)."],
  bnd_hold: ["Hold a pocket to swap, insert it elsewhere, take it out or leave a gap.", "Tasche gedrückt halten: tauschen, woanders einfügen, herausnehmen oder Lücke lassen."],
  bnd_swap: ["Tap another pocket – the two swap places.", "Tippe auf eine andere Tasche – die beiden tauschen den Platz."],
  bnd_out: ["Take out", "Herausnehmen"],
  bnd_gap: ["Gap before", "Lücke davor"],
  bnd_m_swap: ["Swap", "Tauschen"], bnd_m_ins: ["Insert before", "Davor einfügen"],
  // the view (qbinder.open_other) and "Edit in …" (qbinder.editText)
  bnd_edit_in: ["Edit in {game}", "In {game} bearbeiten"],
  bnd_empty: ["Empty pocket", "Leere Tasche"],
  bnd_unknown: ["Unknown card", "Unbekannte Karte"],   // F4 (lead 11.11.): a slot whose card isn't in the card data
  bnd_other_only: ["Missing → wishlist and Delete work in {game} itself.", "Fehlende → Wunschliste und Löschen gehen in {game} selbst."],
  bnd_ins: ["Tap the pocket it should go before – the rest moves one on.", "Tippe die Tasche, vor die sie soll – der Rest rückt eins weiter."],
  bnd_taken: ["Taken out of the binder", "Aus dem Binder genommen"],
  bnd_addall: ["Add all prints", "Alle Drucke einsetzen"],
  bnd_nores: ["No card found – enter only the card name (e.g. Sol Ring).", "Keine Karte gefunden – nur den Kartennamen eingeben (z. B. Sol Ring)."],
  bnd_deleted: ["Binder deleted", "Binder gelöscht"],
  lib_total: ["{n} cards ({k} different)", "{n} Karten ({k} versch.)"],
  lib_shown: ["{n} shown", "{n} angezeigt"],
  lib_empty: ["Your library is still empty. Every card you scan lands here.",
              "Deine Bibliothek ist noch leer. Jede Karte, die du scannst, landet hier."],
  lib_none: ["No card matches the search.", "Keine Karte passt zur Suche."],
  lib_noprice: ["No prices in Core Orbit", "Keine Preise in Orbit Kern"],
  lib_display: ["Display", "Anzeige"],   // the desktop's sliders key: opens Settings → Presentation
  lib_alt_empty: ["No alt-arts yet. Your cards marked as alt-art on the desktop show up here.",
                  "Noch keine Alt-Arts. Hier stehen deine Karten, die du am Desktop als Alt-Art markiert hast."],
  // the desktop's colour hint, for the phone: tapping twice instead of a double click (lead 03.11.)
  adv_color_hint: ["C = colorless · M = multicolored. Tap a color twice = exactly this one, again = without this color (all others and colorless)",
                   "C = farblos · M = mehrfarbig. Eine Farbe doppelt tippen = genau diese, nochmal = ohne diese Farbe (alle übrigen und farblos)"],
  secret_show: ["Tap to show", "Tippen zum Anzeigen"],
  secret_hide: ["Tap to hide", "Tippen zum Verbergen"],
  secret_new: ["New code", "Neuer Code"],
  secret_new_q: ["Sure? Old code stops working – tap again", "Sicher? Alter Code wird ungültig – nochmal tippen"],
  secret_new_done: ["New code made", "Neuer Code erstellt"],
  secret_new_fail: ["Couldn't make a new code", "Neuer Code ging nicht"],
  new_set: ["New set: {name}", "Neues Set: {name}"],
  new_sets: ["New sets: {names}", "Neue Sets: {names}"],
  more_nodata: ["The card data isn't loaded on this device yet.", "Die Kartendaten sind auf diesem Gerät noch nicht geladen."],
  more_noprice: ["No price for this print today.", "Für diesen Druck gibt es heute keinen Preis."],
  pr_normal: ["Normal", "Normal"],
  pr_cm_web: ["€ prices: in the desktop app or on Cardmarket", "€-Preise: in der Desktop-App oder bei Cardmarket"],   // + OUT (cardmore.js)   // Pokémon (legal 03.11.)
  pr_day: ["Prices of {day}", "Preise vom {day}"],
  mt_artist: ["Illustrated by {name}", "Illustration: {name}"],
  lg_legal: ["legal", "legal"],
  lg_banned: ["banned", "gebannt"],
  lg_restricted: ["restricted", "eingeschränkt"],
  lg_not: ["not legal", "nicht legal"],
  lg_not_in: ["Not legal in: {list}", "Nicht legal in: {list}"],
  pt_count: ["{n} prints", "{n} Drucke"],
  pt_all: ["Show all {n}", "Alle {n} zeigen"],
  sec_data: ["Data", "Daten"],
  set_storage: ["Storage", "Speicher"],
  st_used: ["This page uses {mb} MB on this device: your collection, logs and settings, card data and SCAN°.",
            "Diese Seite belegt {mb} MB auf diesem Gerät: Sammlung, Logs und Einstellungen, Kartendaten und SCAN°."],
  st_save: ["Save backup", "Sicherung speichern"],
  st_load: ["Load backup", "Sicherung laden"],
  // legal 16.11.2026: with the sync shipped in the web, "everything stays" holds only without it
  st_why: ["Without device sync and online backup, everything stays on this device. A backup file brings it to another phone or back after deleting – newer entries win, nothing is removed.",
           "Ohne Abgleich und Online-Sicherung bleibt alles auf diesem Gerät. Eine Sicherungsdatei bringt es auf ein anderes Handy oder nach dem Löschen zurück – neuere Einträge gewinnen, nichts wird entfernt."],
  st_saved: ["Backup saved ({n} entries)", "Sicherung gespeichert ({n} Einträge)"],
  // the backup lamp (logic/backup.js) – Settings → Data, the line under "Save backup"
  bk_never: ["No backup saved yet – your collection is only on this device.", "Noch keine Sicherung gespeichert – deine Sammlung liegt nur auf diesem Gerät."],
  // legal 07.11.: with the online backup active and at least one exchange done, „only on this device“ isn't true
  bk_stale: ["Last backup {d} days ago – something has changed since.", "Letzte Sicherung vor {d} Tagen – seitdem hat sich etwas geändert."],
  bk_last: ["Last backup: {date}", "Letzte Sicherung: {date}"],
  bk_remind: ["Remind me again", "Wieder erinnern"],
  st_loaded: ["Loaded: {a} new, {u} updated", "Geladen: {a} neu, {u} aktualisiert"],
  st_bad: ["That isn't a Bent°Corner backup", "Das ist keine Bent°Corner-Sicherung"],
  st_wipe: ["Delete everything on this device", "Alles auf diesem Gerät löschen"],
  st_wipe_q: ["Sure? Collection is gone – tap again", "Sicher? Sammlung ist weg – nochmal tippen"],
  demo_missing: ["Demo not available here – the real scanner runs", "Demo hier nicht verfügbar – es läuft der echte Scanner"],
  lib_full: ["The phone's storage for this page is full.", "Der Speicher dieser Seite auf dem Handy ist voll."],
  sort_new: ["Newest", "Neueste"],
  sort_name: ["Name", "Name"],
  sort_set: ["Set", "Set"],
  sort_count: ["Count", "Anzahl"],
  sort_price: ["Price", "Preis"],
  sort_rarity: ["Rarity", "Seltenheit"],
  sort_color: ["Color", "Farbe"],
  sort_mv: ["Mana value", "Manawert"],
  sort_relevance: ["Best matches", "Beste Treffer"],
  sort_type: ["Card type", "Kartentyp"],
  on_scryfall: ["View on Scryfall", "Auf Scryfall ansehen"],
  lc_mine: ["In your collection", "In deiner Sammlung"],
  lc_add: ["+ Add a copy", "+ Exemplar hinzufügen"],
  lc_more: ["More about the card", "Mehr zur Karte"],
  lc_lang: ["Language", "Sprache"],
  lc_cond: ["Condition", "Zustand"],
  ok: ["OK", "OK"],
  soon: ["Coming soon", "Kommt bald"],
  soon_short: ["soon", "bald"],
  soon_adv: ["Advanced search", "Erweiterte Suche"],
  // advanced search (lib-adv.js): the desktop's own words come through tr() (i18n/shared.txt); these few have no
  // desktop text (adv_nopack: the desktop says "card database (Settings)") or clash there with another meaning
  adv_nopack: ["Advanced search needs the card data.", "Die erweiterte Suche braucht die Kartendaten."],
  adv_foil_none: ["none", "kein"],          // desktop: tr("kein") (Foil: any / only / none)
  adv_g_Legal: ["Legal", "Legal"],          // desktop: tr("Legal") – de.py's "Legal" is the legal notice ("Rechtliches")
  adv_g_Light: ["Light", "Licht"],          // Yu-Gi-Oh! attribute (games/yugioh.py) – de.py's "Light" is the theme ("Hell")
  adv_g_Power: ["Power", "Stärke"],         // Magic's power (games/mtg.py ranges) – de.py has "Kraft"
  adv_min: ["min", "min"],
  adv_max: ["max", "max"],
  // library steps 4–6 (lib.js, lib-sets.js): the web's own wording where the desktop has none (or says "load it via the
  // game button", which the web doesn't have – the pack loads by itself)
  lib_all_nopack: ["“All cards” needs the card data.", "„Alle Karten“ braucht die Kartendaten."],
  // ⑧ the notes' key and why (packnote.js) – only on a tap, never by itself
  pack_load: ["Load card data", "Kartendaten laden"],
  pack_loading: ["Loading card data …", "Kartendaten werden geladen …"],
  pack_why_offline: ["This phone is offline – once it is online again, tap “Load card data”.", "Das Handy ist offline – sobald es wieder online ist, „Kartendaten laden“ tippen."],
  pack_why_busy: ["Our server is busy right now – please try again in a moment.", "Unser Server ist gerade beschäftigt – bitte gleich noch einmal versuchen."],
  pack_why_error: ["Loading the card data didn’t work.", "Das Laden der Kartendaten hat nicht geklappt."],
  pack_none: ["There is no card data for this game in the web app yet.", "Für dieses Spiel gibt es in der Web-App noch keine Kartendaten."],
  sets_nopack: ["Set completion needs the card data.", "Der Set-Fortschritt braucht die Kartendaten."],
  sets_none: ["Nothing here yet – the sets of your cards show up here.", "Noch nichts – hier stehen die Sets deiner Karten."],
  // step 7, lists (lib-lists.js, lib-sets.js): composed desktop texts (their German comes from de.py RULES, which tr()
  // doesn't run) and the web's own words for what the phone does differently
  sets_tolist: ["Missing ({n}) → List", "Fehlende ({n}) → Liste"],   // CompletionPanel.qml: „Fehlende (n) → Liste ▾“
  sets_tolist_new: ["New own list “{name}”", "Neue eigene Liste „{name}“"],   // qcompletion: „New own list …“, name prefilled
  sets_tolist_done: ["{n} cards → “{name}”", "{n} Karten → „{name}“"],          // de.py RULES (\d+) cards → (.+)
  sets_tolist_none: ["Already on “{name}”.", "Steht schon auf „{name}“."],
  // the picked set's missing cards (qcompletion.nodeTitle / missing; de.py RULES „(\d+) Karten fehlen · …“, „(komplettes Set: …)“)
  sets_missing_v: ["{n} cards missing · {v}", "{n} Karten fehlen · {v}"],
  sets_missing_n: ["{n} cards missing", "{n} Karten fehlen"],   // Orbit Core: no money
  sets_missing_v1: ["1 card missing · {v}", "1 Karte fehlt · {v}"],   // one card: singular
  sets_missing_n1: ["1 card missing", "1 Karte fehlt"],
  sets_complete_set: ["(complete set: {v})", "(komplettes Set: {v})"],
  sets_complete: ["Complete! 🎉", "Komplett! 🎉"],
  lists_missing_name: ["Missing: {name}", "Fehlt: {name}"],                      // de.py RULES Missing: (.+)
  lists_pinned: ["“{name}”: exactly this printing", "„{name}“: genau dieser Druck"],   // de.py RULES
  lists_unpinned: ["“{name}”: any version", "„{name}“: beliebige Version"],            // de.py RULES
  // "Shared with friends" (logic/sharing.js, ui/qshared.py): the desktop's sentences with numbers – de.py RULES
  sh_lists: ["{n} lists", "{n} Listen"],
  sh_binders: ["{n} binders", "{n} Binder"],
  sh_lib_n: ["You share your whole library with {n} friends (all cards and counts).", "Du teilst deine ganze Bibliothek mit {n} Freunden (alle Karten und Anzahlen)."],
  sh_also_one: ["In addition you share {what} with this friend – change them one by one below.", "Außerdem teilst du {what} mit diesem Freund – unten einzeln änderbar."],
  sh_also_n: ["In addition you share {what} with these {n} friends – change them one by one below.", "Außerdem teilst du {what} mit diesen {n} Freunden – unten einzeln änderbar."],
  // the sharing of a friend's lists / a binder ended (pages/relay-ui.js tell; legal 04.12.2026, PC desk-deckteilen)
  rl_gone_lists: ["{name} no longer shares lists in {game} with you – they're gone on your side.", "{name} teilt in {game} keine Listen mehr mit dir – sie sind bei dir verschwunden."],
  rl_gone_binder: ["{name} no longer shares a binder in {game} with you – it's gone on your side.", "{name} teilt einen Binder in {game} nicht mehr mit dir – er ist bei dir verschwunden."],
  // deck sharing (legal 04.12.2026, PC = web: labs\_library\deckteilen\TEXTE.md): the composed sentences of logic/sharing.js
  ds_deck: ["Deck „{name}“", "Deck „{name}“"],
  ds_n_decks1: ["1 deck", "1 Deck"],
  ds_n_decks: ["{n} decks", "{n} Decks"],
  // decks count like lists – one post per game
  sh_slots: ["Almost full: you share {used} of at most {max} things (lists and decks per game, binders).", "Fast voll: du teilst {used} von höchstens {max} Dingen (Listen und Decks je Spiel, Binder)."],
  lists_off: ["“{name}” taken off the list", "„{name}“ von der Liste genommen"],
  lists_empty: ["Nothing on this list yet – add cards on their card page.", "Noch nichts auf dieser Liste – Karten kommen über ihre Kartenseite dazu."],
  lists_up: ["Move up", "Nach oben"],
  lists_down: ["Move down", "Nach unten"],
  soon_sets: ["Set completion", "Set-Fortschritt"],
  soon_value: ["Value", "Wert"],
  soon_export: ["Export & backup", "Export & Sicherung"],
  soon_display: ["Display", "Anzeige"],
  soon_all: ["All cards", "Alle Karten"],
  soon_sort: ["More sorting", "Mehr Sortierungen"],
  soon_prices: ["Prices", "Preise"],
  soon_text: ["Card text", "Kartentext"],
  soon_legal: ["Legality", "Legalität"],
  soon_prints: ["All prints", "Alle Drucke"],
  soon_rulings: ["Rulings", "Rulings"],
  // the shell (shell.js): bottom nav, "More", the areas still to come (texts from lead, terms as in the desktop app)
  nav_decks: ["Decks", "Decks"],
  nav_trade: ["Lists", "Listen"],   // Oliver + Gordon 29.11.2026: Orbit has its own key top right – was "Lists<br>Orbit"
  nav_more: ["More", "Mehr"],
  // „Karten aktuell halten“ (Oliver 17.11.2026): the desktop's words (performance, desk-mtgcatchup) – ka_busy/ka_done are controls
  ka_title: ["New cards", "Neue Karten"],
  ka_line_cards: ["{game}: new cards · about {mb} MB", "{game}: neue Karten · ca. {mb} MB"],
  ka_line_sets: ["{game}: new sets · about {mb} MB", "{game}: neue Sets · ca. {mb} MB"],
  ka_load: ["Load new sets", "Neue Sets laden"],
  ka_switch: ["Keep cards up to date automatically", "Karten automatisch aktuell halten"],   // legal 30.11.2026: without „always“ (data saving holds big updates)
  ka_ok: ["Cards up to date", "Karten sind aktuell"],
  ka_tip_on: ["On: New cards and sets load by themselves in the background.", "An: Neue Karten und Sets laden von selbst im Hintergrund."],
  ka_tip_off: ["Off: Bent°Corner only lets you know.", "Aus: Bent°Corner sagt nur Bescheid."],
  // legal 30.11.2026, bound to the detected case (only when the browser says so)
  ka_saving: ["Data saver or mobile data detected: Bent°Corner only loads big updates (over 20 MB) when you tap.",
              "Datensparen oder Mobilfunk erkannt: Große Updates (über 20 MB) lädt Bent°Corner erst, wenn du tippst."],
  ka_busy: ["Loading · {game} · {pct} %", "Lädt · {game} · {pct} %"],
  ka_fail: ["Loading stopped – try again.", "Laden unterbrochen – versuch es noch mal."],
  upd: ["Update", "Aktualisieren"],
  upd_look: ["Looking for an update …", "Suche nach Update …"],
  upd_ready: ["Update ready – tap to reload", "Update da – tippen zum Neuladen"],
  upd_go: ["New version – reloading", "Neue Version – lädt neu"],
  upd_none: ["You have the newest version", "Du hast die neueste Version"],
  back: ["Back", "Zurück"],
  pg_decks: ["Decks", "Decks"],
  pg_trade: ["Lists", "Listen"],   // was "Lists & Orbit" (Oliver 29.11.2026)
  pg_orbit: ["Orbit", "Orbit"],   // the Orbit page (the key top right)
  // a trade offer came in: where it waits now (legal 29.11.2026: hints with the old place "Lists & Orbit" move along)
  orb_offer_in: ["Trade offer from {name} received – Orbit → Friends → Trade offers", "Tauschangebot von {name} erhalten – Orbit → Freunde → Tauschangebote"],
  pg_sessions: ["Logs & stats", "Logs & Statistik"],
  pg_play: ["Play", "Spielen"],
  pg_playtest: ["Playtest", "Playtest"],   // the sub-tab Decks | Playtest (Oliver 04.12.2026; PC: tr "Playtest", same words)
  pg_life: ["Life counter", "Lebenspunkte"],
  pg_import: ["Import/Export", "Import/Export"],
  pg_profile: ["Profile", "Profil"],   // friends live on the Orbit page now (lead 30.11.2026)
  ph_games: ["Magic, Pokémon and Yu-Gi-Oh! – each game with its own collection.",
             "Magic, Pokémon und Yu-Gi-Oh! – jedes Spiel mit eigener Sammlung."],   // Lorcana hidden in the web (legal 02.11.)
  ph_settings: ["Language, appearance, scan settings and card data. \"SCAN° on your phone\": download and manage recognition data.",
                "Sprache, Aussehen, Scan-Einstellungen und Kartendaten. „SCAN° auf dem Handy“: Erkennungsdaten laden und verwalten."],
  pg_games: ["Switch game", "Spiel wechseln"],
  pg_settings: ["Settings", "Einstellungen"],
  pg_help: ["Help & licenses", "Hilfe & Lizenzen"],
  game_active: ["active", "aktiv"],
  game_held: ["waiting for release", "wartet auf Freigabe"],
  game_off: ["switched off", "abgeschaltet"],
  // the order (quickshell.reorderGames – the desktop drags, the phone has ↑ ↓)
  gm_sort: ["Order", "Reihenfolge"],
  gm_hint: ["↑ ↓ = order – it applies from now on instead of “most cards first”.", "↑ ↓ = Reihenfolge – sie gilt ab jetzt statt „meiste Karten zuerst“."],
  gm_auto: ["Sorted by card count – most first.", "Sortiert nach Kartenanzahl – meiste zuerst."],
  gm_own: ["Your own order.", "Deine eigene Reihenfolge."],
  sec_general: ["General", "Allgemein"],
  sec_scanning: ["Scanning", "Scannen"],
  set_lang: ["Language", "Sprache"],
  set_look: ["Appearance", "Aussehen"],
  look_system: ["System", "System"],
  look_light: ["Light", "Hell"],
  look_dark: ["Dark", "Dunkel"],
  set_ai: ["SCAN° on your phone", "SCAN° auf dem Handy"],
  ai_loaded: ["loaded", "geladen"],
  ai_missing: ["not loaded", "nicht geladen"],
  ai_stored: ["on this device", "auf dem Handy"],
  set_scan: ["Scan settings", "Scan-Einstellungen"],
  set_data: ["Card data", "Kartendaten"],
  help_pages: ["Help for every page", "Hilfe zu jeder Seite"],
  help_sources: ["Data sources & credits", "Datenquellen & Danksagungen"],
  help_privacy: ["Privacy & imprint", "Datenschutz & Impressum"],
  soon_mylists: ["My lists", "Meine Listen"],
  // Weniger Text Runde 2 (lead 30.11.2026; legal 29./30.11., labs\_scanner\textliste-en\EN.md): one short line, the full
  // text of before unchanged behind „More about it ›“ (foldMore) or an ⓘ (foldInfo) – at its place, no pop-up, PC = web
  lt_more: ["More about it", "Mehr dazu"],
  lt_how: ["How it works", "So geht's"],
  lt_where: ["Your collection lives in this browser – only what you share, sync or back up online in Full Orbit goes out.", "Deine Sammlung liegt in diesem Browser – hinaus geht nur, was du im Ganzen Orbit teilst, abgleichst oder online sicherst."],
  lt_ship: ["Your card back is the ship.", "Deine Kartenrückseite ist das Schiff."],
  lt_shop: ["Comes first in the shop links.", "Steht bei den Shop-Links zuerst."],
  lt_scale: ["Prices are always for Near Mint.", "Preise gelten immer für Near Mint."],
  lt_rarity: ["Card names in the color of their rarity.", "Kartennamen in der Farbe ihrer Seltenheit."],
  lt_cardlang: ["Language of newly scanned cards.", "Sprache neu gescannter Karten."],
  lt_small: ["Small enough for WhatsApp & co.", "Klein genug für WhatsApp & Co."],
  lt_import: ["List from ManaBox, Moxfield, Excel or as text.", "Liste aus ManaBox, Moxfield, Excel oder als Text."],
  lt_offers: ["No trade offers yet.", "Noch keine Tauschangebote."],
  lt_rough: ["Rough estimate", "Grobe Schätzung"],
  lt_brew: ["The best candidates from your collection.", "Die besten Kandidaten aus deiner Sammlung."],
  lt_chance: ["How it's calculated", "So wird gerechnet"],
  lt_pack: ["What counts as a pack", "Was als Pack zählt"],
  lt_coll_empty: ["Scan or import cards – then you'll see their value here.", "Scanne oder importiere Karten – dann siehst du hier ihren Wert."],
  lt_undo_sub: ["Cards as before the trade.", "Karten wie vor dem Tausch."],
  lt_keep_sub: ["The trade stays booked.", "Der Tausch bleibt gebucht."],
};

let lang = "en";

export function initLang() {
  let saved = null;
  try { saved = localStorage.getItem("bc-scan-lang"); } catch (e) { /* private mode */ }
  lang = saved || ((navigator.language || "").toLowerCase().startsWith("de") ? "de" : "en");
  document.documentElement.lang = lang;
  return lang;
}

export function setLang(l) {
  lang = l;
  document.documentElement.lang = l;
  try { localStorage.setItem("bc-scan-lang", l); } catch (e) { /* private mode */ }
  apply();
}

export function getLang() { return lang; }

// a page's own texts (i18n/<page>.js, PAGES.md): { key: [EN, DE] } – keys carry the page's prefix
export function addTexts(more) {
  for (const [k, v] of Object.entries(more || {})) if (Array.isArray(v) && v.length === 2) TEXTS[k] = v;
}

export function t(key, vars = {}) {
  const pair = TEXTS[key];
  let s = pair ? pair[lang === "de" ? 1 : 0] : key;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return keyWord(s);
}
// the account key's name (lead 09.12.2026: „account key“ / „Konto-Schlüssel“ everywhere): {key} / {Key} in any text
function keyWord(s) {
  if (!s.includes("{key}") && !s.includes("{Key}")) return s;
  const k = KEY[lang === "de" ? "de" : "en"];
  return s.replaceAll("{key}", k[0]).replaceAll("{Key}", k[1]);
}

// the desktop's own wording (Plan B, legal 2026-11-02): i18n/shared.js is generated from locales/de.py by
// tools/export_web_i18n.py – the English text is the key, like tr() on the desktop. A page imports shared.js and
// hands it over once; unknown texts come back in English (the check in the tool stops that before a release)
const SHARED = {};
export function addShared(more) { Object.assign(SHARED, more || {}); }
export function tr(en, vars = {}) {
  const pair = SHARED[en];
  let s = pair ? pair[lang === "de" ? 1 : 0] : en;
  for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return keyWord(s);
}

// fills every [data-t] element (title may carry a line break)
export function apply(root = document) {
  for (const el of root.querySelectorAll("[data-t]")) {
    const s = t(el.dataset.t);
    if (s.includes("<br>")) el.innerHTML = s.split("<br>").map(esc).join("<br>");
    else el.textContent = s;
  }
  for (const el of root.querySelectorAll("[data-ph]")) el.placeholder = t(el.dataset.ph);
}

// an amount in the page's language ("0,95 €" / "€0.95", "1,20 $"); null/undefined -> ""
export function money(v, currency = "EUR") {
  if (v == null || !isFinite(v)) return "";
  return new Intl.NumberFormat(lang === "de" ? "de-DE" : currency === "USD" ? "en-US" : "en-IE", { style: "currency", currency }).format(v);
}
export const eur = v => money(v, "EUR");

// Weniger Text Runde 2 (30.11.2026): html (already escaped) behind „More about it ›“ – a <details> at its place, reachable
// by keyboard, no pop-up; label = another key for the summary (e.g. lt_how „How it works ›“)
export const foldMore = (html, label = "lt_more") =>
  `<details class="rs-fold lt-more"><summary>${esc(t(label))}</summary><div class="rs-fold-in">${html}</div></details>`;
// the same as an ⓘ (lead's „S“): the summary is the symbol (plus an optional short word), its name for screen readers
export const foldInfo = (html, label, shown = "") =>
  `<details class="rs-fold lt-info"><summary aria-label="${esc(t(label))}">ⓘ${shown ? " " + esc(shown) : ""}</summary><div class="rs-fold-in">${html}</div></details>`;

// Oliver 10.12.2026 (0.9.14, PC = scanner's qform.label): a link that leaves the app – a new browser tab or the mail
// app – ends in „ ↗“ (no-break space), never in › or →; links inside the app carry none. OUT for the links built in
// code; outLinks() for texts that hold such links (help, Orbit's terms): it adds the arrow where it is missing and
// drops a › in its place. test/outlinks.test.js keeps every target="_blank" / mailto: in the code on this rule.
export const OUT = "\u00a0↗";
export const outLinks = html => String(html).replace(/(<a\b[^>]*?(?:target=["']_blank["']|href=["']mailto:)[^>]*>)([\s\S]*?)<\/a>/g,
  (m, open, txt) => (/↗\s*(<\/b>)?\s*$/.test(txt) ? m : `${open}${txt.replace(/\s*[›→]\s*$/, "")}${OUT}</a>`));

export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
