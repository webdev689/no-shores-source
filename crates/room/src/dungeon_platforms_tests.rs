//! The room's Chasm platforms: the tick each input rides them at as its screen stepped it, a player crossing a Chasm's
//! gap on its platform by the room's own inputs, and a shot meeting one where it stands.

use super::{Riding, platform_blocks};
use crate::players::{SLACK_TICKS, VIEW_LAG};
use crate::{Input, Room};
use dungeon::{Dungeon, PLATFORM_WAIT_S, Platform, SpaceKind};
use movement::{Block, Body, Controls, Mode, TICK_SECONDS};

/// What a player riding `platform` presses at the room's `tick`, standing at `body`, from the stone it waits at first
/// to `to`: walking onto it while it waits there, standing on it while it glides, walking off onto `to` as it waits.
pub(crate) fn rider(body: &Body, platform: &Platform, tick: u64, to: &Block) -> Controls {
    let seconds = tick as f64 * TICK_SECONDS;
    let target = if seconds < PLATFORM_WAIT_S {
        Some(platform.from)
    } else if seconds < PLATFORM_WAIT_S + platform.glide_s() {
        None
    } else {
        Some([(to.min_x + to.max_x) / 2.0, (to.min_y + to.max_y) / 2.0])
    };
    let Some([x, y]) = target else { return Controls::default() };
    let (east, south) = (x - body.x, y - body.y);
    let walk = (east * east + south * south).sqrt() > 0.3;
    Controls { forward: f64::from(u8::from(walk)), yaw: libm::atan2(east, -south), ..Controls::default() }
}

/// A box (min x, min y, max x, max y, bottom, top) as a block.
fn block(&[min_x, min_y, max_x, max_y, bottom, top]: &[f64; 6]) -> Block {
    Block { min_x, min_y, max_x, max_y, top, bottom }
}

#[test]
fn each_input_rides_at_the_tick_its_screen_stepped_it_at_from_the_one_before_within_a_views_lag_of_the_clock() {
    let mut riding = Riding::default();
    // A screen on the room's tick 40 steps its inputs at 41, 42, 43; then, on 43, at 44.
    riding.take(40, 50);
    assert_eq!(riding.input(), (40, 41), "the first from the tick before");
    riding.take(40, 51);
    riding.take(40, 52);
    assert_eq!(riding.input(), (42, 43));
    riding.take(43, 53);
    assert_eq!(riding.input(), (43, 44));
    assert_eq!(riding.stood(), (44, 44), "a tick stood still carries nothing");
    // A screen saying it saw far behind or ahead of the clock rides no further off it than the room lets it.
    riding.take(0, 1000);
    assert_eq!(riding.input(), (44, 1000 - VIEW_LAG));
    riding.take(5000, 1000);
    assert_eq!(riding.input(), (1000 - VIEW_LAG, 1000 + SLACK_TICKS));
}

