//! A line at the water crosses in each snapshot on land, whole, as the room's own angling makes it; none is sent
//! while no line is out.

use crate::wire::overlook::wire as messages;
use crate::{Snapshot, snapshot_bytes};
use room::angling::{Pond, ROD_HELD};
use room::{Input, PlayerId, Room};

/// The Test Ground with a pond north of its spawn and a player holding the rod who has held Use a second facing it
/// and let go: their line is in the air.
fn cast() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.set_pond(Some(Pond { corners: [[-5.0, -20.0], [5.0, -2.0]], surface: 0.0 }));
    let player = room.join().expect("a room with space");
    let mut character = gear::Character::starting();
    character.take_rod();
    assert!(room.restore_character(player, &character.to_json()));
    for sequence in 1..=61 {
        let rod = if sequence <= 60 { ROD_HELD } else { 0 };
        room.input(player, Input { sequence, seen: room.clock(), rod, ..Input::default() }).expect("taken");
        room.tick();
    }
    (room, player)
}

#[test]
fn a_line_crosses_in_its_snapshot_whole_and_none_is_sent_without_one() {
    let (room, player) = cast();
    let none = crate::public_wire_tests::public();
    let plain = Snapshot { public: None, ..crate::protocol_tests::snapshot(&[], &[], (&[], &[], &[]), &none) };
    let anglers = room.anglers_seen();
    assert_eq!(anglers.len(), 1);
    let bytes = snapshot_bytes(&Snapshot { anglers: &anglers, ..plain });
    // The client's test reads these bytes back (`anglerMessages.test.ts`).
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).unwrap();
    std::fs::write(format!("{folder}/anglers.bin"), &bytes).unwrap();
    let seen = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").snapshot().expect("a snapshot");
    let read = seen.anglers().expect("sent").get(0);
    assert_eq!(read.player(), player);
    assert_eq!(read.act().expect("its act").iter().collect::<Vec<_>>(), anglers[0].act, "every number exact");
    assert_eq!(read.caught(), -1, "nothing up yet");
    let bare = snapshot_bytes(&plain);
    let seen = flatbuffers::root::<messages::FromRoom>(&bare).expect("a message").snapshot().expect("a snapshot");
    assert!(seen.anglers().is_none(), "none sent");
}
