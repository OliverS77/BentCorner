// Texts of Help (pages/help.js) – the same wording as the desktop app's "Legal & data" and the thanks list on
// bentcorner.app, only for the games that are on the web (mtg, pokemon, yugioh). Publishers' notices stay verbatim.
// Values may hold links (<a>) – they come from here only, never from data.
export default {
  hlp_intro: ["Bent°Corner stands on the shoulders of great fan projects and open data.",
              "Bent°Corner steht auf den Schultern großartiger Fan-Projekte und offener Daten."],

  // --- in this web app: where things come from
  hlp_sec_web: ["In this web app", "In dieser Web-App"],
  // only the games that really are switched on (legal 02.11.: Yu-Gi-Oh! free with the separated pack upload4)
  hlp_web_now: ["Magic, Pokémon and Yu-Gi-Oh! can be chosen in the web app (More → Switch game); each game keeps its own collection.",
                "In der Web-App sind Magic, Pokémon und Yu-Gi-Oh! wählbar (Mehr → Spiel wechseln); jedes Spiel hat seine eigene Sammlung."],
  // the licenses page (legal 03.11., A4): the frame in German like the desktop – title, headings, our own sentences;
  // license texts, copyright lines and the publishers' required sentences stay in the original (English)
  hlp_lic_title: ["Third-party notices", "Hinweise zu Drittanbietern"],
  hlp_lic_orig: ["", "Die Lizenztexte stehen im Original (Englisch); nur dieser Wortlaut ist verbindlich."],
  // when Lorcana is shown in the web: add "Disney, Ravensburger" here AND in LICENSES.txt's intro (legal 03.11.)
  hlp_lic_intro: ["", "Bent°Corner ist ein kostenloses, inoffizielles Fanprojekt. Es wird weder von Wizards of the Coast, The Pokémon Company, Nintendo, Creatures, GAME FREAK, Konami noch von den hier genannten Datendiensten hergestellt, unterstützt oder gefördert und ist nicht mit ihnen verbunden. Kartenbilder, Kartentexte, Namen und Logos gehören ihren jeweiligen Inhabern."],
  hlp_h_web: ["This web app", "Diese Web-App"],
  hlp_h_data: ["Card data, images and prices (more on the Help page \"Sources & thanks\")", "Kartendaten, Bilder und Preise (mehr auf der Hilfeseite „Quellen & Dank“)"],
  hlp_h_recog: ["Recognition (runs on this device, nothing is uploaded)", "Erkennung (läuft auf diesem Gerät, nichts wird hochgeladen)"],
  // "und Sync" / "and sync" only with the sync ship, in the same upload as its legal texts (legal 03.11.)
  hlp_h_crypto: ["Encryption (friends and trade – runs on this device)", "Verschlüsselung (Freunde und Tausch – läuft auf diesem Gerät)"],
  hlp_h_fonts: ["Fonts (fonts/)", "Schriften (fonts/)"],
  hlp_lic_lead: ["Who made what this web app uses, and under which license. The full license texts are below.",
                 "Wer gemacht hat, was diese Web-App nutzt, und unter welcher Lizenz. Die vollen Lizenztexte stehen darunter."],
  hlp_lic_full: ["Full license texts", "Volle Lizenztexte"],
  // what is not under the GPL (legal 03.11.): the files themselves stay in English, unchanged
  hlp_brand: ["Brand and logo", "Marke und Logo"],
  hlp_assets: ["Graphics and texts (CC BY 4.0)", "Grafiken und Texte (CC BY 4.0)"],
  hlp_lic_raw: ["As a text file", "Als Textdatei"],
  hlp_lic_err: ["The license file couldn't be loaded. Try again with a connection.",
                "Die Lizenzdatei ließ sich nicht laden. Mit Verbindung nochmal versuchen."],
  hlp_data: ["Card data", "Kartendaten"],
  hlp_data_v: ["From our server, prepared from <a href='https://scryfall.com' target='_blank' rel='noopener'>Scryfall</a> (Magic), " +
               "<a href='https://tcgdex.dev' target='_blank' rel='noopener'>TCGdex</a> (Pokémon, MIT license, © 2021 TCGdex) and " +
               "<a href='https://ygoprodeck.com' target='_blank' rel='noopener'>YGOPRODeck</a> (Yu-Gi-Oh!).",
               "Von unserem Server, aufbereitet aus <a href='https://scryfall.com' target='_blank' rel='noopener'>Scryfall</a> (Magic), " +
               "<a href='https://tcgdex.dev' target='_blank' rel='noopener'>TCGdex</a> (Pokémon, MIT-Lizenz, © 2021 TCGdex) und " +
               "<a href='https://ygoprodeck.com' target='_blank' rel='noopener'>YGOPRODeck</a> (Yu-Gi-Oh!)."],
  hlp_images: ["Card images", "Kartenbilder"],
  hlp_images_v: ["Magic – directly from Scryfall · Pokémon – from TCGdex through our image mirror (a few English images fetched " +
                 "once from pokemontcg.io) · Yu-Gi-Oh! – from YGOPRODeck, hosted on our server as YGOPRODeck requires.",
                 "Magic – direkt von Scryfall · Pokémon – von TCGdex über unseren Bild-Spiegel (einige englische Bilder einmalig " +
                 "von pokemontcg.io) · Yu-Gi-Oh! – von YGOPRODeck, auf unserem Server gehostet, wie YGOPRODeck es verlangt."],   // legal 02.11.
  hlp_prices: ["Prices", "Preise"],
  hlp_prices_v: ["Once a day from the Bent°Corner price server: Magic – Cardmarket and TCGplayer values from Scryfall's daily " +
                 "data · Pokémon – TCGplayer via <a href='https://tcgcsv.com' target='_blank' rel='noopener'>TCGCSV</a> · " +
                 "Yu-Gi-Oh! – TCGplayer via TCGCSV. All prices are guide values and without " +
                 "guarantee – they change constantly, can be outdated and are not a recommendation to buy, sell or trade.",
                 "Einmal am Tag vom Bent°Corner-Preisserver: Magic – Cardmarket- und TCGplayer-Werte aus den Tagesdaten " +
                 "von Scryfall · Pokémon – TCGplayer über <a href='https://tcgcsv.com' target='_blank' rel='noopener'>TCGCSV</a> · " +
                 "Yu-Gi-Oh! – TCGplayer über TCGCSV. Alle Preise sind Richtwerte und ohne " +
                 "Gewähr – sie ändern sich ständig, können veraltet sein und sind keine Empfehlung zum Kauf, Verkauf oder Tausch."],
  hlp_recog: ["SCAN°", "SCAN°"],
  hlp_recog_v: ["Runs on this device. Models: DINOv2 (Meta, Apache 2.0), PP-OCRv4 in the form of RapidOCR (Apache 2.0), " +
                "ONNX Runtime Web (Microsoft, MIT). The recognition indexes are computed by Bent°Corner from the card images " +
                "and contain no images. Recognised cards are automatic estimates and can be wrong.",
                "Läuft auf diesem Gerät. Modelle: DINOv2 (Meta, Apache 2.0), PP-OCRv4 in der Form von RapidOCR (Apache 2.0), " +
                "ONNX Runtime Web (Microsoft, MIT). Die Erkennungs-Indizes berechnet Bent°Corner aus den Kartenbildern; " +
                "sie enthalten keine Bilder. Erkannte Karten sind automatische Schätzungen und können falsch sein."],

  // --- thanks: the list from bentcorner.app
  hlp_sec_thanks: ["Thanks", "Danke"],
  hlp_general: ["General", "Allgemein"],
  hlp_t_cardmarket: ["price guides", "Preislisten"],
  hlp_t_tcgcsv: ["TCGplayer prices", "TCGplayer-Preise"],
  hlp_t_pico: ["color palette of the card backs", "Farbpalette der Kartenrückseiten"],
  hlp_t_fonts: ["fonts (OFL)", "Schriften (OFL)"],
  hlp_t_scryfall: ["card data & images", "Kartendaten & Bilder"],
  hlp_t_mtgjson: ["price history", "Preisverlauf"],
  hlp_t_edhrec: ["Commander data", "Commander-Daten"],
  hlp_t_spellbook: ["combos", "Kombos"],
  hlp_t_edhtop: ["cEDH tournaments", "cEDH-Turniere"],
  hlp_t_tcgdex: ["card data & images (MIT)", "Kartendaten & Bilder (MIT)"],
  hlp_t_ptcgio: ["a few English images, fetched once", "einige englische Bilder, einmalig geholt"],
  hlp_t_ygo: ["card data, images & Cardmarket prices", "Kartendaten, Bilder & Cardmarket-Preise"],
  hlp_t_ygo_tcgcsv: ["TCGplayer prices per rarity", "TCGplayer-Preise je Seltenheit"],
  hlp_t_ygojson: ["card names in other languages (MIT; contents from Yugipedia, CC BY-SA 4.0)",
                  "Kartennamen in anderen Sprachen (MIT; Inhalte aus Yugipedia, CC BY-SA 4.0)"],   // legal 02.11.

  // --- legal notices per game (the publishers' sentences verbatim)
  hlp_sec_legal: ["Legal", "Rechtliches"],
  hlp_l_general: ["Bent°Corner is a free, unofficial fan project. Card images, card texts and logos belong to their respective owners.",
                  "Bent°Corner ist ein kostenloses, inoffizielles Fan-Projekt. Kartenbilder, Kartentexte und Logos gehören ihren jeweiligen Rechteinhabern."],
  hlp_l_mtg: ["Bent°Corner is unofficial Fan Content permitted under the " +
              "<a href='https://company.wizards.com/en/legal/fancontentpolicy' target='_blank' rel='noopener'>Fan Content Policy</a>. " +
              "Not approved/endorsed by Wizards. Portions of the materials used are property of Wizards of the Coast. " +
              "©Wizards of the Coast LLC.",
              "Bent°Corner is unofficial Fan Content permitted under the Fan Content Policy. Not approved/endorsed by " +
              "Wizards. Portions of the materials used are property of Wizards of the Coast. ©Wizards of the Coast LLC. – " +
              "Auf Deutsch: Bent°Corner ist inoffizieller Fan-Content gemäß der " +
              "<a href='https://company.wizards.com/de/legal/fancontentpolicy' target='_blank' rel='noopener'>Fan Content Policy</a>. " +
              "Nicht von Wizards genehmigt oder unterstützt. Teile der verwendeten Materialien sind Eigentum von Wizards " +
              "of the Coast. ©Wizards of the Coast LLC."],
  hlp_l_mtg2: ["Magic: The Gathering, card names, card images, mana symbols and set symbols are trademarks or property of " +
               "Wizards of the Coast LLC, a subsidiary of Hasbro, Inc. Bent°Corner is not affiliated with Scryfall.",
               "Magic: The Gathering, Kartennamen, Kartenbilder, Mana- und Set-Symbole sind Marken oder Eigentum von " +
               "Wizards of the Coast LLC, einer Tochter von Hasbro, Inc. Bent°Corner ist nicht mit Scryfall verbunden."],
  hlp_l_pokemon: ["Pokémon, card names and images are property of Nintendo, Creatures Inc., GAME FREAK inc. and The Pokémon " +
                  "Company. Bent°Corner is not produced, endorsed, supported or affiliated with Nintendo or The Pokémon " +
                  "Company. Pokémon data: TCGdex (MIT license, © 2021 TCGdex).",
                  "Pokémon, Kartennamen und -bilder sind Eigentum von Nintendo, Creatures Inc., GAME FREAK inc. und The " +
                  "Pokémon Company. Bent°Corner wird von Nintendo und The Pokémon Company weder hergestellt noch " +
                  "unterstützt oder gefördert und ist mit ihnen nicht verbunden. Pokémon-Daten: TCGdex (MIT-Lizenz, © 2021 TCGdex)."],
  hlp_l_yugioh: ["Yu-Gi-Oh! is a trademark of Konami Digital Entertainment. Card texts and images © 4K Media Inc. / Konami. " +
                 "Bent°Corner is not affiliated with Konami or 4K Media.",
                 "Yu-Gi-Oh! ist eine Marke von Konami Digital Entertainment. Kartentexte und -bilder © 4K Media Inc. / Konami. " +
                 "Bent°Corner steht in keiner Verbindung zu Konami oder 4K Media."],

  // --- privacy & imprint: short, the full texts stay on bentcorner.app
  hlp_pv_short: ["No tracking cookies, no tracking, no ads, no analytics.", "Keine Tracking-Cookies, kein Tracking, keine Werbung, keine Analyse."],
  hlp_pv_storage: ["On this device", "Auf diesem Gerät"],
  hlp_pv_storage_v: ["Your collection, logs, decks, lists and settings, card data, prices and SCAN° lie in your browser's " +
                     "storage on this device – so the app starts fast and works offline. None of it is transmitted. Browsers " +
                     "can delete this storage, so save a backup now and then. Delete everything: Settings → Data → Storage.",
                     "Deine Sammlung, Logs, Decks, Listen und Einstellungen, Kartendaten, Preise und SCAN° liegen im " +
                     "Speicher deines Browsers auf diesem Gerät – damit die App schnell startet und auch ohne Netz läuft. " +
                     "Nichts davon wird übertragen. Browser können diesen Speicher löschen, sichere deshalb ab und zu. " +
                     "Alles löschen: Einstellungen → Daten → Speicher."],
  hlp_pv_camera: ["Camera", "Kamera"],
  hlp_pv_camera_v: ["The camera image is only analysed on this device and never transmitted. Test photos of the page " +
                    "“Labor” (scan lab) stay on the phone unless you share them yourself as a ZIP.",
                    "Das Kamerabild wird nur auf diesem Gerät ausgewertet und nie übertragen. Testfotos der Seite „Labor“ " +
                    "bleiben auf dem Handy, außer du teilst sie selbst als ZIP."],
  hlp_pv_requests: ["Requests", "Abrufe"],
  hlp_pv_requests_v: ["Card data, SCAN°, prices and the images for Pokémon and Yu-Gi-Oh! come from the Bent°Corner server in Germany, " +
                      "which doesn't log your IP address. Only card images for Magic are loaded directly from Scryfall (USA) – " +
                      "Scryfall gets your IP address like any website.",
                      "Kartendaten, SCAN°, Preise und die Bilder für Pokémon und Yu-Gi-Oh! kommen vom Bent°Corner-Server in " +
                      "Deutschland, der deine IP-Adresse nicht protokolliert. Nur Kartenbilder für Magic lädt die App direkt von Scryfall " +
                      "(USA) – Scryfall bekommt dabei wie jede Webseite deine IP-Adresse."],   // legal 02.11.
  hlp_pv_full: ["The full texts", "Die ganzen Texte"],
  hlp_privacy_link: ["Privacy policy", "Datenschutzerklärung"],
  hlp_terms_link: ["Terms of use", "Nutzungsbedingungen"],
  hlp_imprint_link: ["Legal notice", "Impressum"],
  hlp_imprint: ["Imprint", "Impressum"],
  hlp_imprint_v: ["Bent°Corner is a free fan project by Oliver Schunn, Langweid a. Lech, Germany. Contact: " +
                  "<a href='mailto:hello@bentcorner.app'>hello@bentcorner.app</a>",
                  "Bent°Corner ist ein kostenloses Fan-Projekt von Oliver Schunn, Langweid a. Lech. Kontakt: " +
                  "<a href='mailto:hello@bentcorner.app'>hello@bentcorner.app</a>"],
};
