"""lead 10.12.: own changes left unsent after a failed sync run are tried again by themselves – 60 s, doubling, at most
15 min, only while something waits in pending; a good run resets the count (before: only the next edit, event, poll
change or restart sent them)."""
import unittest
from unittest import mock

from net import sync_ctl
from net.vault import VaultError


class _Timer:
    def __init__(self, *a, **k):
        self.timeout = k.get("timeout")
        self.started = []

    def start(self, ms):
        self.started.append(ms)


class _Eng:
    def __init__(self, pending):
        self.pending, self.meta = list(pending), {}

    def on(self):
        return True


class Host(sync_ctl.SyncControl):
    def __init__(self, pending=("op",)):
        self.settings, self.sync_status, self.sync_engine = {"relay": {}}, {"busy": True}, _Eng(pending)
        self.runs = 0

    def _sync_changed(self):
        pass

    def sync_now(self, manual=False):
        self.runs += 1


class RetryTest(unittest.TestCase):
    def setUp(self):
        p = mock.patch.object(sync_ctl.QtCore, "QTimer", _Timer)
        p.start()
        self.addCleanup(p.stop)

    def fail(self, h):
        h._sync_done("push", None, VaultError(0, "no connection"))

    def test_backoff_doubles_up_to_15_min_and_runs_the_sync(self):
        h = Host()
        for _ in range(7):
            self.fail(h)
        self.assertEqual(h._sync_retry_t.started, [60_000, 120_000, 240_000, 480_000, 900_000, 900_000, 900_000])
        h._sync_retry_t.timeout()
        self.assertEqual(h.runs, 1)

    def test_nothing_waiting_no_retry(self):
        h = Host(pending=())
        self.fail(h)
        self.assertIsNone(getattr(h, "_sync_retry_t", None))

    def test_a_good_run_resets_the_count(self):
        h = Host()
        self.fail(h)
        self.fail(h)
        h.sync_status["busy"] = True
        with mock.patch.object(h, "_dev_ensure", lambda: None, create=True), \
                mock.patch.object(h, "_key_after_sync", lambda: None, create=True):
            h._sync_done("push", 0, None)
        self.assertEqual(h._sync_retry_n, 0)
        self.fail(h)
        self.assertEqual(h._sync_retry_t.started[-1], 60_000)

    def test_sent_meanwhile_the_timer_does_nothing(self):
        h = Host()
        self.fail(h)
        h.sync_engine.pending = []
        h._sync_retry_t.timeout()
        self.assertEqual(h.runs, 0)

    def test_deleted_elsewhere_is_final_no_retry(self):
        """The account deleted on another device ends the sync – no timer, even with changes still waiting."""
        from collection import syncrun
        h = Host()
        h.sync_engine.deleted_elsewhere = lambda by="": None
        h.sync_setup = h.settings_changed = lambda: None
        h._sync_done("fetch", None, syncrun.VaultDeleted(1793600000))
        self.assertIsNone(getattr(h, "_sync_retry_t", None))


if __name__ == "__main__":
    unittest.main()
