"""Guide run 09.11.: a mistyped protection code (the check character catches it) is „wrong code“ like the server's
answer (403 main_required). Joining with a pairing code is gone (D, 09.12.2026).

    python -m unittest tests.test_guard_typo
"""
import unittest

from net import guard, pairing, vault

from tests import livebox  # noqa: E402
setUpModule, tearDownModule = livebox.module()   # the live box, as a Ship build (DEV split 13.11.)

TYPO = "ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ"


class Typo(unittest.TestCase):
    def test_sign_with_a_typo_is_a_wrong_code(self):
        with self.assertRaises(vault.VaultError) as cm:
            guard.sign(TYPO, "msg", salt=pairing.new_salt())
        self.assertEqual(cm.exception.status, 403)
        self.assertTrue(cm.exception.data["main_required"])


if __name__ == "__main__":
    unittest.main()
