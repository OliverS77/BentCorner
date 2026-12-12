"""Koppeln neu (08.12.2026): the account controller – create, new code, sign in, store once, delete, remove without a
code, the lock answers, the account state with its signal. Network stubbed; a minimal host instead of the window.

    python -m unittest tests/test_account_ctl.py
"""
import pathlib
import tempfile
import unittest
from unittest import mock

from net import account_ctl, codestore, pairing
from net.vault import VaultError


class _Engine:
    def __init__(self):
        self.meta, self._on = {}, False
        import threading
        self.lock = threading.Lock()

    def on(self):
        return self._on

    def switch_on(self):
        self._on = True

    def switch_off(self):
        self._on = False

    def deleted_here(self):
        self._on = False
        self.meta.update(restore=True, snap_next=True)

    def _save(self):
        pass

    def devices(self):
        return [{"rid": "dme", "name": "PC", "n": 1}, {"rid": "dphone", "name": None, "n": 2},
                {"rid": "dlap", "name": "Laptop", "n": 3}]


class Host(account_ctl.AccountControl):
    def __init__(self):
        self.settings = {"relay": {"seed": "SEED"}}
        self.sync_status = {}
        self.sync_engine = _Engine()
        self.signals = []
        self.emptied = []
        self.removed = []
        self.guard = False

    # what SyncControl / DevicesControl give in the app
    def _sync_bg(self, step, fn):
        try:
            res, err = fn(), None
        except Exception as e:  # noqa: BLE001
            res, err = None, e
        self._acct_done(step, res, err)

    def _sync_changed(self):
        self._account_fill()
        self.signals.append(dict(self.sync_status))

    def settings_changed(self):
        pass

    def sync_setup(self):
        pass

    def sync_now(self, manual=False):
        pass

    def guard_on(self):
        return self.guard

    def _empty_device(self, copy=None, mark=None):
        self.emptied.append(mark)

    def sync_remove(self, dev, guard=None, no_code_ok=False):
        self.removed.append((dev, guard, no_code_ok))


class _Box:
    def __init__(self, test, t=0, by=""):
        self.test, self.t, self.by, self.fail, self.n = test, t, by, 0, 0
        self.changed_before_put = None   # (t, by): another device sets a code between our guard/set and rescue/put
        self.enrolled = True    # False: box c1219d8 with no device yet – with a key set, writes need its signature
        self.key = None         # the key the box holds (only for the enrol check)
        self.events = []

    def register(self, settings, invite_=None, guard_code=None, keys=None, first=False):
        self.events.append(("register", guard_code))
        if self.enrolled:
            return "ok"
        if self.t and (guard_code is None or (self.key is not None and guard_code != self.key)):
            raise VaultError(403, "key needed", {"main_required": True, **({"guard_wrong": True} if guard_code else {})})
        self.enrolled = True
        return "ok"

    def _check(self, if_t):
        if if_t is not None and int(if_t) != self.t:
            raise VaultError(409, "changed", {"guard_changed": True, "guard": {"set": True, "t": self.t, "by": self.by}})

    def ask(self, settings):
        return {"guard": {"set": True, "t": self.t, "by": self.by} if self.t else None}

    def set_code(self, settings, code, old=None, keys=None, if_t=None):
        self._check(if_t)
        self.events.append(("set", None))
        self.test.olds.append(old)
        self.t, self.by, self.key = max(self.t + 1, 1796700000), "dme", code
        return {"ok": True, "t": self.t}

    def rescue_put(self, settings, code, keys=None, main=True, if_t=None):
        self.test.assertFalse(main)
        if self.changed_before_put:
            self.t, self.by = self.changed_before_put
            self.changed_before_put = None
        self._check(if_t)
        if not self.enrolled and self.t:   # no device, key set, no sig_main (library find 09.12.)
            raise VaultError(403, "key needed", {"main_required": True})
        self.events.append(("put", None))
        self.n += 1
        self.test.puts.append((code, if_t))
        if self.n <= self.fail:
            raise VaultError(409, "taken", {})
        return {"ok": True}

    def __enter__(self):
        self.ps = [mock.patch("net.poll.ask", self.ask), mock.patch("net.guard.set_code", self.set_code),
                   mock.patch("net.vault.rescue_put", self.rescue_put),
                   mock.patch("net.pairing.code_keys", lambda c, salt: {"salt": salt}),
                   mock.patch("net.devkeys.register", self.register)]
        for p in self.ps:
            p.start()
        return self

    def __exit__(self, *a):
        for p in self.ps:
            p.stop()


class AccountTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.patches = [mock.patch("system.datahome.HOME", pathlib.Path(self.tmp.name)),
                        mock.patch("collection.syncrun.available", lambda: True),
                        mock.patch("net.devkeys.mine", lambda create=True: {"dev_id": "dme"}),
                        mock.patch("net.relay._signing", lambda s: None),
                        mock.patch("net.devkeys.registered", lambda s: False)]
        for p in self.patches:
            p.start()
        self.h = Host()
        self.puts, self.olds = [], []

    def tearDown(self):
        for p in self.patches:
            p.stop()
        self.tmp.cleanup()

    def _put(self, fail=0, box=None):
        """A fake box (koppel-neu fcb433d): guard.t moves with every guard/set; if_t must match on set and put."""
        box = box or _Box(self)
        box.fail = fail
        return box

    def test_create_stores_and_turns_on(self):
        with self._put():
            self.h.account_create()
        st = self.h.sync_status
        self.assertEqual(st["create"], "ok")
        self.assertEqual(st["account"], "on")
        code = codestore.code()
        self.assertEqual(self.puts, [(code, 1796700000)])   # the envelope with the t guard/set gave
        self.assertFalse(codestore.load()["pending"])
        self.assertEqual(self.h.account_code(), codestore.pretty(code))
        self.assertEqual(codestore.load()["by"], "dme")
        self.assertTrue(self.h.sync_engine.on())

    def test_taken_rerolls_silently(self):
        with self._put(fail=2):
            self.h.account_create()
        self.assertEqual(self.h.sync_status["create"], "ok")
        self.assertEqual(len({c for c, _ in self.puts}), 3)   # three different codes
        self.assertEqual([t for _, t in self.puts], [1796700000, 1796700001, 1796700002])   # if_t chained
        with self._put(fail=9):
            self.h.account_new_code()
        self.assertEqual(self.h.sync_status["new_code"], "error")

    def _no_upkeep(self):
        """The check at the next chance is held back (in the app it runs in the background, maybe still offline)."""
        return mock.patch.object(self.h, "_account_upkeep", lambda rec: None)

    def _lost(self, box, took):
        """guard/set whose answer gets lost (status 0, sent): took = the box did set it."""
        real = box.set_code

        def lost(settings, code, old=None, keys=None, if_t=None):
            if took:
                real(settings, code, old, keys, if_t)
            e = VaultError(0, "unreachable")
            e.sent = True
            raise e
        return lost

    def test_lost_answer_key_took_effect(self):
        """D 1a (legal 09.12.): the box set the key, the answer got lost – the key is kept and counts after a check."""
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code(), {"t": 0})
        old = codestore.code()
        box = self._put()
        with box, mock.patch("net.guard.set_code", self._lost(box, True)), self._no_upkeep():
            self.h.account_new_code()
        self.assertEqual(self.h.sync_status["why"], "unclear")
        self.assertEqual(codestore.code(), old)               # not yet: unclear
        self.assertIsNotNone(codestore.next_load())           # but kept
        sent = codestore.next_load()["code"]
        with box:
            self.h._account_fill()                            # next chance: ask the box
        self.assertEqual(codestore.code(), sent)              # it took effect: now the key here
        self.assertIsNone(codestore.next_load())
        self.assertFalse(codestore.load()["pending"])         # and its envelope went up
        self.assertEqual(self.puts[-1][0], sent)

    def test_lost_answer_key_did_not_take_effect(self):
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code(), {"t": 0})
        old = codestore.code()
        box = self._put()
        with box, mock.patch("net.guard.set_code", self._lost(box, False)), self._no_upkeep():
            self.h.account_new_code()
        self.assertIsNotNone(codestore.next_load())
        with box:
            self.h._account_fill()
        self.assertIsNone(codestore.next_load())              # forgotten
        self.assertEqual(codestore.code(), old)               # the old key stays

    def test_try_again_after_lost_answer_makes_no_second_key(self):
        """„Try again“ after unclear: the key that did take effect is finished, not a second one (the hour lock)."""
        box = self._put()
        with box, mock.patch("net.guard.set_code", self._lost(box, True)), self._no_upkeep():
            self.h.account_create()
        sent = codestore.next_load()["code"]
        self.h._acct_upkeep_done = True                       # the retry button comes first
        n = len(self.olds)
        with box:
            self.h.account_create()
        self.assertEqual(self.h.sync_status["create"], "ok")
        self.assertEqual(codestore.code(), sent)
        self.assertEqual(len(self.olds), n)                   # no second guard/set

    def test_box_says_no_forgets_at_once(self):
        def no(settings, code, old=None, keys=None, if_t=None):
            raise VaultError(429, "wait", {"code_wait": True, "retry_after": 3000})
        with self._put(), mock.patch("net.guard.set_code", no):
            self.h.account_new_code()
        self.assertIsNone(codestore.next_load())
        self.assertEqual(self.h.sync_status["why"], "other")

    # ---------- D 3/4, V1 (legal c, c1, c2, e; 09.12.) ----------
    def _on(self):
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code(), {"t": 0})
        return codestore.code()

    def test_rotate_after_remove(self):
        old = self._on()
        with self._put():
            self.h.key_rotate_after_remove()
        self.assertNotEqual(codestore.code(), old)
        self.assertNotIn("key_due", self.h.settings)
        self.assertEqual(self.h.settings["code_note"], "renew")   # the page with the new key until noted
        self.assertEqual(self.h.sync_status["key_due"], 0)

    def test_rotate_hour_lock_waits_and_tries_again(self):
        """c1/c2: the window passed (429) – key_due = the box's „until“, shown; tried again by itself when it's time."""
        old = self._on()

        def wait(settings, code, old=None, keys=None, if_t=None):
            raise VaultError(429, "wait", {"code_wait": True, "retry_after": 1800, "until": 1796703600})
        with self._put(), mock.patch("net.guard.set_code", wait):
            self.h.key_rotate_after_remove()
        self.assertEqual(self.h.settings["key_due"], 1796703600)
        self.assertEqual(self.h.sync_status["key_due"], 1796703600)
        self.assertEqual(codestore.code(), old)                    # until then the old one is valid
        with self._put(), mock.patch("time.time", lambda: 1796703601):
            self.h._key_rotate_due()
        self.assertNotIn("key_due", self.h.settings)
        self.assertNotEqual(codestore.code(), old)

    def test_rotate_offline_retries_later(self):
        self._on()

        def down(settings, code, old=None, keys=None, if_t=None):
            raise VaultError(0, "unreachable")
        with self._put(), mock.patch("net.guard.set_code", down), mock.patch("time.time", lambda: 1796700000):
            self.h.key_rotate_after_remove()
        self.assertEqual(self.h.settings["key_due"], 1796700000 + account_ctl.KEY_RETRY_S)
        with mock.patch("time.time", lambda: 1796700010):
            calls = []
            with mock.patch.object(self.h, "_key_rotate", lambda: calls.append(1)):
                self.h._key_rotate_due()
            self.assertEqual(calls, [])                            # not yet

    def test_new_key_by_hand_hour_lock(self):
        """D 4: 429 code_wait on „New account key“ -> code_wait_until (library: „again from hh:mm“)."""
        self._on()

        def wait(settings, code, old=None, keys=None, if_t=None):
            raise VaultError(429, "wait", {"code_wait": True, "retry_after": 1800, "until": 4102444800})
        with self._put(), mock.patch("net.guard.set_code", wait):
            self.h.account_new_code()
        self.assertEqual(self.h.sync_status["new_code"], "error")
        self.assertEqual(self.h.sync_status["code_wait_until"], 4102444800)
        self.assertEqual(self.h.sync_status["text"], "")   # never „Enough syncing for today“ (that's the sync's 429)

    def test_own_new_key_locks_at_once_with_box_time(self):
        """library/legal 09.12.: right after an own new key „again from hh:mm“ – from the box's t, not the PC clock;
        it survives a restart (settings) and is over after the hour."""
        self._on()
        with self._put(), mock.patch("time.time", lambda: 1796000000):   # PC clock far off the box's t
            self.h.account_new_code()
            self.assertEqual(self.h.sync_status["new_code"], "ok")
            self.assertEqual(self.h.sync_status["code_wait_until"], 1796700000 + 3600)
        self.assertEqual(self.h.settings["relay"]["code_wait_until"], 1796700000 + 3600)
        with mock.patch("time.time", lambda: 1796700000 + 3600):
            self.h._account_fill()
        self.assertEqual(self.h.sync_status["code_wait_until"], 0)

    def test_automatic_new_key_locks_too(self):
        self._on()
        with self._put(), mock.patch("time.time", lambda: 1796700000):
            self.h.key_rotate_after_remove()
            self.h._account_fill()
        self.assertEqual(self.h.sync_status["code_wait_until"], 1796700000 + 3600)

    def test_a_later_429_time_wins(self):
        self._on()
        self.h.settings["relay"]["code_wait_until"] = 1796703600

        def wait(settings, code, old=None, keys=None, if_t=None):
            raise VaultError(429, "wait", {"code_wait": True, "retry_after": 600, "until": 1796701200})
        with self._put(), mock.patch("net.guard.set_code", wait), mock.patch("time.time", lambda: 1796700600):
            self.h.account_new_code()
            self.assertEqual(self.h.sync_status["code_wait_until"], 1796701200)
        self.assertEqual(self.h.settings["relay"]["code_wait_until"], 1796701200)

    def test_box_without_t_sets_no_lock(self):
        self._on()
        box = self._put()
        plain = box.set_code

        def old_box(*a, **kw):
            plain(*a, **kw)
            return {"ok": True}
        with box, mock.patch("net.guard.set_code", old_box), mock.patch("time.time", lambda: 1796000000):
            self.h.account_new_code()
            self.assertEqual(self.h.sync_status["new_code"], "ok")
            self.assertEqual(self.h.sync_status["code_wait_until"], 0)
        self.assertNotIn("code_wait_until", self.h.settings["relay"])

    def test_new_devices_until_ok(self):
        """V1 (legal e): a device that joined shows on the others until „OK“; devices from before: no notice."""
        self.h.settings["sync_backup"] = True
        rows = [{"dev": "d1", "name": "PC", "n": 1, "me": True}, {"dev": "d2", "name": None, "n": 2, "me": False}]
        self.h.sync_engine.devices = lambda: rows
        badges = []
        self.h.autobackup_badge = lambda: badges.append(1)
        self.h._account_fill()
        self.assertEqual(self.h.sync_status["new_devices"], [])   # the first time: what is there counts as seen
        rows.append({"dev": "d3", "name": "Laptop", "n": 3, "me": False})
        self.h._account_fill()
        self.assertEqual(self.h.sync_status["new_devices"], ["Laptop"])
        self.assertEqual(badges, [1])
        self.h.new_device_seen("Laptop")
        self.assertEqual(self.h.sync_status["new_devices"], [])

    def test_new_code_needs_no_old(self):
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code())
        old = codestore.code()
        with self._put():
            self.h.account_new_code()
        self.assertEqual(self.h.sync_status["new_code"], "ok")
        self.assertNotEqual(codestore.code(), old)
        self.assertEqual(self.olds, [None])                   # never the old code

    def test_signin_ok_and_wrong(self):
        made = pairing.new_rescue_code()
        self.h.settings = {"relay": {"removed": {"by": "x"}}}
        with mock.patch("net.vault.rescue_fetch", lambda s, c: "SEED2"):
            self.h.account_signin(made)
        self.assertEqual(self.h.sync_status["signin"], "ok")
        self.assertEqual(self.h.settings["relay"]["seed"], "SEED2")
        self.assertNotIn("removed", self.h.settings["relay"])
        self.assertEqual(self.h._rescue_guard, made)          # joins with the code (sig_main)
        self.assertEqual(codestore.code(), pairing.norm_rescue(made))
        self.assertEqual(self.h.sync_status["account"], "on")

        def nope(s, c):
            raise VaultError(404, "none", {})
        h2 = Host()
        with mock.patch("net.vault.rescue_fetch", nope):
            h2.account_signin(made)
        self.assertEqual(h2.sync_status["signin"], "wrong")

    def test_store_generated_and_own(self):
        self.h.settings["sync_backup"] = True
        made = pairing.new_rescue_code()
        with mock.patch("net.vault.rescue_fetch", lambda s, c: "SEED"):
            self.h.account_store_code(made)
        self.assertEqual(self.h.sync_status["store"], "ok")
        self.assertEqual(codestore.code(), pairing.norm_rescue(made))
        self.assertNotIn("own_code_dropped", self.h.sync_status)
        with mock.patch("net.vault.rescue_fetch", lambda s, c: "SEED"), self._put():
            self.h.account_store_code("my own secret words here")
        self.assertTrue(self.h.sync_status["own_code_dropped"])
        self.assertEqual(codestore.code(), self.puts[-1][0])   # replaced by a generated one
        self.h.own_code_seen()
        self.assertNotIn("own_code_dropped", self.h.sync_status)
        with mock.patch("net.vault.rescue_fetch", lambda s, c: "OTHER"):
            self.h.account_store_code(made)
        self.assertEqual(self.h.sync_status["store"], "wrong")   # another account's code

    def test_delete_without_code(self):
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code())
        calls = []
        with mock.patch("net.vault.clear", lambda s, g: calls.append(g) or {}):
            self.h.account_delete()
        self.assertEqual(calls, [None])
        self.assertEqual(self.h.sync_status["delete"], "ok")
        self.assertEqual(self.h.sync_status["account"], "none")
        self.assertEqual(codestore.code(), "")
        self.assertEqual(self.h.emptied, [])                    # this device keeps its data

    def test_remove_sends_only_a_valid_code(self):
        self.h.device_remove("d1")
        codestore.save(pairing.new_rescue_code())
        self.h.device_remove("d2")
        self.h.settings["relay"]["code_new_by"] = "dlap"
        self.h.device_remove("d3")
        self.assertEqual([(d, bool(g), ok) for d, g, ok in self.h.removed],
                         [("d1", False, True), ("d2", True, True), ("d3", False, True)])

    def test_removed_lock_and_answers(self):
        codestore.save(pairing.new_rescue_code())
        self.h.settings["relay"]["removed"] = {"by": "Laptop"}
        self.h._sync_changed()
        self.assertEqual((self.h.sync_status["account"], self.h.sync_status["account_by"]), ("removed", "Laptop"))
        self.assertEqual(self.h.account_code(), "")
        self.h.removed_answer(False)
        self.assertTrue(self.h.sync_status["signin_offer"])
        self.assertEqual(self.h.emptied, [])
        self.h.removed_answer(True)
        self.assertEqual(self.h.emptied, [{"removed": True}])
        self.assertEqual(self.h.sync_status["account"], "none")
        self.assertEqual(codestore.code(), "")

    def test_deleted_elsewhere_empties_without_asking(self):
        # Oliver 10.12. (.142 finding 3): no „empty or keep“ – emptied as soon as it is known (the copy first)
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code())
        self.h.sync_engine.meta.update(deleted_off=True, deleted_by="dlap")
        later = []
        with mock.patch("PySide6.QtCore.QTimer.singleShot", lambda ms, fn: later.append(fn)):
            self.h._sync_changed()
            self.h._sync_changed()
        self.assertEqual((self.h.sync_status["account"], self.h.sync_status["account_by"]),
                         ("deleted_elsewhere", "Laptop"))
        self.assertEqual(later, [self.h.gone_empty])            # once, also for a deletion noted before .143
        self.h.gone_empty()
        self.assertEqual(self.h.emptied, [{"deleted": True, "by": "Laptop"}])
        self.assertEqual(codestore.code(), "")
        self.assertFalse(self.h.settings["sync_backup"])
        # after the restart: the note until „OK“ (the app's _empty_device keeps the mark as sync_wiped)
        self.h.settings["sync_wiped"] = {"at": 1, "copy": "c", "deleted": True, "by": "Laptop"}
        self.h._sync_changed()
        self.assertEqual((self.h.sync_status["account"], self.h.sync_status["account_by"]), ("deleted_done", "Laptop"))
        self.h.gone_seen()
        self.assertNotIn("sync_wiped", self.h.settings)
        self.assertNotEqual(self.h.sync_status["account"], "deleted_done")

    def test_later_closes_the_screen_and_tries_again_at_the_next_start(self):
        self.h.sync_engine.meta.update(deleted_off=True, deleted_by="dlap")
        self.h.settings["sync_backup"] = True
        self.h.gone_later()
        self.assertEqual(self.h.sync_status["account"], "deleted_later")   # not locked, nothing deleted
        self.assertEqual(self.h.emptied, [])
        self.assertEqual(self.h.account_code(), "")
        later = []
        h2 = Host()   # the next start: memory only – the screen and the try come back
        h2.sync_engine.meta.update(deleted_off=True, deleted_by="dlap")
        with mock.patch("PySide6.QtCore.QTimer.singleShot", lambda ms, fn: later.append(fn)):
            h2._sync_changed()
        self.assertEqual(h2.sync_status["account"], "deleted_elsewhere")
        self.assertEqual(later, [h2.gone_empty])

    def test_gone_try_again_after_a_failed_copy(self):
        self.h.sync_engine.meta.update(deleted_off=True)
        self.h.emptied_answer(True)
        self.assertEqual(self.h.emptied, [{"deleted": True, "by": ""}])
        self.assertNotIn("deleted_seen", self.h.sync_engine.meta)   # nothing written back over the emptied state
        h2 = Host()   # nothing deleted elsewhere: nothing to empty
        h2.gone_empty()
        self.assertEqual(h2.emptied, [])

    def test_own_delete_keeps_the_key_wait_and_create_shows_it(self):
        # lead 10.12. (~20:10, .145): the box allows delete + new once an hour – its answer decides; the wait is kept and
        # shown before an account exists too („New account possible again from hh:mm“)
        self.h.settings["sync_backup"] = True
        self.h.settings["relay"]["code_wait_until"] = 1899999999
        with mock.patch("net.vault.clear", lambda s, g: {}):
            self.h.account_delete()
        self.assertEqual(self.h.settings["relay"]["code_wait_until"], 1899999999)
        self.assertEqual(self.h.sync_status["account"], "none")
        self.assertEqual(self.h.sync_status["code_wait_until"], 1899999999)
        # .146 (ports' web finding): its own delete marks the next switch_on as a new backup – a snap goes up first
        self.assertTrue(self.h.sync_engine.meta.get("restore") and self.h.sync_engine.meta.get("snap_next"))

        def wait(s):
            raise VaultError(429, "wait", {"code_wait": True, "retry_after": 3000, "until": 1899999998})
        with mock.patch.object(account_ctl, "_make_and_put", wait), mock.patch("net.relay._signing", lambda s: None):
            self.h.account_create()
        self.assertEqual(self.h.sync_status["create"], "error")
        self.assertEqual(self.h.sync_status["code_wait_until"], 1899999998)

    def test_no_code_flag(self):
        self.h.settings["sync_backup"] = True
        self.h._sync_changed()
        self.assertTrue(self.h.sync_status["account_no_code"])
        self.h.guard = True
        self.h._sync_changed()
        self.assertFalse(self.h.sync_status["account_no_code"])

    def test_every_change_signals(self):
        with self._put():
            self.h.account_create()
        states = [s.get("account") for s in self.h.signals]
        self.assertEqual(states[-1], "on")
        self.assertIn("none", states)   # before: busy went out while still none

    def test_newer_code_elsewhere(self):
        from net import guard
        self.h.settings["sync_backup"] = True
        codestore.save(pairing.new_rescue_code(), {"t": 1000, "by": "dme"})
        guard.learn(self.h.settings, {"set": True, "t": 900, "by": "dlap"})     # older: stays
        guard.learn(self.h.settings, {"set": True, "t": 2000, "by": "dme"})     # mine: stays
        self.assertNotEqual(codestore.code(), "")
        guard.learn(self.h.settings, {"set": True, "t": 2000, "by": "dlap"})    # newer, on the laptop
        self.assertEqual(codestore.code(), "")
        self.h._sync_changed()
        self.assertEqual(self.h.sync_status["code_new_on"], "Laptop")
        self.h.device_remove("d9")
        self.assertIsNone(self.h.removed[-1][1])                                 # no stale code sent along
        with mock.patch("net.vault.rescue_fetch", lambda s, c: "SEED"):
            self.h.account_store_code(pairing.new_rescue_code())
        self.assertEqual(self.h.sync_status["code_new_on"], "")

    def test_guard_changed_shows_only_where(self):
        """lead 08.12.: another device made a code in between – nothing but „it's on X“, nothing of ours stored."""
        self.h.settings["sync_backup"] = True
        box = _Box(self, t=1796700000, by="dlap")
        box.changed_before_put = (1796700050, "dlap")
        with self._put(box=box):
            self.h.account_new_code()
        st = self.h.sync_status
        self.assertNotIn("new_code", st)
        self.assertEqual(st["code_new_on"], "Laptop")
        self.assertIsNone(codestore.load())
        box = _Box(self, t=1796700000, by="dlap")
        with self._put(box=box), mock.patch("net.poll.ask", lambda s: {"guard": {"set": True, "t": 1796699999}}):
            self.h.account_new_code()                        # read an older t: guard/set says changed at once
        self.assertEqual(box.t, 1796700000)                  # nothing written
        self.assertEqual(self.h.sync_status["code_new_on"], "Laptop")

    def test_pending_envelope_resumes(self):
        """The app ended between guard/set and rescue/put: the next start puts the envelope up (code + t kept)."""
        self.h.settings["sync_backup"] = True
        code = pairing.norm_rescue(pairing.new_rescue_code())
        codestore.save(code, {"t": 1796700000, "by": "dme", "pending": True})
        box = _Box(self, t=1796700000, by="dme")
        with self._put(box=box):
            self.h._sync_changed()
        self.assertEqual(self.puts, [(code, 1796700000)])
        self.assertFalse(codestore.load()["pending"])
        self.assertEqual(codestore.code(), code)
        self.h._sync_changed()
        self.assertEqual(len(self.puts), 1)                  # once per run

    def test_renew_after_update(self):
        """Oliver 08.12. (3): the first registered device makes a new code by itself when the account's code is from
        the old way (guard.t before KOPPEL_SINCE); the notice stays until seen, also after a restart (legal)."""
        from net import guard
        self.h.settings["sync_backup"] = True
        guard.learn(self.h.settings, {"set": True, "t": 1790000000, "by": ""})
        box = _Box(self, t=1790000000)
        with self._put(box=box), mock.patch("net.devkeys.registered", lambda s: True):
            self.h._sync_changed()
        self.assertEqual(self.puts[0][1], box.t)
        self.assertTrue(self.h.sync_status["code_renewed"])
        self.assertEqual(codestore.code(), self.puts[0][0])
        h2 = Host()                                          # a restart: the marker is on the device
        h2.settings = self.h.settings
        with mock.patch("net.devkeys.registered", lambda s: True):
            h2._sync_changed()
        self.assertTrue(h2.sync_status["code_renewed"])
        self.assertEqual(len(self.puts), 1)                  # no second new code
        h2.code_renewed_seen()
        self.assertEqual(h2.sync_status["code_renewed"], 0)
        self.assertEqual(codestore.code(), self.puts[0][0])  # the code stays

    def test_no_renew_cases(self):
        from net import guard
        self.h.settings["sync_backup"] = True
        with self._put(box=_Box(self, t=1790000000)), mock.patch("net.devkeys.registered", lambda s: True):
            self.h._sync_changed()                           # no code on the account: nothing
            guard.learn(self.h.settings, {"set": True, "t": 1796700000, "by": "dlap"})
            self.h._sync_changed()                           # a new-way code (another device): nothing
            guard.learn(self.h.settings, {"set": True, "t": 1790000000, "by": ""})
            with mock.patch("net.devkeys.registered", lambda s: False):
                self.h._sync_changed()                       # not registered: nothing
        self.assertEqual(self.puts, [])
        self.assertEqual(self.h.sync_status["code_renewed"], 0)

    def test_renew_lost_race_names_the_other(self):
        from net import guard
        self.h.settings["sync_backup"] = True
        guard.learn(self.h.settings, {"set": True, "t": 1790000000, "by": ""})
        box = _Box(self, t=1790000000)
        box.changed_before_put = (1796700100, "dlap")
        with self._put(box=box), mock.patch("net.devkeys.registered", lambda s: True):
            self.h._sync_changed()
        self.assertIsNone(codestore.load())
        self.assertEqual(self.h.sync_status["code_new_on"], "Laptop")
        self.assertEqual(self.h.sync_status["code_renewed"], 0)

    def test_deleted_by_name(self):
        self.h.sync_engine.meta.update(deleted_off=True, deleted_by="dphone")
        self.h._sync_changed()
        self.assertEqual(self.h.sync_status["account_by"], "Device 2")
        self.h.sync_engine.meta.update(deleted_by="dgone")
        self.h._sync_changed()
        self.assertEqual(self.h.sync_status["account_by"], "")                  # unknown: the text without a name

    def test_vault_deleted_carries_by(self):
        from collection import syncrun
        e = syncrun.Engine.__new__(syncrun.Engine)
        e.meta = {}
        with self.assertRaises(syncrun.VaultDeleted) as cm:
            e._deleted({"deleted": 5, "deleted_by": "dphone"})
        self.assertEqual(cm.exception.by, "dphone")


