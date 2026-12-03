//! A town's yards and squares (World 2.0's stage G, settlementGen.js 517-640): a market square paved and ringed by
//! shops facing it, its stalls in rows facing in and a well at its middle; a village green with its well; fields
//! fenced on all four sides; graves in rows along the contour.

use serde::Serialize;

use crate::Draws;
use crate::districts::District;
use crate::hundredth;
use crate::kinds::{Kind, Trade};
use crate::plots::{corners, inside, lattice};
use crate::props::{FENCES, GRAVES, MARKET_WELL, STALLS, WELLS};
use crate::site::Land;
use crate::standing::{Anchor, Front, Lot, Works, along, hypot, yaw_of};

/// What a square is.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum SquareKind {
    Market,
    Green,
    Field,
    Clearing,
}

/// A square: its kind, its ring (four corners in turn) and its ground's level, metres.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
pub struct Square {
    pub kind: SquareKind,
    pub ring: [[f64; 2]; 4],
    pub level: f64,
}

/// A market square's width along its way and its depth back from it, and the most its ground may span, metres.
const MARKET_M: [f64; 2] = [24.0, 20.0];
const MARKET_SPAN_M: f64 = 4.0;
/// A shop's lot round a square, its width and depth; how far its front stands off the square; the gap between.
const RING_LOT_M: [f64; 2] = [9.0, 16.0];
const RING_GAP_M: f64 = 0.5;
const RING_APART_M: f64 = 1.0;
/// How far in from a square's sides its rows of stalls stand, and how far apart its stalls, metres.
const STALL_IN_M: f64 = 3.0;
const STALL_STEP_M: f64 = 3.5;
/// A fence piece's run, metres (its z, 3.2 m).
const FENCE_M: f64 = 3.2;
/// The most a field's ground may span, metres.
const FIELD_SPAN_M: f64 = 4.0;
/// Graves' rows apart and their places along a row apart, metres.
const ROW_M: f64 = 2.6;
const GRAVE_M: f64 = 2.2;
/// The smallest grave marker.
const MARKER: u32 = 43051;

/// The span and the mean of the ground over a ring.
fn ground_over(land: &impl Land, ring: &[[f64; 2]; 4]) -> (f64, f64) {
    let heights: Vec<f64> = lattice(ring, 2.0).into_iter().map(|at| land.height(at[0], at[1])).collect();
    let (low, high) =
        heights.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), &h| (low.min(h), high.max(h)));
    (high - low, heights.iter().sum::<f64>() / heights.len() as f64)
}

/// The middle of a ring of four.
#[must_use]
pub fn middle(ring: &[[f64; 2]; 4]) -> [f64; 2] {
    [ring.iter().map(|at| at[0]).sum::<f64>() / 4.0, ring.iter().map(|at| at[1]).sum::<f64>() / 4.0]
}

