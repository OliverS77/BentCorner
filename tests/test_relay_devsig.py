"""Weg A for the mailbox (Oliver 04.12.2026 via Gordon, lead): a device in the identity's device registry also signs
/v1/send, /v1/fetch and /v1/ack (and rekey's notes) with its own key – dev_id + sig_dev over exactly the line sig
signs (same lines as the web, ports 04.12.). A device that isn't registered sends the body as before.
The box is simulated here: soft (a missing sig_dev is only counted) and strict (403 dev_required).

    python -m unittest tests.test_relay_devsig
"""
import base64
import pathlib
import tempfile
import unittest
from unittest import mock

from nacl.exceptions import BadSignatureError
from nacl.signing import SigningKey, VerifyKey

from net import devkeys, rekey, relay

LINES = {"/v1/fetch": lambda d: f"fetch|{d['code']}|{d['t']}",
         "/v1/ack": lambda d: f"ack|{d['code']}|{','.join(d['ids'])}|{d['t']}"}


def _ok(pk_b64, msg, sig):
    try:
        VerifyKey(base64.b64decode(pk_b64)).verify(msg.encode("utf-8"), base64.b64decode(sig))
        return True
    except (BadSignatureError, ValueError, TypeError):
        return False


class FakeBox:
    """The mailbox part of box.py with Weg A: sig (identity) as today; sig_dev checked when present, a missing one
    counted (soft) or refused (strict) – only while the address has a device registry."""
    def __init__(self, strict=False):
        self.strict, self.keys, self.devs, self.missing, self.items = strict, {}, {}, 0, []

    def line(self, path, d):
        if path == "/v1/send":
            import hashlib
            digest = hashlib.sha256(d["data"].encode("ascii")).hexdigest()
            return f"send|{d['from']}|{d['to']}|{digest}|{d['t']}" + (f"|{d['slot']}" if d.get("slot") else "")
        return LINES[path](d)

    def post(self, settings, path, d, again=True):
        who = d["from"] if path == "/v1/send" else d["code"]
        msg = self.line(path, d)
        if not _ok(self.keys[who], msg, d.get("sig") or ""):
            raise relay.RelayError("Unterschrift falsch", 403)
        regs = self.devs.get(who) or {}
        if regs:
            if d.get("sig_dev") or d.get("dev_id"):
                if not _ok(regs.get(str(d.get("dev_id") or ""), ""), msg, d.get("sig_dev") or ""):
                    raise relay.RelayError("Gerät nicht eingetragen", 403, {"dev_required": True})
            elif self.strict:
                raise relay.RelayError("Gerät nicht eingetragen", 403, {"dev_required": True})
            else:
                self.missing += 1
        if path == "/v1/send":
            self.items.append(d)
            return {"id": str(len(self.items))}
        if path == "/v1/fetch":
            return {"items": []}
        return {"ok": True}


