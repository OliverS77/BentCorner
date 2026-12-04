"""PC bar + Orbit page (Oliver 30.11.2026, docs/entscheidungen/orbit-listen.md): the tab "trade" is only "Lists", friends,
trade offers and what you share live on the page "orbit"; „Shared by you“ shows only what goes out today (the same
source as the parcel: relay_share_contents) and leads to each switch where it lives – nothing new is shared from there.

    python -m unittest tests/test_orbit_page.py
"""
import pathlib
import re
import types
import unittest
from unittest import mock

from collection import trade
from tests.test_share_library import FRIEND, Ctrl, backend, contents

ROOT = pathlib.Path(__file__).resolve().parents[1]


class Bar(unittest.TestCase):
    def test_tabs_and_order(self):
        import app
        keys = [k for k, _ in app.NAV_ITEMS]
        self.assertIn("orbit", keys)
        self.assertEqual(dict(app.NAV_ITEMS)["trade"], "Lists")
        nav = (ROOT / "qml/components/NavStatic.qml").read_text("utf-8")
        self.assertIn('[["scan", "sessions"], ["library", "decks", "trade"], ["import"]]', nav)   # Play out 04.12.
        self.assertIn('["orbit", "profile", "settings"]', nav)
        self.assertNotIn("friendsBtn", nav)                       # the friends button is gone, Orbit took its place
        self.assertFalse((ROOT / "qml/components/FriendsMenu.qml").exists())

    def test_playtest_is_a_view_of_decks(self):
        """Oliver 04.12.2026 (lead): the top tab "Play" is gone – "Decks | Playtest" inside the Decks tab, like
        Logs | Stats; the page key stays "testing" (settings, page use)."""
        import app
        from locales import de
        self.assertEqual(dict(app.NAV_ITEMS)["decks"], "Decks")      # one line, not stacked
        self.assertEqual(dict(app.NAV_ITEMS)["testing"], "Playtest")
        self.assertEqual(de.TEXTS["Playtest"], "Playtest")
        self.assertEqual(de.TEXTS["Play"], "Spielen")                    # the setup's mini game button keeps its word
        nav = (ROOT / "qml/components/NavStatic.qml").read_text("utf-8")
        self.assertIn('if (key === "testing") key = "decks"', nav)
        main = (ROOT / "qml/Main.qml").read_text("utf-8")
        self.assertIn('key === "testing" ? "decks"', main)
        self.assertIn("win.tabOf(key) === win.tabOf(win.prev)", main)
        for name, view in (("DecksPage.qml", "decks"), ("TestPage.qml", "testing")):
            qml = (ROOT / "qml/pages" / name).read_text("utf-8")
            self.assertIn("SessionsHead {", qml, name)
            self.assertIn(f'view: "{view}"', qml, name)
            self.assertIn('{ key: "decks", text: shell.text("Decks") }, { key: "testing", text: shell.text("Playtest") }', qml)
        self.assertNotIn('shell.text("Play")', (ROOT / "qml/pages/TestPage.qml").read_text("utf-8"))

    def test_playtest_shows_the_open_folder(self):
        """lead 04.12. (like the web): Playtest shows only the decks of the folder open in Decks."""
        import types
        from ui import qtesting
        ds = [{"id": "a", "folder": "Commander"}, {"id": "b"}, {"id": "c", "folder": "Fun"}]
        page = types.SimpleNamespace(folder=None, folders=lambda: ["Commander", "Fun"])
        tb = types.SimpleNamespace(ctrl=types.SimpleNamespace(deck_page=page, settings={}))
        ids = lambda: [d["id"] for d in qtesting.TestBackend._shown(tb, ds)]   # noqa: E731
        self.assertEqual(ids(), ["a", "b", "c"])          # Alle Decks
        page.folder = ""
        self.assertEqual(ids(), ["b"])                    # Ohne Ordner
        page.folder = "Fun"
        self.assertEqual(ids(), ["c"])
        page.folder = "Gone"
        self.assertEqual(ids(), ["a", "b", "c"])          # a folder that's gone: all, like the Decks page
        tb.ctrl = types.SimpleNamespace(deck_page=None, settings={"deck_folder": "Commander"})
        self.assertEqual(ids(), ["a"])                    # Decks not built yet: the saved folder

    def test_veil_has_a_colour(self):
        """library 30.11.: T.tile is the scan page's spacing table – as a colour the veil was black in the light look."""
        veil = (ROOT / "qml/components/PriceVeil.qml").read_text("utf-8")
        self.assertNotIn("color: full ? T.tile", veil)
        self.assertIn("color: full ? T.surface", veil)

    def test_old_start_page_lands_on_lists(self):
        import app
        self.assertEqual(app.START_PAGES["trade"], "Lists")       # who had „Lists & Orbit“ as start page

    def test_orbit_is_a_page_of_the_trade_feature(self):
        src = (ROOT / "ui/quickshell.py").read_text("utf-8")
        self.assertIn('PAGE_FILES["orbit"] = "TradePage.qml"', src)
        self.assertIn('feat = "trade" if key == "orbit" else key', src)

    def test_no_hint_names_the_old_place(self):
        """legal 29.11.: the hints with „Lists & Orbit → …“ move along."""
        for f in ["app.py", "net/relay_ctl.py", "ui/tradeview.py", "ui/qsetpages.py", "ui/qimport.py", "ui/qtrade.py",
                  "ui/qshared.py", "qml/components/DetailView.qml", "qml/components/LibraryView.qml",
                  "qml/components/ListsPanel.qml", "qml/components/FriendRail.qml", "qml/pages/TradePage.qml"]:
            src = (ROOT / f).read_text("utf-8")
            shown = re.findall(r'(?:\btr|shell\.text|TEXT|DIFFERS)\s*[(=]\s*f?["\']([^"\']*)', src) \
                + re.findall(r'^[A-Z_]+ = "([^"]*)"', src, re.M)
            bad = [t for t in shown if "Lists & Orbit" in t or "friends menu" in t]
            self.assertEqual(bad, [], f)

    def test_request_note_while_typing_the_id(self):
        """legal 06.11./30.11.: while adding a friend by ID, what a request carries stays visible – word for word."""
        from locales import de
        rail = (ROOT / "qml/components/FriendRail.qml").read_text("utf-8")
        note = "Whoever gets your request sees your name and your card back."
        self.assertIn('visible: ask.open && ask.mode === "add"; width: parent.width; wrapMode: Text.Wrap\n'
                      '                   text: shell.text("%s")' % note, rail.replace("\r\n", "\n"))
        self.assertIn('else if (mode === "add") ask.err = rail.pp.addFriend(text)', rail)
        self.assertEqual(de.TEXTS[note], "Wer deine Anfrage bekommt, sieht deinen Namen und deinen Kartenrücken.")

    def test_new_texts_have_german(self):
        from locales import de
        for en in ("Shared by you", "Add cards (Orbit) …", "Edit under Lists",
                   "No friends yet – add a friend by ID under Orbit → Friends."):
            self.assertIn(en, de.TEXTS, en)


