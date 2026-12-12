"""Installer 0.9.9 (library's setup plan; Oliver/Gordon/lead/legal 13.11.2026), the Inno side and the program's answer to
the uninstaller. Reads installer/bentcorner.iss as text (compiling it needs Inno – tools/make_dist.py) and runs the
program's `--forget-server --check` logic on stand-ins. No network.

    python -m unittest tests.test_installer_099
"""
import json
import os
import re
import pathlib
import tempfile
import unittest
from unittest import mock

from net import forget

ISS = pathlib.Path(__file__).resolve().parents[1] / "installer" / "bentcorner.iss"


GERMAN_ISL = pathlib.Path(os.environ.get("LOCALAPPDATA", "")) / "Programs" / "Inno Setup 6" / "Languages" / "German.isl"
SIE = re.compile(r"\b(Sie|Ihr|Ihre|Ihrem|Ihren|Ihrer|Ihnen)\b")


class Texts(unittest.TestCase):
    """Gordon 14.11.2026: German always "du", less text, no Ready page."""

    def setUp(self):
        self.s = ISS.read_text("utf-8-sig")
        self.msgs = dict(re.findall(r"^(de\.\w+|en\.\w+)=(.*)$", self.s, re.M))

    def test_no_sie_in_our_german_texts(self):
        for k, v in self.msgs.items():
            if k.startswith("de."):
                self.assertIsNone(SIE.search(v), f"{k}={v}")

    @unittest.skipUnless(GERMAN_ISL.exists(), "Inno Setup's German.isl (only on a PC with Inno)")
    def test_every_sie_text_of_inno_is_replaced(self):
        for line in GERMAN_ISL.read_text("utf-8-sig", errors="replace").splitlines():
            m = re.match(r"^(\w+)=(.*)$", line)
            if m and SIE.search(m.group(2)):
                self.assertIn("de." + m.group(1), self.msgs, f"{m.group(1)} still says Sie")

    def test_one_line_pages_and_no_ready_page(self):
        self.assertIn("DisableReadyPage=yes", self.s)
        for lang, line, done in (("de", "Installiert [name/ver] auf deinem PC.", "[name] ist installiert."),
                                 ("en", "Installs [name/ver] on your PC.", "[name] is installed.")):
            self.assertEqual(self.msgs[f"{lang}.WelcomeLabel2"], line)
            self.assertEqual(self.msgs[f"{lang}.FinishedHeadingLabel"], done)
            for empty in ("ClickNext", "SelectTasksLabel2", "SelectTasksDesc", "FinishedLabel", "FinishedLabelNoIcons",
                          "ClickFinish"):
                self.assertEqual(self.msgs[f"{lang}.{empty}"], "", empty)
        self.assertNotIn("GroupDescription", self.s)
        # the page before installing says "Installieren" (Inno renames only its own pages)
        self.assertIn("WizardForm.NextButton.Caption := SetupMessage(msgButtonInstall);", self.s)
        self.assertIn("HomePage.Edits[0].OnChange := @HomeEditChange;", self.s)


