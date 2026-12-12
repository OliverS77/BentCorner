"""The device name given when adding (lead/Oliver 07.11.): the device showing the code sends the next number
(extra.next_n), the joining one prefills „Device N“ and writes the name into */devices at once – and two devices
joining at nearly the same time with the same next_n never both stay „Device 3“ (DEVICE-KEYS §5).

    python -m unittest tests.test_join_name
"""
import base64
import tempfile
import unittest
from unittest import mock

from net import sync_ctl, vault
from system.i18n import tr

SEED = base64.b64encode(b"\x09" * 32).decode()



class KeepMineKeepsTheNumbers(unittest.TestCase):
    """ports 07.11.: „keep this device's state“ (takeover snap) wrote the joining device's entry against an empty state
    (n = 1) – the FIRST device then jumped to „Device 2“. The numbers stay: the joiner its next_n, the first its 1."""

    def test_takeover_snap(self):
        from tests import test_syncrun as ts
        with tempfile.TemporaryDirectory() as tmp:
            t = [1_790_000_000_000]
            v = ts.FakeVault()
            a, b = (ts.Device(tmp, k, v, lambda: t[0]) for k in "ab")
            a.save_decks([ts.deck("d1", "Burn", [("s1", 3)])])
            a.eng.switch_on()
            a.sync()
            self.assertEqual([e["n"] for e in a.eng.devices()], [1])
            t[0] += 1000
            b.save_decks([ts.deck("d9", "Mine", [("s7", 2)])])
            b.eng.switch_on()
            b.eng.meta["join_n"] = sync_ctl.next_number(a.eng.devices())   # from the pairing payload
            b.sync(answer="mine")   # both have data: B keeps its own state (a snap with takeover)
            for _ in range(3):
                t[0] += 1000
                for x in (a, b):
                    x.eng.catch_up()
                    x.sync()
            na = {e["me"]: e["n"] for e in a.eng.devices()}
            nb = {e["me"]: e["n"] for e in b.eng.devices()}
            self.assertEqual((na[True], na[False]), (1, 2), "the first device stays „Device 1“")
            self.assertEqual((nb[True], nb[False]), (2, 1))


class SameNumberAtOnce(unittest.TestCase):
    """lead 07.11.: two devices join at nearly the same time with the same next_n (both fetched before either sent):
    the n rule of §5 – in the end every device lists them with different numbers, the earlier one keeps 3."""

    def test_never_twice_device_3(self):
        from tests import test_syncrun as ts
        with tempfile.TemporaryDirectory() as tmp:
            t = [1_790_000_000_000]
            v = ts.FakeVault()
            a, b, c, d = (ts.Device(tmp, k, v, lambda: t[0]) for k in "abcd")
            for x in (a, b):
                x.eng.switch_on()
                x.sync()
                t[0] += 1000
            a.sync()
            self.assertEqual(sync_ctl.next_number(a.eng.devices()), 3)
            c.eng.switch_on()
            d.eng.switch_on()
            c.eng.fetch()   # both see a and b only: both take 3
            d.eng.fetch()
            self.assertEqual({e["n"] for e in c.eng.devices() if e["me"]}, {3})
            self.assertEqual({e["n"] for e in d.eng.devices() if e["me"]}, {3})
            for x in (c, d):
                x.eng.write_back()
                try:
                    x.eng.push()
                except Exception:  # noqa: BLE001 – the second one: 409, its next run sends it
                    pass
            # the next runs (minute questions) – each device settles its own number once it has seen the other: at
            # most three rounds, whichever of the two random device ids is the smaller one
            for _ in range(3):
                t[0] += 1000
                for x in (a, b, c, d):
                    x.eng.catch_up()
                    x.sync()
            ns = sorted(e["n"] for e in a.eng.devices())
            self.assertEqual(ns, [1, 2, 3, 4], "never twice „Device 3“")
            for x in (b, c, d):
                self.assertEqual(sorted(e["n"] for e in x.eng.devices()), ns, "every device lists the same")
            first = min((c, d), key=lambda x: (x.eng.devices()[0]["added"], x.eng.meta["dev"]))
            self.assertEqual(first.eng.devices()[0]["n"], 3, "the earlier (added, dev) keeps 3")


if __name__ == "__main__":
    unittest.main()
