//! A dungeon's relics: one, and two in a dungeon of more than RELIC_BLOCKS blocks, each a small precious thing on a
//! stone plinth in the middle of a dead end off the main way (else the room farthest from it), under a light of its
//! own; in a vault, or at the last in the way in's room, where no other room has a place for it. Drawn only past its
//! plinth, which is a solid: no text and no pickup.

use crate::dress::Relic;
use crate::{Dungeon, storey_floor};

/// A dungeon of up to this many blocks holds one relic, a longer one two.
const RELIC_BLOCKS: usize = 3;
/// Its plinth's half width and its top, and its light over the plinth's top (m).
pub const RELIC_HALF_M: f64 = 0.3;
pub const RELIC_PLINTH_M: f64 = 0.9;
pub const RELIC_LIGHT_M: f64 = 1.4;

impl Dungeon {
    /// Each cell's walk from the main way, u32::MAX for one no walk reaches.
    fn steps_off_way(&self) -> Vec<u32> {
        let mut steps = vec![u32::MAX; self.cells.len()];
        let mut todo: std::collections::VecDeque<usize> = self.main_way.iter().copied().collect();
        for &cell in &self.main_way {
            steps[cell] = 0;
        }
        while let Some(cell) = todo.pop_front() {
            for next in self.walk_from(cell) {
                if steps[next] == u32::MAX {
                    steps[next] = steps[cell] + 1;
                    todo.push_back(next);
                }
            }
        }
        steps
    }

    /// Sets the relics, each on the free cell nearest its room's middle that is bare, its plinth clear of every solid
    /// and flame and the room's free cells still one walk and enough. The rooms are tried in turn: those that may be
    /// dressed but the way in's and the end, then the vaults but the hidden one, then the way in's; and among each,
    /// those off the main way first, then the dead ends, then the farthest from the main way; at the very last a
    /// chamber, on a cell none of its pieces stands on, so a dungeon whose chamber took its last free room still
    /// holds its relics.
    pub(crate) fn set_relics(&mut self) {
        let want = if self.squares.len() > RELIC_BLOCKS { 2 } else { 1 };
        let steps = self.steps_off_way();
        let off = |room: usize| self.rooms[room].cells.iter().map(|&cell| steps[cell]).min().unwrap_or(u32::MAX);
        let way_in = self.way_in.room;
        let chamber = self.chamber.as_ref().map(|chamber| chamber.room);
        let tier = |room: usize| {
            if Some(room) == chamber {
                3
            } else if room == way_in {
                2
            } else if self.vaults.contains(&room) {
                1
            } else {
                0
            }
        };
        let open = |room: usize| self.dressable(room) || (self.vaults.contains(&room) && self.hidden != Some(room));
        let mut rooms: Vec<usize> = (0..self.rooms.len())
            .filter(|&room| room != self.end && (room == way_in || open(room) || Some(room) == chamber))
            .filter(|&room| off(room) != u32::MAX)
            .collect();
        rooms.sort_by_key(|&room| {
            (tier(room), off(room) == 0, !self.dead_end(room), core::cmp::Reverse(off(room)), room)
        });
        let mut standing = self.standing();
        for room in rooms {
            if self.relics.len() == want {
                break;
            }
            let found = &self.rooms[room];
            let floor = storey_floor(found.storey);
            let half = RELIC_HALF_M;
            let relic = self.nearest_middle(room, found.cells.len()).into_iter().find_map(|cell| {
                let [x, y] = self.centre(cell);
                let solid = [x - half, y - half, x + half, y + half, floor + RELIC_PLINTH_M];
                let top = floor + RELIC_PLINTH_M;
                // In a chamber, clear of every piece it would meet, its rails and hull drawn alone among them.
                let meets = |piece: &crate::ChamberPiece| {
                    let [west, north, east, south, bottom, _] = piece.bounds;
                    solid[0] < east
                        && solid[2] > west
                        && solid[1] < south
                        && solid[3] > north
                        && bottom < top + RELIC_LIGHT_M
                };
                let fits = self.bare(room, cell)
                    && !self
                        .chamber
                        .as_ref()
                        .is_some_and(|chamber| chamber.cells.contains(&cell) || chamber.pieces.iter().any(meets))
                    && standing.clear(self, &solid, found.storey)
                    && self.walk_holds_without(room, cell);
                fits.then_some(Relic { room, cell, at: [x, y, top], solid, glow: [x, y, top + RELIC_LIGHT_M] })
            });
            if let Some(relic) = relic {
                standing.add(relic.solid, floor);
                self.relics.push(relic);
            }
        }
    }
}
