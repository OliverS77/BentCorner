"""Removing or blocking a friend drops my copies at theirs (lead/legal 07.12.2026, net/relay.py friend_gone) – without
network: the plan made before the entry goes, the owed parcels (gone_out) until delivered, the receiver's side.

    python -m unittest tests/test_friend_gone.py
"""
import os
import sys
import time
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from net import relay  # noqa: E402

from tests import livebox  # noqa: E402
setUpModule, tearDownModule = livebox.module()

CODE = "7F3A21C90B44E1D2"
BEN = "0123456789ABCDEF"


def settings_with(status="ok"):
    f = {"name": "Mia", "back": "back-text", "pid": "pid-mia", "sign_pk": "pk-mia", "status": status,
         "boards": {"mtg/lists": {"key": "k"}}}
    return {"relay": {"on": True, "registered": relay.URL, "seed": "A" * 43 + "=",
                      "friends": {CODE: f, BEN: {"name": "Ben", "sign_pk": "pk-ben", "status": "ok"}},
                      "posted": {"mtg/lists": {"to": [CODE, BEN]}, "mtg/binder-rot": {"to": [CODE]},
                                 "mtg/decks": {"to": [BEN]}}}}


class PlanTest(unittest.TestCase):
    def test_plan_before_the_entry_goes(self):
        s = settings_with()
        plan = relay.cut_off_plan(s, CODE, now=1000)
        self.assertEqual([(g.get("kind"), g.get("slot")) for g in plan],
                         [(None, "lists"), (None, "binder-rot"), (relay.FRIEND_GONE, None)])   # friend_gone last
        self.assertTrue(all(g["pk"] == "pk-mia" and g["to"] == CODE for g in plan))
        self.assertEqual(plan[-1]["t"], 1000)
        self.assertEqual(s["relay"]["posted"]["mtg/lists"]["to"], [BEN])   # off the posts' lists
        self.assertEqual(s["relay"]["posted"]["mtg/binder-rot"]["to"], [])

    def test_no_plan_without_key_or_when_blocked(self):
        s = settings_with(status="blocked")
        self.assertEqual(relay.cut_off_plan(s, CODE), [])
        self.assertEqual(relay.cut_off_plan(settings_with(), "FFFFFFFFFFFFFFFF"), [])

    def test_owe_keeps_one_of_each(self):
        s = settings_with()
        plan = relay.cut_off_plan(s, CODE)
        relay.owe(s, plan)
        relay.owe(s, plan)
        self.assertEqual(len(s["relay"]["gone_out"]), 3)


class RetryTest(unittest.TestCase):
    def setUp(self):
        self.send = mock.patch.object(relay, "send").start()
        self.addCleanup(mock.patch.stopall)

    def owed_after_removal(self):
        s = settings_with()
        relay.owe(s, relay.cut_off_plan(s, CODE))
        relay.remove_friend(s, CODE)   # the entry (and its key) is gone – the plan kept the key
        return s

    def test_sent_with_the_kept_key_then_cleared(self):
        s = self.owed_after_removal()
        self.assertEqual(relay.gone_retry(s), 3)
        kinds = [c.args[2] for c in self.send.call_args_list]
        self.assertEqual(kinds, ["board_gone", "board_gone", relay.FRIEND_GONE])
        self.assertTrue(all(c.kwargs["sign_pk"] == "pk-mia" for c in self.send.call_args_list))
        self.assertEqual(self.send.call_args_list[-1].args[3], {})   # friend_gone: empty body (the web's format)
        self.assertNotIn("gone_out", s["relay"])

    def test_offline_stays_owed(self):
        s = self.owed_after_removal()
        self.send.side_effect = relay.RelayError("Server unreachable")
        self.assertEqual(relay.gone_retry(s), 0)
        self.assertEqual(len(s["relay"]["gone_out"]), 3)
        self.send.side_effect = None
        self.assertEqual(relay.gone_retry(s), 3)
        self.assertNotIn("gone_out", s["relay"])

    def test_friend_gone_lapses_after_half_a_year(self):
        s = settings_with()
        relay.owe(s, [{"to": CODE, "kind": relay.FRIEND_GONE, "pk": "pk-mia", "t": time.time() - 184 * 86400}])
        self.assertEqual(relay.gone_retry(s), 0)
        self.send.assert_not_called()
        self.assertNotIn("gone_out", s["relay"])


class ReceiverTest(unittest.TestCase):
    def setUp(self):
        self.drop = mock.patch.object(relay, "_drop_friend_files").start()
        self.decks = mock.patch("collection.frienddecks.drop").start()
        self.addCleanup(mock.patch.stopall)

    def gone(self, s):
        return relay.apply(s, {"from": CODE, "kind": relay.FRIEND_GONE, "body": {}, "_sign_pk": "pk-mia"})

    def test_drops_everything_of_theirs(self):
        for status in ("ok", "out", "in"):
            s = settings_with(status)
            ev = self.gone(s)
            self.assertEqual(ev, {"kind": relay.FRIEND_GONE, "code": CODE, "name": "Mia"})
            self.assertNotIn(CODE, relay.friends(s))   # entry, name, card back, keys
            self.drop.assert_called_with("pid-mia")
            self.decks.assert_called_with(CODE)
            self.assertNotIn(CODE, s["relay"]["posted"]["mtg/lists"]["to"])

    def test_blocked_or_unknown_nothing(self):
        s = settings_with("blocked")
        self.assertIsNone(self.gone(s))
        self.assertIn(CODE, relay.friends(s))
        s = settings_with()
        self.assertIsNone(relay.apply(s, {"from": "FFFFFFFFFFFFFFFF", "kind": relay.FRIEND_GONE, "body": {}, "_sign_pk": "x"}))

    def test_kind_known(self):
        self.assertIn(relay.FRIEND_GONE, relay.KINDS)


