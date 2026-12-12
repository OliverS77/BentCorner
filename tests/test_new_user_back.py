"""New users start with the card back Sternennacht (Oliver 04.12.2026 via Gordon, lead; the same way as the web, ports).
DEFAULT_BACK stays the Magic copy – what "never chosen" looks like, the fallback and friends without a back – so nobody
who never chose switches. Only the setup's profile step on a real first install preselects Sternennacht and stores it.

    python -m unittest tests.test_new_user_back
"""
import unittest
from unittest import mock

from system import userprofile
from ui import onboarding, scalper


def _ob(settings):
    ob = onboarding.Onboarding.__new__(onboarding.Onboarding)
    ob.s, ob.ctrl, ob.dlg = settings, mock.MagicMock(), None
    return ob


def _same(a, b):
    return userprofile.normalize(a) == userprofile.normalize(b)


class Constants(unittest.TestCase):
    def test_default_stays_magic_new_is_nacht(self):
        """The web export reads both (ports: "default" = mtg, "new_default" = nacht) – a later change must not slip."""
        self.assertIs(userprofile.DEFAULT_BACK, userprofile.GAME_PRESETS["mtg"])
        self.assertEqual(userprofile.PRESETS[0][0], "mtg")
        keys = {p[0]: p[2] for p in userprofile.PRESETS}
        self.assertIs(userprofile.NEW_USER_BACK, keys["nacht"])
        self.assertFalse(_same(userprofile.NEW_USER_BACK, userprofile.DEFAULT_BACK))


class NewInstall(unittest.TestCase):
    def test_first_install_preselects_nacht(self):
        s = {"onboarding": "profile"}
        self.assertIs(_ob(s)._start_back({}), userprofile.NEW_USER_BACK)

    def test_placeholder_from_ensure_counts_as_not_chosen(self):
        """Something called ensure() before the profile step (e.g. the mailbox): only the Magic placeholder – still new."""
        s = {"onboarding": "profile"}
        prof = userprofile.ensure(s)
        self.assertIs(_ob(s)._start_back(prof), userprofile.NEW_USER_BACK)

    def test_profile_step_stores_it_once(self):
        s = {"onboarding": "profile"}
        back = _ob(s)._start_back(userprofile.get(s) or {})
        userprofile.ensure(s, "", back)                       # what next_() does (also on „Skip“)
        self.assertTrue(_same(s["profile"]["back"], userprofile.NEW_USER_BACK))
        userprofile.ensure(s)                                 # later lazy calls keep it
        self.assertTrue(_same(s["profile"]["back"], userprofile.NEW_USER_BACK))

    def test_the_game_on_the_profile_step_flies_the_picked_back(self):
        with mock.patch.object(scalper, "ship_url", side_effect=lambda b: b), \
                mock.patch.object(scalper, "sprites", return_value={}):
            node = scalper.node(mock.MagicMock(), {}, back=userprofile.NEW_USER_BACK)
            self.assertIs(node["ship"], userprofile.NEW_USER_BACK)
            node = scalper.node(mock.MagicMock(), {})         # anywhere else without a profile: as before
            self.assertIs(node["ship"], userprofile.DEFAULT_BACK)


