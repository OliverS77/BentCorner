// Service worker of the web scanner: the shell (page, styles, fonts, icons) and the large files (model, index, card
// data, ORT) are kept on the phone – then it works offline. Large files are versioned by their URL (?v=… or a version
// folder, scanner.js decides): a new version replaces the old entries of the same file. Scope = this folder (./).
const SHELL = "bc-scan-shell-v95";   // v95 = Web-Paket 0.9.14.146 (Fehlende Karten aus alten Tauschs nachtragen, Preisquelle beim Tauschen, SCAN° achtet auf gewählte Sets), v94 = Web-Paket 0.9.14.143 (Tausch buchen und Ticket teilen warten auf die Kartendaten, ein Tausch wird ganz gebucht oder gar nicht), v93 = Web-Paket 0.9.14.136 (Im Kern lädt die Web-App jetzt wirklich keine Preisliste mehr, Sicherungen werden beim Laden strenger geprüft), v92 = Web-Paket 0.9.14.135 (Kern lädt keine Preisliste mehr: das Aufräumen beim Scan-Start fragt im Orbit Kern die Preisliste nicht ab), v91 = Web-Paket 0.9.14.130 (Bibliothek teilen am Anfang an für neue Nutzer, Preisverlauf auf der Kartenseite ab Nah mit einer Set-Datei beim Öffnen, Quellen-Schalter prices_off und sources_off, Abmelden wartet auf den Abgleich, Zeile mit Neu laden bei Modul-Fehler), v90 = Web-Paket 0.9.14.124 (Alters-Satz bei Geräten, Teilen pro Freund (z8) mit Preis-Satz beim Tausch, Preisalarme in Listen, Binder-Hinweis auf Orbit, öffentliches Bau-Skript, Tests ohne private Dateien), v89 = Web-Paket 0.9.14.117 (Web-Code offen: Quellcode-Link auf web-v0.9.14.117 (SOURCE_URL), pausiertes Spiel ganz raus, Testdaten ohne fremde Texte, Lade-Karte überall, 410 schaltet ein Spiel ab), v87 = Web-Paket 0.9.14.111 (Fix-Paket = web-all 1627c5ed: die Kartenseite lädt nach kaltem Neuladen wieder (pages/card.js wartet auf die Kartendaten statt „Karte nicht gefunden“); L4b-Rest nachgestellt, schon mit v86 behoben), v86 = Web-Paket 0.9.14.110 (Fix-Paket statt Paket 8 = web-all d31b9553 ohne Kartenseite: L4b – Löschen zählt erst, wenn es durch ist, Zeile „anderer Tab offen“, das Leeren nach „woanders gelöscht“ wird nach einem Neuladen beim nächsten Start fertig; der Start hängt nie mehr an der Kopie-Datenbank; Bibliothek im Raster lädt die Bilder abgeglichener Karten; v85 war Paket 8 = 0.9.14.105, nie live), v84 = Web-Paket 0.9.14.101 (Paket 7 = web-all e33c0db6 + web-gone-noname 0eaad6c7: öffentliche Beta unter /webapp – echte Versionsnummer, Beta-Zeile, Rückmeldung per Mail, eigener Web-Schalter, Home-Bildschirm-Seite, nichts an die Box ohne Ganzen Orbit + Alter, kein leerer Name in „Deine Geräte“), v83 = Web-Paket 0.9.14 (Paket 6 = web-all 072f64af: Anmelden erreicht die Box nie ohne Ganzen Orbit + Alter, Enter achtet den gesperrten Knopf, Gerät hinzufügen nur mit Ganzem Orbit + Alter, Schalter der Einrichtung gehen beim Zurück aus; v82 war Paket 5, nie live), v82 = Web-Paket 0.9.14 (Paket 5 = web-all eca6f95a: ein Konto-Schlüssel statt Code, Konto wechseln, Konto online löschen leert die anderen Geräte, mehrere Decks löschen, Einstellungen als Liste, Konto nur im Ganzen Orbit mit Altersantwort; v81 war Paket 4, nie live), v81 = Web-Paket 0.9.13.123 (Paket 4 = web-all 1cbd6715 + Deckpreis-Fix + Code-Seite: Konto anlegen (Koppeln neu), Code statt Schutz-Code, Deck teilen per Chip, DEV-Runde 08.12., Code-Seite nach legal 09.12., Deckpreis in der Übersicht), v80 = Web-Paket 0.9.12.109 (Paket 3 = web-all f3136eb0, lead 04.12.: Deck teilen mit Freunden (Briefkasten-Platz „decks“, Kopie beim Freund, Melden nennt Decks); Sicherungsdatei ohne Inhalte von Freunden; Geräte verbinden A (ein Kasten „Gerät hinzufügen“); Spenden-Absatz unter Über Bent°Corner; Briefkasten Weg A (dev_id/sig_dev, nur mit eingetragenem Gerät); „Decks | Playtest“; Strich unter einzelner 6/9 bei Lebenspunkten; Sternennacht als Rücken für neue Nutzer; Ganzen Orbit verlassen löscht Geteiltes am Server, Altfälle beim Start nachgeholt; Freund entfernen/blockieren nimmt Geteiltes zurück; einmal neue Schlüssel für alles Geteilte), v79 = Web-Paket 0.9.11.165 (Paket 2 = web-all a2c078f1, lead 30.11.: Melden im Web unter Orbit → Freunde („Gleich blockieren“ wirkt auch, wenn das Senden scheitert); Karten aktuell halten – Schalter „Karten automatisch aktuell halten“, Kasten „Neue Karten“ in Einstellungen → Daten, bei Datensparen/Mobilfunk lädt es große Updates (über 20 MB) erst auf Tippen; strenge Prüfung der Kartendaten-Dateien vor dem Laden; Gerätenamen „Spitzname + Art“; Hinweis „Neue Listen von …“; neutrale Sprache; Test-Werkzeuge warten auf Zustände; auf rel-036), v78 = Web-Paket 0.9.11.161 (= 157 + Orbit-Fix: schon im Ganzen Orbit ohne Altersantwort fragt das Profil wieder – legals Satz + 13+, speichert nur das Ja; im Ganzen Orbit mit Ja steht legals Satz grau unter den Kacheln; 157 nie live; auf rel-036), v77 = Web-Paket 0.9.11.157 (gebündelt, Gordon 30.11.: Weniger Text Runde 2 wie 153; Orbit-Wahl am Handy Variante B – Stufen als Kacheln, zwei Schalter 13+ und „Verstanden“ zu legals Satz, nie vorbelegt, Profil und Setup gleich; die Altersantwort bleibt auf dem Gerät, nicht in Sicherungsdateien; „Karten scannen“ bei leeren Logs in normaler Höhe; Profil-Seite heißt „Profil“; SCAN° wie 150; 153 nie live; auf rel-036), v76 = Web-Paket 0.9.11.153 (Weniger Text Runde 2, lead 30.11., legal 29./30.11.: kurze Zeile, der volle Text von vorher am Ort hinter „Mehr dazu ›“ bzw. ⓘ – Einstellungen Datenweg/Minispiel/Shop/Zustand/Kartensprache/Seltenheitsfarben, Sammlung teilen, Import, leere Tauschangebote, Deck-Vergleich, Brauen, Startchancen, Pack-Typen, leere Sammlungs-Statistik, Tauschlog in den Papierkorb; auf rel-036 3b33b16c), v75 = Web-Paket 0.9.11.152 (Oberfläche Live-Runde mit Oliver 29./30.11.: Orbit als eigene Seite über die Taste oben rechts mit den Reitern Freunde · Von dir geteilt; Listen öffnen auf Kästen, der graue Preisalarme-Kasten per Schalter ALERTS_BOX aus; Decks-Ordner als Zeilen mit eigener Seite; Mehr-Menü neu geordnet mit PC-Symbolen und orangem Hinweis-Punkt; Profil-Taste direkt aufs Profil; Lebenspunkte schieben sich von unten ein; SCAN° wie 150; auf rel-036), v74 = Web-Paket 0.9.11.150 (SCAN°: die Statuszeile zeigt den gelesenen Kartennamen, solange noch geprüft wird („<Name> – prüfe …“, nur Anzeige); der Mess-Schalter ?ocredge ist wieder weg; neu der Mess-Schalter ?onegrab=1 (aus): das Kamerabild je Runde einmal abholen; englischer Text „Counted – remove the card for the next one“; ohne Schalter auf der Bank je Bild wie 149; auf rel-036), v73 = Web-Paket 0.9.11.149 (SCAN°: höchstens 3 Modell-Läufe für den Namen je Lesung – bei Karten, deren Name nicht lesbar ist, kommt die Frage früher; dazu der Mess-Schalter ?ocredge=1, ohne ihn liest die Sammlerzeile wie 148; auf der Bank je Bild wie 148; auf rel-036), v72 = Web-Paket 0.9.11.148 (SCAN°: höchstens 6 Modell-Läufe für die Sammlerzeile je Lesung – bei schlecht liegender Karte kommt die Frage früher; auf der Bank je Bild wie 147; auf rel-036), v71 = Web-Paket 0.9.11.147 (SCAN° Tempo: vor dem Lesen werden nur die gelesenen Streifen geradegerichtet, die ganze Karte erst für Fingerabdruck oder Lupe – dieselben Bildpunkte, Ergebnis je Bild wie 146; auf rel-036), v70 = Web-Paket 0.9.11.146 (SCAN° Tempo: die Namenssuche läuft je gelesenem Text nur noch einmal und vergleicht nur Namen voll, die die Schwelle erreichen können – Ergebnis je Bild wie 145; auf rel-036), v69 = Web-Paket 0.9.11.145 (Mess-Paket WebGPU: das Lese-Modell läuft nur dann auf WebGPU, wenn ?gpu=ocr in der Adresse dieses Starts steht – nichts wird gemerkt, Standard wasm wie 144; die drei Laufzeit-Dateien stehen in files.json unter gpu und NICHT in dieser Liste; Wegmarken melden beim nächsten Start, wo ein Start stehen blieb; auf rel-036), v68 = Web-Paket 0.9.11.144 (nur Messfeld: BC_LAPS je Runde hinten fünf Zahlen mehr – Name, Sammlerzeile, Zuordnen, Modell-Läufe, Modellzeit, -1 ohne Lesung; der Rechenweg wie 143; auf rel-036), v67 = Web-Paket 0.9.11.143 (dieselbe Karte zählt wieder, wenn 2 s lang nichts Kartenartiges im Bild war – Kasten mit wenig Kanten UND kein Umriss oder wenig Kanten in seinem Rechteck, mind. 3 Runden am Stück; Schalter ?gone=0; auf rel-036), v66 = Web-Paket 0.9.11.142 (Sammlerzeile als EINE zu dicke Reihe – Umriss endet am Textkasten, schwarzer Kartenrand auf dunklem Grund – wird geteilt und gelesen: nur mit gelesenem Namen und ohne Zeile an beiden Plätzen; auf rel-036), v65 = Web-Paket 0.9.11.141 (Set-Rest-Regel: die Sammlerzeile gilt auch, wenn dem Set-Code das erste Zeichen fehlt – Name gelesen, genau ein Set der Karte passt, ganze Nummer; Messfeld BC_LAPS; auf rel-036), v64 = Web-Paket 0.9.11.140 (H2, Karten in der Hand tauschen: liest der Blick unter „Gezählt“ Name + Sammlerzeile einer Karte mit anderem Namen, zählt er sie gleich; Mess-Schalter recount; auf rel-036), v63 = Web-Paket 0.9.11.139 (H1, Karte in der Hand: Name + Sammlerzeile gelesen zählt auch im unruhigen Bild; ein unruhiges Bild wird nach 4 statt 8 Bildern gelesen; Mess-Schalter holdmax; auf rel-036), v62 = Web-Paket 0.9.11.138 (Sammlerzeile: liest der erste Ausschnitt Ziffern, aber keine gültige Zeile, kommt sofort der zweite – weniger vergebliche Lesungen; auf rel-036), v61 = Web-Paket 0.9.11.136 (Nachlesen bei „Gezählt“: eine andere Karte in der Hand wird an ihrem Text erkannt; Messfeld BC_ROUND; auf rel-036), v60 = Web-Paket 0.9.11.135 (eine Runde ohne Gelesenes gibt sich auf, wenn sich das Bild geändert hat; weiche Dreh-Regel: Viereck über 30° schräg und nichts gelesen -> kein Modell, kein Bildabgleich; 0.9.11.133 = die Dreh-Regel allein, nie ein Paket; auf rel-036), v59 = Web-Paket 0.9.11.132 (kein Vorschlag ohne Beleg: nichts gelesen und Bild nicht eindeutig -> keine Frage; Rast statt Dauerlesen, auf rel-036), v58 = Web-Paket 0.9.11.131 (Mess-Schalter ?nofp=1: ohne Fingerabdruck und Bildvergleich, mit Bremse – ohne Schalter alles wie 130, auf rel-036), v57 = Web-Paket 0.9.11.130 (Magic liest höchstens 480 breit; Hinweis „Dieselbe Karte wie vor dem Neuladen“ mit Rückgängig; „Name allein“ nie für Namen aus fremden Typzeilen, auf rel-036), v56 = Web-Paket 0.9.11.128 (Mess-Schalter ?reread=1, ?cam=720, ?fps=15 – ohne Schalter alles wie 127, auf rel-036), v55 = Web-Paket 0.9.11.127 (Kamera nach 20 s Pause freigeben: Standbild, „Weiter“ holt sie zurück, auf rel-036), v54 = Web-Paket 0.9.11.126 (Ruhe-Runden im Wartezustand: bei gleichem Bild nur das Vergleichsbild, seltener geprüft; Statuszeile nach dem Start; Threads-Knopf ohne ?threads, auf rel-036), v53 = Web-Paket 0.9.11.125 (eine stehende Frage hält SCAN° an – fremde Sheets geben die Schleife nicht frei; Logzeile je Zählung, auf rel-036), v52 = Web-Paket 0.9.11.124 (Kartenwechsel ohne leeres Bild: Graubild der gezählten Karte, auf rel-036), v51 = Web-Paket 0.9.11.122 (Tempo 1: Lese-Kasten auf Textbreite, Zeilenpaare von unten, Handy 1 Thread, Lauf-Anzeige, auf rel-036), v50 = Web-Paket 0.9.11.117 (Lade-Karte vom PC beim SCAN°-Start, auf rel-036 nach 121), v49 = Web-Paket 0.9.11.121 (erste deutsche Karte ohne Vorladen wie 116: Namen gleich beim Start, Lesung wartet auf ihre Sprache; Wächter für ONNX Runtime, auf rel-036), v48 = Web-Paket 0.9.11.119 (getippter Schutz-Code bleibt nach „stimmt nicht“ auch beim Neuzeichnen der Seite, auf rel-036), v47 = Web-Paket 0.9.11.118 (Start-Paket: Vorladen, Aufwärmlauf, Namen später, Messpunkte, Haken lädt/bereit, auf rel-036), v46 = Web-Paket 0.9.11.116 (P6: Name + Set ohne Nummer, auf rel-036), v45 = Web-Paket 0.9.11.115 (P9: Zeile + Namensrest in einem Bild, Zeilen-Bestätigung mit Lücke, kein Modell während die Zeile wartet, auf rel-036), v44 = Web-Paket 0.9.11.114 (Kapitälchen-Lücke: Magic-Namen ohne Groß/klein, Token-Set als zweite Lesart; Threads-Knopf im Debug-Feld, auf rel-036), v43 = Web-Paket 0.9.11.112 (P8: Debug-Feld misst das Lesen – Erkennungs-Läufe, Teilzeiten, Modell-Laden, auf rel-036), v42 = Web-Paket 0.9.11.110 (kleine Karte lesen: Zeile allein nicht gegen einen anderen gelesenen Namen, Kamera-Zeile im Debug-Feld + zweiter Versuch unter 1080p, auf rel-036), v41 = Web-Paket 0.9.11.107 (Rahmen mit Fingern: Unterkante zur Kartenkante + zweiter Leseversuch der Sammlerzeile, auf rel-036), v40 = Web-Paket 0.9.11.109 (Magic fällt auf die Paketdaten zurück, wenn /dl/web-Dateien fehlen, auf rel-036), v39 = Web-Paket 0.9.11.104 (SCAN° Paket A „lesen zuerst“: Magic über /dl/web, Zeile allein, auf rel-036), v38 = Web-Paket 0.9.11.102 (Kartensuche: äußerer Rand bei schwarzrandigen Karten, auf rel-036), v37 = Web-Paket 0.9.11.103 (Cache-Antworten mit COEP require-corp + CORP, auf rel-035), v36 = Web-Paket 0.9.11.101 (crossorigin für COEP require-corp + Hotfix Magic-Scan, auf rel-034), v35 = 0.9.11.100 (Hotfix Magic-Scan, nie einzeln live), v34 = 0.9.10.106 (release branch; web-all stays v24) – v24 (review H3-3): the old shell cache held every image – it goes on activate
const DATA = "bc-scan-data";
// review H3-3 / Gordon W7 (08.11.): the shell cache keeps only this app's own files; card images from /dl/ get their own
// cache with a limit (oldest out first), the small /dl/ files without a checksum (manifest, prices, games-off) their own
// small one; /v1/ (the box) and anything marked no-store is never kept
const IMG = "bc-scan-img", IMG_MAX = 800;
const DLS = "bc-scan-dl", DLS_MAX = 40;
const API = /^\/(v1|testapp\/box)\//;
const IMAGE = /^\/dl\/.+\.(jpe?g|png|webp|avif)$/i;
// the price history per set (logic/pricehist.js keeps it itself, a day, in its own cache "bc-pricehist"): never into the
// small /dl/ cache – 40 places for manifest, prices and the switches, set files would push those out
const HIST = /^\/dl\/web\/[a-z]+\/hist\//;
// The off-switches (16.11.2026, the same rules as logic/off.js – this file can't import it): the page tells which games'
// images are off ({off: [game, …]}); kept in a small cache so a restarted worker still knows. For such a game the worker
// answers 410 itself – nothing goes to our mirror or to the source, and the image cache is not handed out (blocked,
// not deleted: back on = there again). A 410 from the mirror for an image means "switched off" too: remembered while
// this worker lives, no second request for that game. The sources we mirror are never asked.
// z14 (16.12.2026): the page also names the hosts and our mirror's paths of the sources that are off ({hosts, paths},
// games/sources.json) – nothing goes there, whatever is asked (not only pictures). And Oliver 16.12.: the images of a
// game or source that is off are deleted from the phone (the image cache), not only blocked. (Scryfall's images sit in
// the browser's own cache – no page can empty that; they are never shown or fetched again.)
const OFF = "bc-scan-off";
let offGames = new Set(), goneGames = new Set(), offHosts = new Set(), offPaths = [];
const strs = list => (Array.isArray(list) ? list.map(String) : []);
const offReady = (async () => {
  try {
    const c = await caches.open(OFF);
    const r = await c.match("off"); if (r) offGames = new Set(await r.json());
    const s = await c.match("sources"); if (s) { const j = await s.json(); offHosts = new Set(strs(j.hosts)); offPaths = strs(j.paths); }
  } catch (err) { /* nothing kept */ }
})();
const srcOff = u => offHosts.has(u.hostname) || (u.origin === location.origin && offPaths.some(p => u.pathname.startsWith(p)));
async function setOff(list, hosts, paths) {
  offGames = new Set(strs(list));
  if (!offGames.size) goneGames = new Set();   // switched on again
  if (hosts !== undefined || paths !== undefined) { offHosts = new Set(strs(hosts)); offPaths = strs(paths); }
  try {
    const c = await caches.open(OFF);
    await c.put("off", new Response(JSON.stringify([...offGames])));
    await c.put("sources", new Response(JSON.stringify({ hosts: [...offHosts], paths: offPaths })));
  } catch (err) { /* this run only */ }
  await dropImages();
}
// the images of what is off leave the image cache (deleted, not kept back)
async function dropImages() {
  try {
    const c = await caches.open(IMG);
    for (const req of await c.keys()) {
      const u = new URL(req.url), g = gameOfUrl(u);
      if (srcOff(u) || (g && (offGames.has(g) || goneGames.has(g)))) await c.delete(req);
    }
  } catch (err) { /* no cache: nothing to delete */ }
}
// „Karten aktuell halten“ off (logic/cardsauto.js): the page names the held card files ({keep: [path, …]}) – prune leaves
// them although the list has newer ones; kept in the same small cache, so a restarted worker still knows
async function setKeep(list) {
  try { await (await caches.open(OFF)).put("keep", new Response(JSON.stringify(Array.isArray(list) ? list.map(String) : []))); } catch (err) { /* this run only */ }
}
async function keptPaths() {
  try { const r = await (await caches.open(OFF)).match("keep"); return new Set(r ? await r.json() : []); } catch (err) { return new Set(); }
}
function gameOfUrl(u) {
  const h = u.hostname, p = u.pathname;
  if (h === "cards.scryfall.io" || /(^|\.)scryfall\.(io|com)$/.test(h)) return "mtg";
  if (/(^|\.)tcgdex\.(net|dev)$/.test(h) || h === "images.pokemontcg.io" || p.startsWith("/dl/tcgdex/")) return "pokemon";
  if (/(^|\.)ygoprodeck\.com$/.test(h)) return "yugioh";
  const m = /^\/dl\/(?:packs|web|img)\/(mtg|pokemon|yugioh|lorcana)\//.exec(p);
  return m ? m[1] : "";
}
const NEVER = /(^|\.)tcgdex\.(net|dev)$|^images\.pokemontcg\.io$|(^|\.)ygoprodeck\.com$/;
const isPicture = u => /\.(jpe?g|png|webp|avif)$/i.test(u.pathname);
const gone = () => new Response(null, { status: 410, statusText: "Gone" });
const SHELL_FILES = [
  "./", "./index.html", "./ui.css", "./app.js", "./lib.js", "./lib-adv.js", "./lib-group.js", "./lib-sets.js", "./lib-lists.js", "./lib-binders.js", "./fonts/BCSymbols-Regular.woff2", "./lib-select.js", "./packnote.js", "./packstate.js", "./css/lib-adv.css", "./i18n/shared.js", "./logic/advsearch.js", "./logic/deckshare.js", "./shell.js", "./router.js", "./store.js", "./gamedata.js", "./logic/scanfiles.js", "./logic/off.js", "./logic/sources.js", "./logic/cardsauto.js", "./logic/webmanifest.js", "./cards.js",
  "./ui.js", "./i18n.js", "./i18n/account.js", "./veil.js", "./profilemenu.js", "./scansession.js", "./cardmore.js", "./update.js", "./cardsheet.js", "./scanpanel.js", "./logic/sessions.js", "./logic/bookings.js", "./logic/scansets.js", "./logic/stagebar.js", "./logic/camres.js", "./logic/threadpick.js", "./logic/reloadnote.js", "./logic/loadfail.js", "./logic/printrank.js", "./logic/packtypes.js", "./logic/packtypes-data.js", "./logic/collection.js", "./logic/conditions.js", "./logic/py.js", "./logic/buildflags.js", "./logic/version.js", "./logic/feedback.js", "./logic/testhooks.js", "./logic/aside.js", "./logic/preupdate.js", "./logic/backupplan.js",
  "./logic/copies.js", "./logic/finishes.js", "./logic/logsum.js", "./logic/manual.js", "./logic/synclogs.js", "./logic/syncops.js", "./logic/orbit.js", "./logic/boxgate.js", "./logic/setup.js", "./logic/install.js", "./logic/prefs.js", "./logic/libquery.js", "./logic/libview.js", "./logic/allcards.js", "./logic/grouping.js", "./logic/completion.js", "./logic/listops.js", "./logic/trade.js", "./logic/tradefile.js", "./logic/exporttext.js", "./logic/decks.js", "./logic/deckpage.js", "./logic/deckgames.js", "./logic/scanlang.js", "./logic/trash.js", "./logic/undo.js", "./logic/gameorder.js", "./logic/shoplinks.js", "./pages/index.js", "./scanner.js", "./logic/scansound.js",
  "./pages/life.js", "./logic/life.js", "./i18n/life.js", "./css/life.css",
  "./wishbar.js", "./logic/wishhit.js", "./i18n/wish.js", "./pages/wish.js", "./css/wish.css",   // wish card hits (0.9.9)   // the life counter works offline from the start
  "./recog/scanner.js", "./logic/fpadd.js", "./recog/ocr.js", "./recog/quad.js", "./recog/findgate.js", "./recog/games/mtg.js", "./recog/games/yugioh.js", "./recog/games/pokemon.js", "./recog/games/lorcana.js",   // scanner's move (missing ones are skipped)
  "./logic/loadcard.js", "./logic/loadcard-gl.js", "./logic/loadcard.worker.js", "./icons/loading-still-auf-hell.svg", "./icons/loading-still-auf-dunkel.svg",   // the loading card (0.9.11.117)
  "./LICENSES.txt", "./manifest.webmanifest",
  "./fonts/Inter_18pt-Regular.ttf", "./fonts/Inter_18pt-Medium.ttf", "./fonts/BarlowSemiCondensed-SemiBold.ttf",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png",
];
const BIG = /\/(models|data|vendor)\//;
// 98's /dl/web files carry their checksum in the name ("mtg/cards.88b523fb.json") – never changed under the same name,
// so cache first like BIG; manifest.json and the price pointer (no checksum) stay network first
const DL = /^\/dl\/web\/.+\.[0-9a-f]{8}\.[^/]+$/;
// review H3-7 (ports 10.11.): under models/ data/ vendor/ only files with their checksum in the name are „big“ (files.json
// lists exactly those) – libsodium (vendor/sodium-sumo-0.7.15.mjs, no checksum) goes the shell way: kept until the next
// shell version, never pruned and fetched again after every scan start
const isBig = p => (BIG.test(p) && /\.[0-9a-f]{8}\.[a-z0-9.]+$/.test(p)) || DL.test(p);

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(f => c.add(f).catch(() => {})))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("bc-scan-shell-") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
    await prune();
  })());
});