class Folders(unittest.TestCase):
    """Lists keeps its folder, Orbit its view – an old „offers“/„shared“ from before leads to Orbit's view."""

    def host(self, folder):
        from ui import qtrade
        h = types.SimpleNamespace(ctrl=types.SimpleNamespace(settings={"trade_folder": folder}),
                                  FOLDERS=qtrade.TradeBackend.FOLDERS, ORBIT_FOLDERS=qtrade.TradeBackend.ORBIT_FOLDERS,
                                  ORBIT_VIEWS=qtrade.TradeBackend.ORBIT_VIEWS,
                                  listsChanged=types.SimpleNamespace(emit=lambda: None),
                                  shared_b=types.SimpleNamespace(refresh=lambda: None))
        h.setOrbitView = lambda k: qtrade.TradeBackend.setOrbitView(h, k)
        return h, qtrade.TradeBackend

    def test_old_folder_falls_back_to_wishlists(self):
        h, tb = self.host("offers")
        self.assertEqual(tb.folder.fget(h), "wish")
        h, tb = self.host("alarms")
        self.assertEqual(tb.folder.fget(h), "alarms")

    def test_orbit_folders_switch_orbit_view(self):
        h, tb = self.host("have")
        self.assertEqual(tb.orbitView.fget(h), "friends")         # „Friends“ is open when Orbit opens
        tb.setFolder(h, "shared")
        self.assertEqual((tb.orbitView.fget(h), h.ctrl.settings["trade_folder"]), ("shared", "have"))
        tb.setFolder(h, "offers")
        self.assertEqual(tb.orbitView.fget(h), "friends")
        self.assertEqual(tb.folder.fget(h), "have")                # Lists stays where it was


def overview(settings, lists, binders):
    """qshared.overview on a small controller: the open game's lists and all binders as given."""
    from ui import qshared
    c = Ctrl(settings)
    c.relay_share_contents = lambda: _contents(c, lists, binders)
    with mock.patch.object(trade, "lists", side_effect=lambda kind: lists.get(kind, [])), \
            mock.patch("ui.qbinder.all_binders", return_value=binders), \
            mock.patch("games.current", return_value=types.SimpleNamespace(key="mtg")):
        return qshared.overview(c), c.relay_share_contents()