class NothingSwitches(unittest.TestCase):
    def test_existing_user_without_a_choice_keeps_magic(self):
        s = {"profile_asked": True}
        prof = userprofile.ensure(s)
        self.assertIs(prof["back"], userprofile.DEFAULT_BACK)
        self.assertIs(_ob(s)._start_back(prof), userprofile.DEFAULT_BACK)

    def test_existing_user_without_profile_keeps_magic(self):
        """„Who's scanning?“ (existing users without a profile) and every lazy ensure(): the old default."""
        self.assertIs(userprofile.ensure({})["back"], userprofile.DEFAULT_BACK)
        self.assertIs(_ob({"profile_asked": True})._start_back({}), userprofile.DEFAULT_BACK)

    def test_a_chosen_back_stays(self):
        pk = userprofile.GAME_PRESETS["pokemon"]
        self.assertIs(_ob({})._start_back({"id": "x", "back": pk}), pk)
        self.assertIs(_ob({"profile_asked": True})._start_back({"id": "x", "back": pk}), pk)

    def test_linking_and_backup_skip_the_profile_step(self):
        """Linking a device or loading a backup goes to „finish“ – the profile comes from there, the setup never picks
        a back; ensure() without a back keeps what arrived."""
        self.assertEqual(onboarding.BACK, {"restore": "have", "friends": "profile"})   # "join" is gone (D, 09.12.2026)
        for step in ("restore", "have"):
            ob = _ob({"onboarding": step})
            ob.st = {"more": False}
            ob.timer = mock.MagicMock()
            with mock.patch.object(onboarding.Onboarding, "_arrived", return_value=True), \
                    mock.patch.object(onboarding.QtCore.QTimer, "singleShot", side_effect=lambda ms, f: f()), \
                    mock.patch.object(onboarding.Onboarding, "go") as go:
                getattr(ob, "_" + step)(mock.MagicMock())
                go.assert_any_call("finish")
        s = {"profile": {"id": "x", "back": userprofile.DEFAULT_BACK}}   # arrived from the other device / the backup
        self.assertIs(userprofile.ensure(s)["back"], userprofile.DEFAULT_BACK)

    def test_friend_without_back_draws_magic(self):
        self.assertTrue(_same(None, userprofile.DEFAULT_BACK))
        self.assertTrue(_same("not a back", userprofile.DEFAULT_BACK))


class Sharing(unittest.TestCase):
    def test_only_the_magic_copy_never_leaves(self):
        self.assertIsNone(userprofile.shared_back({"back": userprofile.DEFAULT_BACK}))
        self.assertIsNone(userprofile.shared_back({}))
        self.assertEqual(userprofile.shared_back({"back": userprofile.NEW_USER_BACK}), userprofile.NEW_USER_BACK)
        pk = userprofile.GAME_PRESETS["pokemon"]
        self.assertEqual(userprofile.shared_back({"back": pk}), pk)   # a chosen game back: as today



class Mark(unittest.TestCase):
    """"new_back" (lead/ports 04.12.): a back nobody picked – only on this device."""
    def test_placeholder_and_first_install_are_marked_a_pick_is_not(self):
        s = {}
        self.assertTrue(userprofile.ensure(s).get(userprofile.NEW_BACK))            # the Magic placeholder
        s = {}
        userprofile.ensure(s, "", userprofile.NEW_USER_BACK, auto=True)              # Sternennacht left as it was
        self.assertTrue(s["profile"].get(userprofile.NEW_BACK))
        userprofile.ensure(s)                                                        # later lazy calls keep it
        self.assertTrue(s["profile"].get(userprofile.NEW_BACK))
        userprofile.ensure(s, back=userprofile.NEW_USER_BACK)                        # picked (also the same one)
        self.assertNotIn(userprofile.NEW_BACK, s["profile"])
        self.assertFalse(userprofile.unchosen_back(s["profile"]))

    def test_setup_marks_only_an_unchanged_preselection(self):
        for picked, marked in ((None, True), (userprofile.GAME_PRESETS["pokemon"], False)):
            s = {"onboarding": "profile"}
            ob = _ob(s)
            ob.st = {"name": "", "back": ob._start_back({}), "back_start": ob._start_back({}), "more": False,
                     "backs": False}
            if picked:
                ob.st["back"] = picked
            ui = mock.MagicMock()
            with mock.patch.object(onboarding.Onboarding, "go"):
                ob._profile(ui)
                edit = ui.edit.call_args
                edit[0][1]("")                                                       # Enter in the name field
            self.assertEqual(bool(s["profile"].get(userprofile.NEW_BACK)), marked, picked)

    def test_never_synced(self):
        from collection import syncops
        prof = {"id": "p", "name": "", "back": userprofile.NEW_USER_BACK, userprofile.NEW_BACK: True}
        self.assertEqual(set(syncops.explode("profile", prof)["me"]), {"id", "name", "back"})

    def test_join_page_says_nothing_for_an_unpicked_back(self):
        from net import sync_ctl
        here = {"name": "", "back": userprofile.NEW_USER_BACK, userprofile.NEW_BACK: True}
        there = {"name": "Oli", "back": userprofile.GAME_PRESETS["pokemon"]}
        self.assertFalse(sync_ctl.profile_differs(here, there))
        self.assertTrue(sync_ctl.profile_differs({"name": "", "back": userprofile.GAME_PRESETS["yugioh"]}, there))


