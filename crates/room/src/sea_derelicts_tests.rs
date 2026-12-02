use super::super::Sea;
use super::{
    ABOARD_TICKS, BOARDING_M, Derelict, Derelicts, FADE_TICKS, FIND_M, FIRST_ID, LOOKS, NEAR_M, ROLL_CHANCE,
    ROLL_EVERY_TICKS, ShipAndCourse, derelict_room, hull_and_look,
};
use crate::PlayerId;
use crate::sea::parked::Ashore;
use combat::sight::apart;

/// A square continent 100 km a side, its north-west corner 100 km from the frame's: the fourth, a desert, sets the sea
/// round it the Grey Tithe's; the first, Overlook's, makes it home waters within 10 km of its coast.
fn sea_round(id: &str, climate: &str) -> Sea {
    let text = format!(
        r#"{{ "continents": [{{ "id": "{id}", "climate": "{climate}", "outline": [[100000, 100000], [200000, 100000], [200000, 200000], [100000, 200000]] }}], "isles": [] }}"#
    );
    Sea::new(&world::layout::parse(&text).expect("a layout"), crate::deck::test_deck(), 7, &[])
}

/// A player at rest at `at`, in open sea.
fn at_rest(sea: &mut Sea, at: [f64; 2]) -> PlayerId {
    let player = sea.join();
    sea.course(player, &[at], 10).expect("open sea");
    player
}

fn lay_at(sea: &mut Sea, player: PlayerId, [x, y]: [f64; 2]) {
    let sailing = sea.berths.get_mut(&player).and_then(|berth| berth.sailing.as_mut()).expect("at sea");
    (sailing.ship.x, sailing.ship.y) = (x, y);
    sailing.course.clear();
}

/// A derelict standing at `at`, held now, as a roll leaves one.
fn stand(sea: &mut Sea, at: [f64; 2], seed: u64) -> u32 {
    let id = sea.derelicts.next_id;
    sea.derelicts.next_id += 1;
    let held_at = sea.clock;
    sea.derelicts.standing.push(Derelict { id, seed, at, continent: 0, levels: None, held_at });
    id
}

const SHIP: [f64; 2] = [50_000.0, 50_000.0];

#[test]
fn the_sea_rolls_derelicts_rarer_than_islands() {
    assert_eq!((ROLL_EVERY_TICKS, NEAR_M, FIND_M, FADE_TICKS), (600, 8_000.0, 2_000.0, 10 * 60 * 60));
    const { assert!(ROLL_CHANCE < 0.45 / 3.0, "rarer than the islands' rolls") };
    assert_eq!((BOARDING_M, FIRST_ID), (40.0, 1 << 31));
}

#[test]
fn a_derelict_is_rolled_at_its_rate_in_hostile_water_clear_of_ships_islands_and_courses() {
    let sea = sea_round("continent-4", "desert");
    let (hostile, island) = ([54_000.0, 50_000.0], [50_000.0, 45_000.0]);
    let course = vec![[50_000.0, 60_000.0]];
    let ships: Vec<ShipAndCourse> = vec![(1, SHIP, course)];
    let mut rolled = 0;
    let rolls = 1_500_u32;
    for seed in 0..rolls {
        let mut derelicts = Derelicts::new(seed);
        derelicts.tick(ROLL_EVERY_TICKS, &ships, (&[hostile], &[island]), (&sea.chart, &sea.coasts));
        for derelict in &derelicts.standing {
            rolled += 1;
            let off = apart(derelict.at, SHIP);
            assert!((3_000.0..=7_000.0).contains(&off), "{off} m off the ship");
            assert!(apart(derelict.at, hostile) >= 1_200.0, "clear of the hostile ship");
            assert!(apart(derelict.at, island) >= 3_000.0, "clear of the island");
            let off_course = (derelict.at[0] - SHIP[0]).abs();
            let along = (SHIP[1]..=60_000.0).contains(&derelict.at[1]);
            assert!(!along || off_course >= 340.0, "{off_course} m off the ship's course");
            assert!(!sea.chart.home(derelict.at) && derelict.id >= FIRST_ID);
        }
    }
    let rate = f64::from(rolled) / f64::from(rolls);
    assert!((ROLL_CHANCE * 0.6..=ROLL_CHANCE * 1.3).contains(&rate), "rolled {rate} a roll");
}

