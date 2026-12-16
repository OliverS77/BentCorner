// logic/friends.js – profile like userprofile.ensure, notes, blocked friend files (web F1)
import { test } from "node:test";
import assert from "node:assert/strict";
import * as F from "../logic/friends.js";

test("profile: made once, the ID stays, name cut to 40", () => {
  assert.equal(F.profile(null), null);
  assert.equal(F.profile({ id: "profile", v: { name: "x" } }), null);   // no ID = not created
  const r1 = F.withName(null, "  Oliver  ", () => "a".repeat(32));
  assert.deepEqual(r1, { id: "profile", v: { id: "a".repeat(32), name: "Oliver", back: null } });
  const r2 = F.withName(r1, "x".repeat(50), () => "b".repeat(32));
  assert.equal(r2.v.id, "a".repeat(32));
  assert.equal(r2.v.name.length, 40);
  assert.match(F.withName(null, "y").v.id, /^[0-9a-f]{32}$/);
  assert.equal(F.profile({ id: "profile", v: { id: "c", name: "N", back: "v3;…" } }).back, "v3;…");
});

test("notes: empty removes", () => {
  let r = F.withNote(null, "f1", "trades on Fridays");
  assert.equal(F.note(r, "f1"), "trades on Fridays");
  r = F.withNote(r, "f2", "x");
  r = F.withNote(r, "f1", "   ");
  assert.deepEqual(r.v, { f2: "x" });
  assert.equal(F.note(r, "nope"), "");
});

test("blocked: add once, unblock, junk ignored", () => {
  let r = F.withBlocked(null, "abc", "Max", 1000.7);
  r = F.withBlocked(r, "abc", "Max M", 2000);
  assert.deepEqual(r.v, [{ id: "abc", name: "Max M", t: 2000 }]);
  assert.ok(F.isBlocked(r, "abc"));
  assert.ok(!F.isBlocked(r, ""));
  assert.deepEqual(F.blocked({ v: [null, { id: 5 }, { id: "x", name: "" }] }), [{ id: "x", name: "" }]);
  assert.ok(!F.isBlocked(F.withUnblocked(r, "abc"), "abc"));
});

test("file id and file name", () => {
  assert.equal(F.fileId({ kind: "bentcorner", data: { id: "f00" } }), "f00");
  assert.equal(F.fileId({ kind: "csv", data: [] }), "");
  assert.equal(F.fileName("Oliver"), "Oliver.bentcorner");
  assert.equal(F.fileName('a/b:c*"'), "a_b_c_.bentcorner");
  assert.equal(F.fileName(""), "Bent°Corner.bentcorner");
  assert.equal(F.fileName("..x"), "x.bentcorner");
});

// sorting and folders like qtrade_friends.friendGroups (desktop settings keys)
const fr = (id, name, imported, n, folder = "") => ({ id, name, imported, folder, cards: n ? [["m19", "1", "en", 0, n, "X"]] : [] });
const FR = [fr("a", "max", 30, 2), fr("b", "Anna", 10, 9, "Club"), fr("c", "Ömer", 20, 2), fr("d", "anna", 5, 0, "gone")];

test("sort: name like str.lower(), recent, largest – stable, reversed keeps ties in order", () => {
  const ids = xs => xs.map(d => d.id).join("");
  assert.equal(F.sortOf(null), "name");
  assert.equal(F.sortOf({ v: "cards" }), "cards");
  assert.equal(F.sortOf({ v: "junk" }), "name");
  assert.equal(ids(F.sortFriends(FR, "name")), "bdac");          // anna = anna keeps the file order, Ö after m (code points)
  assert.equal(ids(F.sortFriends(FR, "name", true)), "cabd");    // Python reverse=True: ties stay b before d
  assert.equal(ids(F.sortFriends(FR, "recent")), "acbd");
  assert.equal(ids(F.sortFriends(FR, "cards")), "bacd");
  assert.equal(F.cardCount(fr("x", "x", 0, 3)), 3);
});

