"""Switching into another account from the running app (Oliver 10.12.2026, legal 10.12.,
docs/entscheidungen/konto-wechseln.md): merge takes only collection, lists, decks, binders, alarms along – friends,
trades, inbox and profile stay out and nothing of them goes up; the controller deletes or leaves the old account first
and switches only when that worked; the page's key field, sentence and three keys.

    python -m unittest tests.test_account_switch
"""
import json
import pathlib
import tempfile
import types
import unittest
from unittest import mock

from collection import syncrun
from tests.test_join_flags import Docs, EmptyVault


def _engine(tmp, settings):
    docs = Docs(settings, tmp)
    (tmp / "data" / "mtg").mkdir(parents=True)
    deck = {"decks": [{"id": "d1", "name": "My deck", "cards": []}]}
    (tmp / "data" / "mtg" / "decks.json").write_text(json.dumps(deck), "utf-8")
    e = syncrun.Engine(tmp, settings, docs=docs, client=EmptyVault(), now=lambda: 1_800_000_000_000)
    e.meta.update(on=True, dev="abcd", seeded=True, version=7)
    e._save()
    return e


def _settings():
    return {"relay": {"seed": "NEW", "friends": {"addr-ann": {"status": "ok", "peer": {"name": "Ann", "back": "b1"}}}},
            "profile": {"name": "Me", "back": "mine"}, "inbox": [{"id": "m1", "t": 1, "title": "hi", "text": "x"}]}


