// Tick box for the show/hide menus (columns, sections – Oliver 08.12.2026): a small square, ticked = shown. Only a
// click on the box switches (not the whole row). fixed: always shown, dimmed, not clickable. Hit area 28 × 32.
import QtQuick

Item {
    id: tb
    property bool checked: false
    property bool fixed: false
    signal tapped()
    width: 28; height: 32
    Rectangle {
        id: box
        anchors.centerIn: parent
        width: 16; height: 16; radius: 4
        color: tb.checked ? T.hi : "transparent"
        border.width: 1.4
        border.color: tb.checked ? T.hi : th.hovered && !tb.fixed ? T.text : T.text2
        opacity: tb.fixed ? 0.5 : 1
        Canvas {   // the tick
            anchors.fill: parent
            visible: tb.checked
            onPaint: { var g = getContext("2d"); g.reset(); g.strokeStyle = T.onHi; g.lineWidth = 1.9
                       g.lineCap = "round"; g.lineJoin = "round"
                       g.beginPath(); g.moveTo(4, 8.4); g.lineTo(6.9, 11.2); g.lineTo(12, 5.2); g.stroke() }
        }
    }
    HoverHandler { id: th; enabled: !tb.fixed; cursorShape: Qt.PointingHandCursor }
    TapHandler { enabled: !tb.fixed; gesturePolicy: TapHandler.ReleaseWithinBounds
                 grabPermissions: PointerHandler.TakeOverForbidden; onTapped: tb.tapped() }
}
