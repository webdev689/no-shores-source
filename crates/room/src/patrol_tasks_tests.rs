//! A patrol beacon's task: taken at the beacon alone, one at a time and another each time, counted as the room
//! counts a bounty, and paid as it is done.

use super::*;
use crate::asks::Asked;

/// A room with two patrol beacons, one beside where players join and one far off, and a player in it.
fn patrolled() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_beacons(vec![[1.5, 0.0], [200.0, 0.0]]);
    let player = room.join().expect("a room with space");
    (room, player)
}

/// Asks the room for a patrol task at `beacon` as the page does, and its answer.
fn take(room: &mut Room, player: PlayerId, beacon: u8, sequence: u32) -> u8 {
    for _ in 0..crate::asks::ASK_EVERY_TICKS {
        room.tick();
    }
    let ask = Some(Asked::TakePatrol { beacon });
    room.input(player, crate::Input { sequence, ask, seen: room.clock(), ..crate::Input::default() }).unwrap();
    room.tick();
    room.player(player).expect("in").answer
}

#[test]
fn a_task_is_taken_at_a_beacon_within_reach_once_the_character_is_known_and_another_each_time() {
    let (mut room, player) = patrolled();
    assert_eq!(take(&mut room, player, 0, 1), NOT_YET, "the room does not yet know whose character it holds");
    room.none_kept(player);
    assert_eq!(take(&mut room, player, 1, 2), OUT_OF_REACH, "a beacon 200 m off");
    assert_eq!(take(&mut room, player, 7, 3), OUT_OF_REACH, "a beacon the zone has not");
    assert_eq!(take(&mut room, player, 0, 4), PATROL_TAKEN);
    let first = room.player(player).expect("in").patrol.task.expect("a task held");
    assert_eq!(first.1, 0, "counted from none");
    assert_eq!(take(&mut room, player, 0, 5), PATROL_TAKEN);
    let second = room.player(player).expect("in").patrol.task.expect("a task held");
    assert_ne!(second.0, first.0, "another than the one held");
}

#[test]
fn a_task_counts_what_the_room_sees_and_pays_a_third_of_a_bounty_as_it_is_done() {
    let (mut room, player) = patrolled();
    room.none_kept(player);
    room.players.get_mut(&player).expect("in").patrol.task = Some((0, 0));
    let felled = Feat::Felled { faction: 1, rank: 0, island: None };
    room.saw(player, &Feat::Gathered { resource: Some(0) });
    assert_eq!(room.player(player).expect("in").patrol.task, Some((0, 0)), "a gather is no foe felled");
    let before = room.player(player).expect("in").character.clone();
    for _ in 0..11 {
        room.saw(player, &felled);
    }
    assert_eq!(room.player(player).expect("in").patrol.task, Some((0, 11)));
    room.saw(player, &felled);
    let after = &room.player(player).expect("in");
    assert_eq!(after.patrol, Patrol { task: None, done: 1 }, "done, let go and counted");
    let (xp, aurem) = patrol_pay(before.level());
    let (bounty_xp, _) = gear::bounties::bounty_pay(before.level(), 1);
    assert!(xp > 0 && xp == bounty_xp / 3, "a third of a first tier bounty: {xp} of {bounty_xp}");
    assert_eq!(after.character.materials.aurem, before.materials.aurem + aurem);
    assert!(after.character.xp > before.xp, "and its XP");
}
