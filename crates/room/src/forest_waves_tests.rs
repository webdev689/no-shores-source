//! A barren block's waves: glades always and stands one week in three, the same for every copy; its waves brought by
//! airship one after another, more and stronger the deeper the block; its way on shut until the last is down and open
//! after, its ways back and home never shut; and the last wave down counted toward a quest.

use crate::quests::quests_tests::{counted, goal_where, now};
use crate::{ForestAsk, PlayerId, Room, barren, standing_on, waves_at};
use combat::fighter::Action;
use gear::Refusal;
use gear::clock::{DAY_MINUTES, RESET_MINUTE, WEEK_MINUTES};
use gear::quests::{Goal, GoalKind, Plain};
use wilds::{Tract, Venture};

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;

fn minute_of(week: u64) -> u64 {
    (week - 1) * WEEK_MINUTES + 5 * DAY_MINUTES + RESET_MINUTE + 60
}

/// The kind's key and the seed of the block at `depth` of the forest of `week`, without laying it.
fn kind_at(week: u64, depth: u32) -> (String, u64) {
    let forest = wilds::forest(HUB).expect("Underbough's forest");
    let stop = Venture::of(forest, week).stop(depth);
    (forest.tracts[stop.kind].key.clone(), stop.seed)
}

fn laid(depth: u32) -> Tract {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), WEEK);
    venture.tract(&venture.stop(depth))
}

/// The first barren block of the week's forest at `from` or deeper.
pub(crate) fn barren_from(from: u32) -> u32 {
    (from..).find(|&depth| barren(&kind_at(WEEK, depth).0, kind_at(WEEK, depth).1)).expect("a barren block")
}

pub(crate) fn block(depth: u32) -> Room {
    let mut room = Room::forest(&laid(depth), (HUB, WEEK, depth));
    room.set_minute(minute_of(WEEK));
    room
}

/// A player in `room` on a trip in the block at `depth`, come from the block before it.
pub(crate) fn trekker(room: &mut Room, depth: u32, character: Option<gear::Character>) -> PlayerId {
    let mut character = character.unwrap_or_else(gear::Character::starting);
    character.set_out(HUB, WEEK);
    let trek = character.trek.as_mut().expect("set out");
    (trek.depth, trek.from) = (depth, depth - 1);
    let player = room.join().expect("joined");
    assert!(room.restore_character(player, &character.to_json()), "let in");
    player
}

pub(crate) fn stand_at(room: &mut Room, player: PlayerId, at: [f64; 2]) {
    room.players.get_mut(&player).expect("in the room").fighter.body =
        standing_on(&room.floor, &room.blocks, at[0], at[1]);
}

fn code(refusal: Refusal) -> u8 {
    refusal as u8 + 1
}

/// The foes of the wave standing now.
pub(crate) fn standing(room: &Room) -> Vec<combat::fighter::FighterId> {
    room.forest_block().and_then(|block| block.waves.as_ref()).map(|waves| waves.standing.clone()).unwrap_or_default()
}

/// Ticks the room until its next wave is brought, then fells it: how many foes it brought.
pub(crate) fn fell_a_wave(room: &mut Room) -> usize {
    let before = standing(room);
    for _ in 0..10 {
        room.tick();
    }
    let wave = standing(room);
    assert!(!wave.is_empty() && wave != before, "a wave brought");
    for id in &wave {
        room.foes.get_mut(id).expect("standing").fighter.action = Action::Dead { elapsed: 0 };
    }
    wave.len()
}

#[test]
fn glades_are_barren_stands_one_week_in_three_and_no_other_kind() {
    let blocks: Vec<(String, u64)> =
        (2_900..2_960).flat_map(|week| (1..=8).map(move |depth| kind_at(week, depth))).collect();
    let barren_of = |key: &str| -> Vec<bool> {
        blocks.iter().filter(|(kind, _)| kind == key).map(|(kind, seed)| barren(kind, *seed)).collect()
    };
    assert!(barren_of("glade").iter().all(|it| *it), "a glade always");
    for kind in ["gorge", "ridge", "climb", "village", "cave"] {
        assert!(!barren_of(kind).iter().any(|it| *it), "a {kind} never");
    }
    let stands = barren_of("stand");
    let share = stands.iter().filter(|it| **it).count() as f64 / stands.len() as f64;
    assert!(stands.len() > 30 && (0.2..0.47).contains(&share), "a stand one in three: {share} of {}", stands.len());
}

