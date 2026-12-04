//! A tract's pond: some blocks hold one, a small woodland pond on gentle ground off the trail, where nothing else of
//! the block stands. Its middle lies on a corner of the ground's cells, and the four cells round it are dug into a bowl
//! whose bed the water shows: shallow enough to wade to the middle, no wider than lets a body on its shore reach its
//! middle (a node's reach, 2.5 m), and clear of the arrival, the doors, the bare ground under a cave's roof, every
//! solid (a ruin's, a rock's, a great tree's) and every post and spot, where the block's foes, dead, door and marks
//! stand. Small trees, ferns and grass in its way are cleared. It is drawn from the tract's seed on a stream of its
//! own, so a block with none is laid to the bit as a block with no ponds would be.

use crate::dress::DRAWN_TRUNK_M;
use crate::shape::Shape;
use crate::tract::CELL_M;
use isle::Placement;
use isle::catalog::{Role, catalog};
use isle::draws::Draws;
use movement::Terrain;
use movement::heights::Heights;

/// A pond as a room and the page take it: its middle, the height its water stands at, and its bed's under the middle,
/// metres.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pond {
    pub at: [f64; 2],
    pub level: f64,
    pub bed: f64,
}

/// How far round a pond's middle nothing stands but its water and the ground a body fishes it from, metres: past the
/// cells its bowl bends (3 m out on a side, so 4.2 m at a corner) by a tree's drawn trunk.
pub const POND_CLEAR_M: f64 = 5.5;
/// The share of blocks that hold a pond, where one has room.
const POND_SHARE: f64 = 0.5;
/// How far its water stands under the lowest of the ground round its bowl, and its bed under its water, metres: its
/// shore a step up from the water, its middle to a body's knee.
const SHORE_M: f64 = 0.4;
const DEPTH_M: f64 = 0.6;
/// How much the ground round it may rise and fall, metres: gentle ground, not a bank's.
const GENTLE_M: f64 = 0.8;
/// How far its middle stands off the trail's clear breadth, from the arrival and each door, and from each post and
/// spot, metres: off the way, and clear of whatever stands at a post or a spot and the foes that come to one.
const OFF_TRAIL_M: f64 = 2.0;
const CLEAR_OF_DOORS_M: f64 = 24.0;
const CLEAR_OF_SITES_M: f64 = 8.0;
/// The height under which the islands' drawing paints the shore's sand (client/src/islands/isleShader.ts `BEACH_M`):
/// a pond's bed lies over it, as all a tract's ground does.
const SAND_M: f64 = 3.0;
/// The stream of the tract's seed a pond is drawn on.
const POND_STREAM: u64 = 0x7a5;

/// What a pond is sited clear of: the floor's shape, the ground's grid, the tract's placements, its bare grounds, its
/// posts and spots, and where a body arrives and its doors.
pub(crate) struct Room<'a> {
    pub shape: &'a Shape,
    pub ground: &'a Heights,
    pub placements: &'a [Placement],
    pub bare: &'a [([f64; 2], f64)],
    pub sites: [&'a [[f64; 2]]; 2],
    pub doors: [[f64; 2]; 3],
}

/// The pond a tract holds, if its seed gives it one and its floor has room: drawn among every corner of the ground's
/// cells where one stands clear.
pub(crate) fn pond(room: &Room, seed: u64) -> Option<Pond> {
    let mut draws = Draws::of(seed, POND_STREAM);
    if draws.unit() >= POND_SHARE {
        return None;
    }
    let [west, north, east, south] = room.shape.reach();
    let corner = |edge: f64| (edge / CELL_M).ceil() * CELL_M;
    let mut open = Vec::new();
    let mut y = corner(north);
    while y <= south {
        let mut x = corner(west);
        while x <= east {
            if let Some(pond) = sited(room, [x, y]) {
                open.push(pond);
            }
            x += CELL_M;
        }
        y += CELL_M;
    }
    (!open.is_empty()).then(|| open[draws.index(open.len())])
}

