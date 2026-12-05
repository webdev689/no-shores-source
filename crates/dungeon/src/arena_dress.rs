//! A seal's arena dressed: a great brazier before each of its octagon's four cut corners, its light reaching far
//! across the hall. Each is a fixture with a solid, laid before the seal's pieces are, so the plan keeps its runes,
//! plates, pads and ward clear of them (`room::encounter_plan`). The banners, the seal's sigil inlaid in the floor
//! and the doorways' tall arches are the page's, drawn only.

use crate::fixtures::{Fixture, Kind};
use crate::{CELL_M, Dungeon, storey_floor};

/// A great brazier: its bowl's half width and top, its flame over it, and how far its bowl keeps off the corner of
/// rock it stands before (m).
pub const ARENA_BRAZIER_HALF_M: f64 = 0.45;
pub const ARENA_BRAZIER_TOP_M: f64 = 1.2;
const GREAT_BRAZIER_FLAME_M: f64 = 1.45;
const OFF_CORNER_M: f64 = 0.15;

impl Dungeon {
    /// Stands a great brazier before each cut corner of every arena: diagonally in from the corner of rock each cut
    /// corner cell juts into the hall, in the cell inside it.
    pub(crate) fn dress_arenas(&mut self) {
        for room in self.arenas.clone() {
            let found = &self.rooms[room];
            let floor = storey_floor(found.storey);
            let (west, north) = ((found.x + 1) as f64 * CELL_M, (found.y + 1) as f64 * CELL_M);
            let (east, south) =
                ((found.x + found.width - 1) as f64 * CELL_M, (found.y + found.depth - 1) as f64 * CELL_M);
            let off = OFF_CORNER_M + ARENA_BRAZIER_HALF_M;
            for (x, y) in [
                (west + off, north + off),
                (east - off, north + off),
                (east - off, south - off),
                (west + off, south - off),
            ] {
                let half = ARENA_BRAZIER_HALF_M;
                let solid = [x - half, y - half, x + half, y + half, floor + ARENA_BRAZIER_TOP_M];
                let at = [x, y, floor + GREAT_BRAZIER_FLAME_M];
                self.fixtures.push(Fixture { at, kind: Kind::GreatBrazier, solid: Some(solid) });
            }
        }
    }
}
