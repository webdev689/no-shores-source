//! A ringed world boss's fight on Saltmere's Maw of the Shallows, as the bake lays it: High Assessor Corvane posted in
//! his arena, his ring rising as he fights a player inside it, holding everyone to their side, and falling.

use super::*;
use crate::PlayerId;
use crate::players::Input;
use crate::quests::quest_grounds_tests::{first_landmass, opened};
use combat::Action;
use combat::tuning::RESPAWN;
use core::f64::consts::{FRAC_PI_2, TAU};
use movement::{Controls, TUNING};

fn maw() -> Room {
    opened(first_landmass().iter().find(|node| node.id == "maw-shallows").expect("the Maw bakes"))
}

fn boss_of(room: &Room) -> FighterId {
    let boss = room.foes.iter().find(|(_, foe)| foe.brain.rank == Rank::Boss);
    *boss.expect("the Maw's boss stands").0
}

fn centre(room: &Room) -> [f64; 2] {
    room.ring.expect("the Maw rings its boss").centre
}

fn from_centre(room: &Room, at: [f64; 2]) -> f64 {
    let middle = centre(room);
    libm::hypot(at[0] - middle[0], at[1] - middle[1])
}

fn feet(room: &Room, player: PlayerId) -> [f64; 2] {
    let body = room.players[&player].fighter.body;
    [body.x, body.y]
}

/// The side of the ring's middle, west (-1) or east (1), whose line out to past the ring no solid stands on: a player
/// walking in along it meets the boss, not the arena's standing stone.
fn open_side(room: &Room) -> f64 {
    let middle = centre(room);
    let reach = RADIUS_M + 6.0;
    let blocked = |side: f64| {
        let (west, east) = if side < 0.0 { (middle[0] - reach, middle[0]) } else { (middle[0], middle[0] + reach) };
        let across = |block: &&movement::Block| block.min_y <= middle[1] + 1.0 && block.max_y >= middle[1] - 1.0;
        room.blocks.iter().filter(across).any(|block| block.min_x <= east && block.max_x >= west)
    };
    if blocked(-1.0) { 1.0 } else { -1.0 }
}

/// A player stood `out` metres east of the ring's middle, on the ground there.
fn stand_east(room: &mut Room, player: PlayerId, out: f64) {
    let middle = centre(room);
    assert!(room.put_player(player, middle[0] + out, middle[1]));
}

/// Ticks with every player whole and running on the bearings asked (clockwise from north), by their numbers.
fn run(room: &mut Room, ticks: u32, running: &[(PlayerId, f64)]) {
    for _ in 0..ticks {
        for &(player, yaw) in running {
            let controls = Controls { forward: 1.0, yaw, run: true, ..Controls::default() };
            let intent = combat::Intent { controls, ..combat::Intent::default() };
            send(room, player, Input { intent, ..Input::default() });
        }
        for found in room.players.values_mut().filter(|found| !found.fighter.dead()) {
            found.fighter.health = found.fighter.health_max;
        }
        room.tick();
    }
}

/// An input from a player, next in their order.
fn send(room: &mut Room, player: PlayerId, input: Input) {
    let sequence = room.players[&player].received.wrapping_add(1);
    room.input(player, Input { sequence, ..input }).unwrap();
}

/// Waits, the players standing still and whole, until the boss takes `player` as its target; one too far off to be
/// seen strikes it first.
fn provoke(room: &mut Room, player: PlayerId, struck: bool) {
    let boss = boss_of(room);
    if struck {
        let seen = ::foes::Seen::Struck { by: player, verdict: combat::Verdict::Hit { damage: 1.0, grace: 0.0 } };
        ::foes::notice(&mut room.foes.get_mut(&boss).unwrap().brain, boss, &seen, room.clock);
    }
    for _ in 0..900 {
        if room.foes[&boss].brain.target() == Some(player) {
            return;
        }
        run(room, 1, &[]);
    }
    panic!("the boss never turned on the player");
}

fn down(room: &mut Room, player: PlayerId) {
    let fighter = &mut room.players.get_mut(&player).unwrap().fighter;
    (fighter.health, fighter.action) = (0.0, Action::Dead { elapsed: RESPAWN });
}

