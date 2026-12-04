"""Strict check of the fingerprint files on the PC (lead 30.11.2026 – PC = web binCheck, before Gordon's first data-key set):
2-D, exactly 384 columns, one row per id, no NaN/Inf. scanner/fingerprint.check_vecs at every loader (a malformed file is left
out, never half used – the rest stays) and cards/datakeys.probe (a malformed download never replaces the old file)."""
import json
import pathlib
import tempfile
import unittest
from unittest import mock

import numpy as np

from cards import datakeys
from scanner import fingerprint

META = {"model": "dinov2-small-q.onnx", "batch": 1, "versions": "v1"}


def unit(rng, n, dim=384):
    v = rng.normal(size=(n, dim)).astype(np.float32)
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def npz(path, ids, vecs, meta=None):
    extra = {"meta": json.dumps(meta)} if meta is not None else {}
    np.savez(path, ids=np.array(ids), vecs=np.asarray(vecs, np.float16), **extra)


def with_bad(v, at, value):
    v = np.array(v, np.float32)
    v.flat[at] = value
    return v


class CheckVecs(unittest.TestCase):
    def setUp(self):
        self.rng = np.random.default_rng(5)

    def test_well_formed(self):
        fingerprint.check_vecs(["a", "b"], unit(self.rng, 2))
        fingerprint.check_vecs([], np.zeros((0, 384), np.float16))

    def test_malformed_each_with_its_reason(self):
        good = unit(self.rng, 3)
        cases = [(good[:, :383], "dim 383"), (good.ravel(), "shape"), (good[:2], "2 rows for 3 ids"),
                 (with_bad(good, 5, np.nan), "not finite"), (with_bad(good, 1000, np.inf), "not finite"),
                 (with_bad(good, 7, -np.inf), "not finite")]
        for vecs, why in cases:
            with self.assertRaises(ValueError) as c:
                fingerprint.check_vecs(["a", "b", "c"], vecs, "x")
            self.assertIn(why, str(c.exception))

    def test_float16_the_bit_check(self):
        """the real files are float16: NaN, +Inf, -Inf found by the exponent bits; ordinary values, 0 and the largest
        finite float16 (65504) pass"""
        ok = np.zeros((3, 384), np.float16)
        ok[0, 0], ok[1, 1], ok[2, 2] = 65504, -65504, 1e-7
        fingerprint.check_vecs(["a", "b", "c"], ok)
        for value in (np.nan, np.inf, -np.inf):
            v = ok.copy()
            v[2, 383] = value
            with self.assertRaises(ValueError, msg=str(value)):
                fingerprint.check_vecs(["a", "b", "c"], v)

    def test_finite_check_also_far_behind_the_first_slice(self):
        v = np.zeros((20000, 384), np.float16)
        v[19999, 383] = np.nan
        with self.assertRaises(ValueError):
            fingerprint.check_vecs([str(i) for i in range(20000)], v)


