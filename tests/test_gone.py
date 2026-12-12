"""A friend whose address is gone at the server (lead/legal/Gordon 05.12.2026, docs/entscheidungen/loeschen-gone.md):
„Delete everything, online too“ also deletes the „gone“ parcels, so the friend's app asks itself – at start, then at
most every 22 h, Full Orbit only. Only 410 {gone} without moved/fwd/removed/per_device/by, AND /v1/key 410 {gone} too:
then everything of that friend goes (entry, name, card back, keys, lists, deck copies), quietly; trade tickets stay.
Nothing on unknown, network error, 5xx, block, a move, a removed device, an empty/old server. Deleting withdraws first.
Throwaway folders, a fake server – no network.

    python -m unittest tests/test_gone.py
"""
import json
import pathlib
import tempfile
import types
import unittest
from unittest import mock

import games
from collection import frienddecks
from net import forget, relay

KIM, ANNA = "A1B2C3D4E5F60718", "B2C3D4E5F6071829"
GONE = (410, {"error": "Adresse gewechselt", "gone": True})


class Answer:
    def __init__(self, status, data):
        self.status_code, self._d = status, data

    def json(self):
        if self._d is None:
            raise ValueError("no json")
        return self._d


class Box:
    """The fake box: board/get answers `probe`, /v1/key answers `key`; records what was asked."""

    def __init__(self, probe=GONE, key=GONE):
        self.probe, self.key, self.asked = probe, key, []

    def post(self, settings, path, payload, again=True):
        self.asked.append((path, payload.get("owner")))
        st, d = self.probe
        if st == 200:
            return d
        raise relay.RelayError(d.get("error") or "x", st, d)

    def gated(self, method, url, timeout, **kw):
        self.asked.append(("key", url.rsplit("/", 1)[1]))
        if isinstance(self.key, Exception):
            raise self.key
        return Answer(*self.key)


class Base(unittest.TestCase):
    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self._tmp.name)
        self.box = Box()
        self.p = [mock.patch.object(games, "mine", lambda key, *parts: self.root.joinpath(key, *parts)),
                  mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg")),
                  mock.patch.object(relay, "_post", lambda *a, **k: self.box.post(*a, **k)),
                  mock.patch("net.vault.gated", lambda *a, **k: self.box.gated(*a, **k)),
                  mock.patch.object(relay, "my_code", lambda s: ANNA),
                  mock.patch.object(relay, "_signed", lambda s, m: "sig"),
                  mock.patch.object(relay, "_dev", lambda s, d, m: d),
                  mock.patch.object(relay, "url", lambda s: "http://box")]
        for p in self.p:
            p.start()
        self.s = {"relay": {"on": True, "friends": {
            KIM: {"status": "ok", "name": "Kim", "back": "rot", "pid": "kimpid",
                  "boards": {"mtg/lists": {"key": "k1"}, "mtg/decks": {"key": "k2"}, "mtg/binder-rot": {"key": "k3"}}}},
            "audience": {"codes": [KIM]}}}
        # Kim's copies here: the list file (name + card back) and the deck copy; one finished ticket of mine
        for g in ("mtg", "pokemon"):
            (self.root / g / "friends").mkdir(parents=True)
            (self.root / g / "friends" / "kimpid.json").write_text(json.dumps({"id": "kimpid", "name": "Kim",
                                                                               "back": "rot", "c": []}), "utf-8")
        frienddecks._file(KIM, "mtg").parent.mkdir(parents=True, exist_ok=True)
        frienddecks._file(KIM, "mtg").write_text(json.dumps({"decks": [{"name": "Kims Mardu"}]}), "utf-8")
        (self.root / "tickets").mkdir()
        (self.root / "tickets" / "t1.json").write_text("{}", "utf-8")

    def tearDown(self):
        for p in reversed(self.p):
            p.stop()
        self._tmp.cleanup()

    def kim_left(self):
        return {"entry": KIM in relay.friends(self.s),
                "lists": sorted(str(p.relative_to(self.root)) for p in self.root.glob("*/friends/kimpid.json")),
                "decks": frienddecks._file(KIM, "mtg").exists(),
                "audience": KIM in (relay.state(self.s).get("audience") or {}).get("codes", [])}


