//! The forest's tracts as a rider meets them: each laid where a body walks from where it arrives to its way on and back
//! to its way in, its trail clear of every solid and gentle enough to gallop, its banks closing it in, the same from
//! the same seed, to the bit the page lays it; a week's trip, each round holding every tract once, never one twice in a
//! row; and a forest's file refused where laying it would go wrong.

use super::*;
use crate::shape::distance_to_segment;
use movement::Terrain;
use walk::Walk;

#[path = "../../land/tests/support/pinned.rs"]
mod pinned;
#[path = "walk.rs"]
mod walk;

const HUB: &str = "underbough";
/// How many seeds each tract is laid from to look for a solid on its trail: its cliffs and its cave's chamber stand by
/// the trail's sway, which a few seeds may miss.
const SEEDS_CHECKED: u64 = 48;
/// How near a door a body's walk must come, metres: a door's reach.
const DOOR_REACH_M: f64 = 2.5;
/// The steepest the trail climbs or falls, rise over run, over each metre ridden: a gallop's.
const TRAIL_STEEPEST: f64 = 0.25;
/// The height under which the islands' drawing paints the shore's sand, metres (client/src/islands/isleShader.ts
/// `BEACH_M`, and the breadth it fades over).
const SHORE_M: f64 = 3.0;

fn the_forest() -> &'static Forest {
    forest(HUB).expect("Underbough's forest")
}

/// Every tract of the forest, laid from a few seeds.
fn laid() -> Vec<Tract> {
    let forest = the_forest();
    forest.tracts.iter().flat_map(|kind| [3_u64, 41, 977].map(|seed| Tract::lay(forest, kind, seed))).collect()
}

#[test]
fn every_forest_file_reads_with_five_tracts_and_its_hub_in_a_region() {
    assert!(!forests().is_empty());
    for forest in forests() {
        assert!(forest.tracts.len() >= 5, "{}: its tracts", forest.hub);
        assert!(world::regions::of_node(&forest.hub).is_some(), "{}: a node of a region", forest.hub);
    }
}

/// A change made to a forest's file.
type Change = fn(&mut serde_json::Value);

/// The cave tract written in a forest's file.
fn cave(file: &mut serde_json::Value) -> &mut serde_json::Value {
    let tracts = file["tracts"].as_array_mut().expect("its tracts");
    tracts.iter_mut().find(|tract| tract["key"] == "cave").expect("its cave")
}

/// The Beacon Shore's file with one change made to it, read.
fn read_changed(change: impl FnOnce(&mut serde_json::Value)) -> Result<Forest, String> {
    let mut file: serde_json::Value =
        serde_json::from_str(include_str!("../../../content/explore/beacon-shore.json")).expect("its file");
    change(&mut file);
    crate::forest::read(&file.to_string())
}

