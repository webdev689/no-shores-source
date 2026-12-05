//! An explore hub's layout: a drawn social node laid as a section to walk, its claim whole, its players arriving at
//! the spawns it was drawn with. Where the city crate lays a town on it (`city::explore_hub`), the town stands in a
//! dell its sculpt leaves at the land's level, closed by wooded banks raised round it over its whole claim, on flat
//! pads at the town's level so every built thing stands where it was laid, shrouded in forest (`forest`). A node with
//! no town is walked along a lane from its first spawn in to its middle, and carves nothing.

use crate::paths::{Path, Tier};
use crate::seat::Seating;
use crate::{Layout, claim_of, middle_of};
use city::hub::homes::HomeDoor;
use city::hub::plants::Plant;
use city::life::{Post, Ways};
use city::social::{Grain, NamedPlace};
use city::solids::{Material, Solid};
use city::stations::Station;
use land::exact::seed_of;
use land::ground::Ground;
use land::pads::Pad;
use land::sculpts::{Sculpt, Sculpts};
use land::sites::Node;
use serde::Serialize;
use town::grown::Way;

/// How high a town's banks stand over its dell, metres, before the massif's slow roll (`massif_at`, 0.7 to 1.15 of
/// it): over two storeys' roofs, so a dell's woods close round its houses, its trees standing on the banks' ledges and
/// crowding their tops.
pub const RISE_M: f64 = 18.0;
/// The side of the cells a town's pads are gathered from, metres. A cell touching a floor's edge reaches no further
/// past it than its diagonal, well inside the level foot every bank keeps before its first ledge rises.
const PAD_CELL_M: f64 = 2.0;

/// What the page and the bake take of an explore hub's town that its seating does not carry: its drawn ring's bounds
/// (read as a city's plaza's are) and its level, its keepers' stations, the ways its townsfolk walk and the posts they
/// keep, its trees and bushes, its places by name, the grain its walks' flagstones run in (each indexing the layout's
/// solids, the town's own), and the trodden earth fraying from its flagstones and its square's rim into the grass,
/// painted on the ground; its ride's end into its forest, where a trip sets out and comes home; and its Pathway Gate,
/// where its missions are begun: the arch's middle and the bearing into the town (radians clockwise from north).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Hub {
    pub bounds: [f64; 4],
    pub level: f64,
    pub stations: Vec<Station>,
    pub ways: Ways,
    pub posts: Vec<Post>,
    pub plants: Vec<Plant>,
    pub areas: Vec<NamedPlace>,
    pub grains: Vec<Grain>,
    pub verges: Vec<Way>,
    pub forest: [f64; 2],
    pub pathway: [f64; 3],
    /// Its houses' doors, each a home bought behind it (`city::explore_hub::underbough`).
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub homes: Vec<HomeDoor>,
}

/// A drawn social node's layout on `ground` as it lies before any layout's sculpt: its town's, in a climate of `biome`,
/// where the city crate lays one there; else a lane from its first spawn to the middle of its claim.
#[must_use]
pub fn laid(node: &Node, ground: &Ground, biome: Option<&str>) -> Layout {
    let ring = claim_of(node);
    let spawns: Vec<[f64; 2]> = node.spawns.iter().map(|point| [point.x as f64, point.y as f64]).collect();
    let seed = seed_of(0x1A70, &node.id);
    let mut layout = Layout {
        id: node.id.clone(),
        kind: node.kind,
        name: node.name.clone(),
        theme: String::new(),
        ring: ring.clone(),
        cliffs: Vec::new(),
        spawns: spawns.clone(),
        landings: Vec::new(),
        patrol_beacons: Vec::new(),
        areas: Vec::new(),
        paths: Vec::new(),
        sites: Vec::new(),
        runs: Vec::new(),
        stone: None,
        seating: Seating::default(),
        sculpt: sculpt(Vec::new(), Vec::new(), 0.0, seed),
        basins: Vec::new(),
        boxes: Vec::new(),
        breakables: Vec::new(),
        plantings: Vec::new(),
        map: crate::spaces::Map::default(),
        hub: None,
    };
    let Some(town) = city::explore_hub::lay(&node.id, ground, &ring, &spawns) else {
        layout.paths.extend(spawns.first().map(|&arrival| Path {
            tier: Tier::Track,
            points: vec![arrival, middle_of(node)],
            crossings: Vec::new(),
            heights: Vec::new(),
        }));
        return layout;
    };
    let social = town.social;
    // Its section reaches along its rides and its woods over the drawn ring and on along them, keeping to the rides'
    // floors as to the dell's; its banks close round the town's own claim, so a ride leaves through a short cut and
    // runs on through level forest.
    layout.ring.clone_from(&town.section);
    let floors: Vec<[f64; 5]> = town.floors.iter().chain(&town.rides).copied().collect();
    layout.sculpt = Sculpt { wings: town.wings, ..sculpt(town.claim, floors.clone(), RISE_M, seed) };
    let carved = Sculpts::from(vec![layout.sculpt.clone()]);
    let standing: Vec<[f64; 4]> = social.solids.iter().filter_map(|solid| footprint(solid, social.level)).collect();
    layout.plantings = crate::forest::woods(&town.wooded, &floors, (ground, &carved), &standing, (biome, seed));
    layout.seating = Seating {
        pads: pads_over(&town.floors, social.level),
        solids: social.solids,
        ways: town.ways,
        ..Seating::default()
    };
    layout.hub = Some(Hub {
        bounds: social.bounds,
        level: social.level,
        stations: social.stations,
        ways: social.ways,
        posts: social.posts,
        plants: social.plants,
        areas: social.areas,
        grains: social.grains,
        verges: town.verges,
        forest: town.forest,
        pathway: town.pathway,
        homes: social.homes,
    });
    layout
}

