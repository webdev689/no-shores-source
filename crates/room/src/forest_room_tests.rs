//! A block of a hub town's forest as a room: laid from its tract at its arrival, its posts, spots and dead kept
//! (what stands there, `forest_dead_tests.rs`); a trip set out from the hub town's ride's end, gone on, back and home
//! block by block, each only from its way; each player stood where they come in, their trip ended in any other room;
//! and once the week turns, only the way home open.

use super::INSIDE_WAY_M;
use crate::{ForestAsk, PlayerId, Room, standing_on};
use gear::Refusal;
use gear::clock::{DAY_MINUTES, RESET_MINUTE, WEEK_MINUTES};
use movement::Terrain;
use std::sync::OnceLock;
use wilds::{Tract, Venture};

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;
const DEPTH: u32 = 2;
/// Where the hub town's room in these tests lays its ride's end.
const RIDE_END: [f64; 2] = [200.0, 0.0];

/// A minute of `week`, as the clock counts it.
fn minute_of(week: u64) -> u64 {
    (week - 1) * WEEK_MINUTES + 5 * DAY_MINUTES + RESET_MINUTE + 60
}

/// The tract the week's trip stands at DEPTH, laid once for every test.
fn tract() -> &'static Tract {
    static LAID: OnceLock<Tract> = OnceLock::new();
    LAID.get_or_init(|| {
        let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
        venture.tract(&venture.stop(DEPTH))
    })
}

fn block() -> Room {
    let mut room = Room::forest(tract(), (HUB, WEEK, DEPTH));
    room.set_minute(minute_of(WEEK));
    // A barren block's waves are `forest_waves_tests.rs`'s: here no wave comes and its way on stands open.
    if let Some(super::Forest::Block(block)) = room.forest.as_mut() {
        block.waves = None;
    }
    room
}

fn hub() -> Room {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    assert!(room.open_ride(HUB, RIDE_END), "Underbough has a forest");
    room.set_minute(minute_of(WEEK));
    room
}

/// A player in `room` with `character`.
fn joined(room: &mut Room, character: &gear::Character) -> PlayerId {
    let player = room.join().expect("joined");
    assert!(room.restore_character(player, &character.to_json()), "let in");
    player
}

/// A character on a trip in the week's forest, in the block at `depth` come from `from`.
fn trekking(depth: u32, from: u32) -> gear::Character {
    let mut character = gear::Character::starting();
    character.set_out(HUB, WEEK);
    let trek = character.trek.as_mut().expect("set out");
    (trek.depth, trek.from) = (depth, from);
    character
}

fn stand_at(room: &mut Room, player: PlayerId, at: [f64; 2]) {
    room.players.get_mut(&player).expect("in the room").fighter.body =
        standing_on(&room.floor, &room.blocks, at[0], at[1]);
}

fn at(room: &Room, player: PlayerId) -> [f64; 2] {
    let body = room.players[&player].fighter.body;
    [body.x, body.y]
}

fn trek(room: &Room, player: PlayerId) -> Option<(u32, u32)> {
    room.players[&player].character.trek.as_ref().map(|trek| (trek.depth, trek.from))
}

fn code(refusal: Refusal) -> u8 {
    refusal as u8 + 1
}

#[test]
fn a_block_stands_at_its_tracts_arrival_with_its_sites_and_its_dead_kept() {
    let room = block();
    let tract = tract();
    assert_eq!(room.section.as_ref().map(|section| section.spawns.clone()), Some(vec![tract.arrive]));
    assert_eq!(room.place, Some(gear::gate::Place::Forest));
    assert_eq!(room.facing, tract.facing);
    let kept = room.forest_block().expect("a block");
    assert_eq!((kept.hub.as_str(), kept.week, kept.depth), (HUB, WEEK, DEPTH));
    assert_eq!((&kept.posts, &kept.spots), (&tract.posts, &tract.spots));
    let (dead, marks) = crate::forest_dead::dead_of(tract, (HUB, WEEK, DEPTH));
    assert_eq!((&kept.dead, kept.marks), (&dead, marks));
    assert!(!room.forest_turned());
    let on_floor = |at: [f64; 2]| [at[0], at[1], room.floor.height_at(at[0], at[1])];
    for &post in &tract.posts {
        let walked = room.nav.path_length(on_floor(tract.arrive), on_floor(post));
        assert!(walked.is_some(), "a foe walks from its arrival to its post at {post:?}");
    }
}

#[test]
fn a_trip_sets_out_only_from_the_ride_end_into_the_first_block() {
    let mut room = hub();
    let player = joined(&mut room, &gear::Character::starting());
    stand_at(&mut room, player, [RIDE_END[0] - 40.0, 0.0]);
    assert_eq!(room.ask_forest(player, ForestAsk::SetOut), code(Refusal::NotAtWay));
    assert_eq!(room.ask_forest(player, ForestAsk::GoOn), code(Refusal::NotInForest));
    stand_at(&mut room, player, [RIDE_END[0] - 10.0, 0.0]);
    assert_eq!(room.ask_forest(player, ForestAsk::SetOut), 0);
    assert_eq!(trek(&room, player), Some((1, 0)));
    let trip = room.players[&player].character.trek.clone().expect("under way");
    assert_eq!((trip.hub.as_str(), trip.week), (HUB, WEEK), "the hub town's forest of the clock's week");
}