// the page says "loaded" (Scanner.init done): drop large files files.json doesn't name any more;
// "version": which shell this is (update.js shows it under More → Update)
self.addEventListener("message", e => {
  if (e.data && typeof e.data === "object" && "off" in e.data) e.waitUntil(setOff(e.data.off, e.data.hosts, e.data.paths));
  else if (e.data && typeof e.data === "object" && "keep" in e.data) e.waitUntil(setKeep(e.data.keep));
  else if (e.data === "prune") e.waitUntil(prune());   // a page from before 0.9.14.135: it does not say the level
  // Orbit Core (legal, 20.12.2026): in Orbit Core the page says prices: false – then not even the price index is fetched
  else if (e.data && typeof e.data === "object" && e.data.prune) e.waitUntil(prune(e.data.prices === true));
  else if (e.data === "version") e.ports[0]?.postMessage(SHELL.replace("bc-scan-shell-", ""));
});

// files.json (tools/web_build.py) lists the current large files of models/ data/ vendor/, /dl/web/manifest.json (98)
// those of /dl/web/ (files[*].path and parts[*]), prices.json the day's price files – everything else in the cache is an old version. A list that
// can't be read (offline, not published) prunes nothing of its kind.
async function listed(url, base, paths) {
  try {
    const r = await fetch(url, { credentials: "same-origin", cache: "no-cache" });
    if (!r.ok) return null;
    const names = new Set(paths(await r.json()).map(p => new URL(p, base).pathname));
    return names.size ? names : null;
  } catch (err) { return null; }
}
// withPrices: only the page knows the Orbit level and says so – what the worker does by itself (a new version, storage full)
// never asks for the price index (22.12.2026)
async function prune(withPrices = false) {
  const scope = self.registration.scope, dl = new URL("/dl/web/", scope).href;
  const [own, files, prices, data] = await Promise.all([
    listed("./files.json", scope, j => Object.values(j.files || {}).map(f => f.path)),
    listed(dl + "manifest.json", dl, j => [...Object.values(j.files || {}).map(f => f.path), ...(j.parts || []).map(x => x.path || x)]),
    withPrices ? listed(dl + "prices.json", dl, j => Object.values(j.games || {}).map(g => g.path).filter(Boolean)) : null,
    listed(dl + "data.json", dl, j => Object.values(j.files || {}).map(f => f.path)),   // new sets by the data key (A14)
  ]);
  // /dl/web/ only with the manifest; the day's price files (not in it) count as listed when prices.json can't be read
  const web = files && new Set([...files, ...(prices || []), ...(data || [])]);
  const keepPrice = p => !prices && /\/prices\.[0-9a-f]{8}\./.test(p);
  if (!own && !web) return;
  const c = await caches.open(DATA), kept = await keptPaths();
  for (const req of await c.keys()) {
    const p = new URL(req.url).pathname;
    if (kept.has(p)) continue;   // held while „keep cards up to date“ is off
    if ((own && BIG.test(p) && !own.has(p)) || (web && DL.test(p) && !web.has(p) && !keepPrice(p))) await c.delete(req);
  }
}