class AnswerTest(unittest.TestCase):
    def test_only_plain_gone(self):
        self.assertTrue(relay.gone_answer(410, {"gone": True, "error": "Adresse gewechselt"}))
        for d in ({"gone": True, "moved": "note"}, {"gone": True, "fwd": ""}, {"gone": True, "removed": True},
                  {"moved": True, "per_device": True}, {"gone": True, "by": "x"}, {"gone": 1}, {}, None, "gone"):
            self.assertFalse(relay.gone_answer(410, d), d)
        for st in (0, 403, 404, 429, 500, 502):
            self.assertFalse(relay.gone_answer(st, {"gone": True}), st)


class HealTest(Base):
    def test_gone_twice_everything_goes(self):
        self.assertEqual(relay.gone_check(self.s, now=1e9), [KIM])
        self.assertEqual(self.kim_left(), {"entry": False, "lists": [], "decks": False, "audience": False})
        self.assertTrue((self.root / "tickets" / "t1.json").exists())   # finished trade tickets stay (legal 05.12.)
        self.assertEqual([a[0] for a in self.box.asked], ["/v1/board/get", "key"])   # the probe, then the key

    def test_nothing_goes(self):
        cases = {
            "network": ((0, {}), GONE),
            "5xx": ((500, {"error": "x"}), GONE),
            "block": ((403, {"error": "nicht erlaubt"}), GONE),
            "unknown / nothing posted (an empty or old server)": ((404, {"error": "nichts ausgelegt"}), (404, {})),
            "there": ((200, {"data": "x"}), GONE),
            "moved with a note for me": ((410, {"moved": "note"}), GONE),
            "fwd": ((410, {"fwd": "abc"}), GONE),
            "removed device": ((410, {"gone": True, "removed": True}), GONE),
            "per_device": ((410, {"moved": True, "per_device": True}), GONE),
            "by": ((410, {"gone": True, "by": "x"}), GONE),
            "key answers": (GONE, (200, {"sign_pk": "x"})),
            "key unknown": (GONE, (404, {"error": "unbekannt"})),
            "key 5xx": (GONE, (502, None)),
            "key moved": (GONE, (410, {"gone": True, "removed": True})),
            "key no network": (GONE, OSError("down")),
        }
        for name, (probe, key) in cases.items():
            with self.subTest(name):
                self.box.probe, self.box.key = probe, key
                relay.state(self.s).pop("gone_check", None)
                self.assertEqual(relay.gone_check(self.s, now=1e9), [])
                left = self.kim_left()
                self.assertTrue(left["entry"] and left["decks"] and left["audience"], left)
                self.assertEqual(len(left["lists"]), 2)

    def test_at_most_every_22_hours(self):
        self.box.probe = (404, {})
        relay.gone_check(self.s, now=1e9)
        self.assertEqual(len(self.box.asked), 1)
        relay.gone_check(self.s, now=1e9 + 21 * 3600)
        self.assertEqual(len(self.box.asked), 1)   # not again within 22 h
        relay.gone_check(self.s, now=1e9 + 22 * 3600)
        self.assertEqual(len(self.box.asked), 2)

    def test_blocked_and_asked_keep_their_ways(self):
        for status in ("blocked", "asked", "pending"):
            with self.subTest(status):
                relay.friends(self.s)[KIM]["status"] = status
                self.assertFalse(relay.drop_gone(self.s, KIM))
                self.assertIn(KIM, relay.friends(self.s))

    def test_uninstaller_case_heals(self):
        """Kim uninstalls (notify=False: no board_gone, nothing to Anna); the box then answers 410 gone for Kim –
        Anna's round removes everything."""
        kim = {"relay": {"on": True, "posted": {"mtg/lists": {"to": [ANNA]}}}}
        sent = []
        with mock.patch("net.boxbase.full", lambda: True), \
                mock.patch.object(relay, "withdraw_all", lambda st: sent.append("withdraw")), \
                mock.patch.object(relay, "send", lambda *a, **k: sent.append("send")), \
                mock.patch.object(forget, "forget", lambda st, g=None: forget.Result(forget.DELETED)):
            forget.delete_server(kim, notify=False, full=True)
        self.assertEqual(sent, [])
        self.assertEqual(relay.gone_probe(self.s, now=1e9), [KIM])
        self.assertTrue(relay.drop_gone(self.s, KIM))
        self.assertEqual(self.kim_left(), {"entry": False, "lists": [], "decks": False, "audience": False})

    def test_old_case_deleted_before_this_update(self):
        """Kim deleted weeks ago with an old app; Anna's app gets the update now: the first round heals it."""
        relay.state(self.s).pop("gone_check", None)   # a fresh update has never checked
        self.assertEqual(relay.gone_check(self.s, now=2e9), [KIM])
        self.assertFalse(self.kim_left()["entry"])


