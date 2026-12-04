"""Deck teilen (lead/legal 04.12.2026, docs/entscheidungen/deck-teilen.md; format labs/_library/deckteilen/FORMAT.md,
the same on PC and web): what goes out (only shared decks; name, format, commanders, cards – nothing else), one post
„decks“ per game, taken back when none is shared; the friend's copy (local only, gone when sharing ends, when the
friend is removed or blocked, on a new ID / leaving Full Orbit); the report sends the deck titles; a friend who shares
only decks or binders gets a page with just „Profile“; a friend's deck is view only; copies and the trash start
unshared. Throwaway folders only, no network.

    python -m unittest tests/test_deck_share.py
"""
import json
import pathlib
import tempfile
import time
import types
import unittest
from unittest import mock

import games
from collection import frienddecks
from net import relay
from ui import qtrade_friends, tradeview   # before games.current is faked (carddb reads it on import)

A, B = "A1B2C3D4E5F60718", "B2C3D4E5F6071829"
EXAMPLE = {"v": 1, "kind": "decks", "x_future": {"ignored": True}, "decks": [
    {"id": "3f9a1c2b7d10", "name": "Atraxa Superfriends", "format": "commander", "commanders": [["one", "196"]],
     "cards": [["mh2", "254", 1, "main"], ["neo", "280", 8, "main"], ["mkm", "112", 1, "side"]]},
    {"id": "a0b1c2d3e4f5", "name": "Grüne Wölfe – „Test“ ★", "format": "commander", "x_unknown": "übergehen",
     "commanders": [["cmr", "361"], ["cmr", "323"]],
     "cards": [["war", "1★", 1, "main"], ["sld", "1500a", 1, "main"], ["dmu", "277", 12, "main"], ["mom", "200", 1, "maybe"],
               ["lci", "9", 2, "side"]]},
    {"id": "000000000abc", "name": "Ohne Format", "format": None, "commanders": [], "cards": [["m21", "1", 4, "main"]]},
    {"id": "ffffffffffff", "name": "Leer", "format": "standard", "commanders": [], "cards": []}]}
FORMAT_DIR = pathlib.Path(__file__).resolve().parents[1].parent.parent / "labs" / "_library" / "deckteilen"


