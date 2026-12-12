// Deck tile of the overview (like deckview.DeckTileDelegate). kind "deck": upper part = Magic: Scryfall's art crop of
// the title card with the artist/© line under it (legal 16.11.), otherwise the whole card; name, format · cards,
// price, colours, bracket.
// kind "new": „+ New deck“ (suggestion · build yourself · import), on hover three parts – one way each (two without
// suggestions: games other than Magic).
import QtQuick
import QtQuick.Effects

Item {
    id: t
    property var d: ({})
    signal open(int half)
    signal builtToggled()
    signal shareToggled()
    signal menuRequested(real x, real y)
    signal selectToggled()
    property bool selecting: false     // mark mode: click marks instead of opening
    property bool selected: false
    readonly property bool isNew: d.kind === "new"
    property bool suggest: true                // deck suggestions from the collection (Magic)
    property string importHint: shell.text("Moxfield, Archidekt, text …")
    // parts of the new-deck tile; "half" = what openTile expects (0 suggestion, 1 build yourself, 2 import)
    readonly property var parts: [{sym: "spark", t: shell.text("Bent°Corner suggestion"), s: shell.text("from your collection"), half: 0},
                                  {sym: "plus", t: shell.text("Build it yourself"), s: shell.text("empty deck"), half: 1},
                                  {sym: "import", t: shell.text("Import deck list"), s: t.importHint, half: 2}].slice(t.suggest ? 0 : 1)
    property real hv: hover.hovered ? 1 : 0
    Behavior on hv { NumberAnimation { duration: 180; easing.type: Easing.OutCubic } }
    property int half: Math.max(0, Math.min(t.parts.length - 1, Math.floor(hover.point.position.y / Math.max(1, height / t.parts.length))))
    readonly property var mana: ({W: "#f4ecc8", U: "#4a90d9", B: "#8c7f86", R: "#e0553d", G: "#3f9b5a", C: "#b6b6b6"})

    Item {
        id: card
        x: 10; y: 12   // no lift on hover (Oliver 05.12.): the chips must not move under the mouse
        width: t.width - 20; height: t.height - 22
        readonly property real rad: Math.min(18, T.panelRadius)

        // ---------- New deck ----------
        Rectangle {
            id: newBg
            visible: t.isNew
            anchors.fill: parent
            radius: card.rad
            // theme colours (lead 05.12.: in the light look it was a dark grey block, the subtitle unreadable)
            readonly property color base: Qt.darker(T.surface, 1.05)
            readonly property color ink: T.text   // T holds strings – as a color it has .r/.g/.b
            color: Qt.rgba(base.r, base.g, base.b, 0.6 + 0.2 * t.hv)
            border.width: 2
            border.color: Qt.tint(T.line2, Qt.rgba(ink.r, ink.g, ink.b, 0.5 * t.hv))
            Column {   // at rest: large plus
                anchors.centerIn: parent
                opacity: 1 - t.hv
                spacing: 6
                Text { anchors.horizontalCenter: parent.horizontalCenter; text: "+"; color: T.dim
                       font.family: T.font; font.pixelSize: 64; font.bold: true }
                Text { anchors.horizontalCenter: parent.horizontalCenter; text: shell.text("New deck"); color: T.text
                       font.family: T.font; font.pixelSize: 17; font.bold: true }
                Text { anchors.horizontalCenter: parent.horizontalCenter
                       text: t.suggest ? shell.text("Suggestion · build your own · import") : shell.text("Build your own · import")
                       color: T.muted
                       font.family: T.font; font.pixelSize: 12 }
            }
            Repeater {   // hover: three parts (two without suggestions)
                model: t.parts
                Item {
                    required property var modelData
                    required property int index
                    x: 0; y: index * card.height / t.parts.length
                    width: card.width; height: card.height / t.parts.length
                    opacity: t.hv
                    Rectangle { anchors.fill: parent; anchors.margins: 6; radius: card.rad * 0.7
                                color: Qt.rgba(newBg.ink.r, newBg.ink.g, newBg.ink.b, t.half === index ? 0.08 * t.hv : 0) }
                    Column {
                        anchors.centerIn: parent; spacing: 4
                        NavIcon { anchors.horizontalCenter: parent.horizontalCenter; key: modelData.sym; s: 1.25
                                  color: t.half === index ? T.text : T.dim; play: t.half === index }
                        Text { anchors.horizontalCenter: parent.horizontalCenter; text: modelData.t; color: T.text
                               font.family: T.font; font.pixelSize: 16; font.bold: true }
                        Text { anchors.horizontalCenter: parent.horizontalCenter; text: modelData.s; color: T.muted
                               font.family: T.font; font.pixelSize: 12 }
                    }
                }
            }
            Repeater {
                model: t.parts.length - 1
                Rectangle { required property int index
                            visible: t.hv > 0.02; opacity: t.hv; x: 14; width: card.width - 28; height: 1
                            y: (index + 1) * card.height / t.parts.length; color: T.line2 }
            }
        }

        // ---------- Deck ----------
        Item {
            visible: !t.isNew
            anchors.fill: parent
            Rectangle {   // glow on hover
                anchors.fill: parent; anchors.margins: -5
                radius: card.rad + 5; color: "transparent"
                border.width: 5; border.color: Qt.rgba(1, 1, 1, 0.12 * t.hv)
            }
            Rectangle {
                id: body
                anchors.fill: parent
                radius: card.rad
                color: Qt.darker(T.surface, 1.05)
                clip: true
                layer.enabled: GraphicsInfo.api !== GraphicsInfo.Software
                layer.effect: MultiEffect { maskEnabled: true; maskSource: bodyMask }
                Item {   // upper part: the title card
                    id: art
                    width: body.width; height: body.height * 0.62
                    clip: true
                    // Magic (legal 16.11.): Scryfall's art crop fills the part – ONLY together with the credit line;
                    // no artist, another game or the crop does not load: the whole card below (legal 15.11.)
                    readonly property bool cropOk: (t.d.crop || "") !== "" && (t.d.credit || "") !== ""
                                                   && crop.status !== Image.Error
                    Image {
                        id: crop
                        visible: art.cropOk
                        source: (t.d.credit || "") !== "" ? (t.d.crop || "") : ""
                        anchors.left: parent.left; anchors.right: parent.right
                        anchors.top: parent.top; anchors.bottom: band.top
                        fillMode: Image.PreserveAspectCrop; asynchronous: true; smooth: true; mipmap: true
                        sourceSize.width: 480
                    }
                    Rectangle {   // the credit line: its own band under the art, never over it
                        id: band
                        objectName: "creditBand"
                        visible: art.cropOk
                        anchors.bottom: parent.bottom
                        width: parent.width; height: visible ? Math.max(22, credit.implicitHeight + 8) : 0
                        color: Qt.darker(body.color, 1.45)
                        TextMetrics { id: longM; font: credit.font; text: t.d.credit || "" }
                        Text {
                            id: credit
                            objectName: "creditText"
                            x: 10; width: parent.width - 20; anchors.verticalCenter: parent.verticalCenter
                            text: longM.advanceWidth <= width ? (t.d.credit || "") : (t.d.creditShort || "")
                            wrapMode: Text.Wrap   // never cut the name: rather a second line
                            color: T.text2; font.family: T.font; font.pixelSize: 11
                        }
                    }
                    // the WHOLE card, never cut or zoomed (artist/© line, legal 15.11.)
                    Image {
                        visible: !art.cropOk
                        source: art.cropOk ? "" : (t.d.art || "")
                        asynchronous: true; smooth: true; mipmap: true
                        sourceSize.width: 480
                        anchors.fill: parent; anchors.topMargin: 10; anchors.bottomMargin: 10
                        fillMode: Image.PreserveAspectFit
                    }
                    Rectangle { anchors.fill: parent; visible: !t.d.art; gradient: Gradient {
                        GradientStop { position: 0; color: T.accent_deep } GradientStop { position: 1; color: T.surface2 } } }

                }
                Text {
                    x: 14; y: art.height + 6; width: parent.width - 28; height: 24
                    verticalAlignment: Text.AlignVCenter
                    text: t.d.name || ""; elide: Text.ElideRight
                    color: T.text; font.family: T.font; font.pixelSize: 17; font.bold: true
                }
                Text {
                    x: 14; y: art.height + 32; width: parent.width - 28
                    text: (t.d.fmt || "") + " · " + (t.d.count || "") + " " + shell.text("Cards")
                    color: T.muted; font.family: T.font; font.pixelSize: 12
                }
                Text {
                    anchors.right: parent.right; anchors.rightMargin: 14; y: art.height + 32
                    text: t.d.price || ""
                    color: T.text; font.family: T.font; font.pixelSize: 12; font.bold: true
                }
                Row {
                    x: 14; y: art.height + 56; spacing: 4
                    Repeater { model: (t.d.identity || "").split("")
                        Rectangle { required property string modelData; width: 14; height: 14; radius: 7
                                    color: t.mana[modelData] || "#b6b6b6" } }
                }
                Text {
                    visible: t.d.bracket > 0
                    anchors.right: parent.right; anchors.rightMargin: 14; y: art.height + 54
                    text: shell.text("Bracket") + " " + t.d.bracket
                    color: T.text2; font.family: T.font; font.pixelSize: 12
                }
            }
            Item { id: bodyMask; anchors.fill: parent; layer.enabled: true; visible: false
                   Rectangle { anchors.fill: parent; radius: card.rad; color: "black" } }
            Rectangle {
                anchors.fill: parent; radius: card.rad; color: "transparent"
                border.width: 1.3; border.color: Qt.tint(T.line, Qt.rgba(1, 1, 1, 0.35 * t.hv))
            }
            // the chips in the free bottom row, across the full width (Oliver 05.12.: nothing on the picture any more):
            // BUILT / NOT BUILT on the left (a tap switches), „Shared with friends“ on the right – only shared decks,
            // display only (switched in the deck). Theme colours, so both looks show them.
            Item {
                id: chips
                x: 14; width: card.width - 28; height: 26
                y: card.height - height - 12
                Rectangle {   // chip BUILT / NOT BUILT
                    id: chip
                    width: chipText.implicitWidth + 20; height: 26; radius: 13   // tile chips: 13 px, 26 high (Oliver 05.12.)
                    color: t.d.built ? T.text : (ch.hovered ? Qt.rgba(chip.ink.r, chip.ink.g, chip.ink.b, 0.08) : "transparent")
                    readonly property color ink: T.text   // T holds strings – as a color it has .r/.g/.b
                    border.width: 1; border.color: t.d.built ? T.text : (ch.hovered ? T.text2 : T.line2)
                    Accessible.role: Accessible.Button; Accessible.name: chipText.text
                    Text {
                        id: chipText
                        anchors.centerIn: parent
                        text: t.d.built ? shell.text("BUILT") : shell.text("NOT BUILT")
                        color: t.d.built ? T.onHi : (ch.hovered ? T.text : T.muted)
                        font.family: T.font; font.pixelSize: 13; font.bold: true; font.letterSpacing: 1.2
                    }
                    HoverHandler { id: ch; cursorShape: Qt.PointingHandCursor }
                    TapHandler { onTapped: t.builtToggled() }
                }
                Chip {   // Deck teilen (Oliver 05.12.): on every deck in Full Orbit – its own tap area, never opens the deck
                    id: shareC
                    objectName: "tileShare"
                    visible: !!t.d.shareable
                    anchors.right: parent.right; anchors.verticalCenter: chip.verticalCenter
                    px: 13; height: 26; lit: !!t.d.shared; fill: true   // shared: filled like BUILT, same 1 px border
                    text: t.d.shared ? shell.text("Shared with friends") : shell.text("Share with friends")
                    tip: text
                    onClicked: t.shareToggled()
                }
            }
        }
    }
    // selection mode: no checkmarks – not selected = slightly dimmed, hovering = almost normal, selected = normal
    // (like every selection in the program, e.g. the deck tiles in Import/Export)
    // (review .90: the unselected ones clearly darker – 0.62 was too close to "selected")
    readonly property real selOpacity: !t.selecting ? 1 : t.isNew ? 0.15 : (t.selected ? 1 : (t.hv > 0.5 ? 0.7 : 0.3))
    opacity: selOpacity
    Behavior on opacity { NumberAnimation { duration: 160 } }
    Rectangle {   // menu „⋯“ (the same as via right click) – on hover, left of the mark circle
        id: menuDot
        visible: !t.isNew && t.hv > 0.01 && !t.selecting
        x: card.x + card.width - width - 10; y: card.y + 10
        width: 34; height: 26; radius: 13
        color: Qt.rgba(0.04, 0.04, 0.04, mdh.hovered ? 0.92 : 0.72)
        border.width: 1.5; border.color: Qt.rgba(0.85, 0.85, 0.85, mdh.hovered ? 1 : 0.7)
        Text { anchors.centerIn: parent; text: "⋯"; color: "#ededed"; font.pixelSize: 16; font.bold: true }
        HoverHandler { id: mdh; cursorShape: Qt.PointingHandCursor }
    }
    function inChip(p, it) {   // a tap on a chip in the bottom row: the chip handles it, the deck does not open
        var q = it.mapToItem(t, 0, 0)
        return p.x >= q.x && p.x <= q.x + it.width && p.y >= q.y && p.y <= q.y + it.height
    }
    HoverHandler { id: hover; cursorShape: Qt.PointingHandCursor }
    TapHandler {
        acceptedButtons: Qt.LeftButton
        onTapped: function (ev) {
            var p = ev.position
            if (menuDot.visible && p.x >= menuDot.x && p.x <= menuDot.x + menuDot.width && p.y >= menuDot.y && p.y <= menuDot.y + menuDot.height) {
                var q = t.mapToItem(null, menuDot.x, menuDot.y + menuDot.height + 4); t.menuRequested(q.x, q.y); return }
            if (!t.isNew && t.inChip(p, chip)) return
            if (!t.isNew && shareC.visible && t.inChip(p, shareC)) return   // the share chip switches itself (Oliver 05.12.)
            if (t.selecting && t.isNew) return
            if (!t.isNew && (t.selecting || (ev.modifiers & Qt.ControlModifier))) { t.selectToggled(); return }
            t.open(t.isNew ? t.parts[Math.max(0, Math.min(t.parts.length - 1, Math.floor(p.y / (t.height / t.parts.length))))].half : -1)
        }
    }
    TapHandler {
        acceptedButtons: Qt.RightButton
        onTapped: function (ev) { if (!t.isNew) { var p = t.mapToItem(null, ev.position.x, ev.position.y); t.menuRequested(p.x, p.y) } }
    }
}
