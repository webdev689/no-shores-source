//! A town's social node serves its keepers' counters as the bake writes them from its stations (`bake::counters_of`):
//! Underbough's Mage, vault and mail, each at its counter.

use super::open_node;
use crate::on_land;
use city::stations::{Station, StationKind};
use room::asks::{Counter, CounterKind};
use serde_json::json;

#[test]
fn a_towns_node_serves_the_mage_the_vault_and_the_mail_at_their_counters() {
    let station = |kind, counter| Station { kind, keeper: counter, facing: 0.0, counter };
    let stations = [
        station(StationKind::Mage, [3.0, 0.0]),
        station(StationKind::Vault, [0.0, 4.0]),
        station(StationKind::Mail, [-5.0, 0.0]),
    ];
    let grid = |value: f64| {
        json!({ "width": 4, "height": 4, "left_m": -2000.0, "top_m": -2000.0, "cell_m": 1000.0,
            "first_column": 0, "first_row": 0, "data": vec![value; 16] })
    };
    let node = json!({ "id": "underbough", "kind": "social", "name": "Underbough", "continent": "continent-1",
        "ring": [[-50.0, -50.0], [50.0, -50.0], [50.0, 50.0], [-50.0, 50.0]], "spawns": [[0.0, 0.0]],
        "bounds": [-150.0, -150.0, 150.0, 150.0],
        "ground": { "land": grid(10.0), "lake_level": vec![0.0; 16], "rivers": [], "roads": [], "towns": [],
            "coast": grid(5000.0), "across": grid(-50.0), "pads": [], "seed": 7 },
        "boxes": [], "counters": bake::counters_of(&stations) });
    assert!(open_node(node.to_string().as_bytes()));
    let served = on_land(|room| room.counters.clone()).flatten().expect("a social node serves counters");
    assert_eq!(
        served,
        [
            Counter { kind: CounterKind::Mage, at: [3.0, 0.0] },
            Counter { kind: CounterKind::Vault, at: [0.0, 4.0] },
            Counter { kind: CounterKind::Mail, at: [-5.0, 0.0] },
        ]
    );
}
