"""Date/time picker (Oliver 05.12.2026 via Gordon/lead): time and „Done“ inside the frame under the calendar, key and
frame one width (the form's 340 px, like the fields above and below), no hover transform, one component everywhere.
Reads the QML only.

    python -m unittest tests/test_datetime_field.py
"""
import pathlib
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class DateTimeFieldTest(unittest.TestCase):
    def setUp(self):
        self.src = (ROOT / "qml/components/DateTimeField.qml").read_text("utf-8")

    def test_one_width(self):
        self.assertIn("width: root.width; height: 32", self.src)                      # the key
        self.assertIn("width: root.width; height: panel.implicitHeight + 20", self.src)  # the frame
        self.assertNotIn("470", self.src)                                              # the old wider frame
        self.assertNotIn("Math.max(260", self.src)

    def test_time_and_done_inside_the_frame(self):
        panel = self.src[self.src.index('objectName: "dateTimePanel"'):]
        bottom = panel[panel.index('objectName: "dateTimeBottom"'):]
        self.assertIn('shell.text("Time")', bottom)
        self.assertIn("anchors.right: parent.right", bottom)                           # „Done“ at the bottom right
        self.assertIn('shell.text("Done")', bottom)
        self.assertEqual(self.src.count("SpinField {"), 2)
        self.assertNotIn("Row {\n            id: panel", self.src)                     # no side column any more

    def test_no_hover_transform(self):
        self.assertNotIn("scale:", self.src)
        self.assertNotIn("transform:", self.src)
        self.assertNotIn("Scale {", self.src)

    def test_one_component(self):
        users = [p for p in (ROOT / "qml").rglob("*.qml")
                 if "DateTimeField {" in p.read_text("utf-8")]
        self.assertEqual([p.name for p in users], ["MirrorNode.qml"])
        node = (ROOT / "qml/components/MirrorNode.qml").read_text("utf-8")
        self.assertIn('(modelData.field || {}).t === "datetime"', node)               # label stays beside the key


if __name__ == "__main__":
    unittest.main()