/// A sculpt of a claim, its floors and its banks' height; one of no claim carves nothing.
fn sculpt(claim: Vec<[f64; 2]>, floors: Vec<[f64; 5]>, rise: f64, seed: u32) -> Sculpt {
    Sculpt {
        claim,
        floors,
        outcrops: Vec::new(),
        rise,
        seed,
        climbs: Vec::new(),
        runs: Vec::new(),
        wings: Vec::new(),
        levels: Vec::new(),
        terraced: false,
        roofed: Vec::new(),
    }
}

/// The ground a solid of the town covers (west, north, east, south) where it rises past a step over its level, its
/// roof's eaves and a jetty over a lane included: what a tree's crown keeps clear of. None for its paving and lawns.
fn footprint(solid: &Solid, level: f64) -> Option<[f64; 4]> {
    let [west, north, east, south, _, top] = solid.bounds();
    let ground = matches!(solid.material, Material::Paving | Material::Path | Material::Lawn | Material::Earth);
    (!ground && top > level + 0.5).then_some([west, north, east, south])
}

/// Flat pads at `level` over a town's floors (capsules `[x1, y1, x2, y2, half]`): every cell of a grid square to the
/// world whose middle lies within half its diagonal of a floor, so each point of a floor stands on one, gathered into
/// rectangles row by row, each run of cells carried down while the rows under it hold the whole run.
fn pads_over(floors: &[[f64; 5]], level: f64) -> Vec<Pad> {
    let reach = PAD_CELL_M * std::f64::consts::FRAC_1_SQRT_2;
    let start = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
    let [west, north, east, south] =
        floors.iter().fold(start, |[west, north, east, south], &[x1, y1, x2, y2, half]| {
            [
                west.min(x1.min(x2) - half),
                north.min(y1.min(y2) - half),
                east.max(x1.max(x2) + half),
                south.max(y1.max(y2) + half),
            ]
        });
    if !west.is_finite() {
        return Vec::new();
    }
    let (first_column, first_row) = ((west / PAD_CELL_M).floor(), (north / PAD_CELL_M).floor());
    let columns = ((east / PAD_CELL_M).ceil() - first_column) as usize;
    let rows = ((south / PAD_CELL_M).ceil() - first_row) as usize;
    let corner = |column: usize, row: usize| {
        [(first_column + column as f64) * PAD_CELL_M, (first_row + row as f64) * PAD_CELL_M]
    };
    let padded: Vec<bool> = (0..rows * columns)
        .map(|cell| {
            let [x, y] = corner(cell % columns, cell / columns);
            let middle = [x + PAD_CELL_M / 2.0, y + PAD_CELL_M / 2.0];
            floors
                .iter()
                .any(|&[x1, y1, x2, y2, half]| crate::paths::off_line(middle, [x1, y1], [x2, y2]) <= half + reach)
        })
        .collect();
    let mut covered = vec![false; rows * columns];
    let mut pads = Vec::new();
    for row in 0..rows {
        let mut column = 0;
        while column < columns {
            if !padded[row * columns + column] {
                column += 1;
                continue;
            }
            let first = column;
            while column < columns && padded[row * columns + column] {
                column += 1;
            }
            let run = first..column;
            if run.clone().all(|each| covered[row * columns + each]) {
                continue;
            }
            let mut last = row;
            while last + 1 < rows && run.clone().all(|each| padded[(last + 1) * columns + each]) {
                last += 1;
            }
            for down in row..=last {
                run.clone().for_each(|each| covered[down * columns + each] = true);
            }
            let ([west, north], [east, south]) = (corner(first, row), corner(column, last + 1));
            pads.push(Pad::flat([west, north, east, south], level));
        }
    }
    pads
}

