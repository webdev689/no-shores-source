//! A tract's shape as laid this week: its handcrafted trail, floors and rises, mirrored north to south or not, the
//! trail's inner turns swayed across its way and raised or lowered a little, its floors widened or narrowed a little,
//! its rises shifted; and from it, how far inside its floor a point lies, how far off the trail, and its floor's
//! height, eased between the heights written along the trail and its rises and rolling a little away from the trail.

use crate::forest::{Cave, TractKind};
use core::f64::consts::PI;
use isle::catalog::catalog;
use isle::draws::{Draws, Noise};
use isle::shape::smooth;

/// How far either side of the trail its own floor runs past its bare ground, metres: the verge a rider's way keeps.
pub(crate) const VERGE_M: f64 = 1.5;
/// How far the trail's inner turns are swayed across its way, how far raised or lowered, and how far its rises
/// shift, at most, metres; and how much its floors widen or narrow, a share.
const SWAY_M: f64 = 3.0;
const TURN_RISE_M: f64 = 0.8;
const RISE_SHIFT_M: f64 = 1.5;
const FLOOR_SPREAD: f64 = 0.08;
/// How far apart the heights written along the trail are kept, metres, as its turns between them are eased.
const KEY_EVERY_M: f64 = 10.0;
/// The squared run under which a height's pull stops growing, metres squared: the floor is smooth round each.
const KEY_SOFT_M2: f64 = 36.0;
/// How far the floor rolls, metres, over what breadth, and how far off the trail it rolls in full.
const ROLL_M: f64 = 1.2;
const ROLL_BREADTH_M: f64 = 24.0;
const ROLL_OFF_TRAIL_M: f64 = 6.0;
/// How far a set piece shifts, metres, and turns, radians, at most, as its tract is laid.
const PIECE_SHIFT_M: f64 = 1.0;
const PIECE_TURN: f64 = 0.08;
/// How far a cave's chamber's open floor reaches from its middle, metres: to inside the wilds' chamber's walls.
pub(crate) const CHAMBER_FLOOR_M: f64 = 11.5;

/// A set piece as laid: its module, the middle of its base, and the bearing its front faces, radians clockwise from
/// north.
#[derive(Clone, Copy, Debug)]
pub(crate) struct Standing {
    pub module: u16,
    pub at: [f64; 2],
    pub facing: f64,
}

/// A tract's shape, in its own frame.
#[derive(Clone, Debug)]
pub(crate) struct Shape {
    /// The trail's turns, x, y and the height there.
    pub trail: Vec<[f64; 3]>,
    pub trail_half: f64,
    /// Every floor, each a capsule `[x1, y1, x2, y2, half]`, the trail's own among them.
    pub floors: Vec<[f64; 5]>,
    /// Stacks and elders, each `[x, y, scale]`.
    pub stacks: Vec<[f64; 3]>,
    pub elders: Vec<[f64; 3]>,
    /// Cliffs along the trail's stretches: from, to and side.
    pub cliffs: Vec<[f64; 3]>,
    /// Its set pieces, and the caves its trail runs through.
    pub pieces: Vec<Standing>,
    pub caves: Vec<Cave>,
    /// The heights the floor is eased between: along the trail and its rises, each `[x, y, height]`.
    keys: Vec<[f64; 3]>,
    roll: Noise,
}

impl Shape {
    /// The tract's shape as its draws lay it, its heights written from `level` over the sea.
    pub(crate) fn of(kind: &TractKind, level: f64, draws: &mut Draws, roll: Noise) -> Self {
        let flip = if draws.unit() < 0.5 { 1.0 } else { -1.0 };
        let mirrored = |[x, y, rest]: [f64; 3]| [x, y * flip, rest];
        let last = kind.trail.len() - 1;
        let mut trail: Vec<[f64; 3]> = kind.trail.iter().map(|&[x, y, height]| [x, y * flip, level + height]).collect();
        for at in 1..last {
            let (before, after) = (trail[at - 1], trail[at + 1]);
            let (east, south) = (after[0] - before[0], after[1] - before[1]);
            let length = libm::hypot(east, south).max(1e-9);
            let sway = draws.between(-SWAY_M, SWAY_M);
            trail[at][0] -= south / length * sway;
            trail[at][1] += east / length * sway;
            trail[at][2] += draws.between(-TURN_RISE_M, TURN_RISE_M);
        }
        let mut floors: Vec<[f64; 5]> = kind
            .floors
            .iter()
            .map(|&[x1, y1, x2, y2, half]| {
                [x1, y1 * flip, x2, y2 * flip, half * (1.0 + draws.between(-FLOOR_SPREAD, FLOOR_SPREAD))]
            })
            .collect();
        let along_trail = kind.trail_half + VERGE_M;
        for pair in trail.windows(2) {
            let half = along_trail.max(kind.trail_floor);
            floors.push([pair[0][0], pair[0][1], pair[1][0], pair[1][1], half]);
        }
        for &share in kind.caves.iter().flat_map(|cave| &cave.chambers) {
            let (at, _) = along(&trail, share);
            floors.push([at[0], at[1], at[0], at[1], CHAMBER_FLOOR_M]);
        }
        let mut keys = Vec::new();
        for pair in trail.windows(2) {
            let run = libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
            let steps = (run / KEY_EVERY_M).ceil().max(1.0);
            for step in 0..steps as u32 {
                let along = f64::from(step) / steps;
                keys.push([0, 1, 2].map(|axis| pair[0][axis] + (pair[1][axis] - pair[0][axis]) * along));
            }
        }
        keys.push(trail[last]);
        for &[x, y, height] in &kind.rises {
            keys.push([x, y * flip, level + height + draws.between(-RISE_SHIFT_M, RISE_SHIFT_M)]);
        }
        let cliffs = kind.cliffs.iter().map(|&[from, to, side]| [from, to, side * flip]).collect();
        let mut pieces = Vec::new();
        for piece in &kind.pieces {
            let Some(module) = catalog().number(&piece.module) else { continue };
            let shift = [draws.between(-PIECE_SHIFT_M, PIECE_SHIFT_M), draws.between(-PIECE_SHIFT_M, PIECE_SHIFT_M)];
            // Mirrored north to south, a front facing a bearing faces its reflection.
            let facing = if flip < 0.0 { PI - piece.facing.to_radians() } else { piece.facing.to_radians() };
            let at = [piece.at[0] + shift[0], piece.at[1] * flip + shift[1]];
            pieces.push(Standing { module, at, facing: facing + draws.between(-PIECE_TURN, PIECE_TURN) });
        }
        Shape {
            trail,
            trail_half: kind.trail_half,
            floors,
            stacks: kind.stacks.iter().copied().map(mirrored).collect(),
            elders: kind.elders.iter().copied().map(mirrored).collect(),
            cliffs,
            pieces,
            caves: kind.caves.clone(),
            keys,
            roll,
        }
    }