class NoMainTest(unittest.TestCase):
    """Gordon S7 (box koppel-neu): the new paths leave sig_main out."""

    def test_rescue_put_without_main(self):
        from net import vault
        settings = {"relay": {"guard_salt": pairing.new_salt()}}
        with mock.patch.object(vault, "_post") as post, mock.patch.object(vault, "_me", return_value=("ME", 1)),                 mock.patch("net.relay._signing", lambda s: None), mock.patch("net.relay._signed", lambda s, m: "SIG"),                 mock.patch("net.relay._dev", lambda s, p, m: p),                 mock.patch.dict(settings["relay"], {"seed": "c2VlZHNlZWRzZWVkc2VlZHNlZWRzZWVkc2VlZHNlZWQ="}),                 mock.patch("net.pairing.code_of_seed", lambda s: "ME"):
            vault.rescue_put(settings, pairing.new_rescue_code(), main=False)
        self.assertNotIn("sig_main", post.call_args[0][2])

    def test_remove_signs_nothing_with_the_code(self):
        from net import devices_ctl
        calls = []
        with mock.patch("net.rekey.remove_one", lambda s, rid, g, k, p: calls.append(("remove", g)) or {}),                 mock.patch("net.rekey.after_change", lambda s, g, main=True: calls.append(("after", g, main)) or {}),                 mock.patch("collection.syncrun.available", lambda: True):
            c = mock.Mock(sync_status={}, settings={}, _rekey_n=0, _remove_plans={})
            c._rid_of.return_value = "rid1"
            c.guard_on.return_value = True
            c.sync_devices.return_value = []
            c._sync_bg = lambda step, fn: fn()
            devices_ctl.DevicesControl.sync_remove(c, "d1", guard="CODE", no_code_ok=True)
        self.assertEqual(calls, [("remove", None), ("after", "CODE", False)])


