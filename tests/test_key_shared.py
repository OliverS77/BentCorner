"""D „account key goes along“ (Oliver/legal 09.12.2026): the key travels in the sync only sealed for each enrolled
device's box key; a device takes it only when it is the box's current key; a removed or foreign device can't open it;
it is never in a backup. Real NaCl seals, two device key folders; network and engine stubbed.

    python -m unittest tests/test_key_shared.py
"""
import contextlib
import json
import os
import pathlib
import tempfile
import unittest
from unittest import mock

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

from collection import syncops  # noqa: E402
from net import account_ctl, codestore, devkeys, pairing  # noqa: E402


class _Engine:
    def __init__(self):
        self.state = syncops.State()
        self.entry, self.rids, self.writes = None, [], 0

    def on(self):
        return True

    def code_shared(self):
        return self.entry

    def set_code_shared(self, t, by, sealed):
        self.entry = {"t": int(t), "by": by, "for": dict(sealed)}
        self.writes += 1
        return 1

    def devices(self):
        return [{"rid": r} for r in self.rids]


class KeySharedTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.homes = {n: pathlib.Path(self.tmp.name) / n for n in ("A", "B", "X")}
        for p in self.homes.values():
            p.mkdir()
        self.keys = {}
        for n in self.homes:
            with self.on(n):
                self.keys[n] = devkeys.mine()
        self.engine = _Engine()
        self.settings = {"relay": {"seed": "SEED", "guard_t": 1796700100}}

    def tearDown(self):
        self.tmp.cleanup()

    @contextlib.contextmanager
    def on(self, name):
        """Act as device name: its data folder (devkey.json, code.bin)."""
        with mock.patch("system.datahome.HOME", self.homes[name]):
            yield

    def listing(self, *names):
        rows = [{"dev_id": self.keys[n]["dev_id"], "box_pk": self.keys[n]["box_pk"]} for n in names]
        return mock.patch("net.devkeys.listing", lambda s: {"list": rows})

    def test_device_only_in_the_box_list_gets_nothing(self):
        """legal 09.12.: a device the box lists but the vault's own device list doesn't know (slipped in) is left out."""
        self.engine.rids = [self.keys["A"]["dev_id"], self.keys["B"]["dev_id"]]
        key, n = self.share_from_a("A", "B", "X")
        self.assertEqual(n, 2)
        self.assertNotIn(self.keys["X"]["dev_id"], self.engine.entry["for"])

    def share_from_a(self, *names):
        if not self.engine.rids:   # the vault's device list: those named, unless a test set it
            self.engine.rids = [self.keys[n]["dev_id"] for n in names]
        key = pairing.norm_rescue(pairing.new_rescue_code())
        with self.on("A"), self.listing(*names):
            codestore.save(key, {"t": 1796700100, "by": self.keys["A"]["dev_id"]})
            n = account_ctl._share_key(self.settings, self.engine)
        return key, n

    def test_sealed_per_device_never_plain(self):
        key, n = self.share_from_a("A", "B")
        self.assertEqual(n, 2)
        ent = self.engine.entry
        self.assertEqual(set(ent["for"]), {self.keys["A"]["dev_id"], self.keys["B"]["dev_id"]})
        self.assertEqual(ent["t"], 1796700100)
        self.assertNotIn(key, json.dumps(ent))   # never in plain in the vault

    def test_other_device_takes_it(self):
        key, _ = self.share_from_a("A", "B")
        with self.on("B"):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700000})   # B's older key
            got = account_ctl._key_take(self.settings, self.engine)
            self.assertEqual(codestore.code(), key)
        self.assertEqual(got, (self.keys["A"]["dev_id"], True))   # by A, B had an older one: V2

    def test_an_older_share_never_replaces_a_newer_own_key(self):
        """E2E 09.12. (3 windows): A made a new key after removing a device; B's share of the OLD key (its t still the
        guard.t A had before) came in and A went back to the old key – the box had the new one."""
        old, _ = self.share_from_a("A", "B")              # the entry: old key, t 1796700100
        new = pairing.norm_rescue(pairing.new_rescue_code())
        with self.on("B"):
            codestore.save(new, {"t": 1796700200})          # B's own newer key (guard_t here still the old t)
            self.assertIsNone(account_ctl._key_take(self.settings, self.engine))
            self.assertEqual(codestore.code(), new)

    def test_own_new_key_moves_guard_t(self):
        """After its own guard/set the device knows the box's new t at once (no stale guard_t until the next poll)."""
        with self.on("A"), mock.patch("net.account_ctl._box_guard", lambda s: {"set": True, "t": 1796700100}),                 mock.patch("net.account_ctl._enrolled_first", lambda s: None),                 mock.patch("net.guard.set_code", lambda *a, **k: {"ok": True, "t": 1796700300}),                 mock.patch("net.vault.rescue_put", lambda *a, **k: {"ok": True}),                 mock.patch("net.pairing.code_keys", lambda c, salt: {"salt": salt}),                 mock.patch("net.guard.setup_salt", lambda s: "salt"):
            account_ctl._make_and_put(self.settings)
        self.assertEqual(self.settings["relay"]["guard_t"], 1796700300)

    def test_removed_or_foreign_device_cannot_open(self):
        """legal 09.12. (2): a device that is not (or no longer) enrolled gets no copy and can't open the others."""
        self.share_from_a("A", "B")
        with self.on("X"):
            self.assertIsNone(account_ctl._key_take(self.settings, self.engine))
            self.assertEqual(codestore.code(), "")
            for sealed in self.engine.entry["for"].values():
                self.assertIsNone(devkeys.open_sealed(sealed))

    def test_seed_alone_cannot_open(self):
        """A backup ZIP has the seed (it reads the vault) but no devkey.json: no box key, nothing opens."""
        self.share_from_a("A", "B")
        empty = pathlib.Path(self.tmp.name) / "zip-thief"
        empty.mkdir()
        with mock.patch("system.datahome.HOME", empty):
            self.assertIsNone(account_ctl._key_take(self.settings, self.engine))
            for sealed in self.engine.entry["for"].values():
                self.assertIsNone(devkeys.open_sealed(sealed))
            self.assertFalse((empty / devkeys.FILE).exists())

    def test_only_the_boxs_current_key(self):
        """An entry whose t isn't the box's guard.t (an older one, or a 0.9.13 set a key the old way – V3) is left."""
        self.share_from_a("A", "B")
        self.settings["relay"]["guard_t"] = 1796700200
        with self.on("B"):
            self.assertIsNone(account_ctl._key_take(self.settings, self.engine))
            self.assertEqual(codestore.code(), "")

    def test_inner_t_must_match(self):
        """A copy sealed for another t can't be slipped under a newer entry."""
        self.share_from_a("A", "B")
        old = self.engine.entry["for"][self.keys["B"]["dev_id"]]
        self.settings["relay"]["guard_t"] = 1796700300
        self.engine.entry = dict(self.engine.entry, t=1796700300, **{"for": {self.keys["B"]["dev_id"]: old}})
        with self.on("B"):
            self.assertIsNone(account_ctl._key_take(self.settings, self.engine))

    def test_new_device_gets_it_without_v2(self):
        key, _ = self.share_from_a("A", "B")
        with self.on("B"):
            self.assertEqual(account_ctl._key_take(self.settings, self.engine), (self.keys["A"]["dev_id"], False))

    def test_share_needed(self):
        self.engine.rids = [self.keys["A"]["dev_id"], self.keys["B"]["dev_id"]]
        with self.on("A"):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700100})
            self.assertIsNotNone(account_ctl._share_needed(self.settings, self.engine))   # no entry yet
            with self.listing("A", "B"):
                account_ctl._share_key(self.settings, self.engine)
            self.assertIsNone(account_ctl._share_needed(self.settings, self.engine))
            self.engine.rids.append(self.keys["X"]["dev_id"])   # a device joined
            self.assertIsNotNone(account_ctl._share_needed(self.settings, self.engine))
            self.settings["relay"]["code_new_by"] = "other"     # our key is no longer the current one: never share
            self.assertIsNone(account_ctl._share_needed(self.settings, self.engine))

    def test_pending_key_is_not_shared(self):
        with self.on("A"):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700100, "pending": True})
            self.assertIsNone(account_ctl._share_needed(self.settings, self.engine))
            self.assertEqual(account_ctl._share_key(self.settings, self.engine), 0)

    def test_schema_and_state(self):
        """The kind is known to the sync (PC = web) and an op replaces the entry whole."""
        self.assertEqual(syncops.SCHEMA["codeshared"]["fields"], ["t", "by", "for"])
        self.assertTrue(syncops.SCHEMA["codeshared"]["global"])
        st = syncops.State()

        class C:
            n = 0

            def tick(self):
                self.n += 1
                return [1000 + self.n, 0, "devA"]
        c = C()
        st.apply(syncops.op(c, "*/codeshared", "me", s={"t": 1, "by": "a", "for": {"a": "x", "b": "y"}}, create=True))
        st.apply(syncops.op(c, "*/codeshared", "me", s={"t": 2, "by": "b", "for": {"b": "z"}}, create=True))
        self.assertEqual(st.value("*/codeshared", "me"), {"t": 2, "by": "b", "for": {"b": "z"}})