/// The pond with its middle at `at`, a corner of the ground's cells, where one stands clear there.
fn sited(room: &Room, at: [f64; 2]) -> Option<Pond> {
    let shape = room.shape;
    let clear = shape.inside(at) >= POND_CLEAR_M
        && shape.trail_distance(at) >= shape.trail_half + OFF_TRAIL_M + POND_CLEAR_M
        && room.doors.iter().all(|&door| apart(at, door) >= CLEAR_OF_DOORS_M)
        && room.bare.iter().all(|&(middle, reach)| apart(at, middle) >= reach + POND_CLEAR_M)
        && room.sites.iter().flat_map(|sites| sites.iter()).all(|&site| apart(at, site) >= CLEAR_OF_SITES_M)
        && room.placements.iter().all(|placement| cleared(placement) || clear_of(placement, at));
    if !clear {
        return None;
    }
    let (round, _) = cells(at);
    let heights: Vec<f64> = round.iter().map(|&cell| room.ground.height_at(cell[0], cell[1])).collect();
    let (low, high) =
        heights.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), &at| (low.min(at), high.max(at)));
    let on_ground = round.iter().all(|&cell| room.ground.stands_at(cell[0], cell[1]));
    let level = low - SHORE_M;
    let bed = level - DEPTH_M;
    (on_ground && high - low <= GENTLE_M && bed >= SAND_M).then_some(Pond { at, level, bed })
}

/// The middles of the sixteen cells round a corner `at`, and which of them are its bowl's four.
fn cells(at: [f64; 2]) -> (Vec<[f64; 2]>, Vec<[f64; 2]>) {
    let offsets = [-3.0, -1.0, 1.0, 3.0];
    let round = offsets.iter().flat_map(|&down| offsets.map(|across| [at[0] + across, at[1] + down])).collect();
    let bowl =
        [[-1.0, -1.0], [1.0, -1.0], [-1.0, 1.0], [1.0, 1.0]].map(|[across, down]| [at[0] + across, at[1] + down]);
    (round, bowl.to_vec())
}

/// Whether a placement is cleared from a pond's ground rather than kept from it: a tree under a great tree's size, a
/// fern, a tuft of grass.
fn cleared(placement: &Placement) -> bool {
    match catalog().module(placement.module).role {
        Role::Tree => placement.scale < crate::dress::GREAT_SCALE.0,
        Role::Shrub | Role::Grass => true,
        _ => false,
    }
}

/// Whether a placement kept stands clear of a pond at `at`: a tree by its drawn trunk, all else by its footprint.
fn clear_of(placement: &Placement, at: [f64; 2]) -> bool {
    let module = catalog().module(placement.module);
    let reach = if module.role == Role::Tree {
        DRAWN_TRUNK_M * placement.scale
    } else {
        libm::hypot(module.size[0], module.size[1]) / 2.0 * placement.scale
    };
    apart([placement.at[0], placement.at[1]], at) >= POND_CLEAR_M + reach
}

/// The ground with a pond's bowl dug: its four cells at its bed.
pub(crate) fn dug(ground: &Heights, pond: &Pond) -> Heights {
    let mut floats = ground.to_floats();
    let [west, north, cell, columns] = [floats[0], floats[1], floats[2], floats[3]];
    let (_, bowl) = cells(pond.at);
    for [x, y] in bowl {
        let (column, row) = (((x - west) / cell).floor(), ((y - north) / cell).floor());
        floats[movement::heights::SHAPE_FLOATS + (row * columns + column) as usize] = pond.bed;
    }
    Heights::from_floats(&floats).unwrap_or_else(|| unreachable!("a grid of its own shape, every height finite"))
}

/// The placements a pond leaves standing: all but those cleared from its ground.
pub(crate) fn left(placements: Vec<Placement>, pond: &Pond) -> Vec<Placement> {
    placements
        .into_iter()
        .filter(|placement| !cleared(placement) || apart([placement.at[0], placement.at[1]], pond.at) >= POND_CLEAR_M)
        .collect()
}

fn apart(one: [f64; 2], other: [f64; 2]) -> f64 {
    libm::hypot(one[0] - other[0], one[1] - other[1])
}

#[cfg(test)]
#[path = "pond_tests.rs"]
mod pond_tests;