#[test]
fn the_maws_boss_posts_in_the_middle_of_its_arena_on_ground_its_foes_walk_all_round_it() {
    let room = maw();
    let node = first_landmass().iter().find(|node| node.id == "maw-shallows").unwrap();
    let arena = arena_of(&node.id, node.places.iter().map(|place| (place.name.as_str(), place.at)));
    let arena = arena.expect("its layout names the arena");
    let boss = boss_of(&room);
    let post = room.foes[&boss].brain.home().expect("a post").at;
    assert!(libm::hypot(post[0] - arena[0], post[1] - arena[1]) < 3.0, "{post:?} by {arena:?}");
    assert_eq!(centre(&room), [post[0], post[1]], "the ring stands round the post");
    assert_eq!(room.boss_ring_seen(), None, "down until the fight");
    let section = room.section.clone().unwrap();
    let mesh = room.mesh_at(post);
    for turn in 0..72 {
        let bearing = f64::from(turn) / 72.0 * TAU;
        for share in [0.25, 0.5, 0.75, 1.0] {
            let out = share * RADIUS_M;
            let at = [post[0] + out * libm::sin(bearing), post[1] - out * libm::cos(bearing)];
            let z = room.floor.height_at(at[0], at[1]);
            let near = mesh.nearest_point([at[0], at[1], z]).expect("the arena's mesh");
            assert!(libm::hypot(near[0] - at[0], near[1] - at[1]) < 1.0, "{at:?} is off the mesh");
            assert!(reach::distance_to_ring(&section.ring, at[0], at[1]) > 10.0, "{at:?} is near the edge");
        }
    }
}

#[test]
fn the_ring_rises_as_the_boss_takes_a_player_inside_and_no_one_crosses_it_either_way() {
    let mut room = maw();
    let (inside, late) = (room.join().unwrap(), room.join().unwrap());
    stand_east(&mut room, inside, 12.0);
    stand_east(&mut room, late, 60.0);
    provoke(&mut room, inside, false);
    run(&mut room, 1, &[]);
    let middle = centre(&room);
    assert_eq!(room.boss_ring_seen(), Some([middle[0], middle[1], RADIUS_M]));
    // East for the one inside, west for the one outside: each runs at the wall for ten seconds.
    run(&mut room, 600, &[(inside, FRAC_PI_2), (late, -FRAC_PI_2)]);
    let (held, kept_out) = (from_centre(&room, feet(&room, inside)), from_centre(&room, feet(&room, late)));
    assert!(held <= RADIUS_M - TUNING.radius + 1e-9, "held in at {held}");
    assert!(held > RADIUS_M - 2.0, "and at the wall, {held}");
    assert!(kept_out >= RADIUS_M + TUNING.radius - 1e-9, "kept out at {kept_out}");
    let boss = boss_of(&room);
    assert!(!room.foes[&boss].brain.returning(), "the boss fights on at the ring's edge");
    assert_eq!(room.foes[&boss].brain.target(), Some(inside));
    let (from, to) = ([middle[0], middle[1], 6.0], [middle[0] + 40.0, middle[1], 6.0]);
    assert!(room.floor.line_walled(from, to), "no look, blow or noise crosses it");
    assert!(room.floor.wall_entry(from, to).is_some_and(|share| (share * 40.0 - 28.0).abs() < 1e-9), "nor a shot");
    let called = room.on_callers_side(middle, [middle[0] + 30.0, middle[1], 5.0]);
    assert!(from_centre(&room, [called[0], called[1]]) < RADIUS_M, "a call stands on its caller's side");
}

#[test]
fn a_player_down_inside_waits_on_an_ally_and_the_ring_falls_once_no_one_living_is_left_inside() {
    let mut room = maw();
    let (first, second) = (room.join().unwrap(), room.join().unwrap());
    stand_east(&mut room, first, 10.0);
    stand_east(&mut room, second, 14.0);
    provoke(&mut room, first, true);
    run(&mut room, 1, &[]);
    down(&mut room, first);
    run(&mut room, 1, &[]);
    assert!(room.boss_ring_seen().is_some(), "an ally still stands inside");
    assert!(room.darkness_for(first), "inside a standing ring no one fallen respawns by their own ask");
    send(&mut room, first, Input { respawn: true, ..Input::default() });
    run(&mut room, 1, &[]);
    assert!(room.players[&first].fighter.dead(), "the respawn is refused");
    down(&mut room, second);
    run(&mut room, 1, &[]);
    assert_eq!(room.boss_ring_seen(), None, "the company down, the ring falls");
    assert!(!room.darkness_for(first), "and they may respawn");
    let boss = boss_of(&room);
    let went_home = (0..1200).any(|_| {
        run(&mut room, 1, &[]);
        room.foes[&boss].brain.returning()
    });
    assert!(went_home && room.foes[&boss].brain.phase() == 1, "the boss goes home, its fight to start afresh");
}

