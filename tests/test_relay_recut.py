"""A friend removed or blocked (lead/legal, the PC gap closed 08.12.2026 like the web's recut): nothing posted stays
readable with the old key – the mark (device only) stays until nothing stands online with it. Without network.

    python -m unittest tests/test_relay_recut.py
"""
import json
import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from net import relay, relay_ctl  # noqa: E402

from tests import livebox  # noqa: E402
setUpModule, tearDownModule = livebox.module()   # the live box, as a Ship build (DEV split 13.11.)

CODE = "7F3A21C90B44E1D2"


def world(posted=("mtg/lists", "pokemon/binder-b1")):
    f = {"name": "Mia", "back": "b", "pid": "p", "sign_pk": "pk", "status": "ok", "boards": {}}
    return {"relay": {"on": True, "registered": relay.URL, "seed": "A" * 43 + "=", "friends": {CODE: f},
                      "posted": {k: {"t": 100 + i} for i, k in enumerate(posted)}}}


def repost(s, key, t=500):
    """What a new post (board_put) leaves: a new t – a new key."""
    s["relay"]["posted"][key] = {"t": t}


class Host(relay_ctl.RelayControl):
    def __init__(self, s):
        self.settings, self.jobs, self.changed = s, [], 0

    def settings_changed(self):
        self.changed += 1

    def _relay_bg(self, what, fn):   # at once, the answer like bridge.relay_done
        self.jobs.append(what)
        try:
            fn()
        except relay.RelayError:
            pass
        if what == "recut":
            self._recut_done()


