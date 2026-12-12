// Grip to drag a row (sort menus, Oliver 08.12.2026: quieter than „=“): two columns of three small dots, dim, a
// little brighter under the mouse or while dragging. Visual only – the owner puts its DragHandler on top.
import QtQuick

Grid {
    property bool lit: false
    columns: 2; spacing: 2.6
    Repeater { model: 6; Rectangle { width: 2.4; height: 2.4; radius: 1.2; color: lit ? T.text2 : T.dim } }
}