class EnrolFirst(unittest.TestCase):
    """Library find 09.12.2026 (V5 against box c1219d8): a device that never synced enrols itself BEFORE the key goes
    up – otherwise the envelope after guard/set gets 403 main_required and the address keeps a key without a device."""
    setUp, tearDown, _put = AccountTest.setUp, AccountTest.tearDown, AccountTest._put

    def box(self, **kw):
        b = _Box(self, **kw)
        b.enrolled = False
        return b

    def test_fresh_device_enrols_before_the_key(self):
        box = self.box()
        with self._put(box=box):
            self.h.account_create()
        self.assertEqual(self.h.sync_status["create"], "ok")
        self.assertEqual(box.events, [("register", None), ("set", None), ("put", None)])

    def test_a_key_without_a_device_heals(self):
        box = self.box(t=1796700000, by="")
        box.key = pairing.norm_rescue(pairing.new_rescue_code())
        codestore.save(box.key, {"t": 1796700000, "by": "dme", "pending": True})   # 0.9.13.125: stuck here
        with self._put(box=box):
            account_ctl._resume(self.h.settings, codestore.load())
        self.assertEqual(box.events, [("register", box.key), ("put", None)])   # enrolled with that key, then the envelope
        self.assertFalse(codestore.load()["pending"])

    def test_a_key_kept_before_sending_signs_along(self):
        """D 1a: the answer to guard/set was lost on a device without an entry – the kept key enrols it."""
        box = self.box(t=1796700000, by="")
        box.key = pairing.norm_rescue(pairing.new_rescue_code())
        codestore.next_save(box.key, 0)
        with self._put(box=box), mock.patch("time.sleep"):
            account_ctl._enrolled_first(self.h.settings)
        self.assertEqual(box.events, [("register", box.key)])
        self.assertTrue(box.enrolled)

    def test_a_key_this_device_does_not_know_stays_an_error(self):
        box = self.box(t=1796700000, by="")
        box.key = pairing.norm_rescue(pairing.new_rescue_code())
        with self._put(box=box):
            self.h.account_create()
        self.assertEqual(self.h.sync_status["create"], "error")
        self.assertEqual(box.events, [("register", None)])   # nothing else was sent


