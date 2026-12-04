"""What friends shared never goes into a backup and never comes back from one (legal 04.12.2026): the content of
my-data/friends (their lists and library) and all of my-data/friend-decks stay out of the ZIP, the automatic backup and
the silent safety copies; restoring – also an old file that still holds them, also with „keep the ID“ – leaves it out.
Of each friend file only a SHELL goes along (lead/Oliver 04.12., like the web): id, name, card back, folder – after
restoring everything stands as before. Their keys and the friends list in settings.json stay; the posts count as never
fetched, so the device fetches the content afresh. Throwaway folders only.

    python -m unittest tests/test_backup_no_friends.py
"""
import json
import time
import types
import zipfile
from unittest import mock

from system import autobackup, datastore
from tests.test_autobackup import _Home

FRIENDS = {"A1B2C3D4E5F60718": {"status": "ok", "name": "Alex", "pid": "p-alex", "sign_pk": "pk",
                                "boards": {"mtg/lists": {"key": "k1", "t": 5, "until": 9999999999, "fetched": 5},
                                           "mtg/binder-b1": {"key": "k2", "t": 6, "fetched": 6}}}}
ALEX_FILE = {"id": "p-alex", "name": "Alex vom Spieleabend", "back": "b64back", "folder": "spieleabend",
             "source": "relay", "what": "lists", "date": 5, "imported": 5,
             "cards": [["one", "1", "en", 0, 1, "Card A"]], "wants": [["Card B", 1, "neo", "2"]],
             "library": [["one", "1", "en", 0, 4]], "previous": 3}
SHELL = {"id": "p-alex", "name": "Alex vom Spieleabend", "back": "b64back", "folder": "spieleabend", "source": "relay",
         "what": "lists", "cards": [], "wants": [], "shell": True}


