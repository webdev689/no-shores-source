//! The forest's tracts as a rider meets them: each laid where a body walks from where it arrives to its way on and back
//! to its way in, its trail clear of every solid and gentle enough to gallop, its banks closing it in, the same from
//! the same seed; and a week's trip, each round holding every tract once, never one twice in a row.

use super::*;
use crate::shape::along_segment;
use movement::Terrain;
use passage::Walk;

const REGION: &str = "The Beacon Shore";
/// How near a door a body's walk must come, metres: a passage's mouth's reach.
const DOOR_REACH_M: f64 = 2.5;
/// The steepest the trail climbs or falls, rise over run, over each metre ridden: a gallop's.
const TRAIL_STEEPEST: f64 = 0.25;
/// The height under which the islands' drawing paints the shore's sand, metres (client/src/islands/isleShader.ts
/// `BEACH_M`, and the breadth it fades over).
const SHORE_M: f64 = 3.0;

fn the_forest() -> &'static Forest {
    forest(REGION).expect("the Beacon Shore's forest")
}

/// Every tract of the forest, laid from a few seeds.
fn laid() -> Vec<Tract> {
    let forest = the_forest();
    forest.tracts.iter().flat_map(|kind| [3_u64, 41, 977].map(|seed| Tract::lay(forest, kind, seed))).collect()
}

#[test]
fn every_forest_file_reads() {
    assert!(!forests().is_empty());
    for forest in forests() {
        assert!(forest.tracts.len() >= 5, "{}: its tracts", forest.region);
    }
}

#[test]
fn a_body_walks_every_tract_from_where_it_arrives_to_its_way_on_and_back_to_its_way_in() {
    for tract in laid() {
        let walk = Walk::open(&tract.ground, &tract.blocks, &tract.bounds);
        let ways = walk.ways(tract.arrive, &[tract.way_on.at, tract.way_in.at]);
        for (way, door) in ways.iter().zip(["way on", "way in"]) {
            let end = way.last().copied().unwrap_or([f64::MAX; 2]);
            let target = if door == "way on" { tract.way_on.at } else { tract.way_in.at };
            let short = libm::hypot(end[0] - target[0], end[1] - target[1]);
            assert!(short <= DOOR_REACH_M, "{}: its {door} is {short:.1} m past a body's walk", tract.key);
        }
    }
}

#[test]
fn nothing_with_a_solid_stands_on_the_trail() {
    for tract in laid() {
        for block in &tract.blocks {
            let middle = [(block.min_x + block.max_x) / 2.0, (block.min_y + block.max_y) / 2.0];
            let half = (block.max_x - block.min_x).max(block.max_y - block.min_y) / 2.0;
            let from_trail = tract
                .trail
                .windows(2)
                .map(|pair| along_segment(middle, pair[0], pair[1]))
                .fold(f64::INFINITY, f64::min);
            assert!(
                from_trail - half * core::f64::consts::SQRT_2 >= tract.trail_half,
                "{}: a solid at {middle:?} stands {from_trail:.1} m off the trail",
                tract.key
            );
        }
    }
}

#[test]
fn the_trail_is_gentle_enough_to_gallop_along() {
    for tract in laid() {
        for pair in tract.trail.windows(2) {
            let run = libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
            let steps = run.ceil() as u32;
            let at = |step: u32| {
                let along = f64::from(step) / f64::from(steps);
                [pair[0][0] + (pair[1][0] - pair[0][0]) * along, pair[0][1] + (pair[1][1] - pair[0][1]) * along]
            };
            for step in 0..steps {
                let (from, to) = (at(step), at(step + 1));
                let climb = (tract.ground.height_at(to[0], to[1]) - tract.ground.height_at(from[0], from[1])).abs();
                let grade = climb / libm::hypot(to[0] - from[0], to[1] - from[1]);
                assert!(grade <= TRAIL_STEEPEST, "{}: the trail at {from:?} climbs {grade:.2}", tract.key);
            }
        }
    }
}

#[test]
fn its_banks_close_it_in_and_great_trees_tower_over_it() {
    let forest = the_forest();
    for tract in laid() {
        let kind = forest.tracts.iter().find(|kind| kind.key == tract.key).expect("its kind");
        let highest = |at: [f64; 2]| tract.ground.height_at(at[0], at[1]);
        let floor = highest(tract.arrive);
        // Out from the trail's middle, either side, the ground rises by most of the banks' least rise before it ends.
        let (west, east) = (tract.bounds[0][0], tract.bounds[1][0]);
        let (north, south) = (tract.bounds[0][1], tract.bounds[2][1]);
        let corners = [[west + 3.0, north + 3.0], [east - 3.0, north + 3.0], [west + 3.0, south - 3.0]];
        assert!(
            corners.iter().all(|&corner| tract.ground.height_at(corner[0], corner[1]) > floor + kind.wall[0] * 0.5),
            "{}: its corners stand over its floor",
            tract.key
        );
        let great = tract.placements.iter().filter(|placement| placement.scale >= 2.4).count();
        assert!(great >= 40, "{}: {great} great trees", tract.key);
    }
}