if __name__ == "__main__":
    unittest.main()


class WhyTest(unittest.TestCase):
    """lead 09.12.: a failed account step names the real reason, „No connection“ only when there was none."""

    def test_reasons(self):
        self.assertEqual(account_ctl._why(VaultError(403, "x", {"dev_required": True})), "device")
        self.assertEqual(account_ctl._why(VaultError(403, "x", {"pending": True})), "device")
        self.assertEqual(account_ctl._why(VaultError(0, "x")), "offline")
        self.assertEqual(account_ctl._why(OSError("down")), "offline")
        self.assertEqual(account_ctl._why(VaultError(500, "x")), "other")   # a read: nothing changed

    def test_unclear_only_after_a_write(self):
        """legal 09.12.: „Nothing changed“ only when sure – a write that took effect or may have -> unclear."""
        from net import vault

        def fails(mark):
            def fn():
                if mark:
                    vault._step.maybe = True
                raise VaultError(403, "x")
            return fn
        for mark, want in ((False, "other"), (True, "unclear")):
            try:
                account_ctl._tracked(fails(mark))()
            except VaultError as e:
                self.assertEqual(account_ctl._why(e), want)

    def test_post_marks_writes(self):
        from net import vault

        class R:
            headers = {}

            def __init__(self, code):
                self.status_code = code

            def json(self):
                return {"error": "x"}
        cases = (("/v1/guard/set", R(200), True), ("/v1/guard/set", R(403), False), ("/v1/guard/set", R(502), True),
                 ("/v1/poll", R(502), False), ("/v1/vault/del", OSError("read timeout"), True))
        for path, answer, want in cases:
            vault.step_start()
            send = mock.Mock(side_effect=answer) if isinstance(answer, Exception) else mock.Mock(return_value=answer)
            with mock.patch.object(vault, "_send", send), mock.patch.object(vault, "_base", return_value="https://x"):
                try:
                    vault._post({}, path, {}, again=False)
                except VaultError:
                    pass
            self.assertEqual(vault.step_maybe(), want, path)

    def test_not_sent(self):
        import requests
        import urllib3.exceptions as ue
        from net import netpolite
        refused = requests.ConnectionError(ue.MaxRetryError(None, "u", ue.NewConnectionError(None, "refused")))
        self.assertTrue(netpolite.not_sent(refused))
        self.assertTrue(netpolite.not_sent(requests.ConnectTimeout()))
        self.assertTrue(netpolite.not_sent(netpolite.BlockedHere("x")))
        self.assertFalse(netpolite.not_sent(requests.ReadTimeout()))
        self.assertFalse(netpolite.not_sent(requests.ConnectionError(ue.ProtocolError("Connection aborted."))))
        refused.bc_maybe_sent = True   # the first host may have done it already
        self.assertFalse(netpolite.not_sent(refused))

    def test_text(self):
        from ui import accountui
        for why, text in (("device", accountui.WHY_DEVICE), ("other", accountui.WHY_OTHER),
                          ("unclear", accountui.WHY_UNCLEAR),
                          ("offline", accountui.NO_NET), ("", accountui.NO_NET)):
            ctrl = mock.Mock(sync_status={"why": why})
            self.assertEqual(accountui.why_text(ctrl), accountui.tr(text))


