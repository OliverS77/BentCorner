// Texts of Profile & friends (pages/profile.js) that are new in the web – desktop words via tr() in i18n/shared.txt
export default {
  pf_profile: ["Profile", "Profil"],
  // the desktop's text with "this device" instead of "your computer" (lead 02.11.: web deviation, WEB-ALLE-FUNKTIONEN.md)
  // legal 16.11.2026 (word for word): a friend request already carries name and card back (logic/relay.js request/answer)
  // – the old sentence ("stay on this device until you share something") was wrong there
  // legal 16.11.2026 (2nd answer, word for word): "A nickname is fine." first – also in the setup's name step
  pf_name_why: ["A nickname is fine. Others see your name and card back as soon as you send or accept a friend request.",
                "Ein Spitzname genügt. Andere sehen Namen und Kartenrückseite, sobald du eine Freundschaftsanfrage schickst oder annimmst."],
  // behind "More about it ›" in Full Orbit only (Core/Near keep "Nobody sees your profile."); the sync sentence only
  // where the build has the sync (logic/buildflags.js SYNC); "end-to-end encrypted" – lead's choice, legal 16.11.
  pf_name_until: ["Until then nobody sees your profile.", "Bis dahin sieht niemand dein Profil."],
  pf_name_sync: ["If syncing your devices or the online backup is switched on, your profile also travels end-to-end encrypted via our server to your own devices.",
                 "Ist der Abgleich deiner Geräte oder die Online-Sicherung eingeschaltet, geht dein Profil außerdem Ende-zu-Ende verschlüsselt über unseren Server an deine eigenen Geräte."],
  pf_name_privacy: ["More in the privacy policy.", "Mehr dazu in der Datenschutzerklärung."],
  // legal 16.11.2026 (word for word): the Orbit section's short line; the long text follows behind "More about it ›"
  pf_orbit_short: ["Prices, markets, friends and trading – the rings show how far your data travels.",
                   "Preise, Märkte, Freunde und Tausch – die Ringe zeigen, wie weit deine Daten reisen."],
  pf_more: ["More about it", "Mehr dazu"],
  pf_of_cards: ["{a} of {n} cards", "{a} von {n} Karten"],   // qprofile.binderTiles info (legacy_de RULES)
  pf_cards: ["{n} cards", "{n} Karten"], pf_card1: ["1 card", "1 Karte"],   // another game's binder never drawn there yet: how many it holds
  pf_bwait: ["“{name}” is now waiting in {game}.", "„{name}“ liegt jetzt in {game} bereit."],   // qprofile.newBinder (legacy_de RULES)
  pf_blocked: ["Blocked", "Blockiert"],   // library's PC box (desk-unblock, legal 08.11.) – file and mailbox blocks
  // lifting a mailbox block (lead 08.11., PC = web, library's PC desk-unblock texts, legal 08.11.): asked as a line
  pf_unblock_ask: ["Unblock? You won't be friends again, but this person can send you a friend request again.",
                   "Blockierung aufheben? Ihr seid danach nicht wieder befreundet, aber die Person kann dir wieder eine Freundschaftsanfrage schicken."],
  pf_unblock_busy: ["Unblocking …", "Wird aufgehoben …"],
  // outside Full Orbit the mailbox is off: nothing is unblocked, not even here (performance' mailbox_off, legal 08.11.)
  pf_unblock_orbit: ["Unblocking needs the mailbox – it is part of Full Orbit. Nothing was changed.",
                     "Zum Aufheben braucht Bent°Corner den Briefkasten – er gehört zum Ganzen Orbit. Es wurde nichts geändert."],
  pf_orbit_go: ["Change Orbit settings", "Orbit-Einstellungen ändern"],
  pf_unblock_other: ["That didn't work – nothing was changed. Try again later.", "Das hat nicht geklappt – nichts wurde geändert. Versuch es später noch mal."],
  pf_yes: ["Yes", "Ja"],
  pf_back: ["Back", "Zurück"],
  // legal 04.12.2026 (word for word, web only – no desktop counterpart): once, on the profile, after an old case was
  // caught up (logic/sharing.js leftOrbit); ✕ closes it for good
  pf_leave_note: ["Caught up: your shared lists and binders are now deleted from the server. That should have happened when you left Full Orbit – that was our mistake. Until now your friends could still see them.",
                  "Nachgeholt: Deine geteilten Listen und Binder sind jetzt vom Server gelöscht. Das hätte schon beim Verlassen des Ganzen Orbits passieren sollen – das war unser Fehler. Bis jetzt konnten deine Freunde sie noch sehen."],
  pf_leave_close: ["Close", "Schließen"],
  pf_unblock_net: ["No connection – nothing was changed. Try again in a moment.", "Keine Verbindung – nichts wurde geändert. Versuch es gleich noch einmal."],
};
