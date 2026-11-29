use super::{name, tag};
use crate::{Opened, TAKEN, gear_door, input, open_sea, room_join, room_tick, snapshot_door, with_open};
use protocol::wire::overlook::wire as messages;
use room::PlayerId;

/// The plates `player` is sent in the prepared sea snapshot: each player's number, name and level.
fn plates_at_sea(player: PlayerId) -> Vec<(PlayerId, String, u8)> {
    let bytes = snapshot_door::snapshot_for(player);
    let snapshot = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
    let read =
        |plate: messages::Plate<'_>| (plate.player(), plate.name().unwrap_or_default().to_owned(), plate.level());
    snapshot.plates().map_or(Vec::new(), |plates| plates.iter().map(read).collect())
}

#[test]
fn at_sea_each_player_is_sent_the_plates_of_the_other_ships_in_sight_but_not_their_own() {
    let layout = r#"{ "continents": [{ "id": "continent-2", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    assert!(open_sea(layout.as_bytes(), 66));
    let (one, near, far) = (room_join(), room_join(), room_join());
    for (player, at) in [(one, [50_000.0, 50_000.0]), (near, [50_000.0, 90_000.0]), (far, [300_000.0, 50_000.0])] {
        assert_eq!(input(player, &protocol::course_bytes(&[at], 10)), TAKEN);
    }
    room_tick();
    let mut seasoned = gear::Character::starting();
    assert!(seasoned.give_first_ship());
    seasoned.xp = gear::power::xp_for_level(20);
    for player in [one, far] {
        assert!(gear_door::restore_character(player, seasoned.to_json().as_bytes()));
    }
    // A guest plays unkept: the sea holds no character of theirs.
    gear_door::room_none_kept(near);
    assert!(name(one, b"Wooden_Osprey"));
    assert!(!name(near, b"Two words"), "a name no username could be names no one");
    assert!(name(far, b"Far_Away"));
    room_tick();
    snapshot_door::prepare();
    assert_eq!(plates_at_sea(one), vec![(near, String::new(), 1)], "a guest's plate has no name");
    assert_eq!(plates_at_sea(near), vec![(one, "Wooden_Osprey".to_owned(), 20)]);
    assert_eq!(plates_at_sea(far), vec![], "250 km off, no ship is in sight");
}

/// The tags `player` reads over the other ships in the prepared sea snapshot: each player's number and tag.
fn tags_at_sea(player: PlayerId) -> Vec<(PlayerId, String)> {
    let bytes = snapshot_door::snapshot_for(player);
    let snapshot = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
    let read = |plate: messages::Plate<'_>| (plate.player(), plate.tag().unwrap_or_default().to_owned());
    snapshot.plates().map_or(Vec::new(), |plates| plates.iter().map(read).collect())
}

#[test]
fn at_sea_a_players_guild_tag_rides_on_the_plate_over_their_ship_until_they_leave_the_guild() {
    let layout = r#"{ "continents": [{ "id": "continent-2", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    assert!(open_sea(layout.as_bytes(), 66));
    let (one, other) = (room_join(), room_join());
    for (player, at) in [(one, [50_000.0, 50_000.0]), (other, [50_000.0, 90_000.0])] {
        assert_eq!(input(player, &protocol::course_bytes(&[at], 10)), TAKEN);
    }
    room_tick();
    assert!(name(one, b"Wooden_Osprey"));
    assert!(tag(one, b"SALT"));
    assert!(!tag(other, b"salty"), "a tag no guild's could be tags no one");
    room_tick();
    snapshot_door::prepare();
    assert_eq!(tags_at_sea(other), vec![(one, "SALT".to_owned())]);
    assert_eq!(tags_at_sea(one), vec![(other, String::new())], "one in no guild wears no tag");
    assert!(tag(one, b""), "they leave the guild");
    room_tick();
    snapshot_door::prepare();
    assert_eq!(tags_at_sea(other), vec![(one, String::new())]);
}

/// The sea's chart in the prepared snapshot `player` is sent: each ship's player, where it lies and its captain's name.
fn chart_at_sea(player: PlayerId) -> Vec<(PlayerId, [f64; 2], String)> {
    let bytes = snapshot_door::snapshot_for(player);
    let snapshot = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
    let read =
        |ship: messages::Charted<'_>| (ship.player(), [ship.x(), ship.y()], ship.name().unwrap_or_default().to_owned());
    snapshot.charted().map_or(Vec::new(), |charted| charted.iter().map(read).collect())
}