class Joining(unittest.TestCase):
    """The first sync of a new device against an account (two devices over the in-memory vault of test_syncrun)."""
    def setUp(self):
        import tempfile
        from tests import test_syncrun as ts
        self.ts = ts
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.t = [1793600000000]
        self.vault = ts.FakeVault()
        clock = lambda: self.t[0]   # noqa: E731
        self.a = ts.Device(self.tmp.name, "a", self.vault, clock)
        self.b = ts.Device(self.tmp.name, "b", self.vault, clock)
        self.pk = userprofile.GAME_PRESETS["pokemon"]

    def account(self, back, name="Oli"):
        a = self.a
        a.settings["profile"] = {"id": "p1", "name": name, "back": back}
        a.eng.switch_on()
        a.sync()
        self.t[0] += 1000

    def join(self, prof, decks=False):
        b = self.b
        b.settings["profile"] = dict(prof, id="p1")
        if decks:   # both sides have data: the merge question, answered „merge“
            b.docs.write("mtg", "decks.json", {"decks": [self.ts.deck("d9", "Elves", [("s2", 1)])]})
            self.a.save_decks([self.ts.deck("d1", "Burn", [("s1", 3)])])
            self.a.sync()
        b.eng.switch_on()
        b.sync()
        self.t[0] += 1000
        self.a.sync()
        return b.settings["profile"], self.a.settings["profile"]

    def test_first_install_takes_the_accounts_back_and_name(self):
        for decks in (False, True):
            with self.subTest(decks=decks):
                self.setUp()
                self.account(self.pk)
                mine, theirs = self.join({"name": "", "back": userprofile.NEW_USER_BACK, userprofile.NEW_BACK: True},
                                         decks)
                self.assertEqual(mine["back"], self.pk)
                self.assertEqual(mine["name"], "Oli")
                self.assertNotIn(userprofile.NEW_BACK, mine)
                self.assertEqual((theirs["back"], theirs["name"]), (self.pk, "Oli"))   # nothing switched over there

    def test_old_placeholder_takes_the_accounts_back(self):
        self.account(self.pk)
        mine, theirs = self.join({"name": "Max", "back": userprofile.DEFAULT_BACK})
        self.assertEqual(mine["back"], self.pk)
        self.assertEqual(theirs["back"], self.pk)
        self.assertEqual(theirs["name"], "Max")   # a name given here still wins, as before

    def test_a_picked_back_still_wins(self):
        yg = userprofile.GAME_PRESETS["yugioh"]
        self.account(self.pk)
        mine, theirs = self.join({"name": "", "back": yg})
        self.assertEqual((mine["back"], theirs["back"]), (yg, yg))

    def test_account_without_a_back_stays_without(self):
        """The web stores null for „never chosen“: an unpicked Sternennacht must not go up as the account's back."""
        self.account(None, name="")
        mine, theirs = self.join({"name": "", "back": userprofile.NEW_USER_BACK, userprofile.NEW_BACK: True})
        self.assertIsNone(theirs.get("back"))
        self.assertNotEqual(mine.get("back"), userprofile.NEW_USER_BACK)

    def test_first_device_keeps_sternennacht(self):
        self.account(userprofile.NEW_USER_BACK, name="")
        self.a.settings["profile"][userprofile.NEW_BACK] = True
        self.assertEqual(self.a.settings["profile"]["back"], userprofile.NEW_USER_BACK)
        mine, theirs = self.join({"name": "", "back": userprofile.DEFAULT_BACK, userprofile.NEW_BACK: True})
        self.assertEqual((mine["back"], theirs["back"]), (userprofile.NEW_USER_BACK, userprofile.NEW_USER_BACK))

if __name__ == "__main__":
    unittest.main()