#[test]
fn a_player_crosses_a_chasms_gap_on_its_platform_by_the_rooms_own_inputs_carried_with_it_tick_by_tick() {
    let (seed, laid) = (0..200_u32)
        .map(|seed| (seed, Dungeon::forge(seed, dungeon::STYLES[seed as usize % dungeon::STYLES.len()])))
        .find(|(_, laid)| laid.spaces.iter().any(|space| space.kind == SpaceKind::Chasm))
        .expect("a Chasm");
    let space = laid.spaces.iter().find(|space| space.kind == SpaceKind::Chasm).expect("a Chasm");
    let platform = space.platform.expect("its platform");
    let (from, to) = (block(&space.ledges[platform.after]), block(&space.ledges[platform.after + 1]));
    let mut room = Room::laid_dungeon(&format!("chasm {seed}"), &laid, Some((5, 9)), (1, foes::Rank::Miniboss), None)
        .expect("a dungeon");
    let player = room.join().expect("in");
    let found = room.players.get_mut(&player).expect("in");
    let [x, y] = [(from.min_x + from.max_x) / 2.0, (from.min_y + from.max_y) / 2.0];
    found.fighter.body = Body { z: from.top, ..movement::standing(x, y) };
    let (mut carried, mut sequence) = (0, 0);
    for _ in 0..(2.0 * (PLATFORM_WAIT_S + platform.glide_s()) / TICK_SECONDS) as usize {
        // Its screen on the room's every tick, as a page with no lag would be.
        let (was, clock) = (room.players[&player].fighter.body, room.clock);
        let controls = rider(&was, &platform, clock + 1, &to);
        sequence += 1;
        let intent = combat::Intent { controls, combat: combat::CombatInput::default() };
        room.input(player, Input { sequence, intent, seen: clock, ..Input::default() }).expect("taken");
        room.tick();
        let body = room.players[&player].fighter.body;
        assert!(body.z >= from.top - 1e-9, "never falls: {body:?} at {}", room.clock);
        let [then, now] = [clock, room.clock].map(|tick| platform_blocks(&[platform], tick)[0]);
        let aboard = (then.min_x..=then.max_x).contains(&was.x) && (then.min_y..=then.max_y).contains(&was.y);
        if aboard && controls.forward == 0.0 && was.mode == Mode::Ground && now.min_x != then.min_x {
            let moved = [body.x - was.x - (now.min_x - then.min_x), body.y - was.y - (now.min_y - then.min_y)];
            assert!(moved.iter().all(|off| off.abs() < 1e-9), "carried as it moved: {moved:?}");
            carried += 1;
        }
    }
    let body = room.players[&player].fighter.body;
    let on = (to.min_x..=to.max_x).contains(&body.x) && (to.min_y..=to.max_y).contains(&body.y);
    assert!(on && body.mode == Mode::Ground && (body.z - to.top).abs() < 1e-9, "on the far stone: {body:?}");
    assert!(carried > 60, "carried {carried} ticks");
}

#[test]
fn a_shot_meets_a_chasms_platform_where_it_stands_at_the_tick_it_flies_in() {
    let laid = (0..200_u32)
        .map(|seed| Dungeon::forge(seed, dungeon::STYLES[seed as usize % dungeon::STYLES.len()]))
        .find(|laid| laid.spaces.iter().any(|space| space.kind == SpaceKind::Chasm))
        .expect("a Chasm");
    let platform = laid.spaces.iter().find_map(|space| space.platform).expect("a platform");
    let room = Room::laid_dungeon("chasm", &laid, Some((5, 9)), (1, foes::Rank::Miniboss), None).expect("a dungeon");
    let [waiting, there] = [0, ((PLATFORM_WAIT_S + platform.glide_s()) / TICK_SECONDS) as u64 + 1];
    for tick in [waiting, there] {
        let at = platform_blocks(&[platform], tick)[0];
        let course = room.shot_course(tick);
        assert_eq!(course.len(), room.blocks.len() + 1);
        assert_eq!(course.last(), Some(&at), "standing where the clock puts it at {tick}");
        // A ball fired level across it (4 m a tick), a little under its top, is stopped at its near face.
        let [middle_y, low] = [(at.min_y + at.max_y) / 2.0, at.top - 0.1];
        let (owner, ranged, velocity) = (0, combat::Ranged::Pistolet, [240.0, 0.0, 0.0]);
        let shot = combat::Shot {
            owner,
            ranged,
            at: [at.min_x - 1.0, middle_y, low],
            velocity,
            damage: 1.0,
            weight: 1.0,
            age: 0,
        };
        let flight = combat::shots::fly(&shot, &course, &room.floor, &[]);
        let combat::shots::Flight::Stopped { at: stopped, .. } = flight else { panic!("flew through it: {flight:?}") };
        assert!((stopped[0] - at.min_x).abs() < 0.05, "stopped at its face: {stopped:?}");
    }
}
