"""The one-time 13+ question for users from before (lead/legal 04.12.2026; web asks since 161): in Full Orbit, the Orbit
question already answered, no age answer on this device → ONE window with legal's sentence on top of the 13+ block, no
„Understood“ (legal 30.11.). Its mark „orbit_age_asked“ stays on the device like the answer: never synced, never in a
backup, never taken from one. Everyone else is never shown it.

    python -m unittest tests/test_orbit_age_once.py
"""
import json
import types
import unittest
from unittest import mock

from collection import syncops
from system import datastore, orbit
from tests.test_orbit_wahl import Ui, consents, kinds, walk

FULL_OLD = {"orbit": "near", "orbit_asked": True, "relay": {"on": True}}


class Due(unittest.TestCase):
    def due(self, **kw):
        s = dict(FULL_OLD, **kw)
        with mock.patch.object(orbit, "level", lambda st: "full" if (st.get("relay") or {}).get("on") else "near"):
            return orbit.age_once_due(s)

    def test_who_is_asked(self):
        self.assertTrue(self.due())                                                  # Full Orbit, from before, no answer
        self.assertFalse(self.due(orbit_age={"ok": True, "t": 1}))                    # answered here already
        self.assertFalse(self.due(orbit_age_asked=True))                              # asked once already
        self.assertFalse(self.due(orbit_asked=False))                                 # not asked yet: orbit_once does it
        self.assertFalse(self.due(relay={"on": False}))                               # not in Full Orbit
        self.assertFalse(self.due(first_setup=True))                                  # a new device in the setup


class Window(unittest.TestCase):
    def open(self, settings, due=True):
        import app
        shown, saved, pages = {}, [], []
        mw = types.SimpleNamespace(settings=settings, settings_changed=lambda: saved.append(1),
                                   stream=types.SimpleNamespace(show_page=lambda *a, **k: pages.append((a, k))))
        d = types.SimpleNamespace(form=types.SimpleNamespace(soon=lambda: None),
                                  close=lambda r: shown["close"](r))   # as qdialogs: closing runs on_close
        with mock.patch("ui.qdialogs.show", lambda title, build, **k: shown.update(build=build, title=title,
                                                                                 close=k.get("on_close"))), \
                mock.patch.object(orbit, "age_once_due", lambda s: due), mock.patch("ui.onboarding.active", lambda s: False):
            app.MainWindow.orbit_age_once(mw)
        if not shown:
            return None
        return types.SimpleNamespace(build=lambda: shown["build"](Ui(), d), close=shown["close"], title=shown["title"],
                                     saved=saved, pages=pages)

    def test_not_due_no_window(self):
        self.assertIsNone(self.open({}, due=False))

    def test_window_sentence_and_13plus_only(self):
        s = dict(FULL_OLD)
        w = self.open(s)
        items = w.build()
        self.assertEqual([k[0] for k in kinds(items)], ["age"])                      # only 13+, no „Understood“
        self.assertEqual([c["kw"].get("lead") for c in consents(items)], [orbit.SEE])  # legal's sentence on top
        self.assertFalse(consents(items)[0]["checked"])                              # never on beforehand
        done = [n for n in walk(items) if n["t"] == "button" and "Done" in n["texts"]][0]
        self.assertFalse(done["kw"].get("dim"))                                      # never locked: they share already
        consents(items)[0]["fn"](True)
        self.assertTrue(orbit.age_ok(s))                                             # the yes is stored
        self.assertNotIn("orbit_age_asked", s)
        w.close("ok")
        self.assertTrue(s["orbit_age_asked"])                                        # asked once – never again
        self.assertTrue(w.saved)

    def test_terms_own_note_and_leave_link(self):
        """legal 04.12. (way a): the terms line as when turning Full Orbit on, the window's own grey line (the settings
        keep AGE_NOTE); lead: „Switch Full Orbit off ›“ closes (mark set) and goes to Settings → Friends & privacy."""
        s = dict(FULL_OLD)
        w = self.open(s)
        c = consents(w.build())[0]
        self.assertIn("nutzung.html", c["kw"].get("head") or "")                    # terms of use
        self.assertEqual(c["kw"].get("note"), orbit.AGE_NOTE_ONCE)
        self.assertIn("Settings → Friends & privacy", orbit.AGE_NOTE_ONCE)           # the page's name as in the code
        link = [n for n in walk(w.build()) if n["t"] == "button" and orbit.LEAVE_LINK in n["texts"]][0]
        link["fn"]()
        self.assertTrue(s["orbit_age_asked"])                                        # closed: asked once
        self.assertEqual(w.pages, [(("settings",), {"tab": "privacy", "back": True})])
        self.assertFalse(orbit.age_ok(s))                                            # the level isn't touched here

    def test_german(self):
        from locales import de
        self.assertEqual(de.TEXTS[orbit.LEAVE_LINK], "Ganzen Orbit ausschalten ›")
        self.assertIn("Einstellungen → Freunde & Privatsphäre", de.TEXTS[orbit.AGE_NOTE_ONCE])
        self.assertEqual(de.TEXTS["Friends & privacy"], "Freunde & Privatsphäre")      # the page is really called so

    def test_closed_without_yes_not_again(self):
        s = dict(FULL_OLD)
        w = self.open(s)
        w.close(None)
        self.assertTrue(s["orbit_age_asked"])
        self.assertFalse(orbit.age_ok(s))                                            # settings/profile keep asking


class StaysOnDevice(unittest.TestCase):
    def test_never_synced(self):
        self.assertIn("orbit_age_asked", syncops.LOCAL_SETTINGS)
        with open("docs/web/sync-vectors.json", encoding="utf-8") as f:
            vec = json.load(f)
        self.assertIn("orbit_age_asked", vec["local_settings"])                     # the web's list says the same

    def test_never_in_a_backup_and_never_from_one(self):
        self.assertIn("orbit_age_asked", datastore.NOT_IN_BACKUP)
        new = datastore.restorable_settings(json.dumps({"orbit_age_asked": True, "game": "mtg"}), {})
        self.assertNotIn("orbit_age_asked", new)                                     # not taken from a backup
        new = datastore.restorable_settings(json.dumps({"game": "mtg"}), {"orbit_age_asked": True})
        self.assertTrue(new["orbit_age_asked"])                                      # this device keeps its mark
        with mock.patch.object(datastore, "SETTINGS") as f:
            f.read_text.return_value = json.dumps({"orbit_age_asked": True, "orbit_age": {"ok": True}, "lang": "de"})
            self.assertEqual(json.loads(datastore.backup_settings_text()), {"lang": "de"})