#[test]
fn the_ring_falls_with_its_boss_and_never_rises_while_he_fights_from_past_its_line() {
    let mut room = maw();
    let player = room.join().unwrap();
    stand_east(&mut room, player, 12.0);
    provoke(&mut room, player, false);
    run(&mut room, 1, &[]);
    assert!(room.boss_ring_seen().is_some());
    let boss = boss_of(&room);
    room.foes.get_mut(&boss).unwrap().fighter.action = Action::Dead { elapsed: 0 };
    run(&mut room, 1, &[]);
    assert_eq!(room.boss_ring_seen(), None, "it falls with him");
    let mut room = maw();
    let player = room.join().unwrap();
    stand_east(&mut room, player, RADIUS_M + 6.0);
    provoke(&mut room, player, true);
    run(&mut room, 60, &[]);
    assert_eq!(room.boss_ring_seen(), None, "no one living inside: no ring");
    let middle = centre(&room);
    let spot = [middle[0] + 40.0, middle[1], 3.0];
    assert_eq!(room.on_callers_side(middle, spot), spot, "with no ring, a call stands where it is put");
}

#[test]
fn a_boss_fighting_one_outside_as_another_steps_in_lets_the_one_outside_go_and_fights_on_inside() {
    let mut room = maw();
    let (outside, inside) = (room.join().unwrap(), room.join().unwrap());
    // The one inside walks in from the side, west or east, where the arena's standing stone is not in its way.
    let side = open_side(&room);
    stand_east(&mut room, outside, -side * (RADIUS_M + 6.0));
    stand_east(&mut room, inside, side * (RADIUS_M + 6.0));
    provoke(&mut room, outside, true);
    let (boss, toward) = (boss_of(&room), -side * FRAC_PI_2);
    // The one inside walks in while the boss fights the one outside: the ring rises between them.
    let rose = (0..600).any(|_| {
        run(&mut room, 1, &[(inside, toward)]);
        room.boss_ring_seen().is_some()
    });
    assert!(rose, "the ring rose as a living player stepped in");
    let phase = room.foes[&boss].brain.phase();
    // The one outside let go, the one inside walks on toward the boss until it takes them.
    let took = (0..900).any(|_| {
        run(&mut room, 1, &[(inside, toward)]);
        assert!(!room.foes[&boss].brain.returning(), "never home while the ring stands");
        assert_ne!(room.foes[&boss].brain.target(), Some(outside), "the one outside is let go");
        room.foes[&boss].brain.target() == Some(inside)
    });
    assert!(took && room.foes[&boss].brain.phase() >= phase, "it takes the one inside, its fight kept");
}

#[test]
fn no_spell_leap_burst_or_heal_reaches_across_a_standing_ring() {
    let mut room = maw();
    let (inside, outside) = (room.join().unwrap(), room.join().unwrap());
    stand_east(&mut room, inside, 12.0);
    stand_east(&mut room, outside, RADIUS_M + 3.0);
    provoke(&mut room, inside, false);
    run(&mut room, 1, &[]);
    assert!(room.boss_ring_seen().is_some());
    let middle = centre(&room);
    let z = room.floor.height_at(middle[0], middle[1]);
    let from_outside = [middle[0] + RADIUS_M + 3.0, middle[1], z];
    let boss = boss_of(&room);
    assert!(!room.foes_near(from_outside, 60.0, 20.0).contains(&boss), "a burst outside takes no foe inside");
    let toward_boss = room.foes[&boss].fighter.chest();
    let seeks = room.sought_along(from_outside, toward_boss, 60.0, 60.0);
    assert_eq!(seeks, None, "a seeking spell outside seeks none inside");
    let from_inside = [middle[0], middle[1], z];
    assert!(room.foes_near(from_inside, 60.0, 20.0).contains(&boss), "one inside takes the boss");
    let healed = room.players_near(from_inside, 60.0);
    assert!(healed.contains(&inside) && !healed.contains(&outside), "a heal inside reaches only those inside");
}

#[test]
fn the_ring_waits_while_a_foe_the_boss_called_stands_outside_its_line() {
    let mut room = maw();
    let (outside, inside) = (room.join().unwrap(), room.join().unwrap());
    stand_east(&mut room, outside, RADIUS_M + 6.0);
    stand_east(&mut room, inside, -(RADIUS_M + 6.0));
    provoke(&mut room, outside, true);
    let boss = boss_of(&room);
    let middle = centre(&room);
    let spot = [middle[0] + RADIUS_M + 12.0, middle[1], room.floor.height_at(middle[0] + RADIUS_M + 12.0, middle[1])];
    let called = room.stand_foe(::foes::foe_type(2).unwrap(), Rank::Minor, spot, 0.0, Some(boss));
    room.foes.get_mut(&called).unwrap().caller = Some(boss);
    stand_east(&mut room, inside, -10.0);
    run(&mut room, 1, &[]);
    assert_eq!(room.boss_ring_seen(), None, "not while one he called stands outside");
}
