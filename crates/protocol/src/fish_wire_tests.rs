//! A player's fish, their biggest and the rod across the wire, and the bytes the page's test reads.

use super::gear_bytes;
use crate::messages;
use room::{PlayerId, Room};

/// A room's player who holds the rod and has landed two Copper Bream, the bigger 44 cm, and a trophy Storm Marlin; who
/// has bought the Driftwood and the Gilded skins from the Angler, and wears the Gilded.
fn fished() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let mut character = gear::Character::starting();
    assert!(character.take_rod());
    character.land_fish(5, 31);
    character.land_fish(5, 44);
    character.land_fish(18, 488);
    character.catches.skins = vec!["driftwood".to_owned(), "gilded".to_owned()];
    character.catches.rod_skin = gear::angler::skin_number("gilded").expect("a skin");
    assert!(room.restore_character(player, &character.to_json()));
    (room, player)
}

#[test]
fn the_fish_their_biggest_and_the_rod_cross_whole() {
    let (room, player) = fished();
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = messages::root_as_from_room(&bytes).expect("read").gear().expect("gear");
    let counts: Vec<u16> = gear.fish().expect("fish").iter().collect();
    let biggest: Vec<u16> = gear.fish_biggest().expect("biggest").iter().collect();
    assert_eq!(counts.len(), fishing::fish().len(), "every kind's count, in the table's order");
    assert_eq!((counts[5], biggest[5], counts[18], biggest[18]), (2, 44, 1, 488));
    assert_eq!(counts.iter().map(|count| u32::from(*count)).sum::<u32>(), 3);
    assert!(gear.rod());
    assert_eq!(gear.rod_skin(), 5);
    assert_eq!(gear.rod_skins().expect("skins").iter().collect::<Vec<u16>>(), vec![1, 5]);
}

/// The client's test reads these bytes (`fishMessages.test.ts`).
#[test]
fn the_fished_gear_for_the_clients_test_is_written() {
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let (room, player) = fished();
    std::fs::write(format!("{folder}/gear_fish.bin"), gear_bytes(&room, player).expect("written")).expect("written");
}
