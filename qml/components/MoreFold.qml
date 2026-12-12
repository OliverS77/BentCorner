// MoreFold: one fold everywhere (lead 05.12.2026, docs/entscheidungen/einstellungen-freunde.md – Oliver: one part that looks the
// same everywhere): the key „More about it ▾“ as a framed button, open ▴ (never „‹“), the text right under it in a small
// frame – the QML twin of ui/moretext.py (forms) and MirrorNode's fold group; web: i18n.js foldMore + ui.css .rs-fold.
import QtQuick

Column {
    id: f
    property string label: shell.text("More about it")
    property string body: ""           // the full text of before
    property bool open: false
    property bool rich: false          // body with our own tags (StyledText)
    property int px: 13
    property bool center: false        // the key centred (a centred empty state)
    spacing: 4
    Btn {
        anchors.horizontalCenter: f.center ? parent.horizontalCenter : undefined
        compact: true; height: 30
        text: f.label + " " + (f.open ? "▴" : "▾")
        onClicked: f.open = !f.open
    }
    Rectangle {
        visible: f.open && f.body !== ""
        anchors.horizontalCenter: f.center ? parent.horizontalCenter : undefined
        width: Math.min(f.width, 624); height: bt.implicitHeight + 22
        radius: 8; color: T.surface2; border.width: 1; border.color: T.line2
        Text {
            id: bt
            x: 12; y: 11; width: parent.width - 24; wrapMode: Text.Wrap
            text: f.body; textFormat: f.rich ? Text.StyledText : Text.PlainText
            color: T.muted; font.family: T.font; font.pixelSize: f.px
        }
    }
}
