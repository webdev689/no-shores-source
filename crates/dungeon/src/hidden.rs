//! The hidden vault every forged dungeon keeps behind cracked walls: the first of its vaults whose walling leaves
//! every other room it walks to still reached from the way in; where none is, the off-way room that can be sealed
//! nearest the vaults' own order takes the last vault's place; and where no room can be, a small vault carved into the
//! rock beside a room, joined to it by one cell of corridor. Its walls fill its doorways between their jambs.

use crate::block::BLOCK_CELLS;
use crate::shapes::{Shape, ceiling};
use crate::{CELL_M, CORRIDOR_HEIGHT_M, Cell, DOORWAY_HALF_M, Dungeon, Frame, JAMB_DEPTH_M, Room, SIDES, Side};

/// The vaults a carve tries, widest first: cells across and deep.
const CARVED: [(usize, usize); 4] = [(2, 2), (1, 2), (2, 1), (1, 1)];

impl Dungeon {
    /// Whether a room can be walled off: every other room the walk reaches is still reached from the way in with
    /// its cells shut. The way in's room never can.
    #[must_use]
    pub fn sealable(&self, room: usize) -> bool {
        if room == self.way_in.room {
            return false;
        }
        let shut = |cell: usize| self.room_at(cell) == Some(room);
        let mut reached = vec![false; self.cells.len()];
        let mut todo = vec![self.way_in.cell];
        reached[self.way_in.cell] = true;
        while let Some(cell) = todo.pop() {
            for next in self.walk_from(cell) {
                if !reached[next] && !shut(next) {
                    reached[next] = true;
                    todo.push(next);
                }
            }
        }
        (0..self.rooms.len())
            .filter(|&other| other != room && self.rooms[other].walk != u32::MAX)
            .all(|other| self.rooms[other].cells.iter().any(|&cell| reached[cell]))
    }

    /// The rooms off the main way but the way in's and the end that the walk reaches, in the vaults' order: the
    /// deepest storey first, a dead end first, then the farthest along the walk.
    pub(crate) fn off_way_rooms(&self) -> Vec<usize> {
        let on_way = |room: usize| self.rooms[room].cells.iter().any(|cell| self.main_way.contains(cell));
        let mut off: Vec<usize> = (0..self.rooms.len())
            .filter(|&room| room != self.way_in.room && room != self.end && !on_way(room) && !self.set_apart(room))
            .filter(|&room| self.rooms[room].walk != u32::MAX)
            .collect();
        off.sort_by_key(|&room| {
            let found = &self.rooms[room];
            (core::cmp::Reverse(found.storey), !self.dead_end(room), core::cmp::Reverse(found.walk), room)
        });
        off
    }

    /// Hides a vault: the first that can be sealed; else the first off-way room that can be takes the last vault's
    /// place, so the count holds.
    pub(crate) fn hide_vault(&mut self) {
        if let Some(&vault) = self.vaults.iter().find(|&&vault| self.sealable(vault)) {
            self.hidden = Some(vault);
            return;
        }
        let Some(room) = self.off_way_rooms().into_iter().find(|&room| self.sealable(room)) else { return };
        match self.vaults.last_mut() {
            Some(last) => *last = room,
            None => self.vaults.push(room),
        }
        self.hidden = Some(room);
    }

    /// Where no room off the main way can be sealed, carves a vault into the rock beside a room but the way in's and
    /// the end (beside the way in's where there is no other, else the end's): 2 by 2 cells, else 1 by 2, else 1 by
    /// 1, one cell of corridor from that room's wall, a rock cell between it and everything else, in the room's own
    /// block and storey. Answers the carved room's number.
    pub(crate) fn carve_vault(&mut self) -> Option<usize> {
        if self.off_way_rooms().into_iter().any(|room| self.sealable(room)) {
            return None;
        }
        // A dungeon of two rooms alone carves it beside the way in's, else the end's.
        let mut hosts: Vec<usize> = (0..self.rooms.len())
            .filter(|&room| room != self.way_in.room && room != self.end && !self.set_apart(room))
            .collect();
        hosts.extend([self.way_in.room, self.end]);
        for size in CARVED {
            for &host in &hosts {
                for &cell in &self.rooms[host].cells {
                    for side in SIDES {
                        if let Some(cells) = self.carve_fits(cell, side, size) {
                            return Some(self.carve(host, cell, side, size, &cells));
                        }
                    }
                }
            }
        }
        None
    }

