"""The account code on this device (Koppeln neu, legal 08.12.2026): stored sealed, never in a backup, gone on drop.

    python -m unittest tests/test_codestore.py
"""
import logging
import pathlib
import sys
import tempfile
import unittest
from unittest import mock

from net import codestore, pairing


class CodeStoreTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.p = mock.patch("system.datahome.HOME", pathlib.Path(self.tmp.name))
        self.p.start()

    def tearDown(self):
        self.p.stop()
        self.tmp.cleanup()

    def test_round_trip_normal_form(self):
        made = pairing.new_rescue_code()
        codestore.save(made.lower().replace(" ", "-"), {"t": 123, "by": "dabc"})
        rec = codestore.load()
        self.assertEqual(rec, {"code": pairing.norm_rescue(made), "t": 123, "by": "dabc", "pending": False,
                               "renewed": 0})
        codestore.save(made, {"t": 5, "pending": True, "renewed": 77})
        self.assertEqual((codestore.load()["pending"], codestore.load()["renewed"]), (True, 77))
        self.assertEqual(codestore.pretty(codestore.code()), made)

    def test_file_is_not_plain(self):
        made = pairing.new_rescue_code()
        codestore.save(made)
        raw = (pathlib.Path(self.tmp.name) / codestore.FILE).read_bytes()
        self.assertNotIn(pairing.norm_rescue(made).encode(), raw)
        if sys.platform == "win32":
            self.assertTrue(raw.startswith(codestore._MAGIC))

    def test_none_and_drop(self):
        self.assertIsNone(codestore.load())
        self.assertEqual(codestore.code(), "")
        codestore.save(pairing.new_rescue_code())
        self.assertTrue(codestore.drop())
        self.assertIsNone(codestore.load())
        self.assertTrue(codestore.drop())   # twice: fine

    def test_unreadable_is_none_not_error(self):
        (pathlib.Path(self.tmp.name) / codestore.FILE).write_bytes(codestore._MAGIC + b"garbage")
        with self.assertLogs("booster", logging.WARNING) as cm:
            self.assertIsNone(codestore.load())
        self.assertNotIn("garbage", "".join(cm.output))

    def test_never_in_a_backup(self):
        from system import datahome, datastore
        codestore.save(pairing.new_rescue_code())
        home = datahome.HOME
        (home / "settings.json").write_text("{}", "utf-8")
        with mock.patch.object(datastore, "DATA", home / "data"), \
                mock.patch.object(datastore, "SETTINGS", home / "settings.json"):
            names = [n for _, n, _ in datastore.personal_files()]
        self.assertTrue(names)
        self.assertFalse([n for n in names if codestore.FILE in n])


if __name__ == "__main__":
    unittest.main()
