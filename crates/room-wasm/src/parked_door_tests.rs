//! Parked ships through the door, as a place's room names its players to the sea and is told the ships lying at its
//! island, and as each room sends them: the sea to players within sight, the island's room to everyone, the ship's own
//! player too. server/parked.test.ts runs the same through the WebAssembly and pins the same answer.

use super::{land_named, land_parked, sea_ashore};
use crate::{
    TAKEN, gear_door, input, isle_door, open_sea, plate_door, room_join, room_leave, room_tick, snapshot_door,
};
use protocol::wire::overlook::wire as messages;
use room::PlayerId;

/// A sea round one square continent 100 km a side, its north-west corner 100 km from the frame's.
const SQUARE_SEA: &str = r#"{ "continents": [{ "id": "continent-2", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;

/// The sea's answer to the word naming Ann ashore on the square, pinned: the WebAssembly answers the same
/// (server/parked.test.ts). It has taken no traffic ship off its route.
pub const ANSWER: &str = r#"{"ships":[{"account":"ann","number":1,"x":98000.0,"y":150000.0,"heading":0.0,"hull":0,"dress":[0,10,18,30,43],"name":[255,255],"emblem":0}],"taken":[]}"#;
/// The sea's answer telling of no ship parked there and none taken.
const NONE: &str = r#"{"ships":[],"taken":[]}"#;

/// The minute the host sets as the sea starts ticking, and its first second.
const MINUTE: u32 = 29_000_000;
const NOW: u64 = 29_000_000 * 60;

/// A player who joins the sea and comes to rest at `at`, of `account` if one is given.
fn at_rest(account: Option<&str>, at: [f64; 2]) -> PlayerId {
    let player = room_join();
    if let Some(account) = account {
        assert!(gear_door::own(player, account.as_bytes()));
    }
    assert_eq!(input(player, &protocol::course_bytes(&[at], 10)), TAKEN);
    player
}

/// A sea opened at `MINUTE` that Ann left, her ship at rest 2 km off the square's coast, and a player near it.
fn ann_left() -> (PlayerId, PlayerId) {
    assert!(open_sea(SQUARE_SEA.as_bytes(), 66));
    assert!(gear_door::set_minute(MINUTE));
    let ann = at_rest(Some("ann"), [98_000.0, 150_000.0]);
    room_tick();
    room_leave(ann);
    let near = at_rest(None, [90_000.0, 150_000.0]);
    room_tick();
    (ann, near)
}

/// Ann as a room names her while her character sails the Sloop as built, unnamed, at level 1: as her ship lies parked.
const ANN: &str = r#"{"account":"ann","hull":0,"dress":[0,10,18,30,43],"name":[255,255],"emblem":0,"level":1}"#;

