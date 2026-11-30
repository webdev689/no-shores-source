//! A player's horse: left standing where they get down and ridden again from beside it; called by a whistle of two
//! seconds standing still, galloping in from where it stands or from behind where they look, and waiting at their side
//! to be mounted; the whistle shown to everyone while it lasts, and stopped by moving.

use super::*;
use crate::asks::Asked;
use crate::gear_tests::horsed;
use crate::horses::{BESIDE_M, CALL_M, Horse, RIDE_M, WHISTLE_TICKS};
use combat::Intent;
use movement::Controls;

/// Standing still, looking north, riding or not.
fn still(mounted: bool) -> Controls {
    Controls { mounted, ..Controls::default() }
}

/// Walking ahead along `yaw` (radians clockwise from north).
fn walking(yaw: f64) -> Controls {
    Controls { forward: 1.0, yaw, ..Controls::default() }
}

/// A room on open ground, and a player in it wearing a horse.
fn ridden() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    horsed(&mut room, player);
    (room, player)
}

/// Stands a player's horse at their side, called, as a whistle leaves it once it comes.
pub(crate) fn beside(room: &mut Room, player: PlayerId) {
    let found = room.players.get_mut(&player).expect("in");
    let body = found.fighter.body;
    let at = [body.x + BESIDE_M, body.y, body.z];
    found.steed.horse = Horse::Standing { at, facing: 0.0, called: crate::horses::CALLED_TICKS };
}

/// One input with these controls and this ask, and a tick.
fn step(room: &mut Room, player: PlayerId, sequence: u32, controls: Controls, ask: Option<Asked>) {
    let intent = Intent { controls, ..Intent::default() };
    room.input(player, Input { sequence, intent, ask, seen: room.clock(), ..Input::default() }).unwrap();
    room.tick();
}

fn horse(room: &Room, player: PlayerId) -> Horse {
    room.player(player).expect("in").steed.horse
}

fn feet(room: &Room, player: PlayerId) -> [f64; 3] {
    let body = room.fighter(player).expect("in").body;
    [body.x, body.y, body.z]
}

/// Whistles standing still and stands until the whistle ends; the next input's number.
fn whistled(room: &mut Room, player: PlayerId, sequence: u32) -> u32 {
    step(room, player, sequence, still(false), Some(Asked::Whistle));
    for number in 1..WHISTLE_TICKS {
        step(room, player, sequence + number, still(false), None);
    }
    sequence + WHISTLE_TICKS
}

#[test]
fn a_rider_who_gets_down_leaves_the_horse_standing_beside_them_and_rides_it_again_only_from_within_reach() {
    let (mut room, player) = ridden();
    step(&mut room, player, 1, still(true), None);
    assert!(room.player(player).expect("in").mounted, "came riding, so rides");
    assert!(room.horses_seen().is_empty(), "a ridden horse is the rider's figure");
    step(&mut room, player, 2, still(false), None);
    let seen = room.horses_seen();
    assert_eq!(seen.len(), 1, "got down, the horse stands: {seen:?}");
    let [x, y, _] = seen[0].at;
    let body = room.fighter(player).expect("in").body;
    assert!((libm::hypot(x - body.x, y - body.y) - 0.9).abs() < 1e-6, "beside them, not under them");
    assert!(!seen[0].galloping && !seen[0].called && seen[0].player == player);
    let mut sequence = 3;
    while libm::hypot(feet(&room, player)[0] - x, feet(&room, player)[1] - y) <= RIDE_M + 1.0 {
        step(&mut room, player, sequence, walking(0.0), None);
        sequence += 1;
    }
    step(&mut room, player, sequence, still(true), None);
    assert!(!room.player(player).expect("in").mounted, "out of reach of it, the page's ride is refused");
    assert!(matches!(horse(&room, player), Horse::Standing { .. }), "and it stands on");
    while libm::hypot(feet(&room, player)[0] - x, feet(&room, player)[1] - y) > RIDE_M - 1.0 {
        sequence += 1;
        step(&mut room, player, sequence, walking(std::f64::consts::PI), None);
    }
    step(&mut room, player, sequence + 1, still(true), None);
    assert!(room.player(player).expect("in").mounted, "back beside it, ridden");
    assert!(room.horses_seen().is_empty());
}

