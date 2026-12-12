// Small chip on a list („automatic“, „private“ / „shared“). lit = bright (e.g. shared). Click -> clicked.
import QtQuick

Rectangle {
    id: c
    property string text: ""
    property string tip: ""
    property bool lit: false
    property int px: 10   // text size; the height follows (the deck header uses a bigger one)
    property bool clickable: true   // false: display only (the list tile's „automatic“)
    property bool fill: false   // lit = filled like the deck tile's BUILT chip (Oliver 08.12.2026), else lit = bright border
    signal clicked()
    Accessible.role: Accessible.Button
    Accessible.name: c.text
    width: ct.implicitWidth + 14 + (c.px - 10) * 1.2; height: c.px + 10; radius: height / 2
    // theme colours, so „lit“ also shows in the light look (it was white on white there)
    readonly property color ink: T.text   // T holds strings – as a color it has .r/.g/.b
    color: c.lit && c.fill ? T.text : ch.hovered ? Qt.rgba(ink.r, ink.g, ink.b, 0.08) : "transparent"
    border.width: 1; border.color: c.lit ? T.text : T.line2
    Text { id: ct; anchors.centerIn: parent; text: c.text; color: c.lit ? (c.fill ? T.onHi : T.text) : T.muted
           font.family: T.font; font.pixelSize: c.px; font.bold: true }   // no letterSpacing: „Geb aut“ (lead 05.12.)
    HoverHandler { id: ch; cursorShape: c.clickable ? Qt.PointingHandCursor : Qt.ArrowCursor
        onHoveredChanged: if (hovered && c.tip) { var p = c.mapToItem(null, c.width / 2, c.height + 2); shell.tip(c.tip, p.x, p.y) }
                          else shell.tip("", 0, 0) }
    TapHandler { enabled: c.clickable; gesturePolicy: TapHandler.ReleaseWithinBounds; onTapped: { shell.tip("", 0, 0); c.clicked() } }
}