test("groups: General first without heading, own folders in order, unknown folder = General, closed ones", () => {
  const g = F.groups(FR, { sort: "name", folders: F.folders({ v: ["Club", "Club", "", "Leer"] }), closed: ["Leer"] });
  assert.deepEqual(g.map(x => [x.folder, x.count, x.open, x.friends.map(d => d.id).join("")]),
                   [["", 3, true, "dac"], ["Club", 1, true, "b"], ["Leer", 0, false, ""]]);
});

test("folders: new, rename, delete, open/close", () => {
  let r = F.withFolder(null, "  Club ");
  assert.deepEqual(r, { id: "friend_folders", v: ["Club"] });
  assert.equal(F.withFolder(r, "Club"), null);
  assert.equal(F.withFolder(r, "   "), null);
  r = F.withFolder(r, "Schule");
  assert.deepEqual(F.withFolderRenamed(r, "Club", "Verein").v, ["Verein", "Schule"]);
  assert.equal(F.withFolderRenamed(r, "Club", "Schule"), null);
  assert.equal(F.withFolderRenamed(r, "Nope", "X"), null);
  assert.deepEqual(F.withoutFolder(r, "Club").v, ["Schule"]);
  let c = F.withToggled(null, "Club");
  assert.deepEqual(c, { id: "friend_folders_closed", v: ["Club"] });
  c = F.withToggled(c, "Club");
  assert.deepEqual(c.v, []);
});

test("acrossGames: every friend once – the open game's file first, their games listed, only-other friends marked", () => {
  const out = F.acrossGames({ pokemon: [{ id: "b", name: "Bo" }, { id: "a", name: "Al (PKM)" }], mtg: [{ id: "a", name: "Al" }] }, "mtg");
  assert.deepEqual(out.map(d => [d.id, d.name, d.home, d.games.join(","), d.other]),
                   [["a", "Al", "mtg", "mtg,pokemon", false], ["b", "Bo", "pokemon", "pokemon", true]]);
  assert.deepEqual(F.acrossGames({}, "mtg"), []);
});

// legal 16.11.2026: the line under the name field says when others see name and card back – with the friend request
// (logic/relay.js sends {name, back, pid} with "friend" and "friend_ok"), not "only once you share something"
test("the profile page's name line matches what the friend request sends (legal's words)", async () => {
  const { readFileSync } = await import("node:fs");
  const read = rel => readFileSync(new URL("../" + rel, import.meta.url), "utf-8");
  const i18n = read("i18n/profile.js"), relay = read("logic/relay.js");
  assert.ok(i18n.includes('pf_name_why: ["A nickname is fine. Others see your name and card back as soon as you send or accept a friend request.",'));
  assert.ok(i18n.includes('"Ein Spitzname genügt. Andere sehen Namen und Kartenrückseite, sobald du eine Freundschaftsanfrage schickst oder annimmst."],'));
  assert.doesNotMatch(i18n, /until you share something yourself|bis du selbst etwas teilst/);
  assert.match(relay, /"friend", await me\(G\)/);
  assert.match(relay, /"friend_ok", await me\(G\)/);
  assert.match(relay, /return \{ name: String\(p\.name \|\| ""\), back: p\.back \?\? null, pid: String\(p\.id \|\| ""\) \};/);
});