/// A room on the square's continent naming its players (`named`, each as a room names them) to the sea at the host's
/// `seconds`.
fn word(named: &str, seconds: u64) -> Vec<u8> {
    format!(r#"{{"named":[{named}],"continent":"continent-2","seconds":{seconds}}}"#).into_bytes()
}

/// The ships a snapshot carries, each its number and pace; and the numbers its plates are over.
fn ships_in(bytes: &[u8]) -> (Vec<(PlayerId, u16)>, Vec<PlayerId>, u64) {
    let snapshot = messages::root_as_from_room(bytes).unwrap().snapshot().unwrap();
    let ships =
        snapshot.ships().map_or(Vec::new(), |ships| ships.iter().map(|ship| (ship.player(), ship.pace())).collect());
    let plates = snapshot.plates().map_or(Vec::new(), |plates| plates.iter().map(|plate| plate.player()).collect());
    (ships, plates, snapshot.base())
}

/// The traffic ids a snapshot says the seas have taken off their routes.
fn taken_in(bytes: &[u8]) -> Vec<u64> {
    let snapshot = messages::root_as_from_room(bytes).unwrap().snapshot().unwrap();
    snapshot.taken().map_or(Vec::new(), |taken| taken.iter().collect())
}

#[test]
fn a_ship_left_at_rest_is_told_to_its_islands_room_and_seen_at_sea_within_sight_at_rest_with_its_plate() {
    let (ann, near) = ann_left();
    let far = at_rest(None, [10_000.0, 30_000.0]);
    room_tick();
    assert_eq!(sea_ashore(&word(ANN, NOW)), ANSWER);
    snapshot_door::prepare();
    let (ships, plates, _) = ships_in(&snapshot_door::snapshot_for(near));
    assert_eq!(ships, [(near, 0), (ann, 0)], "within sight, at rest");
    assert!(plates.contains(&ann), "with its plate");
    assert_eq!(ships_in(&snapshot_door::snapshot_for(far)).0, [(far, 0)], "past sight");
    let timeless = format!(r#"{{"named":[{ANN}],"continent":"continent-2"}}"#);
    assert_eq!(sea_ashore(timeless.as_bytes()), "", "a word without the host's time");
    assert_eq!(sea_ashore(b"not a word"), "", "a word that does not read is answered with nothing");
}

#[test]
fn a_word_of_four_dresses_from_a_room_of_the_build_before_is_heard_its_guns_as_built() {
    ann_left();
    let four = ANN.replace("[0,10,18,30,43]", "[0,10,18,30]");
    assert_eq!(sea_ashore(&word(&four, NOW)), ANSWER, "as a word of five, its guns Ship's Iron");
    let three = ANN.replace("[0,10,18,30,43]", "[0,10,18]");
    assert_eq!(sea_ashore(&word(&three, NOW)), "", "three dresses is no word");
}

#[test]
fn a_naming_lapses_after_45_seconds_of_the_hosts_time_though_the_sea_never_ticks_and_at_sea_after_45_of_ticks() {
    let (ann, near) = ann_left();
    assert_eq!(sea_ashore(&word(ANN, NOW)), ANSWER);
    assert_eq!(sea_ashore(&word("", NOW + 45)), ANSWER, "named 45 s ago");
    assert_eq!(sea_ashore(&word("", NOW + 46)), NONE, "lapsed, though the sea has not ticked since");
    let in_sight = || {
        snapshot_door::prepare();
        ships_in(&snapshot_door::snapshot_for(near)).0
    };
    assert_eq!(in_sight(), [(near, 0)], "nor seen at sea");
    let run = format!(r#"{{"named":[{ANN}],"seconds":{}}}"#, NOW + 46);
    assert_eq!(sea_ashore(run.as_bytes()), NONE, "a run at sea lies at no island, and is told of no ship");
    assert_eq!(in_sight(), [(near, 0), (ann, 0)], "yet keeps its players' ships seen wherever they lie");
    for _ in 0..45 * 60 {
        room_tick();
    }
    assert_eq!(in_sight(), [(near, 0), (ann, 0)], "45 s of the sea's ticks since its naming");
    for _ in 0..60 {
        room_tick();
    }
    assert_eq!(in_sight(), [(near, 0)], "named no more, its naming lapsed");
}

#[test]
fn an_islands_room_sends_everyone_every_ship_parked_at_it_their_own_too_whole_and_then_as_it_changes() {
    assert!(!land_parked(NONE.as_bytes()), "no room on land open");
    let word = r#"{"seed":"41","climate":"desert","at":[700000,300000],"guards":0,"levels":null}"#;
    assert!(isle_door::open_island(word.as_bytes()));
    let (ann, bea) = (room_join(), room_join());
    assert!(gear_door::own(ann, b"ann") && gear_door::own(bea, b"bea"));
    let ship = |account: &str, number: u32| {
        format!(
            r#"{{"account":"{account}","number":{number},"x":700100.0,"y":300200.0,"heading":1.5,"hull":1,"dress":[1,2,3,4,44],"name":[5,6],"emblem":7}}"#
        )
    };
    let both = format!(r#"{{"ships":[{},{}],"taken":[]}}"#, ship("ann", 7), ship("bea", 8));
    assert!(land_parked(both.as_bytes()));
    assert!(!land_parked(b"not ships"));
    room_tick();
    let (shown, _, base) = ships_in(&snapshot_door::snapshot(ann));
    assert_eq!((shown, base), (vec![(7, 0), (8, 0)], 0), "the viewer's own ship too, so a page reloaded draws it");
    let seen = |sequence: u32, player: PlayerId| {
        let tick = room_tick_now();
        let bytes = protocol::input_bytes(&room::Input { sequence, seen: tick, ..room::Input::default() });
        assert_eq!(input(player, &bytes), TAKEN);
        room_tick();
        ships_in(&snapshot_door::snapshot(player))
    };
    let (shown, _, base) = seen(1, ann);
    assert!(shown.is_empty() && base > 0, "standing as the base's, left out");
    assert!(land_parked(format!(r#"{{"ships":[{}],"taken":[]}}"#, ship("ann", 7)).as_bytes()));
    let (shown, _, base) = seen(2, ann);
    assert!(shown == [(7, 0)] && base > 0, "changed, sent on the base");
    let (shown, _, base) = ships_in(&snapshot_door::snapshot(bea));
    assert_eq!((shown, base), (vec![(7, 0)], 0), "and to another, Ann's");
    assert!(land_parked(NONE.as_bytes()));
    let (shown, _, base) = seen(3, ann);
    assert_eq!((shown, base), (vec![], 0), "none now: sent whole");
}

#[test]
fn an_islands_room_hears_a_seas_answer_of_four_dresses_from_the_build_before_and_refuses_three() {
    let word = r#"{"seed":"41","climate":"desert","at":[700000,300000],"guards":0,"levels":null}"#;
    assert!(isle_door::open_island(word.as_bytes()));
    let ship = |dress: &str| {
        format!(
            r#"{{"ships":[{{"account":"ann","number":7,"x":700100.0,"y":300200.0,"heading":1.5,"hull":1,"dress":{dress},"name":[5,6],"emblem":7}}],"taken":[]}}"#
        )
    };
    assert!(land_parked(ship("[1,2,3,4]").as_bytes()), "four, its guns as built");
    assert!(!land_parked(ship("[1,2,3]").as_bytes()), "three is no answer");
}

#[test]
fn an_islands_room_sends_everyone_the_traffic_ships_its_seas_have_taken_off_their_routes_in_every_snapshot() {
    let word = r#"{"seed":"41","climate":"desert","at":[700000,300000],"guards":0,"levels":null}"#;
    assert!(isle_door::open_island(word.as_bytes()));
    let (ann, bea) = (room_join(), room_join());
    room_tick();
    assert!(taken_in(&snapshot_door::snapshot(ann)).is_empty(), "none told yet");
    assert!(land_parked(br#"{"ships":[],"taken":[517,2605]}"#));
    room_tick();
    assert_eq!(taken_in(&snapshot_door::snapshot(ann)), [517, 2605]);
    assert_eq!(taken_in(&snapshot_door::snapshot(bea)), [517, 2605], "to everyone");
    let tick = room_tick_now();
    let bytes = protocol::input_bytes(&room::Input { sequence: 1, seen: tick, ..room::Input::default() });
    assert_eq!(input(ann, &bytes), TAKEN);
    room_tick();
    let built = snapshot_door::snapshot(ann);
    assert!(ships_in(&built).2 > 0 && taken_in(&built) == [517, 2605], "whole, on a base too");
    assert!(land_parked(NONE.as_bytes()));
    room_tick();
    assert!(taken_in(&snapshot_door::snapshot(bea)).is_empty(), "let go as the seas let them go");
}

/// The open room's clock.
fn room_tick_now() -> u64 {
    crate::with_open(|opened| match opened {
        crate::Opened::Land { room, .. } => room.clock(),
        _ => 0,
    })
    .unwrap_or(0)
}

#[test]
fn a_ship_whose_player_sails_another_tiers_sea_is_let_go_here_as_that_sea_says() {
    let (_, near) = ann_left();
    let afloat = format!(r#"{{"named":[],"afloat":["ann"],"seconds":{NOW}}}"#);
    assert_eq!(sea_ashore(afloat.as_bytes()), NONE);
    assert_eq!(sea_ashore(&word(ANN, NOW)), NONE, "let go: named again, it is seen no more");
    snapshot_door::prepare();
    assert_eq!(ships_in(&snapshot_door::snapshot_for(near)).0, [(near, 0)]);
}

/// Ann as an island's room names her once her character sails the Brig at a higher level, before the accounts have
/// told it her username or guild tag, pinned: the WebAssembly names her the same (server/parked.test.ts).
pub const REFIT: &str = r#"{"account":"ann","hull":2,"dress":[0,10,18,30,43],"name":[255,255],"emblem":0,"level":9,"username":"","tag":"","title":""}"#;

/// Ann as a room names her once the accounts have told it her username, Ann, and her guild's tag, SD, pinned: the
/// WebAssembly names her the same (server/parked.test.ts).
pub const RENAMED: &str = r#"{"account":"ann","hull":0,"dress":[0,10,18,30,43],"name":[255,255],"emblem":0,"level":1,"username":"Ann","tag":"SD","title":""}"#;

/// The name and the tag on the plate over `player`'s ship in `near`'s snapshot.
fn plate_in(near: PlayerId, player: PlayerId) -> Option<(String, String)> {
    snapshot_door::prepare();
    let snapshot = snapshot_door::snapshot_for(near);
    let snapshot = messages::root_as_from_room(&snapshot).unwrap().snapshot().unwrap();
    let plate = snapshot.plates()?.iter().find(|plate| plate.player() == player)?;
    Some((plate.name().unwrap_or_default().to_owned(), plate.tag().unwrap_or_default().to_owned()))
}

#[test]
fn a_parked_ships_plate_follows_its_players_username_and_guild_tag_once_a_room_has_them() {
    let island = r#"{"seed":"41","climate":"desert","at":[700000,300000],"guards":0,"levels":null}"#;
    assert!(isle_door::open_island(island.as_bytes()));
    let ashore = room_join();
    assert!(gear_door::own(ashore, b"ann"));
    assert!(plate_door::name(ashore, b"Ann") && plate_door::tag(ashore, b"SD"));
    assert_eq!(land_named(ashore), RENAMED, "as the accounts told the room");
    let (ann, near) = ann_left();
    assert_ne!(sea_ashore(&word(ANN, NOW)), "");
    assert_eq!(plate_in(near, ann), Some((String::new(), String::new())), "parked as she sailed, unnamed");
    assert_ne!(sea_ashore(&word(RENAMED, NOW)), "");
    assert_eq!(plate_in(near, ann), Some(("Ann".to_owned(), "SD".to_owned())), "named and tagged as now");
    let left_guild = RENAMED.replace(r#""tag":"SD""#, r#""tag":"""#);
    assert_ne!(sea_ashore(&word(&left_guild, NOW)), "");
    assert_eq!(plate_in(near, ann), Some(("Ann".to_owned(), String::new())), "her guild left, no tag");
    let unlearnt = RENAMED.replace(r#""username":"Ann","tag":"SD""#, r#""username":"","tag":"""#);
    assert_ne!(sea_ashore(&word(&unlearnt, NOW)), "");
    assert_eq!(
        plate_in(near, ann),
        Some(("Ann".to_owned(), String::new())),
        "a room yet to learn them changes neither"
    );
}

#[test]
fn a_parked_ships_looks_and_level_follow_its_players_character_as_a_room_names_them() {
    assert_eq!(land_named(1), "", "no room on land open");
    let island = r#"{"seed":"41","climate":"desert","at":[700000,300000],"guards":0,"levels":null}"#;
    assert!(isle_door::open_island(island.as_bytes()));
    let (ashore, guest) = (room_join(), room_join());
    assert!(gear_door::own(ashore, b"ann"));
    let mut character = gear::Character::starting();
    assert!(character.give_first_ship());
    character.fleet.ships.push(gear::ship::fleet::KeptShip::new(2));
    (character.fleet.sailed, character.xp) = (2, gear::power::xp_for_level(9));
    assert!(gear_door::restore_character(ashore, character.to_json().as_bytes()));
    assert_eq!(land_named(ashore), REFIT, "as her character has it now");
    assert_eq!(land_named(guest), "", "a player of no account is named by none");
    let (ann, near) = ann_left();
    assert_eq!(sea_ashore(&word(ANN, NOW)), ANSWER, "parked as the Sloop");
    let answer = sea_ashore(&word(REFIT, NOW));
    assert!(answer.contains(r#""hull":2"#), "the room told of it as she has it now: {answer}");
    snapshot_door::prepare();
    let snapshot = snapshot_door::snapshot_for(near);
    let snapshot = messages::root_as_from_room(&snapshot).unwrap().snapshot().unwrap();
    let hull = snapshot.ships().unwrap().iter().find(|ship| ship.player() == ann).map(|ship| ship.hull());
    let level = snapshot.plates().unwrap().iter().find(|plate| plate.player() == ann).map(|plate| plate.level());
    assert_eq!((hull, level), (Some(2), Some(character.level())), "seen at sea as she has it now");
}

/// The title on the plate over `player`'s ship in `near`'s snapshot.
fn title_in(near: PlayerId, player: PlayerId) -> Option<String> {
    snapshot_door::prepare();
    let snapshot = snapshot_door::snapshot_for(near);
    let snapshot = messages::root_as_from_room(&snapshot).unwrap().snapshot().unwrap();
    let plate = snapshot.plates()?.iter().find(|plate| plate.player() == player)?;
    Some(plate.title().unwrap_or_default().to_owned())
}

#[test]
fn a_parked_ships_plate_carries_the_title_its_player_wears_as_a_room_names_them() {
    let island = r#"{"seed":"41","climate":"desert","at":[700000,300000],"guards":0,"levels":null}"#;
    assert!(isle_door::open_island(island.as_bytes()));
    let ashore = room_join();
    assert!(gear_door::own(ashore, b"ann"));
    let mut character = gear::Character::starting();
    character.titles.push("saltwarden".to_owned());
    character.title = "saltwarden".to_owned();
    assert!(gear_door::restore_character(ashore, character.to_json().as_bytes()));
    let titled = land_named(ashore);
    assert!(titled.contains(r#""title":"saltwarden""#), "as her character wears it: {titled}");
    let (ann, near) = ann_left();
    assert_ne!(sea_ashore(&word(ANN, NOW)), "");
    assert_eq!(title_in(near, ann).as_deref(), Some(""), "parked as she sailed, none told");
    assert_ne!(sea_ashore(&word(&titled, NOW)), "");
    assert_eq!(title_in(near, ann).as_deref(), Some("saltwarden"), "the title she wears now");
    let off = titled.replace(r#""title":"saltwarden""#, r#""title":"""#);
    assert_ne!(sea_ashore(&word(&off, NOW)), "");
    assert_eq!(title_in(near, ann).as_deref(), Some(""), "taken off, none");
}
