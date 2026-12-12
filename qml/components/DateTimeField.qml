// Date + time: shows „Mo., 05.10.2026 · 18:00“; a click opens calendar and time like a dropdown – a layer over the
// page right below the key (above it where the window ends), nothing below moves (Oliver 05.12.2026). Esc or a click
// beside it closes. One width for key and frame (the form's 340 px); time and „Done“ inside the frame under the
// calendar. No hover transform – a day only brightens.
// value: "yyyy-MM-ddTHH:mm"; every change reports changed(new value).
import QtQuick

Item {
    id: root
    property string value: ""
    property string loc: "de_DE"
    property bool open: false
    // a press beside the frame closes; when that press was on the key itself, its click must not open it again
    // (Oliver 08.12.: a second click on the key closes, like the booster list)
    property real closedAt: 0
    signal changed(string value)
    implicitHeight: 32   // the key only – the calendar lies over the page
    readonly property real cell: Math.floor((width - 20) / 7)

    readonly property var locale: Qt.locale(loc)
    readonly property date dt: value ? new Date(value.substring(0, 4), parseInt(value.substring(5, 7)) - 1, value.substring(8, 10),
                                                 value.substring(11, 13) || 0, value.substring(14, 16) || 0) : new Date()
    property int vy: dt.getFullYear()
    property int vm: dt.getMonth()
    // the layer is made when opening and goes when closing: made while the page itself is still being built
    // (in the background), a layer in the window's top level hung the start (05.12.)
    property var pop: null   // („layer“ is Item's own)
    onOpenChanged: {
        if (open) {
            vy = dt.getFullYear(); vm = dt.getMonth()
            if (!pop && root.Window.window) pop = layerC.createObject(root.Window.window.contentItem)
            if (pop) pop.place()
        } else if (pop) {
            var l = pop
            pop = null
            l.visible = false
            l.destroy()   // deferred by QML – safe also from a click inside it („Done“)
        }
    }

    function pad(n) { return (n < 10 ? "0" : "") + n }
    function emit(y, m, d, hh, mm) {
        var last = new Date(y, m + 1, 0).getDate()
        d = Math.min(d, last)
        changed(y + "-" + pad(m + 1) + "-" + pad(d) + "T" + pad(hh) + ":" + pad(mm))
    }

    Btn {
        width: root.width; height: 32; compact: true   // a field's height (log form: one height, Oliver 05.12.)
        checkable: true; checked: root.open
        text: root.dt.toLocaleString(root.locale, "ddd, dd.MM.yyyy  ·  HH:mm")
        tip: root.open ? "" : shell.text("Click to change date and time")   // open: the tip would cover the month
        onClicked: if (root.open || Date.now() - root.closedAt > 400) root.open = !root.open
    }
    Component.onDestruction: if (pop) pop.destroy()
    // the layer over the whole window (between the page and the menus, like DropList's menu): the frame where the key is
    Component {
    id: layerC
    Item {
        id: layer
        objectName: "dateTimeLayer"
        anchors.fill: parent
        z: 65
        property real px: 0
        property real py: 0
        function place() {
            var k = root.mapToItem(layer, 0, 0)
            var h = frame.height
            px = Math.max(8, Math.min(k.x, layer.width - frame.width - 8))
            py = k.y + root.height + 6 + h <= layer.height - 8 ? k.y + root.height + 6 : Math.max(8, k.y - h - 6)
        }
        MouseArea {   // a click beside closes; the page doesn't scroll away under the open frame
            anchors.fill: parent; enabled: root.open; acceptedButtons: Qt.AllButtons
            onPressed: { root.closedAt = Date.now(); root.open = false }
            onWheel: function (w) { w.accepted = true }
        }
        Keys.onEscapePressed: root.open = false
        Component.onCompleted: forceActiveFocus()   // Esc closes
    Rectangle {
        id: frame
        objectName: "dateTimePanel"
        x: layer.px; y: layer.py
        width: root.width; height: panel.implicitHeight + 20
        radius: 12; color: Qt.darker(T.surface, 1.1); border.width: 1; border.color: T.line
        Column {
            id: panel
            x: 10; y: 10; width: parent.width - 20; spacing: 4
            Item {
                width: parent.width; height: 30
                Btn { width: 30; height: 28; compact: true; text: "‹"
                      onClicked: { if (root.vm === 0) { root.vm = 11; root.vy-- } else root.vm-- } }
                Text { anchors.centerIn: parent; text: root.locale.standaloneMonthName(root.vm) + " " + root.vy
                       color: T.text; font.family: T.font; font.pixelSize: 14; font.bold: true }
                Btn { anchors.right: parent.right; width: 30; height: 28; compact: true; text: "›"
                      onClicked: { if (root.vm === 11) { root.vm = 0; root.vy++ } else root.vm++ } }
            }
            Row {
                anchors.horizontalCenter: parent.horizontalCenter
                Repeater {
                    model: 7
                    Text { required property int index; width: root.cell; horizontalAlignment: Text.AlignHCenter
                           text: root.locale.dayName((index + 1) % 7, Locale.ShortFormat)
                           color: T.dim; font.family: T.font; font.pixelSize: 11 }
                }
            }
            Grid {
                anchors.horizontalCenter: parent.horizontalCenter
                columns: 7
                readonly property int first: (new Date(root.vy, root.vm, 1).getDay() + 6) % 7   // Monday first
                readonly property int days: new Date(root.vy, root.vm + 1, 0).getDate()
                Repeater {
                    model: 42
                    Rectangle {
                        required property int index
                        readonly property int day: index - parent.first + 1
                        readonly property bool real: day >= 1 && day <= parent.days
                        readonly property bool sel: real && day === root.dt.getDate() && root.vm === root.dt.getMonth()
                                                    && root.vy === root.dt.getFullYear()
                        width: root.cell; height: 30; radius: 8
                        visible: index < 35 || parent.first + parent.days > 35
                        color: sel ? T.surface2 : (dh.hovered && real ? Qt.lighter(T.surface, 1.2) : "transparent")
                        border.width: sel ? 1 : 0; border.color: T.line2
                        Text { anchors.centerIn: parent; text: parent.real ? parent.day : ""
                               color: parent.sel ? T.text : T.text2; font.family: T.font; font.pixelSize: 13 }
                        HoverHandler { id: dh; cursorShape: parent.real ? Qt.PointingHandCursor : Qt.ArrowCursor }
                        TapHandler { enabled: parent.real
                                     onTapped: root.emit(root.vy, root.vm, parent.day, root.dt.getHours(), root.dt.getMinutes()) }
                    }
                }
            }
            Rectangle { width: parent.width; height: 1; color: T.line }
            // time under the calendar, „Done“ at the bottom right of the frame
            Item {
                objectName: "dateTimeBottom"
                width: parent.width; height: 40
                Row {
                    anchors.verticalCenter: parent.verticalCenter; spacing: 6
                    Text { text: shell.text("Time"); color: T.muted; font.family: T.font; font.pixelSize: 13; font.bold: true
                           anchors.verticalCenter: parent.verticalCenter }
                    SpinField { width: 74; pad: 2; from: 0; to: 23; value: root.dt.getHours()
                                onCommitted: function (v) { root.emit(root.dt.getFullYear(), root.dt.getMonth(), root.dt.getDate(), v, root.dt.getMinutes()) } }
                    Text { text: ":"; color: T.text; font.pixelSize: 16; anchors.verticalCenter: parent.verticalCenter }
                    SpinField { width: 74; pad: 2; from: 0; to: 59; value: root.dt.getMinutes()
                                onCommitted: function (v) { root.emit(root.dt.getFullYear(), root.dt.getMonth(), root.dt.getDate(), root.dt.getHours(), v) } }
                }
                Btn { anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter
                      width: 80; height: 32; compact: true; text: shell.text("Done"); onClicked: root.open = false }
            }
        }
    }
    }
}
}