class ShareOffKeepsEntryTest(unittest.TestCase):
    """Switching "shared with" off for one friend (legal 08.12.2026): only my shared things go at theirs (board_gone) –
    no friend_gone, the friendship stays on both sides."""

    def test_sender_keeps_entry_and_owes_no_friend_gone(self):
        from net import relay_ctl
        ctrl = mock.Mock()
        ctrl.settings = s = settings_with()
        ctrl._relay_bg = lambda what, fn: fn()
        with mock.patch.object(relay, "send") as send:
            relay_ctl.RelayControl.relay_share_friend(ctrl, CODE, False)
        self.assertEqual(relay.friends(s)[CODE]["status"], "ok")   # entry, name, key stay
        self.assertEqual(relay.friends(s)[CODE]["name"], "Mia")
        self.assertNotIn("gone_out", s["relay"])
        kinds = [c.args[2] for c in send.call_args_list]
        self.assertEqual(kinds, ["board_gone", "board_gone"])   # lists + binder they had – never friend_gone
        self.assertNotIn(CODE, s["relay"]["posted"]["mtg/lists"]["to"])

    def test_receiver_keeps_entry_on_board_gone(self):
        s = settings_with()
        s["relay"]["friends"][CODE]["boards"]["mtg/decks"] = {"key": "k2"}
        with mock.patch.object(relay, "_drop_list", return_value=("", True)), \
                mock.patch("collection.frienddecks.drop"), mock.patch("collection.frienddecks.load", return_value=[]):
            for slot in ("lists", "decks"):
                ev = relay.apply(s, {"from": CODE, "kind": "board_gone", "body": {"game": "mtg", "slot": slot},
                                     "_sign_pk": "pk-mia"})
                self.assertEqual(ev["kind"], "board_gone")
        f = relay.friends(s)[CODE]
        self.assertEqual((f["status"], f["name"], f["back"], f["sign_pk"]), ("ok", "Mia", "back-text", "pk-mia"))
        self.assertEqual(f["boards"], {})   # the keys went, the friend stayed


class TicketsStayTest(unittest.TestCase):
    """friend_gone takes their copies – my finished trade tickets with them stay (legal 05.12./08.12.2026): the offer
    list and the ticket archive. Throwaway folders only."""

    def setUp(self):
        import json
        import pathlib
        import tempfile
        import types
        import games
        from collection import collectibles, frienddecks, offers
        self._tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self._tmp.cleanup)
        root = self.root = pathlib.Path(self._tmp.name)
        for p in (mock.patch.object(games, "mine", lambda key, *parts: root.joinpath(key, *parts)),
                  mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg")),
                  mock.patch.object(offers, "FILE", root / "mtg" / "offers.json"),
                  mock.patch.object(collectibles, "TICKETS", root / "collectibles" / "tickets")):
            p.start()
            self.addCleanup(p.stop)
        (root / "mtg" / "friends").mkdir(parents=True)
        (root / "mtg" / "friends" / "pid-mia.json").write_text(json.dumps({"id": "pid-mia", "name": "Mia"}), "utf-8")
        frienddecks._file(CODE, "mtg").parent.mkdir(parents=True, exist_ok=True)
        frienddecks._file(CODE, "mtg").write_text(json.dumps({"decks": [{"name": "Mias Deck"}]}), "utf-8")
        done = {"id": "tk1", "partner": ["pid-mia", "Mia"], "status": "booked", "versions": [{"id": "tk1"}]}
        offers.FILE.write_text(json.dumps({"version": 1, "offers": [done]}), "utf-8")
        self.arch = collectibles.TICKETS / "mtg" / "tk1" / "tk1.json"
        self.arch.parent.mkdir(parents=True)
        self.arch.write_text(json.dumps({"collectible": "trade-ticket", "id": "tk1", "from": ["pid-mia", "Mia"]}),
                             "utf-8")
        self.before = (offers.FILE.read_bytes(), self.arch.read_bytes())

    def test_copies_go_tickets_stay(self):
        from collection import frienddecks, offers
        s = settings_with()
        ev = relay.apply(s, {"from": CODE, "kind": relay.FRIEND_GONE, "body": {}, "_sign_pk": "pk-mia"})
        self.assertEqual(ev["kind"], relay.FRIEND_GONE)
        self.assertNotIn(CODE, relay.friends(s))
        self.assertFalse((self.root / "mtg" / "friends" / "pid-mia.json").exists())   # their list copy
        self.assertFalse(frienddecks._file(CODE, "mtg").exists())                      # their deck copy
        self.assertEqual((offers.FILE.read_bytes(), self.arch.read_bytes()), self.before)   # tickets untouched
        self.assertEqual(offers.get("tk1")["status"], "booked")


class ControllerTest(unittest.TestCase):
    """relay_ctl: the plan is made BEFORE remove_friend / block (afterwards the posts' lists no longer name them)."""

    def test_order(self):
        from net import relay_ctl
        calls = []
        ctrl = mock.Mock()
        ctrl.settings = settings_with()
        ctrl._relay_cut_off = lambda code: calls.append("cut_off")
        with mock.patch.object(relay, "remove_friend", side_effect=lambda s, c: calls.append("remove")):
            relay_ctl.RelayControl.relay_remove(ctrl, CODE)
        self.assertEqual(calls[:2], ["cut_off", "remove"])


if __name__ == "__main__":
    unittest.main()