def _contents(c, lists, binders):
    from net import relay_ctl
    with mock.patch.object(trade, "lists", side_effect=lambda kind: lists.get(kind, [])), \
            mock.patch("ui.qbinder.shared_binders", return_value=[(g, b) for g, b in binders if b.get("shared")]):
        return relay_ctl.RelayControl.relay_share_contents(c)


LISTS = {"wish": [{"id": "main", "name": "Wishlist", "shared": True}, {"id": "w2", "name": "Ideen"}],
         "have": [{"id": "trade", "name": "Trade cards"}, {"id": "h2", "name": "Doppelte", "shared": True}]}
BINDERS = [("mtg", {"id": "b1", "name": "Rares", "shared": True}), ("pokemon", {"id": "b2", "name": "Holo"})]


class SharedByYou(unittest.TestCase):
    def test_rows_are_exactly_what_goes_out(self):
        for lib in (True, False):
            s = {"share_library": lib, "relay": {"on": True, "friends": dict(FRIEND)}}
            view, c = overview(s, LISTS, BINDERS)
            rows = {(i["kind"], i["key"]) for i in view["items"]}
            want = ({("library", "library")} if c["library"] else set()) | {(k, x["id"]) for k, x in c["lists"]} \
                | {("binder", b["id"]) for _g, b in c["binders"]}
            self.assertEqual(rows, want)
            self.assertTrue(all(i["on"] for i in view["items"]))   # nothing that isn't shared today
        self.assertEqual(rows, {("wish", "main"), ("have", "h2"), ("binder", "b1")})

    def test_no_switch_for_content_on_the_page(self):
        qml = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        self.assertNotIn("tradeShared.setItem", qml)                   # rows lead to their switch, they aren't one
        self.assertIn("tradeShared.goTo(", qml)

    def test_go_to_the_switch(self):
        from ui import qshared
        pages, folders = [], []
        host = types.SimpleNamespace(page=types.SimpleNamespace(open_me=lambda: None), setFolder=folders.append,
                                     ctrl=types.SimpleNamespace(stream=types.SimpleNamespace(
                                         show_page=lambda k, tab=None, back=False: pages.append((k, tab, back)))))
        b = types.SimpleNamespace(ctrl=host.ctrl, host=host)
        qshared.SharedBackend.goTo(b, "library", "library", "mtg")
        qshared.SharedBackend.goTo(b, "have", "h2", "mtg")
        qshared.SharedBackend.goTo(b, "binder", "b1", "pokemon")
        self.assertEqual(pages, [("settings", "privacy", True), ("trade", None, True), ("trade", None, True)])
        self.assertEqual(folders, ["have", "binders"])

    def test_friends_on_first_off_grey_below(self):
        s = {"relay": {"on": True, "friends": {"A" * 16: {"name": "Alex", "status": "ok"},
                                               "B" * 16: {"name": "Mika", "status": "ok"}},
                       "share": ["B" * 16]}}
        with mock.patch("net.relay.share_codes", return_value=["B" * 16]):
            view, _c = overview(s, LISTS, BINDERS)
        self.assertEqual([(f["name"], f["on"]) for f in view["friends"]], [("Mika", True), ("Alex", False)])

    def test_switching_a_grey_friend_on_is_as_before(self):
        """lead 30.11.: the friend switch stays where it was – same call, same effect as before the Orbit page."""
        c, b, _h = backend({"relay": {"on": True, "friends": dict(FRIEND)}})
        calls = []
        c.relay_share_friend = lambda code, on: calls.append((code, on))
        b.setFriend("F" * 16, True)
        self.assertEqual(calls, [("F" * 16, True)])
        self.assertEqual(b.note, "")
        b.setFriend("F" * 16, False)
        self.assertEqual(calls[-1], ("F" * 16, False))
        self.assertTrue(b.note)                                        # off: the line legal wrote (never „deleted“)

    def test_outside_full_orbit_only_the_note(self):
        """No switch reachable that goes around the level: below Full Orbit the view has no friends, the page the veil."""
        view, _c = overview({"share_library": True, "relay": {"on": False}}, LISTS, BINDERS)
        self.assertEqual(view["friends"], [])
        self.assertFalse(view["full"])
        qml = (ROOT / "qml/pages/TradePage.qml").read_text("utf-8")
        self.assertIn('active: me.fold === "shared" && shell.friendsOn', qml)   # the rows only in Full Orbit


if __name__ == "__main__":
    unittest.main()