#[test]
fn every_ship_in_the_sea_rides_on_its_chart_once_a_second_however_far_off() {
    let layout = r#"{ "continents": [{ "id": "continent-2", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }], "isles": [] }"#;
    assert!(open_sea(layout.as_bytes(), 66));
    let (one, far) = (room_join(), room_join());
    for (player, at) in [(one, [50_000.0, 50_000.0]), (far, [300_000.0, 50_000.0])] {
        assert_eq!(input(player, &protocol::course_bytes(&[at], 10)), TAKEN);
    }
    room_tick();
    assert!(name(one, b"Wooden_Osprey"));
    assert!(name(far, b"Far_Away"));
    snapshot_door::prepare();
    // Stepped a tick at a time, the chart rides on one snapshot in each second of the sea's clock, the same for each.
    let mut sent = Vec::new();
    for _ in 0..120 {
        room_tick();
        snapshot_door::prepare();
        let chart = chart_at_sea(one);
        assert_eq!(chart, chart_at_sea(far), "every player is sent the same chart");
        if !chart.is_empty() {
            sent.push(chart);
        }
    }
    assert_eq!(sent.len(), 2, "two seconds, two charts");
    let names: Vec<_> = sent[0].iter().map(|(player, _, name)| (*player, name.as_str())).collect();
    assert_eq!(names, vec![(one, "Wooden_Osprey"), (far, "Far_Away")], "the player's own ship among them");
    let ([x, y], [far_x, far_y]) = (sent[0][0].1, sent[0][1].1);
    let (east, south) = (far_x - x, far_y - y);
    let seen = snapshot_door::PLAYERS_SEEN_M;
    assert!(east * east + south * south > seen * seen, "250 km off, and charted all the same");
    assert_eq!(plates_at_sea(one), vec![], "though out of sight");
    // Stepped many ticks at once, as the room is when its timer was late, it crosses a second all the same.
    for _ in 0..150 {
        room_tick();
    }
    snapshot_door::prepare();
    assert_eq!(chart_at_sea(one).len(), 2);
    // Prepared again for each player at the same tick, as `snapshot` does, each is sent it.
    for player in [one, far] {
        let bytes = snapshot_door::snapshot(player);
        let charted = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap().charted().map(|each| each.len());
        assert_eq!(charted, Some(2), "player {player} at the same tick");
    }
    // A sea opened again charts its first snapshot, whatever the last one charted.
    assert!(open_sea(layout.as_bytes(), 66));
    let alone = room_join();
    assert_eq!(input(alone, &protocol::course_bytes(&[[50_000.0, 50_000.0]], 10)), TAKEN);
    room_tick();
    snapshot_door::prepare();
    assert_eq!(chart_at_sea(alone).len(), 1);
}

#[test]
fn the_seas_chart_goes_once_a_second_of_ticks() {
    let ticks = u32::try_from(snapshot_door::CHART_EVERY_TICKS).unwrap();
    assert!((f64::from(ticks) * movement::TICK_SECONDS - 1.0).abs() < 1e-12);
}

/// The marks in the prepared snapshot `player` is sent for the held map: where each lies and what it is.
fn marks_at_sea(player: PlayerId) -> Vec<([f64; 2], u8)> {
    let bytes = snapshot_door::snapshot_for(player);
    let snapshot = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
    let read = |mark: messages::ChartMark<'_>| ([mark.x(), mark.y()], mark.kind());
    snapshot.chart_marks().map_or(Vec::new(), |marks| marks.iter().map(read).collect())
}

/// The hostile ships among `marks`: where each lies.
fn hostile_marks(marks: &[([f64; 2], u8)]) -> Vec<[f64; 2]> {
    marks.iter().filter(|(_, kind)| *kind == 0).map(|(at, _)| *at).collect()
}

fn apart([x, y]: [f64; 2], [other_x, other_y]: [f64; 2]) -> f64 {
    let (east, south) = (x - other_x, y - other_y);
    (east * east + south * south).sqrt()
}

