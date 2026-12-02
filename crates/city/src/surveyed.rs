//! The city's ground as its town grows on it: read once on a lattice over the whole reach and blended between, so the
//! many thousand reads a city's streets, plots and buildings make cost a few multiplications each instead of a walk
//! through the land's every layer. The city is seen from its plaza, not walked, so ground blended over a lattice
//! `STEP_M` wide stands its buildings close enough; the ways are painted on the land itself. Its rivers are kept as
//! the land's own lines, so water narrower than the lattice is never missed between its nodes.

use std::collections::BTreeMap;

use land::ground::CoursePoint;
use town::site::Land;

/// The lattice's step, metres.
pub const STEP_M: f64 = 16.0;

/// The ground read on a lattice: each node's height and whether water stands there; and the rivers' segments, each
/// listed under the lattice squares its channel reaches into.
#[derive(Debug, Clone)]
pub struct Surveyed {
    /// The first node, at the lowest x and y.
    origin: [f64; 2],
    side: usize,
    height: Vec<f64>,
    wet: Vec<bool>,
    rivers: Vec<[CoursePoint; 2]>,
    /// Each square's rivers, by its lowest node's number.
    squares: BTreeMap<usize, Vec<usize>>,
}

impl Surveyed {
    /// Reads `land` on the lattice over a square `reach` metres each way round `centre`, a step past it.
    #[must_use]
    pub fn read(land: &impl Land, centre: [f64; 2], reach: f64) -> Self {
        let half = libm::ceil(reach / STEP_M) + 1.0;
        let side = 2 * half as usize + 1;
        let origin = [centre[0] - half * STEP_M, centre[1] - half * STEP_M];
        let mut surveyed = Self {
            origin,
            side,
            height: Vec::with_capacity(side * side),
            wet: Vec::new(),
            rivers: Vec::new(),
            squares: BTreeMap::new(),
        };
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

    /// The lattice with the land's rivers (each its points along its course, as `land::ground::Ground` keeps them),
    /// read exactly wherever they cross it.
    #[must_use]
    pub fn with_rivers(mut self, rivers: &[Vec<CoursePoint>]) -> Self {
        let last = (self.side - 2) as f64;
        let node = |value: f64, from: f64| libm::floor((value - from) / STEP_M).clamp(0.0, last) as usize;
        for pair in rivers.iter().flat_map(|course| course.windows(2)) {
            let (from, to) = (pair[0], pair[1]);
            let half = from.width.max(to.width) / 2.0;
            let (west, east) = (from.x.min(to.x) - half, from.x.max(to.x) + half);
            let (north, south) = (from.y.min(to.y) - half, from.y.max(to.y) + half);
            let reach = (last + 1.0) * STEP_M;
            let [left, top] = self.origin;
            if east < left || west > left + reach || south < top || north > top + reach {
                continue;
            }
            let number = self.rivers.len();
            self.rivers.push([from, to]);
            for row in node(north, self.origin[1])..=node(south, self.origin[1]) {
                for column in node(west, self.origin[0])..=node(east, self.origin[0]) {
                    self.squares.entry(row * self.side + column).or_default().push(number);
                }
            }
        }
        self
    }

    /// Whether a point lies in a river's channel, as the land finds it: within half the river's width there.
    fn in_river(&self, x: f64, y: f64, square: usize) -> bool {
        self.squares.get(&square).is_some_and(|numbers| {
            numbers.iter().any(|&number| {
                let [from, to] = self.rivers[number];
                let span = [to.x - from.x, to.y - from.y];
                let length = span[0] * span[0] + span[1] * span[1];
                let share = if length > 0.0 {
                    land::exact::clamp(((x - from.x) * span[0] + (y - from.y) * span[1]) / length, 0.0, 1.0)
                } else {
                    0.0
                };
                let (across, down) = (x - from.x - span[0] * share, y - from.y - span[1] * share);
                (across * across + down * down).sqrt() < land::exact::lerp(from.width, to.width, share) / 2.0
            })
        })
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

    /// Wet where any node round the point is, so a town grown on it keeps a lattice step off broad water; or in a
    /// river's channel, however narrow.
    fn wet(&self, x: f64, y: f64) -> bool {
        let (column, row, _, _) = self.cell(x, y);
        let at = |column: usize, row: usize| self.wet[row * self.side + column];
        at(column, row)
            || at(column + 1, row)
            || at(column, row + 1)
            || at(column + 1, row + 1)
            || self.in_river(x, y, row * self.side + column)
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

    #[test]
    fn a_river_narrower_than_the_lattice_is_wet_between_its_nodes() {
        // a river 6 m wide running north between two node columns (x = 0 and 16), its nodes all dry
        let land = (|_: f64, _: f64| 3.0, |x: f64, _: f64| (5.0..11.0).contains(&x));
        let point = |x: f64, y: f64| CoursePoint { x, y, level: 2.0, width: 6.0, depth: 1.0 };
        let river = vec![point(8.0, -90.0), point(8.0, 0.0), point(8.0, 90.0)];
        let surveyed = Surveyed::read(&land, [0.0, 0.0], 100.0).with_rivers(&[river]);
        for y in [-80.0, -7.5, 0.0, 33.3, 79.0] {
            for x in [5.5, 8.0, 10.5] {
                assert!(surveyed.wet(x, y), "{x}, {y} in the river reads dry");
            }
            for x in [-4.0, 4.5, 11.5, 20.0] {
                assert!(!surveyed.wet(x, y), "{x}, {y} beside the river reads wet");
            }
        }
    }
}