class DroppedTest(unittest.TestCase):
    """.143 (Gordon's box 10.12.): „Delete the account online“ takes the other devices out of the device list – a device
    that was offline must not fetch the vault (maybe a new account's) before it knows."""

    def go(self, registered=True, mine="d2", rows=("d1",), err=None):
        from net import devkeys, sync_ctl

        def listing(s):
            if err is not None:
                raise err
            return {"list": [{"dev_id": r} for r in rows], "reg_version": 7}
        with mock.patch.object(devkeys, "registered", lambda s: registered), \
                mock.patch.object(devkeys, "mine", lambda create=False: {"dev_id": mine} if mine else None), \
                mock.patch.object(devkeys, "listing", listing):
            return sync_ctl._dropped({})

    def test_dropped_only_on_a_clear_answer(self):
        from net.vault import VaultError
        self.assertEqual(self.go(), (True, None))                       # registered, the list came, I'm not in it
        self.assertEqual(self.go(rows=("d1", "d2")), (False, 7))        # still in it: that list's version is noted
        self.assertEqual(self.go(registered=False), (False, None))      # never registered (a join request waits)
        self.assertEqual(self.go(mine=None), (False, None))
        self.assertEqual(self.go(rows=()), (False, None))               # an empty or broken list: nothing
        self.assertEqual(self.go(err=OSError("offline")), (False, None))   # offline / timeout: the fetch answers
        self.assertEqual(self.go(err=VaultError(410, "moved", {"gone": True})), (False, None))   # moved: the fetch's 410

    def test_sync_now_asks_only_when_needed_and_never_fetches_when_dropped(self):
        """lead 10.12.: the list only at the first fetch and when reg_version moved; dropped -> no fetch, emptied with
        the copy, the note without a name."""
        from collection import syncrun
        from net import sync_ctl
        asked, fetched, done = [], [], []

        class Eng:
            def fetch(self):
                fetched.append(1)
                return {}

        class H(sync_ctl.SyncControl):
            def __init__(self):
                self.settings, self.sync_status, self.sync_engine = {}, {"busy": False}, Eng()

            def sync_on(self):
                return True

            def sync_orbit_ok(self):
                return True

            def _sync_changed(self):
                pass

            def _sync_bg(self, step, fn):
                self.sync_status["busy"] = False
                try:
                    done.append((fn(), None))
                except Exception as e:  # noqa: BLE001
                    done.append((None, e))
        h = H()
        answer = {"v": (False, 7)}
        with mock.patch.object(sync_ctl, "_dropped", lambda s: asked.append(1) or answer["v"]):
            h.sync_now()                     # first fetch of the run: asked
            h._dev_rv = 7
            h.sync_now()                     # the same version: the last list counts
            self.assertEqual((len(asked), len(fetched)), (1, 2))
            h._dev_rv = 8                    # vault/del raised it
            answer["v"] = (True, None)
            h.sync_now()
        self.assertEqual((len(asked), len(fetched)), (2, 2))   # dropped: nothing fetched
        self.assertIsInstance(done[-1][1], syncrun.VaultDeleted)
        self.assertEqual(done[-1][1].by, "")   # -> deleted_elsewhere("") + gone_empty: the note without a name

    def test_asked_again_after_no_connection_and_after_sleep(self):
        """lead 10.12. (as the web): a fetch without a connection, or more than 30 min since the last good fetch
        (the clock jumped after sleep) -> the list again; otherwise reg_version decides."""
        from net import sync_ctl
        asked, fail = [], {"v": False}

        class Eng:
            def fetch(self):
                if fail["v"]:
                    raise OSError("offline")
                return {}

        class H(sync_ctl.SyncControl):
            def __init__(self):
                self.settings, self.sync_status, self.sync_engine = {}, {"busy": False}, Eng()
                self._dev_rv = 7

            def sync_on(self):
                return True

            def sync_orbit_ok(self):
                return True

            def _sync_changed(self):
                pass

            def _sync_bg(self, step, fn):
                self.sync_status["busy"] = False
                try:
                    fn()
                except Exception:  # noqa: BLE001
                    pass
        h, clock = H(), {"t": 1000.0}
        with mock.patch.object(sync_ctl, "_dropped", lambda s: asked.append(1) or (False, 7)),                 mock.patch.object(sync_ctl.time, "time", lambda: clock["t"]):
            h.sync_now()                     # first: asked
            h.sync_now()                     # nothing new: not asked
            fail["v"] = True
            h.sync_now()                     # no connection
            fail["v"] = False
            h.sync_now()                     # after it: asked
            h.sync_now()
            clock["t"] += sync_ctl.DEV_RECHECK_S + 1
            h.sync_now()                     # the clock jumped (sleep): asked
        self.assertEqual(len(asked), 3)