class CtlTest(Base):
    def ctl(self, full=True, on=True):
        from net import relay_ctl
        c = types.SimpleNamespace(settings=self.s, ran=[])
        c._relay_bg = lambda what, fn: c.ran.append(what)
        relay.state(self.s)["on"] = on
        with mock.patch("net.boxbase.full", lambda: full):
            relay_ctl.RelayControl.relay_gone_check(c)
        return c.ran

    def test_full_orbit_and_mailbox_only(self):
        self.assertEqual(self.ctl(), ["gone"])
        self.assertEqual(self.ctl(full=False), [])
        self.assertEqual(self.ctl(on=False), [])

    def test_not_again_within_22_hours(self):
        import time
        relay.state(self.s)["gone_check"] = time.time() - 3600
        self.assertEqual(self.ctl(), [])


class DeleteTest(unittest.TestCase):
    """Deleting in Settings: first take back what is shared and tell those friends (like the web), then /v1/forget.
    The uninstaller: /v1/forget only."""

    def run_delete(self, full_orbit=True, withdraw=None, notify=True):
        order = []
        s = {"relay": {"on": True, "posted": {"mtg/lists": {"to": [KIM]}}}}
        w = withdraw or (lambda st: order.append("withdraw") or 1)
        with mock.patch("net.boxbase.full", lambda: full_orbit), \
                mock.patch.object(relay, "withdraw_all", w), \
                mock.patch.object(relay, "register", lambda st: order.append("register")), \
                mock.patch.object(relay, "send", lambda *a, **k: order.append("send")), \
                mock.patch.object(forget, "forget", lambda st, g=None: order.append("forget") or forget.Result(forget.DELETED)):
            r = forget.delete_server(s, notify=notify, full=True)
        return order, r

    def test_settings_withdraw_then_forget(self):
        order, r = self.run_delete()
        self.assertEqual(order, ["withdraw", "forget"])
        self.assertEqual(r.status, forget.DELETED)

    def test_uninstaller_sends_nothing_else(self):
        """legal (forget.py head): the uninstaller sends nothing else – no register, no messages to friends."""
        order, r = self.run_delete(notify=False)
        self.assertEqual(order, ["forget"])
        self.assertEqual(r.status, forget.DELETED)

    def test_a_failing_friend_never_blocks(self):
        def boom(st):
            raise relay.RelayError("down", 0)
        order, r = self.run_delete(withdraw=boom)
        self.assertEqual(order, ["forget"])
        self.assertEqual(r.status, forget.DELETED)

    def test_outside_full_orbit_nothing_to_withdraw(self):
        order, _r = self.run_delete(full_orbit=False)
        self.assertEqual(order, ["forget"])


if __name__ == "__main__":
    unittest.main()