class NoFriendsInBackupTest(_Home):
    def settings(self):
        return json.loads(self.settings_file.read_text("utf-8"))

    def fill_friends(self):
        self.fill()
        s = self.settings()
        s["relay"] = {"on": True, "friends": json.loads(json.dumps(FRIENDS))}
        self.write("settings.json", json.dumps(s))
        self.write("data/my-data/friends/p-alex.json", json.dumps(ALEX_FILE))
        self.write("data/my-data/friend-decks/A1B2C3D4E5F60718.json", json.dumps({"decks": [{"name": "Atraxa"}]}))
        self.write("data/games/pokemon/my-data/friends/p-alex.json", json.dumps({**ALEX_FILE, "folder": "poke"}))
        self.write("data/my-data/sessions/friends/keep.json", "{\"x\": 1}")   # only the top folder counts

    def zip_backup(self):
        autobackup.add_target(self.s, self.stick)
        (path, ok, name), = autobackup.run(self.s)
        self.assertTrue(ok)
        return self.stick / autobackup.FOLDER / name

    def test_zip_holds_only_the_shell(self):
        self.fill_friends()
        with zipfile.ZipFile(self.zip_backup()) as zf:
            names = zf.namelist()
            s = json.loads(zf.read("settings.json"))
            alex = json.loads(zf.read("my-data/friends/p-alex.json"))
            poke = json.loads(zf.read("games/pokemon/my-data/friends/p-alex.json"))
            keep = json.loads(zf.read("my-data/sessions/friends/keep.json"))
        self.assertEqual(alex, SHELL)                                         # name, back, folder – no cards
        self.assertEqual(poke["folder"], "poke")
        self.assertFalse(poke["cards"])
        self.assertFalse([n for n in names if "friend-decks" in n], names)
        self.assertEqual(keep, {"x": 1})                                      # deeper „friends“: untouched
        self.assertIn("my-data/collection.json", names)                       # the rest goes along
        self.assertEqual(s["relay"]["friends"]["A1B2C3D4E5F60718"]["boards"]["mtg/lists"]["key"], "k1")   # keys stay
        self.assertEqual(json.loads((self.mine / "friends" / "p-alex.json").read_text("utf-8")), ALEX_FILE)  # device untouched

    def test_personal_files_and_the_checksum(self):
        self.fill_friends()
        rels = [rel for _f, name, rel in datastore.personal_files()]
        self.assertFalse([r for r in rels if r.startswith("friend-decks")], rels)
        self.assertIn("friends/p-alex.json", rels)                            # as a shell
        before = autobackup.content_sum()
        self.write("data/my-data/friends/p-alex.json", json.dumps({**ALEX_FILE, "cards": []}))   # content changes:
        self.assertEqual(before, autobackup.content_sum())                    # no new backup
        self.write("data/my-data/friends/p-alex.json", json.dumps({**ALEX_FILE, "folder": "neu"}))   # the folder:
        self.assertNotEqual(before, autobackup.content_sum())                 # a new backup

    def test_safety_copy_holds_only_the_shell(self):
        self.fill_friends()
        snap = datastore.snapshot("test")
        self.assertEqual(json.loads((snap / "my-data" / "friends" / "p-alex.json").read_text("utf-8")), SHELL)
        self.assertFalse((snap / "my-data" / "friend-decks").exists())
        self.assertEqual(json.loads((snap / "games" / "pokemon" / "my-data" / "friends" / "p-alex.json")
                                    .read_text("utf-8"))["folder"], "poke")
        self.assertTrue((snap / "my-data" / "sessions" / "friends" / "keep.json").exists())
        self.assertTrue((snap / "my-data" / "collection.json").exists())

    def test_old_backup_brings_only_shells_and_posts_count_as_unfetched(self):
        self.fill_friends()
        z = self.zip_backup()
        old = self.root / "old.zip"   # an old backup that still holds friends' content
        with zipfile.ZipFile(z) as src, zipfile.ZipFile(old, "w") as dst:
            for n in src.namelist():
                if n not in ("my-data/friends/p-alex.json", "games/pokemon/my-data/friends/p-alex.json"):
                    dst.writestr(n, src.read(n))
            dst.writestr("my-data/friends/p-alex.json", json.dumps(ALEX_FILE))
            dst.writestr("my-data/friend-decks/A1B2C3D4E5F60718.json", "{\"decks\": []}")
            dst.writestr("games/pokemon/my-data/friends/p-alex.json", json.dumps({**ALEX_FILE, "folder": "poke"}))
        self.assertTrue(datastore.restore_backup(str(old)))
        self.assertEqual(json.loads((self.mine / "friends" / "p-alex.json").read_text("utf-8")), SHELL)
        self.assertFalse((self.mine / "friend-decks").exists())
        poke = json.loads((self.data / "games" / "pokemon" / "my-data" / "friends" / "p-alex.json").read_text("utf-8"))
        self.assertEqual((poke["folder"], poke["cards"], "library" in poke), ("poke", [], False))
        self.assertTrue((self.mine / "collection.json").exists())
        f = self.settings()["relay"]["friends"]["A1B2C3D4E5F60718"]
        self.assertEqual(f["status"], "ok")                                   # the friendship stays
        self.assertEqual(f["boards"]["mtg/lists"]["key"], "k1")               # with its keys …
        self.assertNotIn("fetched", f["boards"]["mtg/lists"])                 # … fetched afresh
        self.assertNotIn("fetched", f["boards"]["mtg/binder-b1"])

    def test_old_german_folder(self):
        """Backups with German names: sammlung/freunde comes in as shells only."""
        self.fill()
        old = self.root / "alt"
        (old / "sammlung" / "freunde").mkdir(parents=True)
        (old / "sammlung" / "freunde" / "p-alex.json").write_text(json.dumps(ALEX_FILE), "utf-8")
        (old / "sammlung" / "sammlung.json").write_text(json.dumps({"items": []}), "utf-8")
        (old / "settings.json").write_text(json.dumps({"game": "mtg"}), "utf-8")
        self.assertTrue(datastore.restore_backup(old))   # an unpacked folder (the UI passes a Path)
        self.assertEqual(json.loads((self.mine / "friends" / "p-alex.json").read_text("utf-8")), SHELL)
        self.assertTrue((self.mine / "collection.json").exists())

    def test_shell_of_something_else(self):
        self.assertIsNone(datastore.friend_shell(b"not json"))
        self.assertIsNone(datastore.friend_shell(b"[1, 2]"))
        self.assertEqual(json.loads(datastore.friend_shell(b'{"source": "relay"}')),
                         {"source": "relay", "cards": [], "wants": [], "shell": True})
        self.assertEqual(datastore.friend_shell(b"{}"), b"{}")                # no mailbox source: as it is

    def test_file_friend_goes_along_in_full(self):
        """A friend imported from a FILE (source ≠ relay) is the user's own copy – it can't be fetched again: in
        full in the ZIP, the safety copy and back from a restore (lead 04.12.); a mailbox friend only as a shell."""
        self.fill_friends()
        jo = {**ALEX_FILE, "id": "p-jo", "name": "Jo (Datei)", "source": "bentcorner", "folder": "markt"}
        self.write("data/my-data/friends/p-jo.json", json.dumps(jo))
        z = self.zip_backup()
        with zipfile.ZipFile(z) as zf:
            self.assertEqual(json.loads(zf.read("my-data/friends/p-jo.json")), jo)
            self.assertEqual(json.loads(zf.read("my-data/friends/p-alex.json")), SHELL)
        snap = datastore.snapshot("test")
        self.assertEqual(json.loads((snap / "my-data" / "friends" / "p-jo.json").read_text("utf-8")), jo)
        (self.mine / "friends" / "p-jo.json").unlink()                       # gone on the device …
        self.assertTrue(datastore.restore_backup(str(z)))
        self.assertEqual(json.loads((self.mine / "friends" / "p-jo.json").read_text("utf-8")), jo)   # … back in full
        self.assertEqual(json.loads((self.mine / "friends" / "p-alex.json").read_text("utf-8")), SHELL)

    def test_keep_the_id(self):
        """„Keep the ID“ (another identity in the backup): the friends list and keys come, their content doesn't."""
        new = datastore.restorable_settings(json.dumps({"relay": {"seed": "x", "friends": json.loads(json.dumps(FRIENDS))}}),
                                            {"relay": {"seed": "y"}})
        b = new["relay"]["friends"]["A1B2C3D4E5F60718"]["boards"]
        self.assertEqual(b["mtg/lists"]["key"], "k1")
        self.assertNotIn("fetched", b["mtg/lists"])

    def test_own_safety_copy_back_counts_as_unfetched(self):
        """Restoring fails halfway: our own safety copy (shells only) comes back – fetched afresh too."""
        self.fill_friends()
        z = self.zip_backup()
        with mock.patch.object(datastore, "restore_extra", side_effect=OSError("boom")):
            with self.assertRaises(OSError):
                datastore.restore_backup(str(z))
        f = self.settings()["relay"]["friends"]["A1B2C3D4E5F60718"]
        self.assertEqual(f["boards"]["mtg/lists"]["key"], "k1")
        self.assertNotIn("fetched", f["boards"]["mtg/lists"])
        self.assertEqual(json.loads((self.mine / "friends" / "p-alex.json").read_text("utf-8")), SHELL)


