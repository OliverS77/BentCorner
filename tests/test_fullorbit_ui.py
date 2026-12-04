"""„Your devices“ outside Full Orbit (Oliver/lead 07.11., legal's wording; performance' sync_orbit_ok): no sphere, no
code, no „Remove device“ – legal's sentence and [Switch to Full Orbit]; a coupled device says the sync is paused (with
the 183 days). In memory, stand-in ctrl.

    python -m unittest tests/test_fullorbit_ui.py
"""
import unittest

from tests.test_device_switch import find, page, setup
from ui import qsync


def labels(p):
    return [x[1][0] for k in ("label", "note") for x in find(p, k)]


def groups(p):
    return [g[1] for g in find(p, "group")]


class FullOrbitTest(unittest.TestCase):
    def ctrl(self, full, on):
        b, _ = setup("leave")
        c = b.ctrl
        c.sync_orbit_ok = lambda: full
        c.sync_engine.on = lambda: on
        c.sync_join_code = lambda code: None                       # the join group is built in
        c.sync_rekey = lambda mode, guard=None: None
        opened = []
        c.stream = type("S", (), {"show_page": lambda self, k, back=False: opened.append(k)})()
        c.show_settings = lambda k: opened.append(k)
        return b, opened

    def test_outside_not_coupled(self):
        # Fassung A (Oliver 30.11.): no detour through the Orbit settings – the Full Orbit line right above the box
        from unittest import mock
        from collection import syncrun
        from ui import onboarding
        b, opened = self.ctrl(full=False, on=False)
        with mock.patch.object(syncrun, "available", return_value=True):   # the join field is built in
            p = page(b)
        self.assertIn(onboarding.LINK_LINE, labels(p))
        self.assertEqual(len(find(p, "consent")), 2)                 # 13+ and „Understood“ (lead/legal 04.12.)
        self.assertIn(qsync.ADD_TITLE, groups(p))                    # the same layout, the field dimmed
        code = [x for x in find(p, "edit") if x[2].get("key") == "join_code"]
        self.assertTrue(code and code[0][2].get("enabled") is False)
        self.assertNotIn(qsync.ORBIT_PAUSED, labels(p))
        self.assertEqual(opened, [])

    def test_outside_coupled_paused(self):
        b, _ = self.ctrl(full=False, on=True)
        p = page(b)
        self.assertIn(qsync.ORBIT_PAUSED, labels(p))
        self.assertIn("183 days", qsync.ORBIT_PAUSED)              # legal: visible while paused
        self.assertEqual(len(find(p, "consent")), 2)
        self.assertNotIn(qsync.RM_KEY, groups(p))
        self.assertNotIn("Sync now", [x[1][0] for x in find(p, "button")])   # nothing runs

    def test_full_orbit_as_before(self):
        b, _ = self.ctrl(full=True, on=True)
        p = page(b)
        self.assertEqual(find(p, "consent"), [])
        self.assertIn(qsync.ADD_TITLE, groups(p))
        self.assertNotIn(qsync.RM_KEY, groups(p))   # B5: the ✕ in each row instead of the box


if __name__ == "__main__":
    unittest.main()