class ForgottenTest(unittest.TestCase):
    """.145 (Oliver 10.12.): a plain 410 {gone} = the account was deleted on another device (/v1/forget) – emptied
    without a question; „removed“ ({gone, removed}, {gone, by}, per_device without an envelope) stays as it is."""

    def mark(self, data):
        from net import relay
        with mock.patch.object(relay, "changing", lambda: False), mock.patch.object(relay, "state", lambda s: {}):
            relay.moved_away({}, data)
        return bool(data.get("account_gone"))

    def test_only_gone_with_forgot(self):
        # .147 (lead/legal 10.12.): only the box's explicit forgot after /v1/forget; a plain {gone} is no proof
        self.assertTrue(self.mark({"gone": True, "forgot": True}))
        self.assertFalse(self.mark({"gone": True}))
        self.assertFalse(self.mark({"gone": True, "forgot": "yes"}))
        self.assertFalse(self.mark({"gone": True, "forgot": True, "removed": True}))
        self.assertFalse(self.mark({"gone": True, "removed": True}))
        self.assertFalse(self.mark({"gone": True, "by": "x"}))
        self.assertFalse(self.mark({"moved": True, "per_device": True}))
        self.assertFalse(self.mark({"fwd": "x"}))

    def test_fetch_410_forgotten_empties_without_asking(self):
        from net import sync_ctl
        from net.vault import VaultError
        calls = []

        class Eng:
            meta = {}

            def deleted_elsewhere(self, by=""):
                calls.append(("deleted_elsewhere", by))

        class H(sync_ctl.SyncControl):
            def __init__(self):
                self.settings, self.sync_status, self.sync_engine = {"relay": {}}, {"busy": True}, Eng()

            def sync_setup(self):
                pass

            def settings_changed(self):
                pass

            def _sync_changed(self):
                pass

            def gone_empty(self):
                calls.append(("gone_empty",))
        h = H()
        with mock.patch("PySide6.QtCore.QTimer.singleShot", lambda ms, fn: fn()):
            h._sync_done("fetch", None, VaultError(410, "gone", {"gone": True, "account_gone": True}))
        self.assertEqual(calls, [("deleted_elsewhere", ""), ("gone_empty",)])
        self.assertNotIn("removed", h.settings["relay"])   # never „This device was removed. Was that you?“


