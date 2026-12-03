//! An explore hub's layout: a drawn social node laid as a section to walk, its claim whole, its players arriving at
//! the spawns it was drawn with and walking a lane from the first of them in to its middle. It carves nothing, so it
//! leaves the land as it lies but for the lane's bed.

use crate::paths::{Path, Tier};
use crate::{Layout, claim_of, middle_of};
use land::exact::seed_of;
use land::sculpts::Sculpt;
use land::sites::Node;

/// A drawn social node's layout: its section its claim, its spawns as drawn, and a lane from its first spawn to the
/// middle of its claim. Its sculpt claims no land.
#[must_use]
pub fn laid(node: &Node) -> Layout {
    let spawns: Vec<[f64; 2]> = node.spawns.iter().map(|point| [point.x as f64, point.y as f64]).collect();
    let lane = spawns.first().map(|&arrival| Path {
        tier: Tier::Track,
        points: vec![arrival, middle_of(node)],
        crossings: Vec::new(),
        heights: Vec::new(),
    });
    let sculpt = Sculpt {
        claim: Vec::new(),
        floors: Vec::new(),
        outcrops: Vec::new(),
        rise: 0.0,
        seed: seed_of(0x1A70, &node.id),
        climbs: Vec::new(),
        runs: Vec::new(),
        wings: Vec::new(),
        levels: Vec::new(),
        terraced: false,
        roofed: Vec::new(),
    };
    Layout {
        id: node.id.clone(),
        kind: node.kind,
        name: node.name.clone(),
        theme: String::new(),
        ring: claim_of(node),
        cliffs: Vec::new(),
        spawns,
        landings: Vec::new(),
        patrol_beacons: Vec::new(),
        areas: Vec::new(),
        paths: lane.into_iter().collect(),
        sites: Vec::new(),
        runs: Vec::new(),
        stone: None,
        seating: crate::seat::Seating::default(),
        sculpt,
        basins: Vec::new(),
        boxes: Vec::new(),
        breakables: Vec::new(),
        plantings: Vec::new(),
        map: crate::spaces::Map::default(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use land::sites::NodeKind;
    use world::geometry::Point;

    #[test]
    fn a_town_is_walked_in_its_claim_from_its_spawns_along_a_lane_to_its_middle_and_carves_nothing() {
        let ring = vec![
            Point { x: 1_000, y: 2_000 },
            Point { x: 1_600, y: 2_000 },
            Point { x: 1_600, y: 2_500 },
            Point { x: 1_000, y: 2_500 },
        ];
        let spawns = vec![Point { x: 1_100, y: 2_250 }, Point { x: 1_100, y: 2_260 }];
        let node = Node { id: "glade".into(), kind: NodeKind::Social, name: "Glade".into(), ring, spawns };
        let town = laid(&node);
        assert_eq!(town.ring, [[1_000.0, 2_000.0], [1_600.0, 2_000.0], [1_600.0, 2_500.0], [1_000.0, 2_500.0]]);
        assert_eq!(town.spawns, [[1_100.0, 2_250.0], [1_100.0, 2_260.0]]);
        assert_eq!(town.paths.len(), 1);
        assert_eq!(town.paths[0].points, [[1_100.0, 2_250.0], [1_300.0, 2_250.0]], "from the first spawn in");
        let carved = land::sculpts::Sculpts::from(vec![town.sculpt]);
        assert_eq!(carved.raise(1_300.0, 2_250.0, 500.0), 0.0, "its middle as the land lies");
    }
}
