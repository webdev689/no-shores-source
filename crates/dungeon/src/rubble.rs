//! Rubble across a corridor, as Zelda's blocked tunnels are: in each block, the one corridor cell off the main way
//! whose closing leaves every room the walk reaches still reached, but lengthens the walk to some room the most, so
//! clearing it opens a shortcut; ties to the lowest cell. Never on a flight's landing or a space's, in a warren, beside
//! a room, a flight or open air, nor where a torch or a fixture stands. The hidden vault and the alcoves are walked
//! shut, as their walls stand, and each block's rubble is weighed with the blocks' laid before it.

use crate::block::BLOCK_CELLS;
use crate::{CELL_M, Cell, Dungeon, SIDES};

/// How high rubble fills its corridor's cell (m), under a corridor's ceiling (`CORRIDOR_HEIGHT_M`).
pub const RUBBLE_HIGH_M: f64 = 2.4;

impl Dungeon {
    /// Heaps each block's rubble, the blocks in their order.
    pub(crate) fn heap_rubble(&mut self) {
        let shut: Vec<usize> = self.hidden.iter().chain(&self.alcoves).copied().collect();
        for block in 0..self.squares.len() {
            let base = self.steps_shut(&shut, &self.rubble);
            let walks: Vec<u32> = (0..self.rooms.len()).map(|room| self.walk_of(room, &base)).collect();
            let reached: Vec<usize> =
                (0..self.rooms.len()).filter(|room| !shut.contains(room) && walks[*room] != u32::MAX).collect();
            let mut weighed: Vec<(usize, Option<u32>)> = Vec::new();
            let mut best: Option<(u32, usize)> = None;
            for cell in self.rubble_places(block) {
                // A cell of a run with no turning off it cuts the run as any other of its cells does.
                let run = self.run_of(cell);
                let lengthened = match weighed.iter().find(|(first, _)| *first == run) {
                    Some(&(_, lengthened)) => lengthened,
                    None => {
                        let mut closed = self.rubble.clone();
                        closed.push(cell);
                        let steps = self.steps_shut(&shut, &closed);
                        let longer = reached.iter().try_fold(0, |most: u32, &room| {
                            let walk = self.walk_of(room, &steps);
                            (walk != u32::MAX).then(|| most.max(walk - walks[room]))
                        });
                        weighed.push((run, longer));
                        longer
                    }
                };
                if let Some(longer) = lengthened.filter(|&longer| longer > 0)
                    && best.is_none_or(|(most, _)| longer > most)
                {
                    best = Some((longer, cell));
                }
            }
            if let Some((_, cell)) = best {
                self.rubble.push(cell);
            }
        }
    }

    /// The box rubble fills in its corridor's cell: the cell across, from its floor up RUBBLE_HIGH_M.
    #[must_use]
    pub fn rubble_box(&self, cell: usize) -> [f64; 6] {
        let [x, y] = self.centre(cell);
        let (half, floor) = (CELL_M / 2.0, self.floor_of(cell));
        [x - half, y - half, x + half, y + half, floor, floor + RUBBLE_HIGH_M]
    }

    /// A block's corridor cells rubble may fill, lowest first.
    fn rubble_places(&self, block: usize) -> Vec<usize> {
        let (square, plane) = (self.squares[block], self.plane());
        let landings: Vec<usize> = self
            .stairs
            .iter()
            .flat_map(|stair| [stair.upper * plane + stair.top, (stair.upper + 1) * plane + stair.bottom])
            .chain(self.spaces.iter().flat_map(|space| [space.entry, space.exit]))
            .collect();
        let held = |cell: usize| {
            self.torches.iter().any(|torch| self.cell_at(torch.at) == cell)
                || self.fixtures.iter().any(|fixture| self.cell_at(fixture.at) == cell)
        };
        let walled = |cell: usize| {
            SIDES
                .into_iter()
                .filter_map(|side| self.beside(cell, side))
                .all(|next| matches!(self.cells[next], Cell::Rock | Cell::Corridor) && !landings.contains(&next))
        };
        let mut places = Vec::new();
        for storey in 0..self.block_storeys[block] {
            if self.warrens.contains(&(block, storey)) {
                continue;
            }
            for y in 0..BLOCK_CELLS {
                for x in 0..BLOCK_CELLS {
                    let cell = self.cell_of(square, storey, x, y);
                    let open = self.cells[cell] == Cell::Corridor && !self.main_way.contains(&cell);
                    if open && !landings.contains(&cell) && walled(cell) && !held(cell) {
                        places.push(cell);
                    }
                }
            }
        }
        places.sort_unstable();
        places
    }

    /// The run of corridor a cell lies on, by its lowest cell: the cells a walk steps through one way in and one way
    /// out, the cell itself where it is a turning, a dead end or a landing.
    fn run_of(&self, cell: usize) -> usize {
        let through = |at: usize| self.cells[at] == Cell::Corridor && self.walk_from(at).count() == 2;
        if !through(cell) {
            return cell;
        }
        let (mut lowest, mut todo, mut seen) = (cell, vec![cell], vec![cell]);
        while let Some(at) = todo.pop() {
            for next in self.walk_from(at) {
                if through(next) && !seen.contains(&next) {
                    lowest = lowest.min(next);
                    seen.push(next);
                    todo.push(next);
                }
            }
        }
        lowest
    }

    /// Each cell's walk from the way in with the rooms `shut` and the cells `closed` walked round, u32::MAX for one
    /// never reached.
    fn steps_shut(&self, shut: &[usize], closed: &[usize]) -> Vec<u32> {
        let blocked =
            |cell: usize| closed.contains(&cell) || self.room_at(cell).is_some_and(|room| shut.contains(&room));
        let mut steps = vec![u32::MAX; self.cells.len()];
        let mut todo = std::collections::VecDeque::from([self.way_in.cell]);
        steps[self.way_in.cell] = 0;
        while let Some(cell) = todo.pop_front() {
            for next in self.walk_from(cell) {
                if steps[next] == u32::MAX && !blocked(next) {
                    steps[next] = steps[cell] + 1;
                    todo.push_back(next);
                }
            }
        }
        steps
    }

    /// A room's walk by `steps`: the fewest to any of its cells.
    fn walk_of(&self, room: usize, steps: &[u32]) -> u32 {
        self.rooms[room].cells.iter().map(|&cell| steps[cell]).min().unwrap_or(u32::MAX)
    }
}
