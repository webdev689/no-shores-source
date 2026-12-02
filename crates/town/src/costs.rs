//! The least-climbing way over a grid of the ground's costs (World 2.0's `costGrid` and `aStar`, settlementGen.js
//! 842-880): each cell's ground read once, its slope squared weighed heavily, dearer still past the way's steepest,
//! water dearest; sixteen headings, as `layout::paths::find`, never a step steeper than the way may climb, nor across
//! what the town keeps off.

use land::heap::CellHeap;

use crate::site::{Area, Land, Site};

/// A cell's side, metres (World 2.0's `GRID_M`), for a town reaching no farther than `MOST_HALF_CELLS` of them.
pub const CELL_M: f64 = 6.0;
/// The most cells from the grid's middle to its edge: a town reaching farther (a city, kilometres across) has cells
/// as much larger as that takes, so its search holds a few million states, not tens of millions.
const MOST_HALF_CELLS: f64 = 150.0;
/// How far the grid runs past the town's reach, metres.
const BORDER_M: f64 = 40.0;
/// What a metre costs: on level ground one, more by the slope squared times this, ...
const SLOPE_WEIGHT: f64 = 40.0;
/// ... and this more where the ground is steeper than the way may climb, ...
const PAST_STEEPEST: f64 = 30.0;
/// ... and this more over water, bridged.
const WATER: f64 = 60.0;
/// What turning a sixteenth of a turn costs, metres: a road climbs a hill in long legs, not a zig-zag a cell wide.
const TURN_M: f64 = 3.0;

/// The sixteen headings a step takes: the eight neighbours and the eight a knight's move away.
const STEPS: [(i32, i32); 16] = [
    (1, 0),
    (2, 1),
    (1, 1),
    (1, 2),
    (0, 1),
    (-1, 2),
    (-1, 1),
    (-2, 1),
    (-1, 0),
    (-2, -1),
    (-1, -1),
    (-1, -2),
    (0, -1),
    (1, -2),
    (1, -1),
    (2, -1),
];

/// The ground over a square round the town, a cell at a time.
#[derive(Debug)]
pub struct Grid {
    side: usize,
    /// A cell's side, metres.
    cell: f64,
    /// The first cell's centre, at the lowest x and y.
    origin: [f64; 2],
    height: Vec<f64>,
    wet: Vec<bool>,
    /// Each cell's steepest slope, from its neighbours across and down.
    slope: Vec<f64>,
}

impl Grid {
    /// The town's ground, read once a cell.
    #[must_use]
    pub fn new(site: &Site, land: &impl Land) -> Self {
        let reach = site.reach.most() + BORDER_M;
        let cell = CELL_M.max(reach / MOST_HALF_CELLS);
        let half = libm::ceil(reach / cell);
        let side = 2 * half as usize + 1;
        let origin = [site.centre[0] - half * cell, site.centre[1] - half * cell];
        let mut grid = Self {
            side,
            cell,
            origin,
            height: Vec::with_capacity(side * side),
            wet: Vec::with_capacity(side * side),
            slope: Vec::new(),
        };
        for at in 0..side * side {
            let [x, y] = grid.centre(at);
            grid.height.push(land.height(x, y));
            grid.wet.push(land.wet(x, y));
        }
        grid.slope = (0..side * side).map(|at| grid.slope_of(at)).collect();
        grid
    }

    /// A cell's side, metres.
    #[must_use]
    pub fn cell(&self) -> f64 {
        self.cell
    }

    fn centre(&self, at: usize) -> [f64; 2] {
        let (column, row) = (at % self.side, at / self.side);
        [self.origin[0] + column as f64 * self.cell, self.origin[1] + row as f64 * self.cell]
    }

    fn nearest(&self, at: [f64; 2]) -> usize {
        let index =
            |value: f64, from: f64| (libm::round((value - from) / self.cell).max(0.0) as usize).min(self.side - 1);
        index(at[1], self.origin[1]) * self.side + index(at[0], self.origin[0])
    }