// legal 16.11.2026 (2nd answer): Core/Near keep "Nobody sees your profile."; Full gets "More about it ›" with the long
// version – its sync sentence only where the build has the sync (buildflags SYNC); the setup's name step says the short
// line too; the code warning names "one of your own devices", not "your PC"
test("profile lines after legal 16.11.: nickname first, More about it in Full Orbit, the setup's name step, device-neutral code warning", async () => {
  const { readFileSync } = await import("node:fs");
  const read = rel => readFileSync(new URL("../" + rel, import.meta.url), "utf-8");
  const i18n = read("i18n/profile.js"), prof = read("pages/profile.js"), setup = read("pages/setup.js"), dev = read("i18n/devices.js");
  assert.ok(i18n.includes('pf_name_until: ["Until then nobody sees your profile.", "Bis dahin sieht niemand dein Profil."],'));
  assert.ok(i18n.includes("your profile also travels end-to-end encrypted via our server to your own devices."));
  assert.ok(i18n.includes("geht dein Profil außerdem Ende-zu-Ende verschlüsselt über unseren Server an deine eigenen Geräte."));
  assert.ok(i18n.includes('pf_name_privacy: ["More in the privacy policy.", "Mehr dazu in der Datenschutzerklärung."],'));
  assert.doesNotMatch(i18n, /can't read it|nicht lesen/, "no „we can't read it“ in this sentence (legal)");
  assert.ok(prof.includes('import { SYNC } from "../logic/buildflags.js";'));
  assert.ok(prof.includes('(SYNC ? ` ${esc(t("pf_name_sync"))}` : "")'));
  assert.ok(prof.includes('<a href="#/help/privacy">${esc(t("pf_name_privacy"))}</a>'));
  assert.ok(prof.includes(': `<p class="orb-note pf-private">${esc(tr("Nobody sees your profile."))}</p>`'), "Core/Near: the short line, no More about it");
  assert.ok(setup.includes('addTexts({ pf_name_why: profileTexts.pf_name_why });'));
  assert.ok(setup.includes('`<p class="su-note">${esc(t("pf_name_why"))}</p>`'));
  assert.ok(dev.includes("Only enter a code one of your own devices is showing right now – never one someone sends you. This device then gets access"));
  assert.ok(dev.includes("Gib hier nur einen Code ein, den eines deiner eigenen Geräte gerade zeigt – nie einen, den dir jemand schickt. Dieses Gerät bekommt"));
  assert.doesNotMatch(dev, /own PC is showing|dein eigener PC gerade/);
});

// legal 16.11.2026 (lead): the sync is shipped in the web (--live: SYNC on since 0.9.7) – "where your data lives", the
// backup's "why" and Full Orbit's "what leaves the device" name sync and online backup, word for word as legal gave them
test("settings + Orbit name sync and online backup (legal 16.11.): set_where, st_why, Full Orbit's tail like the desktop", async () => {
  const { readFileSync } = await import("node:fs");
  const read = rel => readFileSync(new URL("../" + rel, import.meta.url), "utf-8");
  const set = read("i18n/settings.js"), i18n = read("i18n.js"), os = read("pages/orbitslider.js");
  assert.ok(set.includes("Something from your collection only goes out if you share it in Full Orbit or use device sync or the online backup there."));
  assert.ok(set.includes("Aus deiner Sammlung geht nur etwas raus, wenn du im Ganzen Orbit etwas teilst oder dort den Abgleich deiner Geräte bzw. die Online-Sicherung nutzt."));
  assert.ok(set.includes('"Deine Sammlung liegt in diesem Browser auf diesem Gerät.'));
  assert.ok(i18n.includes('st_why: ["Without device sync and online backup, everything stays on this device. A backup file'));
  assert.ok(i18n.includes('"Ohne Abgleich und Online-Sicherung bleibt alles auf diesem Gerät. Eine Sicherungsdatei bringt es'));
  // legal 08.12. (Koppeln neu): the account instead of the old switch's name
  assert.ok(os.includes("With an account on top: your online backup and the sync between your devices, end-to-end encrypted as well."));
  assert.ok(os.includes("Mit Konto zusätzlich: deine Online-Sicherung und der Abgleich deiner Geräte, ebenfalls Ende-zu-Ende verschlüsselt."));
  assert.ok(os.includes('(lv === "full" && SYNC ? ` ${esc(t("os_full_backup"))}` : "")'));
  assert.ok(read("i18n/account.js").includes('ac_switch: ["Create an account", "Konto anlegen"]'), "the setup's switch makes the account (lead 08.12., = PC)");
});