#[test]
fn a_forest_that_would_lay_wrong_is_refused() {
    use serde_json::json;
    let refused: [(&str, Change); 8] = [
        ("a kit with no trees", |file| file["kit"] = json!("temperat")),
        ("ferns no distance apart", |file| file["tracts"][0]["ferns_every"] = json!(0)),
        ("two tracts", |file| file["tracts"].as_array_mut().unwrap().truncate(2)),
        ("a key twice", |file| file["tracts"][1]["key"] = file["tracts"][0]["key"].clone()),
        ("no breadth kept clear", |file| file["tracts"][0]["trail_half"] = json!(0)),
        ("chambers out of order", |file| cave(file)["caves"][0]["chambers"] = json!([0.6, 0.4])),
        ("a cave too short for its mouths", |file| cave(file)["caves"] = json!([{"from": 0.5, "to": 0.52}])),
        ("a chamber against its mouth", |file| cave(file)["caves"][0]["chambers"] = json!([0.33])),
    ];
    for (what, change) in refused {
        assert!(read_changed(change).is_err(), "{what} is read");
    }
    assert!(read_changed(|_| ()).is_ok(), "the file as it is");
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
    let forest = the_forest();
    let many = forest.tracts.iter().flat_map(|kind| (0..SEEDS_CHECKED).map(|seed| Tract::lay(forest, kind, seed)));
    for tract in many {
        for block in &tract.blocks {
            let middle = [(block.min_x + block.max_x) / 2.0, (block.min_y + block.max_y) / 2.0];
            let half = (block.max_x - block.min_x).max(block.max_y - block.min_y) / 2.0;
            let from_trail = tract
                .trail
                .windows(2)
                .map(|pair| distance_to_segment(middle, pair[0], pair[1]))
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

/// The height a tract's ground holds at a point, if its ground runs there: none past where its banks end.
fn held(tract: &Tract, at: [f64; 2]) -> Option<f64> {
    let floats = tract.ground.to_floats();
    let [west, north, cell, columns, rows] = [floats[0], floats[1], floats[2], floats[3], floats[4]];
    let (column, row) = (((at[0] - west) / cell).floor(), ((at[1] - north) / cell).floor());
    if column < 0.0 || row < 0.0 || column >= columns || row >= rows {
        return None;
    }
    Some(floats[5 + (row * columns + column) as usize]).filter(|height| height.is_finite())
}

#[test]
fn every_tree_stands_in_the_ground_round_its_trunk() {
    let book = isle::catalog::catalog();
    for tract in laid() {
        for tree in
            tract.placements.iter().filter(|placement| book.module(placement.module).role == isle::catalog::Role::Tree)
        {
            let trunk = crate::dress::DRAWN_TRUNK_M * tree.scale;
            for step in 0..32u32 {
                let angle = f64::from(step) * core::f64::consts::TAU / 32.0;
                let [x, y] = [tree.at[0] + trunk * libm::cos(angle), tree.at[1] + trunk * libm::sin(angle)];
                let height = tract.ground.height_at(x, y);
                assert!(
                    !height.is_finite() || tree.at[2] <= height + 0.05,
                    "{}: a tree's trunk at {:?} stands {:.2} m over the ground on its side",
                    tract.key,
                    tree.at,
                    tree.at[2] - height
                );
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
        // Out from the trail at a share along it, either side, the ground rises by most of the banks' least rise before
        // it ends.
        for share in [0.3, 0.5, 0.7] {
            let runs: Vec<f64> = tract
                .trail
                .windows(2)
                .map(|pair| libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]))
                .collect();
            let mut left = runs.iter().sum::<f64>() * share;
            let (mut at, mut way) = (tract.trail[0], [1.0, 0.0]);
            for (pair, run) in tract.trail.windows(2).zip(&runs) {
                way = [(pair[1][0] - pair[0][0]) / run, (pair[1][1] - pair[0][1]) / run];
                at = [pair[0][0] + way[0] * left.min(*run), pair[0][1] + way[1] * left.min(*run)];
                if left <= *run {
                    break;
                }
                left -= run;
            }
            let floor = highest(at);
            for side in [-1.0, 1.0] {
                let across = [-way[1] * side, way[0] * side];
                let top = (1..400)
                    .map(|half_metres| f64::from(half_metres) * 0.5)
                    .map_while(|out| held(&tract, [at[0] + across[0] * out, at[1] + across[1] * out]))
                    .fold(f64::NEG_INFINITY, f64::max);
                assert!(
                    top > floor + kind.wall[0] * 0.5,
                    "{}: {share} along, its {side} bank tops out {:.1} m over its floor",
                    tract.key,
                    top - floor
                );
            }
        }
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
fn every_set_piece_stands_where_its_kind_writes_it_facing_as_written() {
    let forest = the_forest();
    let book = isle::catalog::catalog();
    for tract in laid() {
        let kind = forest.tracts.iter().find(|kind| kind.key == tract.key).expect("its kind");
        // The trail's ends are never swayed: where one lies off the middle line, it says whether the tract is mirrored.
        let Some(flip) = [0, kind.trail.len() - 1].iter().find_map(|&end| {
            let written = kind.trail[end][1];
            (written.abs() > 0.5).then(|| (tract.trail[end][1] / written).signum())
        }) else {
            assert!(kind.pieces.is_empty(), "{}: its pieces with no way to tell its mirror", tract.key);
            continue;
        };
        for piece in &kind.pieces {
            let module = book.number(&piece.module).expect("its module");
            let facing =
                if flip < 0.0 { core::f64::consts::PI - piece.facing.to_radians() } else { piece.facing.to_radians() };
            let stands = |placement: &isle::Placement| {
                let turned = libm::remainder(placement.turn - facing, core::f64::consts::TAU).abs();
                placement.module == module
                    && libm::hypot(placement.at[0] - piece.at[0], placement.at[1] - piece.at[1] * flip) <= 1.5
                    && turned <= 0.1
            };
            assert!(tract.placements.iter().any(stands), "{}: its {} at {:?}", tract.key, piece.module, piece.at);
        }
    }
}

/// FNV-1a over a tract's ground and its placements' numbers, little-endian, as the page's test takes it.
fn fingerprint(tract: &Tract) -> String {
    let placed = tract.placements.iter().flat_map(|each| {
        [f64::from(each.module), each.at[0], each.at[1], each.at[2], each.turn, each.scale, each.lift]
    });
    let hash = tract
        .ground
        .to_floats()
        .into_iter()
        .chain(placed)
        .flat_map(|number| number.to_bits().to_le_bytes())
        .fold(0xcbf2_9ce4_8422_2325_u64, |hash, byte| (hash ^ u64::from(byte)).wrapping_mul(0x0100_0000_01b3));
    format!("{hash:016x}")
}

/// A tract the page pins too (client/src/rules/forestRules.test.ts): its WebAssembly must lay the room's own bits.
#[test]
fn a_tract_is_the_bits_the_page_pins() {
    let venture = Venture::of(the_forest(), 2_900);
    let stop = venture.stop(1);
    assert_eq!(fingerprint(&venture.tract(&stop)), pinned::pinned("wilds.underbough_2900_1"));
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

#[test]
fn the_notes_beside_the_dead_read_each_a_few_short_lines() {
    let notes = notes();
    assert!(notes.len() >= 12, "{} notes", notes.len());
    assert!(notes.iter().all(|note| !note.is_empty() && note.split_whitespace().count() <= 40));
}
