"""The log table keeps its place (perf 05.12.2026, Oliver via Gordon: "damit es nicht lagt"): the table is a model
keyed by the log's id – a click (new selection) changes only the rows whose "sel" flips, it does not reset the model
(a reset put the ListView back at the top: 400 logs, row 200 clicked → row 1 shown). Column widths come from the few
longest texts per column, not from every cell.

    python -m unittest tests/test_log_table_model.py
"""
import unittest

from PySide6 import QtCore

from ui import qsessions


def row(sid, sel=False, text="x"):
    return {"r": 0, "sid": sid, "cells": [{"text": text, "color": "", "tip": ""}], "sel": sel, "imp": False}


class TableModelTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = QtCore.QCoreApplication.instance() or QtCore.QCoreApplication([])

    def setUp(self):
        self.m = qsessions.RowModel(keys=("sid",))
        self.resets, self.changed = [], []
        self.m.modelReset.connect(lambda: self.resets.append(1))
        self.m.dataChanged.connect(lambda a, b, roles: self.changed.append((a.row(), b.row())))

    def test_new_selection_changes_rows_without_reset(self):
        self.m.set_rows([row(f"s{i}", sel=i == 0) for i in range(400)])
        self.resets.clear()
        self.m.set_rows([row(f"s{i}", sel=i == 200) for i in range(400)])
        self.assertEqual(self.resets, [])                      # no reset: the ListView keeps its place
        self.assertEqual(sorted(self.changed), [(0, 0), (200, 200)])
        self.assertTrue(self.m.data(self.m.index(200), qsessions.RowModel.ROLE)["sel"])

    def test_other_logs_reset(self):
        self.m.set_rows([row("a"), row("b")])
        self.resets.clear()
        self.m.set_rows([row("a"), row("c")])                  # a different log in the list: a real reset
        self.assertEqual(self.resets, [1])
        self.m.set_rows([row("a"), row("c"), row("d")])        # one more log
        self.assertEqual(self.resets, [1, 1])

    def test_pack_rows_still_keyed_by_pack_and_card(self):
        m = qsessions.RowModel()
        resets = []
        m.modelReset.connect(lambda: resets.append(1))
        m.set_rows([{"pi": 0, "ci": 0, "foil": False}])
        m.set_rows([{"pi": 0, "ci": 0, "foil": True}])         # one card switched to foil: no reset
        self.assertEqual(len(resets), 1)


class FitTextsTest(unittest.TestCase):
    def test_longest_texts_per_column(self):
        rows = [{"cells": [{"text": t}, {"text": u}]} for t, u in
                (("1", "aa"), ("22", "b"), ("333", "cccc"), ("4444", ""), ("55555", "dd"), ("1", "aa"))]

        class Fake:
            FIT_LONGEST = qsessions.SessionsBackend.FIT_LONGEST
            table_rows = staticmethod(lambda: rows)
            _columns = staticmethod(lambda: [{}, {}])
        out = qsessions.SessionsBackend.fitTexts.fget(Fake())
        self.assertEqual(out[0], ["55555", "4444", "333", "22"])
        self.assertEqual(out[1], ["cccc", "aa", "dd", "b"])     # no doubles, fixed order


if __name__ == "__main__":
    unittest.main()