    /// How far inside its floor a point lies, metres (negative outside).
    pub(crate) fn inside(&self, at: [f64; 2]) -> f64 {
        self.floors
            .iter()
            .map(|&[x1, y1, x2, y2, half]| half - distance_to_segment(at, [x1, y1], [x2, y2]))
            .fold(f64::NEG_INFINITY, f64::max)
    }

    /// How far a point lies from the trail's line, metres.
    pub(crate) fn trail_distance(&self, at: [f64; 2]) -> f64 {
        self.trail
            .windows(2)
            .map(|pair| distance_to_segment(at, [pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]))
            .fold(f64::INFINITY, f64::min)
    }

    /// The floor's height at a point: eased between its heights, each pulling as the inverse of its squared run,
    /// and rolling a little away from the trail.
    pub(crate) fn floor(&self, at: [f64; 2]) -> f64 {
        let (mut sum, mut weights) = (0.0, 0.0);
        for &[x, y, height] in &self.keys {
            let (east, south) = (x - at[0], y - at[1]);
            let weight = 1.0 / (east * east + south * south + KEY_SOFT_M2);
            sum += weight * height;
            weights += weight;
        }
        let off = self.trail_distance(at) - self.trail_half;
        let roll = self.roll.fractal(at[0] / ROLL_BREADTH_M, at[1] / ROLL_BREADTH_M, 3) * ROLL_M;
        sum / weights + roll * smooth(0.0, ROLL_OFF_TRAIL_M, off)
    }

    /// The trail's length, metres.
    pub(crate) fn length(&self) -> f64 {
        self.trail.windows(2).map(|pair| libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1])).sum()
    }

    /// The point a share of the way along the trail, and the unit way it runs there.
    pub(crate) fn along(&self, share: f64) -> ([f64; 2], [f64; 2]) {
        along(&self.trail, share)
    }

    /// The square every floor lies in: its west, north, east and south edges.
    pub(crate) fn reach(&self) -> [f64; 4] {
        let start = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
        self.floors.iter().fold(start, |[west, north, east, south], &[x1, y1, x2, y2, half]| {
            [
                west.min(x1 - half).min(x2 - half),
                north.min(y1 - half).min(y2 - half),
                east.max(x1 + half).max(x2 + half),
                south.max(y1 + half).max(y2 + half),
            ]
        })
    }
}

/// The point a share of the way along a trail, and the unit way it runs there.
fn along(trail: &[[f64; 3]], share: f64) -> ([f64; 2], [f64; 2]) {
    let length: f64 = trail.windows(2).map(|pair| libm::hypot(pair[1][0] - pair[0][0], pair[1][1] - pair[0][1])).sum();
    let mut left = share.clamp(0.0, 1.0) * length;
    let last = trail.len() - 2;
    for (number, pair) in trail.windows(2).enumerate() {
        let (east, south) = (pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]);
        let run = libm::hypot(east, south).max(1e-9);
        if left <= run || number == last {
            let into = (left / run).clamp(0.0, 1.0);
            return ([pair[0][0] + east * into, pair[0][1] + south * into], [east / run, south / run]);
        }
        left -= run;
    }
    ([trail[0][0], trail[0][1]], [1.0, 0.0])
}

/// The distance from a point to a segment.
pub(crate) fn distance_to_segment(point: [f64; 2], from: [f64; 2], to: [f64; 2]) -> f64 {
    let (east, south) = (to[0] - from[0], to[1] - from[1]);
    let length = east * east + south * south;
    let share = if length < 1e-12 {
        0.0
    } else {
        (((point[0] - from[0]) * east + (point[1] - from[1]) * south) / length).clamp(0.0, 1.0)
    };
    libm::hypot(point[0] - (from[0] + east * share), point[1] - (from[1] + south * share))
}