class Script(unittest.TestCase):
    def setUp(self):
        self.s = ISS.read_text("utf-8-sig")

    def test_dark_and_language_first(self):
        self.assertIn("WizardStyle=modern dark", self.s)   # always dark, like the app (Oliver 13.11.)
        self.assertIn("ShowLanguageDialog=yes", self.s)
        self.assertIn("DisableWelcomePage=no", self.s)   # welcome page with the brand mark (Gordon 14.11.)

    def test_desktop_shortcut_ticked(self):
        line = next(l for l in self.s.splitlines() if l.startswith('Name: "desktopicon"'))
        self.assertNotIn("unchecked", line)

    def test_storage_page_only_for_a_new_installation(self):
        self.assertIn("datenordner.json", self.s)
        self.assertIn("if not NewInstall then Exit;", self.s)
        self.assertIn("{localappdata}\\BentCorner')", self.s)   # no subfolder (Oliver/Gordon 13.11.)
        self.assertIn("installer.json", self.s)
        self.assertIn("SaveStringsToUTF8FileWithoutBOM(", self.s)   # library 13.11.: non-ANSI user names arrive intact
        self.assertNotIn("SaveStringToFile(", self.s)
        self.assertIn("(HomePage = nil) then Exit;", self.s)   # existing users: no installer.json
        self.assertNotIn("MsgBox(CustomMessage('HomeInApp')", self.s)   # the note sits on the page, no pop-up
        for lang in ("de", "en"):
            self.assertIn(f"{lang}.HomeLine=", self.s)

    def test_uninstaller_takes_only_the_unread_installer_json(self):
        """lead 14.11.2026: the setup's hand-over file installer.json goes with the uninstall if it is still there; the
        file goes only in usPostUninstall, the folder only via RemoveDir (empty only), never DelTree on it."""
        proc = self.s[self.s.index("procedure CurUninstallStepChanged"):]
        proc = proc[:proc.index("\nend;") + 5]
        notes = proc[proc.index("Notes := "):proc.index("App := ")]
        self.assertLess(proc.index("usPostUninstall then Exit;"), proc.index("Notes := "))
        self.assertIn("Notes := ExpandConstant('{userappdata}\\BentCorner');", notes)
        # one line, no begin/end block: test_datafolder_safe reads this procedure up to its first "end;"
        self.assertIn("if FileExists(Notes + '\\installer.json') and DeleteFile(Notes + '\\installer.json') then "
                      "RemoveDir(Notes);", notes)
        self.assertEqual(notes.count("DeleteFile("), 1)
        self.assertNotIn("begin", notes)
        self.assertNotIn("DelTree", notes)
        self.assertEqual(self.s.count("DelTree("), 1)   # only the program folder's (with its collection guard)
        self.assertLess(proc.index("RemoveDir(Notes)"), proc.index("settings.json"))   # before the program folder's Exit

    def test_uninstaller_checkbox_always_unticked(self):
        self.assertIn("ServerBox.Checked := False;", self.s)
        self.assertNotIn("ServerBox.Checked := True;", self.s)

    def test_legal_texts_verbatim(self):
        # legal 10.12. (D): a device that isn't enrolled can't delete online at all (box _need_device) – so „on one of
        # your enrolled devices“, not „in the app“
        self.assertIn("de.ForgetGuard=Du hast ein Konto. Deine Daten auf dem Server löschst du auf einem deiner "
                      "eingetragenen Geräte mit „Alles löschen, auch online“ – vor dem Deinstallieren.", self.s)
        self.assertIn("en.ForgetGuard=You have an account. Delete your data on the server on one of your signed-in "
                      "devices with "
                      "“Delete everything, online too” – before uninstalling.", self.s)
        self.assertIn("auch nicht mit dem Konto-Schlüssel. Ausnahmen", self.s)
        self.assertIn("not even with the account key. Exceptions", self.s)
        for old in ("Schutz-Code", "protection code"):
            self.assertNotIn(old, self.s)
        self.assertIn("Nutzt du sie nicht mehr, löschen wir die Online-Sicherung nach 6 Monaten (183 Tagen) und die ID nach einem Jahr (365 Tagen).",
                      self.s)
        # .145 (Oliver 10.12., legal word for word): one tick, the other devices emptied
        self.assertIn("de.ForgetB=Auch mein Konto online löschen", self.s)
        self.assertIn("en.ForgetB=Also delete my account online", self.s)
        self.assertIn("und auf deinen anderen Geräten, sobald sie online sind. Dort bleibt 30 Tage eine Kopie.", self.s)
        self.assertIn("and on your other devices as soon as they're online. A copy stays there for 30 days.", self.s)
        self.assertIn("else if Mode = 12 then", self.s)