impl<L: Land> Works<'_, L> {
    fn square(&mut self, kind: SquareKind, ring: [[f64; 2]; 4], level: f64) -> usize {
        self.squares.push(Square { kind, ring: ring.map(|corner| corner.map(hundredth)), level: hundredth(level) });
        self.squares.len() - 1
    }

    /// A market square opening on its way at `front` (its front's middle, `facing` toward the way): its well, its
    /// stalls in two rows facing in, and shops round its other three sides facing it. Its number, or None where its
    /// ground is not free or too steep.
    pub fn market(
        &mut self,
        front: [f64; 2],
        facing: [f64; 2],
        way: usize,
        district: District,
        draws: &mut Draws,
    ) -> Option<usize> {
        let [wide, deep] = MARKET_M;
        let centre = along(front, facing, -deep / 2.0);
        let ring = corners(centre, facing, wide / 2.0, deep / 2.0);
        let (span, level) = ground_over(self.land, &ring);
        if span > MARKET_SPAN_M || !self.free(&ring, 0.2, true) {
            return None;
        }
        let number = self.square(SquareKind::Market, ring, level);
        if !self.prop(MARKET_WELL, centre, yaw_of(facing), true) {
            self.well(&[centre], yaw_of(facing));
        }
        let across = [-facing[1], facing[0]];
        for side in [1.0, -1.0] {
            let row = along(centre, across, side * (wide / 2.0 - STALL_IN_M));
            let inward = [-across[0] * side, -across[1] * side];
            let mut out = -deep / 2.0 + STALL_IN_M;
            while out <= deep / 2.0 - STALL_IN_M {
                let model = STALLS[(draws.draw() * STALLS.len() as f64) as usize % STALLS.len()];
                self.prop(model, along(row, facing, out), yaw_of(inward), true);
                out += STALL_STEP_M;
            }
        }
        self.take(ring);
        // its shops: behind it facing toward its way, and down each side facing across it
        let back = along(front, facing, -deep - RING_GAP_M);
        let left = along(front, across, wide / 2.0 + RING_GAP_M);
        let right = along(front, across, -wide / 2.0 - RING_GAP_M);
        let runs = [
            (back, across, facing, wide),
            (left, facing, [-across[0], -across[1]], deep),
            (right, facing, across, deep),
        ];
        let mut sample = 0;
        for (start, run, inward, length) in runs {
            let count = libm::floor((length + RING_APART_M) / (RING_LOT_M[0] + RING_APART_M)).max(1.0);
            let step = length / count;
            for k in 0..count as usize {
                // the back run is centred on the square; the sides run back from its front
                let offset =
                    if run == across { -length / 2.0 + step * (k as f64 + 0.5) } else { -step * (k as f64 + 0.5) };
                let lot = Lot {
                    front: along(start, run, offset),
                    facing: inward,
                    width: step - RING_APART_M,
                    depth: RING_LOT_M[1],
                    gap: RING_GAP_M,
                    fronts: Front::Square(number),
                    anchor: Anchor { district, way, sample, side: 0 },
                    abut: false,
                };
                let trade = Trade::ALL[(draws.draw() * Trade::ALL.len() as f64) as usize % Trade::ALL.len()];
                self.stand(&lot, Kind::Shop(trade), draws);
                sample += 1;
            }
        }
        Some(number)
    }

    /// A village green over the heart, its well beside its ways toward its edge: its middle stays open ground, where a
    /// village's folk gather and its errands stand.
    pub fn green(&mut self) {
        let heart = self.site.heart;
        let ring = heart.corners();
        let centre = middle(&ring);
        let level = self.land.height(centre[0], centre[1]);
        self.square(SquareKind::Green, ring, level);
        let reach = [heart.high[0] - heart.low[0], heart.high[1] - heart.low[1]];
        let mut spots = Vec::new();
        for a in [0.0, 0.2, -0.2, 0.35, -0.35] {
            for b in [0.0, 0.2, -0.2, 0.35, -0.35] {
                if f64::abs(a).max(f64::abs(b)) >= 0.35 {
                    spots.push([centre[0] + a * reach[0], centre[1] + b * reach[1]]);
                }
            }
        }
        self.well(&spots, 0.0);
    }

    /// A well at the first of the spots that holds one, the smaller well first.
    fn well(&mut self, spots: &[[f64; 2]], yaw: f64) {
        for &model in WELLS {
            for &spot in spots {
                if self.prop(model, spot, yaw, true) {
                    return;
                }
            }
        }
    }

    /// A field on free, gently sloping ground, fenced along all four sides. Whether it was laid.
    pub fn field(&mut self, ring: [[f64; 2]; 4]) -> bool {
        let (span, level) = ground_over(self.land, &ring);
        if span > FIELD_SPAN_M || !self.free(&ring, 1.0, true) {
            return false;
        }
        self.square(SquareKind::Field, ring, level);
        for k in 0..4 {
            self.fence(ring[k], ring[(k + 1) % 4], k);
        }
        self.take(ring);
        true
    }

    /// Fence pieces end to end from one point to another, each turned along the run.
    fn fence(&mut self, from: [f64; 2], to: [f64; 2], which: usize) {
        let length = ((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1])).sqrt();
        let run = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
        let pieces = libm::ceil(length / FENCE_M);
        let step = length / pieces;
        // a piece's +z runs along the fence
        let yaw = libm::atan2(run[0], -run[1]).to_degrees();
        for k in 0..pieces as usize {
            let model = FENCES[(which + k) % FENCES.len()];
            self.prop(model, along(from, run, step * (k as f64 + 0.5)), yaw, false);
        }
    }

    /// Graves in rows along the ground's contour over a region (a ring of four), each on free ground.
    pub fn graves(&mut self, region: [[f64; 2]; 4], draws: &mut Draws) {
        let centre = middle(&region);
        let height = |x: f64, y: f64| self.land.height(x, y);
        let fall = [
            (height(centre[0] + 3.0, centre[1]) - height(centre[0] - 3.0, centre[1])) / 6.0,
            (height(centre[0], centre[1] + 3.0) - height(centre[0], centre[1] - 3.0)) / 6.0,
        ];
        let steep = (fall[0] * fall[0] + fall[1] * fall[1]).sqrt();
        let contour = if steep > 1e-3 {
            [-fall[1] / steep, fall[0] / steep]
        } else {
            let edge = [region[3][0] - region[0][0], region[3][1] - region[0][1]];
            let length = (edge[0] * edge[0] + edge[1] * edge[1]).sqrt();
            [edge[0] / length, edge[1] / length]
        };
        let across = [-contour[1], contour[0]];
        let reach = region.iter().map(|at| hypot(at[0] - centre[0], at[1] - centre[1])).fold(0.0, f64::max);
        let (rows, places) = (libm::ceil(reach / ROW_M) as i32, libm::ceil(reach / GRAVE_M) as i32);
        for row in -rows..=rows {
            for place in -places..=places {
                let at = along(along(centre, across, f64::from(row) * ROW_M), contour, f64::from(place) * GRAVE_M);
                if inside(&region, at) {
                    // a broad tomb that crowds its row gives way to a marker
                    let model = GRAVES[(draws.draw() * GRAVES.len() as f64) as usize % GRAVES.len()];
                    if !self.prop(model, at, yaw_of(across), true) {
                        self.prop(MARKER, at, yaw_of(across), true);
                    }
                }
            }
        }
    }
}
