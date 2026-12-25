// Texts of the Orbit page (pages/trade.js, trade-friends.js) that the desktop builds with a variable (legacy_de RULES)
// or that are new in the web (legal 02.11.2026: blocking a friend file). Desktop words via tr() in i18n/shared.txt.
export default {
  // the Orbit page's two tabs (Oliver 29.11.2026)
  orb_friends: ["Friends", "Freunde"],
  orb_shared: ["Shared by you", "Von dir geteilt"],
  fr_import: ["Import", "Importieren"],
  fr_update: ["This is {name}'s collection – update it?", "Das ist die Sammlung von {name} – aktualisieren?"],
  fr_loaded: ["{name}: {n} cards, {w} wishes loaded", "{name}: {n} Karten, {w} Wünsche geladen"],
  fr_before: [" · before {a} different, now {b}", " · vorher {a} verschiedene, jetzt {b}"],
  fr_unreadable: ["Couldn't read the file: {e}", "Konnte die Datei nicht lesen: {e}"],
  fr_no_name: ["No “Name” column found", "Keine Spalte „Name“ gefunden"],   // logic/tradefile.js + trade.js throw the English key
  fr_friend: ["Friend", "Freund"],   // a friend file without a name (desktop desk-texte 0.9.7.49)
  // money in Orbit's Core (desktop tradelib.money_text, lead/legal 06.11.): the friend's proposal, never a card value
  tw_you_add: ["You add {v}", "Du legst {v} dazu"],
  tw_you_want: ["You want {v} from {name}", "Du möchtest {v} von {name}"],
  tw_adds: ["{name} adds {v}", "{name} legt {v} dazu"],
  tw_wants: ["{name} wants {v} from you", "{name} möchte {v} von dir"],
  // closing ticket (accepting, lead 06.11.): who pays whom – desktop money_text, de.py RULES
  tw_you_pay: ["You pay {v} to {name}", "Du zahlst {name} {v}"],
  tw_pays_you: ["{name} pays you {v}", "{name} zahlt dir {v}"],
  tw_you_pay_friend: ["You pay {v} to your friend", "Du zahlst deinem Freund {v}"],
  tw_friend_pays_you: ["Your friend pays you {v}", "Dein Freund zahlt dir {v}"],
  tw_pay_note: ["Payment happens between you – Bent°Corner handles no money.", "Bezahlt wird unter euch – Bent°Corner wickelt kein Geld ab."],
  tw_remove: ["Remove amount", "Betrag entfernen"],
  tw_keep: ["Keep amount", "Betrag behalten"],
  tw_without: ["Without money", "Ohne Geld"],
  fr_remove_why: ["Remove {name}'s library? Your own collection stays untouched.",
                  "Bibliothek von {name} entfernen? Deine eigene Sammlung bleibt unberührt."],
  fr_meta: ["{n} cards · {w} wishes", "{n} Karten · {w} Wünsche"],
  fr_wish1: ["1 wish", "1 Wunsch"], fr_wishes: ["{w} wishes", "{w} Wünsche"],   // the friend line, one or many (lead 07.11.)
  fr_saved: ["Saved: {name}", "Gespeichert: {name}"],
  // legal 02.11.2026 (no file blocking on the desktop – the mailbox has its own)
  fr_block: ["Block", "Blockieren"],
  // reporting a mailbox friend (Oliver 30.11.2026): the desktop's words (net/relay_ctl.py relay_report, locales/de.py);
  // rp_why: the German without „seiner“ (neutral language, lead 30.11. – same content)
  rp_key: ["Report …", "Melden …"],
  rp_title: ["Report {name}", "{name} melden"],
  rp_why: ["Bent°Corner can't read along – so you send what you see: name, card back and the titles of their shared lists, binders and decks. Oliver reviews every report and blocks the ID if needed.",
           "Bent°Corner kann nichts mitlesen – deshalb schickst du mit, was du siehst: Name, Kartenrückseite und die Titel der ausgelegten Listen, Binder und Decks. Oliver schaut sich jede Meldung an und sperrt die ID, wenn nötig."],
  rp_reason: ["Reason", "Grund"],
  rp_illegal: ["Illegal (e.g. banned symbols)", "Rechtswidrig (z. B. verbotene Symbole)"],
  rp_sexual: ["Offensive / sexual", "Anstößig / sexuell"],
  rp_hate: ["Insulting / hate", "Beleidigend / Hass"],
  rp_harass: ["Harassment", "Belästigung"],
  rp_other: ["Something else", "Etwas anderes"],
  rp_note: ["Note", "Notiz"],
  rp_note_ph: ["optional – what exactly?", "optional – was genau?"],
  rp_block: ["Block right away", "Gleich blockieren"],
  rp_send: ["Report", "Melden"],
  rp_ok: ["Thanks – the report has arrived.", "Danke – die Meldung ist angekommen."],
  rp_fail: ["Report not sent: {err}", "Meldung nicht geschickt: {err}"],
  fr_block_why: ["The friend file is deleted and Bent°Corner on this device won't accept files with this friend ID again. Nobody is notified; nothing is sent to the server.",
                 "Die Freundesdatei wird gelöscht, und Dateien mit dieser Freundes-ID nimmt Bent°Corner auf diesem Gerät nicht mehr an. Niemand wird benachrichtigt, es geht nichts an den Server."],
  // the friend's page (tradeview.FRIEND_TABS without "Trade" – that comes with part 3; chips: fill_has/fill_wants/fill_flib)
  fr_mine: ["‹ My lists", "‹ Meine Listen"],
  fr_tab_has: ["Has", "Hat"],
  fr_tab_wants: ["Wants", "Sucht"],
  fr_tab_library: ["{name}'s library", "Bibliothek von {name}"],
  fr_tab_profile: ["Profile", "Profil"],
  fr_tab_note: ["Note", "Notiz"],
  fr_c_wish: ["★ on my wishlist", "★ auf meiner Wunschliste"],
  fr_c_missing: ["I'm missing", "fehlt mir"],
  fr_c_too: ["I have it too", "hab ich auch"],
  fr_c_foil: ["Foil", "Foil"],
  fr_c_have: ["I have", "hab ich"],
  fr_c_nothave: ["I don't have it", "hab ich nicht"],
  fr_c_lists: ["in my lists", "in meinen Listen"],
  fr_count: ["{n} cards", "{n} Karten"],
  fr_empty: ["Nothing here.", "Hier ist nichts."],
  fr_nothing_found: ["Nothing matches these filters.", "Nichts passt zu diesen Filtern."],
  fr_from_file: ["From a file · imported {date}", "Aus einer Datei · importiert am {date}"],
  // sorting and folders (FriendRail) and a friend's card (ForeignFriend.qml). "Zuletzt importiert" is a German msgid on the
  // desktop (qtrade_friends.SORTS) – the web has its own English for it.
  // "+ New list" for another game (qtrade_lists.newListFull: the desktop builds it with variables)
  pn_booked: ["{n} trade part(s) booked for {game} – see Logs & stats", "{n} Tauschteil(e) für {game} gebucht – siehe Logs & Statistik"],   // apply_pending
  tr_waiting: ["“{name}” is now waiting in {game}.", "„{name}“ liegt jetzt in {game} bereit."],   // legacy_de RULES
  fr_sort_name: ["Name", "Name"],
  fr_sort_recent: ["Recently imported", "Zuletzt importiert"],
  fr_folders: ["Folders", "Ordner"],
  fr_folders_why: ["Tap a folder in the row to close or open it.", "Tippe einen Ordner in der Leiste an, um ihn zu- oder aufzuklappen."],
  fr_folder_k: ["Folder …", "Ordner …"],
  fr_qa_card: ["Card page ›", "Kartenseite ›"],
  fr_qa_listed: ["“{name}” is now on “{list}”", "„{name}“ ist jetzt auf „{list}“"],
  fr_qa_traded: ["“{name}” is in the trade – you get it", "„{name}“ ist im Tausch – du bekommst sie"],
  fr_sent: ["{n} cards · {w} wishes", "{n} Karten · {w} Wünsche"],
  // the "Trade" tab (T1) – desktop wording (legacy_de RULES), the two grey notes are legal's (02.11.2026, Web = Desktop)
  fr_tab_trade: ["Trade", "Tauschen"],
  sw_more_get: ["you get {v} more", "du bekommst {v} mehr"],
  sw_more_give: ["you give {v} more", "du gibst {v} mehr"],
  sw_count: ["You get {a} · You give {b}", "Du bekommst {a} · Du gibst {b}"],
  sw_none_get: ["{name} has nothing from your wishlists.", "{name} hat nichts von deinen Wunschlisten."],
  sw_none_give: ["{name} doesn't want anything from your lists.", "{name} sucht nichts aus deinen Listen."],
  sw_no_wish: ["{name} didn't send a wishlist.", "{name} hat keine Wunschliste mitgeschickt."],
  sw_get_h: ["You get ({v}):", "Du bekommst ({v}):"],
  sw_give_h: ["You give ({v}):", "Du gibst ({v}):"],
  sw_pay_top: ["You pay {v} on top.", "Du zahlst {v} dazu."],
  sw_get_top: ["You get {v} on top.", "Du bekommst {v} dazu."],
  sw_more: ["… and {n} more", "… und {n} weitere"],
  sw_title: ["Trade with {name} · Ticket Nº {n}", "Tausch mit {name} · Ticket Nº {n}"],
  sw_booked: ["Trade booked · Ticket Nº {n} – the new cards are under the Log", "Tausch gebucht · Ticket Nº {n} – die neuen Karten stehen im Log"],
  sw_unknown: ["Not booked – “{name}” is missing from your card data. Nothing was changed.", "Nicht gebucht – „{name}“ fehlt in deinen Kartendaten. Nichts wurde geändert."],
  sw_log: ["Trade with {name}", "Tausch mit {name}"],   // the log's title (bookings opts.title)
  // tickets (T2): tradeview receive_ticket / book_ticket (legacy_de RULES); the grey note is legal's (02.11.2026)
  tk_share_counter: ["Share counteroffer …", "Gegenangebot teilen …"],
  tk_not_mine: ["This ticket ({names}) wasn't issued to you.", "Dieses Ticket ({names}) ist nicht für dich ausgestellt."],
  tk_offer_in: ["Trade offer from {name} received – Orbit → Friends → Trade offers", "Tauschangebot von {name} erhalten – Orbit → Freunde → Tauschangebote"],   // new place 29.11.2026
  tk_redeemed: ["Ticket Nº {n} has already been redeemed ({d}).", "Ticket Nº {n} ist schon eingelöst ({d})."],
  tk_other_game: ["This ticket is for {game} – this version can't do that yet.", "Dieses Ticket ist für {game} – das kann diese Version noch nicht."],
  tk_other_any: ["This ticket is for another game – this version can't do that yet.", "Dieses Ticket ist für ein anderes Spiel – das kann diese Version noch nicht."],
  // the receipt (logic/tradelib.js TEXTS) in the user's language – the desktop's words
  trl_offer: ["TRADE OFFER", "TAUSCHANGEBOT"],
  trl_completion: ["COMPLETION", "ABSCHLUSS"],
  trl_ticket_kind: ["TRADE TICKET", "TAUSCHTICKET"],
  trl_counter: ["COUNTEROFFER {n}", "GEGENANGEBOT {n}"],
  trl_trade: ["TRADE", "TAUSCH"],
  trl_gets: ["{name} gets", "{name} bekommt"],
  trl_nothing: ["nothing", "nichts"],
  trl_more: ["… and {n} more (in the code)", "… und {n} weitere (im Code enthalten)"],
  trl_total: ["TOTAL", "SUMME"],
  trl_money: ["+ {m} from {payer} to {payee}", "+ {m} von {payer} an {payee}"],
  trl_balance: ["BALANCE FOR {name}", "BILANZ FÜR {name}"],
  trl_prices: ["Prices: Cardmarket trend, no guarantee", "Preise: Cardmarket-Trend, ohne Gewähr"],
  trl_ticket: ["TICKET", "TICKET"],
  trl_redeem: ["Redeem: Bent°Corner → Trade → Import", "Einlösen: Bent°Corner → Tausch → Importieren"],
  // Trade offers (T3): offers.py STATUS_TEXT, qtrade.FOLDERS, the desktop's empty text without "New log → Trade ticket"
  // (no such log in the web) and the first sentence of the trade-file hint (the web has no count/money dialog there)
  of_title: ["Trade offers", "Tauschangebote"],
  tr_alerts: ["Price alerts", "Preisalarme"],   // the grey box on the Lists home (29.11.2026: not in the web yet)
  of_sub: ["Offers and counteroffers as tickets – accept, change, decline. Every trade has a trade ID.",
           "Angebote und Gegenangebote als Tickets – annehmen, ändern, ablehnen. Jeder Tausch hat eine Tausch-ID."],
  of_sent: ["Sent – waiting for an answer", "Gesendet – wartet auf Antwort"],
  of_received: ["Received – your answer", "Erhalten – deine Antwort"],
  of_accepted: ["Completed", "Abgeschlossen"],
  of_declined: ["Declined", "Abgelehnt"],
  of_withdrawn: ["Withdrawn", "Zurückgezogen"],
  of_closing: ["Accepted – book it", "Angenommen – buchen"],
  of_undelivered: ["Not delivered", "Nicht zugestellt"],   // sent through the mailbox, didn't arrive (lead 07.11.)   // the friend accepted through the mailbox (desktop offers.STATUS_TEXT)
  of_empty: ["No trade offers yet. In a trade with a friend: check cards → “Share as ticket”. A ticket from someone else: Import friend … (choose the image).",
             "Noch keine Tauschangebote. Im Tausch mit einem Freund: Karten anhaken → „Als Ticket teilen“. Ein Ticket von jemand anderem: Freund importieren … (Bild wählen)."],
  of_need_file: ["To add cards you need this friend's trade file (Import friend …).", "Für neue Karten brauchst du die Tausch-Datei dieses Freundes (Freund importieren …)."],
};