class Check(unittest.TestCase):
    """`BentCorner.exe --forget-server --check`: 12 when an account key is set and this device isn't enrolled."""

    def run_check(self, settings, full=True, meta=None):
        with tempfile.TemporaryDirectory() as tmp:
            home = pathlib.Path(tmp)
            (home / "settings.json").write_text(json.dumps(settings), "utf-8")
            if meta is not None:
                (home / "sync").mkdir()
                (home / "sync" / "meta.json").write_text(json.dumps(meta), "utf-8")
            with mock.patch("system.datastore.SETTINGS", home / "settings.json"), \
                    mock.patch("system.datahome.HOME", home), \
                    mock.patch.object(forget, "available", lambda s: full), \
                    mock.patch("sys.argv", ["BentCorner.exe", "--forget-server", "--check"]):
                with self.assertRaises(SystemExit) as end:
                    forget.main()
        return end.exception.code

    def test_codes(self):
        ident = {"relay": {"seed": "AAAA", "registered": "https://bentcorner.app"}}
        self.assertEqual(self.run_check({}), forget.EXIT[forget.NO_ID])
        self.assertEqual(self.run_check(ident), forget.CHECK_FULL)
        self.assertEqual(self.run_check(ident, full=False), forget.CHECK_SHARED)
        guarded = {"relay": dict(ident["relay"], guard_salt="S" * 24)}
        self.assertEqual(self.run_check(guarded), forget.CHECK_GUARD)
        self.assertEqual(self.run_check(ident, meta={"guard": True}), forget.CHECK_GUARD)   # only the sync state knows it
        self.assertEqual(self.run_check(guarded, full=False), forget.CHECK_SHARED)   # old box: lists and binders only
        self.assertEqual(forget.CHECK_GUARD, 12)

    def test_enrolled_device_gets_the_checkbox(self):
        """D (legal 10.12.): the box lets an enrolled device delete without the account key – then 10 (checkbox), 12
        only when a key is set and this device isn't enrolled."""
        ident = {"relay": {"seed": "AAAA", "registered": "https://bentcorner.app", "guard_salt": "S" * 24}}
        with mock.patch("net.devkeys.registered", lambda s: True):
            self.assertEqual(self.run_check(ident), forget.CHECK_FULL)
            self.assertEqual(self.run_check(ident, full=False), forget.CHECK_SHARED)
        with mock.patch("net.devkeys.registered", lambda s: False):
            self.assertEqual(self.run_check(ident), forget.CHECK_GUARD)
        with mock.patch("net.devkeys.registered", lambda s: 1 / 0):   # an unreadable key file: not enrolled
            self.assertEqual(self.run_check(ident), forget.CHECK_GUARD)


def _names(var_block):
    """The variable names of a Pascal `var` block (lines `A, B: Type;`, comments after // ignored)."""
    out = set()
    for line in var_block.splitlines():
        line = line.split("//")[0]
        if ":" in line:
            out |= {n.strip() for n in line.split(":")[0].split(",") if n.strip()}
    return out


class NoShadowedGlobals(unittest.TestCase):
    """10.12.2026: a local Friends in InitializeUninstall hid the global one – ServerBoxClick saw nil, so the tick never
    swapped legal's "Without the tick ..." line for the friends line (sandbox pictures, desk-uninst-friends)."""

    def test_no_local_hides_a_global(self):
        code = ISS.read_text("utf-8-sig").replace("\r\n", "\n").split("[Code]", 1)[1]
        first = re.search(r"^(function|procedure|\{) ", code, re.M).start()
        globals_ = _names(code[:first].split("var", 1)[1])
        self.assertIn("Friends", globals_)
        self.assertIn("Stay", globals_)
        blocks = re.findall(r"^(?:function|procedure) (\w+)[^\n]*\nvar\n(.*?)\nbegin", code, re.M | re.S)
        self.assertTrue(any(name == "InitializeUninstall" for name, _ in blocks))
        for name, body in blocks:
            self.assertFalse(_names(body) & globals_, f"{name} hides {_names(body) & globals_}")


if __name__ == "__main__":
    unittest.main()
