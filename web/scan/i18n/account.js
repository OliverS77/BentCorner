// Texts of „Koppeln neu“ (the account: code, devices, removed, deleted) – [English, German], word for word as library's
// PC texts (labs/_library/koppel-neu/TEXTE.md 08.12.2026, lead's changes 08.12.). Not yet cleared by legal.
// The word „account / Konto“ is open with Oliver („Account“ or only „Code“): it lives in WORD only – {acc} / {Acc} in
// the texts take it, so swapping it is one line here (like the desktop's accountui.WORD).
export const WORD = { en: ["account", "Account"], de: ["Konto", "Konto"] };
// the code's name (Oliver 09.12.2026 over Gordon: „account key“ / „Konto-Schlüssel“, always the whole word, never only
// „key“): it lives in KEY only – {key} / {Key} in the texts take it (like the desktop's accountui.KEY)
export const KEY = { en: ["account key", "Account key"], de: ["Konto-Schlüssel", "Konto-Schlüssel"] };

export default {
  ac_title: ["{Acc} and devices", "{Acc} und Geräte"],   // lead 09.12. (Oliver B+C, PC = web)
  ac_sub: ["Your {key} and your devices", "Dein {Key} und deine Geräte"],
  // legal 09.12.2026 (Nachtrag, library's box): two lines instead of three – the offer, then the must line (bold)
  ac_top1: ["Your collection on all your devices – no name, no mail, no password.", "Deine Sammlung auf all deinen Geräten – ohne Name, ohne Mail, ohne Passwort."],
  ac_top2: ["Without your {key} and without a device nobody gets to your backup – not even us.", "Ohne deinen {key} und ohne Gerät kommt niemand an deine Sicherung – auch wir nicht."],
  // library 09.12. (PC MOVE_*): „Moving to another device“ – folded at the bottom of the page; the PC's cloud-folder line
  // is PC-only; the web says Data where the PC says Backup. legal 09.12. (library TEXTE-NEU).
  ac_move: ["Moving to another device", "Umziehen auf ein anderes Gerät"],
  ac_move1: ["On the new device, pick “I have an account” and enter your {key}.", "Wähle auf dem neuen Gerät „Ich habe ein Konto“ und gib deinen {key} ein."],
  ac_move_give: ["If you give the old device away: sign it out first.", "Gibst du das alte Gerät weg: melde es vorher ab."],   // legal 09.12.
  // Oliver 10.12. (point 3, legal 10.12. via library = PC accountui.MOVING_LINES; the PC's cloud-folder line has no web
  // counterpart – no data folder here): {backup} is a link to Settings › Data
  ac_mv_acc: ["If you have an account: sign in on the new device with your {key} – your devices then sync.",
              "Hast du ein Konto: Melde dich am neuen Gerät mit deinem {Key} an – deine Geräte gleichen sich dann ab."],
  ac_mv_none: ["Without an account: export a {backup} and restore it on the new device.",
               "Ohne Konto: Exportiere eine {backup} und stelle sie am neuen Gerät wieder her."],
  ac_mv_backup: ["backup", "Sicherung"],
  // switching to another account (Oliver 10.12., legal 10.12. – docs\entscheidungen\konto-wechseln.md, PC = web)
  ac_sw_link: ["Sign in with another account key ›", "Mit anderem Konto-Schlüssel anmelden ›"],
  ac_sw_only: ["This device switches to the other account. Your previous account is deleted online completely – your friends there too. This can't be undone.",
               "Dieses Gerät wechselt in das andere Konto. Dein bisheriges Konto wird dabei online ganz gelöscht – auch deine Freunde dort. Das lässt sich nicht zurückholen."],
  ac_sw_others: ["This device switches to the other account. Your previous one stays for your other devices.",
                 "Dieses Gerät wechselt in das andere Konto. Dein bisheriges bleibt für deine anderen Geräte."],
  ac_sw_merge: ["Merge and sign in", "Zusammenführen und anmelden"],
  ac_sw_theirs: ["Only the other account", "Nur das andere Konto"],
  ac_sw_s1: ["Merge: collection, lists, decks, binders and alerts come along – friends, trades and profile don't. All devices in the other account get them.",
             "Zusammenführen: Sammlung, Listen, Decks, Binder und Alarme kommen mit – Freunde, Tausche und Profil nicht. Alle Geräte im anderen Konto bekommen sie."],
  ac_sw_s2: ["Only the other account: this device is emptied.", "Nur das andere Konto: Dieses Gerät wird geleert."],
  ac_sw_s3: ["A copy stays on this device for 30 days.", "Eine Kopie bleibt 30 Tage auf diesem Gerät."],
  ac_sw_net: ["No connection. Nothing deleted, no switch.", "Keine Verbindung. Nichts gelöscht, kein Wechsel."],
  ac_sw_same: ["That's already your account.", "Das ist schon dein Konto."],
  ac_sw_copy: ["The copy couldn't be saved. Nothing changed.", "Die Kopie ließ sich nicht speichern. Nichts geändert."],
  ac_sw_err: ["That didn't work. Try again.", "Das hat nicht geklappt. Versuch es noch mal."],
  ac_sw_busy: ["Switching …", "Wechselt …"],
  ac_mv_once: ["Use a backup on one device at a time – otherwise shared lists can overwrite each other.",
               "Nutze eine Sicherung immer nur auf einem Gerät gleichzeitig – sonst können sich geteilte Listen gegenseitig überschreiben."],
  ac_intro1: ["No name. No mail. No password.", "Kein Name. Keine Mail. Kein Passwort."],
  ac_intro2: ["Your profile stays with you.", "Dein Profil bleibt bei dir."],
  ac_intro3: ["With your {key} you get it on every device.", "Mit deinem {Key} hast du es auf jedem Gerät."],
  ac_create: ["Create {acc}", "{Acc} anlegen"],
  ac_card_off: ["Continue without {acc}", "Ohne {Acc} weiter"],   // the Orbit card's pair to ac_create (legal 10.12.)
  ac_creating: ["Creating your {acc} …", "Dein {Acc} wird angelegt …"],
  ac_code: ["Your {key}", "Dein {Key}"],
  ac_copy: ["Copy", "Kopieren"],
  ac_copied: ["Copied", "Kopiert"],
  // 0.9.14 (Oliver via Gordon/lead 10.12., PC = web: accountui SHOW/HIDE): two keys [Show] [Copy] instead of „Tap to show“
  ac_show: ["Show", "Zeigen"],
  ac_hide: ["Hide", "Verbergen"],
  // legal 09.12.2026 01:21 (Oliver: nobody may say „I didn't know“): lines 1 + 2 replace the old red lines, line 3 is a must
  ac_red1: ["Keep this {key} outside this device – on paper or in a password manager.",
            "Bewahre den {Key} außerhalb dieses Geräts auf – auf Papier oder im Passwort-Manager."],
  ac_red2: ["If no device is left, only this {key} gets your online backup back.",
            "Ist kein Gerät mehr da, holt nur dieser {Key} deine Online-Sicherung zurück."],
  ac_red_we: ["We don't know it and can't send it to you.", "Wir kennen ihn nicht und können ihn dir nicht schicken."],
  ac_red3: ["Without access we delete the data after 6 months (183 days).", "Ohne Zugriff löschen wir die Daten nach 6 Monaten (183 Tagen)."],   // legal 08.12.: 183 days, as the server
  ac_done: ["Done", "Fertig"],
  ac_noted: ["I've noted it", "Ich habe ihn notiert"],   // legal 09.12.: only taking note – no consent, no waiver
  // web (lead 08.12.): the web has no „Backup“ section – the ways are under Data (the PC keeps „Backup“)
  ac_quiet: ["Bent°Corner offers several ways to back up. You find them under Settings › Data.",
             "Bent°Corner bietet mehrere Wege zum Sichern. Du findest sie unter Einstellungen › Daten."],
  ac_new: ["New {key}", "Neuer {Key}"],
  ac_new_line: ["The old {key} stops working at once.", "Der alte {Key} gilt dann sofort nicht mehr."],
  ac_new_done: ["This is your new {key}. The old one no longer works.", "Das ist dein neuer {Key}. Der alte gilt nicht mehr."],
  ac_keep_h: ["Keep your {key} on this device", "{Key} auf diesem Gerät hinterlegen"],
  ac_keep1: ["Type it in once.", "Tipp ihn einmal ein."],
  ac_keep2: ["Then you can see it here.", "Dann siehst du ihn hier."],
  ac_save: ["Save", "Speichern"],
  // lead 08.12. (PC = web, performance): a new code made on another device – this device's copy went
  // 0.9.15 o (legal 15.12., PC = web accountui.RENEWED): one line without „new“ and without the device – a key set the old
  // way on 0.9.13 can only be read there after typing it in
  ac_stale: ["Enter your {key} here – or make a new one.", "Gib deinen {Key} hier ein – oder mach einen neuen."],
  // the new code after the update (Oliver + legal 08.12.: stays until „Got it“, also after a restart)
  ac_upd1: ["New {key} (formerly: code) – only on this device ({name}).", "Neuer {key} (bisher: Code) – nur auf diesem Gerät ({name})."],
  ac_upd2: ["The old one no longer works – not in a password manager either.", "Der alte gilt ab jetzt nicht mehr – auch nicht im Passwort-Manager."],
  ac_upd_view: ["View {key}", "{Key} ansehen"],
  ac_upd_ok: ["Got it", "Verstanden"],
  ac_nocode1: ["Your online backup has no {key} yet.", "Deine Online-Sicherung hat noch keinen {Key}."],
  ac_nocode2: ["Without an {key}, nobody can get it back.", "Ohne {Key} kann sie niemand zurückholen."],
  ac_nocode_key: ["Make an {key}", "{Key} anlegen"],
  ac_devices: ["Your devices", "Deine Geräte"],
  ac_this: ["{name} – this device", "{name} – dieses Gerät"],
  ac_syncs: ["syncs", "gleicht ab"],
  ac_sync_line: ["Sync starts by itself as soon as a second device signs in.", "Der Abgleich startet von selbst, sobald sich ein zweites Gerät anmeldet."],
  ac_rm_ask: ["Remove {name}?", "{name} entfernen?"],
  ac_rm_line: ["Its data there is deleted when it is online again.", "Die Daten dort werden gelöscht, wenn es wieder online ist."],
  ac_rm: ["Remove", "Entfernen"],
  ac_rm_name: ["Remove {name}", "{name} entfernen"],
  ac_cancel: ["Cancel", "Abbrechen"],
  ac_rm_busy: ["Removing {name} …", "{name} wird entfernt …"],
  ac_rm_done: ["{name} is removed.", "{name} ist entfernt."],
  ac_rm_code: ["Does that device know your {key}? Then make a new one.", "Kennt das Gerät deinen {Key}? Dann mach einen neuen."],
  ac_del: ["Delete {acc} online", "{Acc} online löschen"],
  ac_del_ask: ["Delete your {acc} online?", "Dein {Acc} online löschen?"],
  ac_del1: ["Sync ends.", "Der Abgleich endet."],
  // .143 legal 10.12. (via lead): no question on the other devices any more
  ac_del2: ["Your other devices are emptied as soon as they're online. A copy stays there for 30 days.",
            "Deine anderen Geräte werden geleert, sobald sie online sind. Dort bleibt 30 Tage eine Kopie."],
  ac_del3: ["The server deletes your data at once.", "Der Server löscht deine Daten sofort."],
  ac_del4: ["Its backup copies are gone after 4 weeks at the latest.", "Seine Sicherungskopien sind nach spätestens 4 Wochen weg."],
  ac_del5: ["Your friends no longer see what you share.", "Freunde sehen nicht mehr, was du teilst."],
  ac_del6: ["This device keeps everything.", "Dieses Gerät behält alles."],
  ac_del_key: ["Delete {acc}", "{Acc} löschen"],
  ac_del_done: ["{Acc} deleted. This device keeps everything.", "{Acc} gelöscht. Dieses Gerät behält alles."],
  ac_no_net: ["No connection. Nothing changed. Try again in a moment.", "Keine Verbindung. Nichts geändert. Gleich noch mal versuchen."],
  ac_removed: ["This device was removed.", "Dieses Gerät wurde entfernt."],
  ac_was_you: ["Was that you?", "Warst du das?"],   // lead 08.12. (PC too): the question under „This device was removed.“
  ac_yes: ["Yes, that's right", "Ja, stimmt"],
  ac_no: ["No, that's not right", "Nein, stimmt nicht"],
  ac_fresh1: ["This device starts fresh.", "Dieses Gerät startet neu."],
  ac_fresh2: ["Your data here is deleted.", "Deine Daten hier werden gelöscht."],
  ac_reset: ["Reset", "Zurücksetzen"],
  ac_back: ["Back", "Zurück"],
  ac_again: ["Enter your {key} to sign in again.", "Gib deinen {Key} ein, um dich wieder anzumelden."],
  ac_gone_h: ["Your {acc} was deleted on {name}.", "Dein {Acc} wurde auf {name} gelöscht."],
  // .143 legal 10.12.: the other device afterwards, under ac_gone_h – the path = the web's real names (Settings › Data)
  ac_gone_done: ["Your data here was deleted. A copy stays here for 30 days – in Settings › Data.",
                 "Deine Daten hier sind gelöscht. Eine Kopie bleibt 30 Tage hier – unter Einstellungen › Daten."],
  ac_gone_ask: ["Empty this device?", "Dieses Gerät leeren?"],
  // lead 08.12.: the whole window at the next start, with this line
  ac_gone_line: ["All Bent°Corner data on this device is deleted.", "Alle Bent°Corner-Daten auf diesem Gerät werden gelöscht."],
  ac_empty: ["Empty", "Leeren"],
  ac_keep_here: ["Keep it here (unlinked)", "Hier behalten (getrennt)"],
  ac_ok: ["OK", "OK"],
  ac_signin: ["Sign in", "Anmelden"],
  ac_wrong: ["That {key} doesn't fit.", "Dieser {Key} passt nicht."],
  ac_signing: ["Signing in …", "Anmelden …"],
  ac_other_ways: ["Other ways", "Andere Wege"],
  ac_first: ["First time with Bent°Corner", "Zum ersten Mal Bent°Corner"],
  ac_have: ["I have an account", "Ich habe ein Konto"],
  // legal 12.12.2026, word for word (way B): the slim page „Full Orbit“ that „Create“ / „I have an account“ lead to
  ac_orbit_need: ["An account needs Full Orbit.", "Ein Konto gibt es nur im Ganzen Orbit."],
  ac_orbit_line: ["Full Orbit includes syncing your devices and the online backup.", "Zum Ganzen Orbit gehören der Abgleich deiner Geräte und die Online-Sicherung."],
  ac_orbit_on: ["Full Orbit is on.", "Ganzer Orbit ist an."],
  ac_orbit_back: ["Back to the account", "Zurück zum Konto"],
  // legal 12.12. (ports' ID gate): the same page reached from „Take an ID“ – its own first line, the key just „Back“
  ac_orbit_need_id: ["Taking an ID needs Full Orbit.", "Eine ID übernehmen geht nur im Ganzen Orbit."],
  ac_orbit_back_id: ["Back", "Zurück"],
  // the coupling code (Oliver 08.12.: blurred, [Show code] makes it visible; 5 minutes) – the PC's qsync word for word
  ac_pair_make: ["Make a device code", "Koppel-Code erzeugen"],
  ac_pair_show: ["Show code", "Anzeigen"],
  ac_pair_line: ["Enter this code only on your own devices – don't show or send it to anyone. It works for 5 minutes and only once.",
                 "Gib diesen Code nur auf deinen eigenen Geräten ein – zeig oder schick ihn niemandem. Er gilt 5 Minuten und nur einmal."],
  ac_pair_own: ["Only couple with your own devices. The new device sees your whole online backup and your friends, can share in your name and – without your {key} – remove your other devices, delete the online backup or delete everything.",
                "Nur mit deinen eigenen Geräten koppeln. Das neue Gerät sieht deine ganze Online-Sicherung und deine Freunde, kann in deinem Namen teilen und – ohne {Key} – deine anderen Geräte entfernen, die Online-Sicherung löschen oder alles löschen."],
  // leaving Full Orbit (lead/legal 08.12.: no question any more – the online backup stays; PC word for word)
  ac_leave_stays: ["Your online backup stays. Without access it is deleted after 6 months (183 days).", "Deine Online-Sicherung bleibt. Ohne Zugriff wird sie nach 6 Monaten (183 Tagen) gelöscht."],
  ac_leave_del: ["To delete it: Settings → {Acc} and devices.", "Löschen: Einstellungen → {Acc} und Geräte."],
  ac_another: ["another device", "einem anderen Gerät"],
  // legal 08.12. A1 (lead's wording): under „Empty“ and „Reset“ – the 30-day copy (logic/removal.js keepInCopy: no code, no keys)
  ac_copy30: ["A copy stays on this device for 30 days – without your {key}.", "Eine Kopie bleibt 30 Tage auf diesem Gerät – ohne deinen {Key}."],
  // legal 08.12. A2: „Add a device“ in Full Orbit without an account (was dl_need_backup, the old switch's name)
  ac_need_acc: ["Your devices sync through your account – create it under Settings → Account.", "Deine Geräte gleichen über dein Konto ab – leg es unter Einstellungen → Konto an."],
  // lead 08.12. (legal ok, = PC): the setup's switch in Full Orbit – it makes the account
  ac_switch: ["Create an account", "Konto anlegen"],   // {name} when the box names no device
  // Settings → Data keeps a small „Online backup“ box (PC ui/qsetpages.py ONLINE_IN_ACCOUNT / GO_ACCOUNT, lead 08.12.):
  // where it lives now + legal's folded „What is on the server“
  ac_online_h: ["Online backup", "Online-Sicherung"],
  ac_online_in: ["Your online backup is part of your {acc}.", "Deine Online-Sicherung gehört zu deinem {Acc}."],
  ac_online_go: ["Go to {acc} ›", "Zum {Acc} ›"],
  // D „one account key for everything“ (Oliver/legal 09.12.2026; PC ui/accountui.py b0b49ccc word for word, legal cleared
  // the PC pictures 09.12.): no coupling code – a new device signs in with the account key, the key goes along by itself
  ac_once_hour: ["At most once per hour.", "Höchstens einmal je Stunde."],                     // legal D3
  ac_wait_new: ["You can create a new account again from {time}.", "Neues Konto wieder möglich ab {time}."],   // the box: delete + set up once an hour (Oliver 10.12.)
  ac_wait: ["Possible again from {time}.", "Wieder möglich ab {time}."],                      // the box's 429 / own new key
  ac_due: ["New {key} comes at {time}. Until then the old one is valid.", "Neuer {Key} kommt um {time}. Bis dahin gilt der alte."],   // legal c2
  ac_key_new: ["Your {key} is new now. The old one no longer works.", "Dein {Key} ist jetzt neu. Der alte gilt nicht mehr."],   // after „Remove“ (legal c)
  ac_new_dev: ["New device: {name}. Don't know it? Remove it with ✕.", "Neues Gerät: {name}. Kennst du es nicht? Entferne es mit ✕."],   // legal P1, e (V1)
  ac_renewed_by: ["New {key} from {name} – the old one no longer works.", "Neuer {Key} von {name} – der alte gilt nicht mehr."],   // legal f (V2)
  ac_renewed_any: ["New {key} – the old one no longer works.", "Neuer {Key} – der alte gilt nicht mehr."],
  ac_signin_line: ["Enter the {key} from one of your devices.", "Gib den {Key} von einem deiner Geräte ein."],
};