class RefetchMissingTest(_Home):
    """After a restore the device fetches the friends' lists afresh (relay_ctl.relay_refetch_missing) – once an hour
    at most per friend, only while the post is valid."""

    def ctrl(self, friends):
        from net import relay_ctl
        c = types.SimpleNamespace(settings={"relay": {"on": True, "friends": friends}}, calls=[],
                                  REFETCH_EVERY=relay_ctl.RelayControl.REFETCH_EVERY)
        c._relay_bg = lambda kind, fn: c.calls.append(kind)
        c.relay_refetch_missing = lambda: relay_ctl.RelayControl.relay_refetch_missing(c)
        return c

    def run_with(self, friends, folder):
        from collection import trade
        import games
        c = self.ctrl(friends)
        with mock.patch.object(trade, "friends_folder", lambda g: folder), \
                mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg")):
            return c, c.relay_refetch_missing()

    def test_restored_fetches_again_once(self):
        folder = self.mine / "friends"
        f = json.loads(json.dumps(FRIENDS))
        datastore.unfetched({"relay": {"friends": f}})
        c, got = self.run_with(f, folder)
        self.assertEqual(got, ["A1B2C3D4E5F60718"])
        self.assertEqual(c.calls, ["board"])   # only the lists – binders are fetched when opened

    def test_at_most_hourly(self):
        from collection import trade
        import games
        folder = self.mine / "friends"
        f = json.loads(json.dumps(FRIENDS))
        datastore.unfetched({"relay": {"friends": f}})
        c = self.ctrl(f)
        with mock.patch.object(trade, "friends_folder", lambda g: folder), \
                mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg")):
            self.assertEqual(len(c.relay_refetch_missing()), 1)
            self.assertEqual(c.relay_refetch_missing(), [])                    # right after: not again
            c._refetch_t = {k: v - 3601 for k, v in c._refetch_t.items()}
            self.assertEqual(len(c.relay_refetch_missing()), 1)                # an hour later: once more

    def test_file_gone_but_fetched_set(self):
        """The friend file is gone while „fetched“ is still set (e.g. synced back from another device): fetch."""
        _c, got = self.run_with(json.loads(json.dumps(FRIENDS)), self.mine / "friends")
        self.assertEqual(got, ["A1B2C3D4E5F60718"])

    def test_nothing_when_here(self):
        folder = self.mine / "friends"
        folder.mkdir(parents=True)
        (folder / "p-alex.json").write_text("{}", "utf-8")
        c, got = self.run_with(json.loads(json.dumps(FRIENDS)), folder)
        self.assertEqual((got, c.calls), ([], []))

    def test_shell_counts_as_missing(self):
        """A restored shell (no content, „shell“) is fetched even if „fetched“ came back from elsewhere (sync)."""
        folder = self.mine / "friends"
        folder.mkdir(parents=True)
        (folder / "p-alex.json").write_text(json.dumps(SHELL), "utf-8")
        c, got = self.run_with(json.loads(json.dumps(FRIENDS)), folder)
        self.assertEqual((got, c.calls), (["A1B2C3D4E5F60718"], ["board"]))

    def test_library_comes_back(self):
        """„Share library“ travels in the same post as the lists (slot „lists“, field „lib“ – relay_export/build_export):
        a friend who shares ONLY the library gets fetched afresh too, and the library lands in their file again."""
        from collection import trade
        from net import relay
        import games
        folder = self.mine / "friends"
        f = json.loads(json.dumps(FRIENDS))
        datastore.unfetched({"relay": {"friends": f}})
        c = self.ctrl(f)
        ran = []
        c._relay_bg = lambda kind, fn: ran.append(fn())
        body = {"v": 1, "app": "BentCorner", "id": "p-alex", "what": "lists", "c": [], "w": [],
                "lib": [["one", "1", "en", 0, 2], ["neo", "280", "en", 1, 1]]}
        with mock.patch.object(trade, "friends_folder", lambda g: folder), \
                mock.patch.object(trade, "FRIENDS", folder), \
                mock.patch.object(games, "current", lambda: types.SimpleNamespace(key="mtg")), \
                mock.patch.object(relay, "board_get", lambda *a, **k: (body, 77)), \
                mock.patch.object(relay, "fill_names", lambda d: d):
            self.assertEqual(c.relay_refetch_missing(), ["A1B2C3D4E5F60718"])
            saved = json.loads(trade.friend_path(folder, "p-alex").read_text("utf-8"))
        self.assertEqual(ran, ["A1B2C3D4E5F60718"])
        self.assertEqual([r[:2] for r in saved["library"]], [["one", "1"], ["neo", "280"]])
        self.assertEqual(f["A1B2C3D4E5F60718"]["boards"]["mtg/lists"]["fetched"], 77)   # fetched again

    def test_expired_post_left_alone(self):
        f = json.loads(json.dumps(FRIENDS))
        f["A1B2C3D4E5F60718"]["boards"]["mtg/lists"]["until"] = int(time.time()) - 10
        c, got = self.run_with(f, self.mine / "friends")
        self.assertEqual((got, c.calls), ([], []))