class RemovedIsNotForgottenTest(unittest.TestCase):
    """lead 10.12. (.146 counter-check): a device only REMOVED („Remove device“ elsewhere) never gets account_gone –
    every 410 form of „removed“ or „moved“ goes the old way (the „removed“ screen with its question), never emptied
    without a question. Runs the real relay.moved_away on a device that has a seed, then the real _sync_done."""
    SEED = "c2VlZC1zZWVkLXNlZWQtc2VlZC1zZWVkLXNlZWQtc2U="

    def moved(self, data, envelope=None):
        from net import devkeys, pairing, relay
        settings = {"relay": {"seed": self.SEED, "registered": True}}
        with mock.patch.object(relay, "changing", lambda: False), \
                mock.patch.object(relay, "my_code", lambda s: "OLDCODE"), \
                mock.patch.object(devkeys, "fetch_fwd", lambda s, c: envelope), \
                mock.patch.object(devkeys, "moved", lambda s, c: None), \
                mock.patch.object(devkeys, "forget", lambda: None), \
                mock.patch.object(pairing, "vault_open", lambda seed, by: {"name": "Laptop"}):
            relay.moved_away(settings, data)
        return settings, data

    # every negative form the box (or an old box) sends
    REMOVED = {"gone + removed (box mark)": {"gone": True, "removed": True},
               "gone + by (the old form)": {"gone": True, "by": "sealed"},
               "gone + removed + by": {"gone": True, "removed": True, "by": "sealed"},
               "per_device, no envelope for this device": {"gone": True, "per_device": True},
               "per_device + moved, no envelope": {"moved": True, "per_device": True},
               "an old-style fwd (not followed, FUNDE A9)": {"fwd": "x"},
               "gone + an empty fwd": {"gone": True, "fwd": ""},
               "gone + moved": {"gone": True, "moved": True},
               # .147: a plain {gone} – register on a moved address, an old removal without „by“, dev/fwd without
               # „removed“ (box.py ~590, ~487, ~1216): the old „removed“ way
               "a plain gone (no forgot)": {"gone": True},
               "forgot without gone": {"forgot": True, "fwd": "x"}}

    def test_moved_away_never_marks_a_removal_as_the_account_deleted(self):
        for name, data in self.REMOVED.items():
            with self.subTest(name):
                _s, got = self.moved(dict(data))
                self.assertFalse(got.get("account_gone"), name)

    def test_per_device_with_an_envelope_follows_and_is_not_the_account_deleted(self):
        s, got = self.moved({"gone": True, "per_device": True}, envelope={"seed": "NEWSEED", "code": "NEWCODE"})
        self.assertFalse(got.get("account_gone"))
        self.assertEqual(got.get("fwd"), "device")
        self.assertEqual(s["relay"]["seed"], "NEWSEED")

    def test_only_gone_with_forgot_is_the_account_deleted(self):
        _s, got = self.moved({"gone": True, "forgot": True})
        self.assertTrue(got.get("account_gone"))
        s, got = self.moved({"gone": True, "forgot": True})
        h, calls = self._sync_done(s, got)
        self.assertEqual(calls, ["deleted_elsewhere", "gone_empty"])   # emptied without a question, no „removed“
        self.assertNotIn("removed", s["relay"])

    def _sync_done(self, settings, data):
        from net import codestore, sync_ctl
        from net.vault import VaultError
        calls = []

        class Eng:
            meta = {}

            def deleted_elsewhere(self, by=""):
                calls.append("deleted_elsewhere")

            def switch_off(self):
                calls.append("switch_off")

        class H(sync_ctl.SyncControl):
            def __init__(self):
                self.settings, self.sync_status, self.sync_engine = settings, {"busy": True}, Eng()

            def sync_setup(self):
                pass

            def settings_changed(self):
                pass

            def _sync_changed(self):
                pass

            def gone_empty(self):
                calls.append("gone_empty")
        h = H()
        with mock.patch("PySide6.QtCore.QTimer.singleShot", lambda ms, fn: fn()), \
                mock.patch.object(codestore, "drop", lambda: None):
            h._sync_done("fetch", None, VaultError(410, "gone", data))
        return h, calls

    def test_a_removed_device_shows_removed_and_is_never_emptied_without_a_question(self):
        for name, data in self.REMOVED.items():
            if data.get("per_device") or data.get("moved"):
                continue   # moved/per_device without removed: see the next test
            with self.subTest(name):
                s, got = self.moved(dict(data))
                h, calls = self._sync_done(s, got)
                self.assertNotIn("gone_empty", calls, name)
                self.assertNotIn("deleted_elsewhere", calls, name)
                self.assertIn("switch_off", calls, name)
                self.assertIn("removed", s["relay"], name)   # the „removed“ screen (its old text and question)
                self.assertIn("removed", h.sync_status, name)

    def test_per_device_without_an_envelope_is_removed_not_forgotten(self):
        # B5 „remove one“: no letter for this device – it was removed (data gone + removed_here), the removed screen
        for name in ("per_device, no envelope for this device", "per_device + moved, no envelope"):
            with self.subTest(name):
                s, got = self.moved(dict(self.REMOVED[name]))
                h, calls = self._sync_done(s, got)
                self.assertNotIn("gone_empty", calls, name)
                self.assertNotIn("deleted_elsewhere", calls, name)
                self.assertIn("removed", s["relay"], name)
