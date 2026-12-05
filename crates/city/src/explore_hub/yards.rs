//! What stands about the town's lanes and yards: the stable and its yard, the hitching rails and trough on the arrival
//! green, the smiths' workshop off West Lane, the Hall's porch, the Bough's tables and barrels and its sign, the Post
//! House's crates, sacks and cart, the Well Green's well, washing line and flowers, lamp posts down every lane, carts
//! and crates at the lanes' edges, and the Pathway Gate's gatehouse.

use super::houses::{House, Plot};
use super::underbough::{WELL_AT, named_house};
use crate::hub::{Laid, stand_against, stand_at, stand_by_socket};
use crate::solids::{Material, Solid};

/// The stable's middle, its width (four stalls) and depth; it opens north onto its yard.
pub(crate) const STABLE_AT: [f64; 2] = [-150.0, 50.5];
const STABLE_M: [f64; 2] = [13.2, 5.0];
const STALLS: u32 = 4;
/// The smiths' workshop: its shed's middle and size, opening north onto its yard, and the anvil's middle.
const SHED_AT: [f64; 2] = [-65.25, 20.6];
const SHED_M: [f64; 2] = [10.0, 4.0];
pub(crate) const ANVIL_AT: [f64; 2] = [-65.25, 13.0];
/// How high a shed's walls stand, metres.
const SHED_HIGH_M: f64 = 2.6;
/// The Bough's tables, each square to the world with a bench north and south of it.
pub(crate) const INN_TABLES: [[f64; 2]; 2] = [[28.32, 20.57], [20.57, 28.32]];
/// The hitching rails on the arrival green (each from one end to the other), and its trough between them.
const RAILS: [[[f64; 2]; 2]; 2] = [[[-178.0, 13.5], [-174.6, 13.5]], [[-169.4, 13.5], [-166.0, 13.5]]];
const GREEN_TROUGH: [f64; 2] = [-172.0, 14.6];
/// Benches along the green's north side facing it, and a bed of flowers in the middle of the walk round it.
const GREEN_BENCHES: [[f64; 2]; 2] = [[-182.0, -17.0], [-174.0, -17.0]];
const GREEN_BED: [f64; 2] = [-188.0, 0.0];
/// Lamp posts down the lanes, each between its lane's flagstones and the houses' fronts, facing into the lane: the
/// lane's start and way, and each lamp's distance along it and out of its middle (to its left, or to its right where
/// less than nothing).
type LampRow = ([f64; 2], [f64; 2], &'static [[f64; 2]]);
const LANE_LAMPS: [LampRow; 5] = [
    (
        [0.0, 0.0],
        [-1.0, 0.0],
        &[
            [46.25, -4.1],
            [57.0, 4.1],
            [69.0, -4.1],
            [87.75, 4.1],
            [94.5, -4.1],
            [110.25, 4.1],
            [121.0, -4.1],
            [139.0, 4.1],
            [161.0, -4.8],
            [161.0, 4.8],
        ],
    ),
    ([40.0, -40.0], [0.7731, -0.6343], &[[32.0, 3.4], [58.0, -3.4], [84.0, 3.4]]),
    ([122.0, -107.3], [0.9685, -0.2490], &[[4.0, 3.4], [24.0, -3.4]]),
    ([29.6, 0.0], [0.9872, 0.1592], &[[20.0, 3.4], [55.0, -3.4]]),
    ([92.0, 10.0], [0.99935, 0.03595], &[[20.0, 3.4], [45.0, -3.4]]),
];
/// Lamp posts on the Well Green's lawn, from its well: one at the alley's mouth, one beside the bench, each facing it.
const GREEN_LAMPS: [[f64; 2]; 2] = [[-5.0, -7.5], [10.5, 3.5]];

/// Everything the yards and lanes stand, among `houses` on `level`.
pub(crate) fn dress(level: f64, houses: &[House], laid: &mut Laid) {
    stable(level, laid);
    green(level, &mut laid.solids);
    for at in GREEN_BENCHES {
        laid.piece(stand_at("bench", "front", at, level, [0.0, 1.0]));
    }
    laid.piece(stand_at("lawn-bed", "front", GREEN_BED, level, [0.0, -1.0]));
    workshop(level, laid);
    hall_porch(level, &named_house(houses, "hall"), laid);
    inn(level, &named_house(houses, "inn"), laid);
    post_house(level, laid);
    well_green(level, laid);
    for (start, way, lamps) in LANE_LAMPS {
        let left = [way[1], -way[0]];
        for &[along, out] in lamps {
            let at = [start[0] + way[0] * along + left[0] * out, start[1] + way[1] * along + left[1] * out];
            let inward = [-left[0] * out.signum(), -left[1] * out.signum()];
            laid.piece(stand_at("lamp-post", "front", at, level, inward));
        }
    }
    laid.piece(stand_at("cart", "front", [-98.0, -2.75], level, [0.0, 1.0]));
    laid.piece(stand_at("crates-barrels", "front", [-83.6, 2.9], level, [0.0, -1.0]));
    laid.piece(stand_at("crates-barrels", "front", [-116.5, -3.0], level, [0.0, 1.0]));
    super::gate::gate(level, laid);
}

/// An open-fronted timber shed in `plot`'s frame, `size` wide along its open front and deep back from it, of `bays`
/// between the posts along its front: plank walls on its back and ends over a stone sill, a beam over its posts, a
/// gabled roof with boarded ends. A stable's bays are stalls: a straw floor, partitions between them, and a manger
/// of hay at the back of each.
fn shed(plot: &Plot, [wide, deep]: [f64; 2], bays: u32, stalls: bool, solids: &mut Vec<Solid>) {
    let (half, back, front) = (wide / 2.0, -deep / 2.0, deep / 2.0);
    let high = SHED_HIGH_M;
    solids.push(plot.block([0.0, back + 0.1, -0.6], [wide + 0.1, 0.32, 0.8], Material::Stone));
    solids.push(plot.block([0.0, back + 0.075, 0.2], [wide, 0.15, high - 0.2], Material::Timber));
    for side in [-1.0, 1.0] {
        solids.push(plot.block([side * (half - 0.075), 0.0, -0.4], [0.15, deep, high + 0.4], Material::Timber));
        // The boards' battens, standing proud of the end wall.
        for share in [-0.3, 0.3] {
            let along = side * (half + 0.01);
            solids.push(plot.block([along, share * deep, 0.0], [0.04, 0.12, high], Material::Timber));
        }
    }
    let bay = wide / f64::from(bays);
    for nth in 0..=bays {
        let along = (-half + bay * f64::from(nth)).clamp(-half + 0.13, half - 0.13);
        solids.push(plot.block([along, front - 0.13, -0.3], [0.26, 0.26, high + 0.3], Material::Timber));
    }
    solids.push(plot.block([0.0, front - 0.13, high - 0.3], [wide, 0.28, 0.3], Material::Timber));
    let overhang = 0.45;
    let span = deep + 2.0 * overhang;
    let rise = span / 2.0 * 0.85;
    solids.push(plot.gable([0.0, 0.0, high], [span, wide + 2.0 * overhang, rise], true, Material::Roof));
    solids.push(plot.block([0.0, 0.0, high + rise - 0.12], [wide + 2.0 * overhang, 0.32, 0.2], Material::Roof));
    for side in [-1.0, 1.0] {
        let end = [side * (half - 0.075), 0.0, high];
        solids.push(plot.gable(end, [deep, 0.15, rise * deep / span], true, Material::Timber));
    }
    if stalls {
        for nth in 0..bays {
            let middle = -half + bay * (f64::from(nth) + 0.5);
            solids.push(plot.block([middle, 0.0, 0.0], [bay - 0.2, deep - 0.3, 0.07], Material::Straw));
            solids.push(plot.block([middle, back + 0.45, 0.7], [bay * 0.7, 0.55, 0.35], Material::Timber));
            solids.push(plot.block([middle, back + 0.45, 1.05], [bay * 0.64, 0.45, 0.2], Material::Straw));
        }
        // Each partition runs from the back wall most of the way to the front, its end on a post.
        let long = deep * 0.62;
        for nth in 1..bays {
            let along = -half + bay * f64::from(nth);
            solids.push(plot.block([along, back + 0.15 + long / 2.0, 0.0], [0.1, long, 1.45], Material::Timber));
            solids.push(plot.block([along, back + 0.15 + long, -0.2], [0.16, 0.16, 1.75], Material::Timber));
        }
    }
}

/// The stable (the horse's place) at the head of its yard: four stalls open to the yard, a lantern on its beam, hay
/// baled against its end and a hay cart before it, and a trough of water by its yard's edge.
fn stable(level: f64, laid: &mut Laid) {
    let plot = Plot::new(STABLE_AT, [0.0, -1.0], level);
    shed(&plot, STABLE_M, STALLS, true, &mut laid.solids);
    let [east, south] = plot.point(0.0, STABLE_M[1] / 2.0);
    laid.piece(stand_by_socket("lantern-hung", "wall", [east, south, level + 2.45], [0.0, -1.0]));
    let west_end = STABLE_AT[0] - STABLE_M[0] / 2.0 - 0.1;
    laid.piece(stand_against("bale-stack", "front", [west_end, STABLE_AT[1]], level, [-1.0, 0.0]));
    laid.piece(stand_at("hay-cart", "front", [-159.0, 40.0], level, [1.0, 0.0]));
    trough(level, [-142.4, 41.0], [1.0, 0.0], &mut laid.solids);
}

/// A stone trough of water, its length across `facing`.
fn trough(level: f64, at: [f64; 2], facing: [f64; 2], solids: &mut Vec<Solid>) {
    let plot = Plot::new(at, facing, level);
    solids.push(plot.block([0.0, 0.0, -0.2], [2.4, 0.8, 0.45], Material::Stone));
    for side in [-1.0, 1.0] {
        solids.push(plot.block([0.0, side * 0.34, 0.25], [2.4, 0.12, 0.5], Material::Stone));
        solids.push(plot.block([side * 1.14, 0.0, 0.25], [0.12, 0.56, 0.5], Material::Stone));
    }
    solids.push(plot.block([0.0, 0.0, 0.25], [2.16, 0.56, 0.38], Material::Water));
}

/// The arrival green's hitching rails (two posts sunk into the turf and a rail at a horse's head), and a trough
/// between them.
fn green(level: f64, solids: &mut Vec<Solid>) {
    for [from, to] in RAILS {
        let along = [to[0] - from[0], to[1] - from[1]];
        let long = libm::hypot(along[0], along[1]);
        let middle = [(from[0] + to[0]) / 2.0, (from[1] + to[1]) / 2.0];
        let plot = Plot::new(middle, [-along[1] / long, along[0] / long], level);
        for end in [-1.0, 1.0] {
            solids.push(plot.block([end * (long / 2.0 - 0.1), 0.0, -0.5], [0.18, 0.18, 1.7], Material::Timber));
        }
        solids.push(plot.block([0.0, 0.0, 1.0], [long + 0.1, 0.12, 0.12], Material::Timber));
    }
    trough(level, GREEN_TROUGH, [0.0, -1.0], solids);
}

/// The smiths' workshop off West Lane: its open shed with a bench and tools on its back wall, the anvil in its yard,
/// the woodpile along the yard's west side, crates and a cart on its east.
fn workshop(level: f64, laid: &mut Laid) {
    let plot = Plot::new(SHED_AT, [0.0, -1.0], level);
    shed(&plot, SHED_M, 2, false, &mut laid.solids);
    let back = -SHED_M[1] / 2.0;
    laid.solids.push(plot.block([1.8, back + 0.5, 0.0], [3.2, 0.7, 0.9], Material::Timber));
    for along in [0.6, 1.4, 2.2, 3.0] {
        laid.solids.push(plot.block([along, back + 0.17, 1.3], [0.08, 0.04, 0.7], Material::Iron));
    }
    laid.piece(stand_at("anvil-yard", "front", ANVIL_AT, level, [0.0, -1.0]));
    laid.piece(stand_against("woodpile", "front", [-72.8, 12.8], level, [1.0, 0.0]));
    laid.piece(stand_against("crates-barrels", "front", [-57.7, 10.5], level, [-1.0, 0.0]));
    laid.piece(stand_at("cart", "front", [-59.6, 16.4], level, [0.0, -1.0]));
}

/// The Hall's porch: two posts on stone pads before its door, a beam over them and a gabled roof back to its wall,
/// over a stone floor; a bench either side of it against the Hall's front.
fn hall_porch(level: f64, hall: &House, laid: &mut Laid) {
    let plot = Plot::new(hall.at, hall.facing, level);
    let front = hall.deep / 2.0;
    let (reach, high) = (2.0, 2.95);
    laid.solids.push(plot.block(
        [hall.door, front + reach / 2.0 + 0.15, 0.0],
        [4.8, reach + 0.3, 0.15],
        Material::Stone,
    ));
    for side in [-1.0, 1.0] {
        let along = hall.door + side * 2.1;
        laid.solids.push(plot.block([along, front + reach, -0.3], [0.5, 0.5, 0.5], Material::Stone));
        laid.solids.push(plot.block([along, front + reach, 0.2], [0.26, 0.26, high - 0.2], Material::Timber));
        let bench = hall.point(hall.door + side * 5.0, front + 0.15);
        laid.piece(stand_against("bench", "front", bench, level, hall.facing));
    }
    laid.solids.push(plot.block([hall.door, front + reach, high - 0.3], [4.7, 0.3, 0.3], Material::Timber));
    laid.solids.push(plot.gable(
        [hall.door, front + reach / 2.0 + 0.2, high],
        [5.4, reach + 0.6, 1.4],
        false,
        Material::Roof,
    ));
    let gable_end = [hall.door, front + reach + 0.48, high];
    laid.solids.push(plot.gable(gable_end, [4.8, 0.05, 1.2], false, Material::Timber));
}

/// The Bough's yard: two tables with their benches, barrels stacked against the inn beside its door, and its sign
/// hung on an iron arm from its front: a board with a bough painted on it.
fn inn(level: f64, inn: &House, laid: &mut Laid) {
    for at in INN_TABLES {
        laid.piece(stand_at("table-benches", "front", at, level, [0.0, -1.0]));
    }
    let front = inn.deep / 2.0 + 0.15;
    if let Some(along) = inn.stack {
        laid.piece(stand_against("barrel-stack", "front", inn.point(along, front), level, inn.facing));
    }
    let plot = Plot::new(inn.at, inn.facing, level);
    let along = inn.door - 2.2;
    laid.solids.push(plot.block([along, front + 0.55, 3.3], [0.06, 1.1, 0.06], Material::Iron));
    laid.solids.push(plot.block([along, front + 0.05, 3.05], [0.12, 0.12, 0.4], Material::Iron));
    laid.solids.push(plot.block([along, front + 0.75, 2.45], [0.06, 0.8, 0.7], Material::Timber));
    laid.solids.push(plot.block([along, front + 0.75, 2.6], [0.08, 0.42, 0.4], Material::Verdant));
}

/// The Post House's yard behind the mail counter: sacks and crates against its front either side of its door, a
/// planter by its door, and its cart beside it.
fn post_house(level: f64, laid: &mut Laid) {
    laid.piece(stand_at("sacks-grain", "front", [-5.6, 35.4], level, [0.0, -1.0]));
    laid.piece(stand_at("crates-barrels", "front", [4.6, 35.3], level, [0.0, -1.0]));
    laid.piece(stand_against("planter", "front", [0.3, 36.3], level, [0.0, -1.0]));
    laid.piece(stand_at("cart", "front", [11.6, 40.5], level, [1.0, 0.0]));
}

/// The Well Green: the well on its paving, a bench and a flower cart on its lawn, a bed of flowers, and a washing line
/// on two posts with the washing hung out.
fn well_green(level: f64, laid: &mut Laid) {
    laid.piece(stand_at("well", "front", WELL_AT, level, [0.0, -1.0]));
    laid.piece(stand_at("bench", "front", [WELL_AT[0] + 9.5, WELL_AT[1]], level, [-1.0, 0.0]));
    laid.piece(stand_at("flower-cart", "front", [WELL_AT[0] + 7.6, WELL_AT[1] - 8.2], level, [-1.0, 0.0]));
    laid.piece(stand_at("lawn-bed", "front", [WELL_AT[0], WELL_AT[1] + 11.0], level, [0.0, -1.0]));
    for [east, south] in GREEN_LAMPS {
        let facing = [-east / libm::hypot(east, south), -south / libm::hypot(east, south)];
        laid.piece(stand_at("lamp-post", "front", [WELL_AT[0] + east, WELL_AT[1] + south], level, facing));
    }
    let plot = Plot::new([WELL_AT[0] - 10.0, WELL_AT[1] + 0.5], [1.0, 0.0], level);
    for end in [-3.5, 3.5] {
        laid.solids.push(plot.block([end, 0.0, -0.4], [0.12, 0.12, 2.6], Material::Timber));
    }
    laid.solids.push(plot.block([0.0, 0.0, 2.0], [7.0, 0.02, 0.02], Material::Linen));
    let washing =
        [(-2.4, 0.9, 0.8, Material::Linen), (-1.1, 0.7, 0.55, Material::Crimson), (0.3, 1.0, 0.7, Material::Linen)];
    for (along, wide, high, material) in washing.into_iter().chain([(1.7, 0.8, 0.9, Material::Verdant)]) {
        laid.solids.push(plot.block([along, 0.0, 2.0 - high], [wide, 0.03, high], material));
    }
}