#[test]
fn no_derelict_is_rolled_in_home_waters_nor_a_second_near_a_ship() {
    let home = sea_round("continent-1", "temperate-coast");
    let ships: Vec<ShipAndCourse> = vec![(1, [99_000.0, 150_000.0], Vec::new())];
    for seed in 0..800 {
        let mut derelicts = Derelicts::new(seed);
        derelicts.tick(ROLL_EVERY_TICKS, &ships, (&[], &[]), (&home.chart, &home.coasts));
        assert!(derelicts.standing.is_empty(), "every roll 3 to 7 km off a ship 1 km off the coast lies home");
    }
    let mut sea = sea_round("continent-4", "desert");
    at_rest(&mut sea, SHIP);
    stand(&mut sea, [SHIP[0] + 5_000.0, SHIP[1]], 1);
    let mut derelicts = std::mem::replace(&mut sea.derelicts, Derelicts::new(3));
    let ships: Vec<ShipAndCourse> = vec![(1, SHIP, Vec::new())];
    for roll in 1..400 {
        derelicts.tick(roll * ROLL_EVERY_TICKS, &ships, (&[], &[]), (&sea.chart, &sea.coasts));
    }
    assert_eq!(derelicts.standing.len(), 1, "one within 8 km of the ship, and none more");
}

#[test]
fn a_ship_finds_a_derelict_within_two_km_and_is_told_of_those_in_sight() {
    let mut sea = sea_round("continent-4", "desert");
    let player = at_rest(&mut sea, SHIP);
    let near = stand(&mut sea, [SHIP[0] + 1_900.0, SHIP[1]], 5);
    let far = stand(&mut sea, [SHIP[0], SHIP[1] + 9_000.0], 6);
    sea.tick();
    assert!(sea.derelicts().found(player, near), "within 2 km, found");
    assert!(!sea.derelicts().found(player, far), "9 km off, only seen");
    let told: Vec<u32> = sea.derelicts().told(player, SHIP).map(|derelict| derelict.id).collect();
    assert_eq!(told, [near, far], "both in sight");
    let away = [SHIP[0], SHIP[1] - 30_000.0];
    let told: Vec<u32> = sea.derelicts().told(player, away).map(|derelict| derelict.id).collect();
    assert_eq!(told, [near], "out of sight, the found one alone, wherever it lies");
}

#[test]
fn a_derelict_fades_once_nothing_holds_it_and_players_aboard_hold_it() {
    let mut sea = sea_round("continent-4", "desert");
    let player = at_rest(&mut sea, SHIP);
    let kept = stand(&mut sea, [SHIP[0] + 1_000.0, SHIP[1]], 8);
    let left = stand(&mut sea, [SHIP[0] - 1_000.0, SHIP[1]], 9);
    sea.tick();
    // The ship lies far off, out of both derelicts' hold.
    lay_at(&mut sea, player, [SHIP[0], SHIP[1] + 100_000.0]);
    let mut derelicts = std::mem::replace(&mut sea.derelicts, Derelicts::new(0));
    let ships: Vec<ShipAndCourse> = vec![(player, [SHIP[0], SHIP[1] + 100_000.0], Vec::new())];
    for clock in 1..=FADE_TICKS + ABOARD_TICKS {
        if clock.is_multiple_of(ABOARD_TICKS / 2) {
            assert!(derelicts.hold_aboard(kept, 8, clock), "the derelict players are aboard fell");
            assert!(!derelicts.hold_aboard(left, 8, clock), "held by its own seed alone");
        }
        // Off the roll's ticks, so none is rolled round the ship meanwhile.
        if !clock.is_multiple_of(ROLL_EVERY_TICKS) {
            derelicts.tick(clock, &ships, (&[], &[]), (&sea.chart, &sea.coasts));
        }
    }
    assert!(derelicts.by_id(kept).is_some(), "players aboard hold it");
    assert!(derelicts.by_id(left).is_none(), "nothing held it");
    assert!(!derelicts.found(player, left), "a faded derelict is forgotten as found");
}

