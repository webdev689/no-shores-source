//! The city's ground as its town grows on it: read once on a lattice over the whole reach and blended between, so the
//! many thousand reads a city's streets, plots and buildings make cost a few multiplications each instead of a walk
//! through the land's every layer. The city is seen from its plaza, not walked, so ground blended over a lattice
//! `STEP_M` wide stands its buildings close enough; the ways are painted on the land itself.

use town::site::Land;

/// The lattice's step, metres.
pub const STEP_M: f64 = 16.0;

/// The ground read on a lattice: each node's height and whether water stands there.
#[derive(Debug, Clone)]
pub struct Surveyed {
    /// The first node, at the lowest x and y.
    origin: [f64; 2],
    side: usize,
    height: Vec<f64>,
    wet: Vec<bool>,
}

impl Surveyed {
    /// Reads `land` on the lattice over a square `reach` metres each way round `centre`, a step past it.
    #[must_use]
    pub fn read(land: &impl Land, centre: [f64; 2], reach: f64) -> Self {
        let half = libm::ceil(reach / STEP_M) + 1.0;
        let side = 2 * half as usize + 1;
        let origin = [centre[0] - half * STEP_M, centre[1] - half * STEP_M];
        let mut surveyed = Self { origin, side, height: Vec::with_capacity(side * side), wet: Vec::new() };
        surveyed.wet.reserve(side * side);
        for row in 0..side {
            for column in 0..side {
                let (x, y) = (origin[0] + column as f64 * STEP_M, origin[1] + row as f64 * STEP_M);
                surveyed.height.push(land.height(x, y));
                surveyed.wet.push(land.wet(x, y));
            }
        }
        surveyed
    }

    /// The node at or below a point (held inside the lattice), and how far on from it toward the next, 0 to 1.
    fn cell(&self, x: f64, y: f64) -> (usize, usize, f64, f64) {
        let last = (self.side - 2) as f64;
        let across = ((x - self.origin[0]) / STEP_M).clamp(0.0, last + 1.0);
        let down = ((y - self.origin[1]) / STEP_M).clamp(0.0, last + 1.0);
        let (column, row) = (libm::floor(across).min(last), libm::floor(down).min(last));
        (column as usize, row as usize, across - column, down - row)
    }
}

impl Land for Surveyed {
    fn height(&self, x: f64, y: f64) -> f64 {
        let (column, row, across, down) = self.cell(x, y);
        let at = |column: usize, row: usize| self.height[row * self.side + column];
        let north = at(column, row) + (at(column + 1, row) - at(column, row)) * across;
        let south = at(column, row + 1) + (at(column + 1, row + 1) - at(column, row + 1)) * across;
        north + (south - north) * down
    }

    /// Wet where any node round the point is: a town grown on it keeps a lattice step off the water.
    fn wet(&self, x: f64, y: f64) -> bool {
        let (column, row, _, _) = self.cell(x, y);
        let at = |column: usize, row: usize| self.wet[row * self.side + column];
        at(column, row) || at(column + 1, row) || at(column, row + 1) || at(column + 1, row + 1)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_lattice_holds_its_nodes_and_blends_between_them() {
        let land = (|x: f64, y: f64| 0.5 * x - 0.25 * y + 3.0, |x: f64, _: f64| x > 40.0);
        let surveyed = Surveyed::read(&land, [0.0, 0.0], 100.0);
        // a plane is blended exactly, at a node or between
        for &(x, y) in &[(0.0, 0.0), (16.0, -32.0), (7.3, 11.9), (-99.0, 99.0)] {
            assert!((surveyed.height(x, y) - land.height(x, y)).abs() < 1e-9, "{x}, {y}");
        }
        // wet a step before the water, dry two steps from it
        assert!(surveyed.wet(41.0, 0.0) && surveyed.wet(40.0 - STEP_M / 2.0, 0.0));
        assert!(!surveyed.wet(40.0 - 2.0 * STEP_M, 0.0));
    }
}