class Mine(unittest.TestCase):
    """games.mine → a throwaway folder per game."""

    def setUp(self):
        self._tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self._tmp.name)
        self.p = [mock.patch.object(games, "mine", lambda key, *parts: self.root.joinpath(key, *parts)),
                  mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg"))]
        for p in self.p:
            p.start()

    def tearDown(self):
        for p in reversed(self.p):
            p.stop()
        self._tmp.cleanup()


class FormatTest(unittest.TestCase):
    def test_read_the_shared_example(self):
        """The common example (beispiel.json, ports – if it lies next to FORMAT.md; else the copy above)."""
        f = FORMAT_DIR / "beispiel.json"
        body = json.loads(f.read_text("utf-8")) if f.exists() else EXAMPLE
        got = frienddecks.read(body)
        self.assertEqual(len(got), 4)
        self.assertEqual([d["name"] for d in got][:2], ["Atraxa Superfriends", "Grüne Wölfe – „Test“ ★"])
        for d in got:
            self.assertEqual(set(d), {"id", "name", "format", "commanders", "cards"})   # x_* dropped
        self.assertEqual(got[1]["commanders"], [["cmr", "361"], ["cmr", "323"]])
        self.assertIn(["war", "1★", 1, "main"], got[1]["cards"])
        self.assertEqual([c[3] for c in got[1]["cards"]][-2:], ["maybe", "side"])   # order as in the file
        self.assertIsNone(got[2]["format"])
        self.assertEqual(got[3]["cards"], [])                                       # an empty deck is a deck

    def test_read_refuses(self):
        self.assertIsNone(frienddecks.read({"v": 2, "kind": "decks", "decks": []}))   # newer: not shown
        self.assertIsNone(frienddecks.read({"v": 1, "kind": "binder", "decks": []}))
        self.assertIsNone(frienddecks.read([1]))
        got = frienddecks.read({"v": 1, "kind": "decks", "decks": [
            {"id": "x", "name": "N" * 200, "cards": [["a", "1", "x", "main"], ["b", "2", 0, "weird"], "junk"]}, 5]})
        self.assertEqual(len(got[0]["name"]), frienddecks.NAME_MAX)
        self.assertEqual(got[0]["cards"], [["b", "2", 1, "main"]])                 # bad count dropped, count ≥ 1

    def test_payload_only_what_legal_allows(self):
        rows = {"s1": {"set_code": "ONE", "number": "196"}, "s2": {"set_code": "neo", "number": "280"},
                "s3": {"set_code": "mkm", "number": "112"}}
        mine = [{"id": "d1", "name": "Atraxa", "format": "commander", "commanders": ["s1"],
                 "cards": [{"sid": "s2", "count": 8, "board": "main"}, {"sid": "s3", "count": 1, "board": "side"},
                           {"sid": "gone", "count": 1}],
                 "notes": "privat", "tokens": {"x": 1}, "cover": "s2", "tags": ["a"], "built": True, "games": 9,
                 "created": 1, "updated": 2, "shared": True},
                {"id": "d2", "name": "Nicht geteilt", "cards": [{"sid": "s2", "count": 1}]}]
        body = frienddecks.payload(mine, rows)
        self.assertEqual(set(body), {"v", "kind", "decks"})
        self.assertEqual(len(body["decks"]), 1)                                     # only the shared one
        d = body["decks"][0]
        self.assertEqual(set(d), {"id", "name", "format", "commanders", "cards"})
        self.assertEqual(d["commanders"], [["one", "196"]])
        self.assertEqual(d["cards"], [["neo", "280", 8, "main"], ["mkm", "112", 1, "side"]])   # unknown card left out
        self.assertNotIn("privat", json.dumps(body))
        self.assertEqual(frienddecks.read(body)[0], d)                              # what goes out comes back the same


class CopyTest(Mine):
    def test_store_load_drop_and_names(self):
        frienddecks.store(A, frienddecks.read(EXAMPLE))
        frienddecks.store(A, [{"id": "p", "name": "Pika", "format": None, "commanders": [], "cards": []}], "pokemon")
        self.assertEqual(len(frienddecks.load(A)), 4)
        self.assertEqual(sorted(frienddecks.names(A))[:2], ["Atraxa Superfriends", "Grüne Wölfe – „Test“ ★"])
        self.assertIn("Pika", frienddecks.names(A))
        frienddecks.drop(A, "mtg")
        self.assertEqual(frienddecks.load(A), [])
        self.assertEqual(len(frienddecks.load(A, "pokemon")), 1)
        frienddecks.drop(A)                                                         # all games
        self.assertEqual(frienddecks.names(A), [])

    def test_drop_all(self):
        frienddecks.store(A, [])
        frienddecks.store(B, [], "pokemon")
        frienddecks.drop_all()
        self.assertFalse(list(self.root.rglob("*.json")))

    def test_bad_code_never_a_path(self):
        for bad in ("../settings", "A/B", "", "C:x"):
            with self.assertRaises(ValueError):
                frienddecks._file(bad)
            self.assertEqual(frienddecks.load(bad), [])
            frienddecks.drop(bad)                                                   # quiet

    def test_as_deck_view_only(self):
        fd = frienddecks.read(EXAMPLE)[0]
        by = {("one", "196"): {"id": "c1"}, ("mh2", "254"): {"id": "x1"}, ("neo", "280"): {"id": "x2"}}
        d = frienddecks.as_deck(fd, by, {"code": A, "name": "Alex"})
        self.assertEqual(d["commanders"], ["c1"])
        self.assertEqual([c["sid"] for c in d["cards"]], ["x1", "x2"])              # unknown print left out
        self.assertEqual(d["_friend"], {"code": A, "name": "Alex", "deck": "3f9a1c2b7d10"})
        self.assertNotIn("c1", [c["sid"] for c in d["cards"]])                       # commander only once


class EndTest(Mine):
    def settings(self):
        return {"relay": {"on": True, "friends": {A: {"status": "ok", "name": "Alex", "pid": "p-alex",
                                                      "boards": {"mtg/decks": {"key": "k", "t": 1, "title": ""},
                                                                 "mtg/binder-b1": {"key": "k2", "title": "Rot"}}}}}}

    def test_remove_and_block_drop_the_copy(self):
        s = self.settings()
        frienddecks.store(A, frienddecks.read(EXAMPLE))
        relay.remove_friend(s, A)
        self.assertEqual(frienddecks.load(A), [])
        s = self.settings()
        frienddecks.store(A, frienddecks.read(EXAMPLE))
        relay.block(s, A)
        self.assertEqual(frienddecks.load(A), [])

    def test_report_sends_the_deck_titles(self):
        s = self.settings()
        frienddecks.store(A, frienddecks.read(EXAMPLE))
        out = relay.report_content(s, A)
        self.assertIn("Atraxa Superfriends", out["shared"])
        self.assertIn("Leer", out["shared"])
        self.assertIn("Rot", out["shared"])                                         # binders as before
        self.assertFalse([t for t in out["shared"] if t.endswith("/decks")])         # never the slot's key

    def test_missing_copy_is_fetched(self):
        s = self.settings()
        s["relay"]["friends"][A]["boards"]["mtg/decks"].update(until=time.time() + 99, fetched=1)
        self.assertEqual(frienddecks.missing(s, "mtg"), [A])                          # fetched, but no copy here
        frienddecks.store(A, [])
        self.assertEqual(frienddecks.missing(s, "mtg"), [])
        s["relay"]["friends"][A]["boards"]["mtg/decks"]["until"] = time.time() - 1
        frienddecks.drop(A)
        self.assertEqual(frienddecks.missing(s, "mtg"), [])                           # expired: left alone


class ShareTest(Mine):
    """auto_share: one post per game; again only if changed or a day old; taken back when nothing is shared."""

    def ctrl(self, posted=None):
        st = {"on": True, "friends": {A: {"status": "ok", "name": "Alex"}}, "posted": posted or {}}
        c = types.SimpleNamespace(settings={"relay": st}, jobs=[])
        c._relay_bg = lambda what, fn: c.jobs.append(what)
        return c

    def run_share(self, c, bodies, **kw):
        with mock.patch.object(frienddecks, "game_payload", lambda k: bodies.get(k)), \
                mock.patch.object(games, "GAMES", [("mtg", "Magic", True), ("pokemon", "Pokémon", True),
                                                   ("lorcana", "Lorcana", False)]):
            frienddecks.auto_share(c, **kw)

    def test_put_once_then_only_on_change(self):
        c = self.ctrl()
        body = {"v": 1, "kind": "decks", "decks": [{"id": "d"}]}
        self.run_share(c, {"mtg": body})
        self.assertEqual(c.jobs, ["decks_put"])
        c.settings["relay"]["posted"]["mtg/decks"] = {"t": time.time()}
        self.run_share(c, {"mtg": body})
        self.assertEqual(c.jobs, ["decks_put"])                                     # unchanged: nothing
        self.run_share(c, {"mtg": dict(body, decks=[{"id": "d2"}])})
        self.assertEqual(c.jobs, ["decks_put"] * 2)                                 # changed: again
        self.run_share(c, {"mtg": dict(body, decks=[{"id": "d2"}])}, force=True)
        self.assertEqual(c.jobs, ["decks_put"] * 3)                                 # new key (friend left)

    def test_nothing_shared_takes_back(self):
        c = self.ctrl(posted={"mtg/decks": {"t": time.time()}})
        self.run_share(c, {})
        self.assertEqual(c.jobs, ["decks_gone"])
        c2 = self.ctrl()
        self.run_share(c2, {})
        self.assertEqual(c2.jobs, [])                                               # never posted: nothing to take back

    def test_only_one_game_and_not_without_orbit(self):
        c = self.ctrl()
        self.run_share(c, {"mtg": {"d": 1}, "pokemon": {"d": 2}}, only="pokemon")
        self.assertEqual(c.jobs, ["decks_put"])
        c.settings["relay"]["on"] = False
        c.jobs.clear()
        self.run_share(c, {"mtg": {"d": 3}})
        self.assertEqual(c.jobs, [])


class StartUnsharedTest(unittest.TestCase):
    def test_trash_and_versions_start_unshared(self):
        from collection import deckcore
        d = {"id": "d", "name": "Deck", "shared": True, "cards": []}
        self.assertNotIn("shared", deckcore._unshared(d))
        self.assertTrue(d["shared"])                                                 # the deck itself untouched
        page = types.SimpleNamespace(decks=[d], save=lambda: None, fill_overview=lambda: None, toast=lambda *a: None)
        deckcore.DeckPage.duplicate_version(page, d) if hasattr(deckcore, "DeckPage") else \
            next(v for v in vars(deckcore).values() if isinstance(v, type) and hasattr(v, "duplicate_version")
                 ).duplicate_version(page, d)
        self.assertNotIn("shared", page.decks[-1])

    def test_view_only_undoes_every_change(self):
        from collection import deckcore
        orig = {"id": "friend-x", "name": "Atraxa", "cards": [{"sid": "a", "count": 1}], "_friend": {"code": A}}
        ed = types.SimpleNamespace(readonly=True, orig=orig, deck={"cards": []}, refreshed=0)
        ed.refresh = lambda: setattr(ed, "refreshed", ed.refreshed + 1)
        deckcore.DeckEditor.changed(ed)
        self.assertEqual(ed.deck, orig)
        self.assertEqual(ed.refreshed, 1)
        ed.dirty = True
        deckcore.DeckEditor.save_deck(ed)                                           # never saved


class BareFriendTest(Mine):
    """A mailbox friend without a list file: a page with only „Profile“ if they share decks or binders (lead 04.12.)."""

    def backend(self, boards):
        s = {"relay": {"on": True, "friends": {A: {"status": "ok", "name": "Alex", "pid": "p-alex", "boards": boards}}}}
        b = types.SimpleNamespace(ctrl=types.SimpleNamespace(settings=s))
        b._relay_code = lambda fid: A if fid == "p-alex" else None
        return lambda: qtrade_friends.FriendsBackend._bare_friend(b, "p-alex")

    def test_only_decks(self):
        bare = self.backend({"mtg/decks": {"key": "k"}})
        self.assertIsNone(bare())                                                    # key, but nothing fetched yet
        frienddecks.store(A, frienddecks.read(EXAMPLE))
        self.assertEqual(bare(), {"id": "p-alex", "name": "Alex", "back": None})

    def test_only_binders_and_nothing(self):
        self.assertEqual(self.backend({"pokemon/binder-b1": {"key": "k"}})()["name"], "Alex")
        self.assertIsNone(self.backend({})())

    def test_tabs_and_profile_only(self):
        page = types.SimpleNamespace(bare=True, FRIEND_TABS=tradeview.TradePageView.FRIEND_TABS
                                     if hasattr(tradeview, "TradePageView") else
                                     next(v for v in vars(tradeview).values() if isinstance(v, type)
                                          and hasattr(v, "FRIEND_TABS")).FRIEND_TABS,
                                     tab_text=lambda k: k)
        tabs = qtrade_friends.FriendsBackend.friendTabs.fget(types.SimpleNamespace(page=page))
        self.assertEqual([t["key"] for t in tabs], ["profile"])
        page.bare = False
        tabs = qtrade_friends.FriendsBackend.friendTabs.fget(types.SimpleNamespace(page=page))
        self.assertIn("trade", [t["key"] for t in tabs])


class TextsTest(unittest.TestCase):
    def test_things_counts_decks(self):
        from ui import qshared
        with mock.patch.object(qshared, "tr", lambda s: s):
            self.assertEqual(qshared.things(1, 0, 1), "1 list and 1 deck")
            self.assertEqual(qshared.things(2, 1, 3), "2 lists, 1 binder and 3 decks")
            self.assertEqual(qshared.things(0, 0, 0), "")

    def test_german_for_every_new_sentence(self):
        import re
        from locales import de

        def tr(s):
            if s in de.TEXTS:
                return de.TEXTS[s]
            for a, b in de.RULES:
                if re.fullmatch(a, s):
                    return re.sub(a, b, s)
            return None
        for s in ("Share with friends", "Shared with you", "Isn't sharing a deck with you right now.", "DECKS",
                  "All cards in this deck", "1 deck", "3 decks", "Shared with you – from all games",
                  "Only your friends see it – name, format and cards. No prices, no notes.",
                  "Shared by Alex · view only", "From Alex · view only – values with your prices (≈).",
                  "Switch to Pokémon to open it", "Decks not posted: boom",
                  "Almost full: you share 18 of at most 20 things (lists and decks per game, binders).",
                  "The mailbox holds at most 20 shared things (lists and decks per game, binders) – take something back first."):
            self.assertTrue(tr(s), s)
        self.assertEqual(tr("Isn't sharing a deck with you right now."), "Teilt gerade kein Deck mit dir.")