#[cfg(test)]
mod tests {
    use super::*;
    use land::sites::NodeKind;
    use world::geometry::Point;

    #[test]
    fn a_node_with_no_town_is_walked_in_its_claim_from_its_spawns_along_a_lane_to_its_middle_and_carves_nothing() {
        let ring = vec![
            Point { x: 1_000, y: 2_000 },
            Point { x: 1_600, y: 2_000 },
            Point { x: 1_600, y: 2_500 },
            Point { x: 1_000, y: 2_500 },
        ];
        let spawns = vec![Point { x: 1_100, y: 2_250 }, Point { x: 1_100, y: 2_260 }];
        let node = Node { id: "glade".into(), kind: NodeKind::Social, name: "Glade".into(), ring, spawns };
        let land = land::grid::Grid::new(40, 40, 0.0, 0.0, 50.0).like(10.0);
        let coast = land.like(land::relief::COAST_REACH_M);
        let edits = land::edits::Edits::default();
        let ground = Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &edits, 1);
        let town = laid(&node, &ground, None);
        assert_eq!(town.ring, [[1_000.0, 2_000.0], [1_600.0, 2_000.0], [1_600.0, 2_500.0], [1_000.0, 2_500.0]]);
        assert_eq!(town.spawns, [[1_100.0, 2_250.0], [1_100.0, 2_260.0]]);
        assert_eq!(town.paths.len(), 1);
        assert_eq!(town.paths[0].points, [[1_100.0, 2_250.0], [1_300.0, 2_250.0]], "from the first spawn in");
        assert!(town.hub.is_none() && town.seating.solids.is_empty() && town.plantings.is_empty());
        let carved = Sculpts::from(vec![town.sculpt]);
        assert_eq!(carved.raise(1_300.0, 2_250.0, 500.0), 0.0, "its middle as the land lies");
    }

    #[test]
    fn a_towns_pads_hold_every_point_of_its_floors_and_reach_no_further_past_them_than_a_cell() {
        let floors =
            [[100.0, 100.0, 100.0, 100.0, 40.0], [130.0, 100.0, 260.0, 37.0, 9.0], [55.0, 151.0, 55.0, 190.0, 2.5]];
        let pads = pads_over(&floors, 3.25);
        assert!(pads.iter().all(|pad| pad.level == 3.25 && pad.fall.is_none()), "flat at the town's level");
        let holds = |[x, y]: [f64; 2]| {
            pads.iter().any(|pad| x >= pad.bounds[0] && x <= pad.bounds[2] && y >= pad.bounds[1] && y <= pad.bounds[3])
        };
        let off_floors = |at: [f64; 2]| {
            floors
                .iter()
                .map(|&[x1, y1, x2, y2, half]| crate::paths::off_line(at, [x1, y1], [x2, y2]) - half)
                .fold(f64::INFINITY, f64::min)
        };
        for row in 0..=400 {
            for column in 0..=520 {
                let at = [30.0 + f64::from(column) * 0.5, 0.0 + f64::from(row) * 0.5];
                let off = off_floors(at);
                assert!(off > 0.0 || holds(at), "{at:?}, on a floor, stands on no pad");
                assert!(
                    off <= 2.0 * PAD_CELL_M * std::f64::consts::FRAC_1_SQRT_2 + 1e-9 || !holds(at),
                    "{at:?} is padded {off:.2} m off the floors"
                );
            }
        }
        assert!(pads.len() < 120, "gathered into {} rectangles", pads.len());
    }
}
