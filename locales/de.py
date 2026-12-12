"""Deutsch – Übersetzung der englischen Texte (erzeugt aus der früheren Richtung Deutsch -> Englisch;
neue Texte von Hand ergänzen). TEXTS: englischer Text -> Deutsch. RULES: Muster auf den englischen Text."""
CODE = "de"
NAME = "Deutsch"

TEXTS = {
    # Settings › Backup (Oliver/legal 10.12., P4 + DEV .136)
    'In Core and Near Orbit': 'Im Kern und Nahen Orbit',
    'nothing of yours': 'nichts von dir',
    'In Full Orbit': 'Im Ganzen Orbit',
    'a random ID, no name, no cards': 'eine Zufalls-ID, kein Name, keine Karten',
    'If you share with friends': 'Teilst du mit Freunden',
    'only what you share': 'nur das Geteilte',
    'With an {acc}': 'Mit {Acc}',
    'your online backup as well': 'dazu deine Online-Sicherung',
    "Content is end-to-end encrypted. We can't read it.": 'Inhalte sind Ende-zu-Ende verschlüsselt. Wir können sie nicht lesen.',
    'Details are in the privacy policy': 'Genaueres steht im Datenschutz',
    'Backups protect your collection.': 'Sicherungen schützen deine Sammlung.',
    'Best in more than one place – e.g. a USB stick and a cloud folder.': 'Am besten an mehreren Orten – z. B. USB-Stick und Cloud-Ordner.',
    'The online backup helps, but it is no guarantee.': 'Die Online-Sicherung hilft, ist aber keine Garantie.',
    'So make a backup of your own as well.': 'Mach deshalb auch selbst eine Sicherung.',
    'Add destination – up to 3 different': 'Ziel hinzufügen – bis zu 3 verschiedene',
    'Choose a destination first.': 'Wähle zuerst ein Ziel.',
    'Manual backup': 'Manuelle Sicherung',
    'Last manual backup: {when}': 'Letzte manuelle Sicherung: {when}',
    'Online and offline backups': 'Online- und Offline-Sicherungen',
    # Delete Bent°Corner on a device that isn't enrolled (legal 10.12.)
    'Or have your server data deleted by email: {mail}': 'Oder lass deine Serverdaten per Mail löschen: {mail}',
    'This device is no longer signed in. Sign in with your account key and delete then – or delete on a signed-in device.': 'Dieses Gerät ist nicht mehr eingetragen. Melde dich mit deinem Konto-Schlüssel an und lösche dann – oder lösche auf einem eingetragenen Gerät.',
    "  (doesn't count as a pack)": '  (zählt nicht als Pack)',
    '  Total spent': '  Ausgaben gesamt',
    ' (more when scrolling)': ' (weitere beim Scrollen)',
    ' (the log statistics stay unchanged)': ' (die Log-Statistik bleibt unverändert)',
    ' (waiting)': ' (wartet)',
    ' among the most popular Commander cards': ' der beliebtesten Commander-Karten',
    ' and ': ' und ',
    ' pcs': ' Stück',
    ' since opening': ' seit dem Öffnen',
    ' vs. your average': ' gegenüber deinem Schnitt',
    ' · double-click = exactly this color, again = without this color': ' · Doppelklick = genau diese Farbe, nochmal = ohne diese Farbe',
    ' · foil': ' · Foil',
    ' · off': ' · aus',
    ' – now selectable above.': ' – jetzt oben auswählbar.',
    ' →': ' öffnen →',
    '%1 cards fit': '%1 Karten passen',
    '(Deck info: estimated from card text and various sources)': '(Deck-Infos: geschätzt aus dem Kartentext und verschiedenen Quellen)',
    '(any)': '(beliebig)',
    '(converted from TCGplayer)': '(umgerechnet aus TCGplayer)',
    '(not in the collection)': '(nicht in der Sammlung)',
    '(other printing)': '(anderer Druck)',
    '+ Add': '+ Hinzufügen',
    '+ Add to deck': '+ Ins Deck',
    '+ Import friend': '+ Freund importieren',
    '+ New folder': '+ Neuer Ordner',
    '+ Search set (name or code) …': '+ Set suchen (Name oder Code) …',
    '1 alert': '1 Preisalarm',
    '1 card without history': '1 Karte ohne Verlauf',
    '1 chip': '1 Chip',
    '1 entry': '1 Eintrag',
    '1 list': '1 Liste',
    '12 pockets (4 × 3)': '12 Fächer (4 × 3)',
    '2 · COLORS (OPTIONAL)': '2 · FARBEN (OPTIONAL)',
    '3 chips': '3 Chips',
    '3 · PLAY STYLE (OPTIONAL)': '3 · SPIELSTIL (OPTIONAL)',
    '30 d': '30 T',
    '4 pockets (2 × 2)': '4 Fächer (2 × 2)',
    '5 chips': '5 Chips',
    '9 pockets (3 × 3)': '9 Fächer (3 × 3)',
    '90 d': '90 T',
    ': without ': ': ohne ',
    '<b>Collection</b>: still empty.': '<b>Sammlung</b>: noch leer.',
    '<b>Downloaded</b> · no sets yet. Search above and download.': '<b>Heruntergeladen</b> · noch keine Sets. Oben suchen und herunterladen.',
    '<b>{n}</b> alt-arts': '<b>{n}</b> Alt-Arts',
    "<span style='color:#ffb36b'><b>Required</b></span> – no upload without it. What happens to the images: {link}": "<span style='color:#ffb36b'><b>Pflicht</b></span> – ohne geht kein Upload. Was mit den Bildern passiert: {link}",
    "A backup contains everything personal: collection, logs, decks, friends, lists and settings. Card images and card data are downloaded again when needed – they don't need to come along. Handy before moving to a new PC: just restore it there.": 'Eine Sicherung enthält alles Persönliche: Sammlung, Logs, Decks, Freunde, Listen und Einstellungen. Kartenbilder und Kartendaten lädt Bent°Corner bei Bedarf neu – die müssen nicht mit. Gut vor einem Umzug auf einen neuen PC: dort einfach einspielen.',
    "A binder is a collector's album: arrange cards freely, leave gaps for what's still missing – e.g. all Pikachus or a complete set. Friends see what you're missing.": 'Ein Binder ist ein Sammelalbum: Karten frei anordnen, Lücken lassen für das, was noch fehlt – z. B. alle Pikachus oder ein Set komplett. Freunde sehen, was dir fehlt.',
    'A download got stuck.': 'Ein Download ist hängen geblieben.',
    "A friend's ID, e.g. 7F3A-21C9-0B44-E1D2": 'ID eines Freundes, z. B. 7F3A-21C9-0B44-E1D2',
    'A looks stronger': 'A wirkt stärker',
    'SCAN° Engine missing – collector number only': 'SCAN° Engine fehlt – nur Kartennummer',
    'SCAN° Engine missing – recognising by collector number only':
        'SCAN° Engine fehlt – erkannt wird nur über die Kartennummer',
    "SCAN° Engine missing – reading the card's text instead": 'SCAN° Engine fehlt – liest stattdessen den Kartentext',
    "SCAN° Engine missing – reading the card's text instead (slower, asks more often). Reinstalling Bent°Corner brings it back.":
        'SCAN° Engine fehlt – liest stattdessen den Kartentext (langsamer, fragt öfter nach). Eine Neuinstallation von '
        'Bent°Corner bringt sie zurück.',
    'SCAN° fingerprints are still being computed': 'SCAN°-Fingerabdrücke werden noch berechnet',
    'SCAN° searching …': 'SCAN° sucht …',
    'ALERT WHEN': 'MELDEN, WENN',
    'ALL PRICES OF THIS PRINTING': 'ALLE PREISE DIESES DRUCKS',
    'AND': 'UND',
    'AND – in all of them': 'UND – in allen',
    'Accept': 'Annehmen',
    'Active': 'Aktiv',
    'Add': 'Hinzufügen',
    'Add all cards of this log to your collection': 'Alle Karten dieses Logs in deine Sammlung übernehmen',
    'Add all prints …': 'Alle Drucke einsetzen …',
    'Add cards (Lists & Orbit) …': 'Karten dazu (Listen & Orbit) …',
    'Add destination …': 'Ziel hinzufügen …',
    'Add exactly this printing': 'Genau diesen Druck ins Deck',
    'Add font': 'Schrift hinzufügen',
    'Add font …': 'Schrift hinzufügen …',
    'Add friend': 'Freund hinzufügen',
    'Add friends by their ID and share lists and binders with them – via the Bent°Corner server, end-to-end encrypted.': 'Freunde über ihre ID hinzufügen und Listen und Binder mit ihnen teilen – über den Bent°Corner-Server, Ende-zu-Ende verschlüsselt.',
    'Add selected': 'Gewählte einsetzen',
    'Add the scanned cards to your collection?': 'Gescannte Karten in die Sammlung übernehmen?',
    'Add to collection': 'In die Sammlung übernehmen',
    'Add to library': 'Zur Bibliothek hinzufügen',
    'Add to the trade – you get it': 'In den Tausch – du bekommst sie',
    'Add to wishlist': 'Zur Wunschliste hinzufügen',
    'Add € …': '€ dazu …',
    'Added: ': 'Hinzugefügt: ',
    'Additional rulings available – click: go to the rulings': 'Zusätzliche Rulings vorhanden – Klick: zu den Rulings',
    'Advanced search': 'Erweiterte Suche',
    'Advanced search needs the card database (Settings).': 'Die erweiterte Suche braucht die Kartendatenbank (Einstellungen).',
    'Afterwards it is deleted.': 'Danach wird sie gelöscht.',
    'Afterwards it is empty.': 'Danach ist sie leer.',
    'Alert': 'Preisalarm',
    'Alert for a card …': 'Preisalarm für eine Karte …',
    'Alert for a list …': 'Preisalarm für eine Liste …',
    'All camera settings: Settings → Scanning': 'Alle Kamera-Einstellungen: Einstellungen → Scannen',
    'All card images are in data/card-images. They are loaded and saved when you look at a card.': 'Alle Kartenbilder liegen in data/card-images. Sie werden beim Anschauen geladen und gespeichert.',
    'All cards': 'Alle Karten',
    'All cards are in your collection.': 'Alle Karten sind in deiner Sammlung.',
    'All cards from the card database': 'Alle Karten aus der Kartendatenbank',
    'All cards from the card database (offline) – owned ones are marked': 'Alle Karten aus der Kartendatenbank (offline) – eigene sind markiert',
    'All cards of this log (exact prints) as an own list – Library → Lists': 'Alle Karten dieses Logs (genau die Drucke) als eigene Liste – Bibliothek → Listen',
    'All cards with attacks, types, legality, names in all languages (including Asian sets), marketplace numbers and prices – comes as a data pack from the Bent°Corner server. “Download” gets the latest from TCGdex (a few minutes).': 'Alle Karten mit Attacken, Typen, Legalität, Namen in allen Sprachen (auch asiatische Sets), Marktplatz-Nummern und Preisen – kommt als Datenpaket vom Bent°Corner-Server. „Herunterladen“ holt den neuesten Stand von TCGdex (ein paar Minuten).',
    'All changes': 'Alle Änderungen',
    'All controls': 'Alle Bedienelemente',
    "All controls to the camera's factory defaults": 'Alle Regler auf die Werkseinstellung der Kamera',
    'All decks': 'Alle Decks',
    'All done ✓': 'Alles geladen ✓',
    'All downloaded – click to look': 'Alles geladen – Klick zum Anschauen',
    'All files (*)': 'Alle Dateien (*)',
    'All lists already have an alert.': 'Alle Listen haben schon einen Preisalarm.',
    'All prints of a card at once – missing ones as gaps': 'Alle Drucke einer Karte auf einmal – fehlende als Lücke',
    'All scan settings →': 'Alle Scan-Einstellungen →',
    'All set – hold a card up to the camera.': 'Fertig eingerichtet – halte eine Karte in die Kamera.',
    'All set! 🎉': 'Alles bereit! 🎉',
    'All sets': 'Alle Sets',
    'All sets of this group on/off': 'Alle Sets dieser Gruppe an/aus',
    'All surfaces': 'Alle Flächen',
    'All your cards are already in built decks.': 'Alle deine Karten stecken schon in gebauten Decks.',
    'All your copies of this card (every version) on the list': 'Alle deine Exemplare dieser Karte (jede Version) auf die Liste',
    'Almost there!': 'Fast geschafft!',
    'Already sent – view only': 'Schon gesendet – nur ansehen',
    'Also in: ': 'Steckt auch in: ',
    'Also search Scryfall (sets that are not downloaded)': 'Auch auf Scryfall suchen (Sets, die nicht heruntergeladen sind)',
    'Alt-arts': 'Alt-Arts',
    "Alternative artworks by artists – they come via the Scan Studio (with the artists' permission)": 'Alt-Arts von Künstlern – kommen über das Scan-Studio (mit Erlaubnis der Künstler)',
    'Alternatives': 'Alternativen',
    'Alternatives to': 'Alternativen zu',
    'Alternatives: cards that could replace this one – stronger, cheaper, same job …': 'Alternativen: Karten, die diese ersetzen könnten – stärker, günstiger, gleiche Aufgabe …',
    'Amount': 'Betrag',
    'Android: the browser needs the “Nearby devices” permission. VPN on the PC: disconnect briefly.': 'Android: Der Browser braucht die Berechtigung „Geräte in der Nähe“. VPN am PC: kurz trennen.',
    'Animations & performance': 'Animationen & Leistung',
    'Any print – click: choose one exact print': 'Beliebiger Druck – Klick: genau einen Druck wählen',
    'Any printing': 'Egal welcher Druck',
    'Any version – click: choose a printing (pin it or add as another version)': 'Beliebige Version – Klick: Druck wählen (anpinnen oder als weitere Version)',
    'Appearance': 'Erscheinungsbild',
    'Apply': 'Übernehmen',
    'Apply changes': 'Änderungen übernehmen',
    "Are you an artist or do you have lots of cards (e.g. finished scans)? Write to {mail} who you are and what you have – artists please from their known address or profile. No real name needed. You'll get a personal upload link: then you upload whole folders right on the website, no app needed.": 'Du bist Künstler oder hast viele Karten (z. B. fertige Scans)? Schreib an {mail}, wer du bist und was du hast – Künstler bitte von ihrer bekannten Adresse oder ihrem Profil. Kein Klarname nötig. Du bekommst einen persönlichen Upload-Link: dann lädst du ganze Ordner direkt auf der Webseite hoch, ohne App.',
    'Artist': 'Künstler',
    'Artist is missing (required for alt-arts)': 'Künstler fehlt (bei Alt-Arts Pflicht)',
    'As a grid with images': 'Als Raster mit Bildern',
    'As a new library': 'Als neue Bibliothek',
    'As commander': 'Als Commander',
    'As list': 'Als Liste',
    "As soon as you open packs while scanning, you'll see how it's going here: value, balance, highlights.": 'Sobald du beim Scannen Packs öffnest, steht hier, wie es läuft: Wert, Bilanz, Highlights.',
    'Asks Scryfall for newly released cards of each loaded set (e.g. during spoiler season) and downloads their images.\nAbout 1.5 s per set. Not needed for prices.': 'Fragt Scryfall pro geladenem Set nach neu erschienenen Karten (z. B. während der Vorschau-Phase) und lädt deren Bilder.\nCa. 1,5 s pro Set. Für Preise nicht nötig.',
    'At friends': 'Bei Freunden',
    'At most': 'Höchstens',
    'Automatic (euro/German: Cardmarket, otherwise TCGplayer)': 'Automatisch (Euro/Deutsch: Cardmarket, sonst TCGplayer)',
    'Automatic backup': 'Automatische Sicherung',
    'Automatic backup – no place chosen yet': 'Automatische Sicherung – noch kein Ort gewählt',
    'Automatic list – fills itself': 'Automatische Liste – sie befüllt sich selbst',
    'Automatic: all owned cards of the current search': 'Automatisch: alle eigenen Karten der aktuellen Suche',
    'Avg. per card': 'Ø pro Karte',
    'Avg. value per pack by set': 'Ø Wert pro Pack je Set',
    'Avg. value per pack by type': 'Ø Wert pro Pack je Typ',
    'Avg. value per pack: ': 'Ø Wert pro Pack: ',
    'B looks stronger': 'B wirkt stärker',
    'BINDERS': 'BINDER',
    'BUILT': 'GEBAUT',
    'Back': 'Zurück',
    'Back to': 'Zurück zu',
    'Back to scanning': 'Zurück zum Scannen',
    'Back to the current card': 'Zurück zur aktuellen Karte',
    'Back up now': 'Jetzt sichern',
    'Backs up quietly in the background to up to three places (USB stick, drive, cloud folder) – set it up in the settings.': 'Sichert still im Hintergrund an bis zu drei Orte (USB-Stick, Platte, Cloud-Ordner) – eingerichtet wird sie in den Einstellungen.',
    'Backup': 'Sicherung',
    'Backup – once, by hand': 'Sicherung – einmal, von Hand',
    'Balance': 'Bilanz',
    'Balance: ': 'Bilanz: ',
    'Base look': 'Grundlook',
    'Base look changed – applies everywhere after a restart.': 'Grundlook geändert – wirkt überall erst nach einem Neustart.',
    'Below the name': 'Unter dem Namen',
    "Bent°Corner can't read along – so you send what you see: name, card back and the titles of their shared lists, binders and decks. Oliver reviews every report and blocks the ID if needed.": 'Bent°Corner kann nichts mitlesen – deshalb schickst du mit, was du siehst: Name, Kartenrückseite und die Titel der ausgelegten Listen, Binder und Decks. Oliver schaut sich jede Meldung an und sperrt die ID, wenn nötig.',
    'Bent°Corner data': 'Bent°Corner-Daten',
    "Bent°Corner doesn't store your data anywhere on the internet – it belongs only to you and lives only on this computer. The app takes good care of it (logs save continuously, there's undo and silent backups). But only a copy in another place protects against a broken or stolen computer – ideally two: e.g. a USB stick and a cloud folder (OneDrive, Google Drive, Dropbox).": 'Bent°Corner speichert deine Daten nirgends im Internet – sie gehören nur dir und liegen nur auf diesem Computer. Die App passt gut auf sie auf (Logs speichern laufend, es gibt Rückgängig und stille Sicherungen). Gegen einen kaputten oder gestohlenen Computer hilft aber nur eine Kopie an einem anderen Ort – am besten zwei: z. B. ein USB-Stick und ein Cloud-Ordner (OneDrive, Google Drive, Dropbox).',
    "Bent°Corner is free – no ads, no subscription – and it's meant to stay that way. It still costs money: the server, the signing certificate for the Windows app and the domain. If you like, you can chip in with a coffee – voluntary, nothing in return. Thank you!":
        'Bent°Corner ist kostenlos, ohne Werbung und ohne Abo – und soll es bleiben. Kosten entstehen trotzdem: für den Server, das Signatur-Zertifikat der Windows-App und die Domain. Wer mag, kann mit einem Kaffee etwas dazu beitragen – freiwillig und ohne Gegenleistung. Danke!',
    'Buy me a coffee': 'Kaffee ausgeben',
    "Bent°Corner may add these images to its card database – I'm allowed to share them.": 'Bent°Corner darf diese Bilder in seine Kartendatenbank aufnehmen – ich darf sie weitergeben.',
    'Bent°Corner may also pass them on to other fan projects like TCGdex (optional).': 'Bent°Corner darf sie auch an andere Fan-Projekte wie TCGdex weitergeben (freiwillig).',
    'Bent°Corner picks the best candidates itself (commanders checked on EDHREC, 60-card decks by color + theme)': 'Bent°Corner sucht selbst die besten Kandidaten (Commander mit EDHREC-Prüfung, 60er nach Farbe + Thema)',
    'Bent°Corner sees neither your name nor your cards: everything is end-to-end encrypted, the server only sees a random ID and encrypted parcels. The one exception: if someone reports you, their report includes what they see of you (name, card back) – so abuse can be reviewed.': 'Bent°Corner sieht dabei weder deinen Namen noch deine Karten: Alles ist Ende-zu-Ende verschlüsselt, der Server sieht nur eine Zufalls-ID und verschlüsselte Päckchen. Einzige Ausnahme: Wenn dich jemand meldet, schickt er mit, was er von dir sieht (Name, Rückseite) – damit Missbrauch geprüft werden kann.',
    'Bent°Corner suggestion': 'Bent°Corner-Vorschlag',
    "Bent°Corner syncs by itself: when your shared lists change, only the changes go to your friends every few minutes – small and encrypted. Once a day the full state follows (including your library, if you share it). What your friends share is picked up every three minutes.\n\nThe buttons do it right away – for example while you're trading on Discord. Afterwards each rests for five minutes.": 'Bent°Corner gleicht von selbst ab: Ändern sich deine geteilten Listen, gehen alle paar Minuten nur die Änderungen an deine Freunde – klein und verschlüsselt. Einmal am Tag kommt der ganze Stand dazu (auch deine Bibliothek, wenn du sie teilst). Was deine Freunde teilen, holt es alle drei Minuten ab.\n\nSofort geht es mit den Knöpfen – zum Beispiel, wenn ihr gerade im Discord tauscht. Danach ruhen sie je fünf Minuten.',
    'Bent°Corner went through your collection – the suggestions are waiting in the Decks tab.': 'Bent°Corner hat deine Sammlung durchgesehen – die Vorschläge warten im Reiter Decks.',
    'Best card: ': 'Beste Karte: ',
    'Best cards of this log': 'Beste Karten dieses Logs',
    'Best pack': 'Bestes Pack',
    'Best partner': 'Bester Partner',
    'Best pull': 'Bester Pull',
    'Binders': 'Binder',
    'Black': 'Schwarz',
    'Block': 'Blockieren',
    'Block right away': 'Gleich blockieren',
    'Blue': 'Blau',
    'Board wipes': 'Board Wipes',
    'Book directly …': 'Direkt buchen …',
    'Book right away without a ticket (e.g. when you sit together): given cards leave your collection, the new ones arrive as a log “Trade with …”. The usual way is “Share as ticket”.': 'Ohne Ticket sofort buchen (z. B. wenn ihr zusammensitzt): abgegebene Karten verlassen deine Sammlung, die neuen kommen als Log „Tausch mit …“ dazu. Üblich ist „Als Ticket teilen“.',
    'Book trade': 'Tausch buchen',
    'Borderless': 'Randlos',
    'Bracket (estimate)': 'Bracket (Schätzung)',
    '{name} et al.': '{name} u. a.',
    'Illus. {name} · © Wizards of the Coast': 'Illus. {name} · © Wizards of the Coast',
    '© WotC · Ill. {name}': '© WotC · Ill. {name}',
    'Bring back a backup – your current state is saved automatically first': 'Eine Sicherung zurückholen – dein jetziger Stand wird vorher automatisch gesichert',
    'Browse …': 'Durchsuchen …',
    'Build Commander or other formats – with curve, bracket, tokens and ownership': 'Commander oder andere Formate bauen – mit Kurve, Bracket, Tokens und Besitz',
    'Build it yourself': 'Selbst bauen',
    'Built': 'Gebaut',
    'Built (cards in use)': 'Gebaut (Karten verbraucht)',
    'Button': 'Knopf',
    'Buy & sell': 'Kaufen & Verkaufen',
    'By turning it on you accept the terms of use: share nothing illegal, offensive or insulting – you can block and report friends.': 'Mit dem Einschalten akzeptierst du die Nutzungsbedingungen: nichts Rechtswidriges, Anstößiges oder Beleidigendes teilen – Freunde kannst du blockieren und melden.',
    'By turning it on you accept the terms of use: share nothing illegal, offensive or insulting – you can block and report friends. Change it any time under Settings → Friends & privacy.': 'Mit dem Einschalten akzeptierst du die Nutzungsbedingungen: nichts Rechtswidriges, Anstößiges oder Beleidigendes teilen – Freunde kannst du blockieren und melden. Jederzeit umstellbar unter Einstellungen → Freunde & Privatsphäre.',
    'C = colorless · M = multicolored. Double-click a color = exactly this one, again = without this color (all others and colorless)': 'C = farblos · M = mehrfarbig. Doppelklick auf eine Farbe = genau diese, nochmal = ohne diese Farbe (alle übrigen und farblos)',
    'CARD INFO': 'KARTEN-INFOS',
    'COMPLETION': 'ABSCHLUSS',
    'CSV for ManaBox, Moxfield, Deckbox or Excel – in the Import/Export tab.': 'CSV für ManaBox, Moxfield, Deckbox oder Excel – im Reiter Import/Export.',
    'Camera': 'Kamera',
    'Camera & overlay': 'Kamera & Overlay',
    'Camera & overlay: device, scan mode, mirroring, overlay': 'Kamera & Overlay: Gerät, Scan-Art, Spiegeln, Overlay',
    'Camera 0': 'Kamera 0',
    "Camera can't be opened. Allow access under System Settings → Privacy & Security → Camera, or is another program using it (OBS, Discord)? Then click ↻ in Settings.": 'Kamera lässt sich nicht öffnen. Erlaube den Zugriff unter Systemeinstellungen → Datenschutz & Sicherheit → Kamera, oder wird sie von einem anderen Programm benutzt (OBS, Discord)? Danach unter Einstellungen auf ↻ klicken.',
    "Camera can't be opened. Is another program using it (OBS, Discord, OM Capture)? Then click ↻ in Settings.": 'Kamera lässt sich nicht öffnen. Wird sie von einem anderen Programm benutzt (OBS, Discord, OM Capture)? Danach unter Einstellungen auf ↻ klicken.',
    'Camera controls': 'Kamera-Regler',
    'Camera delivers no image. Is another program using it?': 'Kamera liefert kein Bild. Wird sie gerade von einem anderen Programm benutzt?',
    'Camera delivers no image. Is it switched on and in webcam mode?': 'Kamera liefert kein Bild. Ist sie eingeschaltet und im Webcam-Modus?',
    'Camera driver settings: turn autofocus off and focus by hand, set exposure so nothing burns out': 'Einstellungen des Kameratreibers: Autofokus aus und scharf stellen, Belichtung so, dass nichts ausbrennt',
    'Camera image': 'Kamerabild',
    'Camera is resting – it comes back as soon as you open the scan page …': 'Kamera ruht – kommt zurück, sobald du die Scan-Seite öffnest …',
    "Can't switch right now – wait for the running tasks first.": 'Wechseln geht gerade nicht – erst die laufenden Aufträge abwarten.',
    'Cancel': 'Abbrechen',
    'Capture automatically when everything is right': 'Automatisch aufnehmen, wenn alles passt',
    'Capture the card (space) – the sharpest of the last frames, straightened': 'Karte aufnehmen (Leertaste) – das schärfste der letzten Bilder, gerade gezogen',
    'Card': 'Karte',
    'Card / list': 'Karte / Liste',
    'Card advantage': 'Kartenvorteil',
    'Card data': 'Kartendaten',
    'Card data ({langs}) + SCAN° – about {mb} MB download': 'Kartendaten ({langs}) + SCAN° – ca. {mb} MB Download',
    'Card data ({langs}) from LorcanaJSON – about {mb} MB download': 'Kartendaten ({langs}) von LorcanaJSON – ca. {mb} MB Download',
    'all languages': 'alle Sprachen',
    'Card database': 'Kartendatenbank',
    'Card database (Scryfall, offline)': 'Kartendatenbank (Scryfall, offline)',
    'Card database missing': 'Kartendatenbank fehlt',
    'Card details from Scryfall': 'Kartendetails von Scryfall',
    'Card draw': 'Kartenziehen',
    'Card found': 'Karte gefunden',
    'Card from the studio – counting starts with the next one': 'Karte aus dem Studio – erst zählt die nächste',
    'Image not available': 'Bild nicht vorhanden',   # NoImage.qml / overlay missing_card (the user's wording)
    'Card image not available in this language': 'Kartenbild in dieser Sprache nicht verfügbar',
    'Card images': 'Kartenbilder',
    'Card images are loaded and saved when you look at a card.': 'Kartenbilder werden beim Anschauen geladen und gespeichert.',
    'Card name is missing': 'Name der Karte fehlt',
    'Card name – e.g. Sol Ring': 'Kartenname – z. B. Sol Ring',
    'Card name, e.g. Sol Ring': 'Kartenname, z. B. Sol Ring',
    'Card names & mana': 'Kartennamen & Mana',
    'Card scan active': 'Karten-Scan aktiv',
    'Card search needs the card database (Settings → Card data).': 'Die Kartensuche braucht die Kartendatenbank (Einstellungen → Kartendaten).',
    'Card type': 'Kartentyp',
    'Card types': 'Kartentypen',
    'Card value': 'Kartenwert',
    'Card value by set': 'Kartenwert nach Set',
    'Card value per euro paid: ': 'Kartenwert pro bezahltem Euro: ',
    'Card value when opened vs. what you paid – per log and over time.': 'Kartenwert beim Öffnen gegen das, was du bezahlt hast – je Log und über die Zeit.',
    'Card values': 'Kartenwerte',
    'Cardmarket and TCGplayer history of the last 90 days, updated daily. Optional.': 'Cardmarket- und TCGplayer-Verlauf der letzten 90 Tage, täglich aktualisiert. Optional.',
    'Cardmarket trend': 'Cardmarket-Trend',
    'Cardmarket trend ': 'Cardmarket-Trend ',
    "Cardmarket's official daily price guide (one file, ~16 MB) and TCGplayer via TCGCSV (one small file per set). The price history grows by one point every day.": 'Die offizielle Tages-Preisliste von Cardmarket (eine Datei, ~16 MB) und TCGplayer über TCGCSV (eine kleine Datei je Set). Der Preisverlauf wächst dabei jeden Tag um einen Punkt.',
    'Cards': 'Karten',
    'Cards from your collection that would improve this deck (with EDHREC data for commander decks) – click again = back to search': 'Karten aus deiner Sammlung, die dieses Deck besser machen würden (beim Commander mit EDHREC-Daten) – nochmal klicken = zurück zur Suche',
    "Cards from your collection you'd give away.": 'Karten aus deiner Sammlung, die du hergeben würdest.',
    'Cards in ': 'Karten in ',
    'Cards into the binder': 'Karten in den Binder',
    'Cards into the collection, save the log – then a new one starts': 'Karten in die Sammlung, Log speichern – danach beginnt ein neues',
    'Cards per set': 'Karten pro Set',
    'Category': 'Einordnung',
    'Change': 'Ändern',
    'Change card …': 'Karte ändern …',
    'Change cover card …': 'Titelkarte wechseln …',
    'Change it any time under Settings → General.': 'Jederzeit änderbar unter Einstellungen → Allgemein.',
    'Change it any time under Settings → Updates.': 'Jederzeit änderbar unter Einstellungen → Updates.',
    'Change trade offer': 'Tauschangebot ändern',
    'Change …': 'Ändern …',
    'Changes apply immediately to the preview and are saved for this camera.': 'Änderungen wirken sofort im Vorschaubild und werden für diese Kamera gespeichert.',
    'Cheapest right now': 'Gerade am günstigsten',
    'Check for updates and let me know': 'Nach Updates suchen und Bescheid sagen',
    'Check these': 'Diese prüfen',
    'Check what your friends have shared – right now': 'Bei deinen Freunden nachschauen, was sie geteilt haben – jetzt gleich',
    'Checking on your friends …': 'Schaue bei deinen Freunden nach …',
    'Choose a file from another app (CSV or text list). Name, set, number, count, language and foil are recognized – the usual exports of ManaBox, Moxfield, Deckbox, Dragon Shield, Archidekt and Excel.': 'Datei aus einer anderen App wählen (CSV oder Textliste). Erkannt werden Name, Set, Nummer, Anzahl, Sprache und Foil – die üblichen Exporte von ManaBox, Moxfield, Deckbox, Dragon Shield, Archidekt und Excel.',
    'Choose a folder for your data': 'Ordner für deine Daten wählen',
    'Choose a folder, e.g. a USB stick – a folder “BentCorner backup <date>” is created there': 'Ordner wählen, z. B. einen USB-Stick – dort entsteht ein Ordner „BentCorner backup <Datum>“',
    'Choose a log – the image shows packs, value, balance and the best hits.': 'Log wählen – das Bild zeigt Packs, Wert, Bilanz und die besten Hits.',
    'Choose a set from the suggestions or enter the set code (e.g. fin).': 'Set aus der Vorschlagsliste wählen oder den Set-Code eingeben (z. B. fin).',
    'Choose and sort sections': 'Abschnitte wählen und sortieren',
    'Choose backup': 'Sicherung wählen',
    'Choose backup (ZIP file)': 'Sicherung wählen (ZIP-Datei)',
    'Choose color': 'Farbe wählen',
    'Choose file': 'Datei wählen',
    'Choose file …': 'Datei wählen …',
    'Choose folder …': 'Ordner wählen …',
    'Choose game': 'Spiel wählen',
    'Choose set packages …': 'Set-Pakete wählen …',
    'Choose this folder': 'Diesen Ordner wählen',
    'Choose your language.': 'Wähle deine Sprache.',
    'Chosen': 'Gewählt',
    'Cleaning up the old folder …': 'Räume den alten Ordner auf …',
    'Clear': 'Leeren',
    'Clear all filters': 'Alle Filter leeren',
    'Click a card\nbelow': 'Karte unten\nanklicken',
    'Click a card on the left': 'Karte links anklicken',
    'Click decks to select them': 'Decks anklicken zum Auswählen',
    'Click or space to start': 'Klick oder Leertaste zum Start',
    'Click or space – again': 'Klick oder Leertaste – nochmal',
    'Click to change date and time': 'Klicken, um Datum und Uhrzeit zu ändern',
    'Click to change the type of this pack': 'Klicken, um den Typ dieses Packs zu ändern',
    'Click to expand/collapse': 'Klicken zum Auf-/Zuklappen',
    'Click to rename': 'Klick zum Umbenennen',
    'Click to show': 'Klicken zum Anzeigen',
    'Click: private': 'Klick: privat',
    'Click: share with friends': 'Klick: mit Freunden teilen',
    'Close': 'Schließen',
    'Close (Esc or click outside)': 'Schließen (Esc oder daneben klicken)',
    'Close Bent°Corner': 'Bent°Corner schließen',
    'Close comparison (Esc)': 'Vergleich schließen (Esc)',
    'Close detail view (Esc)': 'Detailansicht schließen (Esc)',
    'Close lists': 'Listen schließen',
    'Close set progress': 'Set-Fortschritt schließen',
    "Closing the window then doesn't quit: Bent°Corner stays as a small icon next to the clock – camera and SCAN are off, memory is freed. To quit: right-click the icon.": 'Das Fenster schließt dann nicht das Programm: Bent°Corner bleibt als kleines Symbol unten rechts bei der Uhr – Kamera und SCAN sind aus, der Speicher wird freigegeben. Beenden: Rechtsklick auf das Symbol.',
    'Code, e.g. SV8a': 'Kürzel, z. B. SV8a',
    'Collapse sidebar': 'Leiste einklappen',
    "Collect boosters, shoot the scalpers –\ndon't let any cross the line.": 'Sammle Booster ein, schieß die Scalper ab –\nlass keinen über die Linie.',
    'Collection': 'Sammlung',
    'Collection images': 'Bilder der Sammlung',
    'Collection is empty': 'Sammlung ist leer',
    'Collections (*.csv *.txt *.bentcorner);;All files (*)': 'Sammlungen (*.csv *.txt *.bentcorner);;Alle Dateien (*)',
    'Collections and trade tickets (*.bentcorner *.csv *.txt *.png *.jpg *.jpeg *.webp);;All files (*)': 'Sammlungen und Tauschtickets (*.bentcorner *.csv *.txt *.png *.jpg *.jpeg *.webp);;Alle Dateien (*)',
    'Color': 'Farbe',
    'Color identity': 'Farbidentität',
    'Color indicator': 'Farbindikator',
    'Colorless': 'Farblos',
    'Colors': 'Farben',
    'Columns': 'Spalten',
    'Combos': 'Kombos',
    'Combos (Commander Spellbook)': 'Kombos (Commander Spellbook)',
    'Combos (Spellbook)': 'Kombos (Spellbook)',
    'Comes first in the shop links and sets the condition scale “Same as my shop”. Prices themselves come from the best source per game (Cardmarket or TCGplayer).': 'Steht bei den Shop-Links zuerst und bestimmt die Zustands-Skala „Wie mein Shop“. Die Preise selbst kommen je nach Spiel aus der jeweils besten Quelle (Cardmarket bzw. TCGplayer).',
    'Coming soon: lists that fill themselves': 'Kommt bald: Listen, die sich selbst füllen',
    'Coming soon': 'Kommt bald',
    'Compare decks': 'Decks vergleichen',
    'Compare with …': 'Vergleichen mit …',
    'Comparing needs a second deck.': 'Zum Vergleichen braucht es ein zweites Deck.',
    'Complete bundle': 'Komplettes Paket',
    'Complete! 🎉': 'Komplett! 🎉',
    'Completely voluntary, change it any time under Settings → Friends & privacy.': 'Ganz freiwillig, jederzeit änderbar unter Einstellungen → Freunde & Privatsphäre.',
    'Concept &amp; design: Oliver Schunn · Code: Claude (AI by Anthropic).': 'Konzept &amp; Design: Oliver Schunn · Code: Claude (KI von Anthropic).',
    'Condition': 'Zustand',
    'Condition of your copies – click to show them': 'Zustand deiner Exemplare – Klick zeigt sie',
    'Condition when scanning': 'Zustand beim Scannen',
    'Condition {what}: {name} – click to switch (prices are always for Near Mint)': 'Zustand {what}: {name} – Klick schaltet weiter (Preise gelten immer für Near Mint)',
    'Condition – click: next grade (key Z)': 'Zustand – Klick: nächste Stufe (Taste Z)',
    'Condition: {name} – click to switch (prices are always for Near Mint)': 'Zustand: {name} – Klick schaltet weiter (Preise gelten immer für Near Mint)',
    'Confirm': 'Bestätigen',
    'Confirmations': 'Bestätigungen',
    'Connect your phone: scan the QR code with it (same Wi-Fi)': 'Handy verbinden: QR-Code mit dem Handy scannen (gleiches WLAN)',
    'Content warning': 'Inhaltswarnung',
    'Continue': 'Fortsetzen',
    'Copy': 'Kopieren',
    'Copy ID': 'ID kopieren',
    'Copy and paste it e.g. into WhatsApp or Discord with Ctrl+V.': 'Kopieren und z. B. in WhatsApp oder Discord mit Strg+V einfügen.',
    'Copy to clipboard': 'In die Zwischenablage',
    'Corners': 'Ecken',
    'Cost': 'Kosten',
    'Could not load the set list (no internet?).': 'Set-Liste konnte nicht geladen werden (keine Internetverbindung?).',
    "Couldn't read the image.": 'Konnte das Bild nicht lesen.',
    'Count once more (key +)': 'Noch einmal zählen (Taste +)',
    'Counteroffer …': 'Gegenangebot …',
    'Cover card: ': 'Titelkarte: ',
    'Create': 'Anlegen',
    'Create a deck from the cards (e.g. an opened precon)?': 'Aus den Karten ein Deck anlegen (z. B. geöffnetes Precon)?',
    'Create an own list from the cards (Library → Lists)?': 'Die Karten als eigene Liste anlegen (Bibliothek → Listen)?',
    'Create backup …': 'Sicherung erstellen …',
    'Create deck': 'Als Deck anlegen',
    'Create deck …': 'Als Deck anlegen …',
    'Create my trade file …': 'Meine Tausch-Datei erstellen …',
    'Creatures': 'Kreaturen',
    'Credit me as:': 'Als Beiträger nennen:',
    'Current card (not in the box yet)': 'Aktuelle Karte (noch nicht in der Kiste)',
    'Currently open': 'Gerade geöffnet',
    'Custom type, e.g. prerelease kit, Secret Lair drop …': 'Eigener Typ, z. B. Prerelease-Kit, Secret Lair Drop …',
    "Daily limit reached – the remaining cards go out by themselves tomorrow. More cards? Write to {mail} – you'll get an upload link for the website.": 'Tageslimit erreicht – die übrigen Karten gehen morgen von selbst raus. Mehr Karten? Schreib an {mail} – du bekommst einen Upload-Link für die Webseite.',
    'Data folder': 'Datenordner',
    'Data pack': 'Datenpaket',
    'Date': 'Datum',
    'Days used (out of 7)': 'Tage benutzt (von 7)',
    'Deck created': 'Deck angelegt',
    'Deck from log': 'Deck aus Log',
    'Deck info': 'Deck-Infos',
    'Deck is legal': 'Deck ist regelkonform',
    'Deck list': 'Deckliste',
    'Deck list copied – paste it e.g. into Moxfield under “Import”.': 'Deckliste in der Zwischenablage – z. B. bei Moxfield unter „Import“ einfügen.',
    'Deck name': 'Name des Decks',
    'Deck not saved': 'Deck nicht gespeichert',
    'Deck overview as image': 'Deck-Übersicht als Bild',
    'Deck saved.': 'Deck gespeichert.',
    'Deck suggestions are ready': 'Deck-Vorschläge sind fertig',
    'Decline': 'Ablehnen',
    'Default': 'Standard',
    'Default (commander or suggestion)': 'Standard (Commander bzw. Vorschlag)',
    'Default language': 'Standard-Sprache',
    'Default: all cards in English. Checked: owned copies in their language (images are loaded when needed).': 'Standard: alle Karten auf Englisch. Angehakt: eigene Exemplare in ihrer Sprache (Bilder werden bei Bedarf geladen).',
    'Delete': 'Löschen',
    'Delete alert': 'Preisalarm löschen',
    'Delete all collected scan data': 'Alle gesammelten Scan-Daten löschen',
    'Delete binder': 'Binder löschen',
    'Delete custom type (packs of this type then count as “Booster”)': 'Eigenen Typ löschen (Packs mit diesem Typ zählen dann als „Booster“)',
    'Delete deck': 'Deck löschen',
    'Delete deck …': 'Deck löschen …',   # last entry of the „⋯“ menu in a narrow deck header (lead 06.11.)
    'Export, versions, delete': 'Exportieren, Versionen, Löschen',
    'Delete entry only': 'Nur Eintrag löschen',
    'Delete everything except sets': 'Alles außer Sets löschen',
    'Delete everything in the trash for good?': 'Alles im Papierkorb endgültig löschen?',
    'Delete folder (decks stay)': 'Ordner löschen (Decks bleiben)',
    'Delete folder (friends move to “General”)': 'Ordner löschen (Freunde kommen nach „Allgemein“)',
    'Delete for good': 'Endgültig löschen',
    'Delete from this PC': 'Von diesem PC löschen',
    'Delete incl. cards': 'Löschen inkl. Karten',
    'Delete list': 'Liste löschen',
    'Delete decks': 'Decks löschen',
    'Delete pack': 'Pack löschen',
    'Delete log': 'Log löschen',
    'Delete the card database?': 'Kartendatenbank löschen?',
    'Delete …': 'Löschen …',
    'Delete, keep cards': 'Löschen, Karten behalten',
    'Delivers': 'Liefert',
    'Desktop': 'Schreibtisch',
    'Detected: ': 'Erkannt: ',
    'Device': 'Gerät',
    'Discard': 'Verwerfen',
    'Display': 'Anzeige',
    'Display: how cards and lists look (settings)': 'Darstellung: wie Karten und Listen aussehen (Einstellungen)',
    'Do you want to trade with friends?': 'Willst du mit Freunden tauschen?',
    'Documents': 'Dokumente',
    'Pictures': 'Bilder',
    "Doesn't share a profile via the server – only the trade file.": 'Teilt sein Profil nicht über den Server – nur die Tausch-Datei.',
    "Don't give away cards from my decks": 'Karten aus meinen Decks nicht hergeben',
    "Don't have": 'Hab ich nicht',
    'Done': 'Fertig',
    'Download': 'Herunterladen',
    'Download all cards again and rebuild the searchable database. Library and search then work without internet.': 'Alle Karten neu laden und die durchsuchbare Datenbank neu bauen. Danach funktionieren Bibliothek und Suche ohne Internet.',
    'Download and keep price history (MTGJSON)': 'Preisverlauf laden und speichern (MTGJSON)',
    'Download interrupted – continue on the last page': 'Download unterbrochen – geht auf der letzten Seite weiter',
    'Download updates automatically': 'Updates automatisch herunterladen',
    'Download?': 'Herunterladen?',
    'Coming with the next update': 'Kommt mit dem nächsten Update',
    'The card data comes with the next update.': 'Die Kartendaten kommen mit dem nächsten Update.',
    'Downloading data pack': 'Datenpaket wird geladen',
    'Downloading sets (offline use) is off for now – SCAN° recognizes all cards anyway. Sets you already loaded stay here.': 'Sets herunterladen (offline nutzen) ist vorerst aus – SCAN° erkennt alle Karten auch so. Schon geladene Sets bleiben hier.',
    'Downloads paused – click to see the list': 'Downloads angehalten – Klick zeigt die Liste',
    "Downloads – click to see what's loading": 'Downloads – Klick zeigt, was gerade lädt',
    'Drag cards here from the library on the right (or double-click). Drag back onto the grid = remove.': 'Karten rechts aus der Bibliothek hierher ziehen (oder doppelklicken). Zurück aufs Raster ziehen = aus der Liste nehmen.',
    'Drag cards here from your collection on the right (or double-click) – at most as many as you have. Drag back onto the grid = remove.': 'Karten rechts aus deiner Sammlung hierher ziehen (oder doppelklicken) – höchstens so viele, wie du hast. Zurück aufs Raster ziehen = aus der Liste nehmen.',
    'Drag the scan frame with the mouse · wheel = size · Ctrl+wheel = zoom · right mouse button = move the view': 'Scanrahmen mit der Maus ziehen · Mausrad = Größe · Strg+Mausrad = Zoom · rechte Maustaste = Ausschnitt verschieben',
    'Drag the scan frame · mouse wheel over it = size': 'Scanrahmen ziehen · Mausrad darüber = Größe',
    'Driver dialog …': 'Treiber-Dialog …',
    'Duplicate as new version': 'Als neue Version duplizieren',
    'EXAMPLE': 'BEISPIEL',
    'Each game has its own data': 'Jedes Spiel hat eigene Daten',
    'Each phrase becomes a chip. Several phrases must all match.': 'Jede Phrase wird ein Chip. Mehrere Phrasen müssen alle passen.',
    'Edit': 'Bearbeiten',
    'Edit profile: name and card back': 'Profil bearbeiten: Name und Kartenrückseite',
    'Edit log': 'Log bearbeiten',
    'Edition of the cards you add': 'Auflage der Karten, die du hinzufügst',
    'Empty list': 'Liste leeren',
    'Empty trash': 'Papierkorb leeren',
    'Empty – nothing deleted.': 'Leer – nichts gelöscht.',
    'Empty …': 'Leeren …',
    'End log': 'Log beenden',
    'End log …': 'Log beenden …',
    'End the running log (cards to collection, save …)': 'Laufendes Log beenden (Karten in die Sammlung, speichern …)',
    'End the running log first – then it can be deleted.': 'Das laufende Log zuerst beenden – dann lässt es sich löschen.',
    'End-to-end encrypted – the server only sees a random ID and encrypted parcels. Off: nothing is sent or fetched any more.': 'Ende-zu-Ende verschlüsselt – der Server sieht nur eine Zufalls-ID und verschlüsselte Päckchen. Aus: es wird nichts mehr geschickt oder abgeholt.',
    'Enter a card name (e.g. Sol Ring) – then “Add all prints”: missing cards appear greyed out as gaps. Single cards: just drag them from the library on the right into a pocket.': 'Kartenname eingeben (z. B. Sol Ring) – dann „Alle Drucke einsetzen“: fehlende Karten erscheinen ausgegraut als Lücke. Einzelne Karten ziehst du einfach aus der Bibliothek rechts in ein Fach.',
    "Enter a friend's ID": 'ID eines Freundes eintragen',
    'Enter prices …': 'Preise eintragen …',
    "Enter what you paid in the log – then you'll see how much card value you get per euro.": 'Trag im Log ein, was du bezahlt hast – dann siehst du hier, wie viel Kartenwert du pro Euro bekommst.',
    'Enter: show exactly this text in the stream. Click a set in the suggestions: that set – its cards are then preferred when scanning.': 'Enter: genau diesen Text im Stream zeigen. Ein Set aus der Vorschlagsliste anklicken: dieses Set – dann werden seine Karten bei der Erkennung bevorzugt.',
    'Estimated from the card text.': 'Geschätzt aus dem Kartentext.',
    'Estimated from the rules text – a card can be in several categories.': 'Geschätzt aus dem Regeltext – eine Karte kann in mehreren Kategorien stehen.',
    'Every card counts on its own – no “next pack”, not in the pack statistics': 'Jede Karte zählt einzeln – kein „nächstes Pack“, nicht in der Pack-Statistik',
    'Everything downloaded': 'Alles geladen',
    'Everything here is your skin – change it, see it right away.': 'Alles hier ist dein Skin – ändern, sofort sehen.',
    'Exactly this print – click: choose another or back to any': 'Genau dieser Druck – Klick: anderen wählen oder wieder beliebig',
    'Exactly this printing from your collection': 'Genau dieser Druck aus deiner Sammlung',
    'Exchange rates': 'Wechselkurse',
    'Exchange rates & set list': 'Wechselkurse & Set-Liste',
    'Exchange rates (ECB) are saved daily.': 'Wechselkurse (EZB) werden täglich gespeichert.',
    'Exchange rates (ECB) are saved daily; the set list ships with the app and is updated weekly.': 'Wechselkurse (EZB) werden täglich gespeichert, die Set-Liste ist im Programm enthalten und wird wöchentlich aktualisiert.',
    'Exchange via the Bent°Corner server': 'Austausch über den Bent°Corner-Server',
    'Exchange via the Bent°Corner server (friends, sharing, binders)': 'Austausch über den Bent°Corner-Server (Freunde, Auslegen, Binder)',
    'Exchange via the server is off': 'Austausch über den Server ist aus',
    'Expand sidebar': 'Leiste aufklappen',
    'Export': 'Exportieren',
    'Export collection': 'Sammlung exportieren',
    'Export collection …': 'Sammlung exportieren …',
    'Export deck': 'Deck exportieren',
    'Export decklist': 'Deckliste exportieren',
    'Export sets': 'Sets exportieren',
    'FRIENDS': 'FREUNDE',
    'Fetch again': 'Neu holen',
    'Fetched': 'Geholt',
    'Fill': 'Füllen',
    'Filled rectangle': 'Rechteck gefüllt',
    'Filter downloaded sets …': 'Heruntergeladene Sets filtern …',
    'Filters': 'Filter',
    'Find fonts (Google Fonts)': 'Schriften finden (Google Fonts)',
    'Finish': 'Ausführung',
    "Finish of the card you're adding – click: next": 'Ausführung der Karte, die du hinzufügst – Klick: nächste',
    'Finish of this copy – click: next': 'Ausführung dieses Exemplars – Klick: nächste',
    'Finishes': 'Ausführungen',
    'First printing': 'Erstdruck',
    'Focus & exposure …': 'Fokus & Belichtung …',
    'Focus, exposure, gain, sharpness, white balance, zoom – apply immediately and are saved for this camera. Tip: autofocus off and focus fixed on the distance to the card.': 'Fokus, Belichtung, Verstärkung, Schärfe, Weißabgleich, Zoom – wirken sofort und werden für diese Kamera gespeichert. Tipp: Autofokus aus und Fokus fest auf den Abstand zur Karte.',
    'Foil share': 'Foil-Anteil',
    'Folder': 'Ordner',
    'Folder for the decklists': 'Ordner für die Decklisten',
    'Folder name …': 'Name des Ordners …',
    'Folder name:': 'Name des Ordners:',
    'Fonts': 'Schriften',
    'Fonts (*.ttf *.otf *.zip)': 'Schriften (*.ttf *.otf *.zip)',
    'For': 'Für',
    'For a close look: slow transitions down a lot.': 'Zum genauen Anschauen: Übergänge stark verlangsamen.',
    'For an automatic list, first search or filter in the library (e.g. advanced search → Values → price from €100).': 'Für eine automatische Liste erst in der Bibliothek suchen bzw. filtern (z. B. erweiterte Suche → Werte → Preis ab 100 €).',
    'For deck building, please load the card database first (Settings → Card data).': 'Für den Deckbau bitte erst die Kartendatenbank laden (Einstellungen → Kartendaten).',
    "For everything else – binders, ideas, cards for a project. Just for you, friends don't see them.": 'Für alles andere – Binder, Ideen, Karten für ein Projekt. Nur für dich, Freunde sehen sie nicht.',
    'For now: save as a ZIP file and pass it on yourself (later directly to Bent°Corner)': 'Vorerst: als ZIP-Datei speichern und selbst weitergeben (später direkt an Bent°Corner)',
    'For trade': 'Zum Tausch',
    'Friend': 'Freund',
    'Friends': 'Freunde',
    'Friends see the list – encrypted, visible only to them': 'Freunde sehen die Liste – verschlüsselt, nur für sie sichtbar',
    'Friends see your whole collection of the open game. Lists are shared one by one – new lists always start private.': 'Freunde sehen deine ganze Sammlung des offenen Spiels. Listen teilst du einzeln – neue Listen sind immer erst privat.',
    "Friends with an ID sync automatically – shared lists and binders arrive on their own. You only need a file for friends without an ID (“A friend's collection” or “For friends”).": 'Freunde mit ID gleichen sich automatisch ab – ausgelegte Listen und Binder kommen von selbst. Eine Datei brauchst du nur für Freunde ohne ID („Sammlung eines Freundes“ bzw. „Für Freunde“).',
    'Friends – all games': 'Freunde – alle Spiele',
    'From': 'Aus',
    'From other games': 'Aus anderen Spielen',
    'Front is missing': 'Vorderseite fehlt',
    'Functions': 'Funktionen',
    'Game': 'Spiel',
    'Game (preview)': 'Spiel (Vorschau)',
    'Game Changers': 'Game Changer',
    'Games': 'Spiele',
    'General': 'Allgemein',
    'Genuine: signed with the team key': 'Echt: mit dem Team-Schlüssel unterschrieben',
    'Get from friends': 'Von Freunden holen',
    'Go to log': 'Zum Log',
    'Grade, e.g. 10': 'Note, z. B. 10',
    'Graded by?': 'Wer hat bewertet?',
    'Green': 'Grün',
    'Group the same card across sets': 'Gleiche Karte aus verschiedenen Sets zusammenfassen',
    'Group the same printing (other language or foil = chips on the card)': 'Gleichen Druck zusammenfassen (andere Sprache oder Foil = Chips auf der Karte)',
    'HP': 'KP',
    'Hand / life': 'Hand / Leben',
    'Hardly played in cEDH tournaments (EDHTop16).': 'In cEDH-Turnieren (EDHTop16) kaum gespielt.',
    'Has for trade': 'Hat zum Tauschen',
    "Hasn't shared a binder with you yet.": 'Hat noch keinen Binder für dich ausgelegt.',
    'Have': 'Hab ich',
    'Heading': 'Überschrift',
    'Headings & numbers': 'Überschriften & Zahlen',
    'Heads up': 'Achtung',
    'Help make Bent°Corner better': 'Hilf mit, Bent°Corner zu verbessern',
    'Help with anonymous numbers?': 'Hilfst du mit anonymen Zahlen?',
    "Hey! Who's scanning? 👋": 'Hey! Wer scannt hier? 👋',
    'Hide QR code': 'QR-Code verbergen',
    'Hide card back': 'Rückseite ausblenden',
    'Hide the scan frame – click: done': 'Scanrahmen ausblenden – Klick: fertig',
    'Hide – stays in the trash': 'Ausblenden – bleibt im Papierkorb',
    "Higher = sharper collector line (set, number, language), but needs more computing time. If the camera can't do it, it takes the next smaller one.": 'Höher = schärfere Sammlerzeile (Set, Nummer, Sprache), braucht aber mehr Rechenzeit. Kann die Kamera es nicht, nimmt sie die nächstkleinere.',
    'Highest: the camera delivers what it can (up to 4K) – back to the scanning setting when you leave the studio': 'Höchste: die Kamera liefert, was sie kann (bis 4K) – beim Verlassen des Studios wieder wie beim Scannen',
    'Hit from': 'Hit ab',
    'Hit rate': 'Hit-Quote',
    'Hits and cards': 'Hits und Karten',
    'Hold a card in the frame – SCAN° recognizes all cards.': 'Karte in den Rahmen halten – SCAN° erkennt alle Karten.',
    'Hold a card into the picture': 'Karte ins Bild halten',
    "Hold a card up to the camera – Bent°Corner recognizes it and adds it to your collection. Or play another round: you'll find the game later under Settings → Game, too.": 'Halte eine Karte in die Kamera – Bent°Corner erkennt sie und legt sie in deine Sammlung. Oder spiel noch eine Runde: Das Spiel findest du später auch unter Einstellungen → Spiel.',
    'Hold the first card in the frame': 'Halte die erste Karte in den Rahmen',
    'Hold the ticket in the frame – e.g. the image on your phone.': 'Halte das Ticket in den Rahmen – z. B. das Bild auf dem Handy.',
    'Hold the trade ticket in the frame – e.g. the image on your phone screen.': 'Tauschticket in den Rahmen halten – z. B. das Bild auf dem Handy-Bildschirm.',
    'Home folder': 'Persönlicher Ordner',
    'Cloud': 'Cloud',
    'This PC': 'Dieser PC',
    'USB stick': 'USB-Stick',
    'Network drive': 'Netzlaufwerk',
    'Local disk': 'Lokaler Datenträger',
    'OneDrive (work)': 'OneDrive (Arbeit)',
    'Hover: today and change': 'Hover: heute und Veränderung',
    'Hover: what you give for it': 'Hover: was du dafür gibst',
    'How are your packs, trades and collection doing?': 'Wie laufen deine Packs, Tausche und deine Sammlung?',
    'How does it work?': 'Wie funktioniert das?',
    'How is the value developing?': 'Wie entwickelt sich der Wert?',
    'How pages change when you click the bar at the top – the direction depends on whether you click right or left of the current page.': 'Wie die Seiten beim Klick in der Leiste oben wechseln – Richtung je nachdem, ob du rechts oder links von der aktuellen Seite klickst.',
    'How sure must the recognition be before a card counts?': 'Wie sicher muss die Erkennung sein, bevor eine Karte zählt?',
    'How the library cards rearrange when the detail view opens or closes – takes effect on the next click.': 'Wie die Karten der Bibliothek beim Auf-/Zuklappen der Detailansicht umsortiert werden – wirkt sofort beim nächsten Klick.',
    'How the packs are spread and which rarities they contain.': 'Wie sich die Packs verteilen und welche Seltenheiten drinstecken.',
    "How to confirm it: send us a short mail to {mail} – ideally from the address or profile people know you by, with the card's name. Uploaded several cards? One mail covers them all. Then we'll approve them.": 'So bestätigst du es: Schreib uns kurz eine Mail an {mail} – am besten von der Adresse oder dem Profil, das man von dir kennt, mit dem Namen der Karte. Hast du mehrere Karten hochgeladen, reicht eine Mail für alle. Dann geben wir sie frei.',
    'How to get it right': "So wird's gut",
    "I don't have it": 'hab ich nicht',
    'I get this': 'Bekomme ich',
    'I give this – booked when the log ends': 'Gebe ich weg – wird beim Beenden gebucht',
    'I have': 'hab ich',
    'I have it too': 'hab ich auch',
    'I know the risk – continue without a backup': 'Ich kenne das Risiko – ohne Sicherung weiter',
    'I own': 'Davon besitze ich',
    'I really built this deck – its cards are in use: they no longer count as free for suggestions, upgrades and other decks': 'Ich habe das Deck wirklich gebaut – seine Karten sind verbraucht: Sie zählen bei Vorschlägen, Upgrades und in anderen Decks nicht mehr als frei',
    "I'm missing": 'fehlt mir',
    'ID copied': 'ID kopiert',
    'ID, e.g. 7F3A-21C9-0B44-E1D2': 'ID, z. B. 7F3A-21C9-0B44-E1D2',
    'Ideal for': 'Ideal für',
    "If the computer breaks, everything is gone – you'd have to scan everything again. The lamp goes off then.": 'Geht der Computer kaputt, ist alles weg – du müsstest alles neu einscannen. Das Lämpchen geht dann aus.',
    'If you close Bent°Corner anyway, the download picks up where it left off next time.': 'Schließt du Bent°Corner doch, geht der Download beim nächsten Start an derselben Stelle weiter.',
    'If you own a card in several languages, the tile shows this one – if you have it': 'Hast du eine Karte in mehreren Sprachen, zeigt die Kachel diese – sofern vorhanden',
    'Image': 'Bild',
    'Image controls': 'Bildregler',
    'Image controls …': 'Bildregler …',
    'Image match (known card)': 'Bildabgleich (bekannte Karte)',
    'Images (*.png *.jpg *.jpeg *.webp *.tif *.tiff *.bmp)': 'Bilder (*.png *.jpg *.jpeg *.webp *.tif *.tiff *.bmp)',
    'Import / export': 'Importieren / Exportieren',
    'Import a collection (CSV from ManaBox, Moxfield & co.) – shows up here as an import': 'Sammlung importieren (CSV aus ManaBox, Moxfield & Co.) – erscheint hier als Import',
    "Import a friend's collection": 'Sammlung eines Freundes importieren',
    'Import collection': 'Sammlung importieren',
    'Import collection …': 'Sammlung importieren …',
    'Import deck list': 'Deckliste importieren',
    'Decks': 'Decks',
    'Import decklist …': 'Deckliste importieren …',
    'Import friend …': 'Freund importieren …',
    'Import sets': 'Sets importieren',
    'Imported deck': 'Importiertes Deck',
    'Importing needs the card database (Settings → Card data).': 'Der Import braucht die Kartendatenbank (Einstellungen → Kartendaten).',
    'Imports': 'Importe',
    'In a built deck: ': 'Steckt in einem gebauten Deck: ',
    'In my collection': 'In meiner Sammlung',
    'Under Lists & Orbit, tick cards with a friend and click “Offer as image …” – the image then shows up here.': 'Unter Listen & Orbit bei einem Freund Karten anhaken und „Angebot als Bild …“ klicken – das Bild erscheint dann hier.',
    'In the background': 'Im Hintergrund',
    'In the background:': 'Im Hintergrund:',
    'In the box': 'In der Kiste',
    'In your decks:': 'In deinen Decks:',
    'In “Documents” (recommended)': 'In „Dokumente“ (empfohlen)',
    'Include my library (whole collection)': 'Meine Bibliothek mitschicken (ganze Sammlung)',
    'Info': 'Infos',
    'Insert cards, move them, rename …': 'Karten einsetzen, verschieben, umbenennen …',
    'Interaction': 'Interaktion',
    'Into the box': 'In die Kiste',
    'Is opening worth it?': 'Lohnt sich das Öffnen?',
    'It goes to the trash – “Undo” brings it back.': 'Es landet im Papierkorb – „Rückgängig“ holt es zurück.',
    'Its log no longer exists – restore the log from the trash first, then the card.': 'Das Log dazu gibt es nicht mehr – erst das Log aus dem Papierkorb holen, dann die Karte.',
    'Keep as is': 'So lassen',
    'Keep card visible': 'Karte stehen lassen',
    'Keep per card': 'Je Karte behalten',
    'Keep running in the background (daily prices, price alerts)': 'Im Hintergrund weiterlaufen (Preise täglich, Preisalarme)',
    'Keep running in the notification area (loads prices in the background)': 'Im Infobereich weiterlaufen (lädt Preise im Hintergrund)',
    'Keep running in the system tray (daily prices, price alerts)': 'Im Infobereich weiterlaufen (Preise täglich, Preisalarme)',
    'Keeps itself up to date': 'Hält sich selbst aktuell',
    'Keeps running in the system tray – fetches prices once a day and reports price alerts. Right-click the icon to quit.': 'Läuft im Infobereich weiter – holt einmal am Tag die Preise und meldet Preisalarme. Rechtsklick auf das Symbol: Beenden.',
    'Kind': 'Art',
    'LOCAL': 'LOKAL',
    'Lands': 'Länder',
    'Language': 'Sprache',
    "Language of newly scanned cards; the library's detail view opens cards in this language (if the printing exists in it).": 'Sprache neu gescannter Karten; die Detailansicht der Bibliothek öffnet Karten in dieser Sprache (wenn es den Druck darin gibt).',
    'Language of this copy': 'Sprache dieses Exemplars',
    'Language of this record': 'Sprache dieses Datensatzes',
    'Languages': 'Sprachen',
    'Languages unknown (offline)': 'Sprachen unbekannt (offline)',
    'Last log': 'Letztes Log',
    'Later': 'Später',
    'Leave preview → Scanning': 'Vorschau verlassen → Scannen',
    'Left today: {c} cards in {s} sends.': 'Heute noch: {c} Karten in {s} Sendungen.',
    'Legal & sources …': 'Rechtliches & Quellen …',
    'Legal notice': 'Impressum',
    "Let's go": "Los geht's",
    'Limit for the cache. Checked at start and every 30 minutes; the oldest images are deleted.': 'Obergrenze für den Zwischenspeicher. Wird beim Start und alle 30 Minuten geprüft; die ältesten Bilder werden gelöscht.',
    'Line': 'Linie',
    'Line = your average across all logs': 'Linie = dein Schnitt über alle Logs',
    'Links go through Commander Spellbook (card names only). Moxfield/Archidekt: use “Export” as text there and paste it below – with exact printings.': 'Links laufen über Commander Spellbook (nur Kartennamen). Moxfield/Archidekt: dort „Export“ als Text und unten einfügen – mit genauem Druck.',
    'List': 'Liste',
    'Entries': 'Einträge',
    'Lists': 'Listen',
    'Lists (*.txt *.csv);;All files (*)': 'Listen (*.txt *.csv);;Alle Dateien (*)',
    'Lists: wish and trade lists – slides in on the left (on/off)': 'Listen: Wunsch- und Tauschlisten – fährt links herein (ein/aus)',
    'Live scan': 'Live-Scan',
    'Load': 'Laden',
    'Load card database …': 'Kartendatenbank laden …',
    'Load file …': 'Datei laden …',
    'Load image': 'Bild laden',
    'Load image …': 'Bild laden …',
    'Load price history': 'Preisverlauf laden',
    'Load the last 90 days from MTGJSON again': 'Die letzten 90 Tage noch einmal komplett von MTGJSON laden',
    'Load wishlist': 'Wunschliste laden',
    'Loading card data …': 'Kartendaten werden geladen …',
    'Loading card image …': 'Kartenbild wird geladen …',
    'Loading deck list …': 'Lade Deckliste …',
    'Loading failed': 'Laden fehlgeschlagen',
    'Loading info from Scryfall …': 'Lade Infos von Scryfall …',
    'Loading price history': 'Preisverlauf wird geladen',
    'Loading …': 'Wird geladen …',
    'Loading … (progress in the queue above)': 'Wird geladen … (Fortschritt oben in der Warteschlange)',
    'Loads the prices of the last 90 days from MTGJSON (about 60 MB download, about 50 MB on disk) and then the new prices once a day (about 4 MB). The detail view shows a history chart under “Prices”.': 'Lädt die Preise der letzten 90 Tage von MTGJSON (ca. 60 MB Download, ca. 50 MB auf der Festplatte) und danach einmal am Tag die neuen Preise (ca. 4 MB). In der Detailansicht erscheint unter „Preise“ ein Verlaufsdiagramm.',
    'Look': 'Aussehen',
    'Looking for a trade ticket …': 'Tauschticket wird gesucht …',
    'Looking for suggestions in your collection …': 'Suche Vorschläge in deiner Sammlung …',
    'Looking for upgrades in your collection …': 'Suche Upgrades in deiner Sammlung …',
    'Looking up combos on Commander Spellbook …': 'Kombos werden bei Commander Spellbook gesucht …',
    'Looking up languages …': 'Sprachen werden gesucht …',
    'Lots of cards?': 'Viele Karten?',
    'Magic card data (Scryfall)': 'Magic-Kartendaten (Scryfall)',
    'Mailbox: nothing new': 'Briefkasten: nichts Neues',
    'Make a one-off backup → Import/Export': 'Einmal eine Sicherung machen → Import/Export',
    'Mana curve': 'Manakurve',
    'Mana value': 'Manawert',
    'ManaBox/Moxfield: choose the CSV file under Import there. Excel: table with prices.': 'ManaBox/Moxfield: dort unter Import die CSV-Datei wählen. Excel: Tabelle mit Preisen.',
    'Manage list': 'Liste verwalten',
    "Mark cards for trade in the “Lists & Orbit” tab, put cards on your wishlist or import a friend's list – then you'll see here what fits together.": 'Markiere im Reiter „Listen & Orbit“ Karten zum Tauschen, setz Karten auf die Wunschliste oder importiere die Liste eines Freundes – dann siehst du hier, was zusammenpasst.',
    'Marked as built – these cards now count as in use.': 'Als gebaut markiert – diese Karten zählen jetzt als verbraucht.',
    'Market · foil': 'Market · Foil',
    'Marketplaces': 'Marktplätze',
    'Matches & confirmations': 'Treffer & Bestätigungen',
    'Me': 'Ich',
    'Memory of the enabled sets in this group': 'Arbeitsspeicher der eingeschalteten Sets dieser Gruppe',
    'Merge lists': 'Listen zusammenführen',
    'Merge with': 'Zusammenführen mit',
    'Merge with the pack before (e.g. after “New pack” by mistake)': 'Mit dem Pack davor zusammenlegen (z. B. nach „Neues Pack“ aus Versehen)',
    'Message to Bent°Corner (optional)': 'Nachricht an Bent°Corner (optional)',
    'Messages from the Bent°Corner team (news, questions about your contributions)': 'Nachrichten vom Bent°Corner-Team (Neuigkeiten, Rückfragen zu deinen Beiträgen)',
    'Messages from the team': 'Nachrichten vom Team',
    "Messages from the team can't be answered. Turn off: Settings → Friends & privacy.": 'Nachrichten vom Team kann man nicht beantworten. Abschalten: Einstellungen → Freunde & Privatsphäre.',
    'Mine': 'Meine',
    'Minimum matches': 'Mindest-Treffer',
    'Minimum matches: how many image features have to match. Confirmations: how many times in a row the same card has to be recognized. Higher = fewer mistakes, but slower.': 'Mindest-Treffer: wie viele Bildmerkmale übereinstimmen müssen. Bestätigungen: wie oft hintereinander dieselbe Karte erkannt werden muss. Höher = weniger Fehler, aber langsamer.',
    'Mirror': 'Spiegeln',
    'Mirror: paint left and right the same': 'Spiegeln: links und rechts gleich malen',
    'Mirror: paint top and bottom the same': 'Spiegeln: oben und unten gleich malen',
    'Missing cards of my decks count as wishes (when trading)': 'Fehlende Karten meiner Decks zählen als Wünsche (beim Tauschen)',
    'Remove automatically when scanning': 'Beim Scannen automatisch entfernen',
    'Missing cards of the set (exactly these prints) onto a wish or own list': 'Fehlende Karten des Sets (genau diese Drucke) auf eine Wunsch- oder eigene Liste',
    'Missing from collection': 'Fehlt in der Sammlung',
    'Missing to wishlist': 'Fehlende auf die Wunschliste',
    'Missing – owned by: ': 'Fehlt – hat: ',
    'Missing → wishlist': 'Fehlende → Wunschliste',
    'Money (+ you pay, − you get)': 'Geld (+ du zahlst, − du bekommst)',
    'Money in the trade': 'Geld zum Tausch',
    'Money in the trade: + you pay extra, − you get money': 'Geldbetrag zum Tausch: + du zahlst drauf, − du bekommst Geld',
    "Money in the trade: + you pay extra, − you get money. It's printed on the ticket.": 'Geld zum Tausch: + du zahlst drauf, − du bekommst Geld. Steht mit auf dem Ticket.',
    'More games': 'Weitere Spiele',
    'More coming soon': 'Weitere folgen bald',
    'More info (rulings, all printings, IDs …) is loaded from Scryfall – offline only the card database data.': 'Weitere Infos (Rulings, alle Drucke, IDs …) werden von Scryfall geladen – offline nur die Daten aus der Kartendatenbank.',
    'More info, e.g. giveaway at 50 followers.\nEmpty = not shown on stream.': 'Weitere Infos, z. B. Giveaway ab 50 Followern.\nLeer = wird im Stream nicht angezeigt.',
    'More info, e.g. sets or “giveaway at 50 followers”.\nEmpty = not shown in the stream.': 'Weitere Infos, z. B. Sets oder „Giveaway ab 50 Followern“.\nLeer = wird im Stream nicht angezeigt.',
    'More options (Import/Export) …': 'Weitere Möglichkeiten (Import/Export) …',
    'More settings  →': 'Weitere Einstellungen  →',
    'More statistics →': 'Mehr Statistik →',
    'More …': 'Mehr …',
    'More: commander, sideboard, maybeboard, this exact print': 'Mehr: Commander, Sideboard, Maybeboard, genau dieser Druck',
    'Most expensive missing cards': 'Teuerste fehlende Karten',
    'Most valuable card': 'Wertvollste Karte',
    'Most valuable cards': 'Wertvollste Karten',
    'Most valuable trade cards': 'Wertvollste Tauschkarten',
    'Mouse wheel scrolls sideways · 1–9 picks · Enter = the marked one · Esc = skip': 'Mausrad blättert seitwärts · 1–9 wählt · Enter = der markierte · Esc = überspringen',
    'Letter = jump to the set · number (005, LOB-005, FDN 123) = straight there': 'Buchstabe = zum Set springen · Nummer (005, LOB-005, FDN 123) = direkt dorthin',
    'Move all data to another place. The program restarts for this.': 'Alle Daten an einen anderen Ort verschieben. Das Programm startet dafür neu.',
    'Move data folder': 'Datenordner verschieben',
    'Move list': 'Liste verschieben',
    'Move to': 'Verschieben nach',
    'Move to folder': 'In Ordner verschieben',
    'Move: ': 'Verschieben: ',
    'Move: mouse · A/D · ←/→    Shoot: click · space · W · ↑': 'Bewegen: Maus · A/D · ←/→    Schießen: Klick · Leertaste · W · ↑',
    'Moving to another PC': 'Umziehen auf einen anderen PC',
    'Moxfield, Archidekt, text …': 'Moxfield, Archidekt, Text …',
    'My collection': 'Meine Sammlung',
    'My currency': 'Meine Währung',
    'My decks': 'Meine Decks',
    'My lineup': 'Mein Lineup',
    'My lists: on a list – click: go to the section': 'Meine Listen: steht auf einer Liste – Klick: zum Abschnitt',
    'My lists: wish, trade and own lists of this card': 'Meine Listen: Wunsch-, Tausch- und eigene Listen dieser Karte',
    'My main shop': 'Mein Haupt-Shop',
    'NEW BEST': 'NEUER BESTWERT',
    'NOT BUILT': 'NICHT GEBAUT',
    'Name coming …': 'Name kommt gleich …',
    'Name of the list:': 'Name der Liste:',
    'Name of the new folder': 'Name des neuen Ordners',
    'Name of the new list': 'Name der neuen Liste',
    'Name or nickname': 'Name oder Spitzname',
    'Near combos – exactly one card missing': 'Fast-Kombos – es fehlt genau eine Karte',
    "Needed for: library “All cards”, search and advanced search, deck building, print matching. Comes with the game's data (Scryfall, about 110 MB) – with all languages.": 'Braucht man für: Bibliothek „Alle Karten“, Suche und erweiterte Suche, Deckbau, Druck-Zuordnung. Kommt mit den Daten des Spiels (Scryfall, ca. 110 MB) – mit allen Sprachen.',
    'New binder': 'Neuer Binder',
    'New binder …': 'Neuer Binder …',
    'New cards come in like this – click the abbreviation in the scan list (or press Z) to cycle.': 'So kommen neue Karten herein – in der Scan-Liste per Klick auf das Kürzel (oder Taste Z) durchschalten.',
    'New deck': 'Neues Deck',
    'New folder': 'Neuer Ordner',
    'New folder for friends': 'Neuer Ordner für Freunde',
    'New folder …': 'Neuer Ordner …',
    'New list': 'Neue Liste',
    'New name': 'Neuer Name',
    'New name:': 'Neuer Name:',
    'New own list': 'Neue eigene Liste',
    'New own list …': 'Neue eigene Liste …',
    'New place for your data': 'Neuer Ort für deine Daten',
    'New log': 'Neues Log',
    'New log …': 'Neues Log …',
    'New trade list': 'Neue Tauschliste',
    'New wishlist': 'Neue Wunschliste',
    'New wishlist “Missing: …”': 'Neue Wunschliste „Fehlt: …“',
    'Newest cards first – search above or open the advanced search.': 'Die neuesten Karten zuerst – oben suchen oder die erweiterte Suche öffnen.',
    'Next': 'Weiter',
    'Next pages (→) – at the end an empty spread is added': 'Weiterblättern (→) – am Ende kommt eine leere Doppelseite dazu',
    'Next to the program (portable, e.g. for a USB stick)': 'Neben dem Programm (portabel, z. B. für einen USB-Stick)',
    'No': 'Nein',
    'No additional rulings for this card': 'Keine zusätzlichen Rulings zu dieser Karte',
    'No alt-arts yet – the first ones will come from artists via the Scan Studio.': 'Noch keine Alt-Arts – die ersten kommen über das Scan-Studio von Künstlern.',
    'No alternate prints in this set.': 'Keine Alternativdrucke in diesem Set.',
    'No camera found. Plug in a webcam – or use your phone with a webcam app: Windows then sees it like a normal camera. Then press ↻.': 'Keine Kamera gefunden. Steck eine Webcam an – oder nimm dein Handy mit einer Webcam-App: Windows sieht es dann wie eine normale Kamera. Danach ↻ drücken.',
    'No camera image – is the camera on?': 'Kein Kamerabild – Kamera an?',
    'No camera selected': 'Keine Kamera gewählt',
    'No card database – load it first (Settings → Card data).': 'Keine Kartendatenbank – erst laden (Einstellungen → Kartendaten).',
    'No card found – get the whole card in view, dark background.': 'Keine Karte gefunden – Karte ganz ins Bild, dunkle Unterlage.',
    'No card outline found – the image is used as it is.': 'Keinen Kartenumriss gefunden – das Bild wird so genommen, wie es ist.',
    'No cards in the collection yet. Scanned cards are added automatically; under “All cards” you can also add cards by hand.': 'Noch keine Karten in der Sammlung. Gescannte Karten kommen automatisch hinein; unter „Alle Karten“ kann man auch von Hand hinzufügen.',
    'No cards that create tokens.': 'Keine Karten, die Tokens erzeugen.',
    'No cards yet': 'Noch keine Karten',
    'No complete combo in the deck.': 'Keine Kombo komplett im Deck.',
    'No data yet': 'Noch keine Daten',
    'No data yet – this needs cards with price history.': 'Noch keine Daten – dafür braucht es Karten mit Preisverlauf.',
    'No decks yet. Build one yourself, get one suggested from your collection – or bring a decklist from Moxfield, Archidekt & co.': 'Noch keine Decks. Bau eins selbst, lass dir eins aus deiner Sammlung vorschlagen – oder hol eine Deckliste von Moxfield, Archidekt & Co.',
    'No downloaded sets found.': 'Keine heruntergeladenen Sets gefunden.',
    'No extra info (offline?)': 'Keine Zusatzinfos (offline?)',
    'No folder': 'Ohne Ordner',
    'No font files found (.ttf/.otf, also inside .zip).': 'Keine Schriftdateien gefunden (.ttf/.otf, auch in .zip).',
    'No friends via the server yet.': 'Noch keine Freunde über den Server.',
    'No friends yet – add them by ID in your profile first.': 'Noch keine Freunde – erst im Profil über die ID hinzufügen.',
    'No friends yet – have them send you a file (Export on their side) and load it with “Import …”.': 'Noch keine Freunde – lass dir eine Datei schicken (Exportieren bei ihm/ihr) und lade sie mit „Importieren …“.',
    "No friends yet – tap + above and enter a friend's ID.": 'Noch keine Freunde – oben auf + tippen und die ID eines Freundes eingeben.',
    'No friends yet. Add someone by their ID – or import their trade file in the Trade tab.': 'Noch keine Freunde. Füge jemanden über seine ID hinzu – oder importiere seine Tausch-Datei im Reiter Tausch.',
    "No graphics driver found – the interface is drawn in software. With your graphics card's driver Bent°Corner runs more smoothly.": 'Kein Grafiktreiber gefunden – die Oberfläche zeichnet in Software. Mit dem Treiber deiner Grafikkarte läuft Bent°Corner flüssiger.',
    'No history for this finish': 'Kein Verlauf für diese Ausführung',
    'No legendary creatures in your collection – no commander, no suggestion.': 'Keine legendären Kreaturen in deiner Sammlung – ohne Commander kein Vorschlag.',
    'No longer marked as built – the cards are free again.': 'Nicht mehr als gebaut markiert – die Karten sind wieder frei.',
    'No matching commander found.': 'Kein passender Commander gefunden.',
    'No money': 'Kein Geld',
    "No price alerts yet. Tip: click the bell in a card's detail view – or on any card in a list.": 'Noch keine Preisalarme. Tipp: in der Detailansicht einer Karte auf die Glocke klicken – oder in einer Liste an jeder Karte.',
    'No price history for this card yet – it builds up with the daily prices from Cardmarket.': 'Noch kein Preisverlauf für diese Karte – er entsteht mit den täglichen Preisen von Cardmarket.',
    'No price history yet. Load once: about 47 MB from MTGJSON (last 90 days), then about 4 MB daily.': 'Noch kein Preisverlauf. Einmal laden: ca. 47 MB von MTGJSON (letzte 90 Tage), danach täglich ca. 4 MB.',
    'No print matches.': 'Kein Druck passt.',
    'No printing with an image found': 'Kein Druck mit Bild gefunden',
    'No log with cards yet.': 'Noch kein Log mit Karten.',
    'No logs yet': 'Noch keine Logs',
    'No logs yet. A log starts by itself as soon as you scan boosters – with packs, value and balance.': 'Noch keine Logs. Ein Log entsteht von selbst, sobald du Booster scannst – mit Packs, Wert und Bilanz.',
    'No sets downloaded yet.': 'Noch keine Sets heruntergeladen.',
    'No trade offers yet. In a trade with a friend: check cards → “Share as ticket”. A ticket from someone else: Import friend … (choose the image) or New log → Trade ticket.': 'Noch keine Tauschangebote. Im Tausch mit einem Freund: Karten anhaken → „Als Ticket teilen“. Ein Ticket von jemand anderem: Freund importieren … (Bild wählen) oder Neues Log → Tauschticket.',
    'No upgrades found – your collection has nothing that makes this deck better.': 'Keine Upgrades gefunden – deine Sammlung hat nichts, was dieses Deck besser macht.',
    'No, thanks': 'Nein, danke',
    'Not (or no longer) in your collection – skipped:': 'Nicht (mehr) in deiner Sammlung – wird übersprungen:',
    'Not English': 'Nicht Englisch',
    'Not downloaded yet – click to download': 'Noch nicht geladen – Klick zum Herunterladen',
    'Not downloaded yet. Without the database everything works as before (search via Scryfall).': 'Noch nicht heruntergeladen. Ohne Datenbank funktioniert alles wie bisher (Suche über Scryfall).',
    'Not enough data for a chart': 'Zu wenig Daten für einen Verlauf',
    'Not enough for a full deck yet – the draft will be incomplete.': 'Reicht noch nicht für ein ganzes Deck – der Entwurf bleibt unvollständig.',
    'Not for now': 'Nein, erstmal nicht',
    "Not found – won't be imported:": 'Nicht gefunden – wird nicht übernommen:',
    'Not found: ': 'Nicht gefunden: ',
    'Not in the collection yet.': 'Noch nicht in der Sammlung.',
    'Not in the loaded sets – Enter searches Scryfall.': 'Nicht in den geladenen Sets – Enter sucht auf Scryfall.',
    'Not in the loaded sets – Enter searches all sets.': 'Nicht in den geladenen Sets – Enter sucht in allen Sets.',
    'Not in this binder': 'Nicht in diesem Binder',
    'Not needed for scanning – SCAN° recognizes all cards. Sets you already loaded stay here.': 'Zum Scannen nicht nötig – SCAN° erkennt alle Karten. Schon geladene Sets bleiben hier.',
    'Not now': 'Nicht jetzt',
    'Not set up yet.': 'Noch nicht eingerichtet.',
    'Note': 'Notiz',
    'Note …': 'Notiz …',
    'Note, folder, report, remove': 'Notiz, Ordner, Melden, Entfernen',
    'Note, folder, report, remove – or drag onto a folder': 'Notiz, Ordner, Melden, Entfernen – oder auf einen Ordner ziehen',
    'Nothing collected yet.': 'Noch nichts gesammelt.',
    'Nothing else – no ID, no name, no cards, no times.': 'Sonst nichts – keine ID, kein Name, keine Karten, keine Zeiten.',
    'Nothing found in all sets either.': 'Auch in allen Sets nichts gefunden.',
    'Nothing found on Scryfall either.': 'Auch auf Scryfall nichts gefunden.',
    'Nothing found – change the search or filters.': 'Nichts gefunden – Suche oder Filter ändern.',
    'Nothing found.': 'Nichts gefunden.',
    'Nothing here yet.': 'Noch nichts da.',
    'Nothing in your collection yet – “All cards” shows everything.': 'In deiner Sammlung ist noch nichts dafür – „Alle Karten“ zeigt alles.',
    'Nothing matches right now.': 'Gerade passt nichts zusammen.',
    'Nothing posted yet – your friends only see your lists after that.': 'Noch nichts ausgelegt – deine Freunde sehen deine Listen erst danach.',
    'Nothing to redo': 'Nichts mehr zu wiederholen',
    'Nothing to trade yet': 'Noch nichts zum Tauschen',
    'Nothing to undo': 'Nichts mehr rückgängig zu machen',
    'Nothing uploaded yet.': 'Noch nichts hochgeladen.',
    'Now': 'Jetzt',
    'Number': 'Nummer',
    'OR': 'ODER',
    'OR – in one of them': 'ODER – in einem davon',
    'OWN LISTS': 'EIGENE LISTEN',
    'Off (default): everything in shades of gray. On: card names everywhere – library, deck builder, detail view – appear in the color of their rarity (common, uncommon, rare, mythic). Set the colors themselves in Appearance.': 'Aus (Standard): alles in Grautönen. An: Kartennamen erscheinen überall – Bibliothek, Deckbau, Detailansicht – in der Farbe ihrer Seltenheit (Common, Uncommon, Rare, Mythic). Die Farben selbst stellst du im Erscheinungsbild ein.',
    'Off. Checked: load the last 90 days, then add each day.': 'Aus. Angehakt: Verlauf der letzten 90 Tage laden, danach täglich ergänzen.',
    'Off: Bent°Corner only tells you, and downloads when you click – handy when nothing should slow your connection (e.g. while gaming online).': 'Aus: Bent°Corner sagt nur Bescheid, geladen wird erst auf deinen Klick – praktisch, wenn gerade nichts die Leitung bremsen soll (z. B. beim Online-Spielen).',
    'Offer one copy of this printing for trade': 'Ein Exemplar dieses Drucks zum Tausch anbieten',
    'Offline profile – nobody but you can see it.': 'Offline-Profil – niemand außer dir sieht es.',
    "Offline – combos and tournament data appear once there's an internet connection.": 'Offline – Kombos und Turnierdaten erscheinen, sobald eine Internetverbindung besteht.',
    'On': 'An',
    'On = this copy is that edition (e.g. 1st Edition stamp)': 'An = dieses Exemplar ist die Edition (z. B. 1st-Edition-Stempel)',
    "On top of that, Bent°Corner puts a copy into the data folder under data/backups/auto on start (at most every 6 hours) – the last 7 are kept. That protects against crashes, not against a broken drive: that's what the backup above is for.": 'Zusätzlich legt Bent°Corner beim Start (höchstens alle 6 Stunden) eine Kopie im Datenordner unter data/backups/auto ab – die letzten 7 bleiben. Das schützt vor Abstürzen, nicht vor einer kaputten Festplatte: dafür ist die Sicherung oben.',
    'Once a week Bent°Corner could send a small packet without any identifier – no ID, no name, no cards. Oliver only sees totals from it: which games are collected and how often tickets are used. Voluntary, changeable any time under Settings → Friends & privacy.': 'Einmal pro Woche könnte Bent°Corner ein kleines Päckchen ohne jede Kennung schicken – keine ID, kein Name, keine Karten. Daraus sieht Oliver nur Summen: welche Spiele gesammelt werden und wie oft Tickets benutzt werden. Freiwillig, jederzeit unter Einstellungen → Freunde & Privatsphäre umstellbar.',
    'Once a week Bent°Corner sends a few numbers: which games and which parts of the app you use – not what you do with them. No cards, no name, no ID. That shows me what is really used, so I can plan updates for exactly that. So you help decide what gets better next.': 'Einmal pro Woche schickt Bent°Corner ein paar Zahlen: welche Spiele und welche Bereiche du nutzt – nicht, was du damit machst. Keine Karten, kein Name, keine ID. So sehe ich, was wirklich genutzt wird, und kann Updates genau dafür planen. Du bestimmst also mit, was als Nächstes besser wird.',
    'One card per line, optionally with a count (“2 Sol Ring”). Or load a file.': 'Eine Karte pro Zeile, optional mit Anzahl („2 Sol Ring“). Oder eine Datei laden.',
    'One copy per collector number counts. Related sets are grouped (▸ expand).': 'Ein Exemplar pro Kartennummer zählt. Zusammengehörige Sets sind gebündelt (▸ aufklappen).',
    'One deck on each side – switch at the top. Bright: only in this deck.': 'Links und rechts je ein Deck – oben umschalten. Hell: nur in diesem Deck.',
    'One deck: a big image with cover card, curve, roles and combos. Several decks: your lineup side by side. You write the message yourself in the chat.': 'Ein Deck: großes Bild mit Titelkarte, Kurve, Rollen und Kombos. Mehrere Decks: dein Lineup nebeneinander. Den Text dazu schreibst du selbst in den Chat.',
    "One download from MTGJSON (~4 MB) with today's prices of all cards: Cardmarket trend (€) and TCGplayer market ($).\nUpdates sets, collection, library and – if enabled – the price history.": 'Ein Download von MTGJSON (~4 MB) mit den heutigen Preisen aller Karten: Cardmarket-Trend (€) und TCGplayer-Market ($).\nAktualisiert Sets, Sammlung, Bibliothek und – falls an – den Preisverlauf.',
    'One folder up': 'Einen Ordner höher',
    'One less': 'Eins weniger',
    'One less in the deck': 'Eins weniger im Deck',
    'One less, maybeboard, move, remove from deck': 'Eins weniger, Maybeboard, verschieben, aus dem Deck nehmen',
    'One more': 'Eins mehr',
    'One of these cards is pinned to a specific print.': 'Eine dieser Karten ist auf einen bestimmten Druck angepinnt.',
    'One log in detail': 'Ein Log im Detail',
    'One tile per card name – all sets are listed below it, the detail view shows your own printings': 'Eine Kachel pro Kartenname – darunter stehen alle Sets, die eigenen Drucke zeigt die Detailansicht',
    'Online requests (Scryfall, TCGdex, EDHREC, Commander Spellbook …) only contain the cards or decks you look up – no personal data. There is no tracking.': 'Online-Abfragen (Scryfall, TCGdex, EDHREC, Commander Spellbook …) enthalten nur die gesuchten Karten bzw. Decks – keine persönlichen Daten. Tracking gibt es nicht.',
    "Only cards matching the commander's color identity": 'Nur Karten, die zur Farbidentität des Commanders passen',
    'Only cards that are not in the collection yet (e.g. with a set filter)': 'Nur Karten, die noch nicht in der Sammlung sind (z. B. mit Set-Filter)',
    'Only cards you own (in your printing)': 'Nur Karten, die du besitzt (in deinem Druck)',
    'Only in the built program (.exe) – during development the data sits next to the scripts.': 'Nur im fertigen Programm (.exe) – beim Entwickeln liegen die Daten neben den Skripten.',
    'Only in this deck': 'Nur in diesem Deck',
    'Only possible in the built program (.exe).': 'Nur im fertigen Programm (.exe) möglich.',
    'Only show the cards that are also in built decks – each row says which one': 'Nur die Karten zeigen, die auch in gebauten Decks stecken – an jeder Zeile steht, in welchem',
    'Only types that count as packs (setting in “Pack types …”), no tags': 'Nur Typen, die als Pack zählen (Einstellung in „Pack-Typen …“), keine Tags',
    'Only types that count as packs (the line at the top), no tags': 'Nur Typen, die als Pack zählen (Zeile oben), keine Tags',
    'Counts as pack:': 'Zählt als Pack:',
    'Only unpinned ones': 'Nur nicht angepinnte',
    "Only what you share with friends: shared lists, your library (if you share it) and shared binders – encrypted, only your friends can read it. It stays for 6 months after you last shared it (while you use the app, it re-shares regularly); if you take something back, it's gone at once. This is not a backup: logs, decks, private lists and settings are never there.": 'Nur was du mit Freunden teilst: geteilte Listen, deine Bibliothek (wenn du sie teilst) und geteilte Binder – verschlüsselt, lesen können es nur deine Freunde. Es bleibt 6 Monate nach dem letzten Teilen (solange du die App nutzt, teilt sie regelmäßig neu); nimmst du etwas zurück, ist es sofort weg. Das ist kein Backup: Logs, Decks, private Listen und Einstellungen liegen nie dort.',
    "Only what you share with friends: shared lists, your library (if you share it) and shared binders – encrypted, only your friends can read it. It stays for 6 months after you last shared it (while you use the app, it re-shares regularly); if you take something back, it's gone at once.": 'Nur was du mit Freunden teilst: geteilte Listen, deine Bibliothek (wenn du sie teilst) und geteilte Binder – verschlüsselt, lesen können es nur deine Freunde. Es bleibt 6 Monate nach dem letzten Teilen (solange du die App nutzt, teilt sie regelmäßig neu); nimmst du etwas zurück, ist es sofort weg.',
    'Open': 'Öffnen',
    'Open Bent°Corner': 'Bent°Corner öffnen',
    'Open data folder': 'Datenordner öffnen',
    'Open folder in Explorer': 'Ordner im Explorer öffnen',
    'Open in ': 'In ',
    'Open in editor': 'Im Editor öffnen',
    'Open library  (B)': 'Bibliothek öffnen  (B)',
    'Open now': 'Jetzt öffnen',
    'Open the folder with the crops': 'Ordner mit den Ausschnitten öffnen',
    'Open this game': 'Dieses Spiel öffnen',
    'Open your lists next to the library': 'Deine Listen neben der Bibliothek öffnen',
    'Opening boosters': 'Booster öffnen',
    'Opening camera …': 'Kamera wird geöffnet …',
    'Opens buymeacoffee.com/oliverschunn in the browser': 'Öffnet buymeacoffee.com/oliverschunn im Browser',
    "Opens the camera driver's settings dialog (all of the manufacturer's controls).": 'Öffnet den Einstellungsdialog des Kameratreibers (alle Regler des Herstellers).',
    'Or by cable: tap the USB notification → “USB tethering”, then scan again.': 'Oder per Kabel: USB-Meldung antippen → „USB-Tethering“, dann neu scannen.',
    'Or pick your own commander:': 'Oder eigenen Commander wählen:',
    'Other folder …': 'Anderer Ordner …',
    'Other marketplaces': 'Weitere Marktplätze',
    'Overlay side': 'Overlay-Seite',
    'Overlay size': 'Overlay-Größe',
    'Oversized': 'Übergroß',
    'Overwrite?': 'Überschreiben?',
    'Own lists': 'Eigene Listen',
    'Owned > 4×': 'Besitz > 4×',
    'P, click or space – continue': 'P, Klick oder Leertaste – weiter',
    'PAUSED': 'PAUSE',
    'Pack by pack': 'Pack für Pack',
    'Pack by pack – and how it compares to your average.': 'Pack für Pack – und wie sie sich zu deinem Schnitt verhält.',
    'Pack opening': 'Pack-Opening',
    'Pack type': 'Pack-Typ',
    'Pack type of all packs in this log (single packs: right-click in the list)': 'Pack-Typ aller Packs dieses Logs (einzelne Packs: Rechtsklick in der Liste)',
    'Pack types': 'Pack-Typen',
    'Pack value': 'Packwert',
    'Pack values': 'Pack-Werte',
    'Packs planned': 'Packs geplant',
    'Page change': 'Seitenwechsel',
    'Pages': 'Seiten',
    'Paid': 'Bezahlt',
    'Paid per pack: ': 'Einsatz pro Pack: ',
    'Paint card back': 'Rückseite malen',
    'Paste a link to a public deck list': 'Link zu einer öffentlichen Deckliste einfügen',
    "Paste a list, one card per line – e.g. from Moxfield, Archidekt or Arena:\n\nCommander\n1 Atraxa, Praetors' Voice\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n30 Forest": "Liste einfügen, eine Karte pro Zeile – z. B. aus Moxfield, Archidekt oder Arena:\n\nCommander\n1 Atraxa, Praetors' Voice\n\nDeck\n1 Sol Ring\n1 Arcane Signet\n30 Forest",
    'Patch history': 'Patch-Historie',
    'Pause scanning (Space)': 'Scannen pausieren (Leertaste)',
    'Pause – continues from here later': 'Anhalten – lädt später ab hier weiter',
    'Pen': 'Stift',
    'Per friend: what you could get (your wants) and what they want from you.': 'Je Freund: was du von ihm bekommen könntest (deine Wünsche) und was er von dir möchte.',
    'Performance': 'Leistung',
    'Permanently delete this log with all packs?': 'Dieses Log mit allen Packs endgültig löschen?',
    'Phone as camera': 'Handy als Kamera',
    'Phone camera could not start: ': 'Handy-Kamera ließ sich nicht starten: ',
    'Phone not getting through?': 'Handy kommt nicht an?',
    'Phone not getting through? Some Wi-Fi networks keep devices apart. A cable always works: plug the phone into the PC, tap the USB notification → “USB tethering” (iPhone: “Personal Hotspot”, needs the “Apple Devices” app). The QR code switches over – scan again. Turn tethering off afterwards, otherwise the PC may use the phone for internet. Also: Android browsers need the “Nearby devices” permission; disconnect a VPN on the PC briefly.': 'Handy kommt nicht an? Manche WLANs lassen Geräte nicht zueinander. Per Kabel geht es immer: Handy an den PC, die USB-Meldung antippen → „USB-Tethering“ (iPhone: „Persönlicher Hotspot“, braucht die App „Apple Geräte“). Der QR-Code stellt sich um – neu scannen. Danach Tethering wieder aus, sonst geht der PC womöglich übers Handy ins Internet. Außerdem: Android-Browser brauchen die Berechtigung „Geräte in der Nähe“; ein VPN am PC kurz trennen.',
    'Phrase, e.g. draw a card': 'Phrase, z. B. draw a card',
    'Pick a color – then click the canvas (also: right mouse button)': 'Farbe aufnehmen – dann auf die Leinwand klicken (auch: rechte Maustaste)',
    'Pick a font there, click “Download family” and add the ZIP file here. All Google Fonts are free to use.': 'Dort eine Schrift auswählen, „Download family“ klicken und die ZIP-Datei hier hinzufügen. Alle Google Fonts sind frei nutzbar.',
    'Pick a log on the left – then you can edit it, view its packs and correct cards here.': 'Wähle links ein Log – hier kannst du es dann bearbeiten, seine Packs ansehen und Karten korrigieren.',
    'Pick at least one commander.': 'Wähle mindestens einen Commander.',
    'Pick at least one game.': 'Wähle mindestens ein Spiel.',
    'Pick the kind of deck above – Bent°Corner then finds the five best candidates from your collection. Commander suggestions use EDHREC (online), otherwise an estimate.': 'Wähle oben die Art des Decks – Bent°Corner sucht dann die fünf besten Kandidaten aus deiner Sammlung. Commander-Vorschläge nutzen EDHREC (online), sonst eine Schätzung.',
    'Pin: this card stays – the next one you click opens next to it': 'Anpinnen: diese Karte bleibt stehen – die nächste angeklickte öffnet sich daneben',
    'Pinned: exactly this version – click: choose another printing or add a version': 'Angepinnt: genau diese Version – Klick: anderen Druck wählen oder weitere Version',
    'Planned packs': 'Geplante Packs',
    'Platform': 'Plattform',
    'Playable in': 'Spielbar in',
    'Please choose the whole collection or at least one list.': 'Bitte die ganze Sammlung oder mindestens eine Liste wählen.',
    'Please pick a log on the left first.': 'Bitte zuerst links ein Log wählen.',
    'Popular on EDHREC – matching the deck. Search above or open the advanced search.': 'Beliebt auf EDHREC – passend zum Deck. Oben suchen oder die erweiterte Suche öffnen.',
    'Post': 'Auslegen',
    'Post again': 'Neu auslegen',
    'Post for friends': 'Für Freunde auslegen',
    'Preparing recognition …': 'Erkennung wird vorbereitet …',
    'Presets': 'Vorlagen',
    'Preview': 'Vorschau',
    'Previous pages (←)': 'Zurückblättern (←)',
    'Price': 'Preis',
    'Price alert': 'Preisalarm',
    'Price alert for the list …': 'Preisalarm für die Liste …',
    'Price alert for the whole list': 'Preisalarm für die ganze Liste',
    'Price alert for the whole list – click: change': 'Preisalarm für die ganze Liste – Klick: ändern',
    'Price alert for this card': 'Preisalarm für diese Karte',
    'Price alert for this card (Lists & Orbit)': 'Preisalarm für diese Karte (Listen & Orbit)',
    'Price alert set – click: change (Lists & Orbit)': 'Preisalarm gesetzt – Klick: ändern (Listen & Orbit)',
    'Price alert – trade card': 'Preisalarm – Tauschkarte',
    'Price alert: ': 'Preisalarm: ',
    'Price alerts': 'Preisalarme',
    'Price alerts show all games': 'Preisalarme zeigen alle Spiele',
    'Price alerts …': 'Preisalarme …',
    'Price history': 'Preisverlauf',
    'Price history (today)': 'Preisverlauf (heute)',
    'Price type': 'Preisart',
    'Prices': 'Preise',
    'Prices (all cards)': 'Preise (alle Karten)',
    "Prices are always Near Mint prices – the condition doesn't change them.": 'Preise sind immer Near-Mint-Preise – der Zustand ändert sie nicht.',
    'Prices: Cardmarket trend, no guarantee': 'Preise: Cardmarket-Trend, ohne Gewähr',
    'Printing not in your library': 'Druck nicht in deiner Bibliothek',
    'Printing not in your library – shown in red in the list.': 'Druck nicht in deiner Bibliothek – steht rot in der Liste.',
    'Printings': 'Drucke',
    'Privacy': 'Datenschutz',
    'Private – click: share with friends': 'Privat – Klick: mit Freunden teilen',
    'Produces mana': 'Erzeugt Mana',
    'Program window': 'Programmfenster',
    'Progress': 'Fortschritt',
    'Properties': 'Eigenschaften',
    'Put a card in view': 'Karte ins Bild legen',
    'Put all shown cards on a wish or own list': 'Alle gezeigten Karten auf eine Wunsch- oder eigene Liste legen',
    'Put exactly this printing on the list': 'Genau diesen Druck auf die Liste',
    'Quit': 'Beenden',
    'Rarities': 'Seltenheiten',
    'Rarities, languages and the biggest sets.': 'Seltenheiten, Sprachen und die größten Sets.',
    'Rarity': 'Seltenheit',
    'Rarity as the color of the card name': 'Seltenheit als Farbe des Kartennamens',
    'Read on this computer only, to set up the animations – nothing of it is sent anywhere.': 'Nur auf diesem Rechner gelesen, um die Animationen passend einzustellen – nichts davon wird gesendet.',
    "Read only – you can't reply. They are genuine only with the team's signature.": 'Nur lesen – antworten kann man nicht. Echt sind sie nur mit der Unterschrift des Teams.',
    'Read privacy policy': 'Datenschutz lesen',
    'Rearranging': 'Umsortieren',
    'Reason': 'Grund',
    'Recognition paused': 'Erkennung pausiert',
    'Recount': 'Neu zählen',
    'Rectangle': 'Rechteck',
    'Red': 'Rot',
    'Redeem: import in Bent°Corner': 'Einlösen: in Bent°Corner importieren',   # no tab name – survives renames
    'Redo (Ctrl+Y)': 'Wiederholen (Strg+Y)',
    'Redone': 'Wiederholt',
    'Refresh': 'Aktualisieren',
    'Related cards': 'Verwandte Karten',
    'Released': 'Erschienen',
    'Reload camera list': 'Kameraliste neu laden',
    'Reload completely': 'Komplett neu laden',
    'Reloads the list of all sets from Scryfall (about 1 s) so new sets show up in search.': 'Lädt die Liste aller Sets von Scryfall neu (ca. 1 s), damit neue Sets in der Suche auftauchen.',
    'Remind me again': 'Doch wieder erinnern',
    'Remove': 'Entfernen',
    'Remove capture': 'Aufnahme entfernen',
    'Remove card': 'Karte entfernen',
    'Remove card from the pack': 'Karte aus dem Pack entfernen',
    'Remove from collection': 'Aus der Sammlung entfernen',
    'Remove from deck': 'Aus dem Deck nehmen',
    'Remove from library': 'Aus Bibliothek entfernen',
    'Remove from list': 'Aus der Liste nehmen',
    'Remove from the list': 'Aus der Liste nehmen',
    'Remove given cards from my trade lists': 'Abgegebene Karten aus meinen Tauschlisten streichen',
    'Remove received cards from my wishlists': 'Erhaltene Karten von meinen Wunschlisten streichen',
    'Remove set': 'Set entfernen',
    'Remove sets': 'Sets entfernen',
    "Remove this log's cards from your collection? The log itself stays.": 'Die Karten dieses Logs aus deiner Sammlung nehmen? Das Log selbst bleibt.',
    'Remove …': 'Entfernen …',
    'Rename': 'Umbenennen',
    'Rename binder': 'Binder umbenennen',
    'Rename folder': 'Ordner umbenennen',
    'Rename list': 'Liste umbenennen',
    'Rename or delete folder': 'Ordner umbenennen oder löschen',
    'Rename …': 'Umbenennen …',
    'Replace': 'Austauschen',
    'Replace their card back with the default everywhere': 'Seine Kartenrückseite überall durch die Standardrückseite ersetzen',
    'Report': 'Melden',
    'Report something illegal or offensive to Bent°Corner': 'Etwas Rechtswidriges oder Anstößiges an Bent°Corner melden',
    'Report …': 'Melden …',
    'Reprint': 'Nachdruck',
    'Request sent': 'Anfrage gesendet',
    "Request sent – once your friend accepts, you'll exchange lists.": 'Anfrage geschickt – sobald dein Freund annimmt, tauscht ihr eure Listen.',
    'Requests': 'Anfragen',
    'Required – no proxies': 'Pflicht – keine Proxies',
    'Reset': 'Zurücksetzen',
    'Reset colors': 'Farben zurücksetzen',
    'Reset fonts, size, corners and colors to the defaults?': 'Schriften, Größe, Ecken und Farben auf den Standard zurücksetzen?',
    'Reset link, list and name': 'Link, Liste und Name zurücksetzen',
    'Reset section': 'Abschnitt zurücksetzen',
    'Resolution': 'Auflösung',
    'Restart': 'Neu starten',
    'Restart & apply': 'Neu starten & übernehmen',
    'Restart now': 'Jetzt neu starten',
    'Restore': 'Wiederherstellen',
    "Restore a backup on the new PC (Settings → Backup) – then everything is back, including your ID and your friends. Two PCs at the same time with the same backup doesn't work: both would have the same ID and overwrite each other's shared lists. If your data folder is in a cloud folder you can use it on two PCs – but only one at a time, never open on both at once.": 'Eine Sicherung auf dem neuen PC einspielen (Einstellungen → Sicherung) – dann ist alles wieder da, auch deine ID und deine Freunde. Zwei PCs gleichzeitig mit derselben Sicherung geht nicht: Beide hätten dieselbe ID und würden sich die geteilten Listen gegenseitig überschreiben. Liegt dein Datenordner in einem Cloud-Ordner, kannst du ihn auf zwei PCs nutzen – aber nur abwechselnd, nie auf beiden gleichzeitig geöffnet.',
    'Restore backup': 'Sicherung einspielen',
    'Restore backup …': 'Sicherung einspielen …',
    'Restore defaults': 'Standard wiederherstellen',
    'Resume download': 'Weiter laden',
    'Resume scanning (Space)': 'Scannen fortsetzen (Leertaste)',
    'Retreat': 'Rückzug',
    'Reverse direction': 'Richtung umdrehen',
    'Roles': 'Rollen',
    'Rotate 180°': 'Um 180° drehen',
    'Rough (0 · 1–10 · 11–100 · 100+)': 'Grob (0 · 1–10 · 11–100 · 100+)',
    'Rough draft created – from your cards only. Fill gaps and fine-tune in the deck builder (⬆ Upgrades, ⇄ Alternatives).': 'Rohentwurf angelegt – nur aus deinen Karten. Fehlendes und Feinschliff im Deckbau (⬆ Upgrades, ⇄ Alternativen).',
    'Rulings, all printings, IDs and current prices are loaded and saved the first time you view a card (refreshed daily). Offline you see the last state.': 'Rulings, alle Drucke, IDs und aktuelle Preise werden beim ersten Anschauen einer Karte geladen und gespeichert (täglich aufgefrischt). Offline siehst du den letzten Stand.',
    'SENT REQUESTS': 'GESENDETE ANFRAGEN',
    'SYNC': 'ABGLEICH',
    'Same artwork in several sets and the collector line / set symbol is not readable – please choose. ★ = matches the camera image.': 'Gleiches Bild in mehreren Sets und Sammler-Zeile/Set-Symbol nicht eindeutig lesbar – bitte wählen. ★ = passt zum Kamerabild.',
    'Same set': 'Gleiches Set',
    'Save': 'Speichern',
    'Save as a new version, compare with another deck, put into a folder': 'Als neue Version speichern, mit einem anderen Deck vergleichen, in einen Ordner legen',
    'Save as text file …': 'Als Textdatei speichern …',
    'Save changes': 'Änderungen speichern',
    'Save changes  ●': 'Änderungen speichern  ●',
    'Save changes as a new version (original stays)': 'Änderungen als neue Version speichern (Original bleibt)',
    'Save image': 'Bild speichern',
    'Save price history (Cardmarket & TCGplayer)': 'Preisverlauf speichern (Cardmarket & TCGplayer)',
    'Save scan data': 'Scan-Daten speichern',
    'Save the deck changes (Ctrl+S)': 'Änderungen am Deck übernehmen (Strg+S)',
    'Save the log (logs & statistics)?': 'Log speichern (Logs & Statistik)?',
    'Save …': 'Speichern …',
    'Save, discard (back to the saved version) or keep editing?': 'Speichern, verwerfen (zurück zur gespeicherten Version) oder weiter bearbeiten?',
    'Saves everything and restarts with the new version': 'Speichert alles und startet mit der neuen Version neu',
    "Scale for your cards' condition – like Cardmarket (7 steps) or TCGplayer (5 steps). Converted roughly as usual; prices are always for Near Mint.": 'Skala für den Zustand deiner Karten – wie auf Cardmarket (7 Stufen) oder TCGplayer (5 Stufen). Umrechnung grob wie üblich; Preise gelten immer für Near Mint.',
    'Scan boosters': 'Booster scannen',
    'Scan cards': 'Karten scannen',
    'Total': 'Gesamt',
    'Sum': 'Summe',
    'Spent': 'Ausgaben',
    'Total spent': 'Ausgaben gesamt',
    'Collection value': 'Sammlungswert',
    'Capture now': 'Aufnehmen',
    'Scan studio: contribute missing cards, better images or alt-arts to the database – nothing goes into your collection': 'Scan-Studio: fehlende Karten, bessere Bilder oder Alt-Arts für die Datenbank beitragen – nichts kommt in deine Sammlung',
    'Next: front': 'Nächste: Vorderseite',
    'Next: back': 'Nächste: Rückseite',
    'Next: foil / other light': 'Nächste: Foil / anderes Licht',
    'Next: extra': 'Nächste: Extra',
    'Missing from the database': 'Fehlt in der Datenbank',
    'Better image': 'Besseres Bild',
    'Alt-art': 'Alt-Art',
    'waiting to upload': 'wartet aufs Hochladen',
    'uploading …': 'lädt hoch …',
    'received': 'angekommen',
    'checked': 'geprüft',
    'passed on – thank you!': 'weitergegeben – danke!',
    'not taken': 'nicht übernommen',
    'asking the artist': 'Künstler wird gefragt',
    'approved (scannable)': 'freigegeben (scanbar)',
    'artist said no': 'Künstler sagt nein',
    'upload failed': 'Fehler beim Hochladen',
    'Same as scanning': 'Wie beim Scannen',
    'Highest (up to 4K)': 'Höchste (bis 4K)',
    'Take the card out of its sleeve – sleeves reflect.': 'Karte aus der Hülle nehmen – Hüllen spiegeln.',
    "A matte, plain background that stands out from the card's border (grey almost always works); the card lies flat.": 'Matte, einfarbige Unterlage, die sich vom Kartenrand abhebt (grau passt fast immer); die Karte liegt flach.',
    'Two lamps from left and right at an angle (about 45°), no direct sunlight.': 'Zwei Lampen von links und rechts schräg (etwa 45°), keine direkte Sonne.',
    'Camera straight from above, the card fills a good half of the image.': 'Kamera gerade von oben, die Karte füllt gut die Hälfte des Bildes.',
    'Foil/holo: a second capture with the light turned (“foil / other light”).': 'Foil/Holo: eine zweite Aufnahme mit gedrehtem Licht („Foil / anderes Licht“).',
    'Even better: a scanner (600 dpi) or a sharp phone photo – just use “Load file”.': 'Noch besser: Scanner (600 dpi) oder ein scharfes Handyfoto – einfach über „Datei laden“.',
    'Capture': 'Aufnahme',
    'Front side': 'Vorne',
    'Back side': 'Hinten',
    'Foil light': 'Foil-Licht',
    'Extra': 'Extra',
    '✓ Saved: ': '✓ Gespeichert: ',
    '✓ Backed up: ': '✓ Gesichert: ',
    'This change no longer exists.': 'Diese Änderung gibt es nicht mehr.',
    'The card is no longer in your collection.': 'Die Karte ist nicht mehr in deiner Sammlung.',
    'Only {n} left in your collection.': 'Nur noch {n} in deiner Sammlung.',
    '{n} of them are marked for trading.': '{n} davon sind zum Tausch markiert.',
    "The card can't be brought back.": 'Die Karte lässt sich nicht zurückholen.',
    "Scan cards, collect them and open boosters live. Where should your data live? That's where Bent°Corner keeps your collection, logs, settings and card data.": 'Karten scannen, sammeln und Booster live öffnen. Wo sollen deine Daten liegen? Dort speichert Bent°Corner deine Sammlung, Logs, Einstellungen und die Kartendaten.',
    'Scan data – to make recognition better': 'Scan-Daten – damit die Erkennung besser wird',
    'Scan mode': 'Scan-Art',
    'Scan mode “All cards”: card database missing (Settings → Card data)': 'Scan-Art „Alle Karten“: Kartendatenbank fehlt (Einstellungen → Kartendaten)',
    'Scan mode: ': 'Scan-Art: ',
    "Scan packs or import your collection – then you'll see here what it's worth and what it's made of.": 'Scanne Packs oder importiere deine Sammlung – dann siehst du hier, was sie wert ist und woraus sie besteht.',
    'Scan paused': 'Scan pausiert',
    'Scan trade ticket': 'Tauschticket scannen',
    'Scan with camera': 'Mit Kamera scannen',
    'Scan with your phone': 'Mit dem Handy scannen',
    'Scan with your phone (same Wi-Fi). The first time the browser warns – “Advanced → proceed anyway”: the connection stays in your network.': 'Mit dem Handy scannen (gleiches WLAN). Beim ersten Mal warnt der Browser – „Erweitert → trotzdem öffnen“: die Verbindung bleibt in deinem Netz.',
    'Scanned card – one copy': 'Gescannte Karte – ein Exemplar',
    'Scanner image or phone photo – cropped the same way': 'Scanner-Bild oder Handyfoto – wird genauso zugeschnitten',
    'Search (name, set) …': 'Suchen (Name, Set) …',
    'Search a card in the deck …': 'Karte im Deck suchen …',
    'Search a commander, e.g. Atraxa': 'Commander suchen, z. B. Atraxa',
    'Search a tag and add it as a filter …': 'Tag suchen und als Filter hinzufügen …',
    'Search alerts …': 'Alarme durchsuchen …',
    'Search all sets (including ones not downloaded)': 'In allen Sets suchen (auch nicht heruntergeladene)',
    'Search and add a card (K)': 'Karte suchen und hinzufügen (K)',
    "Search and scanner know the cards in all languages (e.g. German, Japanese) – part of the game's data, nothing extra to load.": 'Suche und Scanner kennen die Karten in allen Sprachen (z. B. Deutsch, Japanisch) – gehört zu den Daten des Spiels, nichts extra zu laden.',
    'Search another card in the deck …': 'Andere Karte im Deck suchen …',
    'Search binder …': 'Im Binder suchen …',
    'Search card': 'Karte suchen',
    'Search card …': 'Karte suchen …',
    'Search cards for the deck: name, rules text, type … or syntax like t:elf k:flying c<=wug mv<=3': 'Karte fürs Deck suchen: Name, Regeltext, Typ … oder Syntax wie t:elf k:flying c<=wug mv<=3',
    'Search decks …': 'Deck suchen …',
    'Search for cameras again and reconnect': 'Kameras neu suchen und neu verbinden',
    'Search lists …': 'Liste suchen …',
    'Search print: set, code, number …': 'Druck suchen: Set, Kürzel, Nummer …',
    'Search: ': 'Suche: ',
    'Search: name, rules text, type, artist … or syntax like k:flying o:"draw a card"': 'Suchen: Name, Regeltext, Typ, Künstler … oder Syntax wie k:flying o:"draw a card"',
    "Searching and scanning run on your computer once the game's data is loaded. Card images come from the internet when you look at them and stay saved. Everything is in the <b>data</b> folder next to the program.": 'Suchen und Scannen laufen auf deinem Rechner, sobald die Daten des Spiels geladen sind. Kartenbilder kommen beim Anschauen aus dem Internet und bleiben gespeichert. Alles liegt im Ordner <b>data</b> neben dem Programm.',
    'Searching …': 'Suche …',
    'Section on/off – the selection inside is kept': 'Abschnitt an/aus – die Auswahl darin bleibt erhalten',
    'Security stamp': 'Sicherheitsstempel',
    'Select': 'Auswählen',
    'Select several decks – to export, as an image or to delete': 'Mehrere Decks auswählen – zum Exportieren, als Bild oder zum Löschen',
    'Selected pack (or the whole log if a card/nothing is selected) as a deck': 'Ausgewähltes Pack (oder das ganze Log, wenn eine Karte/nichts gewählt ist) als Deck',
    'Send anonymous numbers (once a week, without identifier)': 'Anonyme Zahlen senden (einmal pro Woche, ohne Kennung)',
    'Send request': 'Anfrage senden',
    'Send the original photo too': 'Original-Foto mitschicken',
    "Send wishes along (so they see what you're looking for)": 'Wünsche mitschicken (damit er/sie sieht, was du suchst)',
    'Send your shared lists (and your library, if you share it) to your friends now': 'Deine geteilten Listen (und die Bibliothek, wenn du sie teilst) jetzt an deine Freunde',
    'Send …': 'Senden …',
    'Sent': 'Gesendet',
    'Log settings →': 'Log-Einstellungen →',
    'Log started (opening packs). Other kind: Log → End log → New log …': 'Log gestartet (Packs öffnen). Andere Art: Log → Log beenden → Neues Log …',
    'Log started (scanning cards). Other kind: Log → End log → New log …': 'Log gestartet (Karten scannen). Andere Art: Log → Log beenden → Neues Log …',
    'All cards in one list – value, count and biggest hit, no packs.': 'Alle Karten in einer Liste – Wert, Anzahl und größter Treffer, ohne Packs.',
    'Log tags': 'Log-Tags',
    'Log: stream info, kind, pack type, tags': 'Log: Stream-Infos, Art, Pack-Typ, Tags',
    'Set + number': 'Set + Nummer',
    'Set completion': 'Set-Fortschritt',
    'Set on/off for SCAN (off = no memory used, stays saved)': 'Set für SCAN an/aus (ausgeschaltet = kein Arbeitsspeicher, bleibt gespeichert)',
    'Set package (*.zip)': 'Set-Paket (*.zip)',
    'Set packages (.zip) someone saved under Settings → Card data → “Export sets …”. The sets are recognizable right away – no download.': 'Set-Pakete (.zip), die jemand unter Einstellungen → Kartendaten → „Sets exportieren …“ gespeichert hat. Danach sind die Sets sofort erkennbar – ohne Download.',
    'Set progress: how much of each set you own – slides in from the left (on/off)': 'Set-Fortschritt: wie viel von jedem Set du besitzt – fährt links herein (ein/aus)',
    'Set up automatic backup …': 'Automatische Sicherung einrichten …',
    'Set up scan frame': 'Scanrahmen einstellen',
    'Set up …': 'Einstellen …',
    'Sets for SCAN°': 'Sets für SCAN°',
    'Sets with at least 2 packs': 'Sets mit mindestens 2 Packs',
    'Sets: AND (in all)': 'Sets: UND (in allen)',
    'Sets: OR (in one of them)': 'Sets: ODER (in einem davon)',
    'Setting up … loading the card database (once, a minute or two).': 'Wird eingerichtet … die Kartendatenbank wird geladen (einmalig, ein, zwei Minuten).',
    'Settings': 'Einstellungen',
    'Settings → Backup': 'Einstellungen → Sicherung',
    'Settings → Scan window: camera, recognition, stream overlay': 'Einstellungen → Scan-Fenster: Kamera, Erkennung, Stream-Overlay',
    'Settings → Scanning: camera, recognition, stream overlay': 'Einstellungen → Scannen: Kamera, Erkennung, Stream-Overlay',
    'Setup': 'Einrichtung',
    'Several lists are merged into one.': 'Mehrere Listen werden zu einer zusammengeführt.',
    'Several printings possible – please pick in the window': 'Mehrere Drucke möglich – bitte im Fenster auswählen',
    'Several printings – please pick': 'Mehrere Drucke – bitte auswählen',
    'Share': 'Teilen',
    'Share as image …': 'Als Bild teilen …',
    'Share as ticket': 'Als Ticket teilen',
    'Share as ticket …': 'Als Ticket teilen …',
    'Share collection': 'Sammlung teilen',
    'Share counteroffer …': 'Gegenangebot teilen …',
    'Do you want to keep doing that?': 'Willst du das weiter?',
    'Keep sharing': 'Weiter teilen',
    'Stop sharing': 'Nicht mehr teilen',
    'Share library with friends – your friends see your whole library (all cards and counts)': 'Bibliothek mit Freunden teilen – deine Freunde sehen deine ganze Bibliothek (alle Karten und Anzahlen)',
    'Share with friends': 'Mit Freunden teilen',
    'Send to friends now': 'Jetzt an Freunde senden',
    'Whoever gets your request sees your name and your card back.': 'Wer deine Anfrage bekommt, sieht deinen Namen und deinen Kartenrücken.',
    'Shared with friends': 'Mit Freunden geteilt',
    'What your friends get from you. New things always start off – new friends too.': 'Was deine Freunde von dir bekommen. Neues startet immer aus – auch neue Freunde.',
    'Share: log recap as an image – packs, value, balance and the best hits; to copy for WhatsApp/Discord or as PNG': 'Teilen: Recap des Logs als Bild – Packs, Wert, Bilanz und die besten Hits; zum Kopieren für WhatsApp/Discord oder als PNG',
    'Shared': 'Geteilt',
    'Shared profile – your friends see ': 'Geteiltes Profil – deine Freunde sehen ',
    'Shared with friends – click: private': 'Mit Freunden geteilt – Klick: privat',
    'Sharing is encrypted – only the chosen friends get the key. It stays on the server for 6 months after you last shared it; if you take something back (make it private, turn the exchange off) it is gone at once.': 'Geteilt wird verschlüsselt – nur die gewählten Freunde bekommen den Schlüssel. Auf dem Server bleibt es 6 Monate ab dem letzten Teilen; nimmst du etwas zurück (privat stellen, Austausch aus), ist es sofort weg.',
    'Should Bent°Corner keep running in the background?': 'Soll Bent°Corner im Hintergrund weiterlaufen?',
    'Show': 'Zeigen',
    'Show QR code': 'QR-Code zeigen',
    'Show and adjust the scan frame (drag, wheel = size)': 'Scanrahmen zeigen und einstellen (ziehen, Mausrad = Größe)',
    'Show back': 'Rückseite zeigen',
    'Show back side (also in the large preview)': 'Rückseite zeigen (auch in der großen Vorschau)',
    'Show chips': 'Chips zeigen',
    'Show counters (Mythic, Rare, Foil)': 'Zähler (Mythic, Rare, Foil) anzeigen',
    'Show details': 'Details anzeigen',
    'Show lists below the deck list – drag cards from the deck list onto them': 'Listen unter der Deckliste einblenden – Karten aus der Deckliste daraufziehen',
    "Show only the cards you're missing for this deck – the search then shows all cards": 'Nur die Karten zeigen, die dir für dieses Deck fehlen – die Suche zeigt dann alle Karten',
    'Show pack list': 'Pack-Liste anzeigen',
    'Show suggestions': 'Vorschläge zeigen',
    'Show the set in the library': 'Das Set in der Bibliothek zeigen',
    'Show ticket': 'Ticket zeigen',
    'Show what gets sent': 'Zeigen, was gesendet wird',
    'Show/hide columns': 'Spalten ein-/ausblenden',
    'Shown in euro – no conversion needed': 'Anzeige in Euro – keine Umrechnung nötig',
    "Shown under “… 's library” for your friend – to browse": 'Beim Freund unter „Bibliothek von …“ – zum Stöbern',
    'Side': 'Seite',
    'Silent backups': 'Stille Sicherungen',
    'Since': 'Seit',
    'Single cards': 'Einzelkarten',
    'Single cards (trade, purchase)': 'Einzelkarten (Tausch, Kauf)',
    'Size': 'Größe',
    'Skip': 'Überspringen',
    'Some Wi-Fi networks keep devices apart. A cable always works: plug the phone into the PC, tap the USB notification → “USB tethering” (iPhone: “Personal Hotspot”). The QR code switches over – just scan it again.': 'Manche WLANs lassen Geräte nicht zueinander. Per Kabel geht es immer: Handy an den PC, die USB-Meldung antippen → „USB-Tethering“ (iPhone: „Persönlicher Hotspot“). Der QR-Code stellt sich dann um – einfach neu scannen.',
    'Sort by': 'Sortieren nach',
    'Sort friends': 'Freunde sortieren',
    'Source': 'Quelle',
    'Speed': 'Geschwindigkeit',
    'Spent gesamt': 'Ausgaben gesamt',
    'Spent –': 'Ausgaben –',
    'Spent: ': 'Ausgaben: ',
    'Stake ': 'Einsatz ',
    'Stake: ': 'Einsatz: ',
    'Start a new log: game, open packs, singles, trade or trade ticket': 'Neues Log beginnen: Spiel, Packs öffnen, Einzelkarten, Tausch oder Tauschticket',
    'Start new log': 'Neues Log starten',
    'Start page': 'Startseite',
    'Start log': 'Log starten',
    'Start with Windows (hidden in the system tray)': 'Mit Windows starten (unsichtbar im Infobereich)',
    'Statistics of this log': 'Statistik dieses Logs',
    'Stats': 'Statistik',
    'Logs & stats': 'Logs & Statistik',
    'Edition': 'Edition',
    'Grade': 'Note',
    'Grader': 'Bewertet von',
    '“Undo trade”: the cards you gave come back, the ones you got leave – as before the trade.\n“To the trash, trade stays”: the trade stays valid, all cards stay as they are.': '„Tausch rückgängig“: Die abgegebenen Karten kommen zurück, die erhaltenen gehen – wie vor dem Tausch.\n„In den Papierkorb, Tausch bleibt“: Der Tausch bleibt gültig, alle Karten bleiben, wie sie sind.',
    'Log to the trash': 'Log in den Papierkorb',
    'Put this log into the trash? It stays there for 60 days.': 'Diesen Log in den Papierkorb legen? Er bleibt dort 60 Tage.',
    'To the trash, trade stays': 'In den Papierkorb, Tausch bleibt',
    'To the trash, keep cards': 'In den Papierkorb, Karten behalten',
    'To the trash incl. cards': 'In den Papierkorb mit Karten',
    'To the trash': 'In den Papierkorb',
    '1 deck is in the trash.': '1 Deck liegt im Papierkorb.',
    'matched to the library': 'an die Bibliothek angeglichen',
    'undone': 'rückgängig gemacht',
    'from a log deleted for good': 'aus einem endgültig gelöschten Log',
    "Trash – entries stay 60 days, then they're gone for good": 'Papierkorb – Einträge bleiben 60 Tage, dann sind sie endgültig weg',
    'Backing up …': 'Sichere …',
    'Restoring backup …': 'Spiele Sicherung ein …',
    'Saving scan data …': 'Speichere Scan-Daten …',
    'Exporting collection …': 'Exportiere Sammlung …',
    'Installing update …': 'Installiere Update …',
    'Logs\nStats': 'Logs\nStatistik',
    'Import\nExport': 'Import\nExport',
    'Status not available right now.': 'Status gerade nicht abrufbar.',
    'Still empty': 'Noch leer',
    'Still empty – capture a card, fill in the right side, “Into the box”.': 'Noch leer – Karte aufnehmen, rechts ausfüllen, „In die Kiste“.',
    'Still missing': 'Fehlt noch',
    "Still running – when you end it you'll be asked whether the cards go into your collection": 'Läuft noch – beim Beenden wird gefragt, ob die Karten in die Sammlung kommen',
    'Stream info': 'Stream-Infos',
    'Stream info (sets, spending, text) and pack type are set right in the scan window – they belong to the log.': 'Stream-Infos (Sets, Ausgaben, Text) und Pack-Typ stellst du direkt auf der Scan-Seite ein – sie gehören zum Log.',
    'Stream info / spent …': 'Stream-Infos / Ausgaben …',
    'Stream preview': 'Stream-Vorschau',
    'Strength comparison (estimate)': 'Kräftevergleich (Schätzung)',
    'Strongest logs': 'Stärkste Logs',
    'Subtype': 'Untertyp',
    'Suggested: ': 'Vorschlag: ',
    'Suggestion': 'Vorschlag',
    'Suggestion from my collection': 'Vorschlag aus meiner Sammlung',
    'Suggestion · build your own · import': 'Vorschlag · selbst bauen · importieren',
    'Surprise me': 'Überrasch mich',
    'Swap': 'Tauschen',
    'Swap sides: this card to the right, the other to the left': 'Seiten tauschen: diese Karte nach rechts, die andere nach links',
    'Switch all': 'Alle umstellen',
    'Switch cards you own in another printing to your printing': 'Karten, von denen du einen anderen Druck besitzt, auf deinen Druck umstellen',
    'Switch finish (Foil, or Normal → Holo → Reverse Holo)': 'Ausführung umschalten (Foil bzw. Normal → Holo → Reverse Holo)',
    'Switched pinned cards stay pinned – then to your print.': 'Umgestellte angepinnte Karten bleiben angepinnt – dann auf deinem Druck.',
    'Switches the game – price alerts stay open': 'Wechselt das Spiel – Preisalarme bleiben offen',
    'Syncing – your friends get your shared lists in a moment.': 'Wird abgeglichen – deine Freunde bekommen deine geteilten Listen gleich.',
    'TOTAL': 'SUMME',
    'TRADE': 'TAUSCH',
    'TRADE LISTS': 'TAUSCHLISTEN',
    'TRADE OFFER': 'TAUSCHANGEBOT',
    'TRADE TICKET': 'TAUSCHTICKET',
    'Take out of the box': 'Aus der Kiste nehmen',
    "Take this log's cards out of your collection again (the log stays)": 'Die Karten dieses Logs wieder aus deiner Sammlung nehmen (das Log bleibt)',
    'Taken out of the binder – Ctrl+Z brings it back': 'Aus dem Binder genommen – Strg+Z holt sie zurück',
    'Takes effect after a restart.': 'Wird nach einem Neustart übernommen.',
    'Tap a card back – you can pick more than one. Bent°Corner gets everything it needs to recognize cards right away, including cards in other languages.': 'Tippe auf die Rückseite – du kannst auch mehrere wählen. Bent°Corner lädt alles, was es zum Erkennen braucht, gleich mit, auch die Karten in anderen Sprachen.',
    'Terms of use': 'Nutzungsbedingungen',
    'Text contains': 'Text enthält',
    'Text field': 'Textfeld',
    'Textless': 'Textlos',
    'Thanks – the report has arrived.': 'Danke – die Meldung ist angekommen.',
    "That doesn't look like a link.": 'Das sieht nicht nach einem Link aus.',
    "That doesn't look like an ID (16 characters, e.g. 7F3A-21C9-0B44-E1D2).": 'Das sieht nicht nach einer ID aus (16 Zeichen, z. B. 7F3A-21C9-0B44-E1D2).',
    "That doesn't look like an ID (e.g. 7F3A-21C9-0B44-E1D2).": 'Das sieht nicht nach einer ID aus (z. B. 7F3A-21C9-0B44-E1D2).',
    "That's your own collection 🙂": 'Das ist deine eigene Sammlung 🙂',
    "The artist's shop, Instagram …": 'Shop, Instagram … des Künstlers',
    'The balance (+/−) on stream is calculated from the amount spent and the card value.': 'Aus den Ausgaben und dem Kartenwert wird die Bilanz (+/−) im Stream berechnet.',
    'The best candidates from your collection – “Create deck” builds a rough draft from your cards only (plus basic lands) that you then refine in the deck builder.': 'Die besten Kandidaten aus deiner Sammlung – „Als Deck anlegen“ baut einen Rohentwurf nur aus deinen Karten (plus Standardländer), den du dann im Deckbau anpasst.',
    'The best cards and the strongest logs.': 'Die besten Karten und die stärksten Logs.',
    "The card database doesn't know this name – usually a playtest/special card our card data doesn't list, or a typo in the name. It won't be imported.": 'Diesen Namen kennt die Kartendatenbank nicht – meist eine Playtest-/Sonderkarte, die unsere Kartendaten nicht führen, oder ein Tippfehler im Namen. Sie wird nicht übernommen.',
    "The card wasn't actually there: remove it and keep it as a scanner mistake (scan data, stays on this computer)": 'Die Karte lag gar nicht da: entfernen und als Fehlgriff merken (Scan-Daten, bleiben auf dem Rechner)',
    'The cards do not go into your collection.': 'Die Karten kommen nicht in die Sammlung.',
    'The cards go into your collection.': 'Die Karten kommen in deine Sammlung.',
    'The checked cards of both sides as a trade ticket – to copy into WhatsApp/Discord or as PNG. Your partner opens it with “Import friend …” and gets it as a trade offer': 'Die angehakten Karten beider Seiten als Tauschticket – zum Kopieren für WhatsApp/Discord oder als PNG. Dein Gegenüber öffnet es mit „Freund importieren …“ und bekommt es als Tauschangebot',
    'The collection is still empty.': 'Die Sammlung ist noch leer.',
    'The deck contains another printing of this card – switch to this one': 'Im Deck steckt ein anderer Druck dieser Karte – auf diesen umstellen',
    'The file is small enough for WhatsApp & co. Your friend imports it under “Trade” – send a new one later and their copy simply gets updated.': 'Die Datei ist klein genug für WhatsApp & Co. Dein Freund importiert sie unter „Tausch“ – schickst du später eine neue, wird seine Kopie einfach aktualisiert.',
    'The file your friend saved under “Lists & Orbit → Export …” – or a CSV from another app. Bent°Corner recognizes a known collection and updates it; your own stays untouched.': 'Die Datei, die dein Freund unter „Listen & Orbit → Exportieren …“ gespeichert hat – oder eine CSV aus einer anderen App. Bent°Corner erkennt eine schon bekannte Sammlung wieder und aktualisiert sie, deine eigene bleibt unberührt.',
    'The import is listed under Logs & stats – you can remove it there.': 'Der Import steht unter Logs & Statistik – dort kannst du ihn wieder entfernen.',
    'The interface stuttered several times this session – “Performance” might help.': 'Die Oberfläche hat in dieser Session mehrmals gestockt – „Performance“ könnte helfen.',
    'The last 90 days: each card from the day you own it (log date). Dashed: your oldest cards without additions – pure price development.': 'Die letzten 90 Tage: jede Karte ab dem Tag, an dem sie dir gehört (Log-Datum). Gestrichelt: deine ältesten Karten ohne Zugänge – die reine Preisentwicklung.',
    'The list keeps itself up to date: new matching cards are added, sold or traded ones drop out.': 'Die Liste hält sich selbst aktuell: Neue passende Karten kommen dazu, verkaufte oder getauschte fallen weg.',
    'The most valuable cards and how the value is spread.': 'Die wertvollsten Karten und wie sich der Wert verteilt.',
    'The new place must not be inside the current data folder.': 'Der neue Ort darf nicht innerhalb des jetzigen Datenordners liegen.',
    'The rest goes out tomorrow – or write to {mail} for an upload link.': 'Der Rest geht morgen raus – oder schreib an {mail} für einen Upload-Link.',
    'The same for every game – switch the game to see its card data.': 'Für jedes Spiel gleich aufgebaut – wechsle das Spiel, um dessen Kartendaten zu sehen.',
    "The log is deleted (its packs don't count in the statistics).": 'Das Log wird gelöscht (Packs zählen nicht in der Statistik).',
    'The log stays under Logs & stats.': 'Das Log bleibt unter Logs & Statistik.',
    'The strength comparison is a rough estimate from the list: tempo (mana value, ramp), interaction (removal, wipes), card advantage (card draw) and power (bracket, Game Changers, combos, tutors). There are no real win rates for your own decks – play style, opponents and luck matter more at the table. Combos only if Spellbook has already checked the deck (deck info).': 'Der Kräftevergleich ist eine grobe Schätzung aus der Liste: Tempo (Manawert, Ramp), Interaktion (Removal, Wipes), Kartenvorteil (Kartenziehen) und Power (Bracket, Game Changer, Kombos, Tutoren). Echte Winrates gibt es für eigene Decks nicht – Spielweise, Mitspieler und Glück zählen am Tisch mehr. Kombos nur, wenn Spellbook das Deck schon geprüft hat (Deck-Infos).',
    'The uncropped camera image as well (helps checking, without metadata)': 'Das ungeschnittene Kamerabild zusätzlich (hilft beim Prüfen, ohne Metadaten)',
    'Their shared binders – from all games': 'Seine ausgelegten Binder – aus allen Spielen',
    'Then prices are up to date every morning without opening the program.': 'Dann sind die Preise jeden Morgen aktuell, ohne dass du das Programm öffnen musst.',
    'Then you can add friends by their ID and share wishlists, trade lists and binders with them.': 'Dann kannst du Freunde über ihre ID hinzufügen und Wunschlisten, Tauschlisten und Binder mit ihnen teilen.',
    'Then you get price alerts and update notices even when the window is closed. Bent°Corner sits as a small icon at the bottom right next to the clock.': 'Dann bekommst du Preisalarme und Update-Hinweise, auch wenn das Fenster zu ist. Bent°Corner sitzt dann als kleines Symbol unten rechts bei der Uhr.',
    'This camera has no adjustable controls (e.g. virtual cameras like OBS). Tip: try “Driver dialog …”.': 'Diese Kamera bietet keine einstellbaren Regler (z. B. virtuelle Kameras wie OBS). Tipp: „Treiber-Dialog …“ probieren.',
    'This folder is empty.': 'Dieser Ordner ist leer.',
    "This game's data is still missing – load it via the game button at the top left.": 'Die Daten für dieses Spiel fehlen noch – oben links über den Spielknopf laden.',
    "This image doesn't contain a Bent°Corner trade ticket – or it was cropped. Best send the image unchanged.": 'In diesem Bild steckt kein Bent°Corner-Tauschticket – oder es wurde zugeschnitten. Am besten das Bild unverändert schicken.',
    'This is how\nfriends see you.': 'So sehen dich\ndeine Freunde.',
    'This is how your friends see you.': 'So erscheinst du bei deinen Freunden.',
    'This is my own work – I am the artist': 'Das ist meine eigene Arbeit – ich bin der Künstler',
    'This is not a Bent°Corner backup (the my-data folder is missing).': 'Das ist keine Sicherung von Bent°Corner (es fehlt der Ordner my-data).',
    'This is what the stream looks like right now – clicks work like on the Scanning page (e.g. ⚙ on the info blocks).': 'So sieht der Stream gerade aus – Klicks wirken wie auf der Seite Scannen (z. B. ⚙ an den Info-Blöcken).',
    'This is where your collection lives. Scan your first cards – or bring a collection from ManaBox, Moxfield or a CSV file.': 'Hier landet deine Sammlung. Scanne deine ersten Karten – oder hol eine Sammlung aus ManaBox, Moxfield oder einer CSV-Datei.',
    'This is where your collection, logs, settings, card data and images live.': 'Hier liegen deine Sammlung, Logs, Einstellungen, Kartendaten und -bilder.',
    'This lets you add friends by their ID and share lists and binders with them.\n\nEverything is end-to-end encrypted: the server only sees a random ID and encrypted parcels – no names, no cards. Parcels are deleted once fetched, IP addresses are not stored.\n\nTurn it off any time under Settings → Friends & privacy.': 'Damit kannst du Freunde über ihre ID hinzufügen und Listen und Binder mit ihnen teilen.\n\nAlles ist Ende-zu-Ende verschlüsselt: Der Server sieht nur eine Zufalls-ID und verschlüsselte Päckchen, keine Namen, keine Karten. Päckchen werden nach dem Abholen gelöscht, IP-Adressen nicht gespeichert.\n\nAusschalten jederzeit unter Einstellungen → Freunde & Privatsphäre.',
    'This log': 'Dieses Log',
    'This log in the Log tab: title, spending, tags, packs …': 'Dieses Log im Reiter Log: Titel, Ausgaben, Tags, Packs …',
    'This setting applies to all games.': 'Die Einstellung gilt für alle Spiele.',
    'This would be sent:': 'Das würde gesendet:',
    'Tick at least one deck above.': 'Hake oben mindestens ein Deck an.',
    'Tick decks – as text that Moxfield, Archidekt, Arena and most other sites can import. Several decks: one file each.': 'Decks anhaken – als Text, den Moxfield, Archidekt, Arena und die meisten anderen Seiten importieren können. Mehrere Decks: je eine Datei.',
    'Tiles in library and trade': 'Kacheln in Bibliothek und Tausch',
    'Time': 'Uhrzeit',
    'Tip: blurry – hold the card still or adjust focus': 'Tipp: Bild unscharf – Karte ruhig halten oder Fokus einstellen',
    'Tip: glare on the card – tilt the light or the card a bit': 'Tipp: Spiegelung auf der Karte – Licht oder Karte etwas kippen',
    'Tip: make a backup of your collection – Settings → Backup (e.g. to a USB stick).': 'Tipp: Mach mal eine Sicherung deiner Sammlung – Einstellungen → Sicherung (z. B. auf einen USB-Stick).',
    'Tip: scanner images or sharp phone photos are usually much better than the webcam – just upload them on the right via “Load file …”, they get cropped the same way.': 'Tipp: Scanner-Bilder oder scharfe Handyfotos sind meist viel besser als die Webcam – einfach rechts über „Datei laden …“ hochladen, sie werden genauso zugeschnitten.',
    'Tip: too dark – more light on the card': 'Tipp: zu dunkel – mehr Licht auf die Karte',
    'Title': 'Titel',
    'Title (optional)': 'Titel (optional)',
    "To add cards you need this friend's trade file (Import friend …). You can change counts and money directly.": 'Für neue Karten brauchst du die Tausch-Datei dieses Freundes (Freund importieren …). Anzahl und Geld kannst du direkt ändern.',
    'To clipboard (Moxfield/Arena text)': 'In die Zwischenablage (Moxfield/Arena-Text)',
    'To deck': 'Ins Deck',
    'To maybeboard': 'Ins Maybeboard',
    'To share, first turn on the exchange in your profile and add friends.': 'Zum Teilen erst im Profil den Austausch einschalten und Freunde hinzufügen.',
    'To sideboard': 'Ins Sideboard',
    'To your list': 'Auf deine Liste',
    'Top 10 of all time': 'Top 10 aller Zeiten',
    'Top 5 cards': 'Top 5 Karten',
    'Top pulls': 'Top-Pulls',
    'Total value today: ': 'Wert heute gesamt: ',
    'Total value when opened: ': 'Wert beim Öffnen gesamt: ',
    'Trade': 'Tausch',
    'Trade ID': 'Tausch-ID',
    'Trade and wish lists': 'Tausch- und Wunschlisten',
    'Trade cards': 'Tauschkarten',
    'Trade cards by rarity': 'Tauschkarten nach Seltenheit',
    'Trade list': 'Tauschliste',
    'Trade lists': 'Tauschlisten',
    'Trade lists (what you offer – shown to your friend under “Has”)': 'Tauschlisten (was du anbietest – beim Freund unter „Hat“)',
    "Trade lists consist of your own copies, wish and own lists of card names or prints. Moving converts them – cards you don't have appear red as a print in a trade list. Move?": 'Tauschlisten bestehen aus deinen eigenen Exemplaren, Wunsch- und eigene Listen aus Kartennamen bzw. Drucken. Beim Verschieben wird umgewandelt – Karten, die du nicht hast, stehen in einer Tauschliste rot als Druck. Verschieben?',
    'Trade offer': 'Tauschangebot',
    'Trade stock': 'Tauschbestand',
    'Trade ticket': 'Tauschticket',
    'Trade undone': 'Tausch zurückgenommen',
    'Trades & purchases': 'Tausch & Käufe',
    'Trading works with small files: send your friend your trade file and load theirs here – then you see right away who wants and has what.': 'Tauschen läuft über kleine Dateien: Schick deinem Freund deine Tausch-Datei und lade seine hier – dann siehst du sofort, wer was sucht und hat.',
    'Traits': 'Merkmale',
    'Trash': 'Papierkorb',
    'Trash – restorable for 60 days': 'Papierkorb – 60 Tage lang wiederherstellbar',
    'Trash: everything deleted (logs, packs, cards, decks, lists, friends) – restorable for 60 days': 'Papierkorb: alles Gelöschte (Logs, Packs, Karten, Decks, Listen, Freunde) – 60 Tage lang wiederherstellbar',
    'Trend · foil': 'Trend · Foil',
    'Try again': 'Nochmal versuchen',
    'Try out decks: shuffle, draw, play – alone, against yourself': 'Decks ausprobieren: mischen, ziehen, ausspielen – allein, gegen dich selbst',
    'Turn camera off': 'Kamera ausschalten',
    'Turn camera on': 'Kamera einschalten',
    'Turn off again': 'Doch nicht',
    'Turn off price history and delete the saved data?': 'Preisverlauf ausschalten und die gespeicherten Daten löschen?',
    'Turn on': 'Einschalten',
    'Turn on exchange via the server first.': 'Erst den Austausch über den Server einschalten.',
    'Turn on exchange …': 'Austausch einschalten …',
    'Tutors': 'Tutoren',
    'Type': 'Typ',
    'Type a name, click a card, “Add”.': 'Namen eintippen, Karte anklicken, „Hinzufügen“.',
    'Type a tag + Enter, e.g. convention, local store': 'Tag eingeben + Enter, z. B. Messe, Laden in der Stadt',
    'Type at least 2 letters.': 'Mindestens 2 Buchstaben eingeben.',
    'Type of the current pack – new packs get the same type': 'Typ des aktuellen Packs – neue Packs bekommen denselben Typ',
    'Types …': 'Typen …',
    'Types: ': 'Typen: ',
    'Unblock': 'Blockierung aufheben',
    'Undo': 'Rückgängig',
    'Undo (Ctrl+Z)': 'Rückgängig (Strg+Z)',
    'Undo all changes since the last save': 'Alle Änderungen seit dem letzten Speichern zurücknehmen',
    'Undo trade': 'Tausch zurücknehmen',
    'Undone': 'Rückgängig gemacht',
    'Unique': 'Verschiedene',
    'Unnamed': 'Ohne Namen',
    "Up to three places – ideally two: e.g. a USB stick and a cloud folder (OneDrive, Google Drive, Dropbox). Everything personal of all games is saved as one ZIP file in the folder “BentCorner backups” – only when something has changed. Bent°Corner keeps your last 5 backups, at most one per hour. If the stick isn't plugged in, Bent°Corner catches up later.": 'Bis zu drei Ziele – am besten zwei: z. B. ein USB-Stick und ein Cloud-Ordner (OneDrive, Google Drive, Dropbox). Gesichert wird alles Persönliche aller Spiele als eine ZIP-Datei im Ordner „BentCorner backups“ – nur wenn sich etwas geändert hat. Bent°Corner behält deine letzten 5 Sicherungen, je höchstens eine pro Stunde. Steckt der Stick mal nicht, holt Bent°Corner das später nach.',
    'Update available': 'Update verfügbar',
    'Update downloaded – click shows “Restart”': 'Update geladen – Klick zeigt „Neu starten“',
    'Update now': 'Jetzt aktualisieren',
    'Update prices': 'Preise aktualisieren',
    'Update prices (Cardmarket trend & TCGplayer market, all cards):': 'Preise aktualisieren (Cardmarket-Trend & TCGplayer-Market, alle Karten):',
    'Update prices now': 'Preise jetzt aktualisieren',
    'Update set list': 'Set-Liste aktualisieren',
    'Update the set list for search:': 'Set-Liste für die Suche aktualisieren:',
    "Update the sets' card lists": 'Kartenlisten der Sets aktualisieren',
    'Updates come from {host} and are signed – Bent°Corner only installs what carries the signature. Nothing is installed without your consent.': 'Updates kommen von {host} und sind unterschrieben – Bent°Corner installiert nur, was die Unterschrift trägt. Installiert wird erst nach deiner Zustimmung.',
    'Updating prices, then the program closes. Close again = quit immediately.': 'Preise werden aktualisiert, danach schließt sich das Programm. Nochmal schließen = sofort beenden.',
    'Updating set list …': 'Set-Liste wird aktualisiert …',
    'Upload again': 'Nochmal hochladen',
    'Upload all': 'Alle hochladen',
    'Use phone as camera': 'Handy als Kamera nutzen',
    'Use this printing': 'Diesen Druck nehmen',
    "Usually the connection just dropped for a moment. What's already downloaded is kept.": 'Meist ist nur die Verbindung kurz weg. Was schon geladen ist, bleibt erhalten.',
    'Value': 'Wert',
    'Value and spent per log': 'Wert und Ausgaben pro Log',
    'Value over all cards': 'Wertverlauf über alle Karten',
    'Value per pack': 'Wert pro Pack',
    'Value per log': 'Wert pro Log',
    'Value per set': 'Wert pro Set',
    'Value pulled': 'Gezogener Wert',
    'Value today': 'Wert heute',
    'Value vs. spending over time': 'Wert vs. Ausgaben über die Zeit',
    'Value: ': 'Wert: ',
    'Values': 'Werte',
    'Variant': 'Variante',
    'Version number – before 1.0 Bent°Corner is in beta': 'Versionsnummer – vor 1.0 ist Bent°Corner in der Beta',
    'Versions ▾': 'Versionen ▾',
    'Versions': 'Versionen',
    'Type to filter': 'Tippen zum Filtern',
    '– Enter takes it': '– Enter übernimmt',
    'View': 'Ansehen',
    'View and edit past logs': 'Vergangene Logs ansehen und bearbeiten',
    'View the card on eBay & co. – opens the page in your browser': 'Karte auf eBay & Co. ansehen – öffnet die Seite im Browser',
    'WHAT': 'WAS',
    'WHICH PRICE': 'WELCHER PREIS',
    'WISHLISTS': 'WUNSCHLISTEN',
    'Wait for the running jobs (Card data) to finish – then switch.': 'Erst die laufenden Aufträge abwarten (Kartendaten) – dann wechseln.',
    'Waiting for Bent°Corner to close …': 'Warte, bis Bent°Corner geschlossen ist …',
    'Wants': 'Sucht',
    'Watermark': 'Wasserzeichen',
    'We ask the artist – the card only becomes scannable once they say yes.': 'Wir fragen den Künstler – erst mit seinem Ja wird die Karte scanbar.',
    'Weakness': 'Schwäche',
    'Website': 'Webseite',
    'Welcome to Bent°Corner': 'Willkommen bei Bent°Corner',
    'What': 'Was',
    'What Bent°Corner does with data, in one place. These are the same switches as on the other pages: changing them here changes them there and vice versa.': 'Was Bent°Corner mit Daten macht, an einem Ort. Es sind dieselben Schalter wie auf den anderen Seiten: ändern hier ändert dort und umgekehrt.',
    'What are you doing?': 'Was passiert?',
    'What are you still missing?': 'Was fehlt dir noch?',
    'What can you build from your cards? Pick a format, then color and/or play style – or let us surprise you.': 'Was kannst du aus deinen Karten bauen? Format wählen, dann Farbe und/oder Spielstil – oder dich überraschen lassen.',
    'What can you offer?': 'Was kannst du anbieten?',
    'What counts where?': 'Was zählt wohin?',
    'What do you want to restore?': 'Was möchtest du einspielen?',
    'What for': 'Wofür',
    'What is on the server': 'Was auf dem Server liegt',
    'What is your collection made of?': 'Woraus besteht deine Sammlung?',
    'What the next capture is': 'Was die nächste Aufnahme ist',
    'What the stream shows': 'Was im Stream zu sehen ist',
    'What were the highlights?': 'Was waren die Highlights?',
    'What you paid – used for the balance': 'Was du dafür bezahlt hast – daraus wird die Bilanz berechnet',
    'What you share': 'Was du teilst',
    "What you're looking for – friends see it if you send it.": 'Was du suchst – Freunde sehen das, wenn du es mitschickst.',
    "What's in the packs?": 'Was steckt in den Packs?',
    "What's new?": 'Was ist neu?',
    'When you correct a misrecognized card, only the crop of that card is saved (no camera image) plus a line saying what was recognized and what is right. At most 20 MB – stays on this computer until you click “Send”.': 'Korrigierst du eine falsch erkannte Karte, wird nur der Ausschnitt der Karte gespeichert (kein Kamerabild) und eine Zeile, was erkannt wurde und was richtig ist. Höchstens 20 MB – bleibt auf diesem Rechner, bis du auf „Senden“ klickst.',
    'Whenever you draw a card, you gain 2 life. – Normal text in the interface, tables, descriptions.': 'Whenever you draw a card, you gain 2 life. – Normaler Text in der Oberfläche, Tabellen, Beschreibungen.',
    'Where can you get them?': 'Wo bekommst du sie her?',
    'Where is the value?': 'Wo steckt der Wert?',
    'Where should automatic backups go? (stick, drive, cloud folder)': 'Wohin sollen die automatischen Sicherungen? (Stick, Platte, Cloud-Ordner)',
    'Where should the backup go?': 'Wohin soll die Sicherung?',
    'Which alternatives?': 'Welche Alternativen?',
    'Which games do you want to scan?': 'Welche Spiele willst du scannen?',
    'Which games, and on how many days you use which parts of the app, plus rough amounts – no ID, no name, no cards.': 'Welche Spiele und an wie vielen Tagen du welche Bereiche nutzt, dazu grobe Mengen – ohne ID, ohne Namen, ohne Karten.',
    'Which language is this card?': 'Welche Sprache hat diese Karte?',
    'Which pack types and tags count towards the log stats': 'Welche Pack-Typen und Tags in die Log-Statistik einfließen',
    'Which pack types exist and which count as packs in the stats': 'Welche Pack-Typen es gibt und welche in der Statistik als Pack zählen',
    'Which page the program opens with.': 'Mit welcher Seite das Programm startet.',
    'Which printing?': 'Welcher Druck?',
    'Which printing? – please choose in the window': 'Welcher Druck? – bitte im Fenster auswählen',
    'Which sets go into the package? (recognition data + images)': 'Welche Sets sollen ins Paket? (Scan-Daten + Bilder)',
    'White': 'Weiß',
    'Who matches you?': 'Wer passt zu dir?',
    "Who's scanning?": 'Wer scannt hier?',
    'Whose collection is this?': 'Wessen Sammlung ist das?',
    'Will be booked the next time you open: ': 'Wird beim nächsten Öffnen gebucht: ',
    'Win rate in a four-player pod: 25 % is average.': 'Winrate im Vierer-Pod: 25 % ist Durchschnitt.',
    'Wishlist': 'Wunschliste',
    'Wishlist (and missing deck cards) – and where to get them.': 'Wunschliste (und fehlende Deckkarten) – und wo es sie gibt.',
    'Wishlists': 'Wunschlisten',
    'With IDs, friends sync on their own: shared lists and binders come via the Bent°Corner server, end-to-end encrypted. Exchange has to be switched on for that.': 'Mit IDs gleichen sich Freunde von selbst ab: ausgelegte Listen und Binder kommen über den Bent°Corner-Server, Ende-zu-Ende verschlüsselt. Dafür muss der Austausch eingeschaltet sein.',
    'With several languages': 'Bei mehreren Sprachen',
    'With your ID, friends find you – and we recognize your Studio contributions.': 'Mit deiner ID finden dich Freunde – und wir erkennen deine Studio-Beiträge.',
    'Withdraw': 'Zurückziehen',
    'Withdraw request': 'Anfrage zurückziehen',
    'Without a backup': 'Ohne Sicherung',
    'Without a selected tag all logs count; with tags only logs that have one of them.': 'Ohne gewählten Tag zählen alle Logs; mit Tags nur Logs mit einem davon.',
    'Without unlocking: up to 30 cards in 3 sends per day.': 'Ohne Freischaltung: bis 30 Karten in 3 Sendungen am Tag.',
    'Write a note …': 'Notiz schreiben …',
    'Wrongly recognized': 'Falsch erkannt',
    'YOUR BINDERS': 'DEINE BINDER',
    'Yes': 'Ja',
    "Yes, I'll help": 'Ja, ich helfe mit',
    'Yes, gladly': 'Ja, gerne',
    'Yes, turn it on': 'Ja, einschalten',
    'You': 'Du',
    'You assign tags in the stream info (Scan) or under “Logs & stats” – e.g. “Convention” or “Local game store”.': 'Tags vergibst du in den Stream-Infos (Scannen) oder unter „Logs & Statistik“ – z. B. „Messe“ oder „Laden in der Stadt“.',
    'You can change the data folder later in the settings.': 'Den Datenordner kannst du später in den Einstellungen ändern.',
    "You don't own it (yet) – the deck is still built from your cards": 'Hast du (noch) nicht – das Deck wird trotzdem aus deinen Karten gebaut',
    'You get': 'Du bekommst',
    'You get from …': 'Du bekommst von …',
    'You give': 'Du gibst',
    'You set price alerts under Lists & Orbit – on lists and on single cards.': 'Preisalarme setzt du unter Listen & Orbit – an Listen und einzelnen Karten.',
    'You set the scan frame with its own button in the bar.': 'Den Scanrahmen stellst du mit dem eigenen Knopf in der Leiste ein.',
    "You're continuing without a backup – the lamp is off.": 'Du machst ohne Sicherung weiter – das Lämpchen ist aus.',
    'Your ID': 'Deine ID',
    "Your ID is like an address: anyone who knows it can send you a friend request, but can't read anything – so it's fine to pass it on. The key to your ID lives in your settings and therefore in every backup. Without a backup a new installation gets a new ID: your friends have to add you again, and what you shared before expires after 6 months.": 'Deine ID ist wie eine Adresse: Wer sie kennt, kann dir eine Freundschaftsanfrage schicken, aber nichts lesen – darum darfst du sie ruhig weitergeben. Der Schlüssel zu deiner ID steckt in deinen Einstellungen und damit in jeder Sicherung. Ohne Sicherung bekommt eine neue Installation eine neue ID: deine Freunde müssen dich neu hinzufügen, und das alte Geteilte verfällt nach 6 Monaten.',
    'Your ID – to share': 'Deine ID – zum Weitergeben',
    'Your card back': 'Deine Kartenrückseite',
    "Your card back is the ship. Collect boosters, shoot scalpers – don't let any cross the line. Your best score is saved.": 'Deine Kartenrückseite ist das Schiff. Booster einsammeln, Scalper abschießen – keiner darf über die Linie. Der Bestwert bleibt gespeichert.',
    'Your cards marked for trade.': 'Deine zum Tausch markierten Karten.',
    "Your collection doesn't have enough for that yet – drop a color or the play style.": 'Dafür gibt deine Sammlung noch nicht genug her – nimm eine Farbe oder einen Stil weniger.',
    "Your collection doesn't have enough for that yet.": 'Dafür gibt deine Sammlung noch nicht genug her.',
    'Your collection is still empty – scan or import some cards first.': 'Deine Sammlung ist noch leer – scanne oder importiere zuerst ein paar Karten.',
    'Your collection is still empty.': 'Deine Sammlung ist noch leer.',
    "Your collection, logs, decks, lists, binders and settings live only on this computer – they belong to you, Bent°Corner doesn't store them anywhere on the internet. The app takes good care of them (everything is saved continuously, there's undo and quiet backups in the data folder). But if the computer breaks or gets lost, everything is gone without a backup in a second place – you'd have to scan everything again.": 'Deine Sammlung, Logs, Decks, Listen, Binder und Einstellungen liegen nur auf diesem Computer – sie gehören dir, Bent°Corner speichert sie nirgends im Internet. Die App passt gut auf sie auf (alles wird laufend gespeichert, es gibt Rückgängig und stille Sicherungen im Datenordner). Geht der Computer aber kaputt oder verloren, ist ohne Sicherung an einem zweiten Ort alles weg – du müsstest alles neu einscannen.',
    'Your commanders – pre-sorted. At most %1 are checked in detail (EDHREC, with pauses in between – this takes a moment, you can keep working):': 'Deine Commander – vorsortiert. Höchstens %1 werden genauer geprüft (EDHREC, mit Pausen dazwischen – das dauert etwas, du kannst solange weitermachen):',
    'Your copy': 'Dein Exemplar',
    'Your data – all switches': 'Deine Daten – alle Schalter',
    'Your lists': 'Deine Listen',
    'Your name or nickname': 'Dein Name oder Spitzname',
    'Your note about this friend – only you see it, it is never shared.': 'Deine Notiz zu diesem Freund – sieht nur du, sie wird nie geteilt.',
    'Your own card back ✦ – pick one or draw your own:': 'Deine eigene Kartenrückseite ✦ – such dir eine aus oder mal deine eigene:',
    'Your phone films, Bent°Corner on the PC recognizes – everything stays in your Wi-Fi, nothing goes through a server. On first opening the phone browser warns about the certificate (it is self-made): “Advanced → proceed anyway”. Windows asks once about the firewall: allow “Private networks”.': 'Dein Handy filmt, Bent°Corner auf dem PC erkennt – alles bleibt in deinem WLAN, nichts geht über einen Server. Beim ersten Öffnen warnt der Handy-Browser vor dem Zertifikat (es ist selbst erstellt): „Erweitert → trotzdem öffnen“. Windows fragt einmal nach der Firewall: „Private Netzwerke“ erlauben.',
    'ZIP file (automatic backup)': 'ZIP-Datei (automatische Sicherung)',
    'a binder': 'einen Binder',
    'a card drops by': 'eine Karte fällt um',
    'a card rises by': 'eine Karte steigt um',
    'about': 'noch etwa',
    'across all cards': 'über alle Karten',
    'active': 'aktiv',
    'add as another version': 'als weitere Version',
    'all': 'alle',
    'all at once': 'alle gleichzeitig',
    'all except …': 'alle außer …',
    'all friends': 'alle Freunde',
    'almost done': 'gleich fertig',
    'also under': 'auch unter',
    'any': 'egal',
    'any version': 'beliebige Version',
    'as of': 'Stand',
    'as printed on the card': 'wie auf der Karte',
    'ascending': 'aufsteigend',
    'at friends': 'bei Freunden',
    'at least': 'mindestens',
    'at least one of them': 'mindestens eins davon',
    'at most': 'höchstens',
    'automatic': 'automatisch',
    'available': 'verfügbar',
    'back': 'Rückseite',
    'bars = card value · line = spent': 'Balken = Kartenwert · Linie = Einsatz',
    'big enough': 'groß genug',
    'blocked': 'blockiert',
    'built': 'gebaut',
    "built into this game – cards in other languages are separate prints and can't be split off": 'im Spiel enthalten – Karten in anderen Sprachen sind eigene Drucke und lassen sich nicht abtrennen',
    'by card value': 'nach Kartenwert',
    'by game': 'nach Spiel',
    'by hand': 'von Hand',
    'by: ': 'von: ',
    'cEDH tournaments (EDHTop16, 12 months)': 'cEDH-Turniere (EDHTop16, 12 Monate)',
    'calculating …': 'wird berechnet …',
    'cheapest printing': 'günstigster Druck',
    'checked only': 'nur angehakte',
    'checking …': 'wird geprüft …',
    'cloud folder': 'Cloud-Ordner',
    'colorless': 'farblos',
    "comes with the game's data": 'kommt mit den Daten des Spiels',
    'commanders with exactly these colors': 'Commander mit genau diesen Farben',
    'complete': 'komplett',
    'confirmed': 'bestätigt',
    'count + foil': 'Anzahl + Foil',
    'count + foil + language': 'Anzahl + Foil + Sprache',
    'count only': 'nur Anzahl',
    'counting …': 'wird gezählt …',
    'counts as pack': 'zählt als Pack',
    'cumulative': 'kumuliert',
    'declined': 'hat abgelehnt',
    'deleted': 'gelöscht',
    'descending': 'absteigend',
    'digital only': 'nur digital',
    'dim missing': 'Fehlende abblenden',
    'does NOT contain': 'enthält NICHT',
    "doesn't count as a pack by default": 'zählt standardmäßig nicht als Pack',
    'done': 'fertig',
    'downloading': 'wird heruntergeladen',
    'downloading …': 'wird heruntergeladen …',
    'drops below': 'fällt unter',
    'e.g. ': 'z. B. ',
    'e.g. All Pikachus, Full arts': 'z. B. Alle Pikachus, Full-Arts',
    'e.g. Duplicates, Over €100, For Max': 'z. B. Doppelte, Über 100 €, Für Max',
    'e.g. Elf, Human, Dragon': 'z. B. Elf, Human, Dragon',
    'e.g. Final Fantasy Collector Display': 'z. B. Final Fantasy Collector Display',
    'e.g. Final Fantasy – Enter keeps the text, pick sets from the list': 'z. B. Final Fantasy – Enter übernimmt den Text, Sets aus der Liste wählen',
    'e.g. Flying, Trample': 'z. B. Flying, Trample',
    'e.g. Game night': 'z. B. Spieleabend',
    'e.g. Special Art Rare, Holo': 'z. B. Special Art Rare, Holo',
    'e.g. ex, ACE SPEC, Ability': 'z. B. ex, ACE SPEC, Fähigkeit',
    'e.g. local shop': 'z. B. Laden in der Stadt',
    'e.g. proxy, signed, misprint': 'z. B. Proxy, signiert, Misprint',
    'e.g. stream title': 'z. B. Stream-Titel',
    'empty': 'leer',
    'empty deck': 'leeres Deck',
    'even': 'ausgeglichen',
    'exactly': 'genau',
    'exactly this version': 'genau diese Version',
    'expired': 'abgelaufen',
    'exporting': 'wird exportiert',
    'fills a gap:': 'füllt eine Lücke:',
    'first card': 'erste Karte',
    'free slot': 'freier Platz',
    'from all cards': 'aus allen Karten',
    'from your collection': 'aus deiner Sammlung',
    'front': 'Vorderseite',
    'go back to it': 'zurück dorthin',
    'got less out than you paid': 'weniger rausgeholt als bezahlt',
    'got more out than you paid': 'mehr rausgeholt als bezahlt',
    'how many cards in which value range': 'wie viele Karten in welchem Wertebereich',
    'how many packs in which value range': 'wie viele Packs in welchem Wertebereich',
    'images': 'Bilder',
    'images in own language': 'Bilder in eigener Sprache',
    "import a friend's list": 'Freundesliste importieren',
    'importing': 'wird importiert',
    'in boosters': 'in Boostern',
    'in my lists': 'in meinen Listen',
    'in other decks': 'in anderen Decks',
    'in the other': 'im anderen',
    'in your collection': 'in deiner Sammlung',
    'includes': 'enthält',
    "isn't installed on your PC.": 'ist bei dir nicht installiert.',
    'last': 'zuletzt',
    'last 90 days': 'letzte 90 Tage',
    'left': 'links',
    'less than you paid.': 'weniger als bezahlt.',
    'light is good': 'Licht passt',
    'loading card database': 'Kartendatenbank wird geladen',
    'loading image …': 'Bild lädt …',
    'loading images': 'Bilder werden geladen',
    'loading …': 'lädt …',
    'mana symbols': 'Mana-Symbole',
    'manually only': 'nur manuell',
    'matching cards': 'passende Karten',
    'matching color identity': 'passend zur Farbidentität',
    'min left': 'Min.',
    'missing everywhere': 'fehlt überall',
    'missing only': 'nur fehlende',
    'mixed': 'gemischt',
    'more than you paid.': 'mehr als bezahlt.',
    'most similar first': 'die ähnlichsten zuerst',
    'multicolored': 'mehrfarbig',
    'needs the card database': 'braucht die Kartendatenbank',
    'never': 'noch nie',
    'new': 'neu',
    'new – not saved yet': 'neu – noch nicht gespeichert',
    'no camera': 'keine Kamera',
    'no card': 'keine Karte',
    'no card in frame, idle': 'kein Karten-Umriss, Suche ruht',
    'no cards of your own': 'keine eigenen Karten',
    'no folder': 'ohne Ordner',
    'no glare': 'keine Spiegelung',
    'no matching card in the downloaded sets': 'keine passende Karte in den geladenen Sets',
    'no name': 'ohne Namen',
    'no other printings': 'keine anderen Drucke',
    'no price': 'kein Preis',
    'no sets': 'keine Sets',
    'no sets downloaded yet': 'noch keine Sets geladen',
    'no spending entered': 'kein Einsatz eingetragen',
    'no supertype': 'ohne Übertyp',
    'no title': 'kein Titel',
    'no types': 'keine Typen',
    'none of your friends has it': 'hat keiner deiner Freunde',
    'none selected = all colors': 'keine gewählt = alle Farben',
    'none selected = all, several = all must match': 'keine gewählt = alle, mehrere = alle müssen passen',
    'none yet': 'noch keiner',
    'none – just add (free slot)': 'keine – nur hinzufügen (freier Platz)',
    'none – more info comes from Scryfall (not available offline)': 'keine – weitere Infos kommen von Scryfall (offline nicht verfügbar)',
    'not checked yet': 'noch nicht geprüft',
    'not in boosters': 'nicht in Boostern',
    'not in collection': 'nicht in der Sammlung',
    'not in the deck': 'nicht im Deck',
    'not loaded from Scryfall yet': 'noch nicht von Scryfall geladen',
    "not loaded – comes with the game's data": 'nicht geladen – kommt mit den Daten des Spiels',
    'nothing': 'nichts',
    'nothing entered yet': 'noch nichts eingetragen',
    'nothing selected yet': 'noch nichts gewählt',
    'of the cards you add': 'der Karten, die du hinzufügst',
    'of your copy': 'deines Exemplars',
    'off': 'aus',
    'older cards': 'ältere Karten',
    'older cards without additions': 'ältere Karten ohne Zugänge',
    'older cards: ': 'ältere Karten: ',
    'on': 'an',
    'on close': 'beim Schließen',
    'on my wishlist': 'auf meiner Wunschliste',
    'on start': 'beim Start',
    'once a day (on start)': 'einmal am Tag (beim Start)',
    'once a week': 'einmal pro Woche',
    'one exact printing': 'genau ein Druck',
    'one swap per row: left out, right in': 'je Zeile ein Tausch: links raus, rechts rein',
    'only': 'nur',
    'only cards in these colors': 'nur Karten in diesen Farben',
    'only cards in …': 'nur Karten in …',
    'only checked cards': 'nur angehakte Karten',
    'only printing': 'einziger Druck',
    'only …': 'nur …',
    'open →': 'öffnen →',
    'opened': 'hat geöffnet',
    'opening …': 'wird geöffnet …',
    'optional – what exactly?': 'optional – was genau?',
    'other drive': 'anderes Laufwerk',
    'other version': 'andere Version',
    'out': 'weg',
    'own choice': 'eigene Wahl',
    'own list': 'eigene Liste',
    'owned': 'davon da',
    'owned by': 'hat',
    'paused': 'angehalten',
    'per pack': 'pro Pack',
    'per € spent': 'pro € Einsatz',
    'pin this row': 'diese Zeile anpinnen',
    'played a lot': 'wird oft gespielt',
    'plays': 'spielt',
    'posted on': 'ausgelegt am',
    'pretty even': 'ziemlich ausgeglichen',
    'private': 'privat',
    'quick check': 'Kurzprüfung',
    'reading …': 'wird gelesen …',
    'ready – installing restarts': 'bereit – installieren startet neu',
    'release = take out': 'loslassen = herausnehmen',
    'removing': 'wird entfernt',
    "required, can't be turned off": 'nötig, lässt sich nicht abwählen',
    'right': 'rechts',
    'rises above': 'steigt über',
    'running': 'läuft',
    'same disk as your data': 'gleiche Festplatte wie die Daten',
    'selected': 'gewählt',
    'shared': 'geteilt',
    'shared with friends': 'mit Freunden geteilt',
    'shared with friends – encrypted, visible only to them': 'mit Freunden geteilt – verschlüsselt, nur für sie sichtbar',
    'shares nothing yet': 'teilt noch nichts',
    'sharp': 'scharf',
    'since ': 'seit ',
    'skipped': 'übersprungen',
    'sorted by how many of your cards fit': 'sortiert danach, wie viele deiner Karten dazu passen',
    'swap out another card …': 'andere Karte raus …',
    'swapped': 'getauscht',
    'switch →': 'wechseln →',
    'symbols': 'Symbole',
    "that you don't have yet": 'die du noch nicht hast',
    'the lists you share': 'die Listen, die du teilst',
    'the one I have most of': 'die, von der ich am meisten habe',
    'their lists': 'seine Listen',
    'to everyone': 'an alle',
    'today': 'heute',
    'triggered': 'ausgelöst',
    'triggered first': 'ausgelöste zuerst',
    'unchanged, no new search': 'unverändert, keine neue Suche',
    'untitled': 'ohne Titel',
    'up to date': 'aktuell',
    'updating prices': 'Preise werden aktualisiert',
    'vertical ↕': 'vertikal ↕',
    'via the server': 'über den Server',
    'vs. your average: ': 'im Vergleich zu deinem Schnitt: ',
    'waiting for an answer': 'wartet auf Antwort',
    'waiting …': 'wartet …',
    'wants to be your friend': 'möchte dein Freund sein',
    'when opened': 'beim Öffnen',
    'whole image': 'ganzes Bild',
    'without ': 'ohne ',
    'without lands': 'ohne Länder',
    "you don't own it yet": 'hast du noch nicht',
    'you get': 'du bekommst',
    'you get ': 'du bekommst ',
    'you own it': 'hast du',
    'you pay': 'du zahlst',
    'your artist name': 'dein Künstlername',
    'your library': 'deine Bibliothek',
    'your name and your card back': 'deinen Namen und deine Kartenrückseite',
    'your profile (Instagram, shop …)': 'dein Profil (Instagram, Shop …)',
    'zoom to frame': 'auf Rahmen zoomen',
    '{n} cards in this log': '{n} Karten in diesem Log',
    'Ø 7 days': 'Ø 7 Tage',
    'Ø mana value': 'Ø Manawert',
    'Ø per pack': 'Ø pro Pack',
    'Ø value per pack by log': 'Ø Wert pro Pack je Log',
    '“All cards” needs the card database (about 75 MB). It is being downloaded now – afterwards the mode works offline too.': '„Alle Karten“ braucht die Kartendatenbank (ca. 75 MB). Sie wird jetzt heruntergeladen – danach funktioniert der Modus auch offline.',
    "“All cards” needs the game's data – load it via the game button at the top left.": '„Alle Karten“ braucht die Daten des Spiels – oben links über den Spielknopf laden.',
    '“Create deck” builds a rough draft from your cards (plus basic lands) – then fine-tune it in the deck builder.': '„Als Deck anlegen“ baut einen Rohentwurf aus deinen Karten (plus Standardländer) – den passt du dann im Deckbau an.',
    '“I give this” exists in trade logs (New log → Scan a trade).': '„Gebe ich weg“ gibt es in Tausch-Logs (Neues Log → Tausch scannen).',
    '“Undo trade”: the cards you gave come back, the ones you got leave – as before the trade.\n“Delete entry only”: the trade stays valid, all cards stay as they are.': '„Tausch zurücknehmen“: die abgegebenen Karten kommen zurück, die erhaltenen gehen raus – wie vor dem Tausch.\n„Nur Eintrag löschen“: der Tausch bleibt gültig, alle Karten bleiben, wie sie sind.',
    "“counts as pack”: included in Ø value per pack, pack values and pack count – that's what the stats show by default. You can still switch each type on or off in the stats.": '„zählt als Pack“: fließt in Ø Wert pro Pack, Pack-Werte und Anzahl Packs ein – so zeigt es die Statistik standardmäßig. In der Statistik lässt sich jeder Typ trotzdem einzeln an- oder abwählen.',
    '€ per card': '€ pro Karte',
    '€ per pack': '€ pro Pack',
    '● running · ': '● läuft · ',
    '● unsaved': '● ungespeichert',
    '✓ = you already own it': '✓ = hast du schon',
    '✓ Applied and saved.': '✓ Übernommen und gespeichert.',
    '✓ Copied – now paste it (Ctrl+V).': '✓ In der Zwischenablage – jetzt einfügen (Strg+V).',
    '✓ In the clipboard – e.g. paste it in Moxfield under “Import”.': '✓ In der Zwischenablage – z. B. bei Moxfield unter „Import“ einfügen.',
    '✓ Phone is the camera': '✓ Handy ist die Kamera',
    '✓ exactly this printing in the collection · ≈ other printing · ⚑ in a built deck · ✗ missing': '✓ genau dieser Druck in der Sammlung · ≈ anderer Druck · ⚑ steckt in einem gebauten Deck · ✗ fehlt',
    '✕  back to search': '✕  zurück zur Suche',
    '＋ all': '＋ alle',
    '＋ any': '＋ beliebige',
    '＋ this one': '＋ diese',
    # sync (net/sync_ctl.py, test build)
    'A newer Bent°Corner wrote here – please update': 'Ein neueres Bent°Corner hat hier geschrieben – bitte aktualisieren',
    'Offline – syncs again later': 'Offline – gleicht später wieder ab',
    'Enough syncing for today – continues tomorrow': 'Für heute genug abgeglichen – geht morgen weiter',
    'Sync paused on the server – continues later': 'Abgleich am Server pausiert – geht später weiter',
    'Another device is writing – tries again shortly': 'Ein anderes Gerät schreibt gerade – gleich noch einmal',
    'Sync did not work – tries again later': 'Abgleich hat nicht geklappt – später noch einmal',
    # Settings → Your devices (ui/qsync.py, test build; legal's wording 03.11.)
    'Your devices': 'Deine Geräte',
    'Sync': 'Abgleich',
    'Sync with my devices': 'Mit meinen Geräten abgleichen',
    'What you already have is kept.': 'Was du schon hast, bleibt erhalten.',
    'Syncing …': 'Abgleich läuft …',
    'Not synced yet': 'Noch nicht abgeglichen',
    'Last synced just now': 'Gerade abgeglichen',
    'Sync now': 'Jetzt abgleichen',
    "Your online backup is still stored, encrypted, on our server. If you delete it now, it's gone at once (in the server backups for up to 4 more weeks, encrypted). If you keep it, it's deleted 6 months after the last sync.": 'Deine Online-Sicherung liegt noch verschlüsselt auf unserem Server. Löschst du sie jetzt, ist sie sofort weg (in den Server-Sicherungen noch bis zu 4 Wochen, verschlüsselt). Behältst du sie, wird sie 6 Monate nach dem letzten Abgleich gelöscht.',
    'Delete online backup': 'Online-Sicherung löschen',
    'Keep': 'Behalten',
    'Couple a device': 'Gerät koppeln',
    'Show a code here and enter it on your phone in the Bent°Corner web app – then both stay in sync.': 'Zeig hier einen Code und gib ihn am Handy in der Bent°Corner-Web-App ein – danach bleiben beide abgeglichen.',
    'Coupled ✓': 'Gekoppelt ✓',
    'Making a code …': 'Code wird erstellt …',
    "This device isn't in the list any more.": 'Dieses Gerät steht nicht mehr in der Liste.',
    "The device list changed – please look again.": "Die Geräteliste hat sich geändert – bitte schau noch einmal.",
    "A device on the server isn't in your own device list – nothing was changed. Try again in a minute.":
        'Ein Gerät auf dem Server steht nicht in deiner eigenen Geräteliste – nichts wurde geändert. Versuch es in einer Minute noch einmal.',
    "This device's key file can't be read right now – perhaps a virus scanner or OneDrive is holding it. Nothing was changed; Bent°Corner tries again by itself.":
        "Die Schlüsseldatei dieses Geräts lässt sich gerade nicht lesen – vielleicht hält sie ein Virenscanner oder OneDrive fest. Es wurde nichts geändert; Bent°Corner versucht es von selbst wieder.",
    "Your devices are syncing right now – nothing was changed. Try again in a minute.": "Deine Geräte gleichen gerade ab – es wurde nichts geändert. Versuch es in einer Minute noch einmal.",
    'This device syncs first – then the code comes …': 'Dieses Gerät gleicht zuerst ab – dann kommt der Code …',
    "Couldn't sync this device first – no code yet. Try again once you're online.":
        'Dieses Gerät konnte vorher nicht abgleichen – noch kein Code. Versuch es nochmal, wenn du online bist.',
    'Hide': 'Verbergen',
    "Enter this code only on your own devices – don't show or send it to anyone. It works for 10 minutes and only once.": 'Gib diesen Code nur auf deinen eigenen Geräten ein – zeig oder schick ihn niemandem. Er gilt 10 Minuten und nur einmal.',
    'The device the code is entered on gets access to your whole online backup and your friends – as if it were you.': 'Das Gerät, auf dem der Code eingegeben wird, bekommt Zugang zu deiner ganzen Online-Sicherung und zu deinen Freunden – so, als wärst du es.',
    'The code has expired – make a new one.': 'Der Code ist abgelaufen – mach einen neuen.',
    'Show a code for a new device': 'Code für ein neues Gerät zeigen',
    'Online backup deleted': 'Online-Sicherung gelöscht',
    'Not available in this version.': 'In dieser Fassung nicht verfügbar.',
}

RULES = [
    ('full\\ search\\ \\((.+?)\\ cores\\)', 'volle Suche (\\1 Kerne)'),
    ('(.+?)\\ \\ \\ ·\\ \\ \\ (.+?)\\ \\#(.+?)\\ \\ \\ ·\\ \\ \\ (.+?)\\ \\ \\ ·\\ \\ \\ read:\\ (.+?)\\ \\ \\ ·\\ \\ \\ (.+?)\\ ms', '\\1   ·   \\2 #\\3   ·   \\4   ·   gelesen: \\5   ·   \\6 ms'),
    ('≈\\ (.+?)\\ cards\\ ·\\ ≈\\ (.+?)\\ ·\\ ≈\\ (.+?)', '≈ \\1 Karten · ≈ \\2 · ≈ \\3'),
    ("Value\\ <b\\ style='color:\\#62f2ff'>(.+?)</b>", "Wert <b style='color:#62f2ff'>\\1</b>"),
    ("Value\\ <b\\ style='color:\\#f2f2f2'>(.+?)</b>", "Wert <b style='color:#f2f2f2'>\\1</b>"),   # greyscale (Sessions page)
    ('Pack\\ (.+?):\\ (.+?)\\ cards\\ ·\\ (.+?)', 'Pack \\1: \\2 Karten · \\3'),
    ('Camera\\ delivers\\ only\\ (.+?)\\ frames/s\\ –\\ make\\ the\\ room\\ brighter\\ or\\ pick\\ a\\ lower\\ resolution\\ \\(1280×720\\)\\ under\\ Settings\\ →\\ Camera\\.', 'Kamera liefert nur \\1 Bilder/s – Raum heller machen oder unter Einstellungen → Kamera eine kleinere Auflösung (1280×720) wählen.'),
    ('Camera\\ only\\ delivers\\ (.+?)×(.+?)\\ –\\ is\\ it\\ still\\ open\\ in\\ another\\ program\\ \\(e\\.g\\.\\ Logitech\\ software,\\ OBS\\)\\?\\ Close\\ it\\ and\\ click\\ ↻\\ in\\ Settings\\.', 'Kamera liefert nur \\1×\\2 – ist sie noch in einem anderen Programm offen (z. B. Logitech-Software, OBS)? Das schließen und unter Einstellungen auf ↻ klicken.'),
    ('(.+?)\\ \\ \\ ·\\ \\ \\ (.+?)\\ matches\\ \\ \\ ·\\ \\ \\ (.+?)\\ ms\\ \\ \\ ·\\ \\ \\ (.+?)', '\\1   ·   \\2 Treffer   ·   \\3 ms   ·   \\4'),
    ('\\ ·\\ pack\\ (\\d+),\\ card\\ (\\d+)', ' · Pack \\1, Karte \\2'),   # scan tile: edit a card of an older pack
    ('\\ ·\\ card\\ (.+?)', ' · Karte \\1'),
    ('Edit\\ card(.+?)', 'Karte bearbeiten\\1'),
    ('(.+?)\\ versions\\ in\\ the\\ loaded\\ sets\\ ·\\ searching\\ Scryfall\\ for\\ more\\ …', '\\1 Versionen in den geladenen Sets · weitere werden auf Scryfall gesucht …'),
    ('(.+?)\\ versions\\ in\\ the\\ loaded\\ sets\\ ·\\ searching\\ all\\ sets\\ for\\ more\\ …', '\\1 Versionen in den geladenen Sets · weitere werden in allen Sets gesucht …'),
    ('(.+?)\\ matches\\ in\\ the\\ loaded\\ sets\\.', '\\1 Treffer in den geladenen Sets.'),
    ("This\\ printing\\ doesn't\\ exist\\ in\\ (.+?)\\ –\\ English\\ chosen\\.", 'Diesen Druck gibt es nicht auf \\1 – Englisch gewählt.'),
    ('(.+?)\\ cards\\ ·\\ (.+?)\\ MB\\ of\\ 20\\ MB', '\\1 Karten · \\2 MB von 20 MB'),
    ('Restored:\\ “(.+?)”', 'Wiederhergestellt: „\\1“'),
    ('Prices\\ from\\ (.+?)\\ ·\\ (.+?)\\ on\\ disk\\ ·\\ ≈\\ (.+?)\\ memory', 'Preise vom \\1 · \\2 auf der Festplatte · ≈ \\3 Arbeitsspeicher'),
    ('Remove\\ all\\ (.+?)\\ sets\\ of\\ group\\ (.+?)\\?\\\n\\\n(.+?)\\\n\\\nThe\\ card\\ images\\ will\\ be\\ deleted\\ \\((.+?)\\)\\.', 'Alle \\1 Sets der Gruppe \\2 entfernen?\n\n\\3\n\nDie Kartenbilder werden gelöscht (\\4).'),
    ('Remove\\ (.+?)\\ \\((.+?)\\)\\?\\\n\\\nThe\\ card\\ images\\ will\\ be\\ deleted\\ \\((.+?)\\)\\.\\ You\\ can\\ download\\ the\\ set\\ again\\ at\\ any\\ time\\.', '\\1 (\\2) entfernen?\n\nDie Kartenbilder werden gelöscht (\\3). Du kannst das Set jederzeit wieder herunterladen.'),
    ('(.+?)\\ is\\ ready\\ –\\ open\\ it\\ with\\ the\\ game\\ button\\ at\\ the\\ top\\ left\\.', '\\1 ist bereit – oben links über den Spielknopf öffnen.'),
    ('(.+?)\\ cards\\ ready\\.\\ Hold\\ a\\ card\\ in\\ the\\ frame\\.', '\\1 Karten bereit. Karte in den Rahmen halten.'),
    ('The\\ log\\ from\\ (.+?)\\ is\\ still\\ open\\ \\((.+?)\\ packs,\\ (.+?)\\)\\.', 'Das Log vom \\1 ist noch offen (\\2 Packs, \\3).'),
    ('(.+?)\\ packs\\ planned', '\\1 Packs geplant'),
    ('(.+?)\\ packs\\ ·\\ (.+?)\\ cards\\ ·\\ Mythic\\ (.+?)\\ ·\\ Rare\\ (.+?)\\ ·\\ Foil\\ (.+?)', '\\1 Packs · \\2 Karten · Mythic \\3 · Rare \\4 · Foil \\5'),
    ('“(.+?)”\\ removed\\ from\\ the\\ log', '„\\1“ aus dem Log genommen'),
    ('Pack\\ (.+?)\\ deleted', 'Pack \\1 gelöscht'),
    ('List\\ “(.+?)”\\ created\\ –\\ Library\\ →\\ Lists', 'Liste „\\1“ angelegt – Bibliothek → Listen'),
    ('\\ \\ \\ \\(log\\ (.+?)\\)', '   (Log \\1)'),
    ('Camera\\ (.+?)', 'Kamera \\1'),
    ("Camera\\ can't\\ be\\ opened\\ yet,\\ retrying\\ \\((.+?)/5\\)\\ …", 'Kamera lässt sich noch nicht öffnen, neuer Versuch (\\1/5) …'),
    ('Several\\ printings\\ possible\\ \\((.+?)\\)\\ –\\ please\\ pick', 'Mehrere Drucke möglich (\\1) – bitte auswählen'),
    ('unclear:\\ (.+?)\\ …\\ \\ \\ ·\\ \\ \\ (.+?)\\ ms', 'unklar: \\1 …   ·   \\2 ms'),
    ('not\\ recognized\\ \\ \\ ·\\ \\ \\ read:\\ (.+?)\\ (.+?)\\ \\ \\ ·\\ \\ \\ (.+?)\\ ms', 'nicht erkannt   ·   gelesen: \\1 \\2   ·   \\3 ms'),
    ('(.+?)\\ ·\\ which\\ printing\\?\\ \\(reading\\ the\\ collector\\ line\\ …\\)', '\\1 · welcher Druck? (Sammler-Zeile wird gelesen …)'),
    ('(.+?)\\ printings', '\\1 Drucke'),
    ('\\ ·\\ first\\ printed\\ (.+?)\\ in\\ (.+?)', ' · erstmals \\1 in \\2'),
    ('Searching\\ Scryfall\\ for\\ “(.+?)”\\ …', 'Suche „\\1“ auf Scryfall …'),
    ('Searching\\ all\\ sets\\ for\\ “(.+?)”\\ …', 'Suche „\\1“ in allen Sets …'),
    ('✓\\ (.+?)\\ cards\\ saved:\\ (.+?)', '✓ \\1 Karten gespeichert: \\2'),
    ('(.+?)\\ cards\\ ·\\ as\\ of\\ (.+?)\\ ·\\ (.+?)', '\\1 Karten · Stand \\2 · \\3'),
    ('<b>Downloaded</b>\\ ·\\ (.+?)\\ sets,\\ (.+?)\\ active\\ ·\\ ≈\\ <b>(.+?)</b>\\ memory\\ ·\\ (.+?)\\ disk', '<b>Heruntergeladen</b> · \\1 Sets, \\2 aktiv · ≈ <b>\\3</b> Arbeitsspeicher · \\4 Festplatte'),
    ('(.+?)\\ cards\\ ·\\ prices\\ (.+?)', '\\1 Karten · Preise \\2'),
    ('Cancelling\\ (.+?)\\ …', '\\1 wird abgebrochen …'),
    ('…\\ and\\ (.+?)\\ more\\ –\\ Lists\\ &\\ Orbit\\ →\\ Wishlist\\.', '… und \\1 weitere – Listen & Orbit → Wunschliste.'),
    ('(.+?)\\ price\\ alerts\\ triggered\\ –\\ Lists\\ &\\ Orbit\\ →\\ Price\\ alerts', '\\1 Preisalarme ausgelöst – Listen & Orbit → Preisalarme'),
    ("Block\\ (.+?)\\?\\ You\\ won't\\ get\\ anything\\ from\\ this\\ ID\\ any\\ more\\ –\\ not\\ even\\ new\\ requests\\ –\\ and\\ their\\ lists\\ disappear\\.\\ You\\ can\\ undo\\ this\\ in\\ your\\ profile\\.", '\\1 blockieren? Du bekommst nichts mehr von dieser ID – auch keine neuen Anfragen –, seine Listen verschwinden. Aufheben geht im Profil.'),
    ('Message\\ from\\ the\\ Bent°Corner\\ team\\ –\\ see\\ profile\\ \\((.+?)\\ new\\)', 'Nachricht vom Bent°Corner-Team – siehe Profil (\\1 neu)'),
    ('Bent°Corner\\ (.+?)\\ is\\ out\\ –\\ download\\ it\\ under\\ Settings\\ →\\ Updates\\.', 'Bent°Corner \\1 ist da – laden unter Einstellungen → Updates.'),
    ('(.+?)\\ more\\ in\\ the\\ queue', 'danach noch \\1 in der Warteschlange'),
    ('done\\ in\\ about\\ (.+?)\\ \\(≈\\ (.+?)\\)', 'fertig in ca. \\1 (≈ \\2 Uhr)'),
    ('Spent\\ (.+?)', 'Ausgaben \\1'),
    ('\\ ·\\ spent\\ (.+?)\\ ·\\ balance\\ ', ' · Einsatz \\1 · Bilanz '),
    ('Biggest\\ hit:\\ <b>(.+?)</b>\\ (.+?)', 'Biggest Hit: <b>\\1</b> \\2'),
    ('Delete\\ pack\\ (.+?)\\ with\\ all\\ cards\\?', 'Pack \\1 mit allen Karten löschen?'),
    ('(.+?)\\ cards\\ from\\ it\\ are\\ in\\ your\\ collection\\.', '\\1 Karten daraus sind in deiner Sammlung.'),
    ('<b>Collection</b>:\\ (.+?)\\ cards\\ \\((.+?)\\ different\\)\\ ·\\ value\\ <b>(.+?)</b>', '<b>Sammlung</b>: \\1 Karten (\\2 verschiedene) · Wert <b>\\3</b>'),
    ('(.+?)\\ rows\\ exported:\\ (.+?)', '\\1 Zeilen exportiert: \\2'),
    ('(.+?)\\ already\\ contains\\ Bent°Corner\\ data\\.\\\n\\\nUse\\ it\\?\\ Your\\ current\\ data\\ stays\\ in\\ the\\ old\\ place\\.', 'In \\1 liegen schon Daten von Bent°Corner.\n\nDiese verwenden? Deine jetzigen Daten bleiben am alten Ort.'),
    ('\\ ·\\ image\\ confirmed\\ \\((.+?)\\)', ' · Bild bestätigt (\\1)'),
    ('image\\ match\\ \\((.+?)\\ points,\\ (.+?)\\ images\\)', 'Bildvergleich (\\1 Punkte, \\2 Bilder)'),
    ('(.+?)\\ versions\\ ·\\ (.+?)\\ of\\ them\\ only\\ on\\ Scryfall\\ \\(online\\)\\.', '\\1 Versionen · \\2 davon nur auf Scryfall (online).'),
    ('Scryfall\\ unreachable:\\ (.+?)', 'Scryfall nicht erreichbar: \\1'),
    ('(.+?)\\ versions\\ ·\\ (.+?)\\ of\\ them\\ from\\ sets\\ not\\ downloaded\\.', '\\1 Versionen · \\2 davon aus nicht geladenen Sets.'),
    ('(.+?)\\ matches\\ on\\ Scryfall\\.', '\\1 Treffer auf Scryfall.'),
    ('(.+?)\\ matches\\ in\\ all\\ sets\\.', '\\1 Treffer in allen Sets.'),
    ('Cost/pack\\ (.+?)', 'Kosten/Pack \\1'),
    ('(.+?)\\ packs\\ ·\\ (.+?)\\ cards\\ ·\\ value\\ (.+?)', '\\1 Packs · \\2 Karten · Wert \\3'),
    ('\\ ·\\ language\\ index\\ with\\ (.+?)\\ printings', ' · Sprachverzeichnis mit \\1 Drucken'),
    ('Set\\ list\\ updated:\\ (.+?)\\ sets\\.', 'Set-Liste aktualisiert: \\1 Sets.'),
    ('(.+?)\\ sets\\ queued:\\ ', '\\1 Sets in der Warteschlange: '),
    ('(.+?):\\ prices\\ and\\ card\\ list\\ updated\\.', '\\1: Preise und Kartenliste aktualisiert.'),
    ('(.+?)\\ cancelled\\.', '\\1 abgebrochen.'),
    ('New\\ lists\\ from\\ (.+?)', 'Neue Listen von \\1'),
    ('(.+?)\\ is\\ sharing\\ their\\ collection\\ with\\ you\\ –\\ see\\ Trade', '\\1 teilt die eigene Sammlung mit dir – siehe Tausch'),
    ('Update\\ (.+?)\\ is\\ downloaded\\ –\\ install\\ it\\ with\\ the\\ download\\ button\\ at\\ the\\ top\\.', 'Update \\1 ist geladen – oben im Download-Knopf installieren.'),
    ('Update\\ not\\ installed:\\ (.+?)', 'Update nicht installiert: \\1'),
    ("Bent°Corner\\ is\\ now\\ on\\ (.+?)\\.\\ What's\\ new:", 'Bent°Corner ist jetzt auf \\1. Das ist neu:'),
    ('Deck\\ “(.+?)”\\ with\\ (.+?)\\ cards\\ created\\.', 'Deck „\\1“ mit \\2 Karten angelegt.'),
    ('Pack\\ (.+?)\\ ·\\ (.+?)\\ ·\\ (.+?)\\ cards', 'Pack \\1 · \\2 · \\3 Karten'),
    ('Export\\ failed:\\ (.+?)', 'Export fehlgeschlagen: \\1'),
    ('Export\\ (.+?)\\ sets:\\ (.+?)', '\\1 Sets exportieren: \\2'),
    ('Recognition\\ error\\ \\((.+?)\\)\\ –\\ continuing\\ …', 'Fehler beim Erkennen (\\1) – weiter …'),
    ('Text\\ recognition:\\ error\\ \\((.+?)\\)', 'Texterkennung: Fehler (\\1)'),
    ('Card\\ (.+?)', 'Karte \\1'),
    ('Card\\ database\\ ready:\\ (.+?)\\ cards,\\ (.+?)\\ language\\ entries\\.', 'Kartendatenbank fertig: \\1 Karten, \\2 Sprach-Einträge.'),
    ('Switching\\ to\\ (.+?)\\ …', 'Wechsle zu \\1 …'),
    ('Report\\ (.+?)', '\\1 melden'),
    ('Mailbox:\\ (.+?)', 'Briefkasten: \\1'),
    ('(.+?)\\ posted\\ a\\ binder\\ for\\ you\\ –\\ see\\ Profile', '\\1 hat einen Binder für dich ausgelegt – siehe Profil'),
    ("(.+?)\\ no\\ longer\\ shares\\ (.+?)\\ in\\ (.+?)\\ with\\ you\\ –\\ that's\\ why\\ it\\ disappeared\\ on\\ your\\ side\\.", '\\1 teilt \\2 in \\3 nicht mehr mit dir – darum ist es bei dir verschwunden.'),
    ('Report\\ not\\ sent:\\ (.+?)', 'Meldung nicht geschickt: \\1'),
    ('…\\ and\\ (.+?)\\ more\\ changes', '… und \\1 weitere Änderungen'),
    ('Move\\ all\\ data\\ \\((.+?)\\ GB\\)\\ to\\\n(.+?)\\?\\\n\\\nBent°Corner\\ closes\\ briefly\\ and\\ restarts\\ in\\ the\\ new\\ place\\.', 'Alle Daten (\\1 GB) nach\n\\2\nverschieben?\n\nBent°Corner schließt sich dafür kurz und startet danach am neuen Ort neu.'),
    ('(.+?)\\ cards\\ with\\ history\\ ·\\ as\\ of\\ (.+?)\\ ·\\ (.+?)\\ ·\\ source:\\ MTGJSON', '\\1 Karten mit Verlauf · Stand \\2 · \\3 · Quelle: MTGJSON'),
    ('(.+?):\\ downloaded\\.', '\\1: fertig geladen.'),
    ('(.+?)\\ cards\\ recognizable\\.', '\\1 Karten erkennbar.'),
    ('Friend\\ request\\ from\\ (.+?)\\ –\\ see\\ Profile', 'Freundschaftsanfrage von \\1 – siehe Profil'),
    ('(.+?)\\ accepted\\ your\\ request', '\\1 hat deine Anfrage angenommen'),
    ('(.+?)\\ declined', '\\1 hat abgelehnt'),
    ('Request\\ not\\ sent:\\ (.+?)', 'Anfrage nicht geschickt: \\1'),
    ('Seat\\ (.+?)', 'Platz \\1'),
    ('Prices\\ updated:\\ (.+?)\\ cards\\ \\(Cardmarket\\),\\ (.+?)\\ \\(TCGplayer\\)\\.', 'Preise aktualisiert: \\1 Karten (Cardmarket), \\2 (TCGplayer).'),
    ('Answer\\ not\\ sent:\\ (.+?)', 'Antwort nicht geschickt: \\1'),
    ('Prices\\ updated:\\ (.+?)\\ cards\\ \\(MTGJSON\\),\\ (.+?)\\ of\\ them\\ changed\\ in\\ loaded\\ sets\\.', 'Preise aktualisiert: \\1 Karten (MTGJSON), davon \\2 in geladenen Sets geändert.'),
    ('Lists\\ not\\ posted:\\ (.+?)', 'Listen nicht ausgelegt: \\1'),
    ("Taking\\ it\\ back\\ didn't\\ work:\\ (.+?)", 'Zurücknehmen hat nicht geklappt: \\1'),
    ('Price\\ history\\ ready:\\ (.+?)\\ cards\\ \\(90\\ days\\)\\.', 'Preisverlauf fertig: \\1 Karten (90 Tage).'),
    ("Price\\ history:\\ today's\\ prices\\ added\\ for\\ (.+?)\\ cards\\.", 'Preisverlauf: heutige Preise für \\1 Karten ergänzt.'),
    ('Collection\\ offline:\\ (.+?)\\ new\\ images\\ saved\\.', 'Sammlung offline: \\1 Bilder neu gespeichert.'),
    ('Lists\\ shared\\ –\\ with\\ (.+?)\\ friends', 'Listen geteilt – mit \\1 Freunden'),
    ('(.+?)\\ sets\\ exported\\ \\((.+?)\\ files\\):\\ (.+?)', '\\1 Sets exportiert (\\2 Dateien): \\3'),
    ('Binder\\ not\\ posted:\\ (.+?)', 'Binder nicht ausgelegt: \\1'),
    ('Binder\\ shared\\ –\\ with\\ (.+?)\\ friends', 'Binder geteilt – mit \\1 Freunden'),
    ('Imported:\\ (.+?)', 'Importiert: \\1'),
    ('(.+?)\\ failed', '\\1 fehlgeschlagen'),
    ('Binder\\ not\\ loaded:\\ (.+?)', 'Binder nicht geladen: \\1'),
    ('\\+(.+?)\\ cards\\ added\\ \\(worth\\ (.+?)\\ then\\)', '+\\1 Karten hinzugefügt (damals \\2)'),
    ('(.+?)\\ cards\\ without\\ history', '\\1 Karten ohne Verlauf'),
    ('below\\ (.+?)', 'unter \\1'),
    ('above\\ (.+?)', 'über \\1'),
    ('(.+?)\\ ·\\ Ø\\ 7\\ /\\ Ø\\ 30\\ days', '\\1 · Ø 7 / Ø 30 Tage'),
    ('(.+?)\\ ·\\ low\\ /\\ high\\ 30\\ days', '\\1 · Tief / Hoch 30 Tage'),
    ('Ø\\ 7\\ /\\ Ø\\ (.+?)\\ days', 'Ø 7 / Ø \\1 Tage'),
    ('drops\\ by\\ (.+?)\\ %', 'fällt um \\1 %'),
    ('rises\\ by\\ (.+?)\\ %', 'steigt um \\1 %'),
    ('(.+?)\\ now\\ costs\\ (.+?)\\ –\\ below\\ your\\ limit\\ of\\ (.+?)\\.', '\\1 kostet jetzt \\2 – unter deiner Grenze von \\3.'),
    ('(.+?)\\ now\\ costs\\ (.+?)\\ –\\ above\\ your\\ limit\\ of\\ (.+?)\\.', '\\1 kostet jetzt \\2 – über deiner Grenze von \\3.'),
    ('Low\\ /\\ high\\ (.+?)\\ days', 'Tief / Hoch \\1 Tage'),
    ('Price\\ alert\\ –\\ (.+?)', 'Preisalarm – \\1'),
    ('(.+?)\\ now\\ costs\\ (.+?)\\ \\((.+?)\\ %\\ since\\ (.+?)\\)\\.', '\\1 kostet jetzt \\2 (\\3 % seit \\4).'),
    ('Lots\\ of\\ (.+?)\\ creatures\\ that\\ make\\ each\\ other\\ stronger\\.', 'Viele Kreaturen vom Typ \\1, die sich gegenseitig stärken.'),
    ('(.+?)\\ cards', '\\1 Karten'),
    ('You\\ have\\ (.+?)\\ (.+?),\\ but\\ only\\ (.+?)\\ different\\ ones\\ –\\ a\\ deck\\ counts\\ each\\ card\\ only\\ once\\ \\(or\\ at\\ most\\ 4×\\)\\.', 'Du hast \\1 \\2, aber nur \\3 verschiedene – für ein Deck zählt jede Karte nur einmal (bzw. höchstens 4×).'),
    ('A\\ suggestion\\ needs\\ at\\ least\\ (.+?)\\ different\\ matching\\ cards\\ \\(without\\ lands\\)\\ –\\ you\\ have\\ (.+?)\\.', 'Für einen Vorschlag braucht es mindestens \\1 verschiedene passende Karten (ohne Länder) – du hast \\2.'),
    ('(.+?)\\ cards\\ of\\ your\\ collection\\ \\((.+?)\\ prints\\)\\ are\\ missing\\ from\\ the\\ card\\ database\\ –\\ it\\ is\\ probably\\ outdated\\ or\\ the\\ cards\\ came\\ in\\ with\\ wrong\\ IDs\\ \\(import\\)\\.\\ Update\\ it\\ under\\ Settings\\ →\\ Card\\ data\\.', '\\1 Karten deiner Sammlung (\\2 Drucke) fehlen in der Kartendatenbank – die Datenbank ist vermutlich veraltet oder die Karten kamen mit falschen IDs herein (Import). Einstellungen → Kartendaten aktualisieren.'),
    ('Of\\ (.+?)\\ different\\ (.+?)\\ only\\ (.+?)\\ are\\ legal\\ in\\ (.+?)\\ –\\ most\\ come\\ from\\ older\\ sets\\.\\ Try\\ “Casual”\\ or\\ an\\ older\\ format\\ \\(Pioneer,\\ Modern\\)\\.', 'Von \\1 verschiedenen \\2 sind nur \\3 in \\4 legal – die meisten stammen aus älteren Sets. Probier „Casual“ oder ein älteres Format (Pioneer, Modern).'),
    ('(.+?)\\ of\\ (.+?)\\ different\\ (.+?)\\ are\\ legal\\ in\\ (.+?)\\.', '\\1 von \\2 verschiedenen \\3 sind in \\4 legal.'),
    ('⇄\\ \\ Switch\\ (.+?)\\ cards\\ to\\ your\\ own\\ printings', '⇄  \\1 Karten auf deine eigenen Drucke umstellen'),
    ('Search\\ not\\ possible:\\ (.+?)', 'Suche nicht möglich: \\1'),
    ('In\\ deck:\\ <b>(.+?)×</b>', 'Im Deck: <b>\\1×</b>'),
    ('“(.+?)”\\ has\\ unsaved\\ changes\\.', '„\\1“ hat ungespeicherte Änderungen.'),
    ('Delete\\ “(.+?)”\\ for\\ good\\?', '„\\1“ endgültig löschen?'),
    (r"Delete (\d+) decks\? They go to the trash \(Logs → Trash\) for 60 days\.",
     r"\1 Decks löschen? Sie kommen für 60 Tage in den Papierkorb (Logs → Papierkorb)."),
    (r"(\d+) decks are in the trash\.", r"\1 Decks liegen im Papierkorb."),
    ('(.+?)\\ matching\\ cards\\ in\\ your\\ collection', '\\1 passende Karten in deiner Sammlung'),
    ('New\\ version:\\ “(.+?)”', 'Neue Version: „\\1“'),
    ('(.+?)\\ cards\\ from\\ the\\ deck', '\\1 Karten aus dem Deck'),
    ('(.+?)\\ cards\\ switched\\ to\\ your\\ own\\ printings\\.', '\\1 Karten auf eigene Drucke umgestellt.'),
    ('Checking\\ your\\ commander\\ candidates\\ on\\ EDHREC\\ …\\ \\((.+?)/(.+?)\\)', 'Prüfe deine Commander-Kandidaten bei EDHREC … (\\1/\\2)'),
    ('Offline\\ estimate:\\ (.+?)\\ %', 'Offline-Einschätzung: \\1 %'),
    ('At\\ most\\ (.+?)\\ at\\ once\\ –\\ remove\\ another\\ one\\ first\\.', 'Höchstens \\1 auf einmal – nimm erst einen anderen heraus.'),
    ('Suggestions\\ not\\ possible:\\ (.+?)', 'Vorschläge nicht möglich: \\1'),
    ('offline\\ estimate:\\ (.+?)\\ matching\\ cards\\ in\\ its\\ colors', 'offline geschätzt: \\1 passende Karten in seinen Farben'),
    ('(.+?)\\ cards\\ in\\ common\\ ·\\ (.+?)\\ only\\ in\\ A\\ ·\\ (.+?)\\ only\\ in\\ B', '\\1 Karten gemeinsam · \\2 nur in A · \\3 nur in B'),
    ('“(.+?)”\\ →\\ (.+?)', '„\\1“ → \\2'),
    ('“(.+?)”\\ without\\ folder', '„\\1“ ohne Ordner'),
    ("Deck\\ suggestions\\ from\\ your\\ collection\\ are\\ coming\\ later\\ for\\ (.+?)\\ –\\ here's\\ an\\ empty\\ deck\\ to\\ build\\ yourself\\.", 'Deck-Vorschläge aus der Sammlung kommen für \\1 später – hier ein leeres Deck zum Selberbauen.'),
    ('(.+?)\\ of\\ (.+?)', '\\1 von \\2'),
    ('Mana\\ value\\ (.+?)', 'Manawert \\1'),
    ('(.+?)\\ of\\ these\\ cards\\ are\\ pinned\\ to\\ a\\ specific\\ print\\.', '\\1 dieser Karten sind auf einen bestimmten Druck angepinnt.'),
    ('(.+?)\\ cards\\ missing,\\ about\\ (.+?)', 'fehlen \\1 Karten für ca. \\2'),
    ('Theme:\\ (.+?)\\ cards', 'Thema: \\1 Karten'),
    ('(.+?)\\ alternatives', '\\1 Alternativen'),
    ('(.+?)\\ decks\\ ·\\ win\\ rate\\ (.+?)\\ %\\ ·\\ top\\ cut\\ (.+?)\\ %\\ ·\\ meta\\ share\\ (.+?)\\ %', '\\1 Decks · Winrate \\2 % · Top-Cut \\3 % · Meta-Anteil \\4 %'),
    ('\\ …\\ and\\ (.+?)\\ more', ' … und \\1 weitere'),
    ('You\\ already\\ have\\ <b>(.+?)\\ %</b>\\ of\\ its\\ typical\\ deck\\ \\((.+?)\\ cards\\)', '<b>\\1 %</b> seines typischen Decks hast du schon (\\2 Karten)'),
    ('(.+?)\\ cards\\ not\\ found:\\ ', '\\1 Karten nicht gefunden: '),
    ('(.+?)\\ upgrades\\ from\\ your\\ collection', '\\1 Upgrades aus deiner Sammlung'),
    ('(.+?)\\ combos\\ in\\ the\\ deck', '\\1 Kombos im Deck'),
    ('…\\ and\\ (.+?)\\ more', '… und \\1 weitere'),
    ('(.+?)\\ decks', '\\1 Decks'),
    ('Bracket\\ (.+?)\\ \\(estimated\\)', 'Bracket \\1 (geschätzt)'),
    ('in\\ (.+?)\\ %\\ of\\ (.+?)\\ decks', 'in \\1 % der \\2-Decks'),
    ('\\ ·\\ synergy\\ (.+?)\\ %', ' · Synergie \\1 %'),
    ('(.+?)\\ cards\\ ·\\ (.+?)', '\\1 Karten · \\2'),
    ('\\+\\ (.+?)\\ from\\ (.+?)\\ to\\ (.+?)', '+ \\1 von \\2 an \\3'),
    ('\\(All:\\ (.+?)\\)', '(Alle: \\1)'),
    ('COUNTEROFFER\\ (.+?)', 'GEGENANGEBOT \\1'),
    ('(.+?)\\ gets', '\\1 bekommt'),
    ('…\\ and\\ (.+?)\\ more\\ \\(in\\ the\\ code\\)', '… und \\1 weitere (im Code enthalten)'),
    ('BALANCE\\ FOR\\ (.+?)', 'BILANZ FÜR \\1'),
    ('✓\\ (.+?)\\ decklists\\ on\\ the\\ clipboard\\ –\\ Moxfield\\ \\&\\ co\\.\\ import\\ one\\ deck\\ at\\ a\\ time,\\ so\\ paste\\ them\\ one\\ by\\ one\\.', '✓ \\1 Decklisten in der Zwischenablage – Moxfield & Co. importieren je ein Deck, also dort einzeln einfügen.'),
    ('✓\\ (.+?)\\ decklists\\ saved\\ in\\ ', '✓ \\1 Decklisten gespeichert in '),
    ('Exported:\\ (.+?)\\ entries\\ →\\ (.+?)', 'Exportiert: \\1 Einträge → \\2'),
    ('(.+?)\\ silent\\ backups', '\\1 stille Sicherungen'),
    ('(.+?)\\ crash\\ backups', '\\1 Absturz-Sicherungen'),
    ('Your\\ data:\\ (.+?)\\ cards\\ ·\\ (.+?)\\ MB\\ ·\\ last\\ backup:\\ (.+?)', 'Deine Daten: \\1 Karten · \\2 MB · letzte Sicherung: \\3'),
    ('(.+?)\\ cards\\ loaded\\ from\\ (.+?)\\ –\\ check\\ and\\ “Import”\\.', '\\1 Karten von \\2 geladen – prüfen und „Importieren“.'),
    ('<b>(.+?)</b>\\ cards\\ recognized\\ \\((.+?)\\ entries\\)', '<b>\\1</b> Karten erkannt (\\2 Einträge)'),
    ("Your\\ card\\ database\\ doesn't\\ know\\ the\\ set\\ (.+?)\\ yet\\ –\\ update\\ the\\ card\\ database\\ \\(Settings\\ →\\ Card\\ data\\)\\ and\\ import\\ again\\.", 'Das Set \\1 kennt deine Kartendatenbank noch nicht – Kartendatenbank aktualisieren (Einstellungen → Kartendaten) und nochmal importieren.'),
    ("Couldn't\\ back\\ up:\\ (.+?)", 'Konnte nicht sichern: \\1'),
    ('Restore\\ the\\ backup\\ with\\ (.+?)\\ cards\\ and\\ (.+?)\\ logs\\?\\\n\\\nYour\\ current\\ state\\ is\\ saved\\ automatically\\ first\\ \\(data/backups/auto\\)\\.\\ Bent°Corner\\ restarts\\ afterwards\\.', 'Sicherung mit \\1 Karten und \\2 Logs einspielen?\n\nDein jetziger Stand wird vorher automatisch gesichert (data/backups/auto). Bent°Corner startet danach neu.'),
    ("Couldn't\\ save:\\ (.+?)", 'Konnte nicht speichern: \\1'),
    ('(.+?)\\ cards\\ are\\ now\\ in\\ your\\ collection\\.', '\\1 Karten sind jetzt in deiner Sammlung.'),
    ('(.+?)\\ cards\\ on\\ the\\ wishlist\\.', '\\1 Karten auf der Wunschliste.'),
    ("Couldn't\\ read\\ the\\ file:\\ (.+?)", 'Konnte die Datei nicht lesen: \\1'),
    ('(.+?)\\ not\\ found', '\\1 nicht gefunden'),
    ('added\\ by\\ hand\\ ·\\ (.+?)', 'von Hand · \\1'),
    ('pulled\\ on\\ (.+?)', 'gezogen am \\1'),
    ('imported\\ on\\ (.+?)', 'importiert am \\1'),
    ('Add\\ \\((.+?)\\)', 'Hinzufügen (\\1)'),
    ('Together\\ (.+?)×\\ ·\\ (.+?)', 'Zusammen \\1× · \\2'),
    ('Loyalty\\ (.+?)', 'Loyalität \\1'),
    ('Defense\\ (.+?)', 'Verteidigung \\1'),
    ('<b>(.+?)</b>\\ cards\\ shown\\ ·\\ value\\ <b>(.+?)</b>', '<b>\\1</b> Karten angezeigt · Wert <b>\\2</b>'),
    ('(.+?)\\ entries', '\\1 Einträge'),
    ('Frame\\ (.+?)', 'Rahmen \\1'),
    ('Border\\ (.+?)', 'Rand \\1'),
    ('Loading\\ (.+?)\\ version\\ …', '\\1-Version wird geladen …'),
    ('\\ \\ —\\ \\ whole\\ collection:\\ (.+?)\\ cards\\ \\((.+?)\\ different\\)\\ ·\\ ', '  —  Sammlung gesamt: \\1 Karten (\\2 verschiedene) · '),
    ('\\ ·\\ the\\ first\\ (.+?)', ' · die ersten \\1'),
    ('No\\ (.+?)\\ version\\ found', 'Keine \\1-Version gefunden'),
    ('<b>(.+?)</b>\\ cards', '<b>\\1</b> Karten'),
    ('about\\ (.+?)\\ min\\ left', 'noch ca. \\1 Min.'),
    ('Step\\ (.+?)\\ of\\ 8', 'Schritt \\1 von 8'),
    ('Step\\ (\\d+)\\ of\\ (\\d+)', 'Schritt \\1 von \\2'),   # with the online backup's protection code step: 9 (06.11.)
    ('Turned\\ on\\.\\ Your\\ ID:\\ <b>(.+?)</b>\\ –\\ give\\ it\\ to\\ friends\\ who\\ want\\ to\\ add\\ you\\.\\ You\\ add\\ friends\\ in\\ your\\ profile\\.', 'Eingeschaltet. Deine ID: <b>\\1</b> – gib sie Freunden, die dich hinzufügen wollen. Freunde fügst du im Profil hinzu.'),
    ('Edit\\ in\\ (.+?)', 'In \\1 bearbeiten'),
    ('(.+?)\\ of\\ (.+?)\\ cards\\ owned', '\\1 von \\2 Karten da'),
    ('Page\\ (.+?)–(.+?)\\ of\\ (.+?)', 'Seite \\1–\\2 von \\3'),
    ('Delete\\ “(.+?)”\\?\\ Your\\ cards\\ stay\\ in\\ the\\ collection\\.', '„\\1“ löschen? Deine Karten bleiben in der Sammlung.'),
    ('(.+?)\\ missing\\ cards\\ added\\ to\\ the\\ wish\\ list', '\\1 fehlende Karten auf die Wunschliste gesetzt'),
    ('(.+?)\\ owned', '\\1 da'),
    ('(.+?)\\ missing', '\\1 fehlen'),
    ("(.+?)'s\\ binder", '\\1s Binder'),
    ('No\\ card\\ found\\ for\\ “(.+?)”\\ –\\ enter\\ only\\ the\\ card\\ name\\ \\(e\\.g\\.\\ Sol\\ Ring\\)\\.', 'Keine Karte gefunden für „\\1“ – nur den Kartennamen eingeben (z. B. Sol Ring).'),
    ('Add\\ all\\ (.+?)\\ prints', 'Alle \\1 Drucke einsetzen'),
    ('Add\\ all\\ (.+?)\\ results', 'Alle \\1 Treffer einsetzen'),
    ('(.+?)\\ cards\\ ·\\ davon\\ (.+?)\\ Kreaturen', '\\1 Karten · davon \\2 Kreaturen'),
    ('Break\\-even\\ \\(card\\ (.+?)\\)', 'Break-even (Karte \\1)'),
    ('\\(complete\\ set:\\ (.+?)\\)', '(komplettes Set: \\1)'),
    ('(.+?)\\ cards\\ →\\ “(.+?)”', '\\1 Karten → „\\2“'),
    ('(.+?)\\ cards\\ missing\\ ·\\ (.+?)', '\\1 Karten fehlen · \\2'),
    ('Missing\\ from\\ (.+?)', 'Fehlt aus \\1'),
    ('(.+?)\\ missing\\ cards\\ to\\ …', '\\1 fehlende Karten auf …'),
    ('Missing:\\ (.+?)', 'Fehlt: \\1'),
    ('For\\ (.+?)', 'Für \\1'),
    ('(.+?)\\ matching\\ cards\\ from\\ your\\ collection\\ in\\ its\\ colors', '\\1 passende Karten aus deiner Sammlung in seinen Farben'),
    ("Draft:\\ (.+?)\\ of\\ (.+?)\\ cards\\ –\\ (.+?)\\ missing\\.\\ Fill\\ up\\ in\\ the\\ deck\\ builder:\\ ⬆\\ Upgrades\\ or\\ “All\\ cards”\\ \\(including\\ cards\\ you\\ don't\\ own\\ yet\\)\\.", 'Rohentwurf: \\1 von \\2 Karten – es fehlen \\3. Auffüllen im Deckbau: ⬆ Upgrades oder „Alle Karten“ (auch Karten, die du noch nicht hast).'),
    ('(.+?)\\ of\\ them\\ for\\ (.+?)', 'davon \\1 für \\2'),
    ("Couldn't\\ create\\ the\\ folder:\\ (.+?)", 'Konnte den Ordner nicht anlegen: \\1'),
    ("Couldn't\\ rename:\\ (.+?)", 'Umbenennen ging nicht: \\1'),
    ('“(.+?)”\\ already\\ exists\\ –\\ replace\\ it\\?', '„\\1“ gibt es schon – ersetzen?'),
    ('On\\ –\\ (.+?)\\ place\\(s\\),\\ last\\ (.+?)\\.', 'An – \\1 Ort(e), zuletzt \\2.'),
    ('Save\\ (.+?)\\ text\\ files\\ …', '\\1 Textdateien speichern …'),
    ('(.+?)\\ lists', '\\1 Listen'),
    ('“(.+?)”\\ copied', '„\\1“ kopiert'),
    ('(.+?)\\ \\(copy\\)', '\\1 (Kopie)'),
    ('“(.+?)”\\ emptied', '„\\1“ geleert'),
    ('“(.+?)”: any version', '„\\1“: beliebige Version'),
    ('“(.+?)”: exactly this printing', '„\\1“: genau dieser Druck'),
    ('Delete\\ “(.+?)”\\?\\ The\\ cards\\ in\\ your\\ collection\\ stay\\.', '„\\1“ löschen? Die Karten in deiner Sammlung bleiben.'),
    ('(.+?)\\ alerts', '\\1 Alarme'),
    ('Remove\\ all\\ cards\\ from\\ “(.+?)”\\?', 'Alle Karten von „\\1“ herunternehmen?'),
    ('“(.+?)”\\ moved', '„\\1“ verschoben'),
    ('“(.+?)”\\ →\\ “(.+?)”\\ merged', '„\\1“ → „\\2“ zusammengeführt'),
    ('Move\\ all\\ cards\\ from\\ “(.+?)”\\ into\\ “(.+?)”\\?', 'Alle Karten von „\\1“ in „\\2“ übernehmen?'),
    ('Your\\ binders\\ ·\\ (.+?)', 'Deine Binder · \\1'),
    ('“(.+?)”\\ is\\ now\\ waiting\\ in\\ (.+?)\\.', '„\\1“ liegt jetzt in \\2 bereit.'),
    ('Requests\\ \\((.+?)\\ new\\)', 'Anfragen (\\1 neu)'),
    ('(.+?)\\ of\\ (.+?)\\ cards', '\\1 von \\2 Karten'),
    ('Posted\\ on\\ (.+?)\\ for\\ (.+?)\\ friends', 'Ausgelegt am \\1 für \\2 Freunde'),
    ('(.+?)\\ days\\ left', 'noch \\1 Tage'),
    ('(.+?)\\ changes\\ since', 'seitdem \\1 Änderungen'),
    ('(.+?)\\ friends', '\\1 Freunde'),
    ('✓\\ Automatic\\ backup\\ to\\ (.+?)\\ place\\(s\\)\\ ·\\ last\\ (.+?)', '✓ Automatische Sicherung an \\1 Ort(en) · zuletzt \\2'),
    ('Remove\\ (.+?)', '\\1 entfernen'),
    ('…\\ and\\ (.+?)\\ more\\ cards\\ \\(all\\ in\\ the\\ library\\)', '… und \\1 weitere Karten (alle in der Bibliothek)'),
    ('Card\\ data\\ ·\\ (.+?)', 'Kartendaten · \\1'),
    ('(.+?)\\ cards\\ with\\ details\\ saved', '\\1 Karten mit Details gespeichert'),
    ('last\\ (.+?)', 'zuletzt \\1'),
    ('Could\\ not\\ be\\ loaded:\\ (.+?)', 'Konnte nicht geladen werden: \\1'),
    ('(.+?)\\ of\\ (.+?)\\ images\\ saved', '\\1 von \\2 Bildern gespeichert'),
    ('all\\ languages\\ included\\ ·\\ (.+?)\\ prints', 'alle Sprachen dabei · \\1 Drucke'),
    ('(.+?)\\ sets\\ downloaded\\ ·\\ (.+?)\\ cards\\ recognizable\\ ·\\ (.+?)', '\\1 Sets geladen · \\2 Karten erkennbar · \\3'),
    ('up\\ to\\ date\\ \\((.+?)\\)', 'aktuell (\\1)'),
    ('Version\\ (.+?)\\ available', 'Version \\1 verfügbar'),
    ('Downloading\\ version\\ (.+?)\\ …\\ (.+?)\\ %', 'Version \\1 wird geladen … \\2 %'),
    ('Version\\ (.+?)\\ paused\\ at\\ (.+?)\\ %', 'Version \\1 pausiert bei \\2 %'),
    ('Version\\ (.+?)\\ ready', 'Version \\1 bereit'),
    ('Error:\\ (.+?)', 'Fehler: \\1'),
    ('loaded\\ ·\\ (.+?)\\ cards\\ ·\\ as\\ of\\ (.+?)\\ ·\\ (.+?)', 'geladen · \\1 Karten · Stand \\2 · \\3'),
    ('on\\ ·\\ (.+?)\\ cards\\ ·\\ as\\ of\\ (.+?)\\ ·\\ (.+?)', 'an · \\1 Karten · Stand \\2 · \\3'),
    ('Update\\ prices\\ of\\ all\\ (.+?)\\ sets', 'Preise aller \\1-Sets aktualisieren'),
    ('Remove\\ all\\ (.+?)\\ sets', 'Alle \\1-Sets entfernen'),
    ('Update\\ prices\\ and\\ card\\ list\\ of\\ (.+?)', 'Preise und Kartenliste von \\1 aktualisieren'),
    ('(.+?)\\ cards\\ ·\\ wants\\ (.+?)', '\\1 Karten · sucht \\2'),
    ("I\\ don't\\ know\\ “(.+?)”\\ –\\ please\\ use\\ the\\ exact\\ card\\ name\\.", '„\\1“ kenne ich nicht – bitte den genauen Kartennamen.'),
    ("(.+?)\\ isn't\\ sharing\\ anything\\ with\\ you\\ in\\ (.+?)\\ right\\ now\\.", '\\1 teilt in \\2 gerade nichts mit dir.'),
    ('“(.+?)”\\ is\\ now\\ on\\ “(.+?)”\\ \\((.+?)\\)', '„\\1“ steht jetzt auf „\\2“ (\\3)'),
    ('You\\ get\\ from\\ (.+?)', 'Du bekommst von \\1'),
    ('You\\ give\\ (.+?)', 'Du gibst \\1'),
    ("You\\ don't\\ have\\ (.+?)\\ in\\ (.+?)\\.", '\\1 hast du in \\2 nicht.'),
    ("(.+?)'s\\ collection", 'Sammlung von \\1'),
    ('(.+?)\\ of\\ them\\ your\\ friends\\ have', '\\1 davon haben Freunde'),
    ("Can't\\ switch\\ to\\ (.+?)\\ right\\ now\\ –\\ wait\\ for\\ the\\ running\\ tasks\\ first\\.", 'Wechseln zu \\1 geht gerade nicht – erst die laufenden Aufträge abwarten.'),
    ('you\\ pay\\ (.+?)', 'du zahlst \\1'),
    ('you\\ get\\ (.+?)', 'du bekommst \\1'),
    ('Trade\\ with\\ (.+?)\\ ·\\ Trade\\ ID\\ (.+?)', 'Tausch mit \\1 · Tausch-ID \\2'),
    ('plays\\ (.+?)', 'spielt \\1'),
    ('\\ ·\\ (.+?)\\ cards', ' · \\1 Karten'),
    ("You\\ don't\\ have\\ (.+?)\\ installed", '\\1 hast du nicht installiert'),
    ('you\\ give\\ (.+?),\\ you\\ get\\ (.+?)', 'du gibst \\1, du bekommst \\2'),
    ('Update\\ to\\ Bent°Corner\\ (.+?)', 'Update auf Bent°Corner \\1'),
    ('(.+?)\\ opened', '\\1 geöffnet'),
    ('(.+?)\\ freed', '\\1 freigegeben'),
    ('Total:\\ (.+?)\\ images\\ ·\\ (.+?)', 'Gesamt: \\1 Bilder · \\2'),
    ('Delete\\ images:\\ (.+?)\\?\\\nThey\\ are\\ loaded\\ again\\ when\\ needed\\ \\(internet\\ required\\)\\.', 'Bilder löschen: \\1?\nSie werden bei Bedarf wieder geladen (Internet nötig).'),
    ('(.+?)\\ is\\ counted\\ –\\ only\\ the\\ language\\ was\\ unclear\\.', '\\1 ist gezählt – nur die Sprache war nicht eindeutig lesbar.'),
    ('(.+?)\\ of\\ (.+?)\\ printings', '\\1 von \\2 Drucken'),
    ('Owned\\ (.+?)\\ (.+?)×', 'Besitz \\1 \\2×'),
    ('(.+?)\\ bundle\\ \\((.+?)\\)', '\\1-Paket (\\2)'),
    ('\\ ·\\ pack\\ (.+?)', ' · Pack \\1'),
    ('Moving\\ failed\\ –\\ your\\ data\\ stays\\ in\\ the\\ old\\ place\\.\\\n\\\n(.+?)', 'Verschieben fehlgeschlagen – deine Daten bleiben am alten Ort.\n\n\\1'),
    ("Can't\\ write\\ to\\ this\\ folder:\\ (.+?)", 'In diesen Ordner kann nicht geschrieben werden: \\1'),
    ('Moving\\ (.+?)\\ …', 'Verschiebe \\1 …'),
    ('Copying\\ (.+?)\\ of\\ (.+?)\\ files\\ …', 'Kopiere \\1 von \\2 Dateien …'),
    ('You\\ marked\\ <b>(.+?)</b>\\ cards\\ for\\ trade\\.\\ ', 'Du hast <b>\\1</b> Karten zum Tausch markiert. '),
    ('\\ ·\\ paid\\ (.+?)', ' · bezahlt \\1'),
    ('(.+?)\\ packs\\ ·\\ today\\ avg\\.\\ (.+?)', '\\1 Packs · heute Ø \\2'),
    ('(.+?)\\ packs\\ ·\\ total\\ (.+?)', '\\1 Packs · zusammen \\2'),
    ("You're\\ missing\\ <b>(.+?)</b>\\ cards\\ worth\\ about\\ <b>(.+?)</b>", 'Dir fehlen <b>\\1</b> Karten für ca. <b>\\2</b>'),
    ('\\ Best\\ match\\ right\\ now:\\ <b>(.+?)</b>\\.', ' Am besten passt gerade <b>\\1</b>.'),
    ('In\\ <b>(.+?)</b>\\ logs\\ you\\ opened\\ <b>(.+?)</b>\\ packs\\ with\\ <b>(.+?)</b>\\ cards\\.\\ Enter\\ what\\ you\\ paid\\ in\\ the\\ stream\\ info\\ –\\ then\\ your\\ balance\\ shows\\ up\\ here\\.', 'In <b>\\1</b> Logs hast du <b>\\2</b> Packs mit <b>\\3</b> Karten geöffnet. Trag in den Stream-Infos ein, was du bezahlt hast – dann steht hier deine Bilanz.'),
    ('across\\ (.+?)\\ packs', 'über \\1 Packs'),
    ('(.+?)\\ packs\\ with\\ a\\ card\\ worth\\ (.+?)\\+', '\\1 Packs mit einer Karte ab \\2'),
    ('(.+?)\\ packs\\ ·\\ avg\\.\\ (.+?)', '\\1 Packs · Ø \\2'),
    ('(.+?)\\ packs\\ ·\\ (.+?)\\ cards', '\\1 Packs · \\2 Karten'),
    ('Packs\\ with\\ a\\ card\\ worth\\ (.+?)\\+', 'Packs mit einer Karte ab \\1'),
    ('\\ –\\ your\\ friends\\ have\\ <b>(.+?)</b>\\ of\\ them\\ worth\\ about\\ <b>(.+?)</b>\\.', ' – davon haben deine Freunde <b>\\1</b> für ca. <b>\\2</b>.'),
    ('(.+?)\\ cards\\ marked', '\\1 Karten markiert'),
    ('(.+?)\\ cards\\ missing', '\\1 Karten fehlen'),
    ('(.+?)\\ of\\ your\\ missing\\ cards', '\\1 deiner fehlenden Karten'),
    ('<b>(.+?)</b>\\ cards,\\ <b>(.+?)</b>\\ unique,\\ from\\ <b>(.+?)</b>\\ sets\\.\\ Your\\ ten\\ most\\ valuable\\ cards\\ make\\ up\\ <b>(.+?)\\ %</b>\\ of\\ the\\ value\\.', '<b>\\1</b> Karten, davon <b>\\2</b> verschiedene aus <b>\\3</b> Sets. Deine zehn wertvollsten Karten machen <b>\\4 %</b> des Werts aus.'),
    ('<b>(.+?)</b>\\ cards\\ from\\ <b>(.+?)</b>\\ sets\\.', '<b>\\1</b> Karten aus <b>\\2</b> Sets.'),
    ('(.+?)\\ foils', '\\1 Foils'),
    ('(.+?)\\ languages', '\\1 Sprachen'),
    ('In\\ <b>(.+?)</b>\\ logs\\ you\\ opened\\ <b>(.+?)</b>\\ packs\\ and\\ pulled\\ cards\\ worth\\ <b>(.+?)</b>\\.\\ Where\\ you\\ entered\\ what\\ you\\ paid,\\ that\\ is\\ ', 'In <b>\\1</b> Logs hast du <b>\\2</b> Packs geöffnet und Karten im Wert von <b>\\3</b> gezogen. Wo du einen Einsatz eingetragen hast, ist das '),
    ('(.+?)\\ cards\\ ·\\ you\\ give\\ (.+?)\\ \\((.+?)\\ cards\\)', '\\1 Karten · du gibst \\2 (\\3 Karten)'),
    ('(.+?)\\ \\((.+?)\\)\\ is\\ in\\ trade\\ –\\ tab\\ “Swap”', '\\1 (\\2) liegt im Tausch – Reiter „Tauschen“'),
    ("(.+?)'s\\ library", 'Bibliothek von \\1'),
    ("Remove\\ (.+?)'s\\ library\\?\\ Your\\ own\\ collection\\ stays\\ untouched\\.", 'Bibliothek von \\1 entfernen? Deine eigene Sammlung bleibt unberührt.'),
    ('(.+?)\\ has\\ nothing\\ from\\ your\\ wishlists\\.', '\\1 hat nichts von deinen Wunschlisten.'),
    ('Ticket\\ Nº\\ (.+?)\\ was\\ booked', 'Ticket Nº \\1 wurde gebucht'),
    ('\\ ·\\ before\\ (.+?)\\ different,\\ now\\ (.+?)', ' · vorher \\1 verschiedene, jetzt \\2'),
    ('(.+?):\\ (.+?)\\ cards,\\ (.+?)\\ wishes\\ loaded(.*)', '\\1: \\2 Karten, \\3 Wünsche geladen\\4'),
    ("(.+?)\\ didn't\\ include\\ any\\ trade\\ lists\\.", '\\1 hat keine Tauschlisten mitgeschickt.'),
    ("(.+?)\\ doesn't\\ want\\ anything\\ from\\ your\\ lists\\.", '\\1 sucht nichts aus deinen Listen.'),
    ("(.+?)\\ didn't\\ send\\ a\\ wishlist\\.", '\\1 hat keine Wunschliste mitgeschickt.'),
    ('you\\ get\\ (.+?)\\ more', 'du bekommst \\1 mehr'),
    ('you\\ give\\ (.+?)\\ more', 'du gibst \\1 mehr'),
    ("This\\ ticket\\ \\((.+?)\\)\\ wasn't\\ issued\\ to\\ you\\.", 'Dieses Ticket (\\1) ist nicht für dich ausgestellt.'),
    ("This\\ ticket\\ is\\ \\(also\\)\\ for\\ (.+?)\\ –\\ this\\ version\\ can't\\ handle\\ that\\ yet\\.", 'Dieses Ticket ist (auch) für \\1 – das kann diese Version noch nicht.'),
    ('Ticket\\ for\\ (.+?)\\ –\\ switching\\ game\\ …', 'Ticket für \\1 – wechsle das Spiel …'),
    ('Trade\\ offer\\ from\\ (.+?)\\ received\\ –\\ Lists\\ &\\ Orbit\\ →\\ Trade\\ offers', 'Tauschangebot von \\1 erhalten – Listen & Orbit → Tauschangebote'),
    ('(.+?)\\ trade\\ part\\(s\\)\\ booked\\ for\\ (.+?)\\ –\\ see\\ Logs\\ &\\ stats', '\\1 Tausch-Teil(e) für \\2 gebucht – siehe Logs & Statistik'),
    ('everything\\ until\\ (.+?)\\ combined', 'alles bis \\1 zusammengefasst'),
    ("This\\ ticket\\ is\\ for\\ (.+?)\\ –\\ this\\ version\\ can't\\ do\\ that\\ yet\\.", 'Dieses Ticket ist für \\1 – das kann diese Version noch nicht.'),
    ('You\\ give\\ \\((.+?)\\):', 'Du gibst (\\1):'),
    ('You\\ pay\\ (.+?)\\ on\\ top\\.', 'Du zahlst \\1 dazu.'),
    ('You\\ get\\ (.+?)\\ on\\ top\\.', 'Du bekommst \\1 dazu.'),
    ('The\\ log\\ is\\ in\\ (.+?)\\.', 'Das Log liegt in \\1.'),
    ('Trade\\ with\\ (.+?)', 'Tausch mit \\1'),
    ('Which\\ folder\\ does\\ (.+?)\\ go\\ in\\?', 'In welchen Ordner kommt \\1?'),
    ("All\\ cards\\ are\\ under\\ “(.+?)'s\\ library”\\.", 'Alle Karten stehen unter „Bibliothek von \\1“.'),
    ("This\\ is\\ (.+?)'s\\ collection\\ –\\ update\\ it\\?", 'Das ist die Sammlung von \\1 – aktualisieren?'),
    ('Trade\\ with\\ (.+?)\\ ·\\ Ticket\\ Nº\\ (.+?)', 'Tausch mit \\1 · Ticket Nº \\2'),
    ('You\\ get\\ \\((.+?)\\):', 'Du bekommst (\\1):'),
]

TEXTS.update({  # Polishing (v0.9.1.22): früher halb übersetzt („For diesen Druck …“)
    "No price history for this printing yet.": "Für diesen Druck gibt es noch keinen Verlauf.",
})

TEXTS.update({  # Polishing (v0.9.1.27): Spiel-Hinweis aus den Funktionen der Spiele, Großschreibung
    "Each game has its own card data, collection and logs – nothing gets mixed. Load card data afterwards under “Card data”. You can also switch with the game button on the left of the bar.":
        "Jedes Spiel hat eigene Kartendaten, Sammlung und Logs – nichts mischt sich. Kartendaten danach unter „Kartendaten“ laden. Wechseln geht auch über den Spiel-Knopf links in der Leiste.",
    "Not available yet:": "Noch nicht verfügbar:",
    "Start in fullscreen": "Im Vollbild starten",
})

# Polishing (v0.9.1.31): German texts that reached the UI without translation – one block per area
TEXTS.update({  # cards/ + games/
    'Euro': 'Euro',
    'US dollar': 'US-Dollar',
    'British pound': 'Britisches Pfund',
    'Swiss franc': 'Schweizer Franken',
    'Canadian dollar': 'Kanadischer Dollar',
    'Australian dollar': 'Australischer Dollar',
    'Japanese yen': 'Japanischer Yen',
    'Polish złoty': 'Złoty',
    'Swedish krona': 'Schwedische Krone',
    'Danish krone': 'Dänische Krone',
    'Norwegian krone': 'Norwegische Krone',
    'Czech koruna': 'Tschechische Krone',
    'Rate not loaded yet – shown in euro': 'Kurs noch nicht geladen – Anzeige in Euro',
    'This is not a Bent°Corner set package.': 'Das ist kein Set-Paket von Bent°Corner.',
    'Pack list not genuinely signed – nothing loaded': 'Paketliste nicht echt unterschrieben – nichts geladen',
    'Price history: loading card mapping …': 'Preisverlauf: Karten-Zuordnung laden …',
    "Loading today's prices …": 'Heutige Preise laden …',
})
TEXTS.update({  # scanner: what it's doing right now (line under the scan frame, recognizer.STAGES – as on the phone)
    "Card into the frame": "Karte in den Rahmen",
    "Looking …": "Schaue …",
    "Loading a comparison image …": "Lade Vergleichsbild …",
    "Comparing card images …": "Vergleiche Bilder …",
    "Reading the collector line …": "Lese Kartenzeile …",
    "Which print? – please choose": "Welcher Druck? – bitte auswählen",
    "Counted – remove the card for the next one": "Gezählt – nimm die Karte weg für die nächste",
    "Card from the studio – the next one counts": "Karte aus dem Studio – die nächste zählt",
    "Paused": "Pausiert",
})

RULES += [  # settings search (ui/qsettings.py)
    (r'(\d+) hits for “(.+)”', r'\1 Treffer für „\2“'),
    (r'1 hit for “(.+)”', r'1 Treffer für „\1“'),
    (r'Nothing found for “(.+)”\.', r'Nichts gefunden für „\1“.'),
]
RULES += [  # cards/ + games/
    (r'1 € = (\d+)\.(\d+) (\S+) \(ECB, as of (.+)\)', r'1 € = \1,\2 \3 (EZB, Stand \4)'),
    (r'(\S+): loading card list …', r'\1: Kartenliste laden …'),
    (r'(\S+): loading card images …', r'\1: Kartenbilder laden …'),
    (r'(\S+): loading card list and prices …', r'\1: Kartenliste und Preise laden …'),
    (r'There is no set with the code “(.*)” on Scryfall\.', r'Ein Set mit dem Code „\1“ gibt es auf Scryfall nicht.'),
    (r'There is no set with the code “(.*)” on TCGdex\.', r'Ein Set mit dem Code „\1“ gibt es bei TCGdex nicht.'),
    (r'There is no set with the code “(.*)”\.', r'Ein Set mit dem Code „\1“ gibt es nicht.'),
    (r'There are no cards with images for (\S+)\.', r'Für \1 gibt es keine Karten mit Bild.'),
    (r'Scryfall has no cards for (\S+)\.', r'Für \1 hat Scryfall keine Karten.'),
    (r"(.+) doesn't exist in (\S+)\.", r'\1 gibt es nicht auf \2.'),
    (r'Server not reachable: (.*)', r'Server nicht erreichbar: \1'),
    (r'Packs not found on the server \((.*)\)', r'Pakete auf dem Server nicht gefunden (\1)'),
    (r"Pack “(.*)” doesn't exist on the server", r'Paket „\1“ gibt es auf dem Server nicht'),
    (r'(.+): card data will follow with the next update\.', r'\1: Die Kartendaten kommen mit dem nächsten Update.'),
    (r'(.+): checksum mismatch – please download again', r'\1: Prüfsumme stimmt nicht – bitte nochmal laden'),
    (r'Pack list refused \((.*)\)', r'Paketliste abgelehnt (\1)'),
    (r'(.+): larger than announced – not used', r'\1: größer als angekündigt – nicht verwendet'),
    (r'(.+): not a valid data file \((.*)\) – not used', r'\1: keine gültige Datendatei (\2) – nicht verwendet'),
]
TEXTS.update({  # collection/
    'Attack fast and cheap before your opponent can set up.':
        'Schnell und günstig angreifen, bevor der Gegner sich aufbauen kann.',
    'Suit up one creature with equipment and auras and win with it.':
        'Eine Kreatur mit Ausrüstungen und Auren aufrüsten und damit gewinnen.',
    'Tokens (go wide)': 'Spielsteine (Go wide)',
    'Make lots of small creatures and attack together.':
        'Viele kleine Kreaturen erzeugen und gemeinsam angreifen.',
    '+1/+1 counters': '+1/+1-Marken',
    'Grow creatures with counters – and multiply them.':
        'Kreaturen mit Marken wachsen lassen – und Marken vermehren.',
    'Aristocrats': 'Aristokraten',
    'Sacrifice your own creatures and profit from every death.':
        'Eigene Kreaturen opfern und von jedem Tod profitieren.',
    'Graveyard (reanimator)': 'Friedhof (Reanimator)',
    'Fill your graveyard and bring cards back from it.':
        'Karten in den Friedhof legen und von dort zurückholen.',
    'Lots of instants and sorceries – every spell triggers something.':
        'Viele Spontanzauber und Hexereien – jeder Zauber löst etwas aus.',
    'Artifacts': 'Artefakte',
    'Collect artifacts that make each other stronger.':
        'Artefakte sammeln, die sich gegenseitig stärker machen.',
    'Enchantments (enchantress)': 'Verzauberungen (Enchantress)',
    'Play enchantments and draw cards for them.': 'Verzauberungen spielen und dafür Karten ziehen.',
    'Lifegain': 'Lebensgewinn',
    'Gain life and turn it into an advantage.': 'Leben dazugewinnen und daraus Vorteile ziehen.',
    'Make your opponent discard until nothing is left.':
        'Den Gegner Karten abwerfen lassen, bis ihm nichts mehr bleibt.',
    "Empty your opponent's library – whoever can't draw loses.":
        'Die Bibliothek des Gegners leeren – wer nicht mehr ziehen kann, verliert.',
    'Control': 'Kontrolle',
    'Answer everything (counter, destroy) and win late.':
        'Alles beantworten (neutralisieren, zerstören) und spät gewinnen.',
    'Ramp & big creatures': 'Rampe & große Kreaturen',
    'Get lots of mana fast and play huge creatures.':
        'Schnell viel Mana bekommen und riesige Kreaturen spielen.',
    'Every land you play triggers something.': 'Jedes gespielte Land löst etwas aus.',
    'Flyers': 'Flieger',
    "Attack over your opponent's defenses.": 'Über den Gegner hinweg angreifen.',
    'Exile creatures briefly and return them – their effects happen again.':
        'Kreaturen kurz verbannen und zurückholen – ihre Effekte wirken nochmal.',
    'Direct damage to creatures and opponents.': 'Direkter Schaden an Kreaturen und Gegner.',
    'Planeswalkers (superfriends)': 'Planeswalker (Superfriends)',
    'Protect several planeswalkers and use their abilities.':
        'Mehrere Planeswalker beschützen und ihre Fähigkeiten nutzen.',
    'more mana: mana rocks and dorks, cards that fetch lands from the library or put extra lands into play':
        'mehr Mana: Manasteine und -kreaturen, Karten, die Länder aus der Bibliothek holen oder zusätzlich ins Spiel bringen',
    'cards that let you draw (extra) cards': 'Karten, die dich (zusätzlich) Karten ziehen lassen',
    'removes one thing: destroy, exile, damage to a creature/planeswalker, bounce to hand':
        'entfernt gezielt eine Sache: zerstören, verbannen, Schaden an Kreatur/Planeswalker, auf die Hand zurückschicken',
    'clears many at once: “destroy all …”, “exile all …”, damage to each creature':
        'räumt viele auf einmal ab: „Zerstöre alle …“, „Verbanne alle …“, Schaden an jeder Kreatur',
    'searches your library for a specific card (land search counts as ramp)':
        'sucht eine bestimmte Karte aus der Bibliothek (Land-Suche zählt als Ramp)',
    'sets up the right cards on top: scry, surveil, look at and reorder the top cards (e.g. Brainstorm, Ponder) – the little brother of tutors':
        'legt dir die richtigen Karten oben bereit: Scry, Surveil, Karten oben ansehen und ordnen (z. B. Brainstorm, Ponder) – der kleine Bruder vom Tutor',
    'no Game Changers': 'keine Game Changer',
    'more than 3 Game Changers → at least bracket 4': 'mehr als 3 Game Changer → mindestens Bracket 4',
    'Commander Spellbook: no complete combo in the deck': 'Commander Spellbook: keine Kombo komplett im Deck',
    'Commander Spellbook rates the deck “Ruthless” (cEDH-level combos) → at least bracket 4':
        'Commander Spellbook stuft das Deck als „Ruthless“ ein (Kombos auf cEDH-Niveau) → mindestens Bracket 4',
    'Bracket 1 (Exhibition) is agreed at the table – technically the deck looks like a 2':
        'Bracket 1 (Exhibition) ist eine Absprache am Tisch – technisch sieht das Deck nach 2 aus',
    'Offline, combos come only from a small list of known pairs – online, Commander Spellbook checks them all':
        'Kombos ohne Internet nur aus einer kleinen Liste bekannter Paare – mit Internet prüft Commander Spellbook alle',
    "No commander chosen yet (right-click a card → As commander)":
        "Noch kein Commander gewählt (Rechtsklick auf eine Karte → Als Commander)",
    "Excel spreadsheet (CSV)": "Tabelle für Excel (CSV)",
    "Bent°Corner (for friends, with wishlist)": "Bent°Corner (für Freunde, mit Wunschliste)",
    "Text list (Arena/MTGO)": "Textliste (Arena/MTGO)",
    "Not a Bent°Corner file": "Keine Bent°Corner-Datei",
    "Format not recognized": "Format nicht erkannt",
    "white cards": "weiße Karten", "blue cards": "blaue Karten", "black cards": "schwarze Karten",
    "red cards": "rote Karten", "green cards": "grüne Karten", "colored cards": "farbige Karten",
})
RULES += [  # collection/
    (r"(\d+) Game Changers: (.*)", r"\1 Game Changer: \2"),
    (r"Mass land denial: (.*)", r"Massen-Landzerstörung: \1"),
    (r"several extra turns: (.*)", r"mehrere Extrazüge: \1"), (r"Extra turn: (.*)", r"Extrazug: \1"),
    (r"(\d+) tutors → rather bracket 3", r"\1 Tutoren → eher Bracket 3"), (r"(\d+) tutors", r"\1 Tutoren"),
    (r"Commander Spellbook: 1 combo in the deck \((.*)\) → at least bracket 3",
     r"Commander Spellbook: 1 Kombo im Deck (\1) → mindestens Bracket 3"),
    (r"Commander Spellbook: (\d+) combos in the deck \((.*)\) → at least bracket 3",
     r"Commander Spellbook: \1 Kombos im Deck (\2) → mindestens Bracket 3"),
    (r"known two-card combo: (.*) → at least bracket 3 \(rather 4 if played early\)",
     r"bekannte Zwei-Karten-Kombo: \1 → mindestens Bracket 3 (früh gespielt eher 4)"),
    (r"Commander is strong in cEDH \(EDHTop16, 12 months: (\d+) decks, win rate (.*)\) – bracket 5 is possible with "
     r"an optimized list", r"Commander ist im cEDH stark (EDHTop16, 12 Monate: \1 Decks, Winrate \2) – mit optimierter "
     r"Liste ist Bracket 5 möglich"),
    (r"Commander is played in cEDH but performs below average \(EDHTop16, 12 months: (\d+) decks, win rate (.*); "
     r"average in a four-player pod: 25 %\)", r"Commander wird im cEDH gespielt, schneidet dort aber "
     r"unterdurchschnittlich ab (EDHTop16, 12 Monate: \1 Decks, Winrate \2; Durchschnitt im Vierer-Pod: 25 %)"),
    (r"(.+) is not a legendary creature", r"\1 ist keine legendäre Kreatur"),
    (r"(\d+) of (\d+) cards", r"\1 von \2 Karten"),
    (r"(\d+) of at least (\d+) cards", r"\1 von mindestens \2 Karten"),
    (r"(.+) doesn't match the color identity", r"\1 passt nicht zur Farbidentität"),
    (r"(.+) appears (\d+)× \(Commander: each card only once\)", r"\1 ist \2× drin (Commander: jede Karte nur einmal)"),
    (r"(.+) appears (\d+)× \(at most (\d+)\)", r"\1 ist \2× drin (höchstens \3)"),
    (r"(.+) is not legal in (.+)", r"\1 ist in \2 nicht legal"),
    (r"(\d+) (.+) cards \(at most (\d+) in the deck\)", r"\1 \2-Karten (höchstens \3 im Deck)"),
    (r"… and (\d+) more not legal", r"… und \1 weitere nicht legal"),
    (r"(\S+) only allows other programs to fetch decks with permission – until then: copy the deck there as text "
     r"via “Export” and paste it here\.",
     r"\1 erlaubt Abrufe durch andere Programme nur mit Freigabe – bis dahin: Deck dort über „Export“ als Text "
     r"kopieren und hier einfügen."),
]
TEXTS.update({  # net/ + ui/ + app.py
    # app.py – legal texts (LEGAL_TEXT)
    "Yu-Gi-Oh! card data and images from <a href='https://ygoprodeck.com'>YGOPRODeck</a> (images downloaded once "
    "and self-hosted, as YGOPRODeck requests); printings from Japan, Korea, Asia and Spain as well as names in "
    "other languages from <a href='https://github.com/iconmaster5326/YGOJSON'>YGOJSON</a> (collects data from "
    "<a href='https://yugipedia.com'>Yugipedia</a>, CC BY-SA 4.0, and Yaml Yugi); prices from TCGplayer via "
    "<a href='https://tcgcsv.com'>TCGCSV</a> and Cardmarket via YGOPRODeck – thank you! Yu-Gi-Oh!, card names, "
    "texts and images are property of 4K Media Inc. or Konami Digital Entertainment. Bent°Corner is not "
    "affiliated with any of them.":
        "Yu-Gi-Oh!-Kartendaten und -Bilder von <a href='https://ygoprodeck.com'>YGOPRODeck</a> (Bilder einmal "
        "geladen und selbst gehostet, wie YGOPRODeck es wünscht); Drucke aus Japan, Korea, Asien und Spanien sowie "
        "Namen in weiteren Sprachen aus <a href='https://github.com/iconmaster5326/YGOJSON'>YGOJSON</a> "
        "(sammelt Daten von <a href='https://yugipedia.com'>Yugipedia</a>, CC BY-SA 4.0, und Yaml Yugi); "
        "Preise von TCGplayer über "
        "<a href='https://tcgcsv.com'>TCGCSV</a> und Cardmarket über YGOPRODeck – danke! Yu-Gi-Oh!, Kartennamen, "
        "-texte und -bilder sind Eigentum von 4K Media Inc. bzw. Konami Digital Entertainment. Bent°Corner ist "
        "mit keinem davon verbunden.",
    # net/relay.py – mailbox errors (shown in toasts)
    "The server doesn't know this ID – has your friend turned on the exchange yet?":
        "Diese ID kennt der Server nicht – hat dein Freund den Austausch schon eingeschaltet?",
    "The server's answer doesn't match the ID": "Antwort des Servers passt nicht zur ID",
    "Too big for the mailbox (shorten the list)": "Zu groß für den Briefkasten (Liste kürzen)",
    "That's not a valid ID (16 characters, e.g. 7F3A-21C9-0B44-E1D2).":
        "Das ist keine gültige ID (16 Zeichen, z. B. 7F3A-21C9-0B44-E1D2).",
    "That's your own ID.": "Das ist deine eigene ID.",
    "Posted content too big": "Ausgelegtes zu groß",
    "This friend hasn't posted anything for you.": "Dieser Freund hat für dich nichts ausgelegt.",
    "Posted content doesn't match this friend": "Ausgelegtes passt nicht zu diesem Freund",
    "This binder isn't posted (anymore).": "Dieser Binder ist nicht (mehr) ausgelegt.",
    "That's not a binder": "Das ist kein Binder",
    # net/updater.py – update errors (Settings → Updates, toast)
    "Invalid update signature – not used": "Unterschrift des Updates ungültig – wird nicht verwendet",
    "Manifest unreadable": "Manifest unlesbar",
    "Checksum mismatch – download discarded": "Prüfsumme stimmt nicht – Download verworfen",
    "Installing only works in the finished Windows exe": "Installieren geht nur in der fertigen Windows-exe",
    "Checksum mismatch": "Prüfsumme stimmt nicht",
    # ui/qtrade.py
    "Largest collection": "Größte Sammlung",
    "Recently imported": "Zuletzt importiert",
    "Alerts for single cards and whole lists – reported after every price update (in the tray once a day).":
        "Alarme für einzelne Karten und ganze Listen – gemeldet nach jedem Preis-Update "
        "(im Infobereich einmal am Tag).",
    "Albums for all games: arrange cards freely, leave gaps for what's still missing – friends see what you're "
    "missing.":
        "Sammelalben aller Spiele: Karten frei anordnen, Lücken lassen für das, was noch fehlt – Freunde sehen, "
        "was dir fehlt.",
    "Every card on the list reports when it drops or rises by this much":
        "Jede Karte der Liste meldet sich, wenn sie um so viel fällt oder steigt",
    "Cheapest printing – any one": "Günstigster Druck – egal welcher",
    "Whole lists": "Ganze Listen",
    "Wish cards": "Wunschkarten",
    "Trade cards": "Tauschkarten",
    "Exactly your copy": "Genau dein Exemplar",
    "Recently added": "Zuletzt hinzugefügt",
    # ui/scanui.py – camera control tips
    "Turn autofocus off and set the focus once to the distance to the card – otherwise the camera refocuses with "
    "every hand movement (often on the table).":
        "Autofokus aus und den Fokus einmal auf den Abstand zur Karte stellen – sonst stellt die Kamera bei jeder "
        "Handbewegung neu scharf (oft auf den Tisch).",
    "Shorter exposure = less motion blur, but needs more light. On auto, the camera lengthens the exposure in the "
    "dark – then the frame rate drops and everything blurs.":
        "Kürzere Belichtung = weniger Bewegungsunschärfe, braucht aber mehr Licht. Automatisch verlängert die "
        "Kamera im Dunkeln die Belichtung – dann sinkt die Bildrate und alles verschwimmt.",
    "Gain brightens the image but adds noise. Only works with manual exposure.":
        "Verstärkung hellt auf, rauscht aber. Wirkt nur bei manueller Belichtung.",
    "In-camera sharpening adds bright edges around letters – better keep it low.":
        "Schärfen in der Kamera erzeugt helle Ränder um Buchstaben – eher niedrig lassen.",
    "White balance: low = warmer (yellow room), high = cooler.":
        "Weißabgleich: niedrig = wärmer (gelber Raum), hoch = kühler.",
    "Digital zoom only crops, it adds no real detail. Better move the camera closer to the card.":
        "Digitaler Zoom: schneidet nur aus, bringt keine echten Details. Besser die Kamera näher an die Karte.",
    "Backlight compensation brightens dark areas – usually off for the scanner.":
        "Gegenlicht-Ausgleich hellt dunkle Bereiche auf – für den Scanner meist aus.",
})
RULES += [  # net/ + ui/ + app.py
    (r"<b>(\d+)</b> cards shown", r"<b>\1</b> Karten angezeigt"),   # library status in Orbit's Core (no value)
    (r"  —  whole collection: (\d+) cards \((\d+) different\)", r"  —  Sammlung gesamt: \1 Karten (\2 verschiedene)"),
    (r"(\S+) loaded: (\d+) cards, (\d+) with price\.", r"\1 geladen: \2 Karten, \3 mit Preis."),   # app.py set job
    (r"Server unreachable \((.*)\)", r"Server nicht erreichbar (\1)"),   # net/relay.py, net/updater.py
    (r"Error (\d+)", r"Fehler \1"),   # net/relay.py (HTTP status)
    (r"Device (\d+)", r"Gerät \1"),   # the default device name (net/sync_ctl.sync_join_name, the device list)
    (r"No update directory \((.*)\)", r"Kein Update-Verzeichnis (\1)"),   # net/updater.py
    (r"Download error (\d+)", r"Download-Fehler \1"),   # net/updater.py
]
TEXTS.update({  # scanner/
    "Loading reference images …": "Vergleichsbilder laden …",
    "Image match close, fingerprint disagrees": "Bildvergleich knapp, Fingerabdruck widerspricht",
    "Card at the edge (not the top one)": "Karte am Rand (nicht die oberste)",
    "whole card": "Ganzkarte",
    "booster version": "Booster-Version",
    "log set": "Log-Set",
    "same print as before": "Druck wie eben",
    "print unclear": "Druck unklar",   # aiscan.sure_print: several prints with this image, the line didn't decide
    "Reading the name …": "Namen lesen …",   # aiscan._name_pick: the name decides among the fingerprint's top 5
})
RULES += [  # scanner/ – reasons of the AI scanner (aiscan), translated part by part (scanner/recognizer.how_text)
    (r"SCAN° fingerprint \((.+?)\) \+ image match \((.+?)\)", r"SCAN°-Fingerabdruck (\1) + Bildvergleich (\2)"),
    (r"SCAN° fingerprint unambiguous \(gap (.+?) / (.+?)\)", r"SCAN°-Fingerabdruck eindeutig (Abstand \1 / \2)"),
    (r"SCAN° fingerprint \((.+?)\) \+ collector line", r"SCAN°-Fingerabdruck (\1) + Sammlerzeile"),
    (r"SCAN° fingerprint \(rank (\d+)\) \+ name read", r"SCAN°-Fingerabdruck (Platz \1) + Name gelesen"),
    (r"SCAN° fingerprint \(rank (\d+)\) \+ name read \+ collector line",
     r"SCAN°-Fingerabdruck (Platz \1) + Name gelesen + Sammlerzeile"),
    (r"collector line \((.+?)\)", r"Sammler-Zeile (\1)"),
    (r"set symbol \((.+?) vs (.+?)\)", r"Set-Symbol (\1 vs \2)"),
]

RULES += [  # Polishing: Sprache ohne Kartenbild -> englisches Bild mit Hinweis
    (r"No\ (.+?)\ image\ online\ –\ showing\ EN", r"Kein \1-Bild online – zeigt EN"),
    (r"(.+?)\ image\ couldn't\ be\ loaded\ \(offline\?\)\ –\ showing\ EN", r"\1-Bild ließ sich nicht laden (offline?) – zeigt EN"),
]

TEXTS.update({  # Polishing: Freund mit Spiele-Schaltern (gemischt), Binder im Tausch
    "No card matches the search.": "Keine Karte passt zur Suche.",
    "Trading works in a game you both share. Cards from Has or Library still go into the trade (mixed ticket).":
        "Tauschen geht in einem Spiel, das ihr beide teilt. Karten aus „Hat“ oder der Bibliothek kommen trotzdem in den Tausch (gemischtes Ticket).",
    "GAMES": "SPIELE",
    "isn't installed on your PC – switch it on to download it.": "ist auf deinem PC nicht installiert – einschalten, um es zu laden.",
    "Click: hide this game": "Klick: dieses Spiel ausblenden",
    "Click: show this game too (several = mixed)": "Klick: dieses Spiel auch zeigen (mehrere = gemischt)",
    "Click: show this game instead": "Klick: stattdessen dieses Spiel zeigen",
    "View several games together": "Mehrere Spiele zusammen ansehen",
    "Multi-game view": "Multi-Game-Ansicht",
    "Back to one game": "Zurück zu einem Spiel",
    "All their games at once": "Alle ihre Spiele auf einmal",
    "Mixed – advanced search only with one game": "Gemischt – erweiterte Suche nur mit einem Spiel",
})

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.1 (version.HIGHLIGHTS)
    "Scanner: faster and more reliable – clear cards count right away, text recognition runs on the graphics card, no more double counts when placing or lifting a card":
        "Scanner: schneller und zuverlässiger – eindeutige Karten zählen sofort, die Texterkennung läuft auf der Grafikkarte, keine Doppelzählung mehr beim Auflegen oder Wegnehmen",
    "Friends across games: switch a friend's games on at the top, several at once shows them mixed – put cards on your lists of that game or into the trade":
        "Freunde über alle Spiele: oben die Spiele eines Freundes einschalten, mehrere zeigen alles gemischt – Karten auf deine Listen jenes Spiels legen oder in den Tausch",
    "Smoother everywhere: views are only built when you open them, SCAN° runs in its own process (no more freezes while it loads) – much faster on PCs without a graphics driver":
        "Überall flüssiger: Ansichten entstehen erst beim Öffnen, SCAN° rechnet in einem eigenen Prozess (kein Stocken mehr beim Laden) – deutlich schneller auf PCs ohne Grafiktreiber",
    "Sounds while scanning (tick, hit, special sound from 50 €) and cameras up to 4K":
        "Töne beim Scannen (Tick, Hit, besonderer Ton ab 50 €) und Kameras bis 4K",
    "Search “name number” or “name set” in every game (e.g. “pikachu sv8”), Pokémon images in every language, binders open right in the trade":
        "Suche „Name Nummer“ oder „Name Set“ in jedem Spiel (z. B. „pikachu sv8“), Pokémon-Bilder in allen Sprachen, Binder öffnen direkt im Tausch",
    "Cardmarket's official daily price guide (one file, ~16 MB) and TCGplayer via TCGCSV (one daily file from the Bent°Corner server). Once a day at most. The price history grows by one point every day.":
        'Die offizielle Tages-Preisliste von Cardmarket (eine Datei, ~16 MB) und TCGplayer über TCGCSV (eine Tagesdatei vom Bent°Corner-Server). Höchstens einmal am Tag. Der Preisverlauf wächst dabei jeden Tag um einen Punkt.',
})


TEXTS.update({  # Polishing-Runde vor 1.0 (Sync-Freigabe, Listen-Spalte, Alt-Arts, Freund in anderen Spielen)
    "In your collection": "In deiner Sammlung",
    "Your contributions": "Deine Beiträge",
    "art by": "Bild von",
    "Alt arts": "Alt-Arts",
    "No alt arts of this card yet. Painted or altered one? Add it in the Scan Studio as “Alt-Art” – with the artist.":
        "Noch keine Alt-Arts dieser Karte. Selbst bemalt oder verändert? Im Scan-Studio als „Alt-Art“ hinzufügen – mit Künstler.",
    "missing": "fehlen",
    "First read how it works (opens the explanation)": "Erst lesen, wie es funktioniert (öffnet die Erklärung)",
    "I understand": "Verstanden",
    "Reversed order – click: normal": "Umgekehrte Reihenfolge – Klick: normal",
    "Click: reverse the order": "Klick: Reihenfolge umdrehen",
    "Edit under Lists & Orbit": "Unter Listen & Orbit bearbeiten",
})

RULES += [  # Polishing-Runde vor 1.0
    (r"Advanced\ search\ only\ in\ the\ open\ game\ –\ click:\ switch\ to\ (.+?)\ \(stays\ with\ this\ friend\)",
     r"Erweiterte Suche nur im offenen Spiel – Klick: zu \1 wechseln (bleibt bei diesem Freund)"),
    (r"Advanced\ search\ works\ with\ one\ game\ –\ click:\ show\ only\ (.+?)\ \(full\ library\)",
     r"Erweiterte Suche geht mit einem Spiel – Klick: nur \1 zeigen (ganze Bibliothek)"),
    (r"(\d+)×\ in\ their\ collection", r"\1× in der Sammlung"),
]
TEXTS.update({  # 1.0: Pokémon & Yu-Gi-Oh! like Magic
    "Reg. mark": "Reg.-Zeichen",
    "none": "keins",
    "Casual / free": "Casual / frei",
    "e.g. Dragon, Spellcaster, Quick-Play": "z. B. Drache, Hexer, Schnellzauber",
    "e.g. Blue-Eyes, Sky Striker": "z. B. Blue-Eyes, Sky Striker",
    # Yu-Gi-Oh! decks
    "Main Deck": "Main Deck", "Extra Deck": "Extra Deck", "Side Deck": "Side Deck", "Monsters": "Monster",
    "40–60": "40–60", "at most 15": "höchstens 15", "Levels": "Stufen", "Main Deck monsters": "Monster im Main Deck",
    "Tuner": "Empfänger", "Draw": "Ziehen", "draws extra cards": "zieht zusätzliche Karten",
    "Search": "Suche", "adds cards from the Deck or GY to the hand": "holt Karten aus Deck oder Friedhof auf die Hand",
    "Special Summon": "Spezialbeschwörung", "Special Summons monsters": "beschwört Monster als Spezialbeschwörung",
    "Negation": "Annullieren", "negates effects, Summons or activations": "annulliert Effekte, Beschwörungen oder Aktivierungen",
    "Removal": "Entfernen", "destroys or banishes cards": "zerstört oder verbannt Karten",   # not for Magic: decks.role_label
})

RULES += [  # Yu-Gi-Oh! deck notes (decks.rule_warnings)
    (r"Main Deck: (\d+) cards \(allowed: (.+?)\)", r"Main Deck: \1 Karten (erlaubt: \2)"),
    (r"Extra Deck: (\d+) cards \(at most (\d+)\)", r"Extra Deck: \1 Karten (höchstens \2)"),
    (r"Side Deck: (\d+) cards \(at most (\d+)\)", r"Side Deck: \1 Karten (höchstens \2)"),
    (r"(.+) appears (\d+)× \(banlist: at most (\d+)\)", r"\1 ist \2× drin (Bannliste: höchstens \3)"),
    (r"(.+) is forbidden", r"\1 ist verboten"),
]

TEXTS.update({  # Test page (opening-hand chances)
    "first player draws on turn 1": "wer anfängt, zieht im ersten Zug",
    "Opening hand": "Starthand", "Copies": "Exemplare", "Group": "Gruppe",
    "Chance to see at least one": "Chance auf mindestens eine",
    "Exact chances (hypergeometric) for the opening hand and the cards seen by a turn – without mulligans, searching or other effects.": "Exakte Chancen (hypergeometrisch) für die Starthand und die bis zu einem Zug gesehenen Karten – ohne Mulligan, Suchen oder andere Effekte.",
    "No decks yet – build one under “Decks” or import a list, then test it here.": "Noch keine Decks – bau eins unter „Decks“ oder importiere eine Liste, dann teste es hier.",
    "This deck has no cards yet.": "Dieses Deck hat noch keine Karten.",
    "How likely is your opening hand?": "Wie wahrscheinlich ist deine Starthand?",
    "Playtest": "Playtest",   # the Decks tab: Decks | Playtest (Oliver 04.12.2026)
    "Play": "Spielen", "Test your decks – soon against friends too": "Teste deine Decks – bald auch gegen Freunde",
    "Basic Pokémon": "Basis-Pokémon",
    "Hand": "Hand",
    "× = cards in the deck, Hand = in the opening hand, Turn 2/3 = seen by then. Exact chances (hypergeometric) without mulligans, searching or other effects.": "× = Karten im Deck, Hand = auf der Starthand, Zug 2/3 = bis dahin gesehen. Exakte Chancen (hypergeometrisch), ohne Mulligan, Suchen oder andere Effekte.",   # "Single cards" exists already ("Einzelkarten")
})
RULES += [  # Test page
    (r"(\d+) cards in the deck", r"\1 Karten im Deck"),
    (r"opening hand (\d+)", r"Starthand \1"),
    (r"(\d+) prize cards", r"\1 Preiskarten"),
    (r"Extra Deck (\d+)", r"Extra Deck \1"),
    (r"By turn (\d+)", r"Bis Zug \1"),
    (r"Each other card \((\d+)\)", r"Jede andere (\1)"),
    (r"Chance of a mulligan \(no Basic Pokémon in the opening hand\): (.+)", r"Chance auf Mulligan (kein Basis-Pokémon auf der Starthand): \1"),
]

TEXTS.update({  # Test page: table
    "Play your deck alone – draw, mulligan, drag cards around": "Spiel dein Deck allein – ziehen, Mulligan, Karten ziehen und ablegen",
    "Chances": "Chancen", "Table": "Spieltisch", "Pick a deck with cards above.": "Oben ein Deck mit Karten wählen.",
    "New game": "Neues Spiel", "Next turn": "Nächster Zug", "Library": "Bibliothek",
    "Play area": "Spielfeld", "Discard pile": "Ablagestapel", "Prize cards": "Preiskarten",
})
RULES += [  # Test page: table
    (r"Turn (\d+)", r"Zug \1"),
    (r"(\d+) cards in the library", r"\1 Karten in der Bibliothek"),
    (r"Click (\d+) card\(s\) in your hand to put them on the bottom", r"\1 Karte(n) auf der Hand anklicken, um sie unter die Bibliothek zu legen"),
    (r"(\d+)× no Basic Pokémon – your opponent may draw (\d+) extra", r"\1× kein Basis-Pokémon – dein Gegner darf \2 zusätzlich ziehen"),
    (r"Mulligan (\d+)×", r"Mulligan \1×"),
]

TEXTS.update({  # Freunde-Schutz: Blockieren/Rückseite in der Freunde-Leiste, Import blockierter Freunde
    "Block …": "Blockieren …",
    "You blocked this person – their files can't be imported. You can unblock them in your profile.":
        "Du hast diese Person blockiert – ihre Dateien lassen sich nicht importieren. Aufheben geht im Profil.",
})

TEXTS.update({  # app.py – legal texts (LEGAL_TEXT, Recht 1.0)
    "Bent°Corner is unofficial Fan Content permitted under the <a href='https://company.wizards.com/en/legal/fancontentpolicy'>Fan Content Policy</a>. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.<br><br>Magic: The Gathering, card names, card images, mana symbols and set symbols are trademarks or property of Wizards of the Coast LLC, a subsidiary of Hasbro, Inc.":
        "Bent°Corner is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC.<br><br>"
        "Deutsch: Bent°Corner ist inoffizieller Fan-Content gemäß der <a href='https://company.wizards.com/de/legal/fancontentpolicy'>Fan Content Policy</a>. Nicht von Wizards genehmigt oder unterstützt. Teile der verwendeten Materialien sind Eigentum von Wizards of the Coast. ©Wizards of the Coast LLC.<br><br>Magic: The Gathering, Kartennamen, Kartenbilder, Manasymbole und Set-Symbole sind Marken bzw. Eigentum von Wizards of the Coast LLC, einer Tochtergesellschaft von Hasbro, Inc.",
    "Magic card data and images come from <a href='https://scryfall.com'>Scryfall</a> – the app loads them itself; the SCAN° index in the Magic data pack is computed from Scryfall images. Bent°Corner is not affiliated with Scryfall.":
        "Magic-Kartendaten und -Bilder stammen von <a href='https://scryfall.com'>Scryfall</a> – die App lädt sie selbst; der SCAN°-Index im Magic-Datenpaket ist aus Scryfall-Bildern berechnet. Bent°Corner ist nicht mit Scryfall verbunden.",
    "Pokémon card data from <a href='https://tcgdex.dev'>TCGdex</a> (MIT license, © 2021 TCGdex); the card images come from TCGdex via our server, which fetches each image once and keeps it, so TCGdex doesn't have to deliver it to every user individually. Supplementary images for cards TCGdex has no image of come from <a href='https://pokemontcg.io'>pokemontcg.io</a>, fetched once in the same way. Prices from <a href='https://www.cardmarket.com'>Cardmarket</a> (official price guide) and TCGplayer via the Bent°Corner price server (data from <a href='https://tcgcsv.com'>TCGCSV</a>) – thank you! Pokémon, card names and images are property of Nintendo, Creatures Inc., GAME FREAK inc. and The Pokémon Company. Bent°Corner is not produced, endorsed, supported or affiliated with Nintendo or The Pokémon Company.":
        "Pokémon-Kartendaten von <a href='https://tcgdex.dev'>TCGdex</a> (MIT-Lizenz, © 2021 TCGdex); die Kartenbilder kommen von TCGdex über unseren Server, der jedes Bild einmal holt und vorhält, damit TCGdex nicht für jeden Nutzer einzeln liefern muss. Ergänzende Bilder für Karten, zu denen TCGdex kein Bild hat, kommen von <a href='https://pokemontcg.io'>pokemontcg.io</a> und werden ebenso einmal geholt. Preise von <a href='https://www.cardmarket.com'>Cardmarket</a> (offizielle Preisliste) und TCGplayer über den Bent°Corner-Preisserver (Daten von <a href='https://tcgcsv.com'>TCGCSV</a>) – danke! Pokémon, Kartennamen und -bilder sind Eigentum von Nintendo, Creatures Inc., GAME FREAK inc. und The Pokémon Company. Bent°Corner wird von Nintendo und The Pokémon Company weder hergestellt noch unterstützt oder gefördert und ist mit ihnen nicht verbunden.",
    "Yu-Gi-Oh! card data and images from <a href='https://ygoprodeck.com'>YGOPRODeck</a>, delivered by our server (images downloaded once and self-hosted, as YGOPRODeck requires). Prints from Japan, Korea, Asia and Spain and names in Japanese, Korean, Spanish and Chinese from <a href='https://github.com/iconmaster5326/YGOJSON'>YGOJSON</a> (MIT license, © 2024 iconmaster), which collects them from <a href='https://yugipedia.com'>Yugipedia</a> (<a href='https://creativecommons.org/licenses/by-sa/4.0/'>CC BY-SA 4.0</a>) – as a separate file in the data pack (ygo-locale.sqlite, filtered and converted by Bent°Corner, CC BY-SA 4.0 as well), shown with the image of the English print; prices from our price server (TCGplayer via <a href='https://tcgcsv.com'>TCGCSV</a>, euros converted at the ECB rate) – thank you! Yu-Gi-Oh! is a trademark of Konami Digital Entertainment; card texts and images © 4K Media Inc. / Konami. Bent°Corner is not affiliated with Konami or 4K Media.":
        "Yu-Gi-Oh!-Kartendaten und -Bilder von <a href='https://ygoprodeck.com'>YGOPRODeck</a>, ausgeliefert von unserem Server (Bilder einmal geladen und selbst gehostet, wie YGOPRODeck es verlangt). Drucke aus Japan, Korea, Asien und Spanien sowie Namen auf Japanisch, Koreanisch, Spanisch und Chinesisch von <a href='https://github.com/iconmaster5326/YGOJSON'>YGOJSON</a> (MIT-Lizenz, © 2024 iconmaster), das sie bei <a href='https://yugipedia.com'>Yugipedia</a> sammelt (<a href='https://creativecommons.org/licenses/by-sa/4.0/'>CC BY-SA 4.0</a>) – als eigene Datei im Datenpaket (ygo-locale.sqlite, von Bent°Corner gefiltert und umgewandelt, ebenfalls CC BY-SA 4.0), angezeigt mit dem Bild des englischen Drucks; Preise von unserem Preisserver (TCGplayer über <a href='https://tcgcsv.com'>TCGCSV</a>, Euro zum EZB-Kurs umgerechnet) – danke! Yu-Gi-Oh! ist eine Marke von Konami Digital Entertainment; Kartentexte und -bilder © 4K Media Inc. / Konami. Bent°Corner steht in keiner Verbindung zu Konami oder 4K Media.",
})

TEXTS.update({  # ui/qsetpages.py – Settings → Friends & privacy: bundled license files
    "Third-party notices": "Hinweise zu Drittanbietern",
    "The license files are missing from this installation.": "Die Lizenzdateien fehlen in dieser Installation.",
})

TEXTS.update({  # Test page: Pokémon Active / Bench
    "Active": "Aktiv", "Bench": "Bank", "Stadium & other cards": "Stadion & weitere Karten",
})

TEXTS.update({  # app.py GAME_LEGAL – notices of the new games (Lorcana, Riftbound …)
    "Disney Lorcana card data from <a href='https://lorcanajson.org'>LorcanaJSON</a> (data from the official Disney Lorcana app), card images from Ravensburger via our image mirror (each image fetched once and kept, so Ravensburger doesn't have to deliver it to every user); prices from <a href='https://www.cardmarket.com'>Cardmarket</a> (official price guide) and TCGplayer via the Bent°Corner price server (data from <a href='https://tcgcsv.com'>TCGCSV</a>) – thank you! Uses trademarks and/or copyrights associated with Disney Lorcana TCG, used under Ravensburger's <a href='https://cdn.ravensburger.com/lorcana/community-code-en'>Community Code Policy</a>. We are expressly prohibited from charging you to use or access this content. Bent°Corner is not published, endorsed, or specifically approved by Disney or Ravensburger.":
        "Uses trademarks and/or copyrights associated with Disney Lorcana TCG, used under Ravensburger's Community Code Policy. We are expressly prohibited from charging you to use or access this content. Bent°Corner is not published, endorsed, or specifically approved by Disney or Ravensburger.<br><br>Deutsch: Disney-Lorcana-Kartendaten von <a href='https://lorcanajson.org'>LorcanaJSON</a> (Daten aus der offiziellen Disney-Lorcana-App), Kartenbilder von Ravensburger über unseren Bild-Spiegel (jedes Bild einmal geholt und vorgehalten, damit Ravensburger es nicht jedem Nutzer einzeln liefern muss); Preise von <a href='https://www.cardmarket.com'>Cardmarket</a> (offizielle Preisliste) und TCGplayer über den Bent°Corner-Preisserver (Daten von <a href='https://tcgcsv.com'>TCGCSV</a>) – danke! Verwendet Marken bzw. urheberrechtlich geschützte Inhalte von Disney Lorcana TCG gemäß Ravensburgers <a href='https://cdn.ravensburger.com/lorcana/community-code-en'>Community Code Policy</a>. Für die Nutzung dieser Inhalte dürfen wir ausdrücklich kein Geld verlangen. Bent°Corner wird von Disney und Ravensburger weder veröffentlicht noch unterstützt oder eigens genehmigt.",
    'Bent°Corner was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.<br><br>Riftbound card texts are shown in Riot\'s official English version; translations only next to it. Prices from <a href=\'https://www.cardmarket.com\'>Cardmarket</a> (official price guide) and TCGplayer via the Bent°Corner price server (data from <a href=\'https://tcgcsv.com\'>TCGCSV</a>). Riftbound, League of Legends and Riot Games are trademarks of Riot Games, Inc.':
        'Bent°Corner was created under Riot Games\' "Legal Jibber Jabber" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.<br><br>Deutsch: Bent°Corner wurde gemäß der Richtlinie „Legal Jibber Jabber“ von Riot Games mit Inhalten erstellt, die Riot Games gehören. Riot Games unterstützt oder sponsert dieses Projekt nicht.<br><br>Riftbound-Kartentexte erscheinen in Riots offizieller englischer Fassung; Übersetzungen nur daneben. Preise von <a href=\'https://www.cardmarket.com\'>Cardmarket</a> (offizielle Preisliste) und TCGplayer über den Bent°Corner-Preisserver (Daten von <a href=\'https://tcgcsv.com\'>TCGCSV</a>). Riftbound, League of Legends und Riot Games sind Marken von Riot Games, Inc.',
})
TEXTS.update({  # Disney Lorcana (games/lorcana.py) – game terms (rarities, card types, Storyborn …) stay English
    "Card database: asking LorcanaJSON …": "Kartendatenbank: LorcanaJSON fragen …",
    "Card database: converting …": "Kartendatenbank: umwandeln …",
    "Card database: building search index …": "Kartendatenbank: Suchindex aufbauen …",
    "LorcanaJSON: the English card list is missing.": "LorcanaJSON: die englische Kartenliste fehlt.",
    "Prices: loading the Cardmarket price guide …": "Preise: Cardmarket-Preisliste laden …",
    "Prices: TCGplayer …": "Preise: TCGplayer …",
    "Entering prices …": "Preise eintragen …",
    "Ink": "Tinte", "Inkwell": "Tintenfass", "yes": "ja", "no": "nein",
    "Amber": "Bernstein", "Amethyst": "Amethyst", "Emerald": "Smaragd", "Ruby": "Rubin", "Sapphire": "Saphir",
    "Steel": "Stahl",
    "Strength": "Stärke", "Willpower": "Willenskraft", "Lore": "Legende", "Move cost": "Bewegungskosten", "Movement": "Bewegung",
    "Price (€)": "Preis (€)", "Card text": "Kartentext", "Type line": "Typzeile",
    "Flavor text": "Flavor-Text", "Traits": "Merkmale", "Classifications": "Klassifizierungen",
    "e.g. Hero, Princess, Pirate": "z. B. Hero, Princess, Pirate", "e.g. Evasive, Shift, Ward": "z. B. Evasive, Shift, Ward",
    "Characters": "Charaktere", "Actions": "Aktionen", "Items": "Gegenstände", "Locations": "Orte",
    "Booster Display (24)": "Booster-Display (24)", "Gift Set": "Geschenkset", "Starter Deck": "Starter-Deck",
    "Promo / insert": "Promo / Beilage", "Other": "Sonstiges", "Single purchase": "Einzelkauf",
    "Double-click a color = exactly this one, again = without this color":
        "Doppelklick auf eine Farbe = genau diese, nochmal = ohne diese Farbe",
    "Double-click an ink = exactly this one, again = without this ink":
        "Doppelklick auf eine Tinte = genau diese, nochmal = ohne diese Tinte",
})
RULES += [  # Disney Lorcana: card database job of games without a data pack, deck rules, Test mulligan
    (r'(.+): card data', r'\1: Kartendaten'),
    (r'(\d+) inks in the deck \(at most (\d+)\)', r'\1 Tinten im Deck (höchstens \2)'),
    (r'Click the cards to put on the bottom \((\d+) chosen\) – then “Done”',
     r'Karten anklicken, die unter das Deck sollen (\1 gewählt) – dann „Fertig“'),
    (r'Mulligan: (\d+) card\(s\) swapped', r'Mulligan: \1 Karte(n) getauscht'),
    (r'Search: name, rules text, type, artist … or syntax like (.+)',
     r'Suchen: Name, Regeltext, Typ, Künstler … oder Syntax wie \1'),
    (r'No decks yet\. Build one yourself, get one suggested from your collection – or bring a decklist from (.+) & co\.',
     r'Noch keine Decks. Bau eins selbst, lass dir eins aus deiner Sammlung vorschlagen – oder hol eine Deckliste von \1 & Co.'),
    (r'No decks yet\. Build one yourself – or bring a decklist from (.+) & co\.',
     r'Noch keine Decks. Bau eins selbst – oder hol eine Deckliste von \1 & Co.'),
    (r'(.+), text …', r'\1, Text …'),
    (r'Show counters \((.+)\)', r'Zähler (\1) anzeigen'),                   # counters per game (Lorcana: Enchanted …)
    (r'(\d+) packs · (\d+) cards', r'\1 Packs · \2 Karten'),
]
TEXTS.update({  # Settings → card data: where each game's data comes from (games.<game>.data_note)
    "All cards with types, attributes, banlist, names in EN DE FR IT PT ES JA KO ZH, prints from Japan, Korea, Asia "
    "and Spain and marketplace numbers – comes as a data pack from the Bent°Corner server (data from YGOPRODeck; "
    "prints from Japan, Korea, Asia and Spain from YGOJSON/Yugipedia, CC BY-SA 4.0). “Download” takes it from the "
    "data pack again.":
        "Alle Karten mit Typen, Attributen, Bannliste, Namen in EN DE FR IT PT ES JA KO ZH, Drucken aus Japan, "
        "Korea, Asien und Spanien und Marktplatz-Nummern – kommt als Datenpaket vom Bent°Corner-Server (Daten von "
        "YGOPRODeck; Drucke aus Japan, Korea, Asien und Spanien von YGOJSON/Yugipedia, CC BY-SA 4.0). "
        "„Herunterladen“ übernimmt sie erneut aus dem Datenpaket.",
    "All cards with inks, classifications, Core/Infinity legality and names in EN DE FR IT – Bent°Corner builds it itself "
    "from LorcanaJSON (a few MB, loaded again only when something changed). Card images come one by one from "
    "Ravensburger while you browse.":
        "Alle Karten mit Tinten, Klassifizierungen, Core/Infinity-Legalität und Namen in EN DE FR IT – Bent°Corner baut "
        "sie selbst aus LorcanaJSON (wenige MB, nur bei Änderungen neu geladen). Kartenbilder kommen einzeln von "
        "Ravensburger, während du stöberst.",
})
TEXTS.update({  # were German in the code (shown German in the English UI too) – now English source
    "TCGdex error": "TCGdex-Fehler",
    "Card database: asking TCGdex …": "Kartendatenbank: TCGdex fragen …",
    "Show card names in the card's language": "Kartennamen in der Sprache der Karte zeigen",
    "While scanning and in the logs: e.g. “Das Schicksal des Sonnen-Gespinsts” instead of “Fate of the Sun-Cryst "
    "DE”. Off: always the English name with a language code.":
        "Beim Scannen und in den Logs: z. B. „Das Schicksal des Sonnen-Gespinsts“ statt „Fate of the Sun-Cryst DE“. "
        "Aus: immer der englische Name mit Sprachkürzel.",
})
TEXTS.update({  # Decks page per game (games.<game>.deck_tagline)
    "Build your own · import": "Selbst bauen · importieren",
    "Build Standard or Expanded decks – with evolution lines, rules check and ownership":
        "Standard- oder Expanded-Decks bauen – mit Entwicklungslinien, Regelprüfung und Besitz",
    "Build Advanced decks – Main, Extra and Side Deck with banlist and ownership":
        "Advanced-Decks bauen – Main, Extra und Side Deck mit Bannliste und Besitz",
    "Build Core or Infinity decks – with ink curve, rules check and ownership":
        "Core- oder Infinity-Decks bauen – mit Tintenkurve, Regelprüfung und Besitz",
})
TEXTS.update({  # Disney Lorcana: decks
    "Ink cost": "Tintenkosten", "at least 60": "mindestens 60", "Ramp": "Tinte beschleunigen",   # not for Magic: decks.role_label
    "banishes cards or returns them to the hand": "verbannt Karten oder schickt sie auf die Hand zurück",
    "gains lore or gives more lore": "bringt Legende oder gibt mehr Legende",
    "puts extra cards into the inkwell": "legt zusätzliche Karten ins Tintenfass",
    "In this game, sets aren't downloaded as a whole – images load while you browse.":
        "In diesem Spiel werden Sets nicht komplett geladen – die Bilder kommen beim Stöbern.",
})

TEXTS.update({  # EDHREC off (terms forbid automated requests) – texts without the EDHREC promise
    'Cards from your collection that would improve this deck – click again = back to search':
        'Karten aus deiner Sammlung, die dieses Deck besser machen würden – nochmal klicken = zurück zur Suche',
    'Bent°Corner picks the best candidates itself (commanders by the good cards you own in their colors, 60-card decks by color + theme)':
        'Bent°Corner sucht selbst die besten Kandidaten (Commander nach den guten Karten, die du in ihren Farben hast, 60er nach Farbe + Thema)',
    'Your commanders – pre-sorted. At most %1 are checked in detail (this takes a moment, you can keep working):':
        'Deine Commander – vorsortiert. Höchstens %1 werden genauer geprüft (das dauert einen Moment, du kannst weiterarbeiten):',
    "Online lookups (Scryfall …) contain only the cards you look up – no identifier. Commander Spellbook and EDHTop16 only from Near Orbit on and with their switch on: to Spellbook the card list of the Commander deck you open or edit (or the link you load), to EDHTop16 only the commander's name. There is no tracking.":
        "Online-Abfragen (Scryfall …) enthalten nur die Karten, die du nachschlägst – keine Kennung. Commander Spellbook und EDHTop16 nur ab Nahem Orbit und mit eingeschaltetem Schalter: an Spellbook die Kartenliste des Commander-Decks, das du öffnest oder änderst (oder der Link, den du lädst), an EDHTop16 nur der Name des Commanders. Tracking gibt es nicht.",
    "Combos and tournament data (Commander Spellbook, EDHTop16)": "Kombos und Turnierdaten (Commander Spellbook, EDHTop16)",
    "When you open or edit a Commander deck, its card list (names and counts) goes to commanderspellbook.com to find combos and estimate the bracket, and the commander's name to edhtop16.com for tournament numbers. Off: combos only from a small list in the app, no tournament numbers. Also for decks your friends share with you.":
        "Öffnest oder änderst du ein Commander-Deck, geht seine Kartenliste (Namen und Anzahl) an commanderspellbook.com – für Kombos und die Bracket-Schätzung – und der Name des Commanders an edhtop16.com – für Turnierzahlen. Aus: Kombos nur aus einer kleinen Liste in der App, keine Turnierzahlen. Auch für Decks, die Freunde mit dir teilen.",
    "Loading a deck by link goes through Commander Spellbook – from Near Orbit on, with the Spellbook switch on. You can paste the list as text.":
        "Ein Deck per Link laden geht über Commander Spellbook – ab Nahem Orbit, wenn der Spellbook-Schalter an ist. Du kannst die Liste als Text einfügen.",
})

TEXTS.update({  # search fields and deck rules of games with Leaders, Life and Counter
    "Life": "Leben", "Power": "Kraft", "Counter": "Konter", "Attribute": "Attribut", "Types": "Typen",
    "Keywords": "Schlüsselwörter", "With Counter": "Mit Konter", "exactly 50 + Leader": "genau 50 + Leader",
    "Parallel / alt art": "Parallel / Alt-Art", "Booster Box (24)": "Booster-Box (24)",
    "e.g. Straw Hat Crew, Navy": "z. B. Straw Hat Crew, Navy", "e.g. Rush, Blocker, On Play": "z. B. Rush, Blocker, On Play",
    "K.O.s, trashes or bounces opposing cards": "K.O.t, wirft ab oder schickt gegnerische Karten zurück",
    "brings out extra DON!!": "bringt zusätzliche DON!! ins Spiel", "can block attacks": "kann Angriffe blocken",
    "Purple": "Lila", "Yellow": "Gelb",
    "Build Standard or Extra decks – Leader, colors, ban list and ownership": "Decks für Standard oder Extra bauen – Leader, Farben, Bannliste und Besitz",
    "Block icon": "Block",
})
RULES += [  # deck notes of games with a Leader, test page
    (r"(\d+) Leaders in the deck \(exactly 1\)", r"\1 Leader im Deck (genau 1)"),
    (r"(.+) doesn't match the Leader's colors", r"\1 passt nicht zu den Farben des Leaders"),
    (r"(\S+) and (\S+) may not be in the same deck", r"\1 und \2 dürfen nicht zusammen in ein Deck"),
]

TEXTS.update({  # Settings → Skin: base looks and colors (ui/look.py)
    'Gray (default)': 'Grau (Standard)',
    'Neon (classic)': 'Neon (klassisch)',
    'Light': 'Hell',
    'Accent (glow, selection)': 'Akzent (Leuchten, Auswahl)',
    'Accent dark (active areas)': 'Akzent dunkel (aktive Flächen)',
    'Background': 'Hintergrund',
    'Surface': 'Fläche',
    'Surface light': 'Fläche hell',
    'Buttons': 'Knöpfe',
    'Lines & borders': 'Linien & Rahmen',
    'Borders light': 'Rahmen hell',
    'Text muted': 'Text gedämpft',
    'Text grey': 'Text grau',
    'Text dark grey': 'Text dunkelgrau',
    'Hit / pink': 'Hit / Pink',
    'Green (good)': 'Grün (gut)',
    'Red (error)': 'Rot (Fehler)',
})

TEXTS.update({  # Settings pages (ui/qsetpages.py)
    'Tick if the image is upside down (e.g. camera mounted overhead).\nBoth ticks = image rotated by 180°.': 'Anhaken, wenn das Bild auf dem Kopf steht (z. B. Kamera über Kopf montiert).\nBeide Haken = Bild um 180° gedreht.',
    'Hit animation from this price': 'Ab diesem Preis kommt die Hit-Animation',
    'Scan hints (glare, too dark, blurry)': 'Hinweise beim Scannen (Spiegelung, zu dunkel, unscharf)',
    'permanently (until the next card)': 'dauerhaft (bis zur nächsten Karte)',
    'Sounds while scanning': 'Töne beim Scannen',
    'Show log overview on the other side': 'Log-Überblick auf der anderen Seite anzeigen',
    'Tick if the text appears mirrored': 'Anhaken, wenn die Schrift seitenverkehrt steht',
    'How often in a row the same card must be recognized': 'So oft hintereinander muss dieselbe Karte erkannt werden',
    'when ending a log: cards preselected for the collection': 'beim Beenden eines Logs: Karten vorausgewählt in die Sammlung',
    'Default in the “End log” dialog': 'Vorauswahl im Dialog „Log beenden“',
    'Scan': 'Scannen',
    'Legal': 'Rechtliches',
    'Automatic': 'Automatisch',
    'Automatic: euro/German Cardmarket, otherwise TCGplayer.': 'Automatisch: Euro/Deutsch Cardmarket, sonst TCGplayer.',
    'Search …': 'Suchen …',
    'Open this section': 'Diesen Bereich öffnen',
    'Click a path to open its section – the switches work right here in the list.': 'Ein Klick auf einen Pfad öffnet den Bereich – die Schalter wirken direkt hier in der Trefferliste.',
    'Collection & prices →': 'Sammlung & Preise →',
    'Set list for search': 'Set-Liste für die Suche',
    'YOUR COLLECTION': 'DEINE SAMMLUNG',
    'Scan data': 'Scan-Daten',
    'When you correct a misrecognized card, Bent°Corner keeps the crop of that card (not the whole camera image – so no faces or rooms) and a line of text: what was recognized and what is right. At most 20 MB, the oldest drop out. The data stays on your computer until you click “Send” yourself. Turn off, view and delete: Settings → Friends & privacy → Scan data.': 'Korrigierst du eine falsch erkannte Karte, merkt sich Bent°Corner den Ausschnitt dieser Karte (kein ganzes Kamerabild – also keine Gesichter oder Räume) und eine Zeile Text: was erkannt wurde und was richtig ist. Höchstens 20 MB, die ältesten fallen heraus. Die Daten bleiben auf deinem Rechner, bis du selbst auf „Senden“ klickst. Abschalten, ansehen und löschen: Einstellungen → Freunde & Privatsphäre → Scan-Daten.',
    'Game, language, program window, background and data folder': 'Spiel, Sprache, Programmfenster, Hintergrund und Datenordner',
    'Scanning': 'Scannen',
    'Camera, recognition, scan frame and how the stream looks': 'Kamera, Erkennung, Scanrahmen und wie der Stream aussieht',
    'Currency, language, prices and export': 'Währung, Sprache, Preise und Export',
    'Presentation': 'Darstellung',
    'How cards and lists look, animations & performance': 'Wie Karten und Listen aussehen, Animationen & Leistung',
    'Skin': 'Skin',
    'Look, colors, fonts and corners': 'Look, Farben, Schriften und Ecken',
    'Friends & privacy': 'Freunde & Privatsphäre',
    'What the program shares and sends – every switch is only here': 'Was das Programm teilt und sendet – jeder Schalter steht nur hier',
    'What the program knows: database, languages, images': 'Was das Programm weiß: Datenbank, Sprachen, Bilder',
    'Updates': 'Updates',
    'New versions and patch history': 'Neue Versionen und Patch-Historie',
    'Legal notice, privacy policy, terms, sources and licenses': 'Impressum, Datenschutz, Nutzung, Quellen und Lizenzen',
    'About Bent°Corner': 'Über Bent°Corner',
    'Who is behind it, version and a coffee': 'Wer dahintersteckt, Version und ein Kaffee',
    'Psst – a little easter egg': 'Psst – kleines Easter Egg',
    'Everyday': 'Alltag',
    'Looks': 'Aussehen',
    'Your data': 'Deine Daten',
    'Advanced': 'Erweitert',
    'Numbers': 'Zahlen',
    'Collect misrecognized cards': 'Falsch erkannte Karten sammeln',
    'Show MTGO price (Tix)': 'MTGO-Preis (Tix) zeigen',
    'Price on Magic Online (digital cards) in the detail view – irrelevant for paper cards': 'Preis auf Magic Online (digitale Karten) in der Detailansicht – für Papierkarten unwichtig',
    'Collection & prices': 'Sammlung & Preise',
    'Check now': 'Jetzt prüfen',
    'Collect wrongly recognised cards (scan data, stays on this computer)': 'Falsch erkannte Karten sammeln (Scan-Daten, bleiben auf dem Rechner)',
    'Show condition on the tiles': 'Zustand auf den Kacheln zeigen',
})

TEXTS.update({  # ui/librarycore.py – detail view: Yu-Gi-Oh! prints shown with the English image
    "Image: English print": "Bild: englischer Druck",
})

TEXTS.update({  # app.py LEGAL_PARTS – lines of games that are ready (filled into “Sources” and “Datenschutz”)
    " · Disney Lorcana – <a href='https://lorcanajson.org'>LorcanaJSON</a> (from the official Disney Lorcana app)":
        " · Disney Lorcana – <a href='https://lorcanajson.org'>LorcanaJSON</a> (aus der offiziellen Disney-Lorcana-App)",
    " · Disney Lorcana – Ravensburger, through our image mirror": " · Disney Lorcana – Ravensburger, über unseren Bild-Spiegel",
    " and ": " und ",
})

TEXTS.update({  # app.py LEGAL_TEXT – prices explained, sources by data type, camera never leaves the PC
    "Sources": "Quellen",
    "Bent°Corner doesn't make its own prices. It shows the guide values of the two big marketplaces: <b>Cardmarket</b> (Europe, in €, the “trend” price) and <b>TCGplayer</b> (USA, in $, the “market price”); foils have their own value. That's why a card has one or two values – if one marketplace doesn't list it, only the other one is shown.<br><br>Where they come from: Magic via the daily bulk data of <a href='https://scryfall.com'>Scryfall</a>. Pokémon and Disney Lorcana: the Cardmarket price guide (the app downloads the file itself, at most once a day) and TCGplayer via the Bent°Corner price server (data from <a href='https://tcgcsv.com'>TCGCSV</a>). Yu-Gi-Oh!: both from the Bent°Corner price server (Cardmarket via <a href='https://ygoprodeck.com'>YGOPRODeck</a>, TCGplayer via TCGCSV).<br><br>How often: the marketplaces update their values once a day; Bent°Corner fetches them as set under Settings (default: when the app starts). Other currencies are converted with the daily rates of the European Central Bank (<a href='https://frankfurter.dev'>Frankfurter</a>).<br><br>All prices are guide values and without guarantee. They change constantly, can be outdated and are not a recommendation to buy, sell or trade. Values of collections, packs and sets are sums of these guide values.":
        "Bent°Corner macht keine eigenen Preise. Es zeigt die Richtwerte der zwei großen Marktplätze: <b>Cardmarket</b> (Europa, in €, der „Trend“-Preis) und <b>TCGplayer</b> (USA, in $, der „Market Price“); Foils haben einen eigenen Wert. Deshalb hat eine Karte einen oder zwei Werte – führt ein Marktplatz sie nicht, steht nur der andere da.<br><br>Woher: Magic über die täglichen Bulk-Daten von <a href='https://scryfall.com'>Scryfall</a>. Pokémon und Disney Lorcana: die Cardmarket-Preisliste (die App lädt die Datei selbst, höchstens einmal am Tag) und TCGplayer über den Bent°Corner-Preisserver (Daten von <a href='https://tcgcsv.com'>TCGCSV</a>). Yu-Gi-Oh!: beides vom Bent°Corner-Preisserver (Cardmarket über <a href='https://ygoprodeck.com'>YGOPRODeck</a>, TCGplayer über TCGCSV).<br><br>Wie oft: Die Marktplätze aktualisieren ihre Werte einmal am Tag; Bent°Corner holt sie so, wie du es in den Einstellungen festlegst (Standard: beim Start). Andere Währungen werden mit den Tageskursen der Europäischen Zentralbank umgerechnet (<a href='https://frankfurter.dev'>Frankfurter</a>).<br><br>Alle Preise sind Richtwerte und ohne Gewähr. Sie ändern sich ständig, können veraltet sein und sind keine Empfehlung zum Kaufen, Verkaufen oder Tauschen. Werte von Sammlungen, Packs und Sets sind Summen dieser Richtwerte.",
    "<b>Card data:</b> Magic – <a href='https://scryfall.com'>Scryfall</a> · Pokémon – <a href='https://tcgdex.dev'>TCGdex</a> · Yu-Gi-Oh! – <a href='https://ygoprodeck.com'>YGOPRODeck</a>{lorcana_data}{more_data}.<br><b>Card images:</b> Magic – Scryfall (the app loads them itself) · Pokémon – TCGdex, through our image mirror (supplementary images: <a href='https://pokemontcg.io'>pokemontcg.io</a>) · Yu-Gi-Oh! – YGOPRODeck, hosted on our server as YGOPRODeck requires{lorcana_images}{more_images}.<br><b>Prices:</b> Cardmarket and TCGplayer (see Prices) · price history for Magic: <a href='https://mtgjson.com'>MTGJSON</a>.<br><b>Exchange rates:</b> European Central Bank (reference rates, via Frankfurter)<br><b>Symbols:</b> mana symbols are redrawn by Bent°Corner (they remain property of Wizards of the Coast); the game icons are our own pixel art – no publisher logos, no set symbols.<br><b>SCAN°:</b> the fingerprint indexes in the data packs are computed by Bent°Corner from the card images and contain no images.":
        "<b>Kartendaten:</b> Magic – <a href='https://scryfall.com'>Scryfall</a> · Pokémon – <a href='https://tcgdex.dev'>TCGdex</a> · Yu-Gi-Oh! – <a href='https://ygoprodeck.com'>YGOPRODeck</a>{lorcana_data}{more_data}.<br><b>Kartenbilder:</b> Magic – Scryfall (die App lädt sie selbst) · Pokémon – TCGdex, über unseren Bild-Spiegel (ergänzende Bilder: <a href='https://pokemontcg.io'>pokemontcg.io</a>) · Yu-Gi-Oh! – YGOPRODeck, auf unserem Server, wie YGOPRODeck es verlangt{lorcana_images}{more_images}.<br><b>Preise:</b> Cardmarket und TCGplayer (siehe Preise) · Preisverlauf für Magic: <a href='https://mtgjson.com'>MTGJSON</a>.<br><b>Wechselkurse:</b> Europäische Zentralbank (Referenzkurse, über Frankfurter)<br><b>Symbole:</b> Manasymbole zeichnet Bent°Corner selbst nach (sie bleiben Eigentum von Wizards of the Coast); die Spiel-Symbole sind eigene Pixel-Bilder – keine Logos der Verlage, keine Set-Symbole.<br><b>SCAN°:</b> Die Fingerabdruck-Indizes in den Datenpaketen berechnet Bent°Corner aus den Kartenbildern; sie enthalten keine Bilder.",
    "<b>The camera image never leaves your computer when you scan</b> – SCAN° (our smart card search) runs entirely on your PC: it reads the cards (fingerprinting) to find them again when you scan a card you own – nothing more. <b>No AI that could generate cards is trained with the card images.</b> While scanning, Bent°Corner only downloads images of cards to compare them (the request contains the card, never your camera image). Card pictures leave your computer only if you want them to: uploads from the Scan Studio and the scan data you send yourself.<br><br>At start, Bent°Corner reads which processor, how much memory and which graphics card are installed – only to set up SCAN° and animations. This stays on your computer. Online lookups (Scryfall …) contain only the cards you look up – no identifier. Commander Spellbook and EDHTop16 only from Near Orbit on and with their switch on: to Spellbook the card list of the Commander deck you open or edit (or the link you load), to EDHTop16 only the commander's name. Our own server: the app checks for updates every 6 hours (version file only); images of {mirror_games} come through our image mirror (only if it can't deliver an image because of a fault does the app ask the source directly – not for a game or images we have switched off), Yu-Gi-Oh! data, images and prices from our server. Prices and exchange rates only from Near Orbit on (Bent°Corner Orbit, Settings → Friends & privacy). Only in Full Orbit, which you turn on yourself: the exchange with friends (end-to-end encrypted), the online backup and sync of your devices if you also turn them on there (end-to-end encrypted), anonymous usage numbers if you also turn them on there (once a week, without any ID), and uploads from the Scan Studio. Details: <a href='https://bentcorner.app/datenschutz.html'>privacy policy</a>.":
        "<b>Das Kamerabild verlässt beim Scannen nie deinen Computer</b> – SCAN° (unsere smarte Kartensuche) läuft komplett auf deinem PC: Es liest die Karten aus (Fingerprinting), um sie beim Scannen wiederzufinden, wenn du sie besitzt – mehr nicht. <b>Mit den Kartenbildern wird keine KI trainiert, die Karten erzeugen könnte.</b> Beim Scannen lädt Bent°Corner nur Bilder von Karten zum Vergleichen (die Anfrage nennt die Karte, nie dein Kamerabild). Kartenbilder verlassen deinen Rechner nur, wenn du es willst: Uploads aus dem Scan-Studio und Scan-Daten, die du selbst sendest.<br><br>Bent°Corner liest beim Start aus, welcher Prozessor, wie viel Arbeitsspeicher und welche Grafikkarte verbaut sind – nur um SCAN° und Animationen passend einzustellen. Diese Angaben bleiben auf deinem Rechner. Online-Abfragen (Scryfall …) enthalten nur die Karten, die du nachschlägst – keine Kennung. Commander Spellbook und EDHTop16 nur ab Nahem Orbit und mit eingeschaltetem Schalter: an Spellbook die Kartenliste des Commander-Decks, das du öffnest oder änderst (oder der Link, den du lädst), an EDHTop16 nur der Name des Commanders. Unser eigener Server: Die App fragt alle 6 Stunden nach Updates (nur die Versionsdatei); Bilder von {mirror_games} kommen über unseren Bild-Spiegel (nur wenn er ein Bild wegen einer Störung nicht liefern kann, lädt die App es direkt von der Quelle – nicht bei einem Spiel oder Bildern, die wir abgeschaltet haben), Yu-Gi-Oh!-Daten, -Bilder und -Preise von unserem Server. Preise und Wechselkurse erst ab „Naher Orbit“ (Bent°Corner Orbit, Einstellungen → Freunde & Privatsphäre). Nur im „Ganzen Orbit“, den du selbst einschaltest: der Austausch mit Freunden (Ende-zu-Ende verschlüsselt), die Online-Sicherung und der Abgleich deiner Geräte, wenn du sie dort zusätzlich einschaltest (Ende-zu-Ende verschlüsselt), anonyme Nutzungszahlen, wenn du sie dort zusätzlich einschaltest (einmal pro Woche, ohne jede Kennung), und Uploads aus dem Scan-Studio. Mehr dazu: <a href='https://bentcorner.app/datenschutz.html'>Datenschutzerklärung</a>.",
})

TEXTS.update({  # scanner: card search offered for a card without a hit (scan_ctl.unknown_card_check)
    "Card search open – pick the card or take it away": "Kartensuche offen – Karte auswählen oder wegnehmen",
})

RULES += [  # Notschalter je Spiel (games/offswitch.py, system/upkeep_ctl.py, ui/quickshell.py)
    (r"No longer available: (.+)", r"Nicht mehr verfügbar: \1"),
    (r"(.+) is available again\.", r"\1 ist wieder verfügbar."),
    (r"(.+): images are back\.", r"\1: Die Bilder sind wieder da."),
    (r"Bent°Corner switches to (.+) now\.", r"Bent°Corner wechselt jetzt zu \1."),
]

TEXTS.update({  # Scan page tiles (ui/scantiles.py, ScanTiles.qml, ScanPage.qml)
    "since {t}": "seit {t}",
    "Shown in the stream view – click: only here": "In der Stream-Ansicht zu sehen – Klick: nur hier",
    "Only here – click: also in the stream view": "Nur hier – Klick: auch in der Stream-Ansicht",
    "No log – starts with the first card": "Kein Log – startet mit der ersten Karte",
    "End …": "Beenden …",
    "Start": "Starten",
    "Name this log": "Log benennen",
    "No log yet": "Noch kein Log",
    "Only possible while at most one pack is scanned": "Nur möglich, solange höchstens ein Pack gescannt ist",
    "enter": "eintragen",
    "More": "Mehr",
    "cards": "Karten",
    "Last hit": "Letzter Treffer",
    "Nothing scanned yet": "Noch nichts gescannt",
    "Status": "Status",
    "Resume": "Weiter",
    "Scan frame": "Scanrahmen",
    "Arrange tiles": "Kacheln anordnen",
    "Show the grid: move tiles by their grip, resize them at an edge or the bottom right corner":
        "Raster zeigen: Kacheln am Griff verschieben, am Rand oder an der Ecke unten rechts größer/kleiner ziehen",
    "Keys": "Tasten",
    "All tiles and keys": "Alle Kacheln und Tasten",
    "Only the tiles marked “Stream”, bars away – a mouse move brings them back (S)":
        "Nur die Kacheln mit „Stream“, Leisten weg – eine Mausbewegung holt sie kurz zurück (S)",
    "Keys while scanning": "Tasten beim Scannen",
    "They work while no window is open. Esc closes.": "Gelten, solange kein Fenster offen ist. Esc schließt.",
    "Pause / resume": "Pause / weiter",
    "Search and add a card": "Karte suchen und hinzufügen",
    "New pack (opening boosters)": "Neues Pack (Booster öffnen)",
    "Stream view on/off": "Stream-Ansicht an/aus",
    "Edit the last card": "Letzte Karte bearbeiten",
    "Count the last card once more": "Letzte Karte noch einmal zählen",
    "Next finish": "Nächste Ausführung",
    "Next condition": "Nächster Zustand",
    "I give this away (trade scan)": "Gebe ich weg (Tausch-Scan)",
    "Open the library": "Bibliothek öffnen",
    "Close window / scan frame": "Fenster / Scanrahmen schließen",
    "Camera & overlay: device, mirroring, overlay": "Kamera & Overlay: Gerät, Spiegeln, Overlay",
    "Classic overlay (painted boxes instead of the tiles)": "Klassisches Overlay (gemalte Kästen statt der Kacheln)",
    "The scan page then shows the earlier overlay: current card, pack list and log box painted into the picture – the tiles are off. The settings below are for it.":
        "Die Scan-Seite zeigt dann das bisherige Overlay: aktuelle Karte, Packliste und Log-Kasten ins Bild gemalt – die Kacheln sind aus. Die Einstellungen darunter gelten dafür.",
})

TEXTS.update({  # Stats: packs only when opening boosters
    "As soon as you scan cards, you'll see how it's going here: value, balance, highlights.":
        "Sobald du Karten scannst, siehst du hier, wie es läuft: Wert, Bilanz, Highlights.",
    "Is it worth it?": "Lohnt es sich?",
    "Its best cards – and how it compares.": "Ihre besten Karten – und wie sie im Vergleich abschneidet.",
    "all logs": "alle Logs",
    "Ø per card": "Ø pro Karte",
    "cards worth {value}+": "Karten ab {value}",
    "In <b>{n}</b> logs you scanned <b>{cards}</b> cards. Enter what you paid in the stream info – then your balance shows up here.":
        "In <b>{n}</b> Logs hast du <b>{cards}</b> Karten gescannt. Trag in der Stream-Info ein, was du bezahlt hast – dann siehst du hier deine Bilanz.",
    "In <b>{n}</b> logs you scanned <b>{cards}</b> cards worth <b>{value}</b>. Where you entered what you paid, that is ":
        "In <b>{n}</b> Logs hast du Karten im Wert von <b>{value}</b> gescannt (<b>{cards}</b> Karten). Wo du eingetragen hast, was du bezahlt hast, sind das ",
    "How are your logs, trades and collection doing?": "Wie laufen deine Logs, Tausche und deine Sammlung?",
    "Which tags count towards the log stats": "Welche Tags in die Log-Statistik einfließen",
})

TEXTS.update({  # Session kind "scanning cards" (ui/qscan.py)
    "One list of cards – no packs": "Eine Liste von Karten – keine Packs",
})

TEXTS.update({  # Stats without packs (ui/statsview.py)
    "Card value vs. what you paid – per log and over time.": "Kartenwert und Einsatz – pro Log und über die Zeit.",
})

TEXTS.update({  # Scan page tiles – two more
    "All keys of the scan page": "Alle Tasten der Scan-Seite",
    "Remove the last card": "Letzte Karte entfernen",
})

TEXTS.update({  # Sessions page: empty state without boosters as the default
    "No logs yet. A log starts by itself with the first card you scan – with value and balance.":
        "Noch keine Logs. Ein Log entsteht von selbst mit der ersten gescannten Karte – mit Wert und Bilanz.",
})

TEXTS.update({  # Scan settings + camera window with the tiles
    "Show the card list": "Kartenliste anzeigen",
    "Log name, what you paid and – when opening boosters – the pack type are set right on the scan page (log tile) – they belong to the log.":
        "Log-Name, was du bezahlt hast und – beim Booster-Öffnen – der Pack-Typ werden direkt auf der Scan-Seite eingestellt (Kachel „Log“) – sie gehören zum Log.",
    "The scan page shows tiles – move and resize them right there (“Arrange tiles”). The classic overlay is in the scan settings.":
        "Die Scan-Seite zeigt Kacheln – verschieben und größer/kleiner ziehen direkt dort („Kacheln anordnen“). Das klassische Overlay steht in den Scan-Einstellungen.",
})

TEXTS.update({  # scan page bottom bar: one camera key
    "Camera: on/off, device, mirroring": "Kamera: an/aus, Gerät, Spiegeln",
    "Camera off": "Kamera aus",
})

TEXTS.update({  # Sessions page hint without packs
    "Pick a log on the left – then you can edit it and correct its cards here.":
        "Wähle links ein Log – hier kannst du es dann bearbeiten und seine Karten korrigieren.",
})

TEXTS.update({  # Sessions → "As list": straight to the list in the Library
    "List created from the log": "Liste aus dem Log angelegt",
})

TEXTS.update({  # Sessions + Stats in one tab (SessionsHead, scan stats window)
    "All stats →": "Alle Statistiken →",
    "Logs & stats → Stats – the arrow on “Scan” leads back": "Logs & Statistik → Statistik – der Pfeil an „Scannen“ führt zurück",
})

TEXTS.update({  # friends menu: friends live in Trade, your ID only in the profile
    "Your own ID is in your profile – to copy and share.": "Deine eigene ID steht im Profil – zum Kopieren und Weitergeben.",
    "Open profile →": "Profil öffnen →",
    "Your ID and profile →": "Deine ID und Profil →",
    "Folders, notes and more under Lists & Orbit →": "Ordner, Notizen und mehr unter Listen & Orbit →",
})

RULES += [  # changes by hand on the Sessions page
    (r"(\d+) added · (\d+) taken out by hand – already in your collection", r"\1 hinzugefügt · \2 von Hand entnommen – schon in deiner Sammlung"),
    (r"(\d+) changes", r"\1 Änderungen"),
]

TEXTS.update({  # changes by hand on the Sessions page (filter, list, undo per line)
    "By hand": "Manuell",
    "1 change": "1 Änderung",
    "No ID yet – nothing to change.": "Noch keine Kennung – es gibt nichts zu wechseln.",
    "This device was removed – nothing is sent until you decide.": "Dieses Gerät wurde abgemeldet – es wird nichts gesendet, bis du entscheidest.",
    "No connection – we'll delete your online data as soon as this device is back online. Until then Bent°Corner won't set up anything new.": "Keine Verbindung – deine Online-Daten löschen wir, sobald dieses Gerät wieder online ist. Bis dahin richtet Bent°Corner nichts Neues ein.",
    "Changes by hand": "Änderungen von Hand",
    "Changes by hand outside the scanner – each line can be undone on its own": "Änderungen von Hand außerhalb des Scanners – jede Zeile lässt sich einzeln zurücknehmen",
    "Changes by hand are already in your collection – undo single lines instead": "Änderungen von Hand sind schon in deiner Sammlung – nimm stattdessen einzelne Zeilen zurück",
    "Undo anyway?": "Trotzdem zurücknehmen?",
    "Take it back anyway?": "Trotzdem zurücknehmen?",
    "Change undone": "Änderung zurückgenommen",
    "Everything you added or took out by hand on this day (not in a log). Each line can be undone on its own – the cards are already in your collection.":
        "Alles, was du an diesem Tag von Hand hinzugefügt oder entnommen hast (nicht in einem Log). Jede Zeile lässt sich einzeln zurücknehmen – die Karten sind schon in deiner Sammlung.",
    "Take this change back – the collection follows": "Diese Änderung zurücknehmen – die Sammlung passt sich an",
})

TEXTS.update({  # stats: "what you paid" lives in the session now (not the old stream info)
    "In <b>{n}</b> logs you opened <b>{packs}</b> packs with <b>{cards}</b> cards. Enter what you paid in the log (scan page: the Log tile, or here in the list) – then your balance shows up here.":
        "In <b>{n}</b> Logs hast du <b>{packs}</b> Packs mit <b>{cards}</b> Karten geöffnet. Trag im Log ein, was du bezahlt hast (Scan-Seite: Kachel „Log“, oder hier in der Liste) – dann siehst du hier deine Bilanz.",
    "In <b>{n}</b> logs you scanned <b>{cards}</b> cards. Enter what you paid in the log (scan page: the Log tile, or here in the list) – then your balance shows up here.":
        "In <b>{n}</b> Logs hast du <b>{cards}</b> Karten gescannt. Trag im Log ein, was du bezahlt hast (Scan-Seite: Kachel „Log“, oder hier in der Liste) – dann siehst du hier deine Bilanz.",
})

TEXTS.update({  # session window: preferred sets when opening boosters (the menu with several at once)
    "Sets (preferred when scanning)": "Sets (bevorzugt beim Scannen)",
    "Preferred sets": "Bevorzugte Sets",
    "none chosen": "keine gewählt",
    "Choose …": "Auswählen …",
    "The scanner prefers these sets when two prints look alike – type to filter":
        "Der Scanner bevorzugt diese Sets, wenn sich zwei Drucke ähneln – Tippen filtert",
})

TEXTS.update({  # Library: editing a picked list right there (tool row above the grid)
    "Search above, pick a card, then +": "Oben suchen, Karte wählen, dann +",
    "%1 cards on the list": "%1 Karten auf der Liste",
    "+ Put on the list": "+ Auf die Liste",
    "Opens the list's price alert under Lists & Orbit → Price alerts": "Öffnet den Preisalarm der Liste unter Listen & Orbit → Preisalarme",
    "+ Search cards": "+ Karten suchen",
    "Search all cards and put them on this list – Done shows the list again": "Alle Karten durchsuchen und auf diese Liste legen – „Fertig“ zeigt wieder die Liste",
    "Show all cards again": "Wieder alle Karten zeigen",
})
TEXTS["%1 hidden by search or filters"] = "%1 durch Suche oder Filter ausgeblendet"
TEXTS.update({  # Orbit's Core shows no prices (Oliver/legal 06.11.) – legal's sentences
    "Prices are available from Near Orbit on – nothing from your collection goes out.":
        "Preise gibt es ab Naher Orbit – dabei geht nichts aus deiner Sammlung raus.",
    "Prices from Near Orbit": "Preise ab Naher Orbit",
    "Change level": "Stufe ändern",
    "Nobody sees your profile.": "Niemand sieht dein Profil.",
})
TEXTS.update({  # friends and trade tickets only in Full Orbit, no friends by file (Oliver 06.11., B) – legal's sentences
    "Friends are available in Full Orbit.": "Freunde gibt es im Ganzen Orbit.",
    "Friends and trading are available in Full Orbit.": "Freunde und Tausch gibt es im Ganzen Orbit.",   # trade offers (legal)
    "This friend is only connected by file – connect through your IDs to share via the mailbox.":
        "Dieser Freund ist nur per Datei verbunden – verbindet euch über eure IDs, um über den Briefkasten zu teilen.",
    "by file only": "nur per Datei",
    "Add friends by their ID – in the friends menu at the top right. What they share with you then arrives on its own; what you share, you choose per friend.":
        "Freunde fügst du über ihre ID hinzu – im Freunde-Menü oben rechts. Was sie mit dir teilen, kommt dann von selbst; was du teilst, legst du je Freund selbst fest.",
    "No friends yet – add someone by their ID in the friends menu at the top right.":
        "Noch keine Freunde – füge jemanden über seine ID im Freunde-Menü oben rechts hinzu.",
    "Load a trade ticket": "Tauschticket laden",
    "Trade tickets (*.png *.jpg *.jpeg *.webp)": "Tauschtickets (*.png *.jpg *.jpeg *.webp)",
    "Your trade lists – and if you like your library – as CSV or a text list for other apps.":
        "Deine Tauschlisten – und auf Wunsch deine Bibliothek – als CSV oder Textliste für andere Apps.",
    "No trade offers yet. In a trade with a friend: check cards → “Share as ticket”. A ticket from someone else: New log → Trade ticket (image or camera).":
        "Noch keine Tauschangebote. Im Tausch mit einem Freund: Karten anhaken → „Als Ticket teilen“. Ein Ticket von jemand anderem: Neues Log → Tauschticket (Bild oder Kamera).",
    "To add cards you need this friend's cards – connect through your IDs. You can change counts and money directly.":
        "Für neue Karten brauchst du die Karten dieses Freundes – verbindet euch über eure IDs. Anzahl und Geld kannst du direkt ändern.",
})

TEXTS.update({  # Bent°Corner Orbit (Oliver, 2026-10-29): Kern · Naher Orbit · Ganzer Orbit – the sentences word for word
    "Core": "Kern", "Near Orbit": "Naher Orbit", "Full Orbit": "Ganzer Orbit",
    "Your collection stays with you.": "Deine Sammlung bleibt bei dir.",
    "You only fetch something: prices and marketplaces. Nothing from your collection goes out.":
        "Du holst dir nur etwas ab, nämlich Preise und Märkte. Aus deiner Sammlung geht nichts raus.",
    "You share what you choose: lists, binders or your library go end-to-end encrypted only to your friends.":
        "Du teilst, was du willst: Listen, Binder oder deine Bibliothek gehen Ende-zu-Ende verschlüsselt nur an deine Freunde.",
    "Nothing from your collection leaves the device.": "Aus deiner Sammlung verlässt nichts das Gerät.",
    "Price downloads from our price server and the price sources (MTGJSON, Cardmarket, exchange rates) – they see your IP address like any website, but nothing from your collection. Plus, for Commander decks, Commander Spellbook and EDHTop16: Spellbook gets the card list (names and counts) of the deck you open or edit, to find combos; EDHTop16 gets only the commander's name, for tournament numbers (switch below).":
        "Preisabrufe von unserem Preis-Server und den Preisquellen (MTGJSON, Cardmarket, Wechselkurse) – sie sehen wie jede Webseite deine IP-Adresse, aber nichts aus deiner Sammlung. Dazu bei Commander-Decks Commander Spellbook und EDHTop16: Spellbook bekommt die Kartenliste (Namen und Anzahl) des Decks, das du öffnest oder änderst, und sucht darin Kombos; EDHTop16 bekommt nur den Namen des Commanders, für Turnierzahlen (Schalter unten).",
    "On top: a random ID at the Bent°Corner mailbox and end-to-end encrypted parcels only to your friends – the server can't read them. With an account on top: your online backup and the sync between your devices, end-to-end encrypted as well.":
        "Dazu: eine Zufalls-ID am Bent°Corner-Briefkasten und Ende-zu-Ende verschlüsselte Päckchen nur an deine Freunde – der Server kann sie nicht lesen. Mit Konto zusätzlich: deine Online-Sicherung und der Abgleich deiner Geräte, ebenfalls Ende-zu-Ende verschlüsselt.",
    "With Full Orbit you accept the <a href='{url}'>terms of use</a> for the exchange (age 13+). Change it any time.":
        "Mit „Ganzer Orbit“ akzeptierst du die <a href='{url}'>Nutzungsbedingungen</a> für den Austausch (ab 13 Jahren). Ändern geht jederzeit.",
    "Bent°Corner Orbit": "Bent°Corner Orbit", "Bent°Corner Orbit …": "Bent°Corner Orbit …",
    "New: Bent°Corner Orbit": "Neu: Bent°Corner Orbit",
    "The Trade tab is now called Orbit – everything that circles around your collection: prices, marketplaces, price alerts, friends and trading. Choose how far your data may travel. Preselected is what your settings did so far.":
        "Der Reiter Tausch heißt jetzt Orbit – alles, was um deine Sammlung kreist: Preise, Kartenmärkte, Preisalarme, Freunde und Tausch. Wähle, wie weit deine Daten reisen dürfen. Vorgewählt ist, was deine Einstellungen bisher getan haben.",
    "Card data, card images and updates come in every level – you set them separately (Settings → Card data and Updates). Change Orbit any time under Settings → Friends & privacy.":
        "Kartendaten, Kartenbilder und Updates kommen in jeder Stufe – die stellst du getrennt ein (Einstellungen → Kartendaten und Updates). Orbit änderst du jederzeit unter Einstellungen → Freunde & Privatsphäre.",
    "Card data, card images and updates come in every level – you set them separately (Settings → Card data and Updates).":
        "Kartendaten, Kartenbilder und Updates kommen in jeder Stufe – die stellst du getrennt ein (Einstellungen → Kartendaten und Updates).",
    "Do you want to use Bent°Corner Orbit?": "Möchtest du Bent°Corner Orbit nutzen?",
    "Orbit is everything that circles around your collection: prices, marketplaces, price alerts, friends and trading. The rings show how far your data travels – Near: you fetch, Full: you share.":
        "Orbit ist alles, was um deine Sammlung kreist: Preise, Kartenmärkte, Preisalarme, Freunde und Tausch. Die Ringe zeigen, wie weit deine Daten reisen – Nah: du holst, Ganz: du teilst.",
    "Prices come with Near Orbit – Settings → Friends & privacy": "Preise gibt es ab „Naher Orbit“ – Einstellungen → Freunde & Privatsphäre",
    "Core: Bent°Corner fetches no prices. Prices, marketplaces and price alerts come with Near Orbit.":
        "Kern: Bent°Corner holt keine Preise. Preise, Kartenmärkte und Preisalarme gibt es ab „Naher Orbit“.",
    "Only in Full Orbit – the exchange with friends runs through the Bent°Corner mailbox.":
        "Nur im Ganzen Orbit – der Austausch mit Freunden läuft über den Bent°Corner-Briefkasten.",
    "Full Orbit – share with friends": "Ganzer Orbit – mit Freunden teilen",
    "This lets you add friends by their ID and share lists and binders with them.\n\nEverything is end-to-end encrypted: the server only sees a random ID and encrypted parcels – no names, no cards. Parcels are deleted once fetched, IP addresses are not stored.\n\nBack to Near Orbit any time under Settings → Friends & privacy.":
        "Damit kannst du Freunde über ihre ID hinzufügen und Listen und Binder mit ihnen teilen.\n\nAlles ist Ende-zu-Ende verschlüsselt: Der Server sieht nur eine Zufalls-ID und verschlüsselte Päckchen – keine Namen, keine Karten. Päckchen werden nach dem Abholen gelöscht, IP-Adressen nicht gespeichert.\n\nZurück zu „Naher Orbit“ jederzeit unter Einstellungen → Freunde & Privatsphäre.",
    "Switch to Full Orbit": "In den Ganzen Orbit wechseln",   # legal 07.11. (one wording for the key everywhere)
    "prices and friends off": "Preise und Freunde aus", "prices and alerts on, friends off": "Preise und Alarme an, Freunde aus",
    "prices, alerts and friends on": "Preise, Alarme und Freunde an",
    "Leave Full Orbit?": "Ganzen Orbit verlassen?",
    "Leaving Full Orbit deletes your shared lists, binders and decks from the server, and your friends delete their copy. Your friends and your ID stay – switch back any time.":
        "Beim Verlassen werden deine geteilten Listen, Binder und Decks vom Server gelöscht, deine Freunde löschen ihre Kopie. Deine Freunde und deine ID bleiben – du kannst jederzeit zurück.",
    "Leave": "Verlassen", "Stay": "Bleiben",
    # backup notice (Oliver, 29.10.)
    "Bent°Corner has no server for your collection: it lives only on this computer. If the computer breaks, gets lost or is set up anew, it is gone without a backup – we can't restore it either. The copies Bent°Corner makes on this computer at start only help with errors. That's why: a place outside – a USB stick, an external drive or a cloud folder. Bent°Corner backs up there by itself, as often as you set it below, keeps your last 5 backups (at most one per hour) and catches up as soon as the stick is back.": 'Bent°Corner hat keinen Server für deine Sammlung: Sie liegt nur auf diesem Computer. Geht er kaputt, verloren oder wird er neu aufgesetzt, ist sie ohne Sicherung weg – auch wir können sie nicht wiederherstellen. Die Kopien, die Bent°Corner beim Start auf diesem Computer anlegt, helfen nur bei Fehlern. Darum ein Ort außerhalb: ein USB-Stick, eine externe Festplatte oder ein Cloud-Ordner. Bent°Corner sichert dorthin von selbst, so oft du es unten einstellst, behält die letzten 7 und vier Wochen lang je eine, und holt verpasste Sicherungen nach, sobald der Stick wieder da ist.',
    'Bent°Corner supports local backups – automatically, too, into a cloud folder (OneDrive, Google Drive …) or onto a USB stick.': 'Bent°Corner unterstützt lokale Sicherungen – auch automatisch in einen Cloud-Ordner (OneDrive, Google Drive …) oder auf einen USB-Stick.',
    'Set up ›': 'Einrichten ›',
    'Opens after the setup ✓': 'Öffnet sich nach der Einrichtung ✓',
    # Orbit columns (.92)
    'You only fetch.': 'Du holst nur ab.',
    'You share – encrypted.': 'Du teilst – verschlüsselt.',
    'No prices': 'Keine Preise',
    'No friends': 'Keine Freunde',
    'Your collection stays with you': 'Deine Sammlung bleibt bei dir',
    'Prices & marketplaces': 'Preise & Märkte',
    '+ Friends & trading': '+ Freunde & Tausch',
    'Share lists & binders end-to-end encrypted': 'Listen & Binder Ende-zu-Ende verschlüsselt teilen',
    'More about it': 'Mehr dazu',
    # Einstellungen → Freunde & Privatsphäre aufräumen (lead 05.12., docs/entscheidungen/einstellungen-freunde.md)
    'Online lookups': 'Nachschlagen im Netz',
    "For Commander decks: the deck list goes to Spellbook, the commander's name to EDHTop16.":
        'Bei Commander-Decks: die Deckliste geht an Spellbook, der Name des Commanders an EDHTop16.',
    'When you look up a card, Bent°Corner asks online – for that card only, with no identifier. No tracking.':   # legal 05.12.
        'Schlägst du eine Karte nach, fragt Bent°Corner im Netz – nur nach dieser Karte, ohne Kennung. Kein Tracking.',
    "I'm at least 13. If under 18: my parents agree.": 'Ich bin mindestens 13. Unter 18: Meine Eltern sind einverstanden.',
    "We can't check your age, so we ask only once. Your answer stays on your device.":
        'Wir können dein Alter nicht prüfen und fragen nur einmal. Die Antwort bleibt auf deinem Gerät.',
    'Friends see your name, your card back and the names of your lists, binders and decks – and can report them to us.':
        'Freunde sehen deinen Namen, deine Kartenrückseite und die Namen deiner Listen, Binder und Decks – und können sie uns melden.',
    'Share my whole library with friends (all cards and counts)': 'Ganze Bibliothek mit Freunden teilen (alle Karten und Anzahlen)',
    'Only the crop of a corrected card, no camera image. Stays on this PC until you click “Send”.':
        'Nur der Ausschnitt korrigierter Karten, kein Kamerabild. Bleibt auf diesem PC, bis du auf „Senden“ klickst.',
    'Loading the online backup switches this device to Full Orbit – from then on it syncs with your other devices and backs up online.': 'Das Laden der Online-Sicherung schaltet dieses Gerät in den Ganzen Orbit – ab dann gleicht es sich mit deinen anderen Geräten ab und sichert online.',
    'Is this your first time with Bent°Corner?': 'Nutzt du Bent°Corner zum ersten Mal?',
    'New here': 'Neu hier',
    'I already have Bent°Corner': 'Ich habe Bent°Corner schon',
    'How do you bring your collection over?': 'Wie holst du deine Sammlung her?',
    'Link a device': 'Gerät verknüpfen',
    'With the code your other device shows.': 'Mit dem Code, den dein anderes Gerät zeigt.',
    'Load a backup': 'Sicherung laden',
    'Online with your protection code, or from a file.': 'Online mit deinem Schutz-Code oder aus einer Datei.',
    "I'm new after all": 'Ich bin doch neu',
    'Linking switches this device to Full Orbit – this includes syncing your devices and the online backup.': 'Verknüpfen schaltet dieses Gerät in den Ganzen Orbit – dazu gehören der Abgleich deiner Geräte und die Online-Sicherung.',
    'From a file': 'Aus einer Datei',
    'Only enter a code one of your own devices is showing right now – never one someone sends you. This device then gets access to your whole online backup and your friends, and its data is synced with your other devices.': 'Gib hier nur einen Code ein, den eines deiner eigenen Geräte gerade zeigt – nie einen, den dir jemand schickt. Dieses Gerät bekommt dann Zugang zu deiner ganzen Online-Sicherung und deinen Freunden, und seine Daten werden mit deinen anderen Geräten abgeglichen.',
    'A nickname is fine. Others see your name and card back as soon as you send or accept a friend request.': 'Ein Spitzname genügt. Andere sehen Namen und Kartenrückseite, sobald du eine Freundschaftsanfrage schickst oder annimmst.',
    'Until then nobody sees your profile. If syncing your devices or the online backup is switched on, your profile also travels end-to-end encrypted via our server to your own devices. More in the privacy policy.': 'Bis dahin sieht niemand dein Profil. Ist der Abgleich deiner Geräte oder die Online-Sicherung eingeschaltet, geht dein Profil außerdem Ende-zu-Ende verschlüsselt über unseren Server an deine eigenen Geräte. Mehr dazu in der Datenschutzerklärung.',
    'For Magic, your device loads cards and images straight from Scryfall, otherwise mostly through our server.': 'Karten und Bilder lädt dein Gerät bei Magic direkt von Scryfall, sonst meist über unseren Server.',
    'What you share with friends is encrypted so that only you and they can read it. For Magic, your device loads cards and images straight from Scryfall, otherwise mostly through our server.': 'Was du mit Freunden teilst, ist so verschlüsselt, dass nur ihr es lesen könnt. Karten und Bilder lädt dein Gerät bei Magic direkt von Scryfall, sonst meist über unseren Server.',
    'Backs up your collection, lists and friends encrypted on our server and syncs them between your devices.': 'Sichert Sammlung, Listen und Freunde verschlüsselt auf unserem Server und gleicht sie zwischen deinen Geräten ab.',
    'Add friends by their ID – in the friends menu at the top right.': 'Freunde fügst du über ihre ID hinzu – im Freunde-Menü oben rechts.',
    'No price alerts yet – click the bell on a card.': 'Noch keine Preisalarme – klick an einer Karte auf die Glocke.',
    'No trade offers yet – in a trade, tick cards → “Share as ticket”.': 'Noch keine Tauschangebote – im Tausch Karten anhaken → „Als Ticket teilen“.',
    'The last 90 days, each card from the day you own it.': 'Die letzten 90 Tage, jede Karte ab dem Tag, an dem sie dir gehört.',
    "Mark cards for trade or put some on your wishlist – then you'll see here what fits.": 'Markiere Karten zum Tauschen oder setz welche auf die Wunschliste – dann siehst du hier, was passt.',
    'For an automatic list, search or filter in the library first.': 'Für eine automatische Liste erst in der Bibliothek suchen oder filtern.',
    'Tip: scanner images or sharp phone photos beat the webcam – “Load file …” on the right.': 'Tipp: Scanner-Bilder oder scharfe Handyfotos sind besser als die Webcam – rechts über „Datei laden …“.',
    "This device takes over the phone's state. You can bring back what was here.": 'Dieses Gerät übernimmt den Stand vom Handy. Was hier war, kannst du zurückholen.',
    "This device takes over the PC's state. You can bring back what was here.": 'Dieses Gerät übernimmt den Stand vom PC. Was hier war, kannst du zurückholen.',
    "This device takes over the other device's state. You can bring back what was here.": 'Dieses Gerät übernimmt den Stand vom anderen Gerät. Was hier war, kannst du zurückholen.',
    "The phone takes over this device's state. What was there can be brought back on the phone.": 'Das Handy übernimmt den Stand dieses Geräts. Was dort war, kannst du am Handy zurückholen.',
    "The PC takes over this device's state. What was there can be brought back on the PC.": 'Der PC übernimmt den Stand dieses Geräts. Was dort war, kannst du am PC zurückholen.',
    "The other device takes over this device's state. What was there can be brought back on that device.": 'Das andere Gerät übernimmt den Stand dieses Geräts. Was dort war, kannst du dort zurückholen.',
    'The phone took over with its state. What was here is set aside – you can bring it back.': 'Das Handy hat seinen Stand übernommen. Was hier war, liegt beiseite – du kannst es zurückholen.',
    'The PC took over with its state. What was here is set aside – you can bring it back.': 'Der PC hat seinen Stand übernommen. Was hier war, liegt beiseite – du kannst es zurückholen.',
    'Another device took over with its state. What was here is set aside – you can bring it back.': 'Ein anderes Gerät hat seinen Stand übernommen. Was hier war, liegt beiseite – du kannst es zurückholen.',
    'One deck or your lineup as an image.': 'Ein Deck oder dein Lineup als Bild.',
    'Tick decks – as text for Moxfield, Archidekt, Arena & co.': 'Decks anhaken – als Text für Moxfield, Archidekt, Arena & Co.',
    'CSV or text list – e.g. from ManaBox, Moxfield or Excel.': 'CSV oder Textliste – z. B. aus ManaBox, Moxfield oder Excel.',
    "Your friend's file or a CSV.": 'Die Datei deines Freundes oder eine CSV.',
    'Set packages (.zip) – recognizable right away, no download.': 'Set-Pakete (.zip) – sofort erkennbar, ohne Download.',
    'Minigame': 'Minispiel',
    'Higher = fewer mistakes, but slower.': 'Höher = weniger Fehler, aber langsamer.',
    'Saved when you look at a card.': 'Werden beim Anschauen einer Karte gespeichert.',
    'Downloading sets is off for now.': 'Sets herunterladen ist vorerst aus.',
    'All languages included.': 'Alle Sprachen enthalten.',
    'Loaded the first time you view a card.': 'Beim ersten Anschauen einer Karte geladen.',
    'Updated daily (rates) and weekly (sets).': 'Täglich (Kurse) und wöchentlich (Sets) aktualisiert.',
    'Card names in the color of their rarity.': 'Kartennamen in der Farbe ihrer Seltenheit.',
    'Each game has its own data.': 'Jedes Spiel hat eigene Daten.',
    'Portable copy: download the new version and unpack it over this folder – your data stays.': 'Portable Fassung: neue Version herunterladen und über diesen Ordner entpacken – deine Daten bleiben.',
    'Updates come signed from {host} – nothing is installed without your OK.': 'Updates kommen unterschrieben von {host} – installiert wird erst nach deinem OK.',
    'Ideally two places: a USB stick and a cloud folder.': 'Am besten zwei Orte: ein USB-Stick und ein Cloud-Ordner.',
    'Helps with errors: send both files along. They contain folder paths, card names and device details – feel free to look first.': 'Hilft bei Fehlern: beide Dateien mitschicken. Darin stehen Ordnerpfade, Kartennamen und Geräteangaben – schau gern vorher rein.',
    'Less': 'Weniger',
    "<a href='{url}'>Terms of use</a> · age 13+": "<a href='{url}'>Nutzungsbedingungen</a> · ab 13 Jahren",
    "All details: <a href='{url}'>privacy policy</a>": "Alles im Detail: <a href='{url}'>Datenschutzerklärung</a>",
    'The Trade tab is now called Orbit. Choose how far your data may travel – preselected is what your settings did so far.': 'Der Reiter Tausch heißt jetzt Orbit. Wähle, wie weit deine Daten reisen dürfen – vorgewählt ist, was deine Einstellungen bisher getan haben.',
    'Orbit is everything around your collection: prices, marketplaces, friends and trading. The rings show how far your data travels.': 'Orbit ist alles rund um deine Sammlung: Preise, Kartenmärkte, Freunde und Tausch. Die Ringe zeigen, wie weit deine Daten reisen.',
    # library lists (Oliver, review .90)
    "Any version": "Beliebige Version",
    "Pinned to this printing – click: any version": "Fest auf diesen Druck – Klick: beliebige Version",
    "Any version – click: pin to this printing": "Beliebige Version – Klick: auf diesen Druck festlegen",
    "All your copies are already on the list": "Alle deine Exemplare stehen schon auf der Liste",
    "Friends · Trade · Lists · Prices": "Freunde · Tausch · Listen · Preise",
    "Change ›": "Ändern ›",
})
RULES += [
    (r"Your ID: <b>(.+?)</b> – give it to friends who want to add you\. You add friends in your profile\.",
     r"Deine ID: <b>\1</b> – gib sie Freunden, die dich hinzufügen wollen. Freunde fügst du in deinem Profil hinzu."),
]
# scan page: the log tile is the form (kind switch, pack type, sets, stream text)
TEXTS.update({
    "Boosters": "Booster",
    "Singles": "Einzelkarten",
    "choose": "wählen",
    "Starts with the first card": "Beginnt mit der ersten Karte",
    "The scanner looks in these sets first – with one or two sets it counts more cards at once and asks less; a card from another set is still found":
        "Der Scanner sucht zuerst in diesen Sets – bei ein oder zwei Sets zählt er mehr Karten sofort und fragt seltener; "
        "eine Karte aus einem anderen Set findet er trotzdem",
    "Text for the stream, e.g. “giveaway at 50 followers” – empty = not shown":
        "Text im Stream, z. B. „Giveaway bei 50 Followern“ – leer = nicht gezeigt",
})
# print question: stamped promos (aiscan._twin_pick couldn't tell)
TEXTS.update({
    "Prerelease (stamp)": "Prerelease (Stempel)",
    "Promo pack (stamp)": "Promo Pack (Stempel)",
    "Stamped promo": "Promo mit Stempel",
    "A stamp (e.g. “20/25”) to see? → the promo. No stamp → the regular print.":
        "Stempel (z. B. „20/25“) zu sehen? → Promo. Kein Stempel → normaler Druck.",
    "The stamp sits here": "Hier sitzt der Stempel",
    "The stamp is on the front – turn the card over. A stamp (e.g. “20/25”)? → the promo. No stamp → the regular print.":
        "Der Stempel ist auf der Vorderseite – dreh die Karte um. Stempel (z. B. „20/25“)? → Promo. Kein Stempel → normaler Druck.",
    "Your card, enlarged": "Deine Karte, vergrößert",
})
# scan page: tile drawer, stats tile, camera window without boxes (Oliver's review on .86/.90)
TEXTS.update({
    "Tiles": "Kacheln",
    "Shown – click: hide": "Sichtbar – Klick: ausblenden",
    "Hidden – click: show": "Ausgeblendet – Klick: einblenden",
    "Back to the first layout": "Zurück zur ersten Anordnung",
    "Hide and show tiles – move a tile by dragging it anywhere, resize it at an edge":
        "Kacheln aus- und einblenden – eine Kachel verschiebst du, indem du sie irgendwo ziehst, die Größe änderst du am Rand",
    "No room for this tile – make another one smaller or hide it":
        "Kein Platz für diese Kachel – mach eine andere kleiner oder blende sie aus",
    "Camera: device, mirroring": "Kamera: Gerät, Spiegeln",
    "Off after 1 min on another page": "Aus nach 1 Min. auf einer anderen Seite",
})
# filtered scan ("Only these sets" in the log tile – Oliver's review c5, texts by Oliver)
TEXTS.update({
    "Only these sets": "Nur diese Sets",
    "SCAN° loads your sets in advance and finds their cards faster – often before you've fully turned them over. Cards from other sets are still found.":
        "SCAN° lädt deine Sets vorab und findet ihre Karten schneller – oft schon beim Aufdecken. Karten aus anderen Sets "
        "findet er trotzdem.",
    "How does it work?": "Wie geht das?",
    "Your sets then sit ready in memory, so SCAN° doesn't have to load them first. Among a few sets there are hardly any look-alike cards, so SCAN° is sure sooner and asks less often. If the same card with the same picture is in other sets too, it takes the one from your choice. If it reads another set, what it reads counts.":
        "Deine Sets liegen dann fertig im Arbeitsspeicher, SCAN° muss sie nicht erst laden. Unter wenigen Sets gibt es "
        "kaum ähnliche Karten. Deshalb ist SCAN° sich schneller sicher und fragt seltener nach. Gibt es eine Karte mit "
        "demselben Bild auch in anderen Sets, nimmt er die aus deiner Auswahl. Liest er ein anderes Set, gilt das Gelesene.",
})

TEXTS.update({  # review .101 (legal): lists, logs, settings, decks, backup note
    'Logs': 'Logs',
    'Advanced log search': 'Erweiterte Log-Suche',
    'Extra costs': 'Zusatzkosten',   # DEV round 08.12. B4
    'Import and edit': 'Importieren und bearbeiten',   # B3
    'Import, then open the log to set its origin, title, costs …':
        'Importieren, dann das Log öffnen: Herkunft, Titel, Kosten …',
    'Shipping, fees … – not in the stats yet': 'Versand, Gebühren … – zählt noch nicht in die Statistik',
    'Import/Export': 'Import/Export',
    'Choose and sort columns': 'Spalten wählen und sortieren',
    'Share image': 'Bild teilen',
    'in the library': 'in der Bibliothek',
    'Set up now ›': 'Jetzt einrichten ›',
    'Later ✓': 'Später ✓',
    'The lamp on Settings stays on until a backup is set up': 'Das Lämpchen an den Einstellungen bleibt an, bis eine Sicherung eingerichtet ist',
    "I'm aware of the risks": 'Bin mir der Risiken bewusst',
    'Exactly this printing – click: any version': 'Genau dieser Druck – Klick: beliebige Version',
    'Any version – click: pin exactly this printing': 'Beliebige Version – Klick: genau diesen Druck festhalten',
})
RULES += [  # review .101 (legal)
    ('Delete\\ “(.+?)”\\?\\ Your\\ copies\\ stay\\ in\\ the\\ collection\\ –\\ they\\ are\\ just\\ no\\ longer\\ marked\\ for\\ trade\\.',
     '„\\1“ löschen? Deine Exemplare bleiben in der Sammlung – sie sind nur nicht mehr zum Tausch markiert.'),
]

TEXTS.update({  # Scan page after Oliver's review .101 (ScanTiles.qml, ScanTile.qml, ScanPage.qml, ui/scantiles.py)
    "Scan {n}": "Scan {n}",
    "Open the pack – its cards come here": "Pack aufmachen – seine Karten kommen hierher",
    "New pack": "Neues Pack",
    "Collected": "Gesammelt",
    "Per pack": "Pro Pack",
    "Finished packs come here": "Fertige Packs kommen hierher",
    "Nothing more yet": "Noch nichts weiter",
    "add": "hinzufügen",
    "with its parts (Commander, tokens, promos …)": "mit seinen Teilen (Commander, Tokens, Promos …)",
    "click: take out": "Klick: herausnehmen",
    "“{name}” ended": "„{name}“ beendet",
    "End scan": "Scan beenden",
    "Ends the log right away – the cards go into your library as set in Settings":
        "Beendet den Log sofort – die Karten kommen in deine Bibliothek, wie in den Einstellungen festgelegt",
    "Biggest hit": "Größter Treffer",
    "Tiles: hide, show, arrange": "Kacheln: aus- und einblenden, anordnen",
    "Your tiles are windows": "Deine Kacheln sind Fenster",
    "Put them where you like: drag a tile anywhere on its surface, pull an edge for its size. Down here you switch tiles on and off – there are more than you see.":
        "Stell sie hin, wo du willst: Zieh eine Kachel an ihrer Fläche, zieh an einer Kante für die Größe. Hier unten "
        "blendest du Kacheln ein und aus – es gibt mehr, als du siehst.",
    "Got it": "Verstanden",
    "Loading your sets …": "Deine Sets werden geladen …",
    "Preparing your sets for SCAN°": "Deine Sets werden für SCAN° vorbereitet",
    "Downloading missing pictures of your sets": "Fehlende Bilder deiner Sets werden geladen",
})

TEXTS.update({  # Group by (legal, ui/grouping.py + GroupPanel.qml) – the name is "Gruppieren" in every language
    'Group by': 'Gruppieren',
    'Grouped by': 'Gruppiert nach',
    'Ungroup': 'Nicht mehr gruppieren',
    'All': 'Alle',
    'Energy type': 'Energietyp',
    'unknown': 'unbekannt',
    'Multicolored': 'Mehrfarbig',
    '%1 more': '%1 weitere',
    'show fewer': 'weniger zeigen',
    'Branch on by …': 'Weiter verzweigen nach …',
    '%1 branches': '%1 Äste',
    'Save this grouping': 'Diese Gruppierung speichern',
    'Saved – click: forget this grouping': 'Gespeichert – Klick: diese Gruppierung vergessen',
    'Saved grouping – click: use it': 'Gespeicherte Gruppierung – Klick: anwenden',
    'Remove only this level': 'Nur diese Ebene entfernen',
    'Enable': 'Aktivieren',
    'Disable': 'Deaktivieren',
    'Turn this level on again': 'Diese Ebene wieder einschalten',
    'Turn this level off – it stays in the path': 'Diese Ebene ausschalten – sie bleibt im Pfad',
    'Click: back to this level': 'Klick: zurück zu dieser Ebene',
    'On – click: the normal list, the path stays': 'An – Klick: die normale Liste, der Pfad bleibt',
    'Off – click: group again': 'Aus – Klick: wieder gruppieren',
    'Grouping is off – the library shows the normal list, the path stays.':
        'Gruppieren ist aus – die Bibliothek zeigt die normale Liste, der Pfad bleibt.',
    'The library as before – the saved groupings stay': 'Die Bibliothek wie vorher – die gespeicherten Gruppierungen bleiben',
    'Click: back to here': 'Klick: hierher zurück',
    'Click: show these cards': 'Klick: diese Karten zeigen',
    'Group by works in “My Collection”.': 'Gruppieren gilt für „Meine Sammlung“.',
    'Group your collection by set, rarity, type … – as a tree': 'Deine Sammlung nach Set, Seltenheit, Typ … gruppieren – als Baum',
    'under 1 €': 'unter 1 €',
    '100 € and more': '100 € und mehr',
})

TEXTS.update({  # several cards chosen (legal, ui/qselect.py)
    '1 card chosen': '1 Karte gewählt',
    'value': 'Wert',
    'To list': 'Auf Liste',
    'None': 'Keine',
    'Normal': 'Normal',
    'Mark the chosen copies for trade (trade list)': 'Die gewählten Exemplare zum Tausch markieren (Tauschliste)',
    'Condition, language or finish – for all chosen copies': 'Zustand, Sprache oder Ausführung – für alle gewählten Exemplare',
    'Everything shown (Ctrl+A)': 'Alles, was gerade zu sehen ist (Strg+A)',
    'End the choice (Esc)': 'Auswahl beenden (Esc)',
})
RULES += [  # several cards chosen (legal)
    ('(\\d+) cards chosen', '\\1 Karten gewählt'),
    ('(\\d+) cards → (.+)', '\\1 Karten → \\2'),
    ('(\\d+) cards marked for trade', '\\1 Karten zum Tausch markiert'),
    ('(\\d+) copies changed', '\\1 Exemplare geändert'),
    ('Put (\\d+) copies in the trash\\? They stay there for (\\d+) days and can be restored \\(Logs → Trash\\)\\.', '\\1 Exemplare in den Papierkorb legen? Sie bleiben dort \\2 Tage und lassen sich zurückholen (Logs → Papierkorb).'),
    ('(\\d+) copies in the trash – restore them under Logs → Trash', '\\1 Exemplare im Papierkorb – zurückholen unter Logs → Papierkorb'),
    ('(\\d+) cards', '\\1 Karten'),
]

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.2 (version.HIGHLIGHTS, legal)
    "Bent°Corner Orbit: choose in three levels what leaves your PC – Core, Near Orbit, Full Orbit. We ask you once right after this; preselected is what you had set so far":
        "Bent°Corner Orbit: In drei Stufen bestimmst du, was deinen PC verlässt – Kern, Naher Orbit, Ganzer Orbit. Gleich danach fragen wir dich einmal; vorausgewählt ist, was du bisher eingestellt hattest",
    "New names: sessions are now “Logs”, together with the statistics under “Logs / Stats” (Import/Export at the top). “Delete” is now “To the trash” – everything stays there for 60 days and can be restored":
        "Neue Namen: Sessions heißen jetzt „Logs“, zusammen mit der Statistik unter „Logs / Statistik“ (oben Import/Export). Aus „Löschen“ wird „In den Papierkorb“ – dort bleibt alles 60 Tage und lässt sich zurückholen",
    "Your library now comes from your logs: every change to a card leaves a line. Everything from before is in one log “By hand (everything until … combined)”":
        "Deine Bibliothek entsteht jetzt aus deinen Logs: Jede Änderung an einer Karte hinterlässt eine Zeile. Alles von früher steht in einem Log „Manuell (alles bis … zusammengefasst)“",
    "Scan page: one “Scan” tile for log and cards with a big “End scan” (with undo), new tile “Biggest hit”":
        "Scan-Seite: eine Kachel „Scan“ für Log und Karten mit großem „Scan beenden“ (mit Rückgängig), neue Kachel „Größter Treffer“",
    "Library: “Group by” splits your collection like a tree (set, rarity, colour …). Choose several cards at once – Ctrl/Shift-click or draw a frame – and put them on lists, into decks or in the trash":
        "Bibliothek: „Gruppieren“ teilt deine Sammlung auf wie ein Baum (Set, Seltenheit, Farbe …). Mehrere Karten auf einmal wählen – Strg-/Umschalt-Klick oder Rahmen ziehen – und auf Listen, in Decks oder in den Papierkorb legen",
})

TEXTS.update({  # scan tile: the keys of a card row (scanner, ScanTiles.qml)
    "Condition – click: next grade": "Zustand – Klick: nächste Stufe",
    "Finish – click: the next one": "Ausführung – Klick: die nächste",
    "Edit card": "Karte bearbeiten",
    "This print only exists like this": "Diesen Druck gibt es nur so",
    "camera image dark": "Kamerabild dunkel",
    "card covered": "Karte verdeckt",
    "Frame": "Rahmen",
    "Fingerprint": "Fingerabdruck",
    "Image match": "Abgleich",
    "Print": "Druck",
    "Price": "Preis",
    "The camera's own settings window didn't open (the driver refused). The image controls still work.":
        "Das Einstellungsfenster der Kamera ließ sich nicht öffnen (der Treiber hat abgelehnt). Die Bildregler funktionieren weiter.",
    "Remove card – Undo in the tile": "Karte entfernen – Rückgängig in der Kachel",
    "“{name}” removed": "„{name}“ entfernt",
})

TEXTS.update({  # Alt-Arts als Option der Erweiterten Suche (legal, nach 0.9.2)
    "alt-arts only": "nur Alt-Arts",
    "Only alternative artworks by artists – they come via the Scan Studio (with the artists' permission)":
        "Nur Alt-Arts von Künstlern – sie kommen über das Scan-Studio (mit Erlaubnis der Künstler)",
    # Knopf „Auswählen“ in der Bibliothek (legal, nach 0.9.2)
    "Click cards to choose them": "Karten anklicken, um sie zu wählen",
    "Choose several cards – then put them on a list, into a deck or in the trash (also Ctrl/Shift+click)":
        "Mehrere Karten wählen – dann auf eine Liste, in ein Deck oder in den Papierkorb (auch Strg-/Umschalt-Klick)",
    # Programm-Protokoll unter „Über Bent°Corner“ (Tester-Log nach 0.9.2)
    "Program log": "Programm-Protokoll",
    "What the program did since it started – and the log of the start before. Helpful if something went wrong: send both files along with your message. They contain folder paths of your PC, card names and device details (camera, graphics card) – no keys, passwords or names of your friends. Have a look first if you like.":
        "Was das Programm seit dem Start getan hat – und das Protokoll vom Start davor. Hilfreich, wenn etwas schiefging: Schick beide Dateien mit deiner Nachricht mit. Darin stehen Ordnerpfade deines PCs, Kartennamen und Geräteangaben (Kamera, Grafikkarte) – keine Schlüssel, Passwörter oder Namen deiner Freunde. Schau gern vorher rein.",
    "Open log folder": "Protokoll-Ordner öffnen",
    "Shows bentcorner.log in Explorer": "Zeigt bentcorner.log im Explorer",
})

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.3 (version.HIGHLIGHTS)
    "Scan page in a new look: every hit gets its own tile, and the buttons appear when you point at a card":
        "Scan-Seite im neuen Look: Jeder Treffer bekommt seine Kachel, und die Knöpfe erscheinen, wenn du auf eine Karte zeigst",
    "Library: “Group by” splits your collection like a tree – now also in “All cards” – and the “Select” button picks several cards at once":
        "Bibliothek: „Gruppieren“ teilt deine Sammlung auf wie ein Baum – jetzt auch in „Alle Karten“ – und mit dem Knopf „Auswählen“ wählst du mehrere Karten auf einmal",
    "SCAN° asks briefly when the picture isn't a sure match – instead of counting the wrong card":
        "SCAN° fragt kurz nach, wenn das Bild nicht sicher passt – statt falsch zu zählen",
    "Prices and images: Yu-Gi-Oh! shows the right price for every print (many used to show the card's cheapest one), and more Pokémon cards have a picture":
        "Preise und Bilder: Yu-Gi-Oh! zeigt für jeden Druck den richtigen Preis (viele zeigten bisher den billigsten der Karte), und mehr Pokémon-Karten haben ein Bild",
    "More stable: cameras up to 4K run smoothly, and if Bent°Corner sits in OneDrive, Dropbox & co., the program itself now lives in a local folder – your data stays where it is":
        "Stabiler: Kameras bis 4K laufen rund, und liegt Bent°Corner in OneDrive, Dropbox & Co., wohnt das Programm jetzt in einem lokalen Ordner – deine Daten bleiben, wo sie sind",
})

TEXTS.update({  # card search: year + artist, more details (ui/panels.py, ui/searchbox.py)
    "1 match in the loaded sets.": "1 Treffer in den geladenen Sets.",
    "1 match in all sets.": "1 Treffer in allen Sets.",
    "1 match on Scryfall.": "1 Treffer auf Scryfall.",
    "Search card: name, artist, year …": "Karte suchen: Name, Künstler, Jahr …",
    "Search card: name, year …": "Karte suchen: Name, Jahr …",
    "Search is taking long – search?": "Suche dauert lange – suchen?",
    "Saved in Logs": "Gespeichert in Logs",
    "Nothing scanned – no log saved": "Nichts gescannt – kein Log gespeichert",
    "1 card": "1 Karte",
    "1 price alert triggered – Lists & Orbit → Price alerts": "1 Preisalarm ausgelöst – Listen & Orbit → Preisalarme",
    "1st Edition? Stamp to the left below the picture": "1st Edition? Stempel links unter dem Bild",
    "No other languages known for this print": "Für diesen Druck keine weiteren Sprachen bekannt",
    "Not counted – another card came during the question": "Nicht gezählt – während der Frage kam eine andere Karte",
    "Search?": "Suchen?",
    "Tick = show · drag the dots = sort": "Haken = zeigen · Punkte ziehen = sortieren",
    "Fingerpr.": "Fingerabdr.",
    "Match": "Abgleich",
    "Which version?": "Welche Version?",
    "Language?": "Sprache?",
    # the scanner's question in the card search (panels.CardPanel.open_question)
    "Card found – which version?": "Karte gefunden – welche Version?",
    "Pick the language": "Sprache wählen",
    "Take": "Nehmen",
    "All languages": "Alle Sprachen",
    "Language": "Sprache",
    "The stamp sits here": "Der Stempel sitzt hier",
    "Counted – only the language is unclear: pick it (1–9), Enter keeps it, F = finish, Esc = skip":
        "Gezählt – nur die Sprache ist unklar: wählen (1–9), Enter behält sie, F = Ausführung, Esc = überspringen",
})
RULES += [
    (r'Which version\? · (.+)', r'Welche Version? · \1'),
    (r'Which language\? · (.+)', r'Welche Sprache? · \1'),
    (r'★ (\d+) matching the camera image · (\d+) printings – 1–9, Enter, F = finish, Esc = skip',
     r'★ \1 passend zum Kamerabild · \2 Drucke – 1–9, Enter, F = Ausführung, Esc = überspringen'),
    (r'(\d+) printings – 1–9, Enter, F = finish, Esc = skip', r'\1 Drucke – 1–9, Enter, F = Ausführung, Esc = überspringen'),
]
RULES += [
    ('Artist: (.+)', 'Künstler: \\1'),
    ('Search: name, rules text, type, artist, year … or syntax like (.+)',
     'Suchen: Name, Regeltext, Typ, Künstler, Jahr … oder Syntax wie \\1'),
    ('Search: name, rules text, type, year … or syntax like (.+)', 'Suchen: Name, Regeltext, Typ, Jahr … oder Syntax wie \\1'),
    ('(.+): not counted – another card came during the question', '\\1: nicht gezählt – während der Frage kam eine andere Karte'),
]

TEXTS.update({  # Import: gehört die Datei zum offenen Spiel? (collection/importguard, performance)
    'name only': 'nur über den Namen',
    "Switching the game isn't possible right now – try again in a moment.": 'Das Spiel lässt sich gerade nicht wechseln – versuch es gleich noch einmal.',
})

RULES += [  # Import: Datei eines anderen Spiels / wenige Treffer (collection/importguard)
    ("The\\ set\\ (.+?)\\ isn't\\ a\\ (.+?)\\ set\\ –\\ this\\ line\\ belongs\\ to\\ another\\ game\\.\\ It\\ won't\\ be\\ imported\\.", 'Das Set \\1 ist kein \\2-Set – die Zeile gehört zu einem anderen Spiel. Sie wird nicht importiert.'),
    ('This\\ file\\ looks\\ like\\ (.+?)\\ \\((.+?)\\ of\\ (.+?)\\ cards\\ found\\ there\\)\\ –\\ import\\ it\\ there\\?', 'Diese Datei sieht nach \\1 aus (\\2 von \\3 Karten dort gefunden) – dort importieren?'),
    ('This\\ list\\ looks\\ like\\ (.+?)\\ \\((.+?)\\ of\\ (.+?)\\ cards\\ found\\ there\\)\\ –\\ import\\ it\\ there\\?', 'Diese Liste sieht nach \\1 aus (\\2 von \\3 Karten dort gefunden) – dort importieren?'),
    ('Only\\ (.+?)\\ of\\ (.+?)\\ cards\\ were\\ found\\ in\\ (.+?)\\ –\\ check\\ the\\ list\\ before\\ importing\\.', 'Nur \\1 von \\2 Karten in \\3 gefunden – prüf die Liste, bevor du importierst.'),
    ('Switch\\ to\\ (Magic|Pokémon|Yu\\-Gi\\-Oh!|Lorcana|One\\ Piece|Riftbound)', 'Zu \\1 wechseln'),   # games only
    ('Import\\ anyway\\ \\((.+?)\\ of\\ (.+?)\\)', 'Trotzdem importieren (\\1 von \\2)'),
]

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.4 (version.HIGHLIGHTS)
    "Card search: find cards by year and artist, every line shows the set name and #/n – and the print and language question comes right in the search":
        "Kartensuche: Karten nach Jahr und Künstler finden, jede Zeile zeigt Set-Name und #/n – und die Druck- und Sprachfrage kommt direkt in der Suche",
    "Scan page: a calm hint instead of a search popping up, the status line keeps running, and “End scan” confirms what was saved":
        "Scan-Seite: ein ruhiger Hinweis statt aufspringender Suche, die Statuszeile läuft weiter, und „Scan beenden“ bestätigt, was gespeichert wurde",
    "Group by: the path shows as chips, and each level can be switched off and on":
        "Gruppieren: Der Pfad steht als Chips da, und jede Ebene lässt sich einzeln aus- und einschalten",
    "Import knows files from other games and offers to switch – and Yu-Gi-Oh! prints from Japan, Korea and Spain are back":
        "Der Import erkennt Dateien anderer Spiele und bietet den Wechsel an – und Yu-Gi-Oh!-Drucke aus Japan, Korea und Spanien sind zurück",
    "More Pokémon pictures and better recognition of older cards (EX, Diamond & Pearl, Platinum) – and friends' changes arrive right away again":
        "Mehr Pokémon-Bilder und bessere Erkennung älterer Karten (EX, Diamant & Perl, Platin) – und Änderungen deiner Freunde kommen wieder sofort an",
})

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.5 (version.HIGHLIGHTS)
    "A new logo – the program icon turns light or dark to match Windows":
        "Ein neues Logo – das Programmsymbol passt sich hell oder dunkel an Windows an",
    "A new loading animation: a card with a dog-ear gets smoothed out":
        "Eine neue Ladeanimation: Eine Karte mit Eselsohr wird glattgestrichen",
    "Scanning: the search stays open while you pick the card up to look at it – and you get at most one question per card":
        "Scannen: Die Suche bleibt offen, wenn du die Karte zum Anschauen in die Hand nimmst – und pro Karte kommt höchstens eine Frage",
    "“Edit card” only saves with “Replace”, and columns and sections can be shown or hidden with a click":
        "„Karte bearbeiten“ speichert erst mit „Austauschen“, und Spalten und Abschnitte lassen sich per Klick ein- und ausblenden",
    "Smaller screens: card search and questions now fit at 1280×720 too – plus a 1st Edition hint for old Pokémon cards":
        "Kleinere Bildschirme: Kartensuche und Fragen passen jetzt auch bei 1280×720 – dazu ein Hinweis auf die 1st Edition bei alten Pokémon-Karten",
})

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.6 (version.HIGHLIGHTS)
    "The Bent°Corner icon next to the clock: pin it once and it stays there – even after updates":
        "Das Bent°Corner-Symbol neben der Uhr: einmal anheften, dann bleibt es dort – auch nach Updates",
    "Loading animation: cards fade in visibly and sink away when loading is done – the start window shows card after card":
        "Ladeanimation: Karten blenden sichtbar ein und sinken weg, wenn das Laden fertig ist – das Startfenster zeigt Karte für Karte",
    "Cleaner share pictures: no shadows under the cards, prices at the same distance":
        "Sauberere Teilen-Bilder: keine Schatten unter den Karten, Preise mit gleichem Abstand",
    "Several Bent°Corner folders (e.g. a USB stick and your PC) no longer get in each other's way":
        "Mehrere Bent°Corner-Ordner (z. B. USB-Stick und PC) kommen sich nicht mehr in die Quere",
})

TEXTS.update({  # „Was ist neu?“ – 0.9.7: EIN Hinweis zu Freunden, Teilen und Preisen (Oliver/lead 06.11.2026, Wortlaut legal)
    "Friends, sharing and prices – new rules": "Freunde, Teilen und Preise – neu geregelt",
    "Friends and trading are now only available in Full Orbit. Your saved friends are kept and reappear when you turn on Full Orbit.":
        "Freunde und Tausch gibt es jetzt nur noch im Ganzen Orbit. Deine gespeicherten Freunde bleiben erhalten und erscheinen wieder, wenn du den Ganzen Orbit einschaltest.",
    "Sharing is now off by default for new friends. What you share with which friend, you choose per friend on the new page “Shared with friends” under Lists & Orbit.":
        "Für neue Freunde ist Teilen jetzt standardmäßig aus. Was du mit welchem Freund teilst, legst du je Freund auf der neuen Seite „Mit Freunden geteilt“ unter Listen & Orbit fest.",
    "The old question “Share library?” is gone. If you said yes back then, we'll ask you once in Full Orbit whether you want to keep sharing – until then everything stays as it is.":
        "Die alte Frage „Bibliothek teilen?“ ist weg. Hast du damals Ja gesagt, fragen wir dich im Ganzen Orbit einmal, ob du weiter teilen willst – bis dahin bleibt alles, wie es ist.",
    "In Core the app no longer shows prices – prices are available from Near Orbit on.":
        "Im Kern zeigt die App keine Preise mehr – Preise gibt es ab dem Nahen Orbit.",
    # the card in "Shared with friends" for whoever was not in Full Orbit at the update (orbit.hold_sharing)
    "Before this update you had chosen to share your whole library with your friends. It is paused now – do you want to share it again?":
        "Vor diesem Update hattest du eingestellt, deine ganze Bibliothek mit deinen Freunden zu teilen. Das ruht jetzt – willst du sie wieder teilen?",
    "Only friends you switch on below get it. You can change it any time here.":
        "Nur Freunde, die du unten einschaltest, bekommen sie. Du kannst das hier jederzeit ändern.",
    "Share again": "Wieder teilen",
    "Don't share": "Nicht teilen",
})

TEXTS.update({  # Settings → Legal: GPL notices (legal, app-rechtliches-gpl.md, 31.10.2026) – "Based on Bent°Corner …" stays English
    "License": "Lizenz",
    "License:": "Lizenz:",
    "<b>Bent°Corner</b> – version {version}": "<b>Bent°Corner</b> – Version {version}",
    "Bent°Corner is free software: you can redistribute it and/or modify it under the terms of the GNU General Public "
    "License version 3, with additional terms under section 7 (see LICENSE).":
        "Bent°Corner ist freie Software: Du darfst sie unter den Bedingungen der GNU General Public License Version 3 "
        "mit den Zusatzbedingungen nach Abschnitt 7 weitergeben und verändern (siehe LICENSE).",
    "This program comes with ABSOLUTELY NO WARRANTY, to the extent permitted by law.":
        "Soweit gesetzlich zulässig, gibt es für dieses Programm KEINERLEI GEWÄHRLEISTUNG.",
    "Source code: {url}": "Quellcode: {url}",
    "From now on Bent°Corner is properly installed (Start menu, uninstall under Windows Apps). Your collection stays where it is.":
        "Ab jetzt wird Bent°Corner richtig installiert (Startmenü, Deinstallieren unter Windows-Apps). Deine Sammlung bleibt, wo sie ist.",
    "This is a portable copy: Bent°Corner doesn't replace itself here. Download the new version and unpack it over this folder – your data next to it stays.":
        "Das ist eine portable Fassung: Bent°Corner ersetzt sich hier nicht selbst. Lade die neue Version herunter und entpacke sie über diesen Ordner – deine Daten daneben bleiben.",
    "GNU GPL v3.0 + additional terms": "GNU GPL v3.0 + Zusatzbedingungen",
    "The SCAN° recognition data (models and card index) and the card data packs are not covered by the GPL; they may "
    "only be used with Bent°Corner.":
        "Die SCAN°-Erkennungsdaten (Modelle und Kartenindex) und die Kartendatenpakete fallen nicht unter die GPL; sie "
        "dürfen nur mit Bent°Corner genutzt werden.",
})

TEXTS.update({  # card view, prices: legal 02.11.2026 (the same lines as the web app's i18n/shared.js)
    "Prices are estimates from daily market data (Cardmarket via Scryfall, TCGplayer via MTGJSON) – no guarantee. The shop has the final price.":
        "Preise sind Schätzwerte aus täglichen Marktdaten (Cardmarket über Scryfall, TCGplayer über MTGJSON) – ohne Gewähr. Den endgültigen Preis nennt der Shop.",
    "Prices are estimates from daily market data (TCGplayer; euros converted) – no guarantee. The shop has the final price.":
        "Preise sind Schätzwerte aus täglichen Marktdaten (TCGplayer; Euro umgerechnet) – ohne Gewähr. Den endgültigen Preis nennt der Shop.",
    "Cardmarket trend via Scryfall, no guarantee": "Cardmarket-Trend über Scryfall, ohne Gewähr",
    "Cardmarket trend {foil} via Scryfall, no guarantee": "Cardmarket-Trend {foil} über Scryfall, ohne Gewähr",
    "Prices are estimates from daily market data (Cardmarket, TCGplayer) – no guarantee. The shop has the final price.":
        "Preise sind Schätzwerte aus täglichen Marktdaten (Cardmarket, TCGplayer) – ohne Gewähr. Den endgültigen Preis nennt der Shop.",
    "Shop links come from Scryfall and may carry Scryfall's partner code. Bent°Corner earns nothing from them.":
        "Die Shop-Links kommen von Scryfall und können dessen Partner-Kennung enthalten. Bent°Corner verdient daran nichts.",
    "Shop links lead straight to the shops' own pages, without a partner code. Bent°Corner earns nothing from them.":
        "Die Shop-Links führen direkt auf die Seiten der Shops, ohne Partner-Kennung. Bent°Corner verdient daran nichts.",
})

TEXTS.update({  # 0.9.7.21 – the small round after the web's decks (03.11.2026)
    "your trade partner": "deinen Tauschpartner",
    # "Delete Bent°Corner" (ui/qforget.py) – legal 03.11.2026, labs/installer/PLAN.md § 8, word for word
    "Delete Bent°Corner": "Bent°Corner löschen",
    "Your data on the server and on this PC": "Deine Daten auf dem Server und auf diesem PC",
    "Export your collection first?": "Sammlung vorher exportieren?",
    "Go to export": "Zum Export",
    "Delete my shared lists, binders and decks on the Bent°Corner server":
        "Meine geteilten Listen, Binder und Decks auf dem Bent°Corner-Server löschen",
    "Your ID (the address your friends find you by) and key remain until they haven't been used for one year (365 days). Parcels are deleted once picked up, at the latest after 14 days.":
        "Deine ID (die Adresse, unter der dich Freunde finden) und dein Schlüssel bleiben, bis sie ein Jahr (365 Tage) nicht genutzt wurden. Päckchen werden nach dem Abholen gelöscht, spätestens nach 14 Tagen.",
    "Delete my data on the Bent°Corner server – your ID (the address your friends find you by) and key, shared lists, binders and decks, parcels and blocks. Immediately.":
        "Meine Daten auf dem Bent°Corner-Server löschen – deine ID (die Adresse, unter der dich Freunde finden) mit Schlüssel, geteilte Listen, Binder und Decks, Päckchen und Blockaden. Sofort.",
    "Exceptions: reports are kept for 6 months (180 days), and the server's backups still contain the data, encrypted, for up to 4 weeks (see privacy policy).":
        "Ausnahmen: Meldungen bleiben 6 Monate (180 Tage), die Sicherungen des Servers enthalten die Daten noch bis zu 4 Wochen verschlüsselt (siehe Datenschutz).",
    "Your friends will no longer see your shared lists, binders and decks.":
        "Deine Freunde sehen deine geteilten Listen, Binder und Decks danach nicht mehr.",
    "There is nothing of yours on the Bent°Corner server.": "Auf dem Bent°Corner-Server liegt nichts von dir.",
    "Delete my collection and settings on this PC": "Meine Sammlung und Einstellungen auf diesem PC löschen",
    "Your latest backup: {file}, {date} (will be kept)": "Deine letzte Sicherung: {file}, {date} (bleibt erhalten)",
    "Your latest backup: {file}, {date} – it is inside the data folder and will be deleted too.":
        "Deine letzte Sicherung: {file}, {date} – liegt im Datenordner und wird mit gelöscht.",
    "Save elsewhere": "Woanders speichern",
    "No backup yet –": "Noch keine Sicherung –",
    "Create a backup now": "Sicherung jetzt erstellen",
    "Deleted.": "Gelöscht.",
    "Was already deleted.": "War bereits gelöscht.",
    "Your data on the server is NOT deleted. Without use, the server deletes it automatically: shared lists, binders and decks 6 months after they were last shared, your ID and key after one year (365 days), parcels once picked up, at the latest after 14 days. To have it deleted right away, email {mail}.":
        "Deine Daten auf dem Server sind NICHT gelöscht. Ohne Nutzung löscht der Server sie automatisch: geteilte Listen, Binder und Decks 6 Monate nach dem letzten Teilen, deine ID und dein Schlüssel nach einem Jahr (365 Tagen), Päckchen nach dem Abholen, spätestens nach 14 Tagen. Sofort geht es per Mail an {mail}.",
    "Your ID: {id} (please include it in the email)": "Deine ID: {id} (bitte in der Mail angeben)",
    "Copy": "Kopieren",
    "Quit now": "Jetzt beenden",
    "1 card in the library": "1 Karte in der Bibliothek",
    "Try again": "Nochmal versuchen",
    "Continue without deleting server data": "Ohne Serverlöschung fortfahren",
    "After this, Bent°Corner can no longer delete the server data – the key exists only on this PC – note down your ID (above); then it works by email.":
        "Danach kann Bent°Corner die Serverdaten nicht mehr löschen – der Schlüssel liegt nur auf diesem PC – notiere dir deine ID (oben), dann geht es per Mail.",
    "Deleted: {data}. Kept: the program folder {program} – delete it yourself (drag it to the Recycle Bin).":
        "Gelöscht: {data}. Bleibt: der Programmordner {program} – den löschst du selbst (in den Papierkorb ziehen).",
    "Nothing to undo – not possible after switching games": "Nichts rückgängig zu machen – nach dem Spielwechsel nicht mehr möglich",
    # minors (legal 2026-11-03-minderjaehrige-wortlaut.md) – the web takes them over the bridge
    "I'm at least 13. If I'm under 18, my parents agree.": "Ich bin mindestens 13. Bin ich unter 18, sind meine Eltern einverstanden.",
    # legal 04.11. (§ 305 (2) BGB, as in the web app): right above the age line at the step to Full Orbit
    "By turning it on, you agree to the <a href='{url}'>terms of use ›</a>": "Mit dem Einschalten gelten die <a href='{url}'>Nutzungsbedingungen ›</a>",
    # the Orbit foot per level (legal 04.11.) – the desktop's own version, the prices stand in the details
    "Card data and images come straight from Scryfall for Magic, otherwise mostly through our server and only if needed straight from the source – whoever delivers them sees your IP address.":
        "Kartendaten und -bilder kommen bei Magic direkt von Scryfall, sonst meist über unseren Server und nur wenn nötig direkt von der Quelle – wer sie liefert, sieht dabei deine IP-Adresse.",
    "What you share through the mailbox is end-to-end encrypted. Card data and images come straight from Scryfall for Magic, otherwise mostly through our server and only if needed straight from the source – whoever delivers them sees your IP address.":
        "Was du über den Briefkasten teilst, ist Ende-zu-Ende verschlüsselt. Kartendaten und -bilder kommen bei Magic direkt von Scryfall, sonst meist über unseren Server und nur wenn nötig direkt von der Quelle – wer sie liefert, sieht dabei deine IP-Adresse.",
    "We can't check your age, so we only ask this once. Your answer stays on your device.":
        "Wir können dein Alter nicht prüfen und fragen deshalb nur dieses eine Mal. Die Antwort bleibt auf deinem Gerät.",
    "Tip: Trade only with people you know and check the value first. Don't give your address to people you only know online. If you're under 18, talk to your parents first.":
        "Tipp: Tausch nur mit Leuten, die du kennst, und schau vorher auf den Wert. Gib deine Adresse nicht an Leute weiter, die du nur online kennst. Bist du unter 18, sprich vorher mit deinen Eltern.",
    "BIGGEST HIT": "GRÖSSTER TREFFER", "matching card": "passende Karte", "1 card not found: ": "1 Karte nicht gefunden: ",   # the share image (like the web)
    "1 foil": "1 Foil", "1 language": "1 Sprache", "Foil": "Foil", "Card selection": "Kartenauswahl",
    "In <b>{n}</b> logs you opened <b>{packs}</b> packs and pulled cards worth <b>{value}</b>. Where you entered what you paid, that is ":
        "In <b>{n}</b> Logs hast du <b>{packs}</b> Packs geöffnet und Karten im Wert von <b>{value}</b> gezogen. Wo du einen Einsatz eingetragen hast, ist das ",
    "In <b>1</b> log you opened <b>{packs}</b> packs and pulled cards worth <b>{value}</b>. Where you entered what you paid, that is ":
        "In <b>1</b> Log hast du <b>{packs}</b> Packs geöffnet und Karten im Wert von <b>{value}</b> gezogen. Wo du einen Einsatz eingetragen hast, ist das ",
    "In <b>1</b> log you scanned <b>{cards}</b> cards worth <b>{value}</b>. Where you entered what you paid, that is ":
        "In <b>1</b> Log hast du Karten im Wert von <b>{value}</b> gescannt (<b>{cards}</b> Karten). Wo du eingetragen hast, was du bezahlt hast, sind das ",
    "In <b>1</b> log you opened <b>{packs}</b> packs with <b>{cards}</b> cards. Enter what you paid in the log (scan page: the Log tile, or here in the list) – then your balance shows up here.":
        "In <b>1</b> Log hast du <b>{packs}</b> Packs mit <b>{cards}</b> Karten geöffnet. Trag im Log ein, was du bezahlt hast (Scan-Seite: Kachel „Log“, oder hier in der Liste) – dann siehst du hier deine Bilanz.",
    "In <b>1</b> log you scanned <b>{cards}</b> cards. Enter what you paid in the log (scan page: the Log tile, or here in the list) – then your balance shows up here.":
        "In <b>1</b> Log hast du <b>{cards}</b> Karten gescannt. Trag im Log ein, was du bezahlt hast (Scan-Seite: Kachel „Log“, oder hier in der Liste) – dann siehst du hier deine Bilanz.",
})
TEXTS.update({  # 0.9.7.21 – trade in Orbit's Core and legal's notes (03.11.2026)
    "Bent°Corner handles no payments – you settle the amount yourselves.":
        "Bent°Corner wickelt keine Zahlung ab – den Betrag regelt ihr selbst.",
    "The ticket contains your names, profile IDs and the cards. Share it only with your trade partner, not publicly.":
        "Das Ticket enthält eure Namen, Profil-IDs und die Karten. Teile es nur mit deinem Tauschpartner, nicht öffentlich.",
})
RULES += [   # the trade log's end (core.trade_end_text, 03.11.)
    (r"1 card goes to (.+) and leaves your collection – this can't be undone\.",
     r"1 Karte geht an \1 und wird aus deiner Sammlung genommen – das lässt sich nicht rückgängig machen."),
    (r"(\d+) cards go to (.+) and leave your collection – this can't be undone\.",
     r"\1 Karten gehen an \2 und werden aus deiner Sammlung genommen – das lässt sich nicht rückgängig machen."),
]
RULES += [
    (r"You get (.+?) · You give (.+)", r"Du bekommst \1 · Du gibst \2"),
    (r"<b>(\d+)</b> cards, <b>(\d+)</b> unique, from <b>(\d+)</b> sets\.", r"<b>\1</b> Karten, <b>\2</b> verschiedene, aus <b>\3</b> Sets."),
    (r"Trade with (.+)", r"Tausch mit \1"),
]
# the specific card counts before the general "(.+?) cards" (a deck note "63 of 100 cards" became "63 of 100 Karten")
RULES[:0] = [(r"(\d+) of (\d+) cards", r"\1 von \2 Karten"), (r"(\d+) of at least (\d+) cards", r"\1 von mindestens \2 Karten")]

# private games (games/extras.py – not in the public source) bring their own German texts
TEXTS.update(__import__("games").extra("TEXTS_DE", {}))

# Trade tickets through the mailbox (net/relay_ctl.py, ports 06.11.2026 – legal checks the wording)
RULES += [(r"(.+) accepted – book it under Trade offers", r"\1 hat angenommen – buchen unter Tauschangebote"),
          (r"(.+) withdrew the offer\.", r"\1 hat das Angebot zurückgezogen.")]
RULES += [(r"(.+) declined\.", r"\1 hat abgelehnt."),
          (r"Send to (.+)", r"An \1 senden"),
          (r"Sent to (.+) through the mailbox\.", r"Über den Briefkasten an \1 gesendet."),
          # with the name – we never know a friend's gender (lead 06.11.)
          (r"Couldn't be delivered – (.+)'s mailbox is full\. Try again later or send the ticket as an image\.",
           r"Konnte nicht zugestellt werden – der Briefkasten von \1 ist voll. Versuch es später oder schick das Ticket als Bild.")]
TEXTS["Share lists, binders, decks and trade tickets end-to-end encrypted"] = "Listen, Binder, Decks und Tausch-Tickets Ende-zu-Ende verschlüsselt teilen"
TEXTS.update({
    "Book": "Buchen",
    "Sending …": "Wird gesendet …",
    # 403 may mean the friend blocked you: no hint how to get round it, and nothing that tells (legal 06.11.)
    "Couldn't be delivered.": "Konnte nicht zugestellt werden.",
    'Not delivered': 'Nicht zugestellt',
})
# Settings → Your devices (ui/qsync.py)
RULES += [(r"Last synced (\d+) min ago", r"Zuletzt abgeglichen vor \1 Min."),
          (r"Valid for (\d+):(\d+)", r"gilt noch \1:\2")]

# CSV mit Kartentext (collection/exporttext.py, ui/qimport.py – legal's wording 05.11.)
TEXTS.update({
    "With card text (type, cost, values, rules text)": "Mit Kartentext (Typ, Kosten, Werte, Regeltext)",
    "With colour and cost": "Mit Farbe und Kosten",
    "Card text only in the Excel spreadsheet (CSV).": "Kartentext nur in der Excel-Tabelle (CSV).",
    "Card texts belong to the game publishers. The file is for your own use; if you share it, keep the ‘Source’ column.":
        "Kartentexte gehören den Spieleverlagen. Die Datei ist für deinen eigenen Gebrauch; gibst du sie weiter, lass "
        "die Spalte ‚Quelle‘ drin.",
    "Save as table (CSV) …": "Als Tabelle (CSV) speichern …",
})
RULES += [(r"Save (\d+) tables \(CSV\) …", r"\1 Tabellen (CSV) speichern …")]

# Tausch im Kern: der eingetragene Geldbetrag als Vorschlag (lead/legal 06.11., collection/tradelib.money_text)
TEXTS.update({
    "Payment happens between you – Bent°Corner handles no money.":
        "Bezahlt wird unter euch – Bent°Corner wickelt kein Geld ab.",
    "Remove amount": "Betrag entfernen",
    "Keep amount": "Betrag behalten",
    "Without money": "Ohne Geld",
})
RULES += [(r"You add (.+)", r"Du legst \1 dazu"),
          (r"You want (.+?) from (.+)", r"Du möchtest \1 von \2"),
          (r"(.+?) adds (.+)", r"\1 legt \2 dazu"),
          (r"(.+?) wants (.+?) from you", r"\1 möchte \2 von dir")]
# closing ticket (accepting): who pays whom (lead 06.11.) – without a name "your friend" first, like the "Friend" rule
RULES += [(r"You pay (.+) to your friend", r"Du zahlst deinem Freund \1"),
          (r"Your friend pays you (.+)", r"Dein Freund zahlt dir \1"),
          (r"You pay (.+?) to (.+)", r"Du zahlst \2 \1"),
          (r"(.+?) pays you (.+)", r"\1 zahlt dir \2")]

TEXTS.update({  # „Mit Freunden geteilt“ im Orbit (lead/legal 06.11.2026, ui/qshared.py)
    'Binder': 'Binder',
    'Profile': 'Profil',
    'Devices': 'Geräte',   # the profile menu (06.11.): Settings → Your devices
    'always': 'immer',
    'Name + card back': 'Name + Kartenrücken',
    'all cards and counts · per game, while it is open': 'alle Karten und Anzahlen · je Spiel, wenn es offen ist',
    'You can change it any time here.': 'Du kannst es jederzeit hier ändern.',
    'No friends yet – add a friend by ID in the friends menu.': 'Noch keine Freunde – füge im Freunde-Menü einen Freund per ID hinzu.',
    'Friends only exist in Full Orbit – until then you share nothing.': 'Freunde gibt es erst im Ganzen Orbit – bis dahin teilst du nichts.',
    'Name and card back – part of the friendship, every friend sees them': 'Name und Kartenrücken – gehören zur Freundschaft, jeder Freund sieht sie',
    "We ask your friend's app to delete your shared data; they get no new data.": 'Wir bitten die App deines Freundes, deine geteilten Daten zu löschen; neue Daten bekommt er nicht mehr.',
    'FRIENDS · WHO GETS SOMETHING': 'FREUNDE · WER BEKOMMT ETWAS',
    'WHAT YOU SHARE': 'WAS DU TEILST',
    'Gets everything you share – or nothing but your name and card back': 'Bekommt alles, was du teilst – oder nur deinen Namen und Kartenrücken',
    "You're not sharing anything right now – taken off the server; your friends' apps are asked to delete their copy.": 'Du teilst gerade nichts – vom Server genommen; die Apps deiner Freunde werden gebeten, ihre Kopie zu löschen.',
    "Binder is private again – your friends' apps are asked to delete it.": 'Binder ist wieder privat – die Apps deiner Freunde werden gebeten, ihn zu löschen.',
})
RULES += [  # „Mit Freunden geteilt“ – Sätze mit Zahlen (die Teile davor schon übersetzt: qshared.things)
    ('You share your whole library with (\\d+) friends \\(all cards and counts\\)\\.', 'Du teilst deine ganze Bibliothek mit \\1 Freunden (alle Karten und Anzahlen).'),
    ('You share (.+) with (\\d+) friends\\.', 'Du teilst \\1 mit \\2 Freunden.'),
    ('You share (.+) with 1 friend\\.', 'Du teilst \\1 mit 1 Freund.'),
    ('In addition you share (.+) with these (\\d+) friends – change them one by one below\\.', 'Außerdem teilst du \\1 mit diesen \\2 Freunden – unten einzeln änderbar.'),
    ('In addition you share (.+) with this friend – change them one by one below\\.', 'Außerdem teilst du \\1 mit diesem Freund – unten einzeln änderbar.'),
    ('(\\d+) binders', '\\1 Binder'),
    ('Almost full: you share (\\d+) of at most (\\d+) things \\(lists and decks per game, binders\\)\\.', 'Fast voll: du teilst \\1 von höchstens \\2 Dingen (Listen und Decks je Spiel, Binder).'),
    ('The mailbox holds at most (\\d+) shared things \\(lists and decks per game, binders\\) – take something back first\\.', 'Der Briefkasten fasst höchstens \\1 geteilte Dinge (Listen und Decks je Spiel, Binder) – nimm erst etwas zurück.'),
]
TEXTS.update({
    'You share your whole library with 1 friend (all cards and counts).': 'Du teilst deine ganze Bibliothek mit 1 Freund (alle Karten und Anzahlen).',
    '1 binder': '1 Binder',
    'You switch lists of other games while that game is open.': 'Listen anderer Spiele schaltest du, wenn das Spiel offen ist.',
})

# Texte im Tausch (ports, desk-texte 06.11.): CSV ohne Namensspalte, Export zuerst mit eigenem Namen
TEXTS.update({
    "No “Name” column found": "Keine Spalte „Name“ gefunden",
    "Your name first – your friends see it with your file.": "Zuerst dein Name – deine Freunde sehen ihn bei deiner Datei.",
})

TEXTS.update({  # first start: collections already on this PC (performance 06.11.)
    'Found a collection on this PC – use it?': 'Auf diesem PC liegt schon eine Sammlung – verwenden?',
    'Found collections on this PC – which one is yours?': 'Auf diesem PC liegen schon Sammlungen – welche ist deine?',
    'I already have a collection – choose its folder': 'Ich habe schon eine Sammlung – Ordner wählen',
    'Or start a new, empty collection:': 'Oder eine neue, leere Sammlung anlegen:',
    'Check again': 'Nochmal prüfen',
    "Can't be reached right now – is the drive plugged in?": 'Gerade nicht erreichbar – ist das Laufwerk angesteckt?',
    '{n} cards': '{n} Karten',
    'last used {date}': 'zuletzt benutzt am {date}',
    "This folder can't be reached right now.": 'Dieser Ordner ist gerade nicht erreichbar.',
    'This folder is deleted when Bent°Corner is uninstalled – please choose another one.': 'Dieser Ordner wird beim Deinstallieren von Bent°Corner gelöscht – bitte wähle einen anderen.',
    'Test server': 'Testserver',
    'Access code for the test server (stays only in memory until Bent°Corner is closed):': 'Zugangscode für den Testserver (bleibt nur im Arbeitsspeicher, bis Bent°Corner geschlossen wird):',
    'The test server needs its access code.': 'Der Testserver braucht seinen Zugangscode.',
    'Enter access code': 'Zugangscode eingeben',
    'The access code for the test server is missing.': 'Der Zugangscode für den Testserver fehlt.',
    'This needs Full Orbit – nothing was sent.': 'Das geht nur im Ganzen Orbit – es wurde nichts gesendet.',
    'Uploading only works in Full Orbit': 'Hochladen geht nur im Ganzen Orbit',
    '(Full Orbit only)': '(nur im Ganzen Orbit)',
    'Messages from the Bent°Corner team (news; questions about your contributions only in Full Orbit)':
        'Nachrichten vom Bent°Corner-Team (Neuigkeiten; Rückfragen zu deinen Beiträgen nur im Ganzen Orbit)',
    'Scan Studio uploads are now only available in Full Orbit.': 'Uploads aus dem Scan-Studio gibt es nur noch im Ganzen Orbit.',
    'Wishlist cards while scanning: if you scan a card from your wishlist, the scan page shows it right away, and Bent°Corner takes it off the list – you can turn this off per list. New in the scan dock: a volume slider.':
        'Wunschkarten beim Scannen: Scannst du eine Karte von deiner Wunschliste, zeigt die Scan-Seite das sofort, und Bent°Corner nimmt sie von der Liste – je Liste abschaltbar. Neu im Scan-Dock: ein Regler für die Lautstärke.',
    'An easier start: setting up now takes five short steps, and the new installer is dark, asks for your language first and lets you choose where your collection is kept.':
        'Einfacher starten: Die Einrichtung hat nur noch fünf kurze Schritte, und das neue Setup ist dunkel, fragt zuerst nach der Sprache und lässt dich wählen, wo deine Sammlung liegt.',
    "Adding devices now also works without a protection code – the code stays optional. If you have set one up, you still enter it. Codes are now shown with spaces instead of dashes, so they're easier to type.":
        'Geräte hinzufügen geht jetzt auch ohne Schutz-Code – der Code bleibt freiwillig. Hast du einen eingerichtet, gibst du ihn weiter ein. Codes stehen jetzt mit Leerzeichen statt Bindestrichen da und lassen sich leichter abtippen.',
    'The mini game is now called “Scalper Invasion” and also runs during setup – for example while the card data is loading.':
        'Das Minispiel heißt jetzt „Scalper Invasion“ und läuft auch in der Einrichtung – zum Beispiel, während die Kartendaten laden.',
    'Wishlist cards while scanning – and an easier start': 'Wunschkarten beim Scannen und ein einfacherer Start',
    'Magic euro prices now come from Scryfall, with our own euro curve from Near Orbit on. Pokémon prices come only from the daily price file, Yu-Gi-Oh! euro prices are converted (≈).':
        'Magic-Euro-Preise kommen jetzt von Scryfall, mit eigener Euro-Kurve ab Nahem Orbit. Pokémon nur noch aus der täglichen Preisdatei, Yu-Gi-Oh!-Euro umgerechnet (≈).',
    'In Core, Bent°Corner no longer fetches prices or exchange rates while scanning. Commander Spellbook and EDHTop16 are only available from Near Orbit on, with their own switch.':
        'Im Kern holt Bent°Corner beim Scannen keine Preise und keine Kurse mehr. Commander Spellbook und EDHTop16 gibt es erst ab Nahem Orbit, mit eigenem Schalter.',
    'Deck and list tiles show the whole card with the artist and © line.':
        'Deck- und Listen-Kacheln zeigen die ganze Karte mit Künstler- und ©-Zeile.',
    'If we switch off a game or its images, Bent°Corner no longer loads them. Once switched back on, everything is there again.':
        'Schalten wir ein Spiel oder seine Bilder ab, lädt Bent°Corner sie nicht mehr. Nach dem Wiedereinschalten ist alles wieder da.',
    'Fewer requests, cleaner price sources': 'Weniger Abrufe, klarere Preisquellen',
    "Point your phone's camera at the turning sphere – or type the code below.": 'Halte die Kamera deines Handys auf die drehende Kugel – oder tippe den Code darunter ein.',
    "The test server didn't accept the access code.": 'Der Testserver hat den Zugangscode nicht angenommen.',
    'The online backup is empty.': 'Die Online-Sicherung ist leer.',
    'The online backup is empty. Back it up again from this device? Your collection, decks, lists, binders, price alerts, trade offers, friends and your profile then go into the online backup, encrypted, and your other devices get this state.': 'Die Online-Sicherung ist leer. Von diesem Gerät neu sichern? Deine Sammlung, Decks, Listen, Binder, Preisalarme, Tauschangebote, Freunde und dein Profil gehen dann verschlüsselt in die Online-Sicherung, und deine anderen Geräte bekommen diesen Stand.',
    'Back it up again': 'Neu sichern',
    "The last 5 characters don't match the protection code.": 'Die letzten 5 Zeichen passen nicht zum Schutz-Code.',
    "This code doesn't fit.": 'Dieser Code passt nicht.',   # „Code“ statt „Schutz-Code“ (Oliver 08.12.)
    'Sync once first – then show a code for a new device.': 'Erst einmal abgleichen – dann einen Code für ein neues Gerät zeigen.',
    'Wrong access code.': 'Falscher Zugangscode.',
    'Too many tries – please try again later.': 'Zu viele Versuche – bitte später noch einmal.',
    'The online backup was deleted on another device. Syncing is therefore off here – your data on this device stays.': 'Die Online-Sicherung wurde auf einem anderen Gerät gelöscht. Der Abgleich ist hier deshalb aus – deine Daten auf diesem Gerät bleiben.',
})

TEXTS.update({  # „Daten online sichern, verschlüsselt“ (Oliver/lead/legal 06.11.2026) – ui/backupui.py, legal's wording
    'Back up data online, encrypted':
        'Daten online sichern, verschlüsselt',
    '+ Back up and sync your collection, decks, lists, binders, alerts, trade offers and friends between your devices, end-to-end encrypted':
        '+ Sammlung, Decks, Listen, Binder, Alarme, Tauschangebote und Freunde Ende-zu-Ende verschlüsselt sichern und zwischen deinen Geräten abgleichen',
    'Online backup is available in Full Orbit.':
        'Online-Sicherung gibt es im Ganzen Orbit.',
    'On top, an encrypted backup is kept on our server; your own backup file still makes sense.':
        'Zusätzlich liegt eine verschlüsselte Sicherung auf unserem Server; eine eigene Sicherungsdatei bleibt trotzdem sinnvoll.',
    "Your data is also kept end-to-end encrypted on our server – we can't read it.":
        'Deine Daten liegen zusätzlich Ende-zu-Ende verschlüsselt auf unserem Server – wir können sie nicht lesen.',
    "New in Full Orbit: your collection, decks, lists, binders, alerts, trade offers and friends can now be backed up end-to-end encrypted on our server and synced between your devices – we can't read them. Nothing is uploaded until you decide.":
        'Neu im Ganzen Orbit: Deine Sammlung, Decks, Listen, Binder, Alarme, Tauschangebote und Freunde können jetzt Ende-zu-Ende verschlüsselt auf unserem Server gesichert und zwischen deinen Geräten abgeglichen werden – wir können sie nicht lesen. Bis du dich entscheidest, geht nichts hoch.',
    'Turn on backup':
        'Sicherung einschalten',
    'Continue without backup':
        'Ohne Sicherung weiter',
    'Your protection code':
        'Dein Schutz-Code',
    "With this code you get your backup back if all your devices are gone. We don't store it and can't send it to you again – write it down or keep it in a password manager.":
        'Mit diesem Code holst du deine Sicherung zurück, wenn alle deine Geräte weg sind. Wir speichern ihn nicht und können ihn dir nicht neu schicken – schreib ihn auf oder bewahre ihn in einem Passwort-Manager auf.',
    'To confirm: the last 5 characters':
        'Zur Bestätigung: die letzten 5 Zeichen',
    'Code noted – continue':
        'Code notiert – weiter',
    'Back: no backup, nothing is uploaded.':
        'Zurück: keine Sicherung, es wird nichts hochgeladen.',
    'From now on, the protection code of {device} applies to all devices.':
        'Ab jetzt gilt der Schutz-Code von {device} für alle Geräte.',
    'From now on, the protection code of your other device applies to all devices.':
        'Ab jetzt gilt der Schutz-Code deines anderen Geräts für alle Geräte.',
    'Protection code not changed – that is already your code.':
        'Schutz-Code nicht geändert – das ist schon dein Code.',
    "The backup couldn't be set up – nothing was uploaded.":
        'Die Sicherung konnte nicht eingerichtet werden – es wurde nichts hochgeladen.',
    'Setting up the backup …':
        'Die Sicherung wird eingerichtet …',
    'Delete the online backup? The backup on our server is deleted, your data on this device stays. Your other devices stop syncing afterwards.':
        'Online-Sicherung löschen? Die Sicherung auf unserem Server wird gelöscht, deine Daten auf diesem Gerät bleiben. Deine anderen Geräte gleichen danach nicht mehr ab.',
    'Online backup':
        'Online-Sicherung',
    'Online backup deleted.':
        'Online-Sicherung gelöscht.',
    'Create a new protection code':
        'Neuen Schutz-Code erzeugen',
    'The old code no longer works afterwards.':
        'Der alte Code gilt danach nicht mehr.',
    'Restore with protection code':
        'Mit Schutz-Code wiederherstellen',
    'Protection code':
        'Schutz-Code',
    "The code doesn't match.":
        'Der Code passt nicht.',
    'No connection – try again later.':
        'Keine Verbindung – versuch es später noch einmal.',
})

TEXTS.update({  # coupling with data on both devices + set aside (lead 07.11.2026, legal's wording: docs/KOPPEL-TEXTE.md, ui/joinui.py)
    'Both devices already have data. Want to keep only part of it? Cancel pairing, delete the entries you don\'t want on that device, then pair again.': 'Auf beiden Geräten sind schon Daten. Willst du nur einen Teil übernehmen? Brich das Koppeln ab, lösche auf dem jeweiligen Gerät die Einträge, die du nicht willst, und koppel dann neu.',
    'Merge': 'Zusammenführen',
    'Logs, decks, lists, binders, alerts, trade offers and friends from both devices are merged. Afterwards both have the same state.': 'Logs, Decks, Listen, Binder, Alarme, Tauschangebote und Freunde beider Geräte werden zusammengeführt. Danach haben beide denselben Stand.',
    'Keep the phone\'s state': 'Stand vom Handy behalten',
    'Keep the PC\'s state': 'Stand vom PC behalten',
    'Keep the other device\'s state': 'Stand vom anderen Gerät behalten',
    'Keep this device\'s state': 'Stand von diesem Gerät behalten',
    'This device takes over the state of the phone. What is here now is set aside on this device – you can restore or delete it.': 'Dieses Gerät übernimmt den Stand vom Handy. Was jetzt hier ist, wird auf diesem Gerät beiseitegelegt – du kannst es zurückholen oder löschen.',
    'This device takes over the state of the PC. What is here now is set aside on this device – you can restore or delete it.': 'Dieses Gerät übernimmt den Stand vom PC. Was jetzt hier ist, wird auf diesem Gerät beiseitegelegt – du kannst es zurückholen oder löschen.',
    'This device takes over the state of the other device. What is here now is set aside on this device – you can restore or delete it.': 'Dieses Gerät übernimmt den Stand vom anderen Gerät. Was jetzt hier ist, wird auf diesem Gerät beiseitegelegt – du kannst es zurückholen oder löschen.',
    'The phone takes over the state of this device. What is there now is set aside there – you can restore or delete it there.': 'Das Handy übernimmt den Stand dieses Geräts. Was dort jetzt ist, wird dort beiseitegelegt – zurückholen oder löschen kannst du es dort.',
    'The PC takes over the state of this device. What is there now is set aside there – you can restore or delete it there.': 'Der PC übernimmt den Stand dieses Geräts. Was dort jetzt ist, wird dort beiseitegelegt – zurückholen oder löschen kannst du es dort.',
    'The other device takes over the state of this device. What is there now is set aside there – you can restore or delete it there.': 'Das andere Gerät übernimmt den Stand dieses Geräts. Was dort jetzt ist, wird dort beiseitegelegt – zurückholen oder löschen kannst du es dort.',
    'Anything set aside stays on that device only and doesn\'t go to our server.': 'Beiseitegelegtes bleibt nur auf dem Gerät und geht nicht an unseren Server.',
    'On this PC: {what}': 'Auf diesem PC: {what}',
    'On the other device: {what}': 'Auf dem anderen Gerät: {what}',
    'Another device chose first – please choose again.': 'Ein anderes Gerät hat zuerst gewählt – bitte noch einmal wählen.',
    'Coupling … (a few seconds)': 'Koppeln … (ein paar Sekunden)',
    'Coupling didn\'t work – try again.': 'Koppeln hat nicht geklappt – versuch es noch einmal.',
    'Both devices have data': 'Daten auf beiden Geräten',
    'The phone took over with its state. What was here is set aside on this device only – you can restore or delete it.': 'Das Handy hat seinen Stand übernommen. Was hier war, ist nur auf diesem Gerät beiseitegelegt – du kannst es zurückholen oder löschen.',
    'The PC took over with its state. What was here is set aside on this device only – you can restore or delete it.': 'Der PC hat seinen Stand übernommen. Was hier war, ist nur auf diesem Gerät beiseitegelegt – du kannst es zurückholen oder löschen.',
    'Another device took over with its state. What was here is set aside on this device only – you can restore or delete it.': 'Ein anderes Gerät hat seinen Stand übernommen. Was hier war, ist nur auf diesem Gerät beiseitegelegt – du kannst es zurückholen oder löschen.',
    'This device was not synced for over 90 days and has now taken over the current state. Its earlier state is set aside on this device only and is not uploaded.': 'Dieses Gerät war über 90 Tage nicht im Abgleich und hat jetzt den aktuellen Stand übernommen. Sein früherer Stand ist nur auf diesem Gerät beiseitegelegt und wird nicht hochgeladen.',
    'This is the earlier state of this device. It may include entries you have since deleted on another device. It stays on this device only and is not synced. You can delete it if you no longer need it.': 'Hier liegt der frühere Stand dieses Geräts. Er kann auch Einträge enthalten, die du inzwischen auf einem anderen Gerät gelöscht hast. Er bleibt nur auf diesem Gerät und wird nicht abgeglichen. Du kannst ihn löschen, wenn du ihn nicht mehr brauchst.',
    'Set aside': 'Beiseitegelegt',
    'From {when}: {what}': 'Vom {when}: {what}',
    'nothing that syncs': 'nichts, was abgeglichen wird',
    'Bring back': 'Zurückholen',
    'Click again to bring it back: sync turns off on this PC, and your collection, decks, lists, binders, trade offers, price and list alerts and your profile go back to the state set aside. Your friends and open trades stay as they are now. Bent°Corner sets the current state aside first.': 'Zum Zurückholen noch mal klicken: Der Abgleich geht auf diesem PC aus, und deine Sammlung, Decks, Listen, Binder, Tauschangebote, Preis- und Listen-Alarme und dein Profil gehen auf den beiseitegelegten Stand zurück. Deine Freunde und offene Tausche bleiben, wie sie jetzt sind. Den jetzigen Stand legt Bent°Corner vorher selbst beiseite.',
    'Brought back.': 'Zurückgeholt.',
    'Delete what\'s set aside': 'Beiseitegelegtes löschen',
    'Click again to delete what\'s set aside on this PC – it can\'t be brought back afterwards.': 'Zum Löschen noch mal klicken: Der beiseitegelegte Stand auf diesem PC ist danach weg und lässt sich nicht mehr zurückholen.',
    'What was set aside is deleted.': 'Beiseitegelegtes gelöscht.',
    '1 deck': '1 Deck',
    '1 friend': '1 Freund',
})
RULES += [('(\\d+) decks', '\\1 Decks'), ('(\\d+) lists', '\\1 Listen'), ('(\\d+) friends', '\\1 Freunde')]

TEXTS.update({  # Settings → Your devices, legal's final wording 07.11.2026 (ui/qsync.py SYNC_WHAT, app.py)
    'Sync with your other devices': 'Mit deinen anderen Geräten abgleichen',
    "Your collection, decks, lists, binders, alerts, trade offers, friends and your profile are encrypted on this PC and synced through our server with your other devices. Only your devices can read them, we can't. If both devices already have data, you decide what counts before anything is synced. You can turn sync off at any time. All the details: Privacy policy, section 5a.":
        'Deine Sammlung, Decks, Listen, Binder, Alarme, Tauschangebote, Freunde und dein Profil werden auf diesem PC verschlüsselt und über unseren Server mit deinen anderen Geräten abgeglichen. Lesen können nur deine Geräte, wir nicht. Haben beide Geräte schon Daten, entscheidest du vor dem Abgleich, was gilt. Den Abgleich kannst du jederzeit ausschalten. Alles Genaue: Datenschutz, Abschnitt 5a.',
})

TEXTS.update({  # the states set aside as a list (ui/joinui.py WHERE, legal 07.11.2026)
    "States set aside stay only on this PC and don't go to our server. You can delete each one in its line, or everything with “Delete Bent°Corner”.":
        'Beiseitegelegte Stände bleiben nur auf diesem PC und gehen nicht an unseren Server. Löschen kannst du jeden Stand in seiner Zeile oder alles mit „Bent°Corner löschen“.',
})

TEXTS.update({  # a friend has moved (ui/qprofile.py moves / moveAnswer, legal 07.11.2026)
    "{name} has moved (new device or set up again). Only accept if you're sure it comes from {name} – ask them if in doubt.": '{name} ist umgezogen (neues Gerät oder neu eingerichtet). Nimm nur an, wenn du sicher bist, dass es von {name} kommt – frag im Zweifel nach.',
    'Declined. Sharing with {name} stays at the old address.': 'Abgelehnt. Teilen mit {name} bleibt bei der alten Adresse.',
    "Declined. You'll only share with {name} again once you connect anew.": 'Abgelehnt. Mit {name} teilst du erst wieder, wenn ihr euch neu verbindet.',
})

TEXTS.update({  # signed out / backup of a removed identity (ui/joinui.py status_items, legal 07.11.2026)
    'Couple again': 'Neu koppeln',
    'This backup comes from a removed identity. Your data has been restored; sync starts with a new identity.': 'Diese Sicherung stammt von einer entfernten Kennung. Deine Daten sind übernommen; der Abgleich startet mit einer neuen Kennung.',
})
TEXTS.setdefault('another device', 'einem anderen Gerät')   # A6 without a name ("von einem anderen Gerät")

TEXTS.update({  # the protection code page: offer, own code, strength (ui/backupui.py, legal 07.11.2026)
    "With this code you get your backup back if all your devices are gone – up to 6 months (183 days) after the last sync. Every device also needs it to remove other devices, delete the online backup or delete everything. We don't store it and can't send it to you – write it down or keep it in a password manager. If you lose it, you can request a new one on one of your devices; it applies after 14 days.":
        'Mit diesem Code holst du deine Sicherung zurück, wenn alle deine Geräte weg sind – bis zu 6 Monate (183 Tage) nach dem letzten Abgleich. Außerdem braucht jedes Gerät ihn, um andere Geräte zu entfernen, die Online-Sicherung zu löschen oder alles zu löschen. Wir speichern ihn nicht und können ihn dir nicht schicken – schreib ihn auf oder bewahre ihn in einem Passwort-Manager auf. Geht er verloren, kannst du an einem deiner Geräte einen neuen beantragen; der gilt nach 14 Tagen.',
    'Set up a protection code? Then no device can remove other devices, delete the online backup or delete everything without it. Write it down – if you lose it, a replacement takes 14 days.':
        'Schutz-Code einrichten? Dann kann kein Gerät ohne diesen Code andere Geräte entfernen, die Online-Sicherung löschen oder alles löschen. Schreib ihn auf – geht er verloren, dauert ein Ersatz 14 Tage.',
    'Let Bent°Corner make a code':
        'Code erzeugen lassen',
    'Choose your own code':
        'Eigenen Code wählen',
    'Without protection code':
        'Ohne Schutz-Code',
    "Without a protection code you can only get back to your online backup through one of your devices – if they're all gone, it's lost.":
        'Ohne Schutz-Code kommst du nur über eines deiner Geräte wieder an deine Online-Sicherung – sind alle weg, ist sie verloren.',
    "Your own code must be hard to guess – don't use one you already use elsewhere. A generated code is safer.":
        'Ein eigener Code muss schwer zu erraten sein – nimm keinen, den du schon woanders benutzt. Ein erzeugter Code ist sicherer.',
    'Enter the code again':
        'Code noch einmal eingeben',
    "The two entries don't match.":
        'Die beiden Eingaben sind nicht gleich.',
    'This code is too easy to guess. Use a longer one or have it generated.':
        'Dieser Code ist zu leicht zu erraten. Nimm einen längeren oder lass ihn erzeugen.',
    'Checking the code …':
        'Code wird geprüft …',
    'too weak':
        'zu schwach',
    'enough':
        'ausreichend',
    'strong':
        'stark',
})

TEXTS.update({  # this PC joins the phone (ui/joinui.py join_items, legal 07.11.2026)
    'Couple with your phone': 'Mit dem Handy koppeln',
    'On your phone: profile symbol at the top right → Devices → “Show a code for a new device”. Hold the turning sphere up to the webcam – or type the code below it.': 'Am Handy: Profil-Symbol oben rechts → Geräte → „Code für ein neues Gerät zeigen“. Halte die drehende Kugel vor die Webcam – oder tipp den Code darunter ein.',
    'The camera image is only read on this PC – nothing is stored or sent.': 'Das Kamerabild wird nur auf diesem PC ausgewertet – nichts wird gespeichert oder gesendet.',
    'Read the sphere': 'Kugel lesen',
    'Code': 'Code',
    'Hold the whole sphere in the picture – it takes about one turn.': 'Halte die ganze Kugel ins Bild – das dauert etwa eine Umdrehung.',
    'No camera found – type the code instead.': 'Keine Kamera gefunden – tipp den Code stattdessen ein.',
    'The camera is off – read the sphere again or type the code.': 'Die Kamera ist aus – lies die Kugel noch einmal oder tipp den Code ein.',
    'The code has 10 letters and digits.': 'Der Code hat 10 Buchstaben und Ziffern.',
    "The code doesn't fit or has expired – show a new one on your phone.": 'Der Code passt nicht oder ist abgelaufen – zeig am Handy einen neuen.',
    'No connection – try again in a moment.': 'Keine Verbindung – versuch es gleich noch mal.',
})

TEXTS.update({  # the device switch OFF (ui/qsync.py, lead/legal 07.11.2026 – the web's wording with „PC“)
    'This device leaves the sync. Your data on this device is deleted – a backup stays here for 30 days; your other devices and the online backup keep everything.':
        'Dieses Gerät verlässt den Abgleich. Deine Daten auf diesem Gerät werden gelöscht – eine Sicherung bleibt 30 Tage hier; deine anderen Geräte und die Online-Sicherung behalten alles.',
    "You're not coupled with any other device. Keep the online backup (e.g. for a new device with your protection code) or delete it?":
        'Du bist mit keinem anderen Gerät gekoppelt. Willst du die Online-Sicherung behalten (z. B. für ein neues Gerät mit deinem Schutz-Code) oder löschen?',
    'Without sync it stays for 6 months (183 days), then we delete it.':
        'Ohne Abgleich bleibt sie 6 Monate (183 Tage), dann löschen wir sie.',
    "You're not coupled with any other device and have no protection code – the online backup will be deleted.":
        'Du bist mit keinem anderen Gerät gekoppelt und hast keinen Schutz-Code – die Online-Sicherung wird dabei gelöscht.',
    'Keep and turn off':
        'Behalten und ausschalten',
    'Turn off and delete':
        'Ausschalten und löschen',
    'Online backup deleted. Sync is off on this PC – your data here stays.':
        'Online-Sicherung gelöscht. Der Abgleich ist auf diesem PC aus – deine Daten hier bleiben.',
    'No connection – nothing was deleted, sync is still on. Try again in a moment.':
        'Keine Verbindung – nichts wurde gelöscht, der Abgleich ist noch an. Versuch es gleich noch mal.',
    'Deleting …':
        'Wird gelöscht …',
})

TEXTS.update({  # A1 pairing warning (legal 07.11., with the online backup)
    'Only couple with your own devices. The new device sees your whole online backup and your friends, can share in your name and – without a protection code – remove your other devices, delete the online backup or delete everything.':
        'Nur mit deinen eigenen Geräten koppeln. Das neue Gerät sieht deine ganze Online-Sicherung und deine Freunde, kann in deinem Namen teilen und – ohne Schutz-Code – deine anderen Geräte entfernen, die Online-Sicherung löschen oder alles löschen.',
})

TEXTS.update({  # A4: the protection code asked for an action (legal 07.11.)
    'You need your protection code for this.':
        'Dafür brauchst du deinen Schutz-Code.',
    "That protection code isn't right.":
        'Der Schutz-Code stimmt nicht.',
    'Too many wrong tries – try again in {n} min.': 'Zu viele falsche Versuche – versuch es in {n} Min. noch einmal.',
})

TEXTS.update({  # A4 wait line under a minute (legal 07.11.)
    'Too many wrong tries – try again in {n} sec.': 'Zu viele falsche Versuche – versuch es in {n} Sek. noch einmal.',
})

TEXTS.update({  # Gerät entfernen (legal A8 07.11.)
    'Remove device':
        'Gerät entfernen',
    'Really sign out all other devices?':
        'Wirklich alle anderen Geräte abmelden?',
    'All other devices are signed out. Couple your own devices again.':
        'Alle anderen Geräte sind abgemeldet. Koppel deine eigenen Geräte neu.',
    'Signing out the other devices …':
        'Die anderen Geräte werden abgemeldet …',
})

TEXTS.update({  # A3 nach dem Abholen (legal 07.11.)
    'Picked up, but not by you? Remove the device right away below (“Remove device”) and contact {mail}.':
        'Abgeholt, aber nicht von dir? Entferne das Gerät sofort hier unten („Gerät entfernen“) und melde dich bei {mail}.',
})

TEXTS.update({  # A5 Code verloren am PC (legal 07.11.)
    'A protection code is set.':
        'Ein Schutz-Code ist gesetzt.',
    'Lost your {key}?': '{Key} verloren?',
    'Request a new protection code':
        'Neuen Schutz-Code beantragen',
    '– takes 14 days.':
        '– dauert 14 Tage.',
    'New protection code':
        'Neuer Schutz-Code',
    "This is your new protection code – write it down or keep it in a password manager; we can't send it to you. It won't work for the next 14 days: during that time all your devices show the request, and it can be declined with the old code.":
        'Das ist dein neuer Schutz-Code – schreib ihn auf oder bewahre ihn in einem Passwort-Manager auf; wir können ihn dir nicht schicken. 14 Tage lang gilt er noch nicht: In der Zeit zeigen alle deine Geräte den Antrag, und mit dem alten Code kann man ihn ablehnen.',
    'Request':
        'Beantragen',
    'Sending the request …':
        'Antrag wird gesendet …',
    'Request made. If nobody declines with the old code, your new protection code applies on {date}.':
        'Antrag gestellt. Lehnt niemand mit dem alten Code ab, gilt am {date} dein neuer Schutz-Code.',
    "One of your devices wants a new protection code – because the old one is lost? If that isn't you, decline with your protection code and then remove the unknown device with ✕ in the list of your devices. Otherwise the new code applies from {date}.":
        'Eines deiner Geräte möchte einen neuen Schutz-Code – weil der alte verloren ist? Kommt das nicht von dir, lehne mit deinem Schutz-Code ab und entferne danach das fremde Gerät mit ✕ in der Liste deiner Geräte. Sonst gilt der neue Code ab {date}.',
    'Decline (with protection code)':
        'Ablehnen (mit Schutz-Code)',
})

TEXTS.update({  # A5 PC: request failed
    "That didn't work – try again later.":
        'Das hat nicht geklappt – versuch es später noch mal.',
})

TEXTS.update({  # A7 Löschen-Seite (Entwurf an legal 07.11.)
    'Delete only this device':
        'Nur dieses Gerät löschen',
    'Delete everything, online too':
        'Alles löschen, auch online',
    'Deletes your collection and settings on this PC. Your other devices, your online backup and your friends stay.':
        'Löscht deine Sammlung und Einstellungen auf diesem PC. Deine anderen Geräte, deine Online-Sicherung und deine Freunde bleiben.',
    "First deletes your data on our server – online backup, mailbox, shared lists, binders and decks and your ID – the address your friends find you by – and then the data on this PC. You'll need to add friends again afterwards.":
        'Löscht zuerst deine Daten auf unserem Server – Online-Sicherung, Briefkasten, geteilte Listen, Binder und Decks und deine ID – die Adresse, unter der dich Freunde finden – und danach die auf diesem PC. Freunde musst du danach neu hinzufügen.',
    'Device lost or no longer yours? Use “Remove device” on one of your other devices.':
        'Gerät verloren oder nicht mehr deins? Dann nimm „Gerät entfernen“ auf einem deiner anderen Geräte.',
    "No connection: your collection and settings on this PC are deleted; Bent°Corner only keeps the key for deleting on the server until that has worked. We'll delete your data on our server as soon as Bent°Corner is online again – until then Bent°Corner doesn't set anything new up here. If you uninstall Bent°Corner before that, your data on the server is deleted automatically after the periods in the privacy policy.":
        'Keine Verbindung: Deine Sammlung und Einstellungen auf diesem PC sind gelöscht; nur den Schlüssel zum Löschen auf dem Server behält Bent°Corner, bis das geklappt hat. Deine Daten auf unserem Server löschen wir, sobald Bent°Corner wieder eine Verbindung hat – bis dahin richtet Bent°Corner hier nichts Neues ein. Deinstallierst du Bent°Corner vorher, löschen sich deine Daten auf dem Server nach den Fristen in der Datenschutzerklärung von selbst.',
    "Your data on our server isn't deleted yet – that happens as soon as there's a connection.":
        'Deine Daten auf unserem Server sind noch nicht gelöscht – das passiert, sobald eine Verbindung besteht.',
})

TEXTS.update({  # A7 legal 07.11. Zusätze
    "If this is your last device, your online backup stays on our server for up to 6 months (183 days) and is then deleted – without a protection code you can't get to it in that time. If you don't want that, choose “Delete everything, online too”.":
        'Ist das dein letztes Gerät, bleibt deine Online-Sicherung noch bis zu 6 Monate (183 Tage) auf unserem Server und wird dann gelöscht – ohne Schutz-Code kommst du in der Zeit nicht mehr an sie. Willst du das nicht, nimm „Alles löschen, auch online“.',
    '“Delete everything, online too” needs a connection.':
        'Für „Alles löschen, auch online“ braucht Bent°Corner eine Verbindung.',
})

TEXTS.update({  # Tausche im beiseitegelegten Stand (legal 07.11.)
    'You can only view and delete open trades from this saved state. What still applies is shown under Trades.':
        'Offene Tausche aus diesem Stand kannst du nur ansehen und löschen. Was davon noch gilt, siehst du unter Tausch.',
    'Trade with {partner}, {date}: {what}':
        'Tausch mit {partner}, {date}: {what}',
    'you give {cards}':
        'du gibst {cards}',
    'you get {cards}':
        'du bekommst {cards}',
    '{partner} pays {amount}':
        '{partner} zahlt {amount}',
    'you pay {amount}':
        'du zahlst {amount}',
    'Click again to delete this trade from the state set aside – the current one under Trades stays.':
        'Nochmal klicken, um diesen Tausch aus dem beiseitegelegten Stand zu löschen – der aktuelle unter Tausch bleibt.',
    'Trade deleted from the state set aside.':
        'Tausch aus dem beiseitegelegten Stand gelöscht.',
})

TEXTS.update({  # Lampen-Tooltip mit Online-Sicherung (legal 07.11.)
    'If the computer breaks, you get your data back from the online backup – through another coupled device or with your protection code; a backup file is a second way back. The lamp goes off then.':
        'Fällt der Computer aus, holst du deine Daten aus der Online-Sicherung zurück – über ein anderes gekoppeltes Gerät oder mit deinem Schutz-Code; eine Sicherungsdatei ist ein zweiter Weg zurück. Die Lampe geht dann aus.',
})

TEXTS.update({  # „Was ist neu?“ – Hotfix 0.9.11 (Oliver 18.11.)
    'New lists and binders can be created and renamed again in the Lists & Orbit tab.':
        'Neue Listen und Binder lassen sich im Tab Listen & Orbit wieder anlegen und umbenennen.',
})

TEXTS.update({  # „Was ist neu?“ – Hotfix 0.9.8 (Oliver/Gordon 13.11.)
    "Fixes a bug that kept the online backup from starting on the PC.":
        "Behebt einen Fehler, durch den die Online-Sicherung am PC nicht startete.",
})

TEXTS.update({  # „Was ist neu?“ – 0.9.7 mit Abgleich, Schutz-Code, Tickets (lead/legal 07.11.)
    'Sync with your devices – and new rules for friends, sharing and prices':
        'Abgleich mit deinen Geräten – und neue Regeln für Freunde, Teilen und Preise',
    'New in Full Orbit: your collection, decks, lists, binders and more can be backed up online, end-to-end encrypted, and synced between PC and phone – the app asks you first, and you can turn it off at any time.':
        'Neu im Ganzen Orbit: Deine Sammlung, Decks, Listen, Binder und mehr lassen sich Ende-zu-Ende verschlüsselt online sichern und zwischen PC und Handy abgleichen – die App fragt dich vorher, und du kannst es jederzeit ausschalten.',
    'Optional: with a protection code you get your online backup back even if all your devices are gone – and without the code, no device can then remove others or delete everything.':
        'Freiwillig: Mit einem Schutz-Code holst du deine Online-Sicherung zurück, auch wenn alle Geräte weg sind – und ohne den Code kann dann kein Gerät andere entfernen oder alles löschen.',
    'Trade tickets now arrive straight at your friends – no more sending files back and forth.':
        'Tausch-Tickets kommen jetzt direkt bei deinen Freunden an – ohne Datei hin und her.',
    'Friends and trading are now only in Full Orbit; what you share with whom, you choose per friend under “Shared with friends”. Saved friends are kept. If you shared your whole library before, the app asks you once whether to keep doing so.':
        'Freunde und Tausch gibt es nur noch im Ganzen Orbit; was du mit wem teilst, wählst du je Freund unter „Mit Freunden geteilt“. Gespeicherte Freunde bleiben erhalten. Hast du früher deine ganze Bibliothek geteilt, fragt dich die App einmal, ob es dabei bleibt.',
})

TEXTS.update({  # Koppeln nur im Ganzen Orbit (legal 07.11.)
    'Coupling is only available in Full Orbit – sync and the online backup are part of it.':
        'Koppeln gibt es nur im Ganzen Orbit – dazu gehören der Abgleich und die Online-Sicherung.',
    "Sync is paused until you're back in Full Orbit. Your online backup stays; if none of your devices accesses it for 6 months (183 days), it is deleted.":
        'Der Abgleich pausiert, bis du wieder im Ganzen Orbit bist. Deine Online-Sicherung bleibt; greift 6 Monate (183 Tage) lang keines deiner Geräte darauf zu, wird sie gelöscht.',
})

TEXTS.update({  # 5-Monats-Warnung der Online-Sicherung (legal 07.11.)
    "This device hasn't used your online backup since {seen}. If none of your other devices uses it either, it will be deleted on {until}.":
        'Dieses Gerät hat deine Online-Sicherung seit dem {seen} nicht mehr genutzt. Nutzt auch keines deiner anderen Geräte sie, wird sie am {until} gelöscht.',
    "This device hasn't used your online backup since {seen}. If none of your other devices used it either, it was deleted on {until} – your data on this device stays.":
        'Dieses Gerät hat deine Online-Sicherung seit dem {seen} nicht mehr genutzt. Hat auch keines deiner anderen Geräte sie genutzt, wurde sie am {until} gelöscht – deine Daten auf diesem Gerät bleiben.',
})

TEXTS.update({  # Einfach für Endnutzer (PLAN-EINFACH C/D, 07.11.)
    # legal 07.11. (Nachtrag W2/W3) – abgenommen
    'Online backup and sync':
        'Online-Sicherung und Abgleich',
    "The protection code protects your online backup and your devices (removing, deleting). It doesn't apply to backup files – treat every backup file like a key.":
        'Der Schutz-Code schützt deine Online-Sicherung und deine Geräte (Entfernen, Löschen). Für Sicherungsdateien gilt er nicht – behandle jede Sicherungsdatei wie einen Schlüssel.',
    # legal 07.11. (desk-backup2) – abgenommen
    'Problems with the {key}?': 'Probleme mit dem {key}?',
    'Change Orbit settings':
        'Orbit-Einstellungen ändern',
    'Restore on a new device':
        'Auf einem neuen Gerät wiederherstellen',
    'Offline backups':
        'Offline-Sicherungen',
})

TEXTS.update({  # legal 07.11. „Warum ist das wichtig?“ neu (Zahlen = autobackup.KEEP)
})

TEXTS.update({  # legal 07.11. „Was auf dem Server liegt“ je Schalterstand (der Geräte-Satz nur mit B5)
    "Without an account, only what you share is stored there – never your collection, logs, decks, private lists or settings.":
        'Ohne Konto liegt dort nur, was du teilst – deine Sammlung, Logs, Decks, private Listen und Einstellungen nie.',
    "With an account, your online backup is stored there too: your collection with logs, decks, lists, binders, price alerts, trade offers, friends and your profile – end-to-end encrypted, we can't read it.{devices} Settings stay on the device. If you delete your account online, we delete the online backup at once (our server's backup copies: up to 4 weeks); the same happens if none of your devices accesses it for 6 months (183 days).":
        'Mit Konto liegt dort zusätzlich deine Online-Sicherung: deine Sammlung samt Logs, Decks, Listen, Binder, Preisalarme, Tauschangebote, Freunde und dein Profil – Ende-zu-Ende verschlüsselt, lesen können wir sie nicht.{devices} Einstellungen bleiben auf dem Gerät. Löschst du dein Konto online, löschen wir die Online-Sicherung sofort (Sicherungskopien des Servers: bis zu 4 Wochen); ebenso, wenn 6 Monate (183 Tage) lang keines deiner Geräte darauf zugreift.',
    'Plus, per device, a random device ID and its public keys, no names.':
        'Dazu je Gerät eine zufällige Geräte-ID und seine öffentlichen Schlüssel, keine Namen.',
})

TEXTS.update({  # Einfach für Endnutzer – Deine Geräte (PLAN-EINFACH B, 07.11.) – legal 07.11. abgenommen
    '{name} – this device': '{name} – dieses Gerät',
    '{name} – added on {date}': '{name} – hinzugefügt am {date}',
    'Device {n}': 'Gerät {n}',
    'PC {n}': 'PC {n}',
    'Phone {n}': 'Handy {n}',
    'No other devices': 'Keine anderen Geräte',
    'Sign out this device': 'Dieses Gerät abmelden',
    'Sign out this device? It no longer syncs, and your data on this device is deleted – a backup stays here for 30 days. Your other devices and the online backup keep everything.':
        'Dieses Gerät abmelden? Es gleicht dann nicht mehr ab, und deine Daten auf diesem Gerät werden gelöscht – eine Sicherung bleibt 30 Tage hier. Deine anderen Geräte und die Online-Sicherung behalten alles.',
    'Signing out …': 'Wird abgemeldet …',
    'Add a device': 'Gerät hinzufügen',
    'Show a code on one device and enter it on the other – on the PC or in the Bent°Corner web app. Any device can do both.':
        'Zeig auf einem Gerät einen Code und gib ihn auf dem anderen ein – am PC oder in der Bent°Corner-Web-App. Jedes Gerät kann beides.',
    'Show a code': 'Code zeigen',
    'Enter a code': 'Code eingeben',
    'Your devices sync through your account – create it under Settings → Account.':   # legal 08.12. (A2)
        'Deine Geräte gleichen über dein Konto ab – leg es unter Einstellungen → Konto an.',
    'Go to Backup': 'Zur Sicherung',
    'Web app': 'Web-App',
    'Do it this way?': 'So machen?',
})

TEXTS.update({  # Beide Geräte haben Daten – Tabelle (lead 07.11.) – legal 07.11. abgenommen
    '{name} (this one)': '{name} (dieses)',
    'Keep the state of {name}': 'Stand von {name} behalten',
    'Phone': 'Handy',
    'Other device': 'Anderes Gerät',
})

TEXTS.update({  # legal 07.11.: Umfang am Schalter „Online-Sicherung und Abgleich“ (statt SYNC_WHAT)
    "When the switch is on, your collection, decks, lists, binders, friends and your profile are stored on our server, end-to-end encrypted – we can't read them. Details under “What is on the server”.":
        'Ist der Schalter an, liegen deine Sammlung, Decks, Listen, Binder, Freunde und dein Profil Ende-zu-Ende verschlüsselt auf unserem Server – wir können sie nicht lesen. Genaues unter „Was auf dem Server liegt“.',
})

TEXTS.update({  # Name beim Hinzufügen auf dem neuen Gerät (Oliver 07.11.) – legal 07.11. abgenommen
    'Name of this device': 'Name dieses Geräts',
})

TEXTS.update({  # B5 (Oliver 07.11.) – legal 07.11. abgenommen (plan-einfach.md)
    "This device was removed. Your data on this device has therefore been deleted; a backup of it stays here for 30 days (Settings → Backup). Wasn't that you? Then a device that isn't yours has taken over your ID: restore the backup and save your collection as a file, then start over (“Delete Bent°Corner”) and tell your friends to decline the “moved” message from you.":
        'Dieses Gerät wurde entfernt. Deine Daten auf diesem Gerät sind deshalb gelöscht; eine Sicherung davon bleibt 30 Tage hier (Einstellungen → Sicherung). Warst du das nicht? Dann hat ein fremdes Gerät deine ID übernommen: Hol die Sicherung zurück und speichere deine Sammlung als Datei, fang dann neu an („Bent°Corner löschen“) und sag deinen Freunden, dass sie „umgezogen“ von dir ablehnen sollen.',
    'Removed with it: {names}': 'Mit entfernt: {names}',
    'No': 'Nein',
    'Removing {name} …': '{name} wird entfernt …',
    '{name} is removed. Your other devices get the new key automatically.': '{name} ist entfernt. Deine übrigen Geräte bekommen den neuen Schlüssel automatisch.',
    'The list of devices has just changed – look again and try once more.':
        'Die Geräteliste hat sich gerade geändert – schau noch einmal und versuch es erneut.',
    'Remove {name}': '{name} entfernen',
    "This device isn't in the list any more.": 'Dieses Gerät steht nicht mehr in der Liste.',
    "A device wants to join your devices (from a backup file). If you allow it, it gets access to your online backup and your friends – as if it were you. Without an answer it joins on {date}. If you don't recognise it, decline.":
        'Ein Gerät möchte zu deinen Geräten (aus einer Sicherungsdatei). Lässt du es zu, bekommt es Zugang zu deiner Online-Sicherung und deinen Freunden – so, als wärst du es. Ohne Antwort kommt es am {date} dazu. Kennst du es nicht, lehne ab.',
    'New device': 'Neues Gerät',
    'Decline': 'Ablehnen',
    'Allow now': 'Jetzt zulassen',
    'This device wants to join your devices. It joins on {date} if none of your devices declines – or allow it right away on one of your other devices.':
        'Dieses Gerät möchte zu deinen Geräten. Es kommt am {date} dazu, wenn keines deiner Geräte ablehnt – oder lass es auf einem deiner anderen Geräte gleich zu.',
    "One of your devices declined. This device doesn't sync; your data here stays.": 'Eines deiner Geräte hat abgelehnt. Dieses Gerät gleicht nicht ab; deine Daten hier bleiben.',
    'Picked up, but not by you? Remove that device right away with ✕ in the list above and contact {mail}.':
        'Abgeholt, aber nicht von dir? Entferne das Gerät sofort mit ✕ in der Liste oben und melde dich bei {mail}.',
})

TEXTS.update({  # PLAN-EINFACH Prüfliste (lead 07.11.)
    'Usually arrives within a minute if the other side is using Bent°Corner right now.':   # legal 07.11.
        'Kommt meist innerhalb einer Minute an, wenn die andere Seite Bent°Corner gerade benutzt.',
    'Change protection code': 'Schutz-Code ändern',   # legal 07.11.
    'First your current protection code:': 'Zuerst dein bisheriger Schutz-Code:',   # legal 07.11.
    'From now on only the new protection code works – also for restoring your online backup. You can throw away the old one.':
        'Ab jetzt gilt nur der neue Schutz-Code – auch zum Zurückholen deiner Online-Sicherung. Den alten kannst du wegwerfen.',
})

TEXTS.update({'This device': 'Dieses Gerät'})   # the table head while the number isn't known

TEXTS.update({'Add again': 'Wieder hinzufügen'})   # legal 08.11. (A6, statt „Neu koppeln“)

TEXTS.update({  # „Was ist neu?“ – Highlights von 0.9.7, PLAN-EINFACH (legal 08.11.)
    "New in Full Orbit: your collection, decks, lists, binders and more can be backed up online, end-to-end encrypted, and kept in sync between your devices – one switch, “Online backup and sync”, which you can turn off at any time.":
        'Neu im Ganzen Orbit: Sammlung, Decks, Listen, Binder und mehr lassen sich Ende-zu-Ende verschlüsselt online sichern und zwischen deinen Geräten abgleichen – ein Schalter, „Online-Sicherung und Abgleich“, jederzeit wieder aus.',
    'Your devices and backups are simpler: each device with its name, add one with a code, remove one with ✕; online and offline backups in two boxes.':   # legal 08.11. (lead: 5 points)
        'Deine Geräte und die Sicherung sind einfacher: jedes Gerät mit Namen, hinzufügen per Code, entfernen per ✕; Online- und Offline-Sicherungen in zwei Boxen.',
})

TEXTS.update({  # Sicherung einspielen – Fehlerzeilen (Prüfkette 08.11., F4)
    "Your current state couldn't be saved first – nothing was restored.":
        'Dein jetziger Stand ließ sich nicht vorher sichern – es wurde nichts eingespielt.',
    "The backup couldn't be restored – your previous state is back.":
        'Die Sicherung ließ sich nicht einspielen – dein vorheriger Stand ist wieder da.',
})

TEXTS.update({'The file is too large.': 'Die Datei ist zu groß.'})   # Prüfkette 08.11. (H2-4)

TEXTS.update({  # A3 abgelehnter Beitritts-Antrag mit Sperrfrist (legal 08.11., PC = Web)
    "One of your devices declined. This device doesn't sync; your data here stays. You can ask again from {date}.":
        'Eines deiner Geräte hat abgelehnt. Dieses Gerät gleicht nicht ab; deine Daten hier bleiben. Einen neuen Antrag kannst du ab {date} stellen.',
})

TEXTS.update({  # Fremdes Gerät mit deiner ID (legal 08.11., über performance; lead-Go)
    "Another device is already signed in with your ID that you don't see here. If it's yours (e.g. an old phone or another browser), allow this device there.":
        'Für deine ID ist schon ein anderes Gerät angemeldet, das du hier nicht siehst. Ist es deins (z. B. ein altes Handy oder ein anderer Browser), lass dieses Gerät dort zu.',
    "If you don't recognise it, someone may have a copy of your backup file. Then create a new ID: your data here stays, but your friends have to add you again. Tell them to remove your old ID – the other device can keep using it.":
        'Kennst du es nicht, hat vielleicht jemand eine Kopie deiner Sicherungsdatei. Dann leg eine neue ID an: Deine Daten hier bleiben, deine Freunde müssen dich aber neu hinzufügen. Sag ihnen, dass sie deine alte ID entfernen sollen – das andere Gerät kann sie weiter nutzen.',
    "Your ID is already used on other devices. If they're yours, sign this device in with your protection code.":   # legal 09.11.
        'Deine ID wird schon auf anderen Geräten genutzt. Sind es deine, melde dieses Gerät mit deinem Schutz-Code an.',
    "With your protection code you sign this device in; your other devices stay. Then check the list of your devices: if you don't recognise one, remove it with ✕ – your ID, your friends and your online backup stay with you.":   # legal 09.11.
        'Mit deinem Schutz-Code meldest du dieses Gerät an; deine anderen Geräte bleiben. Schau danach in die Liste deiner Geräte: Kennst du eins nicht, entferne es mit ✕ – deine ID, deine Freunde und deine Online-Sicherung bleiben bei dir.',
    'Or create a new ID; then your friends have to add you again.': 'Oder leg eine neue ID an; dann müssen dich deine Freunde neu hinzufügen.',
    'Create new ID': 'Neue ID anlegen',
    'Sign in with protection code': 'Mit Schutz-Code anmelden',   # legal 09.11.
    'Really create a new ID?': 'Wirklich eine neue ID anlegen?',   # legal 08.11.
    'Signing this device in …': 'Dieses Gerät wird angemeldet …',   # legal 09.11.
    "This device is signed in. Check the list of your devices – if you don't recognise one, remove it with ✕.":   # legal 09.11.
        'Dieses Gerät ist angemeldet. Schau in die Liste deiner Geräte – kennst du eins nicht, entferne es mit ✕.',
})

TEXTS.update({  # Profil: Blockierte (lead 08.11. – „Das kannst du im Profil rückgängig machen“ stimmt damit)
    'Blocked': 'Blockiert',
    "Unblock? You won't be friends again, but this person can send you a friend request again.":   # legal 08.11.
        'Blockierung aufheben? Ihr seid danach nicht wieder befreundet, aber die Person kann dir wieder eine Freundschaftsanfrage schicken.',
    'Unblocking …': 'Wird aufgehoben …',   # legal 08.11.
    'No connection – nothing was changed. Try again in a moment.': 'Keine Verbindung – nichts wurde geändert. Versuch es gleich noch einmal.',   # legal 08.11.
    "That didn't work – nothing was changed. Try again later.": 'Das hat nicht geklappt – nichts wurde geändert. Versuch es später noch mal.',   # legal 08.11.
    'Unblocking needs the mailbox – it is part of Full Orbit. Nothing was changed.':   # legal 08.11.
        'Zum Aufheben braucht Bent°Corner den Briefkasten – er gehört zum Ganzen Orbit. Es wurde nichts geändert.',
})

TEXTS.update({  # Schutz-Code Pflicht ab dem zweiten Gerät (Oliver 08.11., legal 08.11. „Neufassung“)
    'Without a protection code you can only get back to your online backup through this device or your backup file – with the file only after 14 days.':
        'Ohne Schutz-Code kommst du nur über dieses Gerät oder deine Sicherungsdatei wieder an deine Online-Sicherung – mit der Datei erst nach 14 Tagen.',
    'Set up protection code': 'Schutz-Code einrichten',
    'Enter the protection code of your other devices. If this device had its own before, it no longer applies afterwards.':
        'Gib den Schutz-Code deiner anderen Geräte ein. Hatte dieses Gerät vorher einen eigenen, gilt der danach nicht mehr.',
    "If a request for a new {key} is running, that's still the old one until the set date.":
        'Läuft gerade ein Antrag auf einen neuen {key}, ist das bis zum Stichtag noch der alte.',
    'If you cancel here, you need a new {key} from your other device.':
        'Brichst du hier ab, brauchst du einen neuen {key} von deinem anderen Gerät.',
    'Add device': 'Gerät hinzufügen',
    'A first protection code can only be set while just this one device is linked. Sign out your other devices there (“Sign out this device”), set up the code here and add them again afterwards – they then get your data back from the online backup.':
        'Einen ersten Schutz-Code kannst du nur einrichten, solange nur dieses eine Gerät verbunden ist. Melde deine anderen Geräte dort ab („Dieses Gerät abmelden“), richte hier den Code ein und füge sie danach wieder hinzu – sie holen sich deine Daten dann aus der Online-Sicherung zurück.',
    'New: the protection code. It\'s optional. If you have one, you need it to add or remove devices – and with it you get your online backup back even if all your devices are gone.':
        'Neu: der Schutz-Code. Er ist freiwillig. Hast du einen, brauchst du ihn, um Geräte hinzuzufügen oder zu entfernen – und mit ihm holst du deine Online-Sicherung zurück, auch wenn alle Geräte weg sind.',
})

TEXTS.update({  # the device test round 11.11. (lead/ports): the code only, no sphere (SPHERE off)
    'Type this code on your other device under “Enter a code”.':
        'Tipp diesen Code auf deinem anderen Gerät unter „Code eingeben“ ein.',
    'On your other device: Your devices → “Show a code”. Type that code here.':
        'Auf deinem anderen Gerät: Deine Geräte → „Code zeigen“. Tipp den Code hier ein.',
})


TEXTS.update({  # D – a device that leaves the sync empties itself after a 30-day copy (Oliver/lead 12.11., library)
    "Restore data (until {date})": "Daten zurückholen (bis {date})",
    "Bring back the data this device had before it left the sync? Your current state is saved first. Bent°Corner restarts afterwards.":
        "Die Daten zurückholen, die dieses Gerät vor dem Verlassen des Abgleichs hatte? Dein aktueller Stand wird vorher gesichert. Bent°Corner startet danach neu.",
    "The data couldn't be restored – your current state is back.":
        "Die Daten konnten nicht zurückgeholt werden – dein aktueller Stand ist wieder da.",
    "The safety copy of your data couldn't be created – so nothing was deleted. Check the free storage space and try again.":
        "Die Sicherheitskopie deiner Daten konnte nicht angelegt werden – deshalb wurde nichts gelöscht. Prüf den freien Speicherplatz und versuch es noch einmal.",
    "You can bring the data back under Settings → Backup for 30 days.":
        "Du kannst die Daten 30 Tage lang unter Einstellungen → Sicherung zurückholen.",
})

TEXTS.update({  # bug 1 (Oliver's device test 12.11.): the code is set, only its envelope is missing
    "Your protection code is set but isn't on our server yet – until then it won't help if all your devices are gone. Try again.":
        "Dein Schutz-Code ist gesetzt, liegt aber noch nicht auf unserem Server – bis dahin hilft er nicht, wenn alle deine Geräte weg sind. Versuch es noch einmal.",
})

TEXTS.update({  # bug 1 (lead 12.11.): the envelope id of this code is taken – never said why (legal)
    "You can't use this code – please choose another one.": "Diesen Code kannst du nicht verwenden – wähl bitte einen anderen.",
    "Choose a different code": "Anderen Code wählen",
})

TEXTS.update({  # legal 12.11. (via lead), word for word: on setting up the protection code
    "Anyone who knows your protection code can restore your online backup. Don't share it, and don't use one you already use elsewhere.":
        "Wer deinen Schutz-Code kennt, kann deine Online-Sicherung zurückholen. Gib ihn niemandem und nimm keinen, den du schon woanders nutzt.",
})

TEXTS.update({  # removing right after adding (desk-geraete3 box run 12.11.)
    "Checking the device list …": "Geräteliste wird geprüft …",
})

TEXTS.update({  # without a protection code (Oliver 13.11., A2 taken back) – legal 13.11. 1f/1g, word for word
    "Without a protection code, any of your devices can remove the others or set a code for all of them. If all your devices are gone, only your backup file gets you back to your online backup.":
        "Ohne Schutz-Code kann jedes deiner Geräte die anderen entfernen oder einen Code für alle festlegen. Sind alle Geräte weg, kommst du nur noch mit deiner Sicherungsdatei an deine Online-Sicherung.",
    "This code applies to all your linked devices – from then on you need it on each of them to add or remove devices.":
        "Dieser Code gilt für alle verbundenen Geräte – zum Hinzufügen und Entfernen von Geräten brauchst du ihn ab dann auf jedem.",
    "A protection code was set up on {device}.": "Auf {device} wurde ein Schutz-Code eingerichtet.",
    "With a protection code you get your online backup back even if all your devices are broken or gone – up to 6 months (183 days) after the last sync.":
        "Mit einem Schutz-Code holst du deine Online-Sicherung zurück, auch wenn alle deine Geräte kaputt oder weg sind – bis zu 6 Monate (183 Tage) nach dem letzten Abgleich.",
})

TEXTS.update({  # Review 0.9.7, niedrige Funde (lead 10.11.)
    "This file couldn't be read. It may be damaged or come from another program.":
        "Diese Datei ließ sich nicht lesen. Vielleicht ist sie beschädigt oder stammt aus einem anderen Programm.",
    "This image is too large to be a trade ticket. Send the ticket image unchanged.":
        "Dieses Bild ist zu groß für ein Tauschticket. Schick das Ticketbild unverändert.",
})

TEXTS.update({  # Review H2-8 am PC (lead 10.11.)
    "This closing ticket doesn't match your last offer – it's waiting under Lists & Orbit → Trade offers.":
        "Dieses Abschluss-Ticket passt nicht zu deinem letzten Angebot – es liegt unter Listen & Orbit → Tauschangebote.",
})

TEXTS.update({  # leaner setup 0.9.8 (lead 13.11., library) – one sentence per step; consent texts via Gordon to legal
    "Your collection is stored here:": "Deine Sammlung wird hier gespeichert:",
    "Customise": "Anpassen",
    "Recommended": "Empfohlen",
    "OK": "OK",
    "What name should your friends see?": "Welchen Namen sollen deine Freunde sehen?",
    "Card back": "Kartenrücken",
    "Back to setup": "Zurück zur Einrichtung",
    "How far should your data travel?": "Wie weit sollen deine Daten reisen?",
    "Almost done – the data is still loading.": "Fast geschafft – die Daten laden noch.",
    # the mini game's strip in the setup (ui/scalper.py node done=/on_go=, scanner 13.11.)
    "Done – everything is downloaded.": "Fertig – alles ist geladen.",
    "Keep playing": "Weiterspielen",
    # wish card hit on the scan page + the dock's sound slider (0.9.9, scanner/wishbar.py, Oliver's texts 14.11.)
    "Wish card hit – removed from {list}": "Wunschkarte getroffen – entfernt aus {list}",
    "Wish card hit – removed from {n} lists": "Wunschkarte getroffen – entfernt aus {n} Listen",
    "Wish card hit – on {list}": "Wunschkarte getroffen – auf {list}",
    "Wish card hit – on {n} lists": "Wunschkarte getroffen – auf {n} Listen",
    "Wish card hit – removed from 1 list, on {k} more": "Wunschkarte getroffen – entfernt aus 1 Liste, auf {k} weiteren",
    "Wish card hit – removed from {r} lists, on {k} more": "Wunschkarte getroffen – entfernt aus {r} Listen, auf {k} weiteren",
    "{name} is looking for this card": "{name} sucht diese Karte",
    "{n} friends are looking for this card": "{n} Freunde suchen diese Karte",
    "Details": "Details",
    "Your wish lists": "Deine Wunschlisten",
    "stays": "bleibt",
    "Friends looking for this card": "Freunde, die diese Karte suchen",
    "Sound": "Ton",
    "Volume of the scan sounds – wheel: louder/quieter": "Lautstärke der Scan-Töne – Mausrad: lauter/leiser",
    "Scan sounds are off – click: volume": "Scan-Töne sind aus – Klick: Lautstärke",
})
TEXTS.update({  # „≈" on converted euro prices (legal 14.11.2026, word for word; library)
    "converted from the TCGplayer US price (ECB rate of {date})":
        "umgerechnet aus dem US-Preis von TCGplayer (Kurs EZB vom {date})",
    "converted from the TCGplayer US price": "umgerechnet aus dem US-Preis von TCGplayer",
    "1 card converted from dollars": "1 Karte aus Dollar umgerechnet",
    "Price in €": "Preis in €",   # a converted value is no Cardmarket price (legal 14.11., lead)
})
RULES += [(r"(\d+) cards converted from dollars", r"\1 Karten aus Dollar umgerechnet")]
TEXTS.update({  # the tab "Orbit" is now "Listen | Orbit" – two lines like "Logs | Statistik" (Oliver via Gordon/lead 14.11.2026)
    "Lists\nOrbit": "Listen\nOrbit",
    "Lists & Orbit": "Listen & Orbit",
})
RULES += [(r"(\d+) new cards", r"\1 neue Karten"), (r"about (\d+) MB", r"ca. \1 MB")]
TEXTS.update({  # Karten aktuell halten (Oliver 16./17.11.2026 über Gordon/lead)
    "New cards": "Neue Karten",
    "new sets": "neue Sets",
    "Load new sets": "Neue Sets laden",
    "Keep cards up to date automatically": "Karten automatisch aktuell halten",
    "Cards up to date": "Karten sind aktuell",
    "Cards": "Karten",
    "On: new cards and sets load by themselves in the background. Off: Bent°Corner only tells you.":
        "An: Neue Karten und Sets laden von selbst im Hintergrund. Aus: Bent°Corner sagt nur Bescheid.",
})
TEXTS.update({  # Orbit page + tab "Listen" (Oliver 30.11.2026, docs/entscheidungen/orbit-listen.md): the hints with the old
    # place „Listen & Orbit → …“ move along (legal 29.11.); „Von dir geteilt“ = the web's wording (legal 29.11. frei)
    "Shared by you": "Von dir geteilt",
    "This closing ticket doesn't match your last offer – it's waiting under Orbit → Friends → Trade offers.":
        "Dieses Abschluss-Ticket passt nicht zu deinem letzten Angebot – es liegt unter Orbit → Freunde → Tauschangebote.",
    "1 price alert triggered – Lists → Price alerts": "1 Preisalarm ausgelöst – Listen → Preisalarme",
    "Price alert set – click: change (Lists)": "Preisalarm gesetzt – Klick: ändern (Listen)",
    "Price alert for this card (Lists)": "Preisalarm für diese Karte (Listen)",
    "Opens the list's price alert under Lists → Price alerts": "Öffnet den Preisalarm der Liste unter Listen → Preisalarme",
    "Edit under Lists": "Unter Listen bearbeiten",
    "Under Orbit, tick cards with a friend and click “Offer as image …” – the image then shows up here.":
        "Unter Orbit bei einem Freund Karten anhaken und „Angebot als Bild …“ klicken – das Bild erscheint dann hier.",
    "The file your friend saved under “Lists → Export …” – or a CSV from another app. Bent°Corner recognizes a known collection and updates it; your own stays untouched.":
        "Die Datei, die dein Freund unter „Listen → Exportieren …“ gespeichert hat – oder eine CSV aus einer anderen App. Bent°Corner erkennt eine schon bekannte Sammlung wieder und aktualisiert sie, deine eigene bleibt unberührt.",
    "You set price alerts under Lists – on lists and on single cards.":
        "Preisalarme setzt du unter Listen – an Listen und einzelnen Karten.",
    "Add cards (Orbit) …": "Karten dazu (Orbit) …",
    "No friends yet – add a friend by ID under Orbit → Friends.":
        "Noch keine Freunde – füge unter Orbit → Freunde einen Freund per ID hinzu.",
})
RULES += [(r"… and (.+?) more – Lists → Wishlist\.", r"… und \1 weitere – Listen → Wunschliste."),
          (r"(.+?) price alerts triggered – Lists → Price alerts", r"\1 Preisalarme ausgelöst – Listen → Preisalarme"),
          (r"Trade offer from (.+?) received – Orbit → Friends → Trade offers",
           r"Tauschangebot von \1 erhalten – Orbit → Freunde → Tauschangebote")]
TEXTS.update({  # Geräte verbinden, Fassung A (Oliver 30.11.2026 über Gordon/lead; legal 30.11. frei, Sätze 1/2/4/5 wörtlich) – performance
    "Both devices have data – they are merged. Bent°Corner sets this device's state aside first.":
        "Beide Geräte haben Daten – sie werden zusammengeführt. Den Stand dieses Geräts legt Bent°Corner vorher beiseite.",
    "Don't merge": "Nicht zusammenführen",
    "This device: {here} · {name}: {there}": "Dieses Gerät: {here} · {name}: {there}",
    "Name and card back come from this device.": "Name und Kartenrücken kommen von diesem Gerät.",
    "This device and “{name}” both have data – they are merged. Bent°Corner sets this device's state aside first.":
        "Dieses Gerät und „{name}“ haben beide Daten – sie werden zusammengeführt. Den Stand dieses Geräts legt Bent°Corner vorher beiseite.",
    "Then nothing is merged, and this device doesn't sync.": "Dann wird nichts zusammengeführt, und dieses Gerät gleicht nicht ab.",
    "Merged.": "Zusammengeführt.",
    "No other device to hand?": "Kein anderes Gerät zur Hand?",
    "With your protection code": "Mit deinem Schutz-Code",
    "First switch on the switches above.": "Schalte zuerst die Schalter oben ein.",   # legal 04.12.
    "Without a protection code you need another of your devices or a backup file to restore.":
        "Ohne Schutz-Code brauchst du zum Wiederherstellen ein anderes deiner Geräte oder eine Sicherungsdatei.",
    "Enter on the new device:": "Auf dem neuen Gerät eingeben:",
    "Code from your other device:": "Code von deinem anderen Gerät:",
    "brings back this device's earlier state – sync then stays off here, and your other devices keep what was merged.":
        "holt den Stand dieses Geräts von vorher zurück – der Abgleich bleibt dann hier aus, auf deinen anderen Geräten bleibt das Zusammengeführte.",
})

# Weniger Text Runde 2 am PC (library 30.11.2026): legals Zeilen (29./30.11.) und scanners EN-Kurzzeilen
# (labs/_scanner/textliste-en/EN.md) – Web gleich; der volle Text von vorher steht dahinter, Wortlaut unverändert
TEXTS.update({
    "The first time": "Beim ersten Mal",
    "Not working?": "Klappt nicht?",
    "How it works": "So geht's",
    "How it's calculated": "So wird gerechnet",
    "What counts as a pack": "Was als Pack zählt",
    "Your phone films, the PC recognizes – everything stays in your network.":
        "Dein Handy filmt, der PC erkennt – alles bleibt in deinem Netz.",
    "Online lookups name only the cards or decks you look up – no identifier.":
        "Online-Abfragen nennen nur Karten oder Decks, die du nachschlägst – ohne Kennung.",
    "Searching and scanning run on your computer; card images come from the internet when you look at them.":
        "Suchen und Scannen laufen auf deinem Rechner; Kartenbilder kommen beim Anschauen aus dem Internet.",
    "Your card back is the ship.": "Deine Kartenrückseite ist das Schiff.",
    "Friends with an ID sync on their own.": "Freunde mit ID gleichen sich von selbst ab.",
    "Small enough for WhatsApp & co.": "Klein genug für WhatsApp & Co.",
    "⚠ Trade only with people you know – if you're under 18, talk to your parents first.":
        "⚠ Tausch nur mit Leuten, die du kennst – unter 18 vorher mit deinen Eltern sprechen.",
    "No trade offers yet.": "Noch keine Tauschangebote.",
    "The best candidates from your collection.": "Die besten Kandidaten aus deiner Sammlung.",
    "Lots of cards or an artist? Write to us.": "Viele Karten oder Künstler? Schreib uns.",
    "Still to confirm: send us a short note from the address people know you by.":
        "Noch bestätigen: Schreib uns kurz von der Adresse, unter der man dich kennt.",
    "Scan or import cards – then you'll see their value here.":
        "Scanne oder importiere Karten – dann siehst du hier ihren Wert.",
    "No logs yet.": "Noch keine Logs.",
    "Cards as before the trade.": "Karten wie vor dem Tausch.",
    "The trade stays booked.": "Der Tausch bleibt gebucht.",
})

# Orbit-Wahl B am PC (library 30.11.2026): legals Satz und Schalter wörtlich (30.11.), Web gleich (orbitslider.js)
TEXTS.update({
    "Keep in mind: friends see your name, your card back and the names of your lists, binders and decks – and can report them to us.":
        "Bedenke: Freunde sehen deinen Namen, deine Kartenrückseite und die Namen deiner Listen, Binder und Decks – und können sie uns melden.",
    "Understood": "Verstanden",
    "This switches on Full Orbit.": "Damit schaltest du den Ganzen Orbit ein.",
})

# Gerätenamen „Spitzname + Art“ (Oliver 30.11., lead; performance – Wörter über lead an legal)
TEXTS.update({
    'Android phone': 'Android-Handy',
    'PC': 'PC',
    'Android': 'Android',
    'iPhone': 'iPhone',
    'iPad': 'iPad',
    'ChromeOS': 'ChromeOS',
})

# Deck teilen PC (library 04.12.2026, Entwurf – vor dem Bau über lead zu legal: labs\_library\deckteilen\TEXTE.md)
TEXTS.update({
    "Share with friends": "Mit Freunden teilen",
    "Shared with friends": "Mit Freunden geteilt",
    "Search decks …": "Decks suchen …",
    "Not built": "Nicht gebaut",
    "Only your friends see it – name, format and cards. No prices, no notes.":
        "Nur deine Freunde sehen es – Name, Format und Karten. Keine Preise, keine Notizen.",
    "Shared with you": "Mit dir geteilt",
    "DECKS": "DECKS",
    "Isn't sharing a deck with you right now.": "Teilt gerade kein Deck mit dir.",
    "All cards in this deck": "Alle Karten dieses Decks",
    "1 deck": "1 Deck",
    "Shared with you – from all games": "Mit dir geteilt – aus allen Spielen",
})
RULES += [  # Deck teilen PC (library 04.12.2026, Entwurf)
    ("From\\ (.+?)\\ ·\\ view\\ only\\ –\\ values\\ with\\ your\\ prices\\ \\(≈\\)\\.", "Von \\1 · nur ansehen – Werte mit deinen Preisen (≈)."),
    ("Shared\\ by\\ (.+?)\\ ·\\ view\\ only", "Geteilt von \\1 · nur ansehen"),
    ("(\\d+)\\ decks", "\\1 Decks"),
    ("Decks\\ not\\ posted:\\ (.+)", "Decks nicht geteilt: \\1"),
    # the board_gone note, neutral (legal 04.12.; replaces „… teilt seine Listen … darum ist es …“)
    ("(.+?)\\ no\\ longer\\ shares\\ lists\\ in\\ (.+?)\\ with\\ you\\ –\\ they're\\ gone\\ on\\ your\\ side\\.",
     "\\1 teilt in \\2 keine Listen mehr mit dir – sie sind bei dir verschwunden."),
    ("(.+?)\\ no\\ longer\\ shares\\ a\\ binder\\ in\\ (.+?)\\ with\\ you\\ –\\ it's\\ gone\\ on\\ your\\ side\\.",
     "\\1 teilt einen Binder in \\2 nicht mehr mit dir – er ist bei dir verschwunden."),
    ("Switch\\ to\\ (.+?)\\ to\\ open\\ it", "Wechsle zu \\1, um es zu öffnen"),
]

# „Was ist neu?“ – Highlights von 0.9.12 (version.HIGHLIGHTS; legal 04.12. über lead) – performance
TEXTS.update({
    "Bent°Corner is now code-signed: Windows shows “Open Source Developer Oliver Schunn” as the publisher. If you see another publisher or none, don't run the file. The certificate costs money every year. If you'd like to help: coffee button under Settings → About Bent°Corner.":
        'Bent°Corner ist jetzt signiert: Windows zeigt „Open Source Developer Oliver Schunn“ als Herausgeber. Steht dort ein anderer Herausgeber oder keiner, starte die Datei nicht. Das Zertifikat kostet jedes Jahr Geld. Wer helfen mag: Kaffee-Knopf unter Einstellungen → Über Bent°Corner.',
    'A new bar at the top and Orbit as its own page – friends, trades and sharing are there now; the tab is just called “Lists”.':
        'Eine neue Leiste oben und Orbit als eigene Seite – Freunde, Tausch und Teilen sind jetzt dort; der Tab heißt nur noch „Listen“.',
    "Switching to Full Orbit now takes two switches: “I'm at least 13 …” and “Understood” under the note on what friends see.":
        'In den Ganzen Orbit geht es jetzt mit zwei Schaltern: „Ich bin mindestens 13 …“ und „Verstanden“ unter dem Hinweis, was Freunde sehen.',
    'Less text: most explanations are one line now, the rest is behind “More about it ›”. Setup starts with “New here” or “I already have Bent°Corner”.':
        'Weniger Text: Die meisten Erklärungen sind jetzt eine Zeile, der Rest steht hinter „Mehr dazu ›“. Die Einrichtung beginnt mit „Neu hier“ oder „Ich habe Bent°Corner schon“.',
    'New sets: the download circle tells you when there are new cards, with their size – load them with “Load new sets”, or switch on “Keep cards up to date automatically”. Under “Your devices” each device shows its system and kind, e.g. “Windows 11 · PC”.':
        'Neue Sets: Der Download-Kreis zeigt dir, wenn es neue Karten gibt, mit ihrer Größe – lade sie mit „Neue Sets laden“ oder schalte „Karten automatisch aktuell halten“ ein. Unter „Deine Geräte“ zeigt jedes Gerät sein System und seine Art, z. B. „Windows 11 · PC“.',
    'Signed by us – and a new Orbit page':
        'Von uns signiert – und eine eigene Orbit-Seite',
})

# the one-time 13+ window for users from before (legal 04.12., way (a); lead: the link)
TEXTS.update({
    "We can't check your age. This window appears only once; afterwards the question is under Settings → Friends & privacy. If you are younger or your parents don't agree, please switch Full Orbit off there. Your answer stays on your device.":
        "Wir können dein Alter nicht prüfen. Dieses Fenster kommt nur einmal; die Frage steht danach unter Einstellungen → Freunde & Privatsphäre. Bist du jünger oder sind deine Eltern nicht einverstanden, schalte den Ganzen Orbit dort bitte aus. Die Antwort bleibt auf deinem Gerät.",
    "Switch Full Orbit off ›": "Ganzen Orbit ausschalten ›",
})

# „Was ist neu?“ – highlights of 0.9.14 (version.HIGHLIGHTS; legal 08.12. via lead) – performance
TEXTS.update({
    'Decks: delete several at once – select them, then “Delete”. Account and devices: “Show” and “Copy” for your account key, “Rename” for each device.':
        'Decks: mehrere auf einmal löschen – auswählen, dann „Löschen“. Konto und Geräte: „Zeigen“ und „Kopieren“ für deinen Konto-Schlüssel, „Umbenennen“ für jedes Gerät.',
    'New: switch to another account – in Settings → Account and devices. A copy stays on the device for 30 days.':   # legal 12.12. via lead, verbatim
        'Neu: In ein anderes Konto wechseln – unter Einstellungen → Konto und Geräte. Eine Kopie bleibt 30 Tage auf dem Gerät.',
    'Fixed: deleting a deck from the ⋯ menu could close the app.':
        'Fehler behoben: Ein Deck über das ⋯-Menü zu löschen, konnte die App schließen.',
    "New: your account. Create it under Settings → Account and devices and you get an account key. The page with your account key stays until you click “I've noted it”. On a new device, pick “I have an account” in the setup and enter your account key.":
        'Neu: dein Konto. Unter Einstellungen → Konto und Geräte legst du es an und bekommst einen Konto-Schlüssel. Die Seite mit deinem Konto-Schlüssel bleibt, bis du „Ich habe ihn notiert“ klickst. Auf einem neuen Gerät in der Einrichtung „Ich habe ein Konto“ wählen und den Konto-Schlüssel eingeben.',
    'The code is now called account key. One account key for everything: it adds devices and brings your online backup back. The pairing code is gone. If you already had a code, you get a new account key once after the update. The old one then stops working. A note shows you the new one.':
        'Der Code heißt jetzt Konto-Schlüssel. Ein Konto-Schlüssel für alles: Er fügt Geräte hinzu und holt deine Online-Sicherung zurück. Der Koppel-Code entfällt. Hattest du schon einen Code, bekommst du nach dem Update einmal einen neuen Konto-Schlüssel. Der alte gilt dann nicht mehr. Ein Hinweis zeigt dir den neuen.',
    'Fixed: when you remove or block friends, their app now deletes your shared lists, binders and decks – and, once it is up to date, your name and card back too. On PC these used to stay with them. This does not apply retroactively to earlier removals.':
        'Fehler behoben: Entfernst oder blockierst du Freunde, löscht ihre App jetzt deine geteilten Listen, Binder und Decks – und, sobald sie aktuell ist, auch deinen Namen und Kartenrücken. Am PC blieb das bisher bei ihnen stehen. Für früheres Entfernen gilt das nicht nachträglich.',
    'Fixed: “Delete everything, online too” removed your data from the server at once – but your friends kept your name, your card back and their copy of shared lists, binders and decks (since November, PC and web). Their app now deletes these as soon as it is up to date and opened online again – also for earlier deletions.':
        'Fehler behoben: „Alles löschen, auch online“ hat deine Daten am Server sofort gelöscht – bei deinen Freunden blieben aber dein Name, dein Kartenrücken und die Kopie geteilter Listen, Binder und Decks stehen (seit November, PC und Web). Jetzt löscht die App deiner Freunde das, sobald sie aktuell ist und wieder online geöffnet wird – auch für frühere Löschungen.',
})

# „Was ist neu?“ – highlights of 0.9.13 (version.HIGHLIGHTS; legal 04.12. via lead) – performance
TEXTS.update({
    'Share decks with friends: tap the chip next to the deck name.':
        'Decks mit Freunden teilen: ein Tipp auf den Chip neben dem Decknamen.',
    "Linking devices is easier: one box “Add device” for both directions. If both devices have data, you can merge them – this device's state is set aside first and can be brought back. “Your devices” is now in the profile menu.":
        'Geräte verbinden ist einfacher: ein Kasten „Gerät hinzufügen“ für beide Richtungen. Haben beide Geräte Daten, kannst du sie zusammenführen – der Stand dieses Geräts wird vorher beiseitegelegt und lässt sich zurückholen. „Deine Geräte“ steht jetzt im Profil-Menü.',
    '“Play” is now “Playtest”, a sub-tab of Decks – like Logs | Stats.':
        '„Spielen“ heißt jetzt „Playtest“ und ist ein Unter-Tab von Decks – wie Logs | Statistik.',
    'The light look: texts in the deck info are easy to read again. New users start with the card back “Starry night”.':
        'Helles Aussehen: Texte in den Deck-Infos sind wieder gut lesbar. Neue Nutzer starten mit dem Kartenrücken „Sternennacht“.',
    'About Bent°Corner: a new paragraph on why Bent°Corner is free and is meant to stay free, and which costs come up anyway – with “Buy me a coffee”.':
        'Über Bent°Corner: ein neuer Absatz, warum Bent°Corner kostenlos ist und es bleiben soll und welche Kosten trotzdem anfallen – mit „Kaffee ausgeben“.',
    # Import als Booster (Oliver 05.12.)
    'Origin': 'Herkunft',
    'Number of boosters': 'Anzahl Booster',
    'optional': 'optional',
    'Coming later': 'Kommt später',
    'Edit cards': 'Karten bearbeiten',
    'Throw the changes away': 'Änderungen verwerfen',
    'Share decks with friends – and easier device linking':
        'Decks mit Freunden teilen – und Geräte einfacher verbinden',
})

# Koppeln neu – Account (library 08.12.2026)
TEXTS.update({
    '{Acc}': '{Acc}',
    'account': 'Konto',
    'Account': 'Konto',
    'Account and devices': 'Konto und Geräte',
    'Your {key} and your devices': 'Dein {key} und deine Geräte',
    'Your collection on all your devices – no name, no mail, no password.': 'Deine Sammlung auf all deinen Geräten – ohne Name, ohne Mail, ohne Passwort.',
    'Without your {key} and without a device nobody gets to your backup – not even us.': 'Ohne deinen {key} und ohne Gerät kommt niemand an deine Sicherung – auch wir nicht.',
    'account key': 'Konto-Schlüssel',
    '{Key}': '{Key}',   # a field named only by the account key (backupui.GUARD_FIELD)
    'Create {acc}': '{Acc} anlegen',
    'Your {key}': 'Dein {key}',
    'Copied': 'Kopiert',
    'Click to show': 'Zum Zeigen klicken',
    'Keep this {key} outside this device – on paper or in a password manager.': 'Bewahre den {key} außerhalb dieses Geräts auf – auf Papier oder im Passwort-Manager.',
    'If no device is left, only this {key} gets your online backup back.': 'Ist kein Gerät mehr da, holt nur dieser {key} deine Online-Sicherung zurück.',
    "We don't know it and can't send it to you.": 'Wir kennen ihn nicht und können ihn dir nicht schicken.',
    "I've noted it": 'Ich habe ihn notiert',
    'Without access we delete the data after 6 months (183 days).': 'Ohne Zugriff löschen wir die Daten nach 6 Monaten (183 Tagen).',   # legal 08.12.
    'Create an account': 'Konto anlegen',   # legal/lead 08.12. (A2): the switch in the first start
    'A copy stays on this device for 30 days – without your {key}.': 'Eine Kopie bleibt 30 Tage auf diesem Gerät – ohne deinen {key}.',
    'Bent°Corner offers several ways to back up. You find them under Settings › Backup.': 'Bent°Corner bietet mehrere Wege zum Sichern. Du findest sie unter Einstellungen › Sicherung.',
    'New {key}': 'Neuer {key}',
    'The old {key} stops working at once.': 'Der alte {key} gilt dann sofort nicht mehr.',
    'This is your new {key}. The old one no longer works.': 'Das ist dein neuer {key}. Der alte gilt nicht mehr.',
    'New {key} (formerly: code).': 'Neuer {key} (bisher: Code).',
    'The old one no longer works – not in a password manager either.': 'Der alte gilt ab jetzt nicht mehr – auch nicht im Passwort-Manager.',
    'View {key}': '{Key} ansehen',
    'Got it': 'Verstanden',
    'Keep your {key} on this device': '{Key} auf diesem Gerät hinterlegen',
    'Type it in once.': 'Tipp ihn einmal ein.',
    'Then you can see it here.': 'Dann siehst du ihn hier.',
    'Forgot it? Make a new {key}.': 'Vergessen? Mach einen neuen {key}.',
    'Your online backup has no {key} yet.': 'Deine Online-Sicherung hat noch keinen {key}.',
    'Without an {key}, nobody can get it back.': 'Ohne {key} kann sie niemand zurückholen.',
    'Make an {key}': '{Key} anlegen',
    'Your new {key} is on {name}.': 'Dein neuer {key} liegt auf {name}.',
    'Read it there and type it in here – or make a new one.': 'Dort ablesen und hier eintippen – oder einen neuen machen.',
    'syncs': 'gleicht ab',
    'Sync starts by itself as soon as a second device signs in.': 'Der Abgleich startet von selbst, sobald sich ein zweites Gerät anmeldet.',
    'Remove {name}?': '{name} entfernen?',
    'Its data there is deleted when it is online again.': 'Die Daten dort werden gelöscht, wenn es wieder online ist.',
    '{name} is removed.': '{name} ist entfernt.',
    'Delete {acc} online': '{Acc} online löschen',
    'Delete your {acc} online?': 'Dein {Acc} online löschen?',
    'Sync ends.': 'Der Abgleich endet.',
    'Your other devices ask: empty them or keep the data.': 'Deine anderen Geräte fragen: leeren oder Daten behalten.',
    "Your other devices are emptied as soon as they're online. A copy stays there for 30 days.":
        'Deine anderen Geräte werden geleert, sobald sie online sind. Dort bleibt 30 Tage eine Kopie.',
    'Your data here was deleted.': 'Deine Daten hier sind gelöscht.',
    'You can create a new {acc} again from {time}.': 'Neues {Acc} wieder möglich ab {time}.',
    'A copy stays here for 30 days – in Settings › Backup.': 'Eine Kopie bleibt 30 Tage hier – unter Einstellungen › Sicherung.',
    'The server deletes your data at once.': 'Der Server löscht deine Daten sofort.',
    'Its backup copies are gone after 4 weeks at the latest.': 'Seine Sicherungskopien sind nach spätestens 4 Wochen weg.',
    'Your friends no longer see what you share.': 'Freunde sehen nicht mehr, was du teilst.',
    'This device keeps everything.': 'Dieses Gerät behält alles.',
    'Delete {acc}': '{Acc} löschen',
    '{Acc} deleted. This device keeps everything.': '{Acc} gelöscht. Dieses Gerät behält alles.',
    'No connection. Nothing changed. Try again in a moment.': 'Keine Verbindung. Nichts geändert. Gleich noch mal versuchen.',
    'This device was removed.': 'Dieses Gerät wurde entfernt.',
    'Was that you?': 'Warst du das?',
    'Make a device code': 'Koppel-Code erzeugen',
    'Show code': 'Anzeigen',
    'Your online backup stays. Without access it is deleted after 6 months (183 days).': 'Deine Online-Sicherung bleibt. Ohne Zugriff wird sie nach 6 Monaten (183 Tagen) gelöscht.',
    'To delete it: Settings → Account and devices.': 'Löschen: Einstellungen → Konto und Geräte.',
    "Enter this code only on your own devices – don't show or send it to anyone. It works for 5 minutes and only once.": 'Gib diesen Code nur auf deinen eigenen Geräten ein – zeig oder schick ihn niemandem. Er gilt 5 Minuten und nur einmal.',
    'Go to {acc} ›': 'Zum {Acc} ›',
    'Your online backup is part of your {acc}.': 'Deine Online-Sicherung gehört zu deinem {Acc}.',
    "Yes, that's right": 'Ja, stimmt',
    "No, that's not right": 'Nein, stimmt nicht',
    'This device starts fresh.': 'Dieses Gerät startet neu.',
    'Your data here is deleted.': 'Deine Daten hier werden gelöscht.',
    'Enter your {key} to sign in again.': 'Gib deinen {key} ein, um dich wieder anzumelden.',
    'Your {acc} was deleted on {name}.': 'Dein {Acc} wurde auf {name} gelöscht.',
    'Your {acc} was deleted on another device.': 'Dein {Acc} wurde auf einem anderen Gerät gelöscht.',
    'No other device is signed in. Nothing changed. To end it, delete the {acc} online.': 'Kein anderes Gerät ist angemeldet. Nichts geändert. Zum Beenden: {Acc} online löschen.',
    'Empty this device?': 'Dieses Gerät leeren?',
    'All Bent°Corner data on this device is deleted.': 'Alle Bent°Corner-Daten auf diesem Gerät werden gelöscht.',
    'Empty': 'Leeren',
    'Keep it here (unlinked)': 'Hier behalten (getrennt)',
    'Sign in': 'Anmelden',
    "That {key} doesn't fit.": 'Dieser {key} passt nicht.',
    'Signing in …': 'Anmelden …',
    # switching into another account (Oliver 10.12., legal 10.12. word for word)
    'Sign in with another {key}': 'Mit anderem {key} anmelden',
    "This device switches to the other account. Your previous account is deleted online completely – your friends there too. This can't be undone.": 'Dieses Gerät wechselt in das andere Konto. Dein bisheriges Konto wird dabei online ganz gelöscht – auch deine Freunde dort. Das lässt sich nicht zurückholen.',
    'This device switches to the other account. Your previous one stays for your other devices.': 'Dieses Gerät wechselt in das andere Konto. Dein bisheriges bleibt für deine anderen Geräte.',
    'Merge and sign in': 'Zusammenführen und anmelden',
    'Only the other account': 'Nur das andere Konto',
    "Merge: collection, lists, decks, binders and alerts come along – friends, trades and profile don't. All devices in the other account get them.": 'Zusammenführen: Sammlung, Listen, Decks, Binder und Alarme kommen mit – Freunde, Tausche und Profil nicht. Alle Geräte im anderen Konto bekommen sie.',
    'Only the other account: this device is emptied.': 'Nur das andere Konto: Dieses Gerät wird geleert.',
    'A copy stays on this device for 30 days.': 'Eine Kopie bleibt 30 Tage auf diesem Gerät.',
    'That is already your account.': 'Das ist schon dein Konto.',
    'No connection. Nothing deleted, no switch.': 'Keine Verbindung. Nichts gelöscht, kein Wechsel.',
    'Switching …': 'Wechseln …',
    'Creating your {acc} …': 'Dein {Acc} wird angelegt …',
    '15 January 2027': '15. Januar 2027',
    'Other ways': 'Andere Wege',
    'First time with Bent°Corner': 'Zum ersten Mal Bent°Corner',
    'I have an account': 'Ich habe ein Konto',
    # 0.9.14 way B (legal 12.12.2026, word for word): the view „Full Orbit“ that „Create“ / „I have an account“ lead to
    'An account needs Full Orbit.': 'Ein Konto gibt es nur im Ganzen Orbit.',
    'Full Orbit includes syncing your devices and the online backup.': 'Zum Ganzen Orbit gehören der Abgleich deiner Geräte und die Online-Sicherung.',
    'Full Orbit is on.': 'Ganzer Orbit ist an.',
    'Back to the account': 'Zurück zum Konto',
    'I have an account ›': 'Ich habe ein Konto ›',
    'Moving to another device': 'Umziehen auf ein anderes Gerät',
    'At most once per hour.': 'Höchstens einmal je Stunde.',
    'Possible again from {time}.': 'Wieder möglich ab {time}.',
    'New {key} comes at {time}. Until then the old one is valid.': 'Neuer {key} kommt um {time}. Bis dahin gilt der alte.',
    'Your {key} is new now. The old one no longer works.': 'Dein {key} ist jetzt neu. Der alte gilt nicht mehr.',
    "New device: {name}. Don't know it? Remove it with ✕.": 'Neues Gerät: {name}. Kennst du es nicht? Entferne es mit ✕.',
    'New {key} from {name} – the old one no longer works.': 'Neuer {key} von {name} – der alte gilt nicht mehr.',
    'New {key} – the old one no longer works.': 'Neuer {key} – der alte gilt nicht mehr.',
    'Enter the {key} from one of your devices.': 'Gib den {key} von einem deiner Geräte ein.',
    'With your {key} you get your backup back or sign in more devices.': 'Mit deinem {key} holst du deine Sicherung zurück oder meldest weitere Geräte an.',
    'On the new device, pick “I have an account” and enter your {key}.': 'Wähle auf dem neuen Gerät „Ich habe ein Konto“ und gib deinen {key} ein.',
    "Then your data is back, including your ID and your friends. Settings and photos don't come along.": 'Dann sind deine Daten wieder da, auch deine ID und deine Freunde. Einstellungen und Fotos kommen nicht mit.',
    'If you give the old device away: sign it out first.': 'Gibst du das alte Gerät weg: melde es vorher ab.',
    "Whoever has a backup can read your collection – your online backup too – and act as you. Don't pass backups on.": 'Wer eine Sicherung hat, kann deine Sammlung lesen – auch deine Online-Sicherung – und als du auftreten. Gib Sicherungen nicht weiter.',
    'Without an account: restore a backup there (Settings → Backup).': 'Ohne Konto: Spiel dort eine Sicherung ein (Einstellungen → Sicherung).',
    "Never use the same backup on two devices at the same time: both would have the same ID and overwrite each other's shared lists.": 'Nutze dieselbe Sicherung nie auf zwei Geräten gleichzeitig: Beide hätten dieselbe ID und würden sich die geteilten Listen gegenseitig überschreiben.',
    # Moving (Oliver 10.12., legal 10.12.)
    'If you have an {acc}: sign in on the new device with your {key} – your devices then sync.':
        'Hast du ein {Acc}: Melde dich am neuen Gerät mit deinem {Key} an – deine Geräte gleichen sich dann ab.',
    "Without an {acc}: export a <a href='bc:backup'>backup</a> and restore it on the new device.":
        "Ohne {Acc}: Exportiere eine <a href='bc:backup'>Sicherung</a> und stelle sie am neuen Gerät wieder her.",
    'Use a backup on one device at a time – otherwise shared lists can overwrite each other.':
        'Nutze eine Sicherung immer nur auf einem Gerät gleichzeitig – sonst können sich geteilte Listen gegenseitig überschreiben.',
    'Never open a data folder in a cloud folder on two PCs at the same time.':
        'Datenordner im Cloud-Ordner nie auf zwei PCs gleichzeitig öffnen.',
    'If your data folder is in a cloud folder you can use it on two PCs – but only one at a time, never open on both at once.': 'Liegt dein Datenordner in einem Cloud-Ordner, kannst du ihn auf zwei PCs nutzen – aber nur abwechselnd, nie auf beiden gleichzeitig geöffnet.',
})

# „Code“ instead of „Schutz-Code“ (lead 08.12.)
TEXTS.update({
    'No other device is signed in. Keep the online backup (e.g. for a new device with your {key}) or delete it?': 'Kein anderes Gerät ist angemeldet. Willst du die Online-Sicherung behalten (z. B. für ein neues Gerät mit deinem {key}) oder löschen?',
    'Only couple with your own devices. The new device sees your whole online backup and your friends, can share in your name and – without a code – remove your other devices, delete the online backup or delete everything.': 'Nur mit deinen eigenen Geräten koppeln. Das neue Gerät sieht deine ganze Online-Sicherung und deine Freunde, kann in deinem Namen teilen und – ohne Code – deine anderen Geräte entfernen, die Online-Sicherung löschen oder alles löschen.',
    "With your {key} you sign this device in; your other devices stay. Then check the list of your devices: if you don't recognise one, remove it with ✕ – your ID, your friends and your online backup stay with you.": 'Mit deinem {key} meldest du dieses Gerät an; deine anderen Geräte bleiben. Schau danach in die Liste deiner Geräte: Kennst du eins nicht, entferne es mit ✕ – deine ID, deine Freunde und deine Online-Sicherung bleiben bei dir.',
    "Your ID is already used on other devices. If they're yours, sign this device in with your {key}.": 'Deine ID wird schon auf anderen Geräten genutzt. Sind es deine, melde dieses Gerät mit deinem {key} an.',
    'No other device is signed in and you have no {key} – the online backup will be deleted.': 'Kein anderes Gerät ist angemeldet und du hast keinen {key} – die Online-Sicherung wird dabei gelöscht.',
    'An {key} was set up on {device}.': 'Auf {device} wurde ein {key} eingerichtet.',
    'Enter the {key} of your other devices. If this device had its own before, it no longer applies afterwards.': 'Gib den {key} deiner anderen Geräte ein. Hatte dieses Gerät vorher einen eigenen, gilt der danach nicht mehr.',
    'From now on, the {key} of {device} applies to all devices.': 'Ab jetzt gilt der {key} von {device} für alle Geräte.',
    'From now on, the {key} of your other device applies to all devices.': 'Ab jetzt gilt der {key} deines anderen Geräts für alle Geräte.',
    'Continue without {acc}': 'Ohne {Acc} weiter',
    'Set up {key}': '{Key} einrichten',
    'With an {key} you get your online backup back even if all your devices are broken or gone – up to 6 months (183 days) after the last sync.': 'Mit einem {Key} holst du deine Online-Sicherung zurück, auch wenn alle deine Geräte kaputt oder weg sind – bis zu 6 Monate (183 Tage) nach dem letzten Abgleich.',
    "That {key} isn't right.": 'Der {key} stimmt nicht.',
    'Decline (with {key})': 'Ablehnen (mit {key})',
    'Set up code': 'Code einrichten',
    'Set up a code? Then no device can remove other devices, delete the online backup or delete everything without it. Write it down – if you lose it, a replacement takes 14 days.': 'Code einrichten? Dann kann kein Gerät ohne diesen Code andere Geräte entfernen, die Online-Sicherung löschen oder alles löschen. Schreib ihn auf – geht er verloren, dauert ein Ersatz 14 Tage.',
    'Change {key}': '{Key} ändern',
    "Your code is set but isn't on our server yet – until then it won't help if all your devices are gone. Try again.": 'Dein Code ist gesetzt, liegt aber noch nicht auf unserem Server – bis dahin hilft er nicht, wenn alle deine Geräte weg sind. Versuch es noch einmal.',
    "This is your new {key} – write it down or keep it in a password manager; we can't send it to you. It won't work for the next 14 days: during that time all your devices show the request, and it can be declined with the old {key}.": 'Das ist dein neuer {key} – schreib ihn auf oder bewahre ihn in einem Passwort-Manager auf; wir können ihn dir nicht schicken. 14 Tage lang gilt er noch nicht: In der Zeit zeigen alle deine Geräte den Antrag, und mit dem alten {key} kann man ihn ablehnen.',
    'From now on only the new {key} works – also for restoring your online backup. You can throw away the old one.': 'Ab jetzt gilt nur der neue {key} – auch zum Zurückholen deiner Online-Sicherung. Den alten kannst du wegwerfen.',
    'A first code can only be set while just this one device is linked. Sign out your other devices there (“Sign out this device”), set up the code here and add them again afterwards – they then get your data back from the online backup.': 'Einen ersten Code kannst du nur einrichten, solange nur dieses eine Gerät verbunden ist. Melde deine anderen Geräte dort ab („Dieses Gerät abmelden“), richte hier den Code ein und füge sie danach wieder hinzu – sie holen sich deine Daten dann aus der Online-Sicherung zurück.',
    "One of your devices wants a new {key} – because the old one is lost? If that isn't you, decline with your {key} and then remove the unknown device with ✕ in the list of your devices. Otherwise the new {key} applies from {date}.": 'Eines deiner Geräte möchte einen neuen {key} – weil der alte verloren ist? Kommt das nicht von dir, lehne mit deinem {key} ab und entferne danach das fremde Gerät mit ✕ in der Liste deiner Geräte. Sonst gilt der neue {key} ab {date}.',
    'Request a new {key}': 'Neuen {key} beantragen',
    'An {key} is set.': 'Ein {key} ist gesetzt.',
    "The {key} protects your online backup and your devices (removing, deleting). It doesn't apply to backup files – treat every backup file like a key.": 'Der {key} schützt deine Online-Sicherung und deine Geräte (Entfernen, Löschen). Für Sicherungsdateien gilt er nicht – behandle jede Sicherungsdatei wie einen Schlüssel.',
    "Anyone who knows your code can restore your online backup. Don't share it, and don't use one you already use elsewhere.": 'Wer deinen Code kennt, kann deine Online-Sicherung zurückholen. Gib ihn niemandem und nimm keinen, den du schon woanders nutzt.',
    'You need your {key} for this.': 'Dafür brauchst du deinen {key}.',
    'Without a code you can only get back to your online backup through this device or your backup file – with the file only after 14 days.': 'Ohne Code kommst du nur über dieses Gerät oder deine Sicherungsdatei wieder an deine Online-Sicherung – mit der Datei erst nach 14 Tagen.',
    'Without a code, any of your devices can remove the others or set a code for all of them. If all your devices are gone, only your backup file gets you back to your online backup.': 'Ohne Code kann jedes deiner Geräte die anderen entfernen oder einen Code für alle festlegen. Sind alle Geräte weg, kommst du nur noch mit deiner Sicherungsdatei an deine Online-Sicherung.',
    'Code not changed – that is already your code.': 'Code nicht geändert – das ist schon dein Code.',
    'First your current {key}:': 'Zuerst dein bisheriger {key}:',
    'Request made. If nobody declines with the old {key}, your new {key} applies on {date}.': 'Antrag gestellt. Lehnt niemand mit dem alten {key} ab, gilt am {date} dein neuer {key}.',
    "If this is your last device, your online backup stays on our server for up to 6 months (183 days) and is then deleted – without an {key} you can't get to it in that time. If you don't want that, choose “Delete everything, online too”.": 'Ist das dein letztes Gerät, bleibt deine Online-Sicherung noch bis zu 6 Monate (183 Tage) auf unserem Server und wird dann gelöscht – ohne {key} kommst du in der Zeit nicht mehr an sie. Willst du das nicht, nimm „Alles löschen, auch online“.',
    'Not backed up online': 'Nicht online gesichert',
    "You don't have an {acc} yet.": 'Du hast noch kein {Acc}.',
    'Backed up online': 'Online gesichert',
    'Online backup without an {key}': 'Online-Sicherung ohne {key}',
    'Online backup is on': 'Online-Sicherung ist an',
    'Last synced: {when}': 'Zuletzt abgeglichen: {when}',
    'Nothing uploaded yet.': 'Noch nichts hochgeladen.',
    'Sync is paused.': 'Abgleich pausiert.',
    'Sync between your devices needs an {acc}.': 'Abgleich zwischen deinen Geräten geht nur mit {Acc}.',
    'Offline backups work without one.': 'Offline-Sicherungen gehen auch ohne.',
    'This version has no account and no online backup.': 'In dieser Fassung gibt es kein Konto und keine Online-Sicherung.',
    'Offline backups work as usual.': 'Offline-Sicherungen gehen wie gewohnt.',
    'No place chosen yet – nothing is backed up automatically.': 'Noch kein Ziel gewählt – es wird nichts automatisch gesichert.',
    'none yet': 'noch keine',
    'With an {acc} you get an {key}.': 'Mit {Acc} bekommst du einen {key}.',
    'It opens your online backup.': 'Er öffnet deine Online-Sicherung.',
    "This device isn't in your device list yet. Nothing changed.": 'Dieses Gerät steht noch nicht in deiner Geräteliste. Nichts geändert.',
    "That didn't work. Nothing changed. Try again later.": 'Hat nicht geklappt. Nichts geändert. Später noch mal versuchen.',
    'That may not have worked. Check again in a moment.': 'Unklar, ob es geklappt hat. Schau gleich noch mal nach.',
})