    /// The ground's steepest slope in a cell, from its neighbours across and down.
    fn slope_of(&self, at: usize) -> f64 {
        let (column, row) = (at % self.side, at / self.side);
        let height = |column: usize, row: usize| self.height[row * self.side + column];
        let (west, east) = (column.saturating_sub(1), (column + 1).min(self.side - 1));
        let (south, north) = (row.saturating_sub(1), (row + 1).min(self.side - 1));
        let across = (height(east, row) - height(west, row)) / (self.cell * (east - west).max(1) as f64);
        let down = (height(column, north) - height(column, south)) / (self.cell * (north - south).max(1) as f64);
        (across * across + down * down).sqrt()
    }

    /// What a metre of a cell costs a way that may climb `steepest`.
    fn cost(&self, cell: usize, steepest: f64) -> f64 {
        let slope = self.slope[cell];
        let past = if slope > steepest { PAST_STEEPEST } else { 0.0 };
        1.0 + SLOPE_WEIGHT * slope * slope + past + if self.wet[cell] { WATER } else { 0.0 }
    }

    /// The cheapest way from the cell nearest a point to the heart, as cell centres with their heights; None where
    /// none is open. `limited` holds every step to `steepest`; `clear` keeps the way's middle that far off what the
    /// town keeps off.
    #[must_use]
    pub fn find(&self, site: &Site, from: [f64; 2], steepest: f64, limited: bool, clear: f64) -> Option<Vec<[f64; 3]>> {
        let heart = site.heart;
        // A state is a cell and the heading it was entered by (the last, none: the start), so a turn has its price.
        let headings = STEPS.len() + 1;
        let count = self.side * self.side * headings;
        let start = self.nearest(from) * headings + STEPS.len();
        let passable = |cell: usize| heart.contains(self.centre(cell)) || !site.kept_off(self.centre(cell), clear);
        let mut cost = vec![f64::INFINITY; count];
        let mut came = vec![usize::MAX; count];
        let mut heap = CellHeap::with_capacity(4096);
        cost[start] = 0.0;
        heap.push(start as u32, 0.0);
        let mut end = None;
        while let Some(state) = heap.pop() {
            let (cell, heading) = (state as usize / headings, state as usize % headings);
            if heart.contains(self.centre(cell)) {
                end = Some(state as usize);
                break;
            }
            let (column, row) = ((cell % self.side) as i32, (cell / self.side) as i32);
            for (turned, (step_x, step_y)) in STEPS.into_iter().enumerate() {
                let (next_column, next_row) = (column + step_x, row + step_y);
                let side = self.side as i32;
                if next_column < 0 || next_row < 0 || next_column >= side || next_row >= side {
                    continue;
                }
                let next = (next_row * side + next_column) as usize;
                // A knight's move must not jump what a short step would meet: its middle is passable too.
                let middle = ((row + step_y / 2) * side + column + step_x / 2) as usize;
                if !passable(next) || !passable(middle) {
                    continue;
                }
                let length = self.cell * f64::from(step_x * step_x + step_y * step_y).sqrt();
                let grade = (self.height[next] - self.height[cell]).abs() / length;
                if limited && grade > steepest {
                    continue;
                }
                let turn = if heading == STEPS.len() {
                    0
                } else {
                    let apart = heading.abs_diff(turned);
                    apart.min(STEPS.len() - apart)
                };
                let step =
                    length * (self.cost(cell, steepest) + self.cost(next, steepest)) / 2.0 + TURN_M * turn as f64;
                let (total, onto) = (cost[state as usize] + step, next * headings + turned);
                if total < cost[onto] {
                    cost[onto] = total;
                    came[onto] = state as usize;
                    // Every metre costs at least one, so the straight distance to the heart never overestimates.
                    heap.push(onto as u32, total + distance_to_area(heart, self.centre(next)));
                }
            }
        }
        let mut states = vec![end?];
        while let Some(&last) = states.last() {
            if last == start {
                break;
            }
            states.push(came[last]);
        }
        states.reverse();
        Some(
            states
                .iter()
                .map(|&state| {
                    let [x, y] = self.centre(state / headings);
                    [x, y, self.height[state / headings]]
                })
                .collect(),
        )
    }
}

/// How far a point lies outside a box, 0 inside it.
fn distance_to_area(area: Area, at: [f64; 2]) -> f64 {
    let past = |value: f64, low: f64, high: f64| (low - value).max(value - high).max(0.0);
    let (across, down) = (past(at[0], area.low[0], area.high[0]), past(at[1], area.low[1], area.high[1]));
    (across * across + down * down).sqrt()
}
