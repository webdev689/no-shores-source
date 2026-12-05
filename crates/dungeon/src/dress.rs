//! What a dungeon's rooms hold worth stopping at, each style with its own: a carved mural on a straight wall
//! (`murals.rs`), a statue in a corner (`statues.rs`), a relic on a plinth off the main way (`relics.rs`), and each
//! seal's arena dressed with great braziers (`arena_dress.rs`). Each is laid after everything else a dungeon lays, on
//! lanes of its own, so it keeps clear of what already stands and moves no other draw. The page draws each in its
//! style; the rules know only its solid and its lights.

use crate::{CELL_M, Dungeon, SIDES, Side, posts_for};

/// A mural: its room, its two cells along the wall, the wall's side of them, and the box it stands proud of the wall
/// (min x, min y, max x, max y, top), up from its storey's floor.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mural {
    pub room: usize,
    pub cells: [usize; 2],
    pub wall: Side,
    pub solid: [f64; 5],
}

/// A statue on its plinth: its room and cell, its plinth's middle on the floor (x, y, z), the way it faces (a unit
/// step across the floor, toward its room's middle), and its box.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Statue {
    pub room: usize,
    pub cell: usize,
    pub at: [f64; 3],
    pub facing: [f64; 2],
    pub solid: [f64; 5],
}

/// A relic: its room and cell, where it rests on its plinth's top (x, y, z), its plinth's box, and its own light.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Relic {
    pub room: usize,
    pub cell: usize,
    pub at: [f64; 3],
    pub solid: [f64; 5],
    pub glow: [f64; 3],
}

/// How far a new solid keeps from every solid already standing, and from a torch's or a candle's flame (m), as the
/// props keep from a flame (`furnish.rs`).
pub(crate) const SOLID_GAP_M: f64 = 0.05;
pub(crate) const FLAME_GAP_M: f64 = 0.5;

/// What stands while the dressing is laid: every solid (as `Dungeon::boxes` gives them) and every torch's and
/// candle's flame, each new piece's added as it stands.
pub(crate) struct Standing {
    pub boxes: Vec<[f64; 6]>,
    pub flames: Vec<[f64; 3]>,
}

impl Standing {
    /// Whether a solid on a storey stands clear of every solid there by SOLID_GAP_M, and of every flame by
    /// FLAME_GAP_M.
    pub(crate) fn clear(&self, dungeon: &Dungeon, solid: &[f64; 5], storey: usize) -> bool {
        let on = |z: f64| dungeon.storey_under(z) == storey;
        let met = |held: &&[f64; 6]| {
            let gap_x = (held[0] - solid[2]).max(solid[0] - held[2]);
            let gap_y = (held[1] - solid[3]).max(solid[1] - held[3]);
            gap_x.max(gap_y) < SOLID_GAP_M
        };
        let flames_clear =
            self.flames.iter().filter(|at| on(at[2])).all(|at| apart([at[0], at[1]], solid) >= FLAME_GAP_M);
        flames_clear && !self.boxes.iter().filter(|held| on(held[5])).any(|held| met(&held))
    }

    /// Adds a solid standing on the floor at `floor`.
    pub(crate) fn add(&mut self, [min_x, min_y, max_x, max_y, top]: [f64; 5], floor: f64) {
        self.boxes.push([min_x, min_y, max_x, max_y, floor, top]);
    }
}

/// How far a point lies from a box across the floor.
pub(crate) fn apart(point: [f64; 2], solid: &[f64; 5]) -> f64 {
    let dx = (solid[0] - point[0]).max(point[0] - solid[2]).max(0.0);
    let dy = (solid[1] - point[1]).max(point[1] - solid[3]).max(0.0);
    (dx * dx + dy * dy).sqrt()
}

impl Dungeon {
    /// Dresses every room: its relics, its statues, its murals and its arenas' braziers, in that order, each clear of
    /// what stood before it.
    pub(crate) fn dress(&mut self, seed: u32) {
        self.set_relics();
        self.stand_statues(seed);
        self.lay_murals(seed);
        self.dress_arenas();
    }

