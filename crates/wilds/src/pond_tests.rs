//! A pond as a body meets it, over many seeds of every tract: off the trail, clear of the arrival, the doors, the bare
//! ground, every solid and every post and spot; dug into a bowl a body wades to the middle of, whose water a body on
//! its shore reaches the middle of; drawn from its own stream, so a block without one is laid as before.

use super::{DEPTH_M, POND_CLEAR_M, SHORE_M};
use crate::shape::distance_to_segment;
use crate::{Forest, Tract, Venture, forest};
use movement::{TUNING, Terrain};

/// How far a body reaches a node from, metres (crates/room/src/asks.rs `NODE_REACH`).
const NODE_REACH_M: f64 = 2.5;
/// How many seeds each tract is laid from.
const SEEDS: u64 = 60;

fn the_forest() -> &'static Forest {
    forest("underbough").expect("Underbough's forest")
}

/// Every tract of the forest that holds a pond, laid from many seeds.
fn with_ponds() -> Vec<Tract> {
    let forest = the_forest();
    let laid = forest.tracts.iter().flat_map(|kind| (0..SEEDS).map(|seed| Tract::lay(forest, kind, seed * 7_919 + 13)));
    laid.filter(|tract| tract.pond.is_some()).collect()
}

fn apart(one: [f64; 2], other: [f64; 2]) -> f64 {
    libm::hypot(one[0] - other[0], one[1] - other[1])
}

/// How far out from a pond's middle along `bearing` its water reaches: where the ground first rises to its level.
fn shore_along(tract: &Tract, bearing: f64) -> f64 {
    let pond = tract.pond.expect("a pond");
    let (east, south) = (libm::sin(bearing), -libm::cos(bearing));
    (1..200)
        .map(|step| f64::from(step) * 0.02)
        .find(|&out| tract.ground.height_at(pond.at[0] + east * out, pond.at[1] + south * out) >= pond.level)
        .unwrap_or(f64::INFINITY)
}

#[test]
fn some_blocks_hold_a_pond_and_others_none() {
    let forest = the_forest();
    let laid: Vec<Tract> = forest
        .tracts
        .iter()
        .flat_map(|kind| (0..SEEDS).map(|seed| Tract::lay(forest, kind, seed * 7_919 + 13)))
        .collect();
    let held = laid.iter().filter(|tract| tract.pond.is_some()).count();
    assert!(held * 5 >= laid.len() && held * 5 <= laid.len() * 4, "{held} of {} hold a pond", laid.len());
}

#[test]
fn a_pond_stands_off_the_trail_clear_of_the_arrival_the_doors_the_bare_ground_and_every_post_and_spot() {
    let ponds = with_ponds();
    assert!(ponds.len() > 100, "{} ponds", ponds.len());
    for tract in &ponds {
        let pond = tract.pond.expect("a pond");
        let trail = tract.trail.windows(2).map(|pair| distance_to_segment(pond.at, pair[0], pair[1]));
        let off_trail = trail.fold(f64::INFINITY, f64::min) - tract.trail_half;
        assert!(off_trail >= POND_CLEAR_M, "{} {}: {off_trail:.1} m off the trail", tract.key, tract.seed);
        for door in [tract.arrive, tract.way_in.at, tract.way_on.at] {
            assert!(apart(pond.at, door) >= 24.0, "{} {}: by a door", tract.key, tract.seed);
        }
        for &(middle, reach) in &tract.bare {
            assert!(apart(pond.at, middle) >= reach + POND_CLEAR_M, "{} {}: under a roof", tract.key, tract.seed);
        }
        for &site in tract.posts.iter().chain(&tract.spots) {
            assert!(apart(pond.at, site) >= 8.0, "{} {}: on a post or spot {site:?}", tract.key, tract.seed);
        }
    }
}

#[test]
fn no_solid_and_nothing_planted_stands_in_a_pond_or_on_the_ground_its_bowl_bends() {
    for tract in with_ponds() {
        let pond = tract.pond.expect("a pond");
        for block in &tract.blocks {
            let east = (block.min_x - pond.at[0]).max(pond.at[0] - block.max_x).max(0.0);
            let south = (block.min_y - pond.at[1]).max(pond.at[1] - block.max_y).max(0.0);
            assert!(
                libm::hypot(east, south) > 3.0 * core::f64::consts::SQRT_2,
                "{} {}: a solid",
                tract.key,
                tract.seed
            );
        }
        for placement in &tract.placements {
            let at = [placement.at[0], placement.at[1]];
            assert!(apart(at, pond.at) >= POND_CLEAR_M, "{} {}: a module at {at:?}", tract.key, tract.seed);
        }
    }
}

#[test]
fn a_ponds_bowl_is_its_four_cells_dug_to_its_bed_under_water_round_shore_a_step_over_it() {
    for tract in with_ponds() {
        let pond = tract.pond.expect("a pond");
        let [x, y] = pond.at;
        assert!(x % 2.0 == 0.0 && y % 2.0 == 0.0, "{} {}: its middle on a corner of the cells", tract.key, tract.seed);
        for [across, down] in [[-1.0, -1.0], [1.0, -1.0], [-1.0, 1.0], [1.0, 1.0]] {
            assert_eq!(tract.ground.height_at(x + across, y + down), pond.bed, "{} {}", tract.key, tract.seed);
        }
        assert!((pond.level - pond.bed - DEPTH_M).abs() < 1e-9);
        for down in [-3.0, -1.0, 1.0, 3.0] {
            for across in [-3.0, -1.0, 1.0, 3.0] {
                if f64::abs(across) < 2.0 && f64::abs(down) < 2.0 {
                    continue;
                }
                let shore = tract.ground.height_at(x + across, y + down);
                assert!(shore >= pond.level + SHORE_M - 1e-9, "{} {}: its shore", tract.key, tract.seed);
            }
        }
        assert!(pond.bed >= 3.0, "{} {}: its bed in the islands' sand", tract.key, tract.seed);
    }
}

#[test]
fn a_body_on_a_ponds_shore_reaches_its_middle_and_wades_to_it_no_deeper_than_its_bed() {
    for tract in with_ponds() {
        let pond = tract.pond.expect("a pond");
        for turn in 0..48 {
            let bearing = f64::from(turn) * core::f64::consts::TAU / 48.0;
            let shore = shore_along(&tract, bearing);
            assert!(shore <= NODE_REACH_M, "{} {}: its shore {shore:.2} m out", tract.key, tract.seed);
            // In from the shore to the middle, never steeper than a body walks, never deeper than the bed.
            let (east, south) = (libm::sin(bearing), -libm::cos(bearing));
            let height = |out: f64| tract.ground.height_at(pond.at[0] + east * out, pond.at[1] + south * out);
            for step in 0..60 {
                let (near, far) = (f64::from(step) * 0.05, f64::from(step + 1) * 0.05);
                assert!((height(far) - height(near)).abs() / 0.05 <= TUNING.slope, "{} {}", tract.key, tract.seed);
                assert!(height(near) >= pond.bed - 1e-9, "{} {}: under its bed", tract.key, tract.seed);
            }
        }
    }
}

#[test]
fn a_block_without_a_pond_is_laid_as_one_with_no_ponds() {
    // Week 2 900's first block, which holds none, is the one the page pins (`tests.rs`).
    let venture = Venture::of(the_forest(), 2_900);
    assert!(venture.tract(&venture.stop(1)).pond.is_none());
}
