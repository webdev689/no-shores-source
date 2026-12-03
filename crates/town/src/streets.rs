//! The streets: marched off the ways a step at a time, each step turned toward the ground's contour (World 2.0's
//! `march`, settlementGen.js 330-350), until water, too steep a climb, the town's reach, another way, the heart or
//! another district stops them.

use crate::districts::District;
use crate::rows::dense_reach;
use crate::site::{Land, Site};
use crate::standing::hypot;
use crate::ways::{Way, WayKind, Ways, on_ground};

/// A street's step, metres.
const STEP_M: f64 = 8.0;
/// Metres between the streets off a way (World 2.0's organic towns').
pub const SPACING_M: f64 = 32.0;
/// Metres between the streets off a way in a city's dense middle: room for a row each side of every street, back to
/// back with the next street's, and yards between.
pub const DENSE_SPACING_M: f64 = 44.0;
/// How far a step turns toward the contour where the ground is steep (World 2.0's `bend`), and the slopes over which
/// it comes to turn that far.
const BEND: f64 = 0.5;
const BEND_FROM: f64 = 0.02;
const BEND_BY: f64 = 0.12;
/// How far apart the ground's height is read each way for its slope, metres.
const SLOPE_READ_M: f64 = 3.0;
/// How near another way a street stops, as a share of the spacing.
const NEAR_SHARE: f64 = 0.45;

/// What a street is marched over and stops at.
#[allow(missing_debug_implementations)]
pub struct Marcher<'a, L: Land, D: Fn([f64; 2]) -> District> {
    pub site: &'a Site,
    pub land: &'a L,
    pub district_at: &'a D,
}

impl<L: Land, D: Fn([f64; 2]) -> District> Marcher<'_, L, D> {
    /// Whether a street may stand at a point: within the reach, dry, off the heart and what is kept off.
    fn open(&self, at: [f64; 2], kind: WayKind) -> bool {
        let clear = kind.width() / 2.0;
        self.site.inside(at, -3.0)
            && !self.land.wet(at[0], at[1])
            && !self.site.heart.grown(clear).contains(at)
            && !self.site.kept_off(at, clear)
    }

    /// Metres between the streets about a point: wider in a city's dense middle (`rows`).
    pub fn spacing(&self, at: [f64; 2]) -> f64 {
        let heart = crate::yards::middle(&self.site.heart.corners());
        if hypot(at[0] - heart[0], at[1] - heart[1]) <= dense_reach(self.site) { DENSE_SPACING_M } else { SPACING_M }
    }

    /// The ground's fall at a point, as its slope across and down.
    fn slope(&self, at: [f64; 2]) -> [f64; 2] {
        let height = |x: f64, y: f64| self.land.height(x, y);
        let reach = SLOPE_READ_M;
        [
            (height(at[0] + reach, at[1]) - height(at[0] - reach, at[1])) / (2.0 * reach),
            (height(at[0], at[1] + reach) - height(at[0], at[1] - reach)) / (2.0 * reach),
        ]
    }

    /// A way of `kind` marched from `start` toward `heading` (a unit vector), off the way `parent`; None where it
    /// makes fewer than three points.
    pub fn march(&self, ways: &Ways, start: [f64; 2], heading: [f64; 2], kind: WayKind, parent: usize) -> Option<Way> {
        let near = |at: [f64; 2]| ways.near(at, SPACING_M * NEAR_SHARE, parent);
        if !self.open(start, kind) || near(start) {
            return None;
        }
        let district = (self.district_at)(start);
        let mut points = vec![on_ground(self.land, start)];
        let [mut x, mut y] = [points[0][0], points[0][1]];
        let [mut across, mut down] = heading;
        let mut length = 0.0;
        while length < self.site.reach.most() {
            let [fall_x, fall_y] = self.slope([x, y]);
            let steepness = (fall_x * fall_x + fall_y * fall_y).sqrt();
            if steepness > 1e-6 {
                let (mut contour_x, mut contour_y) = (-fall_y / steepness, fall_x / steepness);
                if contour_x * across + contour_y * down < 0.0 {
                    (contour_x, contour_y) = (-contour_x, -contour_y);
                }
                let bend = BEND * land::exact::smooth(BEND_FROM, BEND_BY, steepness);
                across += (contour_x - across) * bend;
                down += (contour_y - down) * bend;
                let size = (across * across + down * down).sqrt();
                (across, down) = (across / size, down / size);
            }
            let next = [x + across * STEP_M, y + down * STEP_M];
            if !self.open(next, kind) || (self.district_at)(next) != district || near(next) {
                break;
            }
            let point = on_ground(self.land, next);
            let last = points[points.len() - 1];
            let run =
                ((point[0] - last[0]) * (point[0] - last[0]) + (point[1] - last[1]) * (point[1] - last[1])).sqrt();
            if (point[2] - last[2]).abs() > kind.steepest() * run {
                break;
            }
            points.push(point);
            [x, y] = [point[0], point[1]];
            length += STEP_M;
        }
        (points.len() > 2).then(|| Way { kind, width: kind.width(), points })
    }
}
