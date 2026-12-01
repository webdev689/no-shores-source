//! What a building stands on: a plinth where its ground spans little, a podium of stone whose faces retain the ground
//! where it spans more, none past that (its plot left a garden); and stairs from a door's sill down or up to its way.
//! The town returns these as stands, which the city and the layouts turn into solids.

use serde::Serialize;

use crate::hundredth;
use crate::plots::lattice;
use crate::site::Land;

/// The most the ground under a building spans for a plinth, and for a podium, metres.
pub const PLINTH_SPAN_M: f64 = 0.6;
pub const PODIUM_SPAN_M: f64 = 6.0;
/// How far a floor stands below the highest ground under it, as `crates/layout/src/seat.rs` seats buildings.
pub const SINK_M: f64 = 0.15;
/// How far off its way a sill stands before stairs climb to it, metres.
pub const STAIRS_FROM_M: f64 = 0.4;
/// The ground under a building is read this far apart at most, metres.
const READ_M: f64 = 2.0;
/// A stair's width, its steps' most rise, and its treads' least and most run, metres.
const STAIR_WIDE_M: f64 = 1.6;
const STEP_RISE_M: f64 = 0.18;
const TREAD_M: [f64; 2] = [0.22, 0.3];

/// What a building stands on, and the lowest ground under it.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub enum Footing {
    Plinth { low: f64 },
    Podium { low: f64 },
}

/// What a stand is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum StandKind {
    Plinth,
    Podium,
    Stairs,
    Wall,
}

/// A solid the town stands: its middle at its foot (x, y and the height of its base), its size (across, deep, high)
/// and its turn, degrees clockwise from north as a building's yaw (its depth runs along the turned -z).
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Stand {
    pub kind: StandKind,
    pub at: [f64; 3],
    pub size: [f64; 3],
    pub turn: f64,
}

impl Stand {
    #[must_use]
    pub fn new(kind: StandKind, at: [f64; 3], size: [f64; 3], turn: f64) -> Self {
        Self { kind, at: at.map(hundredth), size: size.map(hundredth), turn: hundredth(turn) }
    }
}

/// A building's footing over the ground under its walls, and its floor's height: None where the ground spans more
/// than a podium holds.
pub fn seat(land: &impl Land, walls: &[[f64; 2]; 4]) -> Option<(Footing, f64)> {
    let heights: Vec<f64> = lattice(walls, READ_M).into_iter().map(|at| land.height(at[0], at[1])).collect();
    let low = heights.iter().copied().fold(f64::INFINITY, f64::min);
    let high = heights.iter().copied().fold(f64::NEG_INFINITY, f64::max);
    let floor = hundredth(high - SINK_M);
    let low = hundredth(low);
    match high - low {
        span if span <= PLINTH_SPAN_M => Some((Footing::Plinth { low }, floor)),
        span if span <= PODIUM_SPAN_M => Some((Footing::Podium { low }, floor)),
        _ => None,
    }
}

/// The stand under a building's walls: its plinth or podium, from the lowest ground to its floor.
#[must_use]
pub fn under(footing: Footing, floor: f64, middle: [f64; 2], size: [f64; 2], turn: f64) -> Stand {
    let (kind, low) = match footing {
        Footing::Plinth { low } => (StandKind::Plinth, low),
        Footing::Podium { low } => (StandKind::Podium, low),
    };
    Stand::new(kind, [middle[0], middle[1], low], [size[0], size[1], (floor - low).max(0.0)], turn)
}

/// Whether stairs from a sill `rise` metres off its way fit the `room` before the way's edge at their least tread.
#[must_use]
pub fn stairs_fit(rise: f64, room: f64) -> bool {
    rise.abs() <= STAIRS_FROM_M || libm::ceil(rise.abs() / STEP_RISE_M) * TREAD_M[0] <= room - 0.1
}

/// Stairs from a door's sill (at `floor`) out along `facing` toward its way, whose edge stands `room` metres off and
/// `edge` high: None where the sill stands within `STAIRS_FROM_M` of it. Its treads drawn in so its foot ends short
/// of the way's edge, never under the least tread.
#[must_use]
pub fn stairs(door: [f64; 2], facing: [f64; 2], floor: f64, edge: f64, room: f64, turn: f64) -> Option<Stand> {
    let rise = (floor - edge).abs();
    if rise <= STAIRS_FROM_M {
        return None;
    }
    let treads = libm::ceil(rise / STEP_RISE_M);
    let tread = ((room - 0.1) / treads).clamp(TREAD_M[0], TREAD_M[1]);
    let run = treads * tread;
    let middle = [door[0] + facing[0] * run / 2.0, door[1] + facing[1] * run / 2.0];
    Some(Stand::new(StandKind::Stairs, [middle[0], middle[1], floor.min(edge)], [STAIR_WIDE_M, run, rise], turn))
}
