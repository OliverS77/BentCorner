"""Weniger Text Runde 2 am PC (lead 30.11.2026; legal 29./30.11.; labs/_scanner/textliste-en/EN.md, labs/_library/
textliste/LISTE.md): one short line, the full text of before word for word behind a key – „More about it ›“, „The first
time ›“, „Not working? ›“, „How it works ›“ or an ⓘ – in place, no pop-up, PC = web.

    python -m unittest tests/test_less_text2.py
"""
import pathlib
import unittest

from locales import de
from tests.test_less_text import _UI, _texts
from ui import moretext

ROOT = pathlib.Path(__file__).resolve().parents[1]


def _src(path):
    return (ROOT / path).read_text("utf-8")


# (file, short line EN, German short line, a piece of the full text of before that must stay in the same file)
SPOTS = [
    ("ui/qsetpages.py", "Your phone films, the PC recognizes – everything stays in your network.",
     "Dein Handy filmt, der PC erkennt – alles bleibt in deinem Netz.", "Windows asks once about the firewall"),
    ("ui/qsetpages.py", "Online lookups name only the cards or decks you look up – no identifier.",
     "Online-Abfragen nennen nur Karten oder Decks, die du nachschlägst – ohne Kennung.", "No tracking."),   # legal 05.12.
    ("ui/qsetpages.py", "Searching and scanning run on your computer; card images come from the internet when you look at them.",
     "Suchen und Scannen laufen auf deinem Rechner; Kartenbilder kommen beim Anschauen aus dem Internet.",
     "Everything is in the <b>data</b> folder next to the program."),
    ("ui/qsetpages.py", "Your card back is the ship.", "Deine Kartenrückseite ist das Schiff.", "Your best score is saved."),
    ("ui/qimport.py", "Friends with an ID sync on their own.", "Freunde mit ID gleichen sich von selbst ab.",
     "You only need a file for friends without an ID"),
    ("ui/qimport.py", "Small enough for WhatsApp & co.", "Klein genug für WhatsApp & Co.",
     "send a new one later and their copy simply gets updated"),
    ("qml/pages/TradePage.qml", "⚠ Trade only with people you know – if you're under 18, talk to your parents first.",
     "⚠ Tausch nur mit Leuten, die du kennst – unter 18 vorher mit deinen Eltern sprechen.",
     "Don't give your address to people you only know online."),
    ("ui/qtrade.py", "No trade offers yet.", "Noch keine Tauschangebote.", "Share as ticket"),
    ("collection/deckcore.py", "The best candidates from your collection.", "Die besten Kandidaten aus deiner Sammlung.",
     "builds a rough draft from your cards only"),
    ("ui/qstudio.py", "Lots of cards or an artist? Write to us.", "Viele Karten oder Künstler? Schreib uns.",
     "You'll get a personal upload link"),
    ("ui/qstudio.py", "Still to confirm: send us a short note from the address people know you by.",
     "Noch bestätigen: Schreib uns kurz von der Adresse, unter der man dich kennt.", "One mail covers them all."),
    ("ui/statsview.py", "Scan or import cards – then you'll see their value here.",
     "Scanne oder importiere Karten – dann siehst du hier ihren Wert.", "what it's worth and what it's made of"),
    ("qml/pages/SessionsPage.qml", "No logs yet.", "Noch keine Logs.", "A log starts by itself with the first card you scan"),
    ("app.py", "Cards as before the trade.", "Karten wie vor dem Tausch.", "the cards you gave come back"),
    ("app.py", "The trade stays booked.", "Der Tausch bleibt gebucht.", "the trade stays valid, all cards stay as they are"),
]


class Spots(unittest.TestCase):
    def test_short_line_german_and_full_text_kept(self):
        for f, en, de_line, full in SPOTS:
            src = _src(f)
            self.assertIn(en, src, f)
            self.assertIn(full, src, f)                              # the text of before stays, behind the key
            self.assertEqual(de.TEXTS.get(en), de_line, en)

    def test_keys_german(self):
        want = {"More about it": "Mehr dazu", "The first time": "Beim ersten Mal", "Not working?": "Klappt nicht?",
                "How it works": "So geht's", "How it's calculated": "So wird gerechnet",
                "What counts as a pack": "Was als Pack zählt"}
        for en, de_key in want.items():
            self.assertEqual(de.TEXTS[en], de_key)

    def test_full_texts_still_translated(self):
        from ui import qsetpages, qtesting
        for en in (qsetpages.PHONE_FIRST, qsetpages.PHONE_STUCK, qtesting.CHANCE_NOTE):
            self.assertIn(en, de.TEXTS)

    def test_what_stays_fully_visible(self):
        """legal 29.11.: 4 scan data, 6 usage numbers, 14 card texts, 24 image rights – unchanged."""
        self.assertIn('"Send anonymous numbers (once a week, without identifier)"', _src("ui/qsetpages.py"))
        self.assertIn("We ask the artist – the card only becomes scannable once they say yes.", _src("ui/qstudio.py"))


class Folds(unittest.TestCase):
    def test_two_keys_fold_their_own_text(self):
        ui, mem = _UI(), {}
        parts = [(moretext.FIRST, "first text"), (moretext.STUCK, "stuck text")]
        node = moretext.folds(ui, mem, "phone", "line", parts, lambda: None)
        self.assertEqual(_texts(node), ["line", "The first time ▾", "Not working? ▾"])
        keys = [i for row in node["items"] if row["t"] == "row" for i in row["items"] if i["t"] == "button"]
        keys[1]["fn"]()
        node = moretext.folds(ui, mem, "phone", "line", parts, lambda: None)
        self.assertEqual(_texts(node), ["line", "The first time ▾", "Not working? ▴", "stuck text"])

    def test_info_key_with_word_and_bare(self):
        ui, mem = _UI(), {}
        node = moretext.folds(ui, mem, "c", "", [(moretext.INFO + "How it's calculated", "note")], lambda: None)
        self.assertEqual(_texts(node), ["ⓘ How it's calculated"])      # lead 30.11.: the word next to the ⓘ (22)
        node = moretext.folds(ui, mem, "p", "", [("ⓘ", "note", "What counts as a pack")], lambda: None)
        self.assertEqual(_texts(node), ["ⓘ"])                           # 25: only the ⓘ, the word is its label

    def test_more_unchanged(self):
        node = moretext.more(_UI(), {}, "k", "short", "full", lambda: None)
        self.assertEqual(_texts(node), ["short", "More about it ▾"])

    def test_chances_note_behind_info(self):
        from ui import qtesting
        ui = _UI()
        node = qtesting._chance_note(ui, {}, lambda: None)
        self.assertEqual(_texts(node), ["ⓘ How it's calculated"])
        self.assertEqual(_texts(qtesting._chance_note(ui, None, None)), [qtesting.CHANCE_NOTE])


class TrashAsk(unittest.TestCase):
    def test_lines_under_the_keys_and_the_paragraph_behind_more(self):
        src = _src("app.py")
        self.assertIn('("undo_trade", tr("Undo trade"), "active", tr("Cards as before the trade."))', src)
        self.assertIn('("keep", tr("To the trash, trade stays"), "", tr("The trade stays booked."))', src)
        self.assertIn("btns, informative=info, more=more)", src)


if __name__ == "__main__":
    unittest.main()