    /// The solids the dressing stands: each mural's, then each statue's, then each relic's plinth.
    pub(crate) fn dress_solids(&self) -> impl Iterator<Item = [f64; 5]> + '_ {
        let murals = self.murals.iter().map(|mural| mural.solid);
        murals.chain(self.statues.iter().map(|statue| statue.solid)).chain(self.relics.iter().map(|relic| relic.solid))
    }

    /// Whether a statue or a relic stands on a cell, which then holds a solid as a prop's does. A mural, flat on its
    /// wall, leaves its cells' floor free.
    #[must_use]
    pub fn dressed(&self, cell: usize) -> bool {
        self.statues.iter().any(|statue| statue.cell == cell) || self.relics.iter().any(|relic| relic.cell == cell)
    }

    /// Whether a room may hold a mural, a statue or a relic at all: never a great space's floor or an arena, a vault
    /// or the hidden one, nor a warren's room.
    pub(crate) fn dressable(&self, room: usize) -> bool {
        let found = &self.rooms[room];
        let block = (found.x / crate::BLOCK_CELLS, found.y / crate::BLOCK_CELLS);
        let warren = self
            .squares
            .iter()
            .position(|&square| square == block)
            .is_some_and(|number| self.warrens.contains(&(number, found.storey)));
        !self.set_apart(room) && !self.vaults.contains(&room) && self.hidden != Some(room) && !warren
    }

    /// Whether a cell is open to the dressing: a quiet cell of its room (so no doorway's), neither the way in's nor the
    /// portal's, under no landmark, and holding no statue or relic.
    pub(crate) fn open_to_dress(&self, room: usize, cell: usize) -> bool {
        self.rooms[room].quiet.contains(&cell)
            && cell != self.way_in.cell
            && cell != self.portal.cell
            && !self.under_landmark(cell)
            && !self.dressed(cell)
    }

    /// Whether a cell is bare: open to the dressing and holding no torch, prop or fixture.
    pub(crate) fn bare(&self, room: usize, cell: usize) -> bool {
        let in_cell = |at: [f64; 3]| self.cell_at(at) == cell;
        self.open_to_dress(room, cell)
            && !self.torches.iter().any(|torch| in_cell(torch.at))
            && !self.props.iter().any(|prop| in_cell(prop.at))
            && !self.fixtures.iter().any(|fixture| in_cell(fixture.at))
    }

    /// What stands as a phase of the dressing begins: every solid, where each collapse is struck and the floor it
    /// falls on, as high as what is struck, and every flame a solid keeps clear of.
    pub(crate) fn standing(&self) -> Standing {
        let unlit = self.fixtures.iter().filter(|fixture| fixture.solid.is_none()).map(|fixture| fixture.at);
        let fallen = self.collapses.iter().flat_map(|collapse| {
            let [.., top] = collapse.struck;
            [collapse.struck, collapse.crushed]
                .map(|[min_x, min_y, max_x, max_y, bottom, _]| [min_x, min_y, max_x, max_y, bottom, top])
        });
        let boxes = self.boxes().into_iter().chain(fallen).collect();
        Standing { boxes, flames: self.torches.iter().map(|torch| torch.at).chain(unlit).collect() }
    }

    /// Whether a room's free cells, those holding no solid, stay one walk and as many as its band, with `cell` taken.
    pub(crate) fn walk_holds_without(&self, room: usize, cell: usize) -> bool {
        let cells = &self.rooms[room].cells;
        let free: Vec<usize> = cells.iter().copied().filter(|&at| at != cell && !self.holds_solid(at)).collect();
        let Some(&first) = free.first() else { return false };
        if free.len() < posts_for(cells.len()) {
            return false;
        }
        let mut reached = vec![first];
        let mut todo = vec![first];
        while let Some(at) = todo.pop() {
            for next in SIDES.into_iter().filter_map(|side| self.beside(at, side)) {
                if free.contains(&next) && !reached.contains(&next) {
                    reached.push(next);
                    todo.push(next);
                }
            }
        }
        reached.len() == free.len()
    }

    /// A room's middle across the floor (x, y).
    pub(crate) fn middle_of(&self, room: usize) -> [f64; 2] {
        let found = &self.rooms[room];
        [(found.x as f64 + found.width as f64 / 2.0) * CELL_M, (found.y as f64 + found.depth as f64 / 2.0) * CELL_M]
    }
}
