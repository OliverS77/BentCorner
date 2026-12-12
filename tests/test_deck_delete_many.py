"""Delete several decks at once (Decks overview, "Delete (n)"): one question, trash, one share, selection cleared."""
import types
import unittest
from unittest import mock

from collection import deckcore
from system import i18n


def _page(decks, open_id=None, dirty=False):
    p = types.SimpleNamespace(decks=[dict(d) for d in decks], saved=0, filled=0, shared=0, toasts=[])
    d = next((dict(x) for x in decks if x["id"] == open_id), None)
    p.editor = types.SimpleNamespace(deck=d and dict(d), orig=d, dirty=dirty)
    p.save = lambda: setattr(p, "saved", p.saved + 1)
    p.fill_overview = lambda: setattr(p, "filled", p.filled + 1)
    p._share_now = lambda: setattr(p, "shared", p.shared + 1)
    p.toast = lambda t, ms=4500: p.toasts.append(t)
    return p


DECKS = [{"id": "a", "name": "Alpha"}, {"id": "b", "name": "Beta", "shared": True},
         {"id": "c", "name": "Gamma"}]


class DeleteManyTest(unittest.TestCase):
    def run_del(self, ids, answer=True, decks=DECKS, **ed):
        p = _page(decks, **ed)
        with mock.patch.object(deckcore.qdialogs, "question", return_value=answer) as q, \
                mock.patch("system.datastore.trash_put") as put:
            ok = deckcore.DeckPage.delete_decks(p, ids)
        return p, ok, q, put

    def test_several_to_trash_one_share(self):
        p, ok, q, put = self.run_del(["a", "b"])
        self.assertTrue(ok)
        self.assertEqual(q.call_count, 1)
        self.assertEqual(q.call_args.args[0], "Delete decks")
        self.assertIn("Delete 2 decks?", q.call_args.args[1])
        self.assertEqual([c.args[1] for c in put.call_args_list], ["Alpha", "Beta"])
        self.assertTrue(all(c.args[0] == "deck" for c in put.call_args_list))
        self.assertEqual([d["id"] for d in p.decks], ["c"])
        self.assertEqual((p.saved, p.filled, p.shared), (1, 1, 1))
        self.assertEqual(p.toasts, ["2 decks are in the trash."])

    def test_no_share_without_shared(self):
        p, ok, _, _ = self.run_del(["a", "c"])
        self.assertTrue(ok)
        self.assertEqual(p.shared, 0)

    def test_cancel_keeps_all(self):
        p, ok, _, put = self.run_del(["a", "b"], answer=False)
        self.assertFalse(ok)
        put.assert_not_called()
        self.assertEqual(len(p.decks), 3)
        self.assertEqual((p.saved, p.shared), (0, 0))

    def test_one_deck_known_question(self):
        p, ok, q, _ = self.run_del(["c"])
        self.assertTrue(ok)
        self.assertIn("Gamma", q.call_args.args[1])
        self.assertEqual((q.call_args.kwargs["yes"], q.call_args.kwargs["no"], q.call_args.kwargs["danger"]),
                         ("Delete", "Cancel", True))   # as in the editor
        self.assertEqual(p.toasts, ["1 deck is in the trash."])

    def test_open_deleted_deck_leaves_editor(self):
        p, ok, _, _ = self.run_del(["a", "b"], open_id="b", dirty=True)
        self.assertTrue(ok)
        self.assertIsNone(p.editor.deck)
        self.assertFalse(p.editor.dirty)

    def test_other_open_deck_stays(self):
        p, ok, _, _ = self.run_del(["a"], open_id="c", dirty=True)
        self.assertTrue(ok)
        self.assertEqual(p.editor.deck["id"], "c")
        self.assertTrue(p.editor.dirty)

    def test_unknown_ids_ask_nothing(self):
        p, ok, q, _ = self.run_del(["x"])
        self.assertFalse(ok)
        q.assert_not_called()

    def test_german_texts(self):
        old = i18n.LANG
        try:
            i18n.set_language("de")
            i18n._memo.clear()
            self.assertEqual(i18n.tr("Delete 3 decks? They go to the trash (Logs → Trash) for 60 days."),
                             "3 Decks löschen? Sie kommen für 60 Tage in den Papierkorb (Logs → Papierkorb).")
            self.assertEqual(i18n.tr("3 decks are in the trash."), "3 Decks liegen im Papierkorb.")
            self.assertEqual(i18n.tr("1 deck is in the trash."), "1 Deck liegt im Papierkorb.")
        finally:
            i18n.set_language(old)
            i18n._memo.clear()


if __name__ == "__main__":
    unittest.main()
