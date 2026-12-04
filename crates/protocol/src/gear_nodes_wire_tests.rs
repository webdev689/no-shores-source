//! The nodes as the gear message carries them: each by its number, place, skill and look, and those a full stock
//! refuses.

use super::*;
use room::Room;
use room::gather::{Look, MaterialNode};

/// A node whose every material the stock is full of, with nothing asking for a gather, is sent as full, by its number:
/// written for the client's test (`gear_full.bin`), a pile of Cairn Iron full and one of Goldgrass Seed not.
#[test]
fn a_node_the_stock_is_full_for_is_sent_and_written_for_the_clients_test() {
    let mut character = gear::Character::starting();
    let most = gear::character::STOCK_MOST;
    for resource in 0..gear::catalogue::catalogue().resources.len() {
        character.materials.add(gear::character::Stuff::Resource(resource), most);
    }
    character.materials.ship.add(gear::ship::materials::ShipMaterial::Iron, most);
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    room.furnish(
        None,
        vec![MaterialNode::of_resource([0.0, 1.5, 0.0], 1), MaterialNode::of_resource([9.0, 1.5, 0.0], 4)],
    );
    let player = room.join().expect("a room with space");
    assert!(room.restore_character(player, &character.to_json()));
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").gear().expect("the gear");
    assert_eq!(gear.full().map(|full| full.iter().collect::<Vec<u8>>()), Some(vec![0]), "the quarry; canvas is reaped");
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/gear_full.bin"), bytes).expect("written");
}

/// Each node standing for the player crosses as seven numbers: its number, x, y, the resource its pile pictures (255
/// for none), its skill, its placement in its island's plan (-1 for none) and its foot's height. Written for the
/// client's test (`gear_nodes.bin`): a pile of Goldgrass Seed reaped, a tree of a plan's dressing felled, and a pond
/// fished, drawn as nothing but its water.
#[test]
fn each_node_crosses_with_its_skill_and_its_look_and_is_written_for_the_clients_test() {
    let mut room = Room::new(Vec::new(), (0.0, 0.0));
    let tree =
        MaterialNode { x: -3.5, y: 4.25, z: 0.0, skill: gear::skills::Skill::Forestry, look: Look::Placement(7) };
    let pond = MaterialNode { x: 6.0, y: -2.0, z: 9.5, skill: gear::skills::Skill::Fishing, look: Look::Water(3) };
    room.furnish(None, vec![MaterialNode::of_resource([1.5, 2.0, 0.25], 4), tree, pond]);
    let player = room.join().expect("a room with space");
    let bytes = gear_bytes(&room, player).expect("a player of the room");
    let gear = flatbuffers::root::<messages::FromRoom>(&bytes).expect("a message").gear().expect("the gear");
    let nodes: Vec<f64> = gear.nodes().expect("nodes").iter().collect();
    let numbers = [[0.0, 1.5, 2.0, 4.0, 2.0, -1.0, 0.25], [1.0, -3.5, 4.25, 255.0, 0.0, 7.0, 0.0]];
    assert_eq!(nodes, [numbers.as_flattened(), &[2.0, 6.0, -2.0, 255.0, 3.0, -1.0, 9.5]].concat());
    let folder = concat!(env!("CARGO_MANIFEST_DIR"), "/../../target/protocol");
    std::fs::create_dir_all(folder).expect("the folder");
    std::fs::write(format!("{folder}/gear_nodes.bin"), bytes).expect("written");
}