class RelayDevSig(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.p = mock.patch("system.datahome.HOME", pathlib.Path(self.tmp.name))
        self.p.start()
        devkeys._cache.clear()
        self.s = {"relay": {"seed": base64.b64encode(bytes(32)).decode(), "registered": "x"}}
        self.me = relay.my_code(self.s)
        self.friend_sk = SigningKey(bytes(range(32)))
        self.friend_pk = base64.b64encode(bytes(self.friend_sk.verify_key)).decode()
        self.friend = relay.code_of_key(self.friend_pk)
        for name, target in (("register", lambda s: None),):
            m = mock.patch.object(relay, name, target)
            m.start()
            self.addCleanup(m.stop)

    def tearDown(self):
        devkeys._cache.clear()
        self.p.stop()
        self.tmp.cleanup()

    def box(self, strict=False, registry=True, me_in=True):
        b = FakeBox(strict)
        b.keys[self.me] = base64.b64encode(bytes(relay._signing(self.s).verify_key)).decode()
        if registry:
            b.devs[self.me] = {"d-other": base64.b64encode(bytes(SigningKey.generate().verify_key)).decode()}
            if me_in:
                k = devkeys.mine()
                b.devs[self.me][k["dev_id"]] = k["sign_pk"]
                devkeys._update(code=self.me, pending="")
        m = mock.patch.object(relay, "url", lambda s: "https://box.test")
        m.start()
        self.addCleanup(m.stop)
        m = mock.patch.object(relay, "_post", b.post)
        m.start()
        self.addCleanup(m.stop)
        return b

    def run_all(self, slot=""):
        relay.send(self.s, self.friend, "list", {"x": 1}, game="yugioh", sign_pk=self.friend_pk, slot=slot)
        relay.fetch(self.s)
        relay.ack(self.s, ["a1", "b2"])

    # --- what goes out ---
    def test_registered_device_signs_the_same_lines(self):
        b = self.box()
        sent = []
        orig = b.post
        b.post = lambda s, path, d, again=True: (sent.append((path, dict(d))), orig(s, path, d))[1]
        relay._post = b.post
        self.run_all(slot="lists")
        k = devkeys.mine()
        self.assertEqual([p for p, _ in sent], ["/v1/send", "/v1/fetch", "/v1/ack"])
        for path, d in sent:
            self.assertEqual(d["dev_id"], k["dev_id"], path)
            self.assertTrue(_ok(k["sign_pk"], b.line(path, d), d["sig_dev"]), path)
        self.assertEqual(b.missing, 0)

    def test_unregistered_device_sends_the_body_as_before(self):
        b = self.box(me_in=False)
        sent = []
        orig = b.post
        relay._post = lambda s, path, d, again=True: (sent.append(dict(d)), orig(s, path, d))[1]
        self.run_all()
        for d in sent:
            self.assertNotIn("dev_id", d)
            self.assertNotIn("sig_dev", d)

    # --- soft box (first step): nothing changes for anyone ---
    def test_soft_box_counts_a_missing_device_signature(self):
        b = self.box(strict=False, me_in=False)
        self.run_all()
        self.assertEqual(b.missing, 3)
        self.assertEqual(len(b.items), 1)

    def test_soft_box_registered_counts_nothing(self):
        b = self.box(strict=False)
        self.run_all()
        self.assertEqual(b.missing, 0)

    def test_no_registry_nothing_needed(self):
        b = self.box(strict=True, registry=False)
        self.run_all()
        self.assertEqual(len(b.items), 1)

    # --- strict box ---
    def test_strict_box_registered_device_works(self):
        b = self.box(strict=True)
        self.run_all(slot="lists")
        self.assertEqual(len(b.items), 1)

    def test_strict_box_refuses_an_unregistered_device(self):
        self.box(strict=True, me_in=False)
        for call in (lambda: relay.send(self.s, self.friend, "list", {}, game="yugioh", sign_pk=self.friend_pk),
                     lambda: relay.fetch(self.s), lambda: relay.ack(self.s, ["a"])):
            with self.assertRaises(relay.RelayError) as cm:
                call()
            self.assertEqual(cm.exception.status, 403)
            self.assertTrue(cm.exception.data.get("dev_required"))

    def test_strict_box_refuses_a_wrong_device_signature(self):
        b = self.box(strict=True)
        b.devs[self.me][devkeys.mine()["dev_id"]] = b.devs[self.me]["d-other"]   # the box knows another key
        with self.assertRaises(relay.RelayError) as cm:
            relay.fetch(self.s)
        self.assertTrue(cm.exception.data.get("dev_required"))

    # --- rekey's notes ---
    def test_rekey_note_signed_by_the_device(self):
        b = self.box(strict=True)
        relay.state(self.s)["rekey_pending"] = {"friends": {self.friend: "QUJD"}}
        self.assertEqual(rekey.finish(self.s), 1)
        self.assertNotIn("rekey_pending", relay.state(self.s))
        k = devkeys.mine()
        d = b.items[0]
        self.assertTrue(_ok(k["sign_pk"], b.line("/v1/send", d), d["sig_dev"]))

    def test_rekey_note_stays_when_the_device_is_not_registered(self):
        """A strict box refuses an unregistered device (403 dev_required): the note stays for the next start instead of
        counting as told (the old rule: every 403 = the friend can't be reached, drop it)."""
        self.box(strict=True, me_in=False)
        relay.state(self.s)["rekey_pending"] = {"friends": {self.friend: "QUJD"}}
        self.assertEqual(rekey.finish(self.s), 0)
        self.assertIn(self.friend, relay.state(self.s)["rekey_pending"]["friends"])

    def test_rekey_note_other_403_still_drops(self):
        b = self.box(strict=True)

        def refuse(s, path, d, again=True):
            raise relay.RelayError("nicht erlaubt", 403)   # the friend blocked me: as before, told
        relay._post = refuse
        relay.state(self.s)["rekey_pending"] = {"friends": {self.friend: "QUJD"}}
        self.assertEqual(rekey.finish(self.s), 1)
        self.assertEqual(b.items, [])


if __name__ == "__main__":
    unittest.main()