class Loaders(unittest.TestCase):
    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        self.rng = np.random.default_rng(7)
        for p in (mock.patch.object(fingerprint, "_mapped", lambda ids, mat, tag="": mat),
                  mock.patch.object(fingerprint.Index, "_drop_card_backs", lambda self: None),
                  mock.patch.object(fingerprint, "fp_path", lambda code: self.tmp / f"{code}.npz")):
            p.start()
            self.addCleanup(p.stop)

    def test_a_malformed_set_file_is_left_out_the_others_stay(self):
        npz(self.tmp / "good.npz", ["g1_0", "g2_0"], unit(self.rng, 2))
        npz(self.tmp / "bad.npz", ["b1_0"], with_bad(unit(self.rng, 1), 3, np.nan))
        cards = {cid: {} for cid in ("g1_0", "g2_0", "b1_0")}
        with self.assertLogs(fingerprint.log, "WARNING") as logs:
            idx = fingerprint.Index(cards, ["good", "bad"])
        self.assertEqual(idx.ids, ["g1_0", "g2_0"])
        self.assertTrue(np.isfinite(idx.mat).all())
        self.assertIn("set bad: values not finite", " ".join(logs.output))

    def test_a_malformed_bundled_index_is_left_out_the_sets_stay(self):
        npz(self.tmp / "good.npz", ["g1_0"], unit(self.rng, 1))
        npz(self.tmp / "fingerprints-all.npz", ["a1_0", "a2_0"], unit(self.rng, 2, dim=383), META)
        with self.assertLogs(fingerprint.log, "WARNING") as logs:
            idx = fingerprint.Index({"g1_0": {}}, ["good"], str(self.tmp / "fingerprints-all.npz"))
        self.assertEqual((idx.ids, idx.n_global), (["g1_0"], 0))
        self.assertIn("bundled index: dim 383", " ".join(logs.output))

    def test_a_good_bundled_index_loads_as_before(self):
        npz(self.tmp / "fingerprints-all.npz", ["a1_0", "a2_0"], unit(self.rng, 2), META)
        idx = fingerprint.Index({}, [], str(self.tmp / "fingerprints-all.npz"))
        self.assertEqual((idx.ids, idx.n_global, idx.mat.shape), (["a1_0", "a2_0"], 2, (2, 384)))

    def test_a_malformed_add_on_is_ignored(self):
        base = self.tmp / "fingerprints-all.npz"
        npz(base, ["b1_0"], unit(self.rng, 1), META)
        sha = fingerprint.hashlib.sha256(base.read_bytes()).hexdigest()
        npz(self.tmp / "fingerprints-add.npz", ["n1_0"], with_bad(unit(self.rng, 1), 0, np.inf), dict(META, base=sha, count=1))
        self.assertIsNone(fingerprint.load_add(self.tmp / "fingerprints-add.npz", sha, META))
        npz(self.tmp / "fingerprints-add.npz", ["n1_0"], unit(self.rng, 1), dict(META, base=sha, count=1))
        self.assertIsNotNone(fingerprint.load_add(self.tmp / "fingerprints-add.npz", sha, META), "a good add-on still loads")


class Probe(unittest.TestCase):
    """the data-key download: rejected before it replaces anything – the last good file stays"""

    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        self.rng = np.random.default_rng(9)

    def rejected(self, name, ids, vecs, meta=META):
        npz(self.tmp / name, ids, vecs, meta)
        with self.assertRaises(datakeys.DataRejected) as c:
            datakeys.probe(name, self.tmp / name)
        return str(c.exception)

    def test_bundled_index(self):
        npz(self.tmp / "fingerprints-all.npz", ["a_0", "b_0"], unit(self.rng, 2), META)
        datakeys.probe("fingerprints-all.npz", self.tmp / "fingerprints-all.npz")   # good: accepted
        self.assertEqual(self.rejected("fingerprints-all.npz", ["a_0", "b_0"], unit(self.rng, 2, dim=383)), "numpy shape")
        self.assertEqual(self.rejected("fingerprints-all.npz", ["a_0", "b_0"], with_bad(unit(self.rng, 2), 9, np.nan)), "numpy values")
        self.assertEqual(self.rejected("fingerprints-all.npz", ["a_0", "b_0"], with_bad(unit(self.rng, 2), 400, np.inf)), "numpy values")

    def test_add_on(self):
        meta = dict(META, base="a" * 64, count=1)
        npz(self.tmp / "fingerprints-add.npz", ["n_0"], unit(self.rng, 1), meta)
        datakeys.probe("fingerprints-add.npz", self.tmp / "fingerprints-add.npz")
        self.assertEqual(self.rejected("fingerprints-add.npz", ["n_0"], with_bad(unit(self.rng, 1), 0, np.nan), meta), "numpy values")


if __name__ == "__main__":
    unittest.main()
