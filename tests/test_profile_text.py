"""„Who's scanning?" (legal 16.11.): name and card back do NOT stay on the computer – they go out with a friend request
or its acceptance (net/relay.py request_friend/answer_friend) and with the sync to your own devices (syncops
"profile"). The sheet says legal's wording, never the old „stay on your computer" sentence.

    python -m unittest tests/test_profile_text.py
"""
import pathlib
import unittest

from locales import de

EN = "Others see your name and card back as soon as you send or accept a friend request."
DE = "Andere sehen Namen und Kartenrückseite, sobald du eine Freundschaftsanfrage schickst oder annimmst."


class ProfileText(unittest.TestCase):
    def test_legal_wording(self):
        src = pathlib.Path("system/userprofile.py").read_text("utf-8")
        self.assertIn(EN, src)
        self.assertNotIn("stay on your computer until you share", src)
        key = next(k for k in de.TEXTS if EN in k)
        self.assertTrue(de.TEXTS[key].endswith(DE))
        self.assertNotIn("bleibt auf deinem Rechner, bis du selbst etwas teilst", de.TEXTS[key])


class SamePlaces(unittest.TestCase):
    """legal 16.11. evening: „Who's scanning?“ and the profile say the SAME – the short line visible, the rest behind
    „More about it ›“ (never left out), and the old „stays on this computer“ is gone everywhere."""
    SHORT_DE = ("Ein Spitzname genügt. Andere sehen Namen und Kartenrückseite, sobald du eine Freundschaftsanfrage "
                "schickst oder annimmst.")
    MORE_DE = ("Bis dahin sieht niemand dein Profil. Ist der Abgleich deiner Geräte oder die Online-Sicherung "
               "eingeschaltet, geht dein Profil außerdem Ende-zu-Ende verschlüsselt über unseren Server an deine eigenen Geräte. "
               "Mehr dazu in der Datenschutzerklärung.")

    def test_wording(self):
        from system import userprofile
        self.assertEqual(userprofile.WHO_SHORT, "A nickname is fine. " + EN)
        self.assertEqual(userprofile.WHO_MORE, "Until then nobody sees your profile. If syncing your devices or the "
                         "online backup is switched on, your profile also travels end-to-end encrypted via our server to your own "
                         "devices. More in the privacy policy.")
        self.assertEqual(de.TEXTS[userprofile.WHO_SHORT], self.SHORT_DE)
        self.assertEqual(de.TEXTS[userprofile.WHO_MORE], self.MORE_DE)
        for t in (userprofile.WHO_SHORT, userprofile.WHO_MORE, de.TEXTS[userprofile.WHO_MORE]):
            self.assertNotIn("can't read", t)
            self.assertNotIn("nicht lesen", t)

    def test_both_places_the_same(self):
        from system import userprofile
        from ui import moretext

        class Ui:
            def note(self, t): return ("note", t)
            def button(self, t, fn, **k): return ("button", t, fn)
            def stretch(self): return ("stretch",)
            def row(self, items, **k): return ("row", items)
            def col(self, items, **k): return ("col", items)
            def label(self, t, **k): return ("label", t)
            def edit(self, *a, **k): return {"t": "edit"}
            def pixel(self, *a, **k): return ("pixel",)

        def texts(node):
            if isinstance(node, dict):
                return []
            if node[0] in ("note", "label", "button"):
                return [node[1]]
            out = []
            for c in (node[1] if node[0] in ("row", "col") else []):
                out += texts(c)
            return out
        mem = {"name": "", "back": userprofile.DEFAULT_BACK, "more:who": True}
        sheet = [t for n in userprofile.profile_items(Ui(), mem, lambda: None) for t in texts(n)]
        profile = texts(userprofile.who_note(Ui(), {"more:who": True}, lambda: None))
        self.assertIn(userprofile.WHO_SHORT, sheet)
        self.assertIn(userprofile.WHO_MORE, sheet)
        self.assertEqual([t for t in sheet if t in profile], profile)   # the sheet shows exactly the profile's note
        src = pathlib.Path("ui/qprofile.py").read_text("utf-8")
        self.assertIn("userprofile.who_note(", src)
        self.assertIn("This is how your friends see you.", src)   # stays (legal)
        self.assertTrue(moretext.is_open(mem, "who"))

    def test_old_sentence_gone(self):
        for path in ("ui/qprofile.py", "system/userprofile.py", "locales/de.py"):
            src = pathlib.Path(path).read_text("utf-8")
            self.assertNotIn("stays on this computer unless you share it yourself", src)
            self.assertNotIn("When you trade collections and wishlists with friends", src)


class DataPathLegal(unittest.TestCase):
    """legal 16.11. evening: the code warning is device-neutral (web alike); the privacy summary and Full Orbit's small
    print name the online backup and sync – word for word."""
    def test_code_warning(self):
        from ui import joinui
        self.assertEqual(joinui.JOIN_SAFE, "Only enter a code one of your own devices is showing right now – never one "
                         "someone sends you. This device then gets access to your whole online backup and your friends, "
                         "and its data is synced with your other devices.")
        self.assertEqual(de.TEXTS[joinui.JOIN_SAFE], "Gib hier nur einen Code ein, den eines deiner eigenen Geräte gerade "
                         "zeigt – nie einen, den dir jemand schickt. Dieses Gerät bekommt dann Zugang zu deiner ganzen "
                         "Online-Sicherung und deinen Freunden, und seine Daten werden mit deinen anderen Geräten "
                         "abgeglichen.")

    def test_privacy_summary(self):
        import app
        en = next(t for _k, t in app.LEGAL_TEXT if "Only in Full Orbit" in t)
        self.assertIn("Only in Full Orbit, which you turn on yourself: the exchange with friends (end-to-end encrypted), "
                      "the online backup and sync of your devices if you also turn them on there (end-to-end encrypted), "
                      "anonymous usage numbers if you also turn them on there (once a week, without any ID), and uploads "
                      "from the Scan Studio.", en)
        self.assertIn("der Austausch mit Freunden (Ende-zu-Ende verschlüsselt), die Online-Sicherung und der Abgleich "
                      "deiner Geräte, wenn du sie dort zusätzlich einschaltest (Ende-zu-Ende verschlüsselt), anonyme "
                      "Nutzungszahlen", de.TEXTS[en])

    def test_full_orbit_small_print(self):
        from system import orbit
        self.assertTrue(orbit.OUT["full"].endswith("the server can't read them. If you also switch on “Online backup "
                                                   "and sync” there: your online backup, end-to-end encrypted as well."))
        self.assertTrue(de.TEXTS[orbit.OUT["full"]].endswith("Schaltest du dort zusätzlich „Online-Sicherung und "
                                                             "Abgleich“ ein: deine Online-Sicherung, ebenfalls "
                                                             "Ende-zu-Ende verschlüsselt."))


if __name__ == "__main__":
    unittest.main()