class WindowPathTest(KeySharedTest):
    """The window after a sync run (_key_after_sync): takes the key, V2 until „OK“, shares when a device lacks it."""

    def host(self):
        from tests.test_account_ctl import Host
        h = Host()
        h.settings = self.settings
        h.settings["sync_backup"] = True
        h.sync_engine = self.engine
        self.engine.devices = lambda: [{"rid": self.keys["A"]["dev_id"], "name": "PC"},
                                       {"rid": self.keys["B"]["dev_id"], "name": "Laptop"}]
        h.badges = 0
        h.autobackup_badge = lambda: setattr(h, "badges", h.badges + 1)
        h.sync_now = lambda manual=False: None
        return h

    def test_v2_until_ok(self):
        key, _ = self.share_from_a("A", "B")
        h = self.host()
        with self.on("B"), mock.patch("net.devkeys.registered", lambda s: True):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700000})
            h._key_after_sync()
            self.assertEqual(codestore.code(), key)
            self.assertEqual(h.sync_status["key_renewed_by"], "PC")
            self.assertEqual(h.badges, 1)
            h.key_renewed_seen()
            self.assertIsNone(h.sync_status["key_renewed_by"])

    def test_shares_once_per_device_set(self):
        h = self.host()
        with self.on("A"), self.listing("A", "B"), mock.patch("net.devkeys.registered", lambda s: True):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700100})
            h._key_after_sync()
            self.assertEqual(self.engine.writes, 1)
            h._key_after_sync()
            self.assertEqual(self.engine.writes, 1)   # nothing new: not again

    def later(self, s):
        import time
        t0 = time.time()
        return mock.patch("net.account_ctl.time.time", lambda: t0 + s)

    def partly_shared(self, h):
        """B is in the vault's device list but not yet in the box list at the new address: A seals only for itself."""
        self.engine.rids = [self.keys["A"]["dev_id"], self.keys["B"]["dev_id"]]
        codestore.save(pairing.new_rescue_code(), {"t": 1796700100})
        with self.listing("A"):
            h._key_after_sync()
        self.assertEqual(self.engine.writes, 1)
        self.assertNotIn(self.keys["B"]["dev_id"], self.engine.entry["for"])

    def test_partial_share_seals_the_missing_device_after_the_wait(self):
        """ports' E2E 09.12. (web c090d87e): the box list fills bit by bit – B gets the key at the next ask, every
        RESHARE_S while a vault device lacks it (before: never)."""
        h = self.host()
        with self.on("A"), mock.patch("net.devkeys.registered", lambda s: True):
            self.partly_shared(h)
            with self.listing("A", "B"):
                h._key_after_sync()
                self.assertEqual(self.engine.writes, 1, "not before the wait")
                with self.later(account_ctl.RESHARE_S + 1):
                    h._key_after_sync()
            self.assertEqual(self.engine.writes, 2)
            self.assertIn(self.keys["B"]["dev_id"], self.engine.entry["for"])

    def test_nobody_new_in_the_box_list_writes_nothing(self):
        """Counter-check: after the wait the box still lacks B – asked again, but the same entry isn't written."""
        h = self.host()
        with self.on("A"), mock.patch("net.devkeys.registered", lambda s: True):
            self.partly_shared(h)
            asks = []
            rows = [{"dev_id": self.keys["A"]["dev_id"], "box_pk": self.keys["A"]["box_pk"]}]
            with mock.patch("net.devkeys.listing", lambda s: asks.append(1) or {"list": rows}), \
                    self.later(account_ctl.RESHARE_S + 1):
                h._key_after_sync()
            self.assertEqual(asks, [1])
            self.assertEqual(self.engine.writes, 1)

    def test_everyone_sealed_asks_the_box_never_again(self):
        """Counter-check: every vault device is in the entry – no box ask, not even after the wait."""
        h = self.host()
        self.engine.rids = [self.keys["A"]["dev_id"], self.keys["B"]["dev_id"]]
        with self.on("A"), mock.patch("net.devkeys.registered", lambda s: True):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700100})
            with self.listing("A", "B"):
                h._key_after_sync()
            self.assertEqual(self.engine.writes, 1)
            with mock.patch("net.devkeys.listing", side_effect=AssertionError("asked the box")), \
                    self.later(account_ctl.RESHARE_S + 1):
                h._key_after_sync()
            self.assertEqual(self.engine.writes, 1)

    def test_the_box_list_showing_the_missing_device_shares_at_once(self):
        """lead 09.12.: the device page's box list (new reg_version) shows B, the entry lacks it -> the next sync run
        shares at once, without the wait."""
        h = self.host()
        with self.on("A"), mock.patch("net.devkeys.registered", lambda s: True):
            self.partly_shared(h)
            rows = [{"dev_id": self.keys[n]["dev_id"], "box_pk": self.keys[n]["box_pk"]} for n in ("A", "B")]
            self.assertTrue(account_ctl._box_shows_missing(self.engine, rows))
            self.assertFalse(account_ctl._box_shows_missing(self.engine, rows[:1]), "only A: nothing missing to show")
            h._key_share_tried = None   # what devices_ctl does on that answer
            with self.listing("A", "B"):
                h._key_after_sync()
            self.assertEqual(self.engine.writes, 2)
            self.assertIn(self.keys["B"]["dev_id"], self.engine.entry["for"])


