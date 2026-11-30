//! A patrol's node file names its breakables to its room, as the bake writes them and as a page alone writes them
//! from its layout: the room lays each, a barrel walls a body walking into it, and every snapshot carries a bit for
//! each.

use super::open_node;
use crate::{room_join, room_tick, snapshot};
use protocol::wire::overlook::wire as messages;
use serde_json::json;

/// A patrol 100 m square on flat land 10 m up, with a barrel 3 m north of its spawn, laid as its layout lists it.
fn node_with_a_barrel() -> String {
    let grid = |value: f64| {
        json!({ "width": 4, "height": 4, "left_m": -2000.0, "top_m": -2000.0, "cell_m": 1000.0,
            "first_column": 0, "first_row": 0, "data": vec![value; 16] })
    };
    let barrel = [-0.3, -3.3, 0.3, -2.7, 10.9, 10.0];
    json!({ "id": "glade", "kind": "patrol", "name": "The Glade", "continent": "square",
        "ring": [[-50.0, -50.0], [50.0, -50.0], [50.0, 50.0], [-50.0, 50.0]], "spawns": [[0.0, 0.0]],
        "bounds": [-150.0, -150.0, 150.0, 150.0],
        "ground": { "land": grid(10.0), "lake_level": vec![0.0; 16], "rivers": [], "roads": [], "towns": [],
            "coast": grid(5000.0), "across": grid(-50.0), "pads": [], "seed": 7 },
        "boxes": [barrel],
        "breakables": [{ "kind": 3, "at": [-0.3, -3.3, 0.3, -2.7, 10.0, 10.9], "boxes": [barrel] }] })
    .to_string()
}

#[test]
fn a_patrols_node_file_lays_its_breakables_in_its_room_and_its_snapshots_carry_a_bit_each() {
    assert!(open_node(node_with_a_barrel().as_bytes()));
    let player = room_join();
    room_tick();
    let bytes = snapshot(player);
    let seen = messages::root_as_from_room(&bytes).unwrap().snapshot().unwrap();
    let broken: Vec<u8> = seen.broken().map(|bits| bits.iter().collect()).unwrap_or_default();
    assert_eq!(broken, [0], "one breakable, standing");
}