#[test]
fn with_the_chart_each_player_is_sent_the_islands_and_hostile_ships_in_their_own_water_alone() {
    // Two squares 400 km apart: the sea west of the line halfway between them is the fourth island's water, east of
    // it the fifth's; both hostile, so islands are rolled round each ship.
    let layout = r#"{ "continents": [
        { "id": "continent-4", "climate": "desert", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] },
        { "id": "continent-5", "climate": "desert", "outline": [[600000, 100000], [700000, 100000], [700000, 200000], [600000, 200000]] }
    ], "isles": [] }"#;
    assert!(open_sea(layout.as_bytes(), 66));
    let (west, far_west, east) = (room_join(), room_join(), room_join());
    let far_west_at = [250_000.0, 300_000.0];
    for (player, at) in [(west, [250_000.0, 150_000.0]), (far_west, far_west_at), (east, [550_000.0, 150_000.0])] {
        assert_eq!(input(player, &protocol::course_bytes(&[at], 10)), TAKEN);
    }
    let island = |marks: &[([f64; 2], u8)]| marks.iter().any(|(_, kind)| (1..=3).contains(kind));
    let mut seen = [Vec::new(), Vec::new(), Vec::new()];
    for _ in 0..10 * 60 * 60 {
        room_tick();
        snapshot_door::prepare();
        seen = [marks_at_sea(west), marks_at_sea(far_west), marks_at_sea(east)];
        if seen.iter().all(|marks| island(marks)) {
            break;
        }
    }
    assert!(seen.iter().all(|marks| island(marks)), "an island round each ship within ten minutes: {seen:?}");
    assert_eq!(seen[0], seen[1], "one water, the same marks");
    assert!(seen[0].iter().all(|([x, _], _)| *x < 400_000.0), "the west's own: {:?}", seen[0]);
    assert!(seen[2].iter().all(|([x, _], _)| *x > 400_000.0), "the east's own: {:?}", seen[2]);
    let out_of_sight = seen[1].iter().filter(|(_, kind)| *kind != 0);
    let out_of_sight = out_of_sight.filter(|(at, _)| apart(*at, far_west_at) > room::sea::islands::SIGHT_M);
    assert!(out_of_sight.count() > 0, "the islands round the other ship of their water, out of their sight");
    room_tick();
    snapshot_door::prepare();
    assert_eq!((chart_at_sea(west).len(), marks_at_sea(west).len()), (0, 0), "marks ride with the chart alone");
    // A captain in a fight with the west's ship, and one sailing in the east: each marked in its own water alone.
    let minor = naval::ranks::Commission { faction: naval::ranks::GREY_TITHE, rank: naval::ranks::Rank::Minor };
    let (fought, sailing) = ([250_000.0, 150_600.0], [550_000.0, 155_400.0]);
    with_open(|opened| {
        let Opened::Sea(sea) = opened else { panic!("not the sea") };
        sea.put_to_sea(room::hostiles::Hostile::standing(901, 7, minor, fought, 0.0, true));
        sea.put_to_sea(room::hostiles::Hostile::standing(902, 7, minor, sailing, 0.0, false));
    });
    let mut charted = false;
    for _ in 0..snapshot_door::CHART_EVERY_TICKS {
        room_tick();
        snapshot_door::prepare();
        charted = !chart_at_sea(west).is_empty();
        if charted {
            break;
        }
    }
    assert!(charted, "a chart within a second");
    let fights = with_open(|opened| match opened {
        Opened::Sea(sea) => sea.fight_mut(west).is_some(),
        _ => false,
    });
    assert_eq!(fights, Some(true), "the west's ship fights the captain");
    let [one, two, three] = [west, far_west, east].map(|player| hostile_marks(&marks_at_sea(player)));
    assert!(one.iter().any(|at| apart(*at, fought) < 2_000.0), "the captain in the fight: {one:?}");
    assert_eq!(one, two, "the same to every ship in its water");
    assert!(three.iter().any(|at| apart(*at, sailing) < 2_000.0), "the east's captain: {three:?}");
    assert!(one.iter().all(|[x, _]| *x < 400_000.0) && three.iter().all(|[x, _]| *x > 400_000.0), "each its own");
}