    /// The vault's cells, row by row, where one of `size` fits past the corridor cell on `side` of a room's cell: its
    /// cells, the corridor's and a ring of rock round them all rock, inside the room's block and storey.
    pub(crate) fn carve_fits(&self, cell: usize, side: Side, (width, depth): (usize, usize)) -> Option<Vec<usize>> {
        let corridor = self.beside(cell, side)?;
        let door = self.beside(corridor, side)?;
        let plane = self.plane();
        let (storey, at) = (cell / plane, cell % plane);
        let square = ((at % self.columns) / BLOCK_CELLS, (at / self.columns) / BLOCK_CELLS);
        let (door_x, door_y) = ((door % plane % self.columns) as isize, (door % plane / self.columns) as isize);
        let (dx, dy) = side.step();
        // The vault's near edge holds the door cell; across the way in, it may run either way from it.
        let (across_w, across_d) = if dx == 0 { (width, 1) } else { (1, depth) };
        for shift_x in 0..across_w as isize {
            for shift_y in 0..across_d as isize {
                let west = if dx < 0 {
                    door_x - width as isize + 1
                } else if dx > 0 {
                    door_x
                } else {
                    door_x - shift_x
                };
                let north = if dy < 0 {
                    door_y - depth as isize + 1
                } else if dy > 0 {
                    door_y
                } else {
                    door_y - shift_y
                };
                if let Some(cells) = self.carve_room_at(storey, square, (west, north), (width, depth), corridor) {
                    return Some(cells);
                }
            }
        }
        None
    }

    /// The cells of a vault at (west, north) of `size` on a storey, where it and its ring lie in the block's square
    /// and all but the corridor cell are rock.
    fn carve_room_at(
        &self,
        storey: usize,
        square: (usize, usize),
        (west, north): (isize, isize),
        (width, depth): (usize, usize),
        corridor: usize,
    ) -> Option<Vec<usize>> {
        let (low_x, low_y) = ((square.0 * BLOCK_CELLS) as isize, (square.1 * BLOCK_CELLS) as isize);
        let (high_x, high_y) = (low_x + BLOCK_CELLS as isize, low_y + BLOCK_CELLS as isize);
        let inside = |x: isize, y: isize| x >= low_x && y >= low_y && x < high_x && y < high_y;
        let index = |x: isize, y: isize| storey * self.plane() + y as usize * self.columns + x as usize;
        let mut cells = Vec::new();
        for y in north - 1..=north + depth as isize {
            for x in west - 1..=west + width as isize {
                if !inside(x, y) {
                    return None;
                }
                let found = index(x, y);
                let own = x >= west && y >= north && x < west + width as isize && y < north + depth as isize;
                // A great pit's hollow falls through the rock under it (`chamber.rs`).
                if self.cells[found] != Cell::Rock || self.in_chamber_shaft(found) {
                    return None;
                }
                if own {
                    cells.push(found);
                }
            }
        }
        // The corridor's own sides but its two ends are rock too.
        let side_rock = SIDES
            .into_iter()
            .filter_map(|side| self.beside(corridor, side))
            .all(|next| self.cells[next] == Cell::Rock || self.room_at(next).is_some() || cells.contains(&next));
        let walled = SIDES
            .into_iter()
            .filter_map(|side| self.beside(corridor, side))
            .filter(|next| self.room_at(*next).is_some())
            .count()
            == 1;
        (self.cells[corridor] == Cell::Rock && side_rock && walled).then_some(cells)
    }

