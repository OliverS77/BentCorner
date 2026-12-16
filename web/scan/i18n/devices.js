// Texts of "Your devices" (pages/devices.js, only the sync test version). Where the desktop has the sentence
// (ui/qsync.py, net/sync_ctl.py – legal 03.11.2026) the web says the same; the coupling lines are new (lead 06.11.,
// to legal before Oliver sees them).
export default {
  pg_devices: ["Your devices", "Deine Geräte"],
  dv_unavailable: ["Not available in this version.", "In dieser Fassung nicht verfügbar."],
  // coupling (this device joins the PC)
  dv_sec_couple: ["Couple with your PC", "Mit dem PC koppeln"],
  dv_how: ["On your PC: Settings → Your devices → “Show a code for a new device”. Hold your phone towards the turning sphere – or type the code below it.",
           "Am PC: Einstellungen → Deine Geräte → „Code für ein neues Gerät zeigen“. Halte das Handy auf die drehende Kugel – oder tipp den Code darunter ein."],
  dv_read: ["Read the sphere", "Kugel lesen"],
  dv_reading: ["Hold the whole sphere in the picture – it takes about one turn.", "Halte die ganze Kugel ins Bild – das dauert etwa eine Umdrehung."],
  dv_cancel: ["Cancel", "Abbrechen"],
  dv_code: ["Code", "Code"],
  dv_go: ["Continue", "Weiter"],
  dv_replace: ["On this device: {what}. Coupling replaces them with what's on your PC.",
               "Auf diesem Gerät: {what}. Beim Koppeln ersetzt der Stand vom PC sie."],
  dv_replace_friends: ["The friendships belong to this device and have to be made again afterwards.",
                       "Die Freundschaften hängen an diesem Gerät und müssen danach neu geschlossen werden."],
  dv_replace_aside: ["What's here now is set aside – you can bring it back.", "Was jetzt hier ist, wird beiseitegelegt – du kannst es zurückholen."],
  dv_decks: ["{n} decks", "{n} Decks"], dv_deck: ["1 deck", "1 Deck"],
  dv_lists: ["{n} lists", "{n} Listen"], dv_list: ["1 list", "1 Liste"],
  dv_wishes: ["{n} wishes", "{n} Wünsche"], dv_wish: ["1 wish", "1 Wunsch"],
  dv_binders: ["{n} binders", "{n} Binder"], dv_binder: ["1 binder", "1 Binder"],
  dv_friends: ["{n} friends", "{n} Freunde"], dv_friend: ["1 friend", "1 Freund"],
  dv_cards: ["{n} cards", "{n} Karten"], dv_card: ["1 card", "1 Karte"],
  // legal A6 (07.11., word for word – the desktop's desk-umzug): this device was signed out by another one („Gerät
  // entfernen“ there); {by} = that device's name (without one it is the backup line below)
  dv_gone: ["This device was signed out by {by}. Your data on this device has therefore been deleted; a backup of it stays here for 30 days (under Settings → Data). Wasn't that you? Then a device that isn't yours has taken over your ID: restore the backup and save your collection as a file, then start over (“Delete Bent°Corner” or “Delete everything on this device”) and tell your friends to decline the “moved” message from you.",
            "Dieses Gerät wurde von {by} abgemeldet. Deine Daten auf diesem Gerät sind deshalb gelöscht; eine Sicherung davon bleibt 30 Tage hier (unter Einstellungen → Daten). Warst du das nicht? Dann hat ein fremdes Gerät deine ID übernommen: Hol die Sicherung zurück und speichere deine Sammlung als Datei, fang dann neu an („Bent°Corner löschen“ bzw. „Alles auf diesem Gerät löschen“) und sag deinen Freunden, dass sie „umgezogen“ von dir ablehnen sollen."],
  // B5 (legal A6, protection-code model): removed by another device – no name (the server knows none); the PC names
  // only „Delete Bent°Corner“ (lead), the web its own key „Delete everything on this device“
  dv_removed: ["This device was removed. Your data on this device has therefore been deleted; a backup of it stays here for 30 days (under Settings → Data). Wasn't that you? Then a device that isn't yours has taken over your ID: restore the backup and save your collection as a file, then start over (“Delete everything on this device”) and tell your friends to decline the “moved” message from you.",
               "Dieses Gerät wurde entfernt. Deine Daten auf diesem Gerät sind deshalb gelöscht; eine Sicherung davon bleibt 30 Tage hier (unter Einstellungen → Daten). Warst du das nicht? Dann hat ein fremdes Gerät deine ID übernommen: Hol die Sicherung zurück und speichere deine Sammlung als Datei, fang dann neu an („Alles auf diesem Gerät löschen“) und sag deinen Freunden, dass sie „umgezogen“ von dir ablehnen sollen."],
  dv_recouple: ["Add again", "Wieder hinzufügen"],   // legal 08.11. (PC = web): like „Add a device“ everywhere
  // legal 07.11. (the desktop's joinui.GONE): a backup / old state of an identity that was removed (410 without a
  // name – not a sign-out by one of the own devices, that is A6): the data is taken over, the sync starts anew
  dv_gone_backup: ["This backup comes from a removed identity. Your data has been restored; sync starts with a new identity.",
                   "Diese Sicherung stammt von einer entfernten Kennung. Deine Daten sind übernommen; der Abgleich startet mit einer neuen Kennung."],
  dv_ok: ["OK", "OK"],
  // the online backup's expiry warning (legal 07.11., word for word from library = the desktop's ui/expiryui.py):
  // (a) before the date, (b) after it; dates DD.MM.YYYY (logic/expiry.js)
  dv_exp_sec: ["Online backup", "Online-Sicherung"],
  dv_exp_before: ["This device hasn't used your online backup since {seen}. If none of your other devices uses it either, it will be deleted on {until}.",
                  "Dieses Gerät hat deine Online-Sicherung seit dem {seen} nicht mehr genutzt. Nutzt auch keines deiner anderen Geräte sie, wird sie am {until} gelöscht."],
  dv_exp_after: ["This device hasn't used your online backup since {seen}. If none of your other devices used it either, it was deleted on {until} – your data on this device stays.",
                 "Dieses Gerät hat deine Online-Sicherung seit dem {seen} nicht mehr genutzt. Hat auch keines deiner anderen Geräte sie genutzt, wurde sie am {until} gelöscht – deine Daten auf diesem Gerät bleiben."],
  dv_exp_close: ["Close", "Schließen"],
  // coupling only in Full Orbit (lead 07.11.) – library's draft, legal's wording follows
  dv_orbit_need: ["Coupling is only available in Full Orbit – sync and the online backup are part of it.",
                  "Koppeln gibt es nur im Ganzen Orbit – dazu gehören der Abgleich und die Online-Sicherung."],
  dv_orbit_go: ["Switch to Full Orbit", "In den Ganzen Orbit wechseln"],
  // coupled, outside Full Orbit (lead/legal 07.11., the PC's desk-fullorbit word for word – with legal's 183-day add-on)
  dv_orbit_paused: ["Sync is paused until you're back in Full Orbit. Your online backup stays; if none of your devices accesses it for 6 months (183 days), it is deleted.",
                    "Der Abgleich pausiert, bis du wieder im Ganzen Orbit bist. Deine Online-Sicherung bleibt; greift 6 Monate (183 Tage) lang keines deiner Geräte darauf zu, wird sie gelöscht."],   // the collection (like the desktop's line)
  // coupled, in Full Orbit without the age answer (legal 13.12.2026, word for word – PC net/boxbase.py AGE_PAUSED_183)
  dv_age_paused: ["Sync is paused until you confirm your age. Your online backup stays; if none of your devices accesses it for 6 months (183 days), it is deleted.",
                  "Der Abgleich pausiert, bis du dein Alter bestätigt hast. Deine Online-Sicherung bleibt; greift 6 Monate (183 Tage) lang keines deiner Geräte darauf zu, wird sie gelöscht."],
  dv_and: [" and ", " und "],
  dv_coupling: ["Coupling … (a few seconds)", "Koppeln … (ein paar Sekunden)"],
  dv_err_gone: ["The code doesn't fit or has expired – show a new one on your PC.", "Der Code passt nicht oder ist abgelaufen – zeig am PC einen neuen."],
  dv_err_format: ["The code has 10 letters and digits.", "Der Code hat 10 Buchstaben und Ziffern."],
  dv_err_net: ["No connection – try again in a moment.", "Keine Verbindung – versuch es gleich noch mal."],
  dv_err_busy: ["Too many tries – try again later.", "Zu viele Versuche – versuch es später noch mal."],
  dv_err_picture: ["That sphere isn't a Bent°Corner coupling code – show a new one on your PC.", "Diese Kugel ist kein Bent°Corner-Koppelcode – zeig am PC einen neuen."],
  dv_err_cam: ["The camera didn't start – type the code instead.", "Die Kamera startet nicht – tipp den Code stattdessen ein."],
  dv_err_other: ["Coupling didn't work – show a new code on your PC.", "Koppeln hat nicht geklappt – zeig am PC einen neuen Code."],
  // coupled (desktop wording)
  dv_sec_sync: ["Sync with your other devices", "Mit deinen anderen Geräten abgleichen"],   // legal 07.11. (the desktop's subtitle, without "test version")
  dv_coupled: ["Coupled ✓", "Gekoppelt ✓"],
  // legal 07.11.2026 (the library syncs now; the coupling sentence = library's, the same on the desktop)
  dv_what: ["Your collection, decks, lists, binders, alerts, trade offers, friends and your profile are encrypted on this device and synced through our server with your other devices. Only your devices can read them, we can't. If both devices already have data, you decide what counts before anything is synced. You can turn sync off at any time. All the details: Privacy policy, section 5a.",
            "Deine Sammlung, Decks, Listen, Binder, Alarme, Tauschangebote, Freunde und dein Profil werden auf diesem Gerät verschlüsselt und über unseren Server mit deinen anderen Geräten abgeglichen. Lesen können nur deine Geräte, wir nicht. Haben beide Geräte schon Daten, entscheidest du vor dem Abgleich, was gilt. Den Abgleich kannst du jederzeit ausschalten. Alles Genaue: Datenschutz, Abschnitt 5a."],
  // showing a code here for a new device (coupling both ways, lead 07.11.; legal 07.11.: 1–3)
  dv_show_how: ["Show a code here and enter it on your PC in Bent°Corner (Settings → Your devices) – then both stay in sync.",
                "Zeig hier einen Code und gib ihn am PC in Bent°Corner ein (Einstellungen → Deine Geräte) – dann bleiben beide abgeglichen."],
  dv_show_sphere: ["Hold the turning sphere in front of your PC's camera – or type the code below it.",
                   "Halte die drehende Kugel vor die Kamera deines PCs – oder tipp den Code darunter ein."],
  // U5 (lead/Oliver 11.11., „Code reicht“): without the sphere only the code is typed
  dv_show_type: ["Type this code on your other device under “Enter a code”.", "Tipp diesen Code auf deinem anderen Gerät unter „Code eingeben“ ein."],
  dv_show_valid: ["Valid for {m}:{s}", "gilt noch {m}:{s}"],
  dv_show_syncing: ["This device syncs first – then the code comes …", "Dieses Gerät gleicht zuerst ab – dann kommt der Code …"],   // lead 07.11.: PC = web
  dv_show_nosync: ["Couldn't sync this device first – no code yet. Try again once you're online.", "Dieses Gerät konnte vorher nicht abgleichen – noch kein Code. Versuch es nochmal, wenn du online bist."],
  dv_show_first: ["Sync once first – then show a code for a new device.", "Erst einmal abgleichen – dann einen Code für ein neues Gerät zeigen."],   // de.py (qtquick), word for word   // de.py RULES "Valid for (\d+):(\d+)"
  // legal A3 (07.11.): after the code was picked up – „Remove device“ is right below
  // legal 07.11. (B5): the ✕ in the list instead of the box „Remove device“ – library's A3 1:1
  dv_picked: ["Picked up, but not by you? Remove that device right away with ✕ in the list above and contact {mail}.",
              "Abgeholt, aber nicht von dir? Entferne das Gerät sofort mit ✕ in der Liste oben und melde dich bei {mail}."],
  // „Gerät entfernen“ (legal A8 final, 07.11.): (1) the note, (2) the second tap – no pop-up, (3) afterwards; while it
  // runs library's PC line
  dv_rm_busy: ["Signing out the other devices …", "Die anderen Geräte werden abgemeldet …"],
  dv_rm_done: ["All other devices are signed out. Couple your own devices again.", "Alle anderen Geräte sind abgemeldet. Koppel deine eigenen Geräte neu."],
  // ohne Schutz-Code (Oliver 13.11., PC = web): legal 13.11. (1f, Legal\bentcorner\2026-11-13-098-…md) word for word
  dl_nocode: ["Without an {key}, any of your devices can remove the others or set an {key} for all of them. If all your devices are gone, only your backup file gets you back to your online backup.",
    "Ohne {Key} kann jedes deiner Geräte die anderen entfernen oder einen {Key} für alle festlegen. Sind alle Geräte weg, kommst du nur noch mit deiner Sicherungsdatei an deine Online-Sicherung."],
  dl_nocode_setup: ["Set up {key}", "{Key} einrichten"],
  // Oliver 13.11. (Gordon confirmed, PC = web – library's EN key): once on every OTHER device, no key
  dl_code_set: ["An {key} was set up on {name}.", "Auf {name} wurde ein {Key} eingerichtet."],
  // the joining device types the code of the other devices (the line under the field)
  dl_jcode: ["Enter the {key} of your other devices. If this device had its own before, it no longer applies afterwards.",
             "Gib den {Key} deiner anderen Geräte ein. Hatte dieses Gerät vorher einen eigenen, gilt der danach nicht mehr."],
  // C (lead 12.11.): this device had a protection code of its own – from now on the joined devices' code counts
  dl_jcode_mine: ["From now on, the {key} of {name} applies to all devices.", "Ab jetzt gilt der {Key} von {name} für alle Geräte."],
  dl_jcode_other: ["your other device", "deinem anderen Gerät"],
  dl_jcode_req: ["If a request for a new {key} is running, that's still the old one until the set date.",
                 "Läuft gerade ein Antrag auf einen neuen {Key}, ist das bis zum Stichtag noch der alte."],
  dl_jcode_go: ["Add device", "Gerät hinzufügen"],
  dl_jcode_cancel: ["If you cancel here, you need a new {key} from your other device.", "Brichst du hier ab, brauchst du einen neuen {Key} von deinem anderen Gerät."],
  // H1-6 (performance's PC line 08.11.): a device on the server that this ID's own list doesn't know - nothing sent
  // S7 (performance's PC line, lead 08.11.): a job ran for 60 s – the switch changed nothing
  dv_rm_busy_sync: ["Your devices are syncing right now – nothing was changed. Try again in a minute.",
                    "Deine Geräte gleichen gerade ab – es wurde nichts geändert. Versuch es in einer Minute noch einmal."],
  dv_rm_unknown: ["A device on the server is not in your own device list – nothing was changed. Try again in a minute.",
                  "Ein Gerät auf dem Server steht nicht in deiner eigenen Geräteliste – nichts wurde geändert. Versuch es in einer Minute noch einmal."],
  dv_rm_other: ["That didn't work – nothing was changed. Try again later.", "Das hat nicht geklappt – nichts wurde geändert. Versuch es später noch mal."],
  // legal A5 without a device name (07.11., lead; 08.11.: the ✕ instead of „Remove device“ – library desk-step8): big on every other device until it is settled; the date and time
  // always from the server (10 min on the test instance, 14 days live), in local time. The asking device: its own line
  dv_req_other: ["One of your devices wants a new {key} – because the old one is lost? If that isn't you, decline with your {key} and then remove the unknown device with ✕ in the list of your devices. Otherwise the new {key} applies from {when}.",
                 "Eines deiner Geräte möchte einen neuen {Key} – weil der alte verloren ist? Kommt das nicht von dir, lehne mit deinem {Key} ab und entferne danach das fremde Gerät mit ✕ in der Liste deiner Geräte. Sonst gilt der neue {Key} ab {when}."],
  dv_req_decline: ["Decline (with {key})", "Ablehnen (mit {Key})"],
  dv_req_mine: ["Request made. If nobody declines with the old {key}, your new {key} applies on {when}.",
                "Antrag gestellt. Lehnt niemand mit dem alten {Key} ab, gilt am {when} dein neuer {Key}."],
  // entering a code / reading the sphere (legal 07.11., mirrored from library's desktop page)
  // legal 16.11.2026 (B2): device-neutral – a code can come from a phone too (coupling both ways)
  dv_enter_warn: ["Only enter a code one of your own devices is showing right now – never one someone sends you. This device then gets access to your whole online backup and your friends, and its data is synced with your other devices.",
                  "Gib hier nur einen Code ein, den eines deiner eigenen Geräte gerade zeigt – nie einen, den dir jemand schickt. Dieses Gerät bekommt dann Zugang zu deiner ganzen Online-Sicherung und deinen Freunden, und seine Daten werden mit deinen anderen Geräten abgeglichen."],
  dv_cam_local: ["The camera image is only read on this device – nothing is stored or sent.",
                 "Das Kamerabild wird nur auf diesem Gerät ausgewertet – nichts wird gespeichert oder gesendet."],
  dv_never: ["Not synced yet", "Noch nicht abgeglichen"],
  dv_just: ["Last synced just now", "Gerade abgeglichen"],
  dv_ago: ["Last synced {m} min ago", "Zuletzt abgeglichen vor {m} Min."],
  dv_busy: ["Syncing …", "Abgleich läuft …"],
  dv_e_newer: ["A newer Bent°Corner wrote here – please update", "Ein neueres Bent°Corner hat hier geschrieben – bitte aktualisieren"],
  dv_e_net: ["Offline – syncs again later", "Offline – gleicht später wieder ab"],
  dv_e_busy: ["Enough syncing for today – continues tomorrow", "Für heute genug abgeglichen – geht morgen weiter"],
  dv_e_closed: ["Sync paused on the server – continues later", "Abgleich am Server pausiert – geht später weiter"],
  dv_e_conflict: ["Another device is writing – tries again shortly", "Ein anderes Gerät schreibt gerade – gleich noch einmal"],
  // the test instance's access code missing (lead 07.11., PC = web – the desktop's de.py words)
  dv_gate_need: ["The test server needs its access code.", "Der Testserver braucht seinen Zugangscode."],
  dv_gate_field: ["Access code for the test server", "Zugangscode für den Testserver"],
  dv_gate_go: ["Enter access code", "Zugangscode eingeben"],
  dv_gate_wrong: ["Wrong access code.", "Falscher Zugangscode."],
  dv_gate_busy: ["Too many tries – please try again later.", "Zu viele Versuche – bitte später noch einmal."],
  dv_e_other: ["Sync did not work – tries again later", "Abgleich hat nicht geklappt – später noch einmal"],
  // the vault empty / deleted (desktop 632756e9 + performance 06.11., legal's wording)
  dv_empty: ["The online backup is empty.", "Die Online-Sicherung ist leer."],
  // legal 07.11. (lead: no „Fach“, the whole list since T2; „Preisalarme“ like privacy 5a)
  // web: no price alerts here (legal 08.11., like „What is on the server“)
  dv_empty_ask: ["The online backup is empty. Back it up again from this device? Your collection, decks, lists, binders, trade offers, friends and your profile then go into the online backup, encrypted, and your other devices get this state.",
                 "Die Online-Sicherung ist leer. Von diesem Gerät neu sichern? Deine Sammlung, Decks, Listen, Binder, Tauschangebote, Freunde und dein Profil gehen dann verschlüsselt in die Online-Sicherung, und deine anderen Geräte bekommen diesen Stand."],
  dv_restore: ["Back it up again", "Neu sichern"],
  dv_not_now: ["Not now", "Nicht jetzt"],
  dv_deleted: ["The online backup was deleted on another device. Sync is therefore off here – your data on this device stays.",
               "Die Online-Sicherung wurde auf einem anderen Gerät gelöscht. Der Abgleich ist hier deshalb aus – deine Daten auf diesem Gerät bleiben."],
  // the own row (library desk-devlist, PC = web, lead 07.11.) – legal-offen until legal confirms
  dv_off: ["Sign out this device", "Dieses Gerät abmelden"],
  // turning off (lead/legal 07.11.): with other devices only this one leaves; the last one asks about the online backup
  // D: the copy couldn't be written – nothing was deleted (the line before 12.11., legal 07.11.)
  dv_off_note_kept: ["This device leaves the sync. What's on this device stays here; your other devices and the online backup stay too.",
                     "Dieses Gerät verlässt den Abgleich. Was auf diesem Gerät ist, bleibt hier; deine anderen Geräte und die Online-Sicherung bleiben auch."],
  // {Ort} of legal's texts (12.11.): where the copy is brought back
  dv_rm_where: ["You can bring it back under Settings → Data.", "Zurückholen kannst du sie unter Einstellungen → Daten."],
  dv_off_note: ["This device leaves the sync. Your data on this device is deleted – a backup stays here for 30 days; your other devices and the online backup keep everything.",
                "Dieses Gerät verlässt den Abgleich. Deine Daten auf diesem Gerät werden gelöscht – eine Sicherung bleibt 30 Tage hier; deine anderen Geräte und die Online-Sicherung behalten alles."],
  dv_off_ask: ["You're not coupled with any other device. Keep the online backup (e.g. for a new device with your {key}) or delete it?",
               "Du bist mit keinem anderen Gerät gekoppelt. Willst du die Online-Sicherung behalten (z. B. für ein neues Gerät mit deinem {Key}) oder löschen?"],
  dv_off_keep_note: ["Without sync it stays for 6 months (183 days), then we delete it.", "Ohne Abgleich bleibt sie 6 Monate (183 Tage), dann löschen wir sie."],
  dv_off_keep: ["Keep and turn off", "Behalten und ausschalten"],
  dv_off_del: ["Delete online backup", "Online-Sicherung löschen"],
  dv_off_nocode: ["You're not coupled with any other device and have no {key} – the online backup will be deleted.",
                  "Du bist mit keinem anderen Gerät gekoppelt und hast keinen {Key} – die Online-Sicherung wird dabei gelöscht."],
  dv_off_del_off: ["Turn off and delete", "Ausschalten und löschen"],
  dv_off_deleted: ["Online backup deleted. Sync is off on this device – your data here stays.",
                   "Online-Sicherung gelöscht. Der Abgleich ist auf diesem Gerät aus – deine Daten hier bleiben."],
  dv_off_err: ["No connection – nothing was deleted, sync is still on. Try again in a moment.",
               "Keine Verbindung – nichts wurde gelöscht, der Abgleich ist noch an. Versuch es gleich noch mal."],
  dv_off_busy: ["Too many tries – nothing was deleted, sync is still on. Try again in a moment.",
                "Zu viele Versuche – nichts wurde gelöscht, der Abgleich ist noch an. Versuch es gleich noch mal."],
  dv_off_other: ["That didn't work – nothing was deleted, sync is still on. Try again later.",
                 "Das hat nicht geklappt – nichts wurde gelöscht, der Abgleich ist noch an. Versuch es später noch mal."],
  // the state set aside when coupling
  dv_sec_aside: ["Set aside", "Beiseitegelegt"],
  dv_aside_line: ["From {when}: {what}", "Vom {when}: {what}"],
  dv_aside_empty: ["nothing that syncs", "nichts, was abgeglichen wird"],
  // legal 07.11.: the list – no key names but the real one for everything ({wipe} = the settings key st_wipe, word for word)
  dv_aside_where: ["States set aside stay only in this browser on this device and don't go to our server. You can delete each one in its line, or everything with “{wipe}”.",
                   "Beiseitegelegte Stände bleiben nur in diesem Browser auf diesem Gerät und gehen nicht an unseren Server. Löschen kannst du jeden Stand in seiner Zeile oder alles mit „{wipe}“."],
  dv_back: ["Bring back", "Zurückholen"],
  // legal 07.11.: what really comes back (the PC's sentence without the alerts – the phone holds none)
  dv_back_ask: ["Tap again to bring it back: sync turns off on this device, and your collection, decks, lists, binders, trade offers and your profile go back to the state set aside. Your friends and open trades stay as they are now. Bent°Corner sets the current state aside first.",
                "Zum Zurückholen noch mal tippen: Der Abgleich geht auf diesem Gerät aus, und deine Sammlung, Decks, Listen, Binder, Tauschangebote und dein Profil gehen auf den beiseitegelegten Stand zurück. Deine Freunde und offene Tausche bleiben, wie sie jetzt sind. Den jetzigen Stand legt Bent°Corner vorher selbst beiseite."],
  dv_back_done: ["Brought back.", "Zurückgeholt."],
  dv_drop: ["Delete what's set aside", "Beiseitegelegtes löschen"],
  dv_drop_ask: ["Tap again to delete what's set aside on this device – it can't be brought back afterwards.",
                "Zum Löschen noch mal tippen: Der beiseitegelegte Stand auf diesem Gerät ist danach weg und lässt sich nicht mehr zurückholen."],
  dv_drop_done: ["What was set aside is deleted.", "Beiseitegelegtes gelöscht."],
};
