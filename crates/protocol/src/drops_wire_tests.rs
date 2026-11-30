//! The drops lying for a player on the wire: what each is and where it lies, and an item lying as itself.

use crate::gear_wire::gear_bytes;
use crate::messages;
use gear::{Rarity, Slot, Vestige};
use room::{Dropped, Room};

#[test]
fn a_drop_lying_for_a_player_crosses_with_what_it_is_and_where_it_lies() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let vestige = Vestige::new(3, Rarity::Rare, Slot::Torso, 7);
    room.lay_drop(player, Dropped::Vestige(vestige), [4.0, -6.0, 0.5]);
    room.lay_drop(player, Dropped::AmmoBox, [1.0, 1.0, 0.0]);
    room.lay_drop(player, Dropped::Chest { tier: 4, level: 9 }, [2.0, 1.0, 0.0]);
    room.tick();
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").gear().expect("the gear");
    let drops: Vec<_> = gear.drops().expect("drops").iter().collect();
    assert_eq!(drops.len(), 3);
    assert_eq!((drops[2].kind(), drops[2].tier(), drops[0].tier()), (3, 4, 0), "a heroic chest with the bonus");
    assert_eq!((drops[0].id(), drops[0].rarity(), drops[0].slot(), drops[0].kind()), (3, 2, Slot::Torso as u8, 0));
    assert_eq!(drops[0].at().map(|at| at.iter().collect::<Vec<_>>()), Some(vec![4.0, -6.0, 0.5]));
    assert_eq!(drops[0].from().map(|from| from.iter().collect::<Vec<_>>()), Some(vec![4.0, -6.0, 0.5]));
    let crystal = u8::try_from(room::VESTIGE_REST_TICKS - 1).expect("a tick");
    assert_eq!(drops[0].flying(), crystal, "a Vestige, a tick into its longer flight");
    let flying = u8::try_from(room::AMMO_REST_TICKS - 1).expect("a tick");
    assert_eq!((drops[1].kind(), drops[1].flying()), (1, flying), "a box, a tick into its flight");
}

#[test]
fn an_item_lying_as_itself_crosses_as_the_item_with_its_colour_and_slot() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let player = room.join().expect("a room with space");
    let mut sword = gear::Item::new(0, gear::Kind::Sword, Rarity::Normal, 9, Slot::Melee);
    sword.name = 3;
    room.lay_drop(player, Dropped::Item(sword, 9), [4.0, -6.0, 0.5]);
    room.lay_drop(player, Dropped::AmmoBox, [1.0, 1.0, 0.0]);
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").gear().expect("the gear");
    let drops: Vec<_> = gear.drops().expect("drops").iter().collect();
    assert_eq!((drops[0].kind(), drops[0].rarity(), drops[0].slot()), (4, Rarity::Normal as u8, Slot::Melee as u8));
    let item = drops[0].item().expect("the item itself");
    assert_eq!((item.kind(), item.name(), item.level()), (gear::Kind::Sword as u8, 3, 9), "its kind and look roll");
    assert!(drops[1].item().is_none(), "a box holds no item");
    let flying = u8::try_from(room::VESTIGE_REST_TICKS).expect("a tick");
    assert_eq!(drops[0].flying(), flying, "it flies as a Vestige does");
}