    /// Lays a carved vault and its corridor, in its host's look and storey, and answers its number.
    pub(crate) fn carve(
        &mut self,
        host: usize,
        from: usize,
        side: Side,
        (width, depth): (usize, usize),
        cells: &[usize],
    ) -> usize {
        let number = self.rooms.len();
        let corridor = self.beside(from, side).unwrap_or(from);
        self.cells[corridor] = Cell::Corridor;
        self.ceilings[corridor] = CORRIDOR_HEIGHT_M;
        for &cell in cells {
            self.cells[cell] = Cell::Room(u16::try_from(number).unwrap_or(u16::MAX));
            self.ceilings[cell] = CORRIDOR_HEIGHT_M;
        }
        // The host's cell at the corridor is no longer quiet.
        self.rooms[host].quiet.retain(|&cell| cell != from);
        let at = cells[0] % self.plane();
        let found = &self.rooms[host];
        let (look, storey, purpose) = (found.look, found.storey, found.purpose);
        let quiet =
            cells.iter().copied().filter(|&cell| self.beside(cell, side.opposite()) != Some(corridor)).collect();
        self.rooms.push(Room {
            x: at % self.columns,
            y: at / self.columns,
            width,
            depth,
            cells: cells.to_vec(),
            quiet,
            stones: Vec::new(),
            height: CORRIDOR_HEIGHT_M,
            ceiling: ceiling(Shape::Rectangle, width, depth, self.looks[look].roof),
            shape: Shape::Rectangle,
            walk: 0,
            look,
            storey,
            purpose,
            role: purpose.role,
            name: String::new(),
        });
        number
    }

    /// Lights a carved vault: a torch on the first wall of its cells that takes one.
    pub(crate) fn light_carved(&mut self, room: usize) {
        for cell in self.rooms[room].cells.clone() {
            if self.torch_on(cell) {
                return;
            }
        }
    }

    /// The hidden vault's walls (`walls_of`); none where no vault is hidden.
    #[must_use]
    pub fn hidden_walls(&self) -> Vec<[f64; 6]> {
        self.hidden.map_or_else(Vec::new, |hidden| self.walls_of(hidden))
    }

    /// A shut room's cracked walls, one in each of its doorways (`frames`): filling the gap between its jambs, as deep
    /// as they are on the corridor's side, from its floor to its frame's height.
    #[must_use]
    pub fn walls_of(&self, room: usize) -> Vec<[f64; 6]> {
        let own = |frame: &&Frame| self.room_at(frame.cell) == Some(room);
        self.frames.iter().filter(own).map(|frame| self.frame_box(frame, (-DOORWAY_HALF_M, DOORWAY_HALF_M))).collect()
    }

    /// A box at a doorway, from `along.0` to `along.1` across it from its middle, JAMB_DEPTH_M into the corridor, from
    /// its floor to its frame's height.
    pub(crate) fn frame_box(&self, frame: &Frame, (from, to): (f64, f64)) -> [f64; 6] {
        let half = CELL_M / 2.0;
        let [x, y] = self.centre(frame.cell);
        let [dx, dy] = frame.side.unit();
        let (edge_x, edge_y) = (x + dx * half, y + dy * half);
        let (across_x, across_y) = (-dy, dx);
        let corners = [(from, 0.0), (to, 0.0), (from, JAMB_DEPTH_M), (to, JAMB_DEPTH_M)]
            .map(|(along, deep)| (edge_x + across_x * along + dx * deep, edge_y + across_y * along + dy * deep));
        let (min_x, max_x) =
            corners.iter().fold((f64::MAX, f64::MIN), |(low, high), point| (low.min(point.0), high.max(point.0)));
        let (min_y, max_y) =
            corners.iter().fold((f64::MAX, f64::MIN), |(low, high), point| (low.min(point.1), high.max(point.1)));
        let floor = self.floor_of(frame.cell);
        [min_x, min_y, max_x, max_y, floor, floor + frame.height]
    }
}
