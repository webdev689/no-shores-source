//! The secret alcoves, as Zelda's cracked walls hide theirs: one in a dungeon of up to ALCOVE_BLOCKS blocks, two in a
//! longer one, each a cell carved into the rock off a room, one cell of corridor from its wall, as the carved hidden
//! vault is, and shut by a cracked wall in its doorway as the hidden vault's are. Never off the way in's room, the
//! end, a vault, a chest's dead end, an alcove or a room set apart, nor through a wall a torch, a door or a stone
//! stands on, from a cell anything stands in or a set piece's beside, nor over or under a flight; from a cell a doorway
//! is in already where one may be, so its room keeps every place a chest stands at (`room::finds`); drawn on the lane
//! `alcove:<seed>`. Each takes its room's purpose and name, and a torch of its own.

use crate::lane::Lane;
use crate::{Cell, Dungeon, SIDES, Side};

/// A dungeon of up to this many blocks holds one alcove, a longer one two.
const ALCOVE_BLOCKS: usize = 3;

impl Dungeon {
    /// Carves the alcoves, each off a room the ones before it are not off.
    pub(crate) fn carve_alcoves(&mut self, seed: u32) {
        let want = if self.squares.len() > ALCOVE_BLOCKS { 2 } else { 1 };
        let mut lane = Lane::named(&format!("alcove:{seed}"));
        let mut hosts = Vec::new();
        for _ in 0..want {
            let mut spots = self.alcove_spots(&hosts);
            let doorway = |cell: usize| {
                SIDES
                    .into_iter()
                    .any(|side| self.beside(cell, side).is_some_and(|next| self.cells[next] == Cell::Corridor))
            };
            if spots.iter().any(|spot| doorway(spot.1)) {
                spots.retain(|spot| doorway(spot.1));
            }
            if spots.is_empty() {
                return;
            }
            let (host, cell, side, cells) = spots[lane.below(spots.len())].clone();
            let alcove = self.carve(host, cell, side, (1, 1), &cells);
            let walk = self.rooms[host].walk.saturating_add(2);
            let name = self.rooms[host].name.clone();
            self.rooms[alcove].walk = walk;
            self.rooms[alcove].name = name;
            self.light_carved(alcove);
            self.alcoves.push(alcove);
            hosts.push(host);
        }
    }

    /// Every place an alcove may be carved off a room but the `hosts` of those carved: its room, its cell, the side
    /// its corridor leaves by, and the alcove's cell; in the rooms' order, then their cells', East, South, West, North.
    fn alcove_spots(&self, hosts: &[usize]) -> Vec<(usize, usize, Side, Vec<usize>)> {
        let doors = [(self.way_in.cell, self.way_in.side), (self.portal.cell, self.portal.side)];
        // Nothing stands in its cell, and no set piece in it or beside it, whose doorways stay clear of them.
        let furnished = |cell: usize| {
            let beside = SIDES.into_iter().filter_map(|side| self.beside(cell, side));
            self.holds_solid(cell)
                || self.props.iter().any(|prop| self.cell_at(prop.at) == cell || self.cell_at(prop.middle()) == cell)
                || self.fixtures.iter().any(|fixture| self.cell_at(fixture.at) == cell)
                || core::iter::once(cell).chain(beside).any(|near| self.under_landmark(near))
        };
        // No flight runs over or under its corridor or its cell, through the rock it keeps.
        let plane = self.plane();
        let flighted = |cells: &[usize]| {
            self.stairs.iter().any(|stair| {
                let line = [stair.top, stair.bottom].into_iter().chain(stair.cells);
                line.into_iter().any(|at| cells.iter().any(|&cell| cell % plane == at))
            })
        };
        let lit = |cell: usize, side: Side| {
            self.torches.iter().any(|torch| torch.wall == side && self.cell_at(torch.at) == cell)
        };
        let mut spots = Vec::new();
        for host in 0..self.rooms.len() {
            let found = &self.rooms[host];
            let off = host == self.way_in.room
                || host == self.end
                || self.vaults.contains(&host)
                || self.chest_rooms.contains(&host)
                || self.hidden == Some(host)
                || self.alcoves.contains(&host)
                || self.set_apart(host)
                || found.walk == u32::MAX
                || hosts.contains(&host);
            if off {
                continue;
            }
            for &cell in &found.cells {
                if furnished(cell) {
                    continue;
                }
                for side in SIDES {
                    let stone = self.beside(cell, side).is_some_and(|next| found.stones.contains(&next));
                    if !self.rock_beside(cell, side) || stone || doors.contains(&(cell, side)) || lit(cell, side) {
                        continue;
                    }
                    let corridor = self.beside(cell, side).unwrap_or(cell);
                    let fits = self.carve_fits(cell, side, (1, 1));
                    if let Some(cells) = fits.filter(|cells| !flighted(&[corridor, cells[0]])) {
                        spots.push((host, cell, side, cells));
                    }
                }
            }
        }
        spots
    }

    /// The alcoves' cracked walls, each with the alcove it shuts, as the hidden vault's stand (`walls_of`).
    #[must_use]
    pub fn alcove_walls(&self) -> Vec<([f64; 6], usize)> {
        self.alcoves
            .iter()
            .flat_map(|&alcove| self.walls_of(alcove).into_iter().map(move |wall| (wall, alcove)))
            .collect()
    }
}
