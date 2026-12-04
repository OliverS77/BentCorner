// What waits for you with friends – on the Orbit page, view „Friends“, in the box above the friends (FriendRail, mode
// "orbit"). Until 30.11.2026 this was the friends menu at the top right (FriendsMenu.qml); the Orbit icon took its
// place (Oliver 30.11., docs/entscheidungen/orbit-listen.md). Texts word for word as there; nothing new is shared from
// here – „Change“ leads to „Shared by you“, where the switches are.
// pp = qprofile.ProfileBackend.
import QtQuick

Column {
    id: fq
    property var pp
    spacing: 6
    Component.onCompleted: if (pp) pp.refresh()

    component FqLink: Text {   // a quiet link (text, no box)
        signal clicked()
        color: lh.hovered ? T.top : T.text2
        font.family: T.font; font.pixelSize: 12
        HoverHandler { id: lh; cursorShape: Qt.PointingHandCursor }
        TapHandler { onTapped: parent.clicked() }
    }
    component FqHead: Text {
        color: T.dim; font.family: T.font; font.pixelSize: 11; font.bold: true; font.letterSpacing: 1.5; topPadding: 4
    }

    Text { visible: !(fq.pp.me.relay === true); width: fq.width; wrapMode: Text.Wrap; leftPadding: 4
           text: shell.text("Exchange via the server is off"); color: T.dim; font.family: T.font; font.pixelSize: 12 }
    FqLink { leftPadding: 4; text: shell.text("Your ID and profile →"); onClicked: shell.openBack("profile") }

    // ---------- what I share: a lasting line while something goes out (legal 06.11., no pop-up) – „Change“ opens
    // „Shared by you“ (the (c′) question lives there) ----------
    Item {
        id: libLine
        readonly property var ls: fq.pp.libShare
        visible: ls.kind === "on"
        width: fq.width; height: visible ? Math.max(44, libText.implicitHeight + 16) : 0
        Rectangle { anchors.top: parent.top; width: parent.width; height: 1; color: T.line }
        Text { id: libText; x: 4; anchors.verticalCenter: parent.verticalCenter; width: parent.width - libBtn.width - 14
               wrapMode: Text.Wrap; text: libLine.ls.text || ""
               color: T.text2; font.family: T.font; font.pixelSize: 12 }
        Btn { id: libBtn; anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter
              height: 32; compact: true; width: implicitWidth + 16; text: libLine.ls.action || ""
              onClicked: fq.pp.libShareAction() }
    }

    // ---------- a friend has moved: two equal keys, nothing preselected (legal 07.11.) ----------
    Repeater {
        model: fq.pp.moves
        Item {
            required property var modelData
            width: fq.width; height: mvText.implicitHeight + mvKeys.height + 22
            Rectangle { anchors.top: parent.top; width: parent.width; height: 1; color: T.line }
            Text { id: mvText; x: 4; y: 8; width: parent.width - 8; wrapMode: Text.Wrap; text: modelData.text
                   color: T.text; font.family: T.font; font.pixelSize: 12 }
            Row { id: mvKeys; y: mvText.y + mvText.implicitHeight + 6; spacing: 6; height: 30
                  Btn { height: 30; compact: true; width: (fq.width - 6) / 2; text: shell.text("Accept")
                        objectName: "move-accept"; onClicked: fq.pp.moveAnswer(modelData.code, true) }
                  Btn { height: 30; compact: true; width: (fq.width - 6) / 2; text: shell.text("Decline")
                        objectName: "move-decline"; onClicked: fq.pp.moveAnswer(modelData.code, false) } }
        }
    }
    Text { visible: fq.pp.moveNote !== ""; width: fq.width; wrapMode: Text.Wrap; leftPadding: 4
           text: fq.pp.moveNote; color: T.muted; font.family: T.font; font.pixelSize: 12 }

    // ---------- received requests ----------
    Repeater {
        model: fq.pp.requests
        Item {
            required property var modelData
            visible: modelData.dir === "in"
            width: fq.width; height: visible ? 46 : 0
            Rectangle { anchors.top: parent.top; width: parent.width; height: 1; color: T.line }
            Column { x: 4; anchors.verticalCenter: parent.verticalCenter
                     Text { text: modelData.name; color: T.text; font.family: T.font; font.pixelSize: 13; font.bold: true }
                     Text { text: shell.text("wants to be your friend"); color: T.muted; font.family: T.font; font.pixelSize: 11 } }
            Row { anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter; spacing: 4
                  Btn { height: 28; compact: true; width: implicitWidth + 16; primary: true; text: shell.text("Accept")
                        onClicked: fq.pp.answer(modelData.code, 1) }
                  Btn { height: 28; width: 30; compact: true; text: "✕"; tip: shell.text("Decline")
                        onClicked: fq.pp.answer(modelData.code, 0) } }
        }
    }

    // ---------- sent requests (only while there are any) ----------
    FqHead {
        visible: { for (var i = 0; i < fq.pp.requests.length; i++) if (fq.pp.requests[i].dir === "out") return true; return false }
        leftPadding: 4
        text: shell.text("SENT REQUESTS")
    }
    Repeater {
        model: fq.pp.requests
        Rectangle {
            required property var modelData
            visible: modelData.dir === "out"
            width: fq.width; height: visible ? 46 : 0; radius: 9; color: "transparent"
            opacity: 0.5
            Rectangle { x: 6; anchors.verticalCenter: parent.verticalCenter; height: 38; width: 38 * 63 / 88; radius: 3
                        color: Qt.darker(T.surface, 1.2); border.width: 1; border.color: T.line2 }   // placeholder
            Column { x: 42; anchors.verticalCenter: parent.verticalCenter; width: parent.width - 90
                     Text { width: parent.width; elide: Text.ElideRight; text: modelData.name
                            color: T.text; font.family: T.font; font.pixelSize: 13; font.bold: true }
                     Text { text: shell.text("waiting for an answer"); color: T.muted; font.family: T.font; font.pixelSize: 11 } }
            Btn { anchors.right: parent.right; anchors.rightMargin: 4; anchors.verticalCenter: parent.verticalCenter
                  width: 30; height: 26; compact: true; text: "✕"; tip: shell.text("Withdraw request")
                  onClicked: fq.pp.retract(modelData.code) }
        }
    }
}