#[test]
fn a_tract_is_laid_the_same_from_the_same_seed() {
    let forest = the_forest();
    for kind in &forest.tracts {
        let (one, other) = (Tract::lay(forest, kind, 7), Tract::lay(forest, kind, 7));
        assert_eq!(one.placements.len(), other.placements.len(), "{}", kind.key);
        assert!(one.placements.iter().zip(&other.placements).all(|(a, b)| a.at == b.at && a.module == b.module));
        assert_eq!(one.ground, other.ground);
        let third = Tract::lay(forest, kind, 8);
        assert_ne!(one.ground, third.ground, "{}: another seed lays it otherwise", kind.key);
    }
}

#[test]
fn each_round_of_a_trip_holds_every_tract_once_and_none_follows_itself() {
    let forest = the_forest();
    let count = forest.tracts.len() as u32;
    for week in [2900_u64, 2901, 3100] {
        let venture = Venture::of(forest, week);
        let stops: Vec<Stop> = (1..=count * 40).map(|depth| venture.stop(depth)).collect();
        for round in stops.chunks(count as usize) {
            let mut kinds: Vec<usize> = round.iter().map(|stop| stop.kind).collect();
            kinds.sort_unstable();
            assert_eq!(kinds, (0..count as usize).collect::<Vec<_>>(), "week {week}: a round's tracts");
        }
        for pair in stops.windows(2) {
            assert_ne!(pair[0].kind, pair[1].kind, "week {week}: depth {} follows itself", pair[1].depth);
        }
        // A tract coming round again is named anew while it has names left.
        let first_kind = stops[0].kind;
        let names: Vec<&str> =
            stops.iter().filter(|stop| stop.kind == first_kind).take(4).map(|stop| stop.name.as_str()).collect();
        let mut distinct = names.clone();
        distinct.sort_unstable();
        distinct.dedup();
        assert_eq!(distinct.len(), names.len().min(forest.tracts[first_kind].names.len()), "{names:?}");
        assert_eq!(venture.stop(17), Venture::of(forest, week).stop(17), "the same week rides the same forest");
    }
    let (one, other) = (Venture::of(forest, 2900), Venture::of(forest, 2901));
    assert!((1..=20).any(|depth| one.stop(depth) != other.stop(depth)), "another week, another forest");
}

#[test]
fn every_tract_stands_clear_of_the_shore() {
    for tract in laid() {
        let lowest =
            tract.ground.to_floats()[5..].iter().copied().filter(|height| height.is_finite()).fold(f64::MAX, f64::min);
        assert!(lowest >= SHORE_M, "{}: its ground falls to {lowest:.1} m over the sea", tract.key);
    }
}

#[test]
fn every_set_piece_stands_where_its_kind_writes_it() {
    let forest = the_forest();
    let book = isle::catalog::catalog();
    for tract in laid() {
        let kind = forest.tracts.iter().find(|kind| kind.key == tract.key).expect("its kind");
        for piece in &kind.pieces {
            let module = book.number(&piece.module).expect("its module");
            let near = |placement: &isle::Placement| {
                placement.module == module
                    && libm::hypot(placement.at[0] - piece.at[0], placement.at[1].abs() - piece.at[1].abs()) <= 1.5
            };
            assert!(tract.placements.iter().any(near), "{}: its {} at {:?}", tract.key, piece.module, piece.at);
        }
    }
}

#[test]
fn a_caves_rock_roofs_the_trail_its_whole_length() {
    let forest = the_forest();
    let book = isle::catalog::catalog();
    let chamber = book.number("wilds.cave.chamber").expect("the chamber");
    for tract in laid() {
        let kind = forest.tracts.iter().find(|kind| kind.key == tract.key).expect("its kind");
        let caves: Vec<&isle::Placement> = tract
            .placements
            .iter()
            .filter(|placement| book.names[usize::from(placement.module)].starts_with("wilds.cave."))
            .collect();
        let covered = |at: [f64; 2]| {
            caves.iter().any(|placement| {
                let (east, south) = (at[0] - placement.at[0], at[1] - placement.at[1]);
                let (sine, cosine) = (libm::sin(placement.turn), libm::cos(placement.turn));
                let (across, along) = (east * cosine + south * sine, -east * sine + south * cosine);
                let size = book.module(placement.module).size;
                if placement.module == chamber {
                    libm::hypot(across, along) <= size[0] / 2.0
                } else {
                    across.abs() <= size[0] / 2.0 && along.abs() <= size[1] / 2.0
                }
            })
        };
        let runs: Vec<f64> =
            tract.trail.windows(2).map(|pair| libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1])).collect();
        let length: f64 = runs.iter().sum();
        for cave in &kind.caves {
            let mut metres = cave.from * length;
            while metres <= cave.to * length {
                let (mut left, mut at) = (metres, tract.trail[0]);
                for (pair, run) in tract.trail.windows(2).zip(&runs) {
                    let into = (left / run).min(1.0);
                    at = [pair[0][0] + (pair[1][0] - pair[0][0]) * into, pair[0][1] + (pair[1][1] - pair[0][1]) * into];
                    if left <= *run {
                        break;
                    }
                    left -= run;
                }
                assert!(covered(at), "{}: the trail at {at:?} runs out from under the cave's rock", tract.key);
                metres += 1.0;
            }
        }
        assert_eq!(caves.is_empty(), kind.caves.is_empty(), "{}: its cave's rock", tract.key);
    }
}
