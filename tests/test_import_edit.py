"""Collection import with two keys (DEV round 08.12.2026, B3): „Import“ and „Import and edit“ – the second opens the
new log in Logs, already in „Edit log“; the origin (Import / Booster, number) is set only in the log.

    python -m unittest tests/test_import_edit.py
"""
import types
import unittest

from locales import de
from ui import qform


def _walk(node, out):
    if isinstance(node, dict):
        out.append(node)
        for v in node.values():
            _walk(v, out)
    elif isinstance(node, list):
        for v in node:
            _walk(v, out)
    return out


class PageTest(unittest.TestCase):
    def build(self):
        from ui.qimport import ImportBackend
        calls = []
        page = types.SimpleNamespace(
            _coll=[("card", "en", False, 1, "", "")], coll_rows=lambda: [("1 Card", True)], coll_info="",
            coll_guard=None, coll_missing=[], missing_html=lambda: "", pick_collection=lambda: None,
            guard_line=lambda g, what=None: "", do_collection=lambda: calls.append("import"),
            do_collection_edit=lambda: calls.append("edit"))
        me = types.SimpleNamespace(page=page, ctrl=types.SimpleNamespace(settings={}), state={},
                                   form=types.SimpleNamespace(soon=lambda: None, refresh=lambda: None, _drafts={}))
        me._card = ImportBackend._card                                      # a staticmethod
        for name in ("_more", "_guard"):
            setattr(me, name, getattr(ImportBackend, name).__get__(me))
        form = qform.Form(None)
        tree = ImportBackend._p_collection(me, qform.UI(form))
        return _walk(tree, []), form, calls

    def test_two_keys_no_origin(self):
        nodes, form, calls = self.build()
        keys = {n.get("text"): n for n in nodes if n.get("t") == "button"}
        self.assertIn("Import", keys)
        self.assertIn("Import and edit", keys)
        self.assertTrue(keys["Import"]["primary"])
        self.assertNotIn("Add to collection", keys)
        self.assertFalse([n for n in nodes if n.get("t") == "combo"])        # the origin lives in the log now
        form.act(keys["Import and edit"]["id"])
        form.act(keys["Import"]["id"])
        self.assertEqual(calls, ["edit", "import"])

    def test_german(self):
        self.assertEqual(de.TEXTS["Import and edit"], "Importieren und bearbeiten")


class OpenTest(unittest.TestCase):
    def test_import_and_edit_opens_the_log(self):
        from ui.importview import ImportPage
        shown = []
        me = types.SimpleNamespace(ctrl=types.SimpleNamespace(show_log_edit=shown.append))
        me.do_collection = lambda: setattr(me, "last_import_sid", "import_1")
        ImportPage.do_collection_edit(me)
        self.assertEqual(shown, ["import_1"])

    def test_nothing_imported_nothing_opened(self):
        from ui.importview import ImportPage
        shown = []
        me = types.SimpleNamespace(ctrl=types.SimpleNamespace(show_log_edit=shown.append), do_collection=lambda: None)
        ImportPage.do_collection_edit(me)
        self.assertEqual(shown, [])

    def test_log_opens_in_edit(self):
        import app
        steps = []
        b = types.SimpleNamespace(edit_log=lambda: steps.append("edit"),
                                  changed=types.SimpleNamespace(emit=lambda: None),
                                  detailChanged=types.SimpleNamespace(emit=lambda: None))
        me = types.SimpleNamespace(stream=types.SimpleNamespace(show_page=lambda k, back: steps.append(k)),
                                   sess_select=lambda sid: steps.append(sid),
                                   shell=types.SimpleNamespace(backends={"sessions": b}))
        app.MainWindow.show_log_edit(me, "import_1")
        self.assertEqual(steps, ["sessions", "import_1", "edit"])


if __name__ == "__main__":
    unittest.main()
