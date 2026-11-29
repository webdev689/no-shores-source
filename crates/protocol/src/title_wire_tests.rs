//! The titles, the triumphs' progress and the Compendium's record across the wire, and the bytes the page's test reads.

use super::gear_bytes;
use crate::messages;
use gear::triumphs::{Moment, triumphs};
use room::{PlayerId, Room};

/// A room's player who has earned Saltwarden and Fathomless, wears Saltwarden, has gathered brineglass twice and
/// holds Aurem.
fn titled() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let mut character = gear::Character::starting();
    character.titles = vec!["saltwarden".to_owned(), "fathomless".to_owned()];
    character.title = "saltwarden".to_owned();
    for _ in 0..2 {
        character.count(&Moment::new("gathered", &[("resource", "brineglass")]));
    }
    character.materials.add_aurem(50);
    assert!(room.restore_character(player, &character.to_json()));
    (room, player)
}

#[test]
fn the_titles_the_progress_and_the_record_cross_whole() {
    let (room, player) = titled();
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = messages::root_as_from_room(&bytes).expect("read").gear().expect("gear");
    let titles: Vec<u8> = gear.titles().expect("titles").iter().collect();
    assert_eq!(titles, [2, 0], "Saltwarden and Fathomless by their places in the file");
    assert_eq!(gear.title(), 3, "Saltwarden's place plus one");
    let progress: Vec<u32> = gear.triumphs().expect("triumphs").iter().collect();
    assert_eq!(progress.len(), triumphs().count(), "every triumph's, in the file's order");
    let brineglass = triumphs().position(|triumph| triumph.id == "brineglass").expect("in the file");
    assert_eq!(progress[brineglass], 2);
    assert_eq!(progress.iter().sum::<u32>(), 2, "nothing else counted");
    let collected: Vec<&str> = gear.collected().expect("collected").iter().collect();
    assert!(collected.contains(&"material:aurem"), "{collected:?}");
}

/// The client's test reads these bytes (`gearMessages.test.ts`).
#[test]
fn the_titled_gear_for_the_clients_test_is_written() {
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let (room, player) = titled();
    std::fs::write(format!("{folder}/gear_titles.bin"), gear_bytes(&room, player).expect("written")).expect("written");
}