class RecutTest(unittest.TestCase):
    def setUp(self):
        self.dels, self.down = [], set()

        def post(settings, path, payload):
            if path == "/v1/board/del":
                key = f"{payload['game']}/{payload['slot']}"
                if key in self.down or "*" in self.down:
                    raise relay.RelayError("offline")
                self.dels.append(key)
            return {"ok": True}
        mock.patch.object(relay, "_post", side_effect=post).start()
        mock.patch.object(relay, "send").start()
        mock.patch.object(relay_ctl.QtCore.QTimer, "singleShot").start()
        self.addCleanup(mock.patch.stopall)

    def test_mark_then_posted_anew_goes_without_network(self):
        s = world()
        relay.mark_cut(s)
        self.assertEqual(s[relay.RECUT], {"mtg/lists": 100, "pokemon/binder-b1": 101})
        repost(s, "mtg/lists")
        repost(s, "pokemon/binder-b1", 501)
        h = Host(s)
        h.relay_recut()
        self.assertNotIn(relay.RECUT, s)
        self.assertEqual((self.dels, h.jobs), ([], []))
        h.relay_recut()   # nothing marked: nothing to do
        self.assertEqual(h.jobs, [])

    def test_not_posted_anew_comes_off(self):
        """A rekey that failed, or something it can't build now: off the server, not left with the old key."""
        s = world()
        relay.mark_cut(s)
        repost(s, "mtg/lists")
        h = Host(s)
        h.relay_recut()
        self.assertEqual(self.dels, ["pokemon/binder-b1"])
        self.assertTrue(s["relay"]["posted"]["pokemon/binder-b1"]["stale"])
        self.assertNotIn(relay.RECUT, s)
        relay_ctl.QtCore.QTimer.singleShot.assert_called_with(1500, h.relay_auto_lists)   # up again, new key

    def test_any_error_keeps_the_mark(self):
        s = world()
        relay.mark_cut(s)
        self.down = {"*"}
        h = Host(s)
        h.relay_recut()
        self.assertEqual(sorted(s[relay.RECUT]), ["mtg/lists", "pokemon/binder-b1"])
        self.down = set()
        h.relay_recut()   # the next round
        self.assertNotIn(relay.RECUT, s)
        self.assertEqual(sorted(self.dels), ["mtg/lists", "pokemon/binder-b1"])

    def test_only_the_slot_that_failed_stays(self):
        s = world()
        relay.mark_cut(s)
        self.down = {"pokemon/binder-b1"}
        Host(s).relay_recut()
        self.assertEqual(s[relay.RECUT], {"pokemon/binder-b1": 101})
        self.down = set()
        Host(s).relay_recut()
        self.assertNotIn(relay.RECUT, s)

    def test_two_removals_the_oldest_key_counts(self):
        s = world()
        relay.mark_cut(s)
        first = dict(s[relay.RECUT])
        s["relay"]["posted"]["mtg/lists"]["t"] = 99   # changed in between, not by a rekey through yet
        relay.mark_cut(s)
        self.assertEqual(s[relay.RECUT], first)

    def test_below_full_orbit_waits_for_the_withdraw(self):
        s = world()
        relay.mark_cut(s)
        s["relay"]["on"] = False
        h = Host(s)
        h.relay_recut()
        self.assertIn(relay.RECUT, s)       # still posted: kept (leaving Full Orbit takes it off)
        self.assertEqual(h.jobs, [])
        s["relay"]["posted"] = {}           # withdraw_all
        h.relay_recut()
        self.assertNotIn(relay.RECUT, s)

    def test_remove_and_block_mark_first(self):
        s = world()
        h = Host(s)
        seen = []
        h._relay_cut_off = lambda code: seen.append(dict(s.get(relay.RECUT) or {}))
        h._relay_ui = lambda: None
        h.relay_rekey = lambda: None
        with mock.patch.object(relay, "remove_friend"):
            h.relay_remove(CODE)
        self.assertEqual(seen, [{"mtg/lists": 100, "pokemon/binder-b1": 101}])   # marked before the cut-off is sent
        s.pop(relay.RECUT)
        s["relay"]["friends"][CODE]["status"] = "pending"
        with mock.patch.object(relay, "remove_friend"):
            h.relay_remove(CODE)   # never had my keys: no mark (no rekey either)
        self.assertNotIn(relay.RECUT, s)
        h.trade_changed = lambda: None
        h._relay_blocked(CODE)
        self.assertIn(relay.RECUT, s)

    def test_rekey_schedules_the_recut(self):
        s = world(posted=("mtg/lists",))
        relay.mark_cut(s)
        h = Host(s)
        h.relay_send_lists = lambda quiet=False: None
        with mock.patch("ui.qbinder.auto_share"), mock.patch("collection.frienddecks.auto_share"), \
                mock.patch("games.current", return_value=mock.Mock(key="mtg")):
            h.relay_rekey()
        relay_ctl.QtCore.QTimer.singleShot.assert_called_with(h.RECUT_AFTER * 1000, h.relay_recut)

    def test_stale_decks_go_up_again(self):
        from collection import frienddecks
        s = world(posted=())
        s["relay"]["posted"] = {"mtg/decks": {"t": 1e12, "stale": True}}
        s["relay"]["deck_fp"] = {"mtg": "same"}
        h = Host(s)
        with mock.patch.object(frienddecks, "game_payload", lambda k: {"decks": []} if k == "mtg" else None), \
                mock.patch.object(frienddecks, "fingerprint", lambda b: "same"), \
                mock.patch.object(relay, "board_put"):
            frienddecks.auto_share(h)
        self.assertIn("decks_put", h.jobs)


class DeviceOnlyTest(unittest.TestCase):
    def test_never_in_a_backup_never_synced(self):
        from collection import syncops
        from system import datastore
        self.assertIn(relay.RECUT, datastore.NOT_IN_BACKUP)
        self.assertIn(relay.RECUT, datastore.DEVICE_SETTINGS)
        self.assertIn(relay.RECUT, syncops.LOCAL_SETTINGS)
        with open("docs/web/sync-vectors.json", encoding="utf-8") as f:
            self.assertIn(relay.RECUT, json.load(f)["local_settings"])   # the web's list says the same


if __name__ == "__main__":
    unittest.main()
