"""Koppeln neu (Gordon 08.12.2026): the last device in the server's list never signs itself out – the account would be
left with a code but no device. Offline it signs out as before.

    python -m unittest tests/test_leave_last.py
"""
import types
import unittest
from unittest import mock

from net import sync_ctl


class LastTest(unittest.TestCase):
    def _last(self, rows, err=None):
        def listing(s):
            if err:
                raise err
            return {"list": rows}
        with mock.patch("net.devkeys.mine", lambda create=True: {"dev_id": "dme"}), \
                mock.patch("net.devkeys.listing", listing):
            return sync_ctl._last_in_registry({})

    def test_registry(self):
        self.assertTrue(self._last([{"dev_id": "dme"}]))
        self.assertTrue(self._last([]))
        self.assertFalse(self._last([{"dev_id": "dme"}, {"dev_id": "d2"}]))
        self.assertFalse(self._last(None, OSError("offline")))

    def test_done_changes_nothing(self):
        st, seen = {"busy": True}, []
        c = types.SimpleNamespace(sync_status=st, _wipe_copy="copy", _sync_changed=lambda: seen.append(dict(st)),
                                  settings={"relay": {"seed": "S"}, "sync_backup": True})
        sync_ctl.SyncControl._leave_done(c, {"last": True}, None)
        self.assertTrue(st["leave_last"])
        self.assertFalse(st["busy"])
        self.assertEqual(c.settings, {"relay": {"seed": "S"}, "sync_backup": True})
        self.assertIsNone(c._wipe_copy)
        self.assertEqual(len(seen), 1)


if __name__ == "__main__":
    unittest.main()