#[test]
fn a_whistle_of_two_seconds_standing_still_calls_the_horse_from_behind_the_look_to_wait_at_the_riders_side() {
    let (mut room, player) = ridden();
    step(&mut room, player, 1, still(false), None);
    assert_eq!(horse(&room, player), Horse::Away, "came on foot");
    step(&mut room, player, 2, still(true), None);
    assert!(!room.player(player).expect("in").mounted, "no horse here to get up on");
    step(&mut room, player, 3, still(false), Some(Asked::Whistle));
    let mut sequence = 4;
    while sequence < 3 + WHISTLE_TICKS - 1 {
        step(&mut room, player, sequence, still(false), None);
        sequence += 1;
    }
    assert!(room.player(player).expect("in").steed.whistle.is_some(), "still whistling a tick before its end");
    step(&mut room, player, sequence, still(false), None);
    let Horse::Coming { at, .. } = horse(&room, player) else { panic!("called: {:?}", horse(&room, player)) };
    let body = room.fighter(player).expect("in").body;
    assert!(libm::hypot(at[0] - body.x, at[1] - body.y) > CALL_M - 1.0, "from 40 m off: {at:?}");
    assert!(at[1] > body.y + CALL_M - 1.0, "behind a look north, so south of them: {at:?}");
    let mut ticks = 0;
    while matches!(horse(&room, player), Horse::Coming { .. }) {
        sequence += 1;
        step(&mut room, player, sequence, still(false), None);
        ticks += 1;
        assert!(ticks < 6 * 60, "it arrives within a few seconds");
    }
    let Horse::Standing { at, called, .. } = horse(&room, player) else { panic!("arrived") };
    assert!(called > 0, "waiting to be mounted");
    let near = libm::hypot(at[0] - body.x, at[1] - body.y);
    assert!((near - BESIDE_M).abs() < 0.05, "at their side: {near}");
    assert!(room.horses_seen()[0].called);
    step(&mut room, player, sequence + 1, still(true), None);
    assert!(room.player(player).expect("in").mounted, "the page mounts them");
}

#[test]
fn a_horse_standing_within_40_m_gallops_from_where_it_stands() {
    let (mut room, player) = ridden();
    step(&mut room, player, 1, still(true), None);
    step(&mut room, player, 2, still(false), None);
    let Horse::Standing { at: left, .. } = horse(&room, player) else { panic!("standing") };
    let mut sequence = 3;
    while libm::hypot(feet(&room, player)[0] - left[0], feet(&room, player)[1] - left[1]) < 20.0 {
        step(&mut room, player, sequence, walking(0.0), None);
        sequence += 1;
    }
    for _ in 0..30 {
        step(&mut room, player, sequence, still(false), None);
        sequence += 1;
    }
    sequence = whistled(&mut room, player, sequence);
    step(&mut room, player, sequence, still(false), None);
    let Horse::Coming { at, .. } = horse(&room, player) else { panic!("called: {:?}", horse(&room, player)) };
    assert!(libm::hypot(at[0] - left[0], at[1] - left[1]) < 0.5, "from where it stood: {at:?} {left:?}");
}

#[test]
fn moving_stops_a_whistle_and_no_horse_comes() {
    let (mut room, player) = ridden();
    step(&mut room, player, 1, still(false), None);
    step(&mut room, player, 2, still(false), Some(Asked::Whistle));
    assert!(room.player(player).expect("in").steed.whistle.is_some());
    for sequence in 3..(3 + WHISTLE_TICKS) {
        step(&mut room, player, sequence, walking(0.0), None);
    }
    assert_eq!(room.player(player).expect("in").steed.whistle, None);
    assert_eq!(horse(&room, player), Horse::Away, "never called");
}

#[test]
fn a_cast_stops_a_whistle_as_the_page_stops_its_own() {
    let (mut room, player) = ridden();
    step(&mut room, player, 1, still(false), None);
    step(&mut room, player, 2, still(false), Some(Asked::Whistle));
    let cast = crate::arts::Cast { spell: 1, aim: None };
    room.players.get_mut(&player).expect("in").casting.releasing = Some((cast, 0));
    step(&mut room, player, 3, still(false), None);
    assert_eq!(room.player(player).expect("in").steed.whistle, None, "a cast under way is no standing free");
}

#[test]
fn everyone_sees_the_whistle_while_it_lasts_and_a_page_cannot_show_one_otherwise() {
    let (mut room, player) = ridden();
    let shown = |room: &Room| room.seen().find(|each| each.player == player).expect("in").shown.clone();
    let whistling = |sequence: u32| {
        let intent = Intent { controls: still(false), ..Intent::default() };
        let shown = Shown { anim: "whistle".to_owned(), frame: 3, facing: 0.0 };
        Input { sequence, intent, shown, ..Input::default() }
    };
    room.input(player, whistling(1)).unwrap();
    room.tick();
    assert_eq!(shown(&room).anim, "idle", "no whistle asked, none shown");
    step(&mut room, player, 2, still(false), Some(Asked::Whistle));
    step(&mut room, player, 3, still(false), None);
    let (anim, frame) = (shown(&room).anim, shown(&room).frame);
    assert_eq!((anim.as_str(), frame), ("whistle", 0), "its first frame");
    for sequence in 4..(4 + WHISTLE_TICKS / 2) {
        step(&mut room, player, sequence, still(false), None);
    }
    assert_eq!(shown(&room).frame, 2, "half way, its third frame of four");
}

