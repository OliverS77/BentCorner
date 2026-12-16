// Texts of the first-run setup (pages/setup.js) that the web has on its own – the desktop's words come through
// i18n/shared.txt (tr). The backup step is the web's – legal's wording (03.11.); once the online backup exists (SYNC-PLAN §2,
// its own opt-in) su_bk_text must read differently for users who turned it on: to legal first.
export default {
  su_title: ["Setup", "Einrichtung"],
  // setup 0.9.8 (lead 13.11., library's PC plan labs/_library/setup98/PLAN.md): one sentence per step – library's EN keys
  // and de.py lines (desk-setup98 d1a3dedb) 1:1 where the PC has them, legal 13.11. (2a/2b/2d) ok; the home screen lines
  // are the web's own (lead: operation only, no legal)
  su_step: ["Step {n} of {of}", "Schritt {n} von {of}"],
  su_more: ["More", "Mehr"],
  su_lang_h: ["Choose your language.", "Wähle deine Sprache."],
  // the home screen page (Oliver 12.12.2026): marketing's version 2, word for word (Team/Marketing/BentCorner/
  // WEB-HOMESCREEN-SEITE.md, legal ok 12.12.) – the word is „Web-App“. The menu names are open until Oliver's iPhone
  // test: they stand here and nowhere else. ⬆ in a caption is drawn as our share sign (pages/homescreen.js)
  su_home_h: ["Put the web app on your home screen", "Als Web-App auf den Home-Bildschirm"],
  su_home_sub: ["Then Bent°Corner opens with one tap.", "Dann startet Bent°Corner mit einem Tipp."],
  su_home_i1: ["Tap Share ⬆", "Teilen ⬆ antippen"],
  su_home_i2: ["“Add to Home Screen”", "„Zum Home-Bildschirm“"],
  su_home_i3: ["“Add” – done!", "„Hinzufügen“ – fertig!"],
  su_home_a1: ["Tap ⋮", "⋮ antippen"],
  su_home_a2: ["“Install app”", "„App installieren“"],
  su_home_a3: ["“Install” – done!", "„Installieren“ – fertig!"],
  // the same names inside the drawings
  su_home_i2p: ["Add to Home Screen", "Zum Home-Bildschirm"],
  su_home_a2p: ["Install app", "App installieren"],
  su_home_a3p: ["Install", "Installieren"],
  su_home_a3c: ["Cancel", "Abbrechen"],
  // iPhone only, only while logic/setup.js HOME_IOS_NOTE is on (legal: small but easy to read)
  su_home_ios_note: ["Safari and the home screen keep separate collections. Already have cards in Safari? Save them as a file first.",
                     "Safari und Home-Bildschirm haben getrennte Sammlungen. Schon Karten in Safari? Erst als Datei sichern."],
  // legal's wording – leave as it is
  su_home_foot: ["It's still a website – just with its own icon on your home screen. No app store involved.",
                 "Es bleibt eine Webseite – nur mit eigenem Symbol auf dem Home-Bildschirm. Kein Store nötig."],
  su_home_done: ["Done", "Fertig"],
  su_home_later: ["Later", "Später"],
  su_install: ["Install", "Installieren"],
  su_skip: ["Skip", "Überspringen"],
  su_games_h: ["Which games do you want to scan?", "Welche Spiele willst du scannen?"],
  su_games_more: ["Bent°Corner loads everything to recognise cards, including other languages.", "Bent°Corner lädt alles, um Karten zu erkennen – auch in anderen Sprachen."],
  su_games_min: ["Pick at least one game.", "Wähle mindestens ein Spiel."],
  su_games_mb: ["≈ {mb} MB", "≈ {mb} MB"],
  su_games_shared: ["Plus ≈ {mb} MB once for SCAN°. On mobile data, Wi-Fi is better.", "Dazu einmal ≈ {mb} MB für SCAN°. Mit mobilen Daten lieber im WLAN."],
  su_name_h: ["What name should your friends see?", "Welchen Namen sollen deine Freunde sehen?"],
  su_orbit_h: ["How far should your data travel?", "Wie weit sollen deine Daten reisen?"],
  su_back_more: ["Card back", "Kartenrücken"],
  su_load: ["Card data · {i} of {n} games · {pct} %", "Kartendaten · {i} von {n} Spielen · {pct} %"],
  su_load_one: ["Card data · {pct} %", "Kartendaten · {pct} %"],
  su_load_err: ["Download interrupted – continue on the last page", "Laden unterbrochen – geht auf der letzten Seite weiter"],
  su_play: ["Play", "Spielen"],
  su_fin_wait: ["Almost done – the data is still loading.", "Fast geschafft – die Daten laden noch."],
  su_fin_ok: ["All set – hold a card up to the camera.", "Fertig eingerichtet – halte eine Karte in die Kamera."],
  su_fin_err: ["The download got stuck – what arrived stays, a new try fetches the rest.", "Das Laden ist hängen geblieben – was angekommen ist, bleibt; ein neuer Versuch holt den Rest."],
  su_bk_h: ["Your collection lives in this browser", "Deine Sammlung liegt in diesem Browser"],
  su_bk_text: ["Bent°Corner Web keeps your collection only here on this device – there is no backup of it on our server. If you delete the browser data or lose the phone, it's gone. Save a backup file now and then and keep it somewhere safe, e.g. in a cloud folder.",
               "Bent°Corner Web speichert deine Sammlung nur hier auf diesem Gerät – auf unserem Server gibt es keine Sicherung davon. Löschst du die Browserdaten oder verlierst du das Handy, ist sie weg. Speichere ab und zu eine Sicherungsdatei und leg sie an einen sicheren Ort, z. B. in einen Cloud-Ordner."],
  su_bk_lamp: ["Until you have saved one, a lamp on “More” reminds you. Settings → Data has the backup any time.",
               "Bis du eine gespeichert hast, erinnert dich eine Lampe an „Mehr“. Unter Einstellungen → Daten findest du die Sicherung jederzeit."],
  su_wait: ["The card data is still loading – you can already look around. Leave this page open or come back: it carries on.",
            "Die Kartendaten laden noch – du kannst dich schon umsehen. Lass die Seite offen oder komm zurück: es geht weiter."],
  su_done: ["Hold a card up to the camera – Bent°Corner recognizes it and adds it to your collection.",
            "Halte eine Karte vor die Kamera – Bent°Corner erkennt sie und legt sie in deine Sammlung."],
};