class NotInBackupTest(unittest.TestCase):
    """legal b (09.12.): the account key is in no backup file and not in the 30-day copy – code.bin, code-next.bin,
    devkey.json and the sync state (with the sealed entry) sit next to settings.json, outside what both take."""

    MARK = "SEALED-ENTRY-MARK"

    def _walk(self, root):
        import zipfile
        root = pathlib.Path(root)
        files = [root] if root.is_file() else [p for p in root.rglob("*") if p.is_file()]
        for f in files:
            if f.suffix == ".zip":
                with zipfile.ZipFile(f) as z:
                    for n in z.namelist():
                        yield n, z.read(n)
            else:
                yield str(f), f.read_bytes()

    def test_backup_and_30_day_copy(self):
        from system import datastore
        from tests.test_remove_wipe import Home
        with Home() as h:
            key = pairing.norm_rescue(pairing.new_rescue_code())
            with mock.patch("system.datahome.HOME", h.base):
                codestore.save(key, {"t": 1})
                codestore.next_save(pairing.new_rescue_code(), 1)
                devkeys.mine()
            (h.base / "sync").mkdir()
            (h.base / "sync" / "state.json").write_text(json.dumps({"*/codeshared": {"me": self.MARK}}), "utf-8")
            out = h.base / "out"
            out.mkdir()
            made = [datastore.create_backup(out), datastore.remove_copy(now=1000.0)]
            self.assertTrue(all(made))
            seen = 0
            for m in made:
                for name, data in self._walk(m):
                    seen += 1
                    low = name.replace("\\", "/").lower()
                    for bad in (codestore.FILE, codestore.NEXT_FILE, devkeys.FILE, "sync/state.json"):
                        self.assertFalse(low.endswith(bad), name)
                    self.assertNotIn(key.encode(), data, name)
                    self.assertNotIn(self.MARK.encode(), data, name)
            self.assertGreater(seen, 3)   # both really hold files


if __name__ == "__main__":
    unittest.main()