#[test]
fn a_ship_at_rest_by_a_derelict_boards_it_until_it_sails_on() {
    let mut sea = sea_round("continent-4", "desert");
    let (by, off) = (at_rest(&mut sea, SHIP), at_rest(&mut sea, [SHIP[0] + 200.0, SHIP[1]]));
    assert!(sea.own(by, "by") && sea.own(off, "off"));
    let at = [SHIP[0] + 3_000.0, SHIP[1]];
    let id = stand(&mut sea, at, 77);
    lay_at(&mut sea, by, [at[0] + 30.0, at[1]]);
    lay_at(&mut sea, off, [at[0] + 60.0, at[1]]);
    sea.tick();
    let first = sea.landed(id, 77, "by").expect("lying by it, boarded");
    assert!(sea.landed(id, 77, "off").is_none(), "60 m off, too far to board");
    assert!(sea.landed(id, 78, "by").is_none(), "another derelict's seed");
    assert!(sea.landed(id & !FIRST_ID, 77, "by").is_none(), "an island's number");
    // Gone below, it stays boarded; back at sea and lying elsewhere, it is boarded no more.
    sea.leave(by);
    sea.tick();
    assert_eq!(sea.landed(id, 77, "by"), Some(first), "below, its ship left alongside");
    // Back at sea, its ship is its parked one again, lying by the derelict: still boarded, until it sails off.
    let back = at_rest(&mut sea, SHIP);
    assert!(sea.own(back, "by"));
    sea.tick();
    assert_eq!(sea.landed(id, 77, "by"), Some(first), "back aboard alongside, the same boarding");
    lay_at(&mut sea, back, SHIP);
    sea.tick();
    assert!(sea.landed(id, 77, "by").is_none(), "sailed off");
}

#[test]
fn a_ship_left_by_a_derelict_is_parked_there_and_its_hold_holds_both() {
    let mut sea = sea_round("continent-4", "desert");
    let player = at_rest(&mut sea, SHIP);
    assert!(sea.own(player, "below"));
    let at = [SHIP[0] + 3_000.0, SHIP[1]];
    let id = stand(&mut sea, at, 41);
    lay_at(&mut sea, player, [at[0] + 25.0, at[1]]);
    sea.tick();
    sea.leave(player);
    let seen = sea.ashore(Ashore::Island { id, seed: 41 }, &["below"]);
    assert_eq!(seen.len(), 1, "its ship lies parked by the derelict, seen while its hold names it");
    assert!(sea.ashore(Ashore::Island { id, seed: 42 }, &["below"]).is_empty(), "another seed names nothing");
}

#[test]
fn a_derelicts_hold_is_found_by_its_rooms_name_alone() {
    // The page folds the same seeds to the same eight digits (client/src/game/seaDerelicts.test.ts).
    assert_eq!(derelict_room(255, "continent-2"), "sea-derelict-continent-2-000000ff");
    assert_eq!(derelict_room(0x1234_5678_9abc_def0, "continent-7"), "sea-derelict-continent-7-88888888");
    let mut sea = sea_round("continent-4", "desert");
    at_rest(&mut sea, SHIP);
    let id = stand(&mut sea, [SHIP[0] + 3_000.0, SHIP[1]], 0x00ab_cdef_0123);
    let room = derelict_room(0x00ab_cdef_0123, "continent-4");
    assert_eq!(sea.derelict_behind(&room).map(|derelict| derelict.id), Some(id));
    for named in [derelict_room(0x00ab_cdef_0124, "continent-4"), derelict_room(0x00ab_cdef_0123, "continent-5")] {
        assert!(sea.derelict_behind(&named).is_none(), "{named}: no derelict the sea holds");
    }
    assert!(sea.island_behind(&room).is_none(), "no island's door names it");
}

#[test]
fn a_derelicts_seed_draws_its_hull_and_look_as_the_page_does() {
    // client/src/ships/derelictHulls.test.ts draws the same from the same seeds.
    assert_eq!(hull_and_look(0), (0, 0));
    assert_eq!(hull_and_look(7), (3, 1));
    assert_eq!(hull_and_look(0x1234_5678_9abc_def0), (0, 0));
    assert_eq!(hull_and_look(u64::MAX), (3, 1));
    let drawn: std::collections::BTreeSet<(u8, u8)> = (0..64).map(hull_and_look).collect();
    assert_eq!(drawn.len(), 4 * LOOKS as usize, "every hull in every look");
}
