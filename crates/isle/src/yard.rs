//! A Grey Tithe storehouse's yard: a square of palisade on a levelled pad at its hill's top, its gate facing the
//! landing's strand. Inside stand the storehouse with the hoard at its back, the beacon's tower, the Tithe's flag, the
//! guards' fire with their tents, and the tithe's crates and barrels. Every place is laid out in the yard's own frame:
//! metres from its middle, x to the right of one walking in at the gate, y away from the gate.

use crate::shape::{bearing_of, way};
use core::f64::consts::{FRAC_PI_2, PI};

/// Half the yard's side, to the line of its walls, metres; the pad it stands on reaches past its corners.
pub const YARD_HALF_M: f64 = 17.5;
pub const YARD_PAD_M: f64 = 25.0;
/// How long one run of palisade is, metres: five make a side.
pub const WALL_M: f64 = 7.0;

/// The yard: its middle and the bearing its gate faces.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Yard {
    pub at: [f64; 2],
    pub facing: f64,
}

/// What is set in a yard, each by its place in the yard's frame and its turn from the gate's facing.
pub const HALL: ([f64; 2], f64) = ([0.0, 9.5], 0.0);
pub const HOARD: ([f64; 2], f64) = ([0.0, 11.9], 0.0);
pub const TOWER: ([f64; 2], f64) = ([-12.5, -12.0], 0.0);
pub const FLAG: ([f64; 2], f64) = ([12.5, -12.5], 0.0);
pub const FIRE: [f64; 2] = [10.0, -1.0];
pub const TENTS: [[f64; 2]; 2] = [[4.5, -3.0], [12.5, 4.5]];
pub const CRATES: [[f64; 2]; 3] = [[-13.0, 0.0], [-13.0, 5.5], [-12.5, 12.0]];
pub const BARRELS: [[f64; 2]; 2] = [[-8.0, -4.5], [12.5, 12.0]];
/// The guards' posts: an Elite's band before the gate, a band in the yard and a band at the beacon's foot.
pub const POSTS: [[f64; 2]; 3] = [[0.0, -23.0], [-3.0, 1.0], [-9.0, -8.0]];

impl Yard {
    /// The yard on a storehouse's hill top at `at`, its gate facing the strand at `beach`.
    #[must_use]
    pub fn new(at: [f64; 2], beach: [f64; 2]) -> Self {
        Yard { at, facing: bearing_of([beach[0] - at[0], beach[1] - at[1]]) }
    }

    /// A point of the yard's frame in the island's.
    #[must_use]
    pub fn point(&self, [x, y]: [f64; 2]) -> [f64; 2] {
        let ([ahead_x, ahead_y], [right_x, right_y]) = (way(self.facing), way(self.facing + FRAC_PI_2));
        [self.at[0] + right_x * x - ahead_x * y, self.at[1] + right_y * x - ahead_y * y]
    }

    /// A turn in the yard's frame as a bearing in the island's.
    #[must_use]
    pub fn turn(&self, turn: f64) -> f64 {
        self.facing + turn
    }

    /// The gate, in the middle of the wall facing the strand.
    #[must_use]
    pub fn gate(&self) -> [f64; 2] {
        self.point([0.0, -YARD_HALF_M])
    }

    /// Every run of the palisade but the gate's, by its middle and the bearing its face looks out on: five on each
    /// side, the front's middle run the gate.
    #[must_use]
    pub fn walls(&self) -> Vec<([f64; 2], f64)> {
        let mut walls = Vec::new();
        for nth in -2..=2 {
            let along = f64::from(nth) * WALL_M;
            if nth != 0 {
                walls.push((self.point([along, -YARD_HALF_M]), self.turn(0.0)));
            }
            walls.push((self.point([along, YARD_HALF_M]), self.turn(PI)));
            walls.push((self.point([-YARD_HALF_M, along]), self.turn(-FRAC_PI_2)));
            walls.push((self.point([YARD_HALF_M, along]), self.turn(FRAC_PI_2)));
        }
        walls
    }

    /// The guards' posts in the island's frame.
    #[must_use]
    pub fn posts(&self) -> Vec<[f64; 2]> {
        POSTS.iter().map(|&post| self.point(post)).collect()
    }
}