#[test]
fn a_block_goes_on_from_its_way_on_and_back_or_home_from_its_way_in() {
    let tract = tract();
    for (ask, way, then) in [
        (ForestAsk::GoOn, tract.way_on.at, (DEPTH + 1, DEPTH)),
        (ForestAsk::GoBack, tract.way_in.at, (DEPTH - 1, DEPTH)),
        (ForestAsk::GoHome, tract.way_in.at, (0, DEPTH)),
    ] {
        let mut room = block();
        let player = joined(&mut room, &trekking(DEPTH, DEPTH - 1));
        let other = if way == tract.way_on.at { tract.way_in.at } else { tract.way_on.at };
        stand_at(&mut room, player, other);
        assert_eq!(room.ask_forest(player, ask), code(Refusal::NotAtWay), "{ask:?} from the other way");
        assert_eq!(room.ask_forest(player, ForestAsk::SetOut), code(Refusal::NotInForest));
        stand_at(&mut room, player, way);
        assert_eq!(room.ask_forest(player, ask), 0, "{ask:?}");
        assert_eq!(trek(&room, player), Some(then), "{ask:?}");
    }
}

#[test]
fn each_comes_in_where_their_way_led_and_a_way_that_failed_stands_them_at_it() {
    let tract = tract();
    let mut room = block();
    let from_before = joined(&mut room, &trekking(DEPTH, DEPTH - 1));
    assert!(
        libm::hypot(at(&room, from_before)[0] - tract.arrive[0], at(&room, from_before)[1] - tract.arrive[1]) < 1.0
    );
    let way_on = tract.way_on;
    let inward = [libm::sin(way_on.facing) * INSIDE_WAY_M, -libm::cos(way_on.facing) * INSIDE_WAY_M];
    let inside = [way_on.at[0] + inward[0], way_on.at[1] + inward[1]];
    for character in [trekking(DEPTH, DEPTH + 1), trekking(DEPTH + 1, DEPTH)] {
        let back = joined(&mut room, &character);
        let stood = room.players[&back].fighter.body;
        assert!(libm::hypot(stood.x - inside[0], stood.y - inside[1]) < 1e-6, "just inside the way on");
        assert_eq!(stood.facing, way_on.facing);
        assert!(reach::inside(&tract.floor, stood.x, stood.y), "on its floor");
        assert_eq!(trek(&room, back), Some((DEPTH, DEPTH + 1)), "back in the block it left");
    }
    let mut homeward = trekking(DEPTH, DEPTH - 1);
    homeward.trek_home((HUB, WEEK, DEPTH)).expect("home");
    let failed_home = joined(&mut room, &homeward);
    assert_eq!(trek(&room, failed_home), Some((DEPTH, 0)), "its way home failed: back by its way in");
}

#[test]
fn any_other_room_ends_the_trip_and_its_hub_town_stands_one_come_home_at_the_ride_end() {
    let mut homeward = trekking(1, 0);
    homeward.trek_home((HUB, WEEK, 1)).expect("home");
    let mut room = hub();
    let player = joined(&mut room, &homeward);
    assert_eq!(trek(&room, player), None);
    assert!(libm::hypot(at(&room, player)[0] - RIDE_END[0], at(&room, player)[1] - RIDE_END[1]) < 1e-6);
    let facing = room.players[&player].fighter.body.facing;
    assert!((facing + core::f64::consts::FRAC_PI_2).abs() < 1e-9, "facing the town, west: {facing}");
    let mut other = Room::new(Vec::new(), (0.0, 0.0));
    let gone = joined(&mut other, &trekking(DEPTH, DEPTH - 1));
    assert_eq!(trek(&other, gone), None, "another room ends it");
}

#[test]
fn once_the_week_turns_a_block_leads_only_home() {
    let tract = tract();
    let mut room = block();
    let player = joined(&mut room, &trekking(DEPTH, DEPTH - 1));
    room.set_minute(minute_of(WEEK + 1));
    assert!(room.forest_turned());
    stand_at(&mut room, player, tract.way_on.at);
    assert_eq!(room.ask_forest(player, ForestAsk::GoOn), code(Refusal::ForestChanged));
    stand_at(&mut room, player, tract.way_in.at);
    assert_eq!(room.ask_forest(player, ForestAsk::GoBack), code(Refusal::ForestChanged));
    assert_eq!(room.ask_forest(player, ForestAsk::GoHome), 0);
    assert_eq!(trek(&room, player), Some((0, DEPTH)));
}