class EngineFilter(unittest.TestCase):
    def test_merge_seeds_only_the_switch_kinds(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = pathlib.Path(tmp)
            s = _settings()
            e = _engine(tmp, s)
            e.switch_off()
            e.switch_into("merge")
            self.assertFalse(e.meta.get("seeded"))
            self.assertEqual(e.meta.get("version"), 0)            # against the new vault from its start
            self.assertTrue(e.meta.get("join_merge"))
            self.assertEqual(e.meta.get("aside_next", {}).get("why"), "merge")   # own state aside first
            e.fetch()
            sent = {o["c"].split("/")[1] for o in e.pending}
            self.assertIn("decks", sent)
            for kind in ("friends", "profile", "inbox"):
                self.assertNotIn(kind, sent, kind)
            self.assertNotIn("join_only", e.meta)                 # used up with this join
            e.write_back()
            self.assertFalse(s["relay"].get("friends"), "the old ID's friends are gone here (only in the copy)")
            got = json.loads((tmp / "data" / "mtg" / "decks.json").read_text("utf-8"))
            self.assertEqual([d["name"] for d in got["decks"]], ["My deck"])

    def test_theirs_asks_nothing_and_sets_aside(self):
        with tempfile.TemporaryDirectory() as tmp:
            e = _engine(pathlib.Path(tmp), _settings())
            e.switch_off()
            e.switch_into("theirs")
            self.assertTrue(e.meta.get("join_theirs"))
            self.assertNotIn("join_only", e.meta)
            self.assertEqual(e.meta.get("aside_next", {}).get("why"), "theirs")

    def test_switch_kinds_are_known(self):
        from collection import syncops
        for k in syncrun.SWITCH_KINDS:
            self.assertIn(k, syncops.SCHEMA)
        for k in ("friends", "friendlibs", "friendnotes", "friendfolders", "profile", "offers", "pending",
                  "friendboards", "inbox", "devices", "codeshared"):
            self.assertNotIn(k, syncrun.SWITCH_KINDS)


class Controller(unittest.TestCase):
    def setUp(self):
        from net import account_ctl
        self.mod = account_ctl
        cls = next(v for v in vars(account_ctl).values() if isinstance(v, type) and hasattr(v, "account_switch"))
        self.c = cls.__new__(cls)
        self.c.settings = {"relay": {"seed": "OLD", "on": True, "registered": 1}}
        self.c.sync_status = {}
        self.calls = []
        eng = types.SimpleNamespace(on=lambda: True, meta={"seeded": True}, drop_self=lambda: self.calls.append("drop"),
                                    push=lambda: self.calls.append("push"), switch_off=lambda: self.calls.append("off"),
                                    switch_into=lambda k: self.calls.append(("into", k)))
        self.c.sync_engine = eng
        self.c._sync_changed = lambda: None
        self.c.settings_changed = lambda: None
        self.c.sync_setup = lambda: None
        self.c.sync_now = lambda manual=False: self.calls.append("sync")
        self.c._code_valid = lambda: "OLDKEY"
        self.c._sync_bg = lambda step, fn: self._run(step, fn)

    def _run(self, step, fn):
        try:
            res, err = fn(), None
        except Exception as e:  # noqa: BLE001
            res, err = None, e
        self.c._acct_done(step, res, err)

    def _check(self, rows, seed="NEW"):
        from net import devkeys, vault
        with mock.patch.object(syncrun, "available", lambda: True), \
                mock.patch.object(vault, "rescue_fetch", lambda s, code: seed), \
                mock.patch.object(devkeys, "mine", lambda create=False: {"dev_id": "me"}), \
                mock.patch.object(devkeys, "listing", lambda s: {"list": rows}):
            self.c.account_switch_check("K7QMR 4RXTW 9WHCB 2NPAF 6JDLE")

    def _go(self, kind, ok=True, leave=None):
        from net import codestore, devkeys, forget
        from system import datastore
        r = forget.Result(forget.DELETED if ok else forget.FAILED, "")
        with mock.patch.object(datastore, "remove_copy", lambda: pathlib.Path("copy")), \
                mock.patch.object(forget, "delete_server", lambda s, notify=True, **kw: self.calls.append(("forget", notify, kw)) or r), \
                mock.patch.object(devkeys, "leave", leave or (lambda s: self.calls.append("leave") or True)), \
                mock.patch.object(devkeys, "mine", lambda create=False: {"dev_id": "me"}), \
                mock.patch.object(codestore, "save", lambda code, info=None: self.calls.append(("store", code))), \
                mock.patch.object(syncrun, "available", lambda: True):
            self.c.account_switch(kind)

    def test_wrong_key_changes_nothing(self):
        from net import pairing
        from net import devkeys, vault

        def bad(s, code):
            raise pairing.PairError("x")
        with mock.patch.object(syncrun, "available", lambda: True), mock.patch.object(vault, "rescue_fetch", bad):
            self.c.account_switch_check("nope")
        self.assertEqual(self.c.sync_status["switch"], "wrong")
        self.assertEqual(self.c.settings["relay"]["seed"], "OLD")

    def test_same_account(self):
        self._check([], seed="OLD")
        self.assertEqual(self.c.sync_status["switch"], "same")

    def test_offline_check_is_no_switch(self):
        from net import vault

        def off(s, code):
            raise OSError("offline")
        with mock.patch.object(syncrun, "available", lambda: True), mock.patch.object(vault, "rescue_fetch", off):
            self.c.account_switch_check("K7QMR")
        self.assertEqual(self.c.sync_status["switch"], "failed")

    def test_only_device_deletes_the_old_account_fully_then_switches(self):
        self._check([{"dev_id": "me"}])
        self.assertEqual(self.c.sync_status["switch"], "ask")
        self.assertTrue(self.c.sync_status["switch_only"])
        self._go("merge")
        forget_calls = [x for x in self.calls if isinstance(x, tuple) and x[0] == "forget"]
        self.assertEqual(forget_calls, [("forget", True, {"guard_code": "OLDKEY"})])   # with the friends told
        self.assertNotIn("leave", self.calls)
        self.assertEqual(self.c.settings["relay"]["seed"], "NEW")
        self.assertTrue(self.c.settings["relay"]["on"])           # friends stay possible on the new ID
        self.assertNotIn("registered", self.c.settings["relay"])
        self.assertIn(("store", "K7QMR 4RXTW 9WHCB 2NPAF 6JDLE"), self.calls)   # the new key replaces the old one
        self.assertIn(("into", "merge"), self.calls)
        self.assertLess(self.calls.index("off"), self.calls.index(("into", "merge")))
        self.assertIn("sync", self.calls)
        self.assertNotIn("switch", self.c.sync_status)

    def test_other_devices_sign_out_without_emptying(self):
        self._check([{"dev_id": "me"}, {"dev_id": "laptop"}])
        self.assertFalse(self.c.sync_status["switch_only"])
        self._go("theirs")
        self.assertEqual(self.calls[:3], ["drop", "push", "leave"])
        self.assertFalse([x for x in self.calls if isinstance(x, tuple) and x[0] == "forget"])
        self.assertIn(("into", "theirs"), self.calls)
        self.assertEqual(self.c.settings["relay"]["seed"], "NEW")
        self.assertEqual(self.c._rescue_guard, "K7QMR 4RXTW 9WHCB 2NPAF 6JDLE")   # E2E 10.12.: joins with the typed key

    def test_not_in_the_old_registry_is_no_failure(self):
        """E2E 10.12.: a device not (any more) in the old account's device list - the box answers 403 to the leave."""
        from net import vault

        def gone(s):
            self.calls.append("leave")
            raise vault.VaultError(403, "not registered")
        self._check([{"dev_id": "me"}, {"dev_id": "laptop"}])
        self._go("theirs", leave=gone)
        self.assertIn(("into", "theirs"), self.calls)
        self.assertEqual(self.c.settings["relay"]["seed"], "NEW")

    def test_leave_offline_switches_nothing(self):
        def off(s):
            raise OSError("offline")
        self._check([{"dev_id": "me"}, {"dev_id": "laptop"}])
        self._go("theirs", leave=off)
        self.assertEqual(self.c.sync_status["switch"], "failed")
        self.assertEqual(self.c.settings["relay"]["seed"], "OLD")

    def test_delete_failing_switches_nothing(self):
        self._check([{"dev_id": "me"}])
        self._go("merge", ok=False)
        self.assertEqual(self.c.sync_status["switch"], "failed")
        self.assertEqual(self.c.settings["relay"]["seed"], "OLD")
        self.assertFalse([x for x in self.calls if isinstance(x, tuple) and x[0] in ("into", "store")])

    def test_copy_of_a_failed_try_goes_after_30_days(self):
        """legal 10.12.: the copy is made before the old account is touched - also kept when the switch then fails
        (no connection). It must go for good after its 30 days like every remove copy (prune_removed at each start)."""
        import time as _t
        from net import devkeys, forget
        from system import datastore
        from tests.test_remove_wipe import Home
        with Home():
            self._check([{"dev_id": "me"}])
            r = forget.Result(forget.FAILED, "")
            with mock.patch.object(forget, "delete_server", lambda s, notify=True, **kw: r), \
                    mock.patch.object(devkeys, "mine", lambda create=False: {"dev_id": "me"}), \
                    mock.patch.object(syncrun, "available", lambda: True):
                self.c.account_switch("merge")
            self.assertEqual(self.c.sync_status["switch"], "failed")
            self.assertEqual(len(datastore.removed_copies()), 1)
            now = _t.time()
            self.assertEqual(datastore.prune_removed(now=now + 29 * 86400), 0)
            self.assertEqual(datastore.prune_removed(now=now + 31 * 86400), 1)
            self.assertEqual(list(datastore.REMOVED.iterdir()), [])

    def test_no_copy_nothing_happens(self):
        from system import datastore
        self._check([{"dev_id": "me"}])
        with mock.patch.object(datastore, "remove_copy", lambda: None):
            self.c.account_switch("merge")
        self.assertEqual(self.c.sync_status["switch"], "copy_failed")
        self.assertEqual(self.c.settings["relay"]["seed"], "OLD")
        self.assertEqual(self.calls, [])


class Page(unittest.TestCase):
    def test_texts_legal_word_for_word(self):
        from ui import accountui as A
        from locales import de
        self.assertEqual(A.SWITCH_ONLY, "This device switches to the other account. Your previous account is deleted "
                         "online completely – your friends there too. This can't be undone.")
        self.assertEqual(de.TEXTS[A.SWITCH_ONLY], "Dieses Gerät wechselt in das andere Konto. Dein bisheriges Konto "
                         "wird dabei online ganz gelöscht – auch deine Freunde dort. Das lässt sich nicht zurückholen.")
        self.assertEqual(de.TEXTS[A.SWITCH_SMALL[0]], "Zusammenführen: Sammlung, Listen, Decks, Binder und Alarme "
                         "kommen mit – Freunde, Tausche und Profil nicht. Alle Geräte im anderen Konto bekommen sie.")
        self.assertEqual(de.TEXTS[A.SWITCH_FAILED], "Keine Verbindung. Nichts gelöscht, kein Wechsel.")
        for t in (A.SWITCH_LINK, A.SWITCH_OTHERS, A.SWITCH_MERGE, A.SWITCH_THEIRS, *A.SWITCH_SMALL, A.SWITCH_SAME,
                  A.SWITCH_BUSY):
            self.assertIn(t, de.TEXTS, t)
            self.assertIn(t, A.TEXTS)

    def _items(self, status, mem=None):
        from tests.test_device_switch import UI
        from ui import accountui as A
        calls = []
        ctrl = types.SimpleNamespace(sync_status=status, account_switch=lambda k: calls.append(("go", k)),
                                     account_switch_cancel=lambda: calls.append("cancel"),
                                     account_switch_check=lambda c: calls.append(("check", c)))
        mem = {} if mem is None else mem
        return A.switch_items(UI(), ctrl, mem, lambda: None), calls, mem

    def test_closed_is_one_link(self):
        items, _, mem = self._items({})
        self.assertEqual(len(items), 1)
        self.assertIn("Sign in with another", json.dumps(items, default=str))

    def test_ask_shows_sentence_and_three_keys(self):
        from ui import accountui as A
        for only, line in ((True, A.SWITCH_ONLY), (False, A.SWITCH_OTHERS)):
            items, calls, _ = self._items({"switch": "ask", "switch_only": only}, {"open": True})
            text = json.dumps(items, default=str, ensure_ascii=False)
            self.assertIn(line.split(".")[1].strip()[:20], text)
            for k in (A.SWITCH_MERGE, A.SWITCH_THEIRS, A.CANCEL, *A.SWITCH_SMALL):
                self.assertIn(k, text)
