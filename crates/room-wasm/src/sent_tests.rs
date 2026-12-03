//! A land room's snapshot cut for a viewer by what their screen last showed: here, the horses.

use super::Sent;
use protocol::wire::overlook::wire as messages;
use room::{PlayerId, Room};

/// How many horses a snapshot sends, and the tick it is built on.
fn horses_in(bytes: &[u8]) -> (usize, u64) {
    let snapshot = messages::root_as_from_room(bytes).unwrap().snapshot().unwrap();
    (snapshot.horses().map_or(0, |horses| horses.len()), snapshot.base())
}

/// One input riding or on foot, its screen having shown the room's last tick, and a tick.
fn ride(room: &mut Room, player: PlayerId, sequence: u32, mounted: bool) {
    let mut input = room::Input { sequence, seen: room.clock(), ..room::Input::default() };
    input.intent.controls.mounted = mounted;
    room.input(player, input).unwrap();
    room.tick();
}

#[test]
fn horses_are_sent_as_they_change_left_out_while_they_stand_as_the_bases_and_whole_once_none_stands() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let rider = room.join().unwrap();
    let mut character = gear::Character::starting();
    let id = character.take_id();
    let worn = gear::character::At::Worn(gear::kinds::Slot::Mount);
    character.items.insert(id, (gear::horses::horse(id, gear::horses::FIRST_HORSE).unwrap(), worn));
    assert!(room.restore_character(rider, &character.to_json()));
    let mut sent = Sent::around([0.0, 0.0]);
    ride(&mut room, rider, 1, true);
    ride(&mut room, rider, 2, false);
    assert_eq!(horses_in(&sent.snapshot_for(&mut room, rider)), (1, 0), "got down: the horse standing, whole");
    ride(&mut room, rider, 3, false);
    let (horses, base) = horses_in(&sent.snapshot_for(&mut room, rider));
    assert!(horses == 0 && base > 0, "standing as the base's, left out");
    ride(&mut room, rider, 4, true);
    assert_eq!(horses_in(&sent.snapshot_for(&mut room, rider)), (0, 0), "ridden again, none stands: sent whole");
}

#[test]
fn a_viewer_is_sent_their_own_line_and_those_cast_near_them() {
    let line = |player, x| room::angling::AnglerSeen {
        player,
        act: Vec::new(),
        from: [x, 0.0, 0.0],
        caught: -1,
        size_cm: 0,
        trophy: false,
        record: false,
        skin: 0,
    };
    let all = [line(1, 500.0), line(2, 20.0), line(3, 400.0)];
    let sent = |viewer, body| super::lines_near(&all, viewer, body).iter().map(|seen| seen.player).collect::<Vec<_>>();
    assert_eq!(sent(1, Some([0.0, 0.0])), [1, 2], "their own, however far, and the one 20 m off");
    assert_eq!(sent(9, None), Vec::<PlayerId>::new(), "a viewer not standing in the room is sent none");
}
