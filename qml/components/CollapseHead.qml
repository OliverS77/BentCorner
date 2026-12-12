// Header row of a side bar that folds in (Oliver 08.12.2026): its own row, the WHOLE row is clickable – open: the title
// on the left, « on the right; folded: » in the middle. Nothing else sits in this row (an entry like „Trade offers“
// stays its own row below).
import QtQuick

Item {
    id: h
    property bool open: true
    property string title: ""
    signal toggled()
    height: 30
    Rectangle {
        anchors.fill: parent; radius: 8
        readonly property color ink: T.text   // T holds strings – as a color it has .r/.g/.b
        color: hh.hovered ? Qt.rgba(ink.r, ink.g, ink.b, 0.07) : "transparent"
    }
    Text { visible: h.open && h.title !== ""; x: 8; anchors.verticalCenter: parent.verticalCenter
           width: parent.width - 40; elide: Text.ElideRight
           text: h.title; color: T.text; font.family: T.font; font.pixelSize: 15; font.bold: true }
    Text {
        objectName: "collapseArrow"
        x: h.open ? parent.width - width - 8 : (parent.width - width) / 2
        anchors.verticalCenter: parent.verticalCenter
        text: h.open ? "«" : "»"
        color: hh.hovered ? T.text : T.muted; font.pixelSize: 16; font.bold: true
    }
    HoverHandler { id: hh; cursorShape: Qt.PointingHandCursor
        onHoveredChanged: if (hovered) { var p = h.mapToItem(null, h.width / 2, h.height)
                              shell.tip(h.open ? shell.text("Collapse sidebar") : shell.text("Expand sidebar"), p.x, p.y) }
                          else shell.tip("", 0, 0) }
    TapHandler { gesturePolicy: TapHandler.ReleaseWithinBounds; onTapped: { shell.tip("", 0, 0); h.toggled() } }
}
