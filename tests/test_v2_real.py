"""D V2 with performance' real logic (desk-key-logic): a key made on another device arrives in the sync, the account
page shows „New account key from <name> – the old one no longer works.“ with [OK], the dot on „Account and devices“
waits for it; OK -> key_renewed_seen() and both are gone. In memory and a temp folder only.

    python -m unittest tests/test_v2_real.py
"""
import types
from unittest import mock

from net import codestore, pairing
from tests.test_accountui import buttons, labels
from tests.test_device_switch import UI
from tests.test_key_shared import WindowPathTest
from ui import accountui as A


class V2RealTest(WindowPathTest):
    def page(self, h):
        b = types.SimpleNamespace(ctrl=h, form=types.SimpleNamespace(refresh=lambda: None))
        return A.page(UI(), b)

    def test_v2_line_ok_and_dot(self):
        self.share_from_a("A", "B")
        h = self.host()
        h.guard = True   # an account with a key (not „backed up without a code“)
        h.account_code = codestore.code
        h.sync_devices = self.engine.devices
        with self.on("B"), mock.patch("net.devkeys.registered", lambda s: True):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700000})
            self.assertFalse(A.notices_due(h))
            h._key_after_sync()
            want = A.tr(A.KEY_RENEWED_BY).format(name="<b>PC</b>")
            self.assertIn(want, labels(self.page(h)))
            self.assertTrue(A.notices_due(h))                       # the dot on „Account and devices“
            oks = [x for x in buttons(self.page(h)).values() if x[1][0] == A.tr(A.OK)]
            self.assertEqual(len(oks), 1)
            oks[0][1][1]()                                          # OK
            self.assertNotIn("key_renewed_by", h.settings)
            h._account_fill()
            self.assertNotIn(want, labels(self.page(h)))
            self.assertFalse(A.notices_due(h))

    def test_own_new_key_no_v2(self):
        h = self.host()
        h.guard = True
        h.account_code = codestore.code
        with self.on("A"), self.listing("A", "B"), mock.patch("net.devkeys.registered", lambda s: True):
            codestore.save(pairing.new_rescue_code(), {"t": 1796700100, "by": self.keys["A"]["dev_id"]})
            h._key_after_sync()
            self.assertFalse(A.notices_due(h))