let offLoaded = false;
offReady.then(() => { offLoaded = true; });
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (offLoaded) { const r = route(e, url); if (r) e.respondWith(r); return; }
  // a worker just started: the kept off-state first (z14 – a source's host must not slip through), then as always
  if (url.origin !== location.origin || url.pathname.startsWith("/dl/"))
    e.respondWith(offReady.then(() => route(e, url) || fetch(e.request)));
  else { const r = route(e, url); if (r) e.respondWith(r); }
});
// the answer for a request, or null = not this worker's (the browser asks the network itself)
function route(e, url) {
  // the off-switches first: a picture of a game whose images are off (or that the mirror called gone), or of a source we
  // only reach through the mirror – answered here, nothing leaves the phone
  if (srcOff(url)) return Promise.resolve(gone());   // z14: a source that is off – nothing goes out, also no data
  if (isPicture(url)) {
    const g = gameOfUrl(url);
    if (NEVER.test(url.hostname) || (g && (offGames.has(g) || goneGames.has(g)))) return Promise.resolve(gone());
  }
  if (url.origin !== location.origin) return null;   // Scryfall images: browser cache
  if (API.test(url.pathname) || /\/box\/v1\//.test(url.pathname)) return null;   // the server's answers: never kept
  if (HIST.test(url.pathname)) return null;   // price history: the page's own cache (logic/pricehist.js)
  if (isBig(url.pathname)) return big(e.request, url, p => e.waitUntil?.(p));
  if (IMAGE.test(url.pathname)) return picture(e.request, url);
  if (url.pathname.startsWith("/dl/")) return limited(e.request, DLS, DLS_MAX, false);
  if (url.pathname.startsWith(new URL(self.registration.scope).pathname)) return shell(e.request);
  return null;   // anything else of the origin (the website, other apps): not this app's cache
}

// a card image of our mirror: the kept state first (a worker just restarted), then cache first as before; the mirror's
// 410 = this game's images are switched off – remembered, the next ones are answered here
async function picture(req, url) {
  await offReady;
  const g = gameOfUrl(url);
  if (srcOff(url) || (g && (offGames.has(g) || goneGames.has(g)))) return gone();
  const res = await limited(req, IMG, IMG_MAX, true);
  if (g && res.status === 410 && !goneGames.has(g)) { goneGames.add(g); dropImages(); }
  return res;
}
const noStore = res => /no-store/i.test(res.headers.get("Cache-Control") || "");
// a cache with a limit: images cache first (they never change under their name), the small /dl/ files network first;
// over the limit the oldest entries go (keys() is in insertion order)
async function limited(req, name, max, cacheFirst) {
  let c = null;
  try { c = await caches.open(name); } catch (err) { c = null; }
  if (cacheFirst && c) { const hit = await c.match(req).catch(() => null); if (hit) return hit; }
  try {
    const res = await fetch(req);
    if (c && res.ok && res.status === 200 && !noStore(res)) {
      try {
        await c.put(req, res.clone());
        const keys = await c.keys();
        for (const old of keys.slice(0, Math.max(0, keys.length - max))) await c.delete(old);
      } catch (err) { /* storage full: not kept – it still arrives */ }
    }
    return res;
  } catch (err) {
    return (c && await c.match(req, { ignoreSearch: !cacheFirst }).catch(() => null)) || Response.error();
  }
}

// shell: network first (updates arrive), the cache when offline
async function shell(req) {
  const c = await caches.open(SHELL);
  try {
    const res = await fetch(req);
    if (res.ok && !noStore(res)) c.put(req, res.clone());
    return res;
  } catch (err) {
    return (await c.match(req, { ignoreSearch: true })) || Response.error();
  }
}

// large files: cache first; a new version of the same file drops the old one. The cache is only a help: when the
// phone's storage for this page is full (QuotaExceededError – seen on Android, 2026-10-26) or the cache can't be
// opened, the file still comes from the network – a failing cache must never fail the download
// review H3-2 (ports 10.11.): a file with its checksum in the name („model.3afdc8bc.onnx“, „mtg/cards.88b523fb.json“) is
// kept only when its bytes hash to that name – checked AFTER it reached the page (never holding the download up) with the
// browser's own SHA-256 (measured 10.11.: 43 MB in ~100 ms at 4× CPU throttling; a JS hash took 4 s), once, on the way
// into the cache; a wrong one is dropped again (/dl/web's files are checked in the page too – A14). A file that came
// still gzipped (its name's hash is over the unpacked bytes) can't be checked here: kept as before, the page checks it.
const NAMED = /\.([0-9a-f]{8})\.[a-z0-9.]+$/;
async function keepIfNamed(c, req, name8) {
  try {
    const hit = await c.match(req);
    if (!hit) return;
    const b = new Uint8Array(await hit.arrayBuffer());
    if (b.length >= 2 && b[0] === 0x1f && b[1] === 0x8b) return;   // still gzipped: the page checks
    const hex = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", b)), x => x.toString(16).padStart(2, "0")).join("");
    if (!hex.startsWith(name8)) await c.delete(req);   // the bytes don't hash to the name: not kept
  } catch (err) { /* no check possible: as before */ }
}

// What leaves the data cache carries the isolation headers itself (ports 20.11.2026, Gordon's find): a large file is
// cache first and keeps the headers of the day it came. ORT's worker script (vendor/ort-wasm-simd-threaded.*.mjs) kept
// without COEP - or with "credentialless" on a browser that doesn't know that word (Safari) - is refused by a page that is
// isolated with "require-corp": the scan then never starts ("no available backend found", played back in Firefox and
// Edge; that was 27.10.). "require-corp" + CORP same-origin on a file of our own fits every state of the page - the
// stored entry stays as it is (no second 100 MB download), only the answer handed out gets the two lines.
function isolated(res) {
  if (!res || res.type === "opaque" || !res.status) return res;
  const keep = [...res.headers].filter(([k]) => !/^cross-origin-(embedder|resource)-policy$/i.test(k));
  return new Response(res.body, { status: res.status, statusText: res.statusText,
    headers: [...keep, ["Cross-Origin-Embedder-Policy", "require-corp"], ["Cross-Origin-Resource-Policy", "same-origin"]] });
}

async function big(req, url, later = p => p) {
  let c = null;
  try {
    c = await caches.open(DATA);
    const hit = await c.match(req);
    if (hit) return isolated(hit);
  } catch (err) { c = null; }
  let res = await fetch(req, { credentials: "same-origin" });
  // a failed answer from the browser's HTTP cache (the server once marked 429s immutable): once more past it
  if (!res.ok) res = await fetch(req.url, { credentials: "same-origin", cache: "reload" });
  if (c && res.ok && res.status === 200) {
    try {
      for (const old of await c.keys()) {
        const o = new URL(old.url);
        if (o.pathname === url.pathname && o.search !== url.search) await c.delete(old);
      }
      const name8 = (url.pathname.match(NAMED) || [])[1];
      try {
        await c.put(req, res.clone());
      } catch (err) {   // storage full: drop what files.json doesn't name any more (old builds), try once more
        await prune();
        await c.put(req, res.clone());
      }
      if (name8) later(keepIfNamed(c, req, name8));   // H3-2: after the answer, in the background (waitUntil)
    } catch (err) { /* still full: this file isn't kept – it still arrives */ }
  }
  return res;
}
