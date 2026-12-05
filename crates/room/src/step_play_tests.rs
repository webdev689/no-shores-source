//! A tail's alarm in a room, the file's own goal on places a test lays: stood within the room's cap on foes, and
//! stood again after a rejoin dropping nothing; and a place's mesh, the node's own where its square holds it, one
//! baked a tick.

use super::*;
use crate::garrison::garrison_tests::baked_ground;
use crate::quests::quests_tests::{joined, living, node_room, on_goal, run};
use crate::steps::steps_tests::step_of;
use gear::quests::GoalKind;

/// A room of the file's tail with an alarm, its places a test lays, and a player on it.
fn alarmed() -> (Room, PlayerId) {
    let (key, goal) = step_of(GoalKind::Tail, |goal| matches!(goal, Goal::Tail(tail) if !tail.alarm.is_empty()));
    let Goal::Tail(tail) = &goal.goal else { unreachable!("a tail") };
    let places = [(tail.from.as_str(), [0.0, 10.0], 20.0), (tail.to.as_str(), [0.0, -60.0], 20.0)];
    let mut room = node_room(&tail.node, &places);
    let player = joined(&mut room, &on_goal(key), [0.0, 30.0]);
    (room, player)
}

/// Walks the player onto their tail's figure until its alarm stands: its foes.
fn alarm(room: &mut Room, player: PlayerId) -> Vec<FighterId> {
    for _ in 0..1200 {
        if !living(room).is_empty() {
            break;
        }
        if let Some(at) = room.step_seen(player).figures.get(1..3).map(|at| [at[0], at[1] + 2.0]) {
            crate::quests::quests_tests::stand_at(room, player, at);
        }
        run(room, 1);
    }
    living(room)
}

#[test]
fn a_tails_alarm_stands_only_within_the_rooms_cap_on_foes() {
    let (mut room, player) = alarmed();
    room.foes_most = 1;
    assert!(alarm(&mut room, player).is_empty(), "no room for it: none stands");
    let state = room.step_seen(player).figures[5] as u8;
    assert!(state != crate::steps::HELD, "it waits for room, never held with none standing");
    room.foes_most = crate::NODE_FOES_MOST;
    assert!(!alarm(&mut room, player).is_empty(), "room: it stands");
    assert_eq!(room.step_seen(player).figures[5] as u8, crate::steps::HELD, "and holds its figure");
}

#[test]
fn a_tails_alarm_fought_before_a_rejoin_drops_nothing_again() {
    let (mut room, player) = alarmed();
    let first = alarm(&mut room, player);
    assert!(!first.is_empty() && first.iter().all(|id| !room.quests.spoilless.contains(id)), "its first alarm drops");
    let kept = gear::Character::from_json(&room.kept_character(player).expect("kept")).expect("a character");
    room.leave(player);
    run(&mut room, 2);
    let back = joined(&mut room, &kept, [0.0, 30.0]);
    let again = alarm(&mut room, back);
    assert!(!again.is_empty() && again.iter().all(|id| room.quests.spoilless.contains(id)), "fought before: nothing");
}

#[test]
fn a_places_mesh_is_the_nodes_own_where_its_square_holds_it_else_baked_a_slice_a_tick_and_kept() {
    let mut room = node_room("elsewhere", &[]);
    let square = room.quests.square.expect("the node's square");
    let middle = [(square.min_x + square.max_x) / 2.0, (square.min_y + square.max_y) / 2.0];
    let place = |name: &str, at: [f64; 2]| Place { name: name.to_owned(), at, radius: 30.0 };
    let (home, east) = (place("Home", middle), place("East", [150.0, 0.0]));
    assert_eq!(room.ground_of(&home, 30.0), Some(0), "the node's own: its square holds all 30 m round the place");
    assert_eq!(room.ground_of(&home, 40.0), None, "not all 40 m round it: one round the place begun");
    assert_eq!(room.ground_of(&home, 40.0), None, "no second slice this tick");
    // The bake under way goes on whichever place asks, and East waits its turn till it is whole.
    let mut slices = 1;
    loop {
        room.clock += 1;
        slices += 1;
        if room.place_grounds() == 1 {
            break;
        }
        assert_eq!(room.ground_of(&east, 30.0), None, "East waits while Home's is baked");
    }
    assert!(slices > 3, "Home's baked over {slices} ticks, not in one");
    assert_eq!(room.ground_of(&home, 40.0), Some(1), "kept");
    assert_eq!(baked_ground(&mut room, &east, 30.0), 2);
    assert_eq!(room.ground_of(&home, 40.0), Some(1), "still kept");
    // A place named as another but standing elsewhere is not stood on the other's mesh.
    let twin = place("East", [-150.0, 0.0]);
    assert_eq!(baked_ground(&mut room, &twin, 30.0), 3, "a mesh round it, not East's");
    assert_eq!(room.place_grounds(), 3);
}