#[test]
fn no_whistle_without_a_horse_or_on_a_deck_and_a_walled_in_rider_finds_the_horse_at_their_side() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    whistled(&mut room, player, 1);
    assert_eq!(room.player(player).expect("in").steed.whistle, None, "no horse worn");
    assert!(room.horses_seen().is_empty());
    let mut deck = Room::deck(&crate::deck::test_deck(), 1, ::foes::Rank::Minor, 1);
    let boarder = deck.join().expect("a deck with space");
    horsed(&mut deck, boarder);
    step(&mut deck, boarder, 1, still(false), Some(Asked::Whistle));
    assert_eq!(deck.player(boarder).expect("in").steed.whistle, None, "no horse comes aboard");
    let wall = |min_x, min_y, max_x, max_y| Block { min_x, min_y, max_x, max_y, top: 4.0, bottom: 0.0 };
    let walls = vec![
        wall(-3.0, -3.0, 3.0, -2.0),
        wall(-3.0, 2.0, 3.0, 3.0),
        wall(-3.0, -3.0, -2.0, 3.0),
        wall(2.0, -3.0, 3.0, 3.0),
    ];
    let mut room = Room::new(walls, (0.0, 0.0));
    let player = room.join().expect("a room with space");
    horsed(&mut room, player);
    let sequence = whistled(&mut room, player, 1);
    step(&mut room, player, sequence, still(false), None);
    let Horse::Standing { at, called, .. } = horse(&room, player) else { panic!("{:?}", horse(&room, player)) };
    assert!(called > 0 && libm::hypot(at[0], at[1]) < 1.0, "no way in for it, so at their side: {at:?}");
}

#[test]
fn a_rider_on_a_bridge_is_called_their_horse_along_it_never_from_the_ground_under_it() {
    let bridge = Block { min_x: -3.0, min_y: -60.0, max_x: 3.0, max_y: 60.0, top: 3.5, bottom: 3.0 };
    let mut room = Room::new(vec![bridge], (0.0, 0.0));
    let player = room.join().expect("a room with space");
    horsed(&mut room, player);
    step(&mut room, player, 1, still(false), None);
    assert!((feet(&room, player)[2] - 3.5).abs() < 1e-9, "on the bridge");
    let under = Horse::Standing { at: [20.0, 0.0, 0.0], facing: 0.0, called: 0 };
    room.players.get_mut(&player).expect("in").steed.horse = under;
    let mut sequence = whistled(&mut room, player, 2);
    step(&mut room, player, sequence, still(false), None);
    let Horse::Coming { at, .. } = horse(&room, player) else { panic!("{:?}", horse(&room, player)) };
    assert!((at[2] - 3.5).abs() < 1e-9 && at[1] > 30.0, "along the bridge from behind the look: {at:?}");
    while matches!(horse(&room, player), Horse::Coming { .. }) {
        sequence += 1;
        step(&mut room, player, sequence, still(false), None);
    }
    let Horse::Standing { at, called, .. } = horse(&room, player) else { panic!("{:?}", horse(&room, player)) };
    assert!(called > 0 && (at[2] - 3.5).abs() < 1e-9, "called at their side on the bridge: {at:?}");
}

#[test]
fn a_rider_on_a_platform_with_no_way_up_finds_the_horse_at_their_side_not_on_the_ground_below() {
    let platform = Block { min_x: -3.0, min_y: -3.0, max_x: 3.0, max_y: 3.0, top: 3.5, bottom: 3.0 };
    let mut room = Room::new(vec![platform], (0.0, 0.0));
    let player = room.join().expect("a room with space");
    horsed(&mut room, player);
    step(&mut room, player, 1, still(false), None);
    let under = Horse::Standing { at: [20.0, 0.0, 0.0], facing: 0.0, called: 0 };
    room.players.get_mut(&player).expect("in").steed.horse = under;
    let sequence = whistled(&mut room, player, 2);
    step(&mut room, player, sequence, still(false), None);
    let Horse::Standing { at, called, .. } = horse(&room, player) else { panic!("{:?}", horse(&room, player)) };
    assert!(called > 0 && (at[2] - 3.5).abs() < 1e-9, "no way up for it, so beside them: {at:?}");
}
