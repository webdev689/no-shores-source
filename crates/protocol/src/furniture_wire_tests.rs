//! The furniture a player holds and the unique pieces they have found across the wire, and the bytes the page's test
//! reads.

use super::gear_bytes;
use crate::messages;
use gear::furniture::{catalogue, uniques};
use room::{PlayerId, Room};

/// A room's player who holds three beds and a chair, has found the Squall Banner, and holds 1,000 Aurem.
fn furnished() -> (Room, PlayerId) {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let mut character = gear::Character::starting();
    character.furniture.insert("bed".to_owned(), 3);
    character.furniture.insert("chair".to_owned(), 1);
    assert!(character.find_unique("squall-banner"));
    character.materials.aurem = 1_000;
    assert!(room.restore_character(player, &character.to_json()));
    (room, player)
}

#[test]
fn the_furniture_held_and_the_unique_pieces_found_cross_whole() {
    let (room, player) = furnished();
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = messages::root_as_from_room(&bytes).expect("read").gear().expect("gear");
    let held: Vec<u16> = gear.furniture().expect("furniture").iter().collect();
    assert_eq!(held.len(), catalogue().len(), "every piece's count, in the catalogue's order");
    let place = |id: &str| catalogue().iter().position(|piece| piece.id == id).expect("in the catalogue");
    assert_eq!((held[place("bed")], held[place("chair")]), (3, 1));
    assert_eq!(held.iter().map(|count| u32::from(*count)).sum::<u32>(), 4, "nothing else held");
    let found: Vec<u16> = gear.uniques().expect("uniques").iter().collect();
    let banner = uniques().iter().position(|unique| unique.id == "squall-banner").expect("in the list");
    assert_eq!(found, [u16::try_from(banner).expect("few")]);
}

/// The client's test reads these bytes (`furnitureWares.test.ts`).
#[test]
fn the_furnished_gear_for_the_clients_test_is_written() {
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let (room, player) = furnished();
    std::fs::write(format!("{folder}/gear_furniture.bin"), gear_bytes(&room, player).expect("written"))
        .expect("written");
}

/// Each ordinary piece's price as the Cabinetmaker charges it, by id, for the page's test to hold `decorPrice` to
/// (`furnitureWares.test.ts`).
#[test]
fn the_cabinetmakers_prices_are_written_for_the_page() {
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    let prices: Vec<String> = catalogue()
        .iter()
        .map(|piece| format!("\"{}\":{}", piece.id, gear::furniture::furniture_price(piece)))
        .collect();
    std::fs::write(format!("{folder}/furniture_prices.json"), format!("{{{}}}", prices.join(","))).expect("written");
}
