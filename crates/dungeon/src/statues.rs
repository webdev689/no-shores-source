//! A room's statue: its style's figure on a plinth in a corner, facing the room's middle, in about one in three of the
//! rooms STATUE_ROOM_CELLS or more each way that have a free corner, never in the end room nor where a landmark stands
//! (and no mural stands where a statue does, `murals.rs`). Each is a solid, and its cell holds one as a prop's does, so
//! the room's foes and its walk keep round it.

use crate::dress::{Standing, Statue};
use crate::lane::Lane;
use crate::{CELL_M, Dungeon, SIDES, storey_floor};

/// The least cells a statue's room spans each way, and the share of such rooms that stand one.
pub const STATUE_ROOM_CELLS: usize = 5;
pub const STATUE_SHARE: f64 = 1.0 / 3.0;
/// Its plinth's half width, how far its back keeps off each wall, the plinth's top and the figure's top (m).
pub const STATUE_HALF_M: f64 = 0.6;
pub const STATUE_OFF_WALL_M: f64 = 0.15;
pub const STATUE_PLINTH_M: f64 = 0.5;
pub const STATUE_TOP_M: f64 = 2.7;
/// How much room a statue leaves under its room's ceiling (m).
const UNDER_CEILING_M: f64 = 0.3;

impl Dungeon {
    /// A statue in `cell` if it is a corner (rock on two sides that meet), bare and off the main way, its plinth clear
    /// of every solid and flame, and the room's free cells stay one walk and enough without it.
    fn statue_spot(&self, room: usize, cell: usize, standing: &Standing) -> Option<Statue> {
        if !self.bare(room, cell) || self.main_way.contains(&cell) {
            return None;
        }
        let side =
            SIDES.into_iter().find(|&side| self.rock_beside(cell, side) && self.rock_beside(cell, side.clockwise()))?;
        let ([x, y], [one_x, one_y], [other_x, other_y]) = (self.centre(cell), side.unit(), side.clockwise().unit());
        let off = CELL_M / 2.0 - STATUE_OFF_WALL_M - STATUE_HALF_M;
        let (at_x, at_y) = (x + (one_x + other_x) * off, y + (one_y + other_y) * off);
        let found = &self.rooms[room];
        let floor = storey_floor(found.storey);
        let half = STATUE_HALF_M;
        let solid = [at_x - half, at_y - half, at_x + half, at_y + half, floor + STATUE_TOP_M];
        if !standing.clear(self, &solid, found.storey) || !self.walk_holds_without(room, cell) {
            return None;
        }
        let [middle_x, middle_y] = self.middle_of(room);
        let (to_x, to_y) = (middle_x - at_x, middle_y - at_y);
        let length = (to_x * to_x + to_y * to_y).sqrt().max(f64::EPSILON);
        Some(Statue { room, cell, at: [at_x, at_y, floor], facing: [to_x / length, to_y / length], solid })
    }

    /// Stands the statues, drawn on the lane `statue:<seed>`: a draw for each room that may take one and has a free
    /// corner, in the rooms' order, and in the rooms it falls to, a statue in the first such corner.
    pub(crate) fn stand_statues(&mut self, seed: u32) {
        let mut lane = Lane::named(&format!("statue:{seed}"));
        let mut standing = self.standing();
        for room in 0..self.rooms.len() {
            let found = &self.rooms[room];
            let big = found.width >= STATUE_ROOM_CELLS && found.depth >= STATUE_ROOM_CELLS;
            let tall = found.height >= STATUE_TOP_M + UNDER_CEILING_M;
            let taken = self.landmarks.iter().any(|placed| placed.room == room);
            if !big || !tall || taken || room == self.end || !self.dressable(room) {
                continue;
            }
            let spot = found.cells.iter().find_map(|&cell| self.statue_spot(room, cell, &standing));
            if let Some(statue) = spot.filter(|_| lane.chance(STATUE_SHARE)) {
                standing.add(statue.solid, statue.at[2]);
                self.statues.push(statue);
            }
        }
    }
}