#[test]
fn every_copy_of_a_block_agrees_on_its_waves() {
    let depth = barren_from(1);
    let (one, two) = (block(depth), block(depth));
    let waves = |room: &Room| room.forest_block().and_then(|block| block.waves.clone());
    assert!(waves(&one).is_some(), "barren");
    assert_eq!(waves(&one), waves(&two));
    assert_eq!(laid(depth).seed, kind_at(WEEK, depth).1, "laid from its stop's seed");
    let other = (1..).find(|&depth| !barren(&kind_at(WEEK, depth).0, kind_at(WEEK, depth).1)).expect("one not barren");
    assert!(waves(&block(other)).is_none() && !block(other).forest_shut(), "no waves, its way on open");
}

#[test]
fn waves_come_by_airship_one_after_another_and_more_and_stronger_deeper() {
    assert_eq!([1, 5, 6, 10, 11, 16, 40].map(waves_at), [2, 2, 3, 3, 4, 5, 5]);
    let (shallow, deep) = (block(barren_from(1)), block(barren_from(16)));
    let levels = |room: &Room| room.forest_block().and_then(|block| block.waves.as_ref()?.levels).expect("levels");
    assert!(levels(&deep).0 > levels(&shallow).0, "{:?} deeper than {:?}", levels(&deep), levels(&shallow));
    let depth = barren_from(1);
    let mut room = block(depth);
    for _ in 0..10 {
        room.tick();
    }
    assert!(standing(&room).is_empty(), "none brought with no player in it");
    let player = trekker(&mut room, depth, None);
    let way_in = room.forest_block().expect("a block").way_in.at;
    stand_at(&mut room, player, way_in);
    let brought = fell_a_wave(&mut room);
    assert!((2..=4).contains(&brought), "two to four for one player: {brought}");
    assert!(room.arrivals_seen().iter().any(|ship| ship.kind == crate::arrivals::Bringer::Airship), "by airship");
    for _ in 1..waves_at(depth) {
        fell_a_wave(&mut room);
    }
    room.tick();
    assert!(!room.forest_shut(), "the last down");
}

#[test]
fn the_way_on_is_shut_until_the_last_wave_is_down_and_the_ways_back_never() {
    let depth = barren_from(2);
    let mut room = block(depth);
    let (way_in, way_on) = {
        let block = room.forest_block().expect("a block");
        (block.way_in.at, block.way_on.at)
    };
    let player = trekker(&mut room, depth, None);
    stand_at(&mut room, player, way_on);
    fell_a_wave(&mut room);
    assert_eq!(room.ask_forest(player, ForestAsk::GoOn), code(Refusal::WavesStanding));
    let (back, home) = (trekker(&mut room, depth, None), trekker(&mut room, depth, None));
    stand_at(&mut room, back, way_in);
    stand_at(&mut room, home, way_in);
    assert_eq!(room.ask_forest(back, ForestAsk::GoBack), 0, "back while the waves stand");
    assert_eq!(room.ask_forest(home, ForestAsk::GoHome), 0, "home while the waves stand");
    for _ in 1..waves_at(depth) {
        fell_a_wave(&mut room);
    }
    room.tick();
    assert_eq!(room.ask_forest(player, ForestAsk::GoOn), 0, "open once the last is down");
    for _ in 0..200 {
        room.tick();
    }
    assert!(standing(&room).iter().all(|id| room.foes.get(id).is_none_or(|foe| foe.fighter.dead())), "none more");
    assert!(!room.forest_shut(), "open for the room's life");
    assert!(block(depth).forest_shut(), "a fresh copy starts again");
}

#[test]
fn the_last_wave_down_counts_toward_a_quest() {
    let (key, _) = goal_where(|_, goal| goal.kind() == GoalKind::Scavenge);
    let mut defs = crate::quests::quests_tests::defs().clone();
    defs.quests[key[0]].tasks[key[1]].goals[key[2]].goal = Goal::Waves(Plain {});
    let defs: &'static _ = Box::leak(Box::new(defs));
    let depth = barren_from(1);
    let mut room = block(depth);
    room.set_quest_defs(defs);
    let player = trekker(&mut room, depth, Some(crate::quests::quests_tests::on_goal(key)));
    let way_in = room.forest_block().expect("a block").way_in.at;
    stand_at(&mut room, player, way_in);
    for _ in 0..waves_at(depth) {
        assert_eq!(now(&room, player).1, counted(key, 0), "not before the last is down");
        fell_a_wave(&mut room);
    }
    room.tick();
    assert_eq!(now(&room, player).1, counted(key, 1), "a forest block's waves cleared");
}
