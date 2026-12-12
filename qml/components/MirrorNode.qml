// One element of a mirrored form (see qform.py). Containers (row/col/form/grid/group) draw their
// children recursively; input goes back to the real widget via mirror.act(id, wert).
import QtQuick
import QtQuick.Effects
import QtQuick.Window

Item {
    id: n
    property var node: ({})
    property var mirror
    readonly property string t: node && node.t ? node.t : ""
    property bool rowHover: false   // the mouse over the row this element sits in (buttons with "hover")
    property var hub: null   // Mirror.qml's key -> node table (its one Connections hands out value changes)
    // values (text, checkmark, number …) come separately from the structure: they change without rebuilding the element.
    // Re-read only when the form names this node's key (valsChanged) – a form-wide rev made every node re-read and
    // re-lay out on each slider step
    property var nv: n.read()
    function read() { return n.mirror && node && node.k !== undefined ? n.mirror.val(node.k) : (node || {}) }
    function enlist() { if (n.hub && n.node && n.node.k !== undefined) n.hub.nodes[n.node.k] = n }
    onNodeChanged: { nv = read(); enlist() }
    onMirrorChanged: nv = read()
    Component.onCompleted: enlist()
    Component.onDestruction: if (n.hub && n.node && n.hub.nodes[n.node.k] === n) delete n.hub.nodes[n.node.k]
    Connections {   // only without a hub: one Connections per node converts the key map once per node (slow)
        target: n.hub ? null : n.mirror
        ignoreUnknownSignals: true
        function onValsChanged(keys) { if (n.node && n.node.k !== undefined && keys[n.node.k] === true) n.nv = n.read() }
    }
    // a wrapping choice row reports its natural width (the parent row gives it at most what is left)
    implicitWidth: ld.item && (n.t !== "label" || n.nv.fixed === true) && (n.t !== "row" || n.nv.wrap === true) && n.t !== "col"
                   && n.t !== "form" && n.t !== "grid" && n.t !== "group" ? ld.item.implicitWidth : 0
    implicitHeight: ld.item && n.nv.hidden !== true ? ld.item.implicitHeight : 0
    height: implicitHeight
    visible: n.nv.hidden !== true   // empty hint slot (ui.slot_note): no space, no gap

    // Search hit / link target in the settings (node "flash"): scroll it into view and pulse it once – a search hit
    // ("flashStay") blinks twice and stays marked until the mouse is over it (Oliver, review .101 – a7)
    Rectangle {
        id: flashBox
        readonly property bool on: n.nv.flash === true
        readonly property bool stay: n.nv.flashStay === true
        property bool held: false   // blinked, now marked until hovered
        z: -1; anchors.fill: parent; anchors.margins: -6; radius: 8
        color: T.surface2; border.width: 1; border.color: T.text2
        opacity: 0
        onOnChanged: if (on) Qt.callLater(go)
        Component.onCompleted: if (on) Qt.callLater(go)
        function go() {
            for (var p = n.parent; p; p = p.parent)
                if (p.contentY !== undefined && p.contentItem !== undefined) {
                    var y = n.mapToItem(p.contentItem, 0, 0).y
                    p.contentY = Math.max(0, Math.min(y - 80, p.contentHeight - p.height))
                    break
                }
            if (stay) blinkTwice.restart(); else blink.restart()
        }
        SequentialAnimation {
            id: blink
            PauseAnimation { duration: 260 }   // the page has arrived first
            NumberAnimation { target: flashBox; property: "opacity"; to: 1; duration: 220; easing.type: Easing.OutCubic }
            NumberAnimation { target: flashBox; property: "opacity"; to: 0; duration: 900; easing.type: Easing.InOutCubic }
        }
        SequentialAnimation {
            id: blinkTwice
            PauseAnimation { duration: 260 }
            NumberAnimation { target: flashBox; property: "opacity"; to: 1; duration: 160 }
            NumberAnimation { target: flashBox; property: "opacity"; to: 0.15; duration: 160 }
            NumberAnimation { target: flashBox; property: "opacity"; to: 1; duration: 160 }
            NumberAnimation { target: flashBox; property: "opacity"; to: 0.15; duration: 160 }
            NumberAnimation { target: flashBox; property: "opacity"; to: 1; duration: 160 }
            ScriptAction { script: { flashBox.held = true; if (seenHover.hovered) flashBox.seen() } }
        }
        NumberAnimation { id: fadeOut; target: flashBox; property: "opacity"; to: 0; duration: 600; easing.type: Easing.InOutCubic }
        function seen() {
            held = false
            fadeOut.restart()
            if (typeof settingsPage !== "undefined" && settingsPage.flashSeen) settingsPage.flashSeen()
        }
        // the mouse over the setting (after the blinking): the mark fades
        HoverHandler { id: seenHover; enabled: flashBox.held; onHoveredChanged: if (hovered && flashBox.held) flashBox.seen() }
    }

    Loader {
        id: ld
        width: n.width
        sourceComponent: n.t === "label" ? cLabel : n.t === "button" ? cButton : n.t === "check" ? cCheck
                       : n.t === "combo" ? cCombo : n.t === "spin" ? cSpin : n.t === "edit" ? cEdit
                       : n.t === "row" ? (n.nv.wrap === true ? cFlow : cRow) : n.t === "col" ? cCol : n.t === "form" ? cForm
                       : n.t === "grid" ? cGrid : n.t === "group" ? cGroup : n.t === "line" ? cLine
                       : n.t === "stretch" ? cStretch : n.t === "list" ? cList : n.t === "textarea" ? cTextArea
                       : n.t === "slider" ? cSlider : n.t === "progress" ? cProgress
                       : n.t === "image" ? cImage : n.t === "frames" ? cFrames : n.t === "tabs" ? cTabs : n.t === "chart" ? cChart
                       : n.t === "camera" ? cCamera : n.t === "live" ? cLive : n.t === "table" ? cTable : n.t === "pixel" ? cPixel
                       : n.t === "datetime" ? cDateTime : n.t === "tags" ? cTags : n.t === "space" ? cSpace : n.t === "cards" ? cCards
                       : n.t === "swatch" ? cSwatch : n.t === "scroll" ? cScroll : n.t === "picker" ? cPicker : n.t === "checklist" ? cCheckList : n.t === "game" ? cGame : n.t === "fortune" ? cFortune : n.t === "tag" ? cTag : n.t === "orbit" ? cOrbit : n.t === "consent" ? cConsent : n.t === "code" ? cCode : null
    }

    Component {
        id: cLabel
        Text {
            // links in the text colour, only underlined (greyscale – no blue); RichText ignores linkColor
            text: n.nv.rich ? (n.nv.html || "").replace(/<a /g, "<a style='color:" + color + "' ") : (n.nv.html || "")
            textFormat: n.nv.rich ? Text.RichText : Text.PlainText
            wrapMode: n.nv.wrap ? Text.Wrap : Text.NoWrap
            elide: n.nv.wrap || n.nv.fixed ? Text.ElideNone : Text.ElideRight
            // "gray" = muted, "" = normal; one step brighter (Friends & privacy, Oliver 08.12.2026): "soft", "bright"
            color: n.nv.color === "gray" ? T.muted : n.nv.color === "soft" ? T.text2 : n.nv.color === "bright" ? T.text
                   : n.nv.color ? n.nv.color : T.text2
            font.family: n.nv.font || T.font; font.pixelSize: n.nv.px || (n.nv.big ? 16 : 13); font.bold: n.nv.bold === true
            // only web and mail links – never file:, search-ms: & co. from a friend's or a file's text (review 08.11.)
            onLinkActivated: function (link) {
                if (/^(https:|mailto:)/i.test(link)) Qt.openUrlExternally(link)
                else if (/^bc:/i.test(link) && n.nv.id !== undefined) n.mirror.act(n.nv.id, link)   // in-app (qform label link=)
            }
            // Text with a set width works out its own height only when first asked – and reports the change during
            // that very query (binding loop in n.implicitHeight). Ask once here, before n reads it.
            Component.onCompleted: implicitHeight
        }
    }
    Component {
        id: cButton
        Btn {
            text: n.nv.text || ""
            glyph: n.nv.glyph || ""
            compact: true
            height: n.nv.h || 30
            enabled: n.nv.enabled !== false
            danger: n.nv.danger === true
            alertInk: n.nv.alert ? n.nv.alert : "transparent"   // e.g. "Delete Bent°Corner": red text
            active: n.nv.active === true || !!(n.nv.checkable && n.nv.checked)
            primary: n.nv.primary === true
            checkable: n.nv.checkable === true
            led: n.nv.checkable === true || n.nv.led === true   // a choice row (seg): the dot like the top bar's tabs
            ledAlways: n.nv.checkable === true   // choice with a little lamp: off grey, on white
            // a choice not taken: dimmed, almost normal on hover; "hover": only while the mouse is over its row (the ✕)
            opacity: n.nv.hover === true && !n.rowHover && !activeFocus ? 0 : n.nv.dim === true ? 0.45 + 0.4 * h : 1
            tip: n.nv.tip || ""
            onClicked: n.mirror.act(n.nv.id, null)
            // blink (Account: „New code“ after a removal, Oliver 08.12.): the frame pulses softly – nothing moves
            Rectangle {
                visible: n.nv.blink === true
                anchors.fill: parent; anchors.margins: -3; radius: 9; color: "transparent"
                border.width: 2; border.color: T.text
                SequentialAnimation on opacity {
                    running: n.nv.blink === true && shell.animate; loops: Animation.Infinite
                    NumberAnimation { from: 0.15; to: 0.95; duration: 650; easing.type: Easing.InOutSine }
                    NumberAnimation { from: 0.95; to: 0.15; duration: 650; easing.type: Easing.InOutSine }
                }
                opacity: 0.8
            }
        }
    }
    Component {   // code: the account's code – big, spaced, framed; blurred until tapped (Oliver 08.12.), the tap stays here
        id: cCode
        Rectangle {
            id: cc
            readonly property bool open: !n.nv.blurred
            implicitWidth: codeT.implicitWidth + 36; implicitHeight: 48
            radius: 10; color: T.surface; border.width: 1; border.color: T.line2
            Text { id: codeT; anchors.centerIn: parent; text: n.nv.text || ""; color: T.text
                   font.family: "Consolas"; font.pixelSize: 22; font.bold: true; font.letterSpacing: 2
                   layer.enabled: !cc.open
                   layer.effect: MultiEffect { blurEnabled: true; blurMax: 32; blur: 1.0 } }
            Text { visible: !cc.open && text !== ""; anchors.centerIn: parent; text: n.nv.hint || ""; color: T.text2
                   font.family: T.font; font.pixelSize: 13; font.bold: true }
            // no click on the field (Oliver 10.12.): a tap here broke the binding of open, so [Show]/[Hide] beside it
            // stopped working – only the keys switch it
        }
    }
    Component {   // tag: outlined, transparent (condition, finish …) – click cycles through
        id: cTag
        Rectangle {
            readonly property bool fold: /[^ ] [▾▴]$/.test(n.nv.text || "")   // a fold: the arrow bigger (lead 05.12.)
            implicitWidth: tagT.implicitWidth + (fold ? tagA.implicitWidth + 4 : 0) + (n.nv.plain ? 4 : 16); implicitHeight: 24
            radius: 6; color: "transparent"
            border.width: n.nv.plain ? 0 : 1.2   // plain: text only (finish), outlined = condition
            border.color: tagH.hovered && n.nv.click ? T.text : (n.nv.on === false ? T.line2 : T.text2)
            Behavior on border.color { ColorAnimation { duration: 140 } }
            Text { id: tagT; anchors.centerIn: parent; anchors.horizontalCenterOffset: parent.fold ? -(tagA.implicitWidth + 4) / 2 : 0
                   text: parent.fold ? (n.nv.text || "").slice(0, -2) : n.nv.text || ""
                   color: tagH.hovered && n.nv.click ? T.text : (n.nv.on === false ? T.dim : T.text2)
                   font.family: T.font; font.pixelSize: n.nv.plain ? 13 : 12; font.bold: !n.nv.plain
                   font.underline: n.nv.plain === true && tagH.hovered && n.nv.click === true }
            Text { id: tagA; visible: parent.fold; anchors.left: tagT.right; anchors.leftMargin: 4
                   anchors.verticalCenter: tagT.verticalCenter; anchors.verticalCenterOffset: 1
                   text: parent.fold ? (n.nv.text || "").slice(-1) : ""; color: tagT.color; font.family: T.font
                   font.pixelSize: Math.round(tagT.font.pixelSize * 1.45); font.bold: true }
            HoverHandler { id: tagH; cursorShape: n.nv.click ? Qt.PointingHandCursor : Qt.ArrowCursor
                           onHoveredChanged: if (hovered && n.nv.tip) { var p = parent.mapToItem(null, parent.width / 2, parent.height + 2); shell.tip(n.nv.tip, p.x, p.y) }
                                             else shell.tip("", 0, 0) }
            TapHandler { enabled: n.nv.click === true; onTapped: n.mirror.act(n.nv.id, null) }
        }
    }
    Component {   // Oliver/legal 16.11.: the 13+/terms consent as its own framed line (Oliver 16.11.)
        id: cConsent
        Rectangle {
            id: cs
            width: n.width
            readonly property bool on: n.nv.checked === true
            readonly property bool flash: n.nv.flash === true
            implicitHeight: cw.implicitHeight + 36
            radius: 12
            color: Qt.darker(T.surface, cs.flash ? 0.82 : 1.12)
            border.width: cs.flash || cs.activeFocus ? 2 : 1; border.color: cs.flash ? T.hi : (cs.activeFocus ? T.text2 : T.line2)
            Column {
                id: cw
                x: 18; y: 18; spacing: 14; width: parent.width - 36
                Text {   // Orbit-Wahl B (legal 30.11.): the sentence the switch answers, over the whole frame
                    visible: !!n.nv.lead; width: parent.width; wrapMode: Text.Wrap; text: n.nv.lead || ""
                    color: T.text; font.family: T.font; font.pixelSize: 15
                }
            Row {
                id: cc
                spacing: 16; width: parent.width
                CheckBox {   // the app's own switch, as everywhere (Oliver 16.11.: not bigger, not redrawn)
                    id: slot
                    text: ""; checked: cs.on; interactive: false   // the whole line is the click area
                    y: 2
                }
                Column {
                    width: cc.width - slot.width - cc.spacing; spacing: 6
                    Text { width: parent.width; wrapMode: Text.Wrap; text: n.nv.text || ""; color: T.text
                           font.family: T.font; font.pixelSize: 16; font.bold: true }
                    Text { visible: !!n.nv.head; width: parent.width; wrapMode: Text.Wrap; textFormat: Text.RichText
                           text: (n.nv.head || "").replace(/<a /g, "<a style='color:" + T.text + "' ")
                           color: T.text2; font.family: T.font; font.pixelSize: 13 }
                    Text { visible: !!n.nv.note; width: parent.width; wrapMode: Text.Wrap; text: n.nv.note || ""
                           color: T.muted; font.family: T.font; font.pixelSize: 12 }
                }
            }
            }
            TapHandler { onTapped: n.mirror.act(n.nv.id, !cs.on) }
            HoverHandler { cursorShape: Qt.PointingHandCursor }
            activeFocusOnTab: true   // by keyboard too: Tab to the line, Space/Enter switches it
            Keys.onSpacePressed: n.mirror.act(n.nv.id, !cs.on)
            Keys.onReturnPressed: n.mirror.act(n.nv.id, !cs.on)
        }
    }
    Component {
        id: cCheck
        CheckBox {
            text: n.nv.text || ""
            checked: n.nv.checked === true
            enabled: n.nv.enabled !== false
            tip: n.nv.tip || ""
            onToggled: function (on) { n.mirror.act(n.nv.id, on) }
        }
    }
    Component {
        id: cCombo
        DropList {
            height: 32
            implicitHeight: n.nv.h || 36   // h: a form with one line spacing (the log's details, 05.12.)
            minWidth: 90
            arrow: n.nv.arrow !== false   // no „▾“ where it is plain (the log's details, 05.12.)
            items: { var out = []; var it = n.nv.items || []; for (var i = 0; i < it.length; i++) out.push({key: "" + i, text: it[i]}); return out }
            current: "" + n.nv.index
            enabled: n.nv.enabled !== false
            onPicked: function (k) { n.mirror.act(n.nv.id, parseInt(k)) }
        }
    }
    Component {
        id: cSpin
        SpinField {
            width: 120
            value: n.nv.value || 0; from: n.nv.min || 0; to: n.nv.max !== undefined ? n.nv.max : 100; step: n.nv.step || 1
            decimals: n.nv.decimals || 0; suffix: n.nv.suffix || ""; prefix: n.nv.prefix || ""
            enabled: n.nv.enabled !== false
            onCommitted: function (v) { n.mirror.act(n.nv.id, v) }
        }
    }
    Component {
        id: cEdit
        SearchField {
            height: 32
            implicitHeight: n.nv.h || 36   // h: a form with one line spacing (the log's details, 05.12.)
            text: n.nv.text || ""
            placeholder: n.nv.placeholder || ""
            clearable: false
            secret: n.nv.secret === true
            revealable: n.nv.reveal === true
            showText: n.nv.show_text || "Show"
            hideText: n.nv.hide_text || "Hide"
            enabled: n.nv.enabled !== false
            keyHook: n.nv.nopaste ? function (ev) { return ev.matches(StandardKey.Paste) } : null   // swallowed: no paste
            onEdited: function (t) { n.mirror.act(n.nv.id, ["live", t]) }   // typed text stays (values keep updating)
            onAccepted: n.mirror.act(n.nv.id, n.nv.enter === true ? ["enter", text] : text)   // enter: Enter sends
            onActiveFocusChanged: if (!activeFocus) n.mirror.act(n.nv.id, text)
            Component.onCompleted: if (n.nv.focus) focusAll()
        }
    }
    Component {
        id: cRow
        Item {
            implicitHeight: row.implicitHeight
            HoverHandler { id: rowHov }
            Row {
                id: row
                x: 0
                width: parent.width - x
                spacing: Math.max(6, n.nv.spacing || 8)
                readonly property var kids: n.node.items || []
                // tall elements (columns, groups, tables …) align to the top, otherwise centred (text next to field)
                readonly property bool alignTop: {
                    var tall = ["col", "form", "group", "grid", "table", "list", "textarea", "camera", "chart", "cards", "pixel", "scroll", "picker", "checklist", "game"]
                    for (var i = 0; i < kids.length; i++) if (kids[i] && tall.indexOf(kids[i].t) >= 0) return true
                    return false
                }
                // width: fixed elements take their width, texts and spacers share the rest
                readonly property real fixedW: {
                    // over the real children of the row (the list reports new children, their widths report changes) –
                    // via rep.itemAt the binding missed buttons that loaded later: buttons on the right slid out
                    var w = 0, cs = row.children
                    for (var i = 0; i < cs.length; i++) {
                        var c = cs[i]
                        if (c.nd === undefined || row.isFlex(c.nd) || row.isWrap(c.nd)) continue
                        w += c.width
                    }
                    return w + spacing * Math.max(0, kids.length - 1)
                }
                // a choice row that wraps (lead 07.11.): its natural width, at most what the fixed elements leave
                // (40 px kept per text/field beside it) – the flexible ones share what remains after it
                function isWrap(k) { if (!k || k.t !== "row") return false; try { var v = n.mirror.val(k.k); return !!v && v.wrap === true } catch (e) { return false } }
                readonly property real keep: {
                    var c = 0; for (var i = 0; i < kids.length; i++) { var t = kids[i] ? kids[i].t : ""; if (isFlex(kids[i]) && t !== "stretch") c++ }
                    return 40 * c
                }
                function wrapW(c) { return Math.max(0, Math.min(c && c.item ? c.item.implicitWidth : 0, row.width - row.fixedW - row.keep)) }
                readonly property real wrapSum: {
                    var w = 0, cs = row.children
                    for (var i = 0; i < cs.length; i++) if (cs[i].nd !== undefined && row.isWrap(cs[i].nd)) w += row.wrapW(cs[i])
                    return w
                }
                function isFlex(k) {
                    var t = k ? k.t : ""
                    if (t === "row" && isWrap(k)) return false   // a wrapping choice row: its own width (wrapW)
                    if (t === "label") { try { if (n.mirror.val(k.k).fixed) return false } catch (e) {} }
                    return t === "label" || t === "stretch" || t === "slider" || t === "line" || t === "row" || t === "col" || t === "list" || t === "textarea"
                        || t === "progress" || t === "form" || t === "grid" || t === "group" || t === "chart" || t === "camera"
                        || t === "table" || t === "datetime" || t === "tags" || t === "cards" || t === "picker" || t === "checklist" || t === "orbit"
                        || (t === "edit")
                }
                function weight(k) { try { var v = n.mirror.val(k.k); return v && v.w ? v.w : 1 } catch (e) { return 1 } }
                readonly property real flex: {
                    var c = 0; for (var i = 0; i < kids.length; i++) if (isFlex(kids[i])) c += weight(kids[i])
                    return Math.max(1, c)
                }
                Repeater {
                    id: rep
                    model: row.kids
                    delegate: Child {
                        id: rc
                        required property var modelData
                        nd: modelData
                        rowHover: rowHov.hovered
                        flexW: row.isWrap(modelData) ? row.wrapW(rc)
                               : row.isFlex(modelData) ? Math.max(0, (row.width - row.fixedW - row.wrapSum) / row.flex * row.weight(modelData)) : -1
                        anchors.verticalCenter: parent && !row.alignTop ? parent.verticalCenter : undefined
                    }
                }
            }
        }
    }
    Component {
        id: cCol
        Column {
            x: 0
            width: n.width - x
            spacing: Math.max(4, n.nv.spacing || 6)
            Repeater {
                model: n.node.items || []
                delegate: Child { required property var modelData; nd: modelData; flexW: parent ? parent.width : 0 }
            }
        }
    }
    Component {   // fixed height, content scrolls
        id: cScroll
        Flickable {
            id: sfl
            ScrollHint {}
            width: n.width
            implicitHeight: Math.min(n.nv.h || 300, scol.implicitHeight)
            height: implicitHeight
            contentWidth: width; contentHeight: scol.implicitHeight
            clip: true; boundsBehavior: Flickable.StopAtBounds
            Column {
                id: scol
                width: sfl.width - 12
                spacing: Math.max(4, n.nv.spacing || 6)
                Repeater {
                    model: n.node.items || []
                    delegate: Child { required property var modelData; nd: modelData; flexW: scol.width }
                }
            }
        }
    }
    Component {
        id: cForm
        Column {
            width: n.width
            spacing: 8
            Repeater {
                model: n.node.items || []
                delegate: Item {
                    required property var modelData
                    width: parent.width
                    height: Math.max(n.nv.rowh || 0, lab.implicitHeight, fld.implicitHeight)   // rowh: one line spacing
                    // label narrow, single fields not across the full width – stays together
                    readonly property bool single: ["combo", "spin", "edit", "slider", "datetime"].indexOf((modelData.field || {}).t) >= 0
                    // the date picker grows downwards when open: its label stays beside the key (34 px), not in the middle
                    readonly property bool tall: (modelData.field || {}).t === "datetime"
                    Child { id: lab; nd: modelData.label || {}; flexW: modelData.field ? Math.min(170, parent.width * 0.32) : parent.width
                            y: parent.tall ? Math.max(0, ((n.nv.rowh || 32) - height) / 2) : 0
                            anchors.verticalCenter: parent.tall ? undefined : parent.verticalCenter }
                    Child { id: fld; nd: modelData.field || {}
                            x: modelData.label ? lab.width + 12 : 0
                            // fw: every field one width (one edge on the right too); otherwise single fields 340+
                            flexW: n.nv.fw ? Math.min(n.nv.fw, parent.width - x)
                                   : parent.single ? Math.min(Math.max(340, fld.item ? fld.item.implicitWidth : 0), parent.width - x) : parent.width - x
                            anchors.verticalCenter: parent.verticalCenter }
                }
            }
        }
    }
    Component {
        id: cGrid
        Grid {
            width: n.width
            columns: n.node.cols || 1
            columnSpacing: 12; rowSpacing: 6
            Repeater {
                model: (n.node.cells || []).slice().sort(function (a, b) { return a.r - b.r || a.c - b.c })
                delegate: Child { required property var modelData; nd: modelData.node
                                  flexW: (n.width - 12 * ((n.node.cols || 1) - 1)) / (n.node.cols || 1) }
            }
        }
    }
    Component {
        id: cGroup
        Rectangle {
            width: n.width
            readonly property bool titled: !!n.nv.title || n.nv.id !== undefined
            readonly property bool flat: n.nv.flat === true   // no box: divider + heading
            // the text a fold opened (ui/moretext.py, lead 05.12.): a small frame right under its key – visibly its text
            readonly property bool fold: n.nv.fold === true
            readonly property real pad: flat ? 0 : (fold ? 12 : 20)
            // air (ui.group(air=…), Oliver via lead 09.12.): wider gaps, and a bit more under the title and at the bottom
            readonly property real gap: n.nv.air ? 6 : 0
            // more air inside: 20 px at the sides, equal at top/bottom (previously only 6 px at the bottom)
            implicitHeight: col.implicitHeight + 2 * gap + (flat ? (titled ? 54 : 16) : fold ? 22 : (titled ? 66 : 36))
            radius: fold ? 8 : Math.min(16, T.panelRadius)
            color: flat ? "transparent" : fold ? T.surface2 : Qt.darker(T.surface, 1.0)   // fold: lifted, light in the light look
            border.width: flat ? 0 : 1; border.color: fold ? T.line2 : T.line
            Rectangle { visible: parent.flat; width: parent.width; height: 1; color: T.line }
            Row {
                x: parent.pad; y: parent.flat ? 16 : 16; spacing: 8
                visible: parent.titled
                CheckBox { visible: n.nv.id !== undefined; checked: n.nv.checked === true; text: ""
                           onToggled: function (on) { n.mirror.act(n.nv.id, on) } }
                Text { text: n.nv.title || ""; color: T.text2; font.family: T.font; font.pixelSize: 16; font.bold: true }
                Lamp { visible: n.nv.lamp === true; anchors.verticalCenter: parent.verticalCenter }
            }
            Column {
                id: col
                x: parent.pad; y: parent.gap + (parent.titled ? (parent.flat ? 46 : 48) : (parent.flat ? 14 : parent.fold ? 11 : 18))
                // textw: the lines never across the full width (Oliver via lead 09.12.)
                width: Math.min(parent.width - 2 * parent.pad, n.nv.textw || 100000)
                spacing: n.nv.air || 8
                Repeater {
                    model: n.node.items || []
                    delegate: Child { required property var modelData; nd: modelData; flexW: parent ? parent.width : 0 }
                }
            }
        }
    }
    // child element: via a Loader (QML does not allow an element that directly contains itself)
    Component {   // a row that wraps when too narrow (choice rows – lead 07.11.): buttons in their own width
        id: cFlow
        Item {
            width: n.width
            implicitHeight: fl.implicitHeight
            // natural width: all buttons in one line (the parent row gives at most what is left)
            implicitWidth: {
                var w = 0, k = 0, cs = fl.children
                for (var i = 0; i < cs.length; i++) if (cs[i].nd !== undefined) { w += cs[i].width; k++ }
                return w + fl.spacing * Math.max(0, k - 1)
            }
            Flow {
                id: fl
                width: parent.width
                spacing: Math.max(6, n.nv.spacing || 6)
                Repeater {
                    model: n.node.items || []
                    delegate: Child { required property var modelData; nd: modelData }
                }
            }
        }
    }
    component Child: Loader {
        id: ch
        property var nd: ({})
        property real flexW: -1
        property bool rowHover: false
        // a width limit (ui.label/col maxw – lead 05.12.: text lines no wider than the switch rows)
        readonly property real maxw: { try { var v = n.mirror.val(nd.k); return v && v.maxw > 0 ? v.maxw : 0 } catch (e) { return 0 } }
        width: flexW >= 0 ? (maxw > 0 ? Math.min(flexW, maxw) : flexW) : (item ? item.implicitWidth : 0)
        height: item ? item.implicitHeight : 0
        Component.onCompleted: setSource(Qt.resolvedUrl("MirrorNode.qml"), {node: ch.nd, mirror: n.mirror, hub: n.hub})
        onNdChanged: if (item) item.node = nd
        onLoaded: {
            item.width = Qt.binding(function () { return ch.width })
            item.rowHover = Qt.binding(function () { return ch.rowHover })
        }
    }
    Component {
        id: cList
        Rectangle {
            implicitHeight: Math.min(n.nv.h || 200, lv.contentHeight + 10)
            radius: 10; color: Qt.darker(T.surface, 1.15); border.width: 1; border.color: T.line
            ListView {
                ScrollHint {}
                id: lv
                anchors.fill: parent; anchors.margins: 5
                clip: true; boundsBehavior: Flickable.StopAtBounds
                model: n.nv.items || []
                delegate: Rectangle {
                    required property var modelData
                    width: lv.width; height: 32; radius: 7
                    color: modelData.sel ? T.accent_deep : (lh.hovered && modelData.enabled ? T.button : "transparent")
                    Row {
                        x: 8; anchors.verticalCenter: parent.verticalCenter; spacing: 8
                        // display only – the whole row toggles the checkmark (else checkmark and row both fired)
                        CheckBox { visible: modelData.checkable; checked: modelData.checked; text: ""; interactive: false }
                        Text { text: modelData.text; color: modelData.enabled ? T.text : T.dim; font.family: T.font
                               font.pixelSize: 13; anchors.verticalCenter: parent.verticalCenter }
                    }
                    HoverHandler { id: lh; cursorShape: modelData.enabled ? Qt.PointingHandCursor : Qt.ArrowCursor }
                    TapHandler {
                        gesturePolicy: TapHandler.ReleaseWithinBounds
                        enabled: modelData.enabled
                        onTapped: n.mirror.act(n.nv.id, modelData.checkable ? ["check", modelData.row, !modelData.checked]
                                                                            : ["click", modelData.row])
                        onDoubleTapped: n.mirror.act(n.nv.id, ["double", modelData.row])
                    }
                }
            }
        }
    }
    Component {
        id: cTextArea
        Rectangle {
            implicitHeight: n.nv.h || 120
            radius: 10; color: Qt.darker(T.surface, 1.15); border.width: 1; border.color: ta.activeFocus ? T.line2 : T.line
            Flickable {
                id: taF
                ScrollHint {}
                anchors.fill: parent; anchors.margins: 8
                contentHeight: ta.height; clip: true
                TextEdit {
                    id: ta
                    width: parent.width
                    height: Math.max(implicitHeight, taF.height)   // whole area clickable, not just the first line
                    text: n.nv.text || ""
                    readOnly: n.nv.readOnly === true
                    wrapMode: TextEdit.Wrap
                    color: T.text; selectionColor: T.line2; font.family: T.font; font.pixelSize: 13
                    selectByMouse: true
                    activeFocusOnTab: !readOnly
                    // Tab moves on (as in the single-line fields) instead of typing a tab character
                    Keys.onTabPressed: function (e) { var x = ta.nextItemInFocusChain(true); if (x) x.forceActiveFocus(Qt.TabFocusReason) }
                    Keys.onBacktabPressed: function (e) { var x = ta.nextItemInFocusChain(false); if (x) x.forceActiveFocus(Qt.BacktabFocusReason) }
                    onTextChanged: if (activeFocus && !readOnly) n.mirror.act(n.nv.id, ["live", text])
                    onActiveFocusChanged: if (!activeFocus && !readOnly) n.mirror.act(n.nv.id, text)
                }
                Text { visible: ta.text === ""; text: n.nv.placeholder || ""; color: T.dim; font.family: T.font
                       font.pixelSize: 13; width: parent.width; wrapMode: Text.Wrap }
            }
        }
    }
    Component {
        id: cSlider
        StepSlider {
            implicitWidth: 220
            from: n.nv.min || 0; to: n.nv.max || 0; value: n.nv.value || 0; showNumber: ((n.nv.max || 0) - (n.nv.min || 0)) <= 20
            onMoved: function (v) { n.mirror.act(n.nv.id, v) }
        }
    }
    Component {
        id: cProgress
        Item {
            implicitHeight: 22
            Rectangle { anchors.verticalCenter: parent.verticalCenter; width: parent.width; height: 8; radius: 4; color: T.button
                Rectangle { height: parent.height; radius: 4; color: T.accent
                            width: parent.width * Math.max(0, Math.min(1, (n.nv.value - n.nv.min) / Math.max(1, n.nv.max - n.nv.min))) } }
        }
    }
    Component {
        id: cChart
        ChartView {
            implicitHeight: n.nv.h || 200
            spec: n.nv.spec || ({})
            onActed: function (v) { n.mirror.act(n.nv.id, v) }
        }
    }
    Component {
        id: cCamera
        LiveView {
            implicitHeight: n.nv.h || (n.nv.lv === "overlay" && overlayView ? width / overlayView.aspect
                                                                             : Math.max(260, Math.min(560, width * 9 / 16)))
            lv: n.nv.lv === "preview" ? previewView : (n.nv.lv === "overlay" ? overlayView : null)
        }
    }
    Component {
        id: cLive   // a picture that reloads itself (ui.live – the webcam preview, no form rebuild per frame)
        // a fixed box around the picture: the node takes ITS implicit size – an Image reports the delivered frame's
        // size (the camera's 640×480, the provider ignores sourceSize), which left ~240 px empty below (performance)
        Item {
            implicitWidth: n.nv.w || 320; implicitHeight: n.nv.h || 240
            width: implicitWidth; height: implicitHeight
            Image {
                id: live
                property int k: 0
                anchors.fill: parent
                sourceSize.width: width; sourceSize.height: height
                fillMode: Image.PreserveAspectFit
                cache: false; asynchronous: true; retainWhileLoading: true
                source: "image://cards/" + (n.nv.key || "") + "?" + k
                Timer { interval: n.nv.ms || 125; repeat: true; running: live.visible; onTriggered: live.k++ }
            }
        }
    }
    Component {
        id: cTable
        DataTable {
            implicitHeight: n.nv.h || 220
            cols: n.nv.cols || []
            rows: n.nv.rows || []
            sel: n.nv.sel !== undefined ? n.nv.sel : -1
            empty: n.nv.empty || ""
            onClicked: function (r) { n.mirror.act(n.nv.id, ["click", r]) }
            onDoubleClicked: function (r) { n.mirror.act(n.nv.id, ["double", r]) }
        }
    }
    Component {
        id: cFortune   // Fortune Card (FortuneCard.qml), anchored right – the slip unrolls to the left
        Item {
            implicitHeight: fc.implicitHeight; implicitWidth: fc.implicitWidth
            FortuneCard { id: fc; anchors.right: parent.right; quote: n.nv.quote || "Pack it, rip it, hit it!" }
        }
    }
    Component {
        id: cGame   // the mini game (scalper.py, its name = TITLE there) – at most 480 wide, centred
        Item {
            implicitHeight: gameStrip.height + (gameStrip.visible ? 8 : 0) + game.height
            // the "Done" strip above the field (lead 13.11.: as in the web, score and lives stay visible)
            GameStrip { id: gameStrip; game: game; width: game.width; anchors.horizontalCenter: parent.horizontalCenter }
            ScalperGame {
                id: game
                // fit (setup 0.9.8, lead 13.11.): the px the rest of the page needs – the field then never makes the
                // page scroll (1280×720): height ≤ window height − fit (− the strip while it shows), width = 3/4 of it,
                // never below 240
                width: Math.min(480, n.width, n.nv.fit ? Math.max(240, (Window.height - n.nv.fit
                                                                        - (gameStrip.visible ? gameStrip.height + 8 : 0)) * 0.75) : 480)
                y: gameStrip.visible ? gameStrip.height + 8 : 0
                anchors.horizontalCenter: parent.horizontalCenter
                ship: n.nv.ship || ""; sprites: n.nv.sprites || ({}); best: n.nv.best || 0
                title: n.nv.title || ""; canGo: n.nv.go === true; done: n.nv.done === true
                doneText: n.nv.doneText || ""; keepText: n.nv.keepText || ""; goText: n.nv.goText || ""
                onNewBest: function (s) { n.mirror.act(n.nv.id, ["best", s]) }
                onGo: n.mirror.act(n.nv.id, ["go"])
            }
        }
    }
    Component {
        id: cOrbit   // Bent°Corner Orbit (OrbitSlider.qml) – full width of its column
        OrbitSlider {
            width: n.width
            level: n.nv.level === undefined ? 1 : n.nv.level
            compact: n.nv.compact || false
            names: n.nv.names || []; lines: n.nv.lines || []; outs: n.nv.outs || []; points: n.nv.points || [[], [], []]
            terms: n.nv.terms || ""; foots: n.nv.foots || []; footsLong: n.nv.footsLong || []; privacy: n.nv.privacy || ""
            moreText: n.nv.more || "More"; lessText: n.nv.less || "Less"
            leaveNote: n.nv.leave || ""
            confirm: n.nv.confirm === true; leaveAsk: n.nv.leaveAsk || ""; stayText: n.nv.stay || ""; leaveText: n.nv.leaveBtn || ""
            onDecided: function (leave) { n.mirror.act(n.nv.id, [leave ? "leave" : "stay"]) }
            onPicked: function (lv) { n.mirror.act(n.nv.id, [lv]) }
            syncText: (n.nv.sync || {}).text || ""; syncOn: (n.nv.sync || {}).on === true
            syncEnabled: (n.nv.sync || {}).enabled !== false; syncNotes: (n.nv.sync || {}).notes || []; syncMore: (n.nv.sync || {}).more || []
            onSyncToggled: function (on) { n.mirror.act(n.nv.id, ["sync", on]) }
        }
    }
    Component {
        id: cPixel
        PixelEditor {
            back: n.nv.back || ""
            presets: n.nv.presets || []
            onEdited: function (b) { n.mirror.act(n.nv.id, ["set", b]) }
        }
    }
    Component {
        id: cPicker
        PickGrid {
            items: n.nv.items || []
            placeholder: n.nv.placeholder || ""
            tileW: n.nv.tileW || 96
            maxH: n.nv.h || 360
            onToggled: function (id, on) { n.mirror.act(n.nv.id, [id, on]) }
            onSetAll: function (on) { n.mirror.act(n.nv.id, ["*", on]) }
        }
    }
    Component {
        id: cCheckList
        CheckList {
            items: n.nv.items || []
            placeholder: n.nv.placeholder || ""
            maxH: n.nv.h || 420
            onToggled: function (id, on) { n.mirror.act(n.nv.id, [id, on]) }
            onSetAll: function (on) { n.mirror.act(n.nv.id, ["*", on]) }
            onExpand: function (id) { n.mirror.act(n.nv.id, ["open", id]) }
        }
    }
    Component {
        id: cDateTime
        DateTimeField {
            value: n.nv.value || ""
            loc: n.nv.loc || "de_DE"
            onChanged: function (v) { n.mirror.act(n.nv.id, v) }
        }
    }
    Component {
        id: cTags
        TagField {
            tags: n.nv.tags || []
            suggestions: n.nv.suggestions || []
            placeholder: n.nv.placeholder || ""
            onAdded: function (t) { n.mirror.act(n.nv.id, ["add", t]) }
            onRemoved: function (t) { n.mirror.act(n.nv.id, ["remove", t]) }
        }
    }
    Component {
        id: cCards
        CardStrip {
            tileH: n.nv.th || 230
            model: n.nv.items || []
            current: n.nv.cur === undefined ? -1 : n.nv.cur
            onPicked: function (i) { n.mirror.act(n.nv.id, i) }
        }
    }
    Component {
        id: cSwatch
        Rectangle {
            implicitWidth: 48; implicitHeight: 24; radius: 6
            color: n.nv.color || "transparent"
            border.width: 1; border.color: sw.hovered ? T.text : T.line2
            HoverHandler { id: sw; cursorShape: Qt.PointingHandCursor
                           onHoveredChanged: if (hovered && n.nv.tip) shell.tip(n.nv.tip, 0, 0); else shell.tip("", 0, 0) }
            TapHandler { gesturePolicy: TapHandler.ReleaseWithinBounds; onTapped: n.mirror.act(n.nv.id, null) }
        }
    }
    Component {
        id: cImage
        Item {
            implicitWidth: n.nv.w || 0
            implicitHeight: n.width > 0 && (n.nv.w || 0) > n.width ? (n.nv.h || 0) * n.width / n.nv.w : (n.nv.h || 0)
            Image {
                id: imgN
                anchors.fill: parent
                source: n.nv.url || ""
                cache: false
                fillMode: Image.PreserveAspectFit
                horizontalAlignment: Image.AlignLeft
                smooth: true; mipmap: true
                // with link: lift slightly on hover (like a sticker), click opens the browser
                scale: n.nv.link && imgH.hovered ? 1.04 : 1
                transformOrigin: Item.Left
                Behavior on scale { NumberAnimation { duration: 140; easing.type: Easing.OutCubic } }
            }
            HoverHandler { id: imgH; enabled: !!n.nv.link; cursorShape: Qt.PointingHandCursor
                           onHoveredChanged: {
                               if (hovered && n.nv.tip) { var p = parent.mapToItem(null, parent.width / 2, parent.height + 4); shell.tip(n.nv.tip, p.x, p.y) }
                               else shell.tip("", 0, 0)
                           } }
            TapHandler { enabled: !!n.nv.link; onTapped: Qt.openUrlExternally(n.nv.link) }
        }
    }
    Component {
        id: cFrames   // a turning picture (the pairing sphere): <prefix>0 … <prefix>count-1 in a loop
        Item {
            id: frm
            implicitWidth: n.nv.w || 0
            implicitHeight: n.nv.h || 0
            // every frame its own Image, all loaded once; only the current one is visible. Switching ONE Image's source
            // 30 times a second went through the asynchronous provider every time: empty or stuttering on Direct3D
            // (Oliver 06.11.). One sheet for AnimatedSprite is too big for the software renderer's texture limit.
            property int frame: 0
            Repeater {
                model: n.nv.count || 0
                delegate: Image {
                    required property int index
                    anchors.fill: parent
                    source: n.nv.prefix ? "image://cards/" + n.nv.prefix + index : ""
                    cache: true
                    visible: index === frm.frame
                    fillMode: Image.PreserveAspectFit
                    smooth: true
                }
            }
            Timer {   // the frame from the clock: the settings page rebuilds every second – the turn goes on, evenly
                interval: Math.round(1000 / (n.nv.fps || 30)); repeat: true; triggeredOnStart: true
                running: (n.nv.count || 0) > 1 && frm.visible
                onTriggered: frm.frame = Math.floor(Date.now() * (n.nv.fps || 30) / 1000) % n.nv.count
            }
        }
    }
    Component {
        id: cTabs
        Column {
            width: n.width
            spacing: 10
            Row {
                spacing: 6
                Repeater {
                    model: n.nv.tabs || []
                    Btn { required property var modelData
                          required property int index
                          height: 32; width: Math.max(90, implicitWidth); compact: true; text: modelData
                          checkable: true; checked: index === n.nv.index
                          onClicked: n.mirror.act(n.nv.id, index) }
                }
            }
            Repeater {
                model: n.node.items || []
                delegate: Child { required property var modelData; nd: modelData; flexW: n.width }
            }
        }
    }
    Component { id: cLine; Rectangle { width: n.width; implicitHeight: 1; color: T.line } }
    Component { id: cStretch; Item { implicitHeight: 1; implicitWidth: 0 } }
    Component { id: cSpace; Item { implicitHeight: n.nv.h || 8; implicitWidth: 0 } }
}
