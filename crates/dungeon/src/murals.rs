//! A room's mural: a carved panel two cells wide on a straight rock wall, lit by a candle sconce at each end. One in
//! a room of MURAL_ROOM_CELLS or more each way whose wall runs two quiet cells unbroken, with nothing against them; up
//! to one a block storey, never in the way in's room or a statue's; at least MURALS_LEAST in a dungeon where that many
//! rooms can take one. Each is a solid, so nothing walks into it, and keeps from the Reeve's post as every solid does
//! (`furnish.rs`); the page carves it in its style's motif.

use crate::dress::{FLAME_GAP_M, Mural, Standing, apart};
use crate::fixtures::{Fixture, Kind};
use crate::furnish::POST_CLEAR_M;
use crate::lane::Lane;
use crate::{BLOCK_CELLS, CELL_M, Dungeon, SIDES, Side, storey_floor};

/// The least cells a mural's room spans each way; its panel's width, height, foot over the floor and how far it
/// stands proud of its wall (m).
pub const MURAL_ROOM_CELLS: usize = 4;
pub const MURAL_WIDE_M: f64 = 2.0 * CELL_M;
pub const MURAL_HIGH_M: f64 = 2.6;
pub const MURAL_FOOT_M: f64 = 0.4;
pub const MURAL_PROUD_M: f64 = 0.12;
/// Each sconce's candles: how far in from the panel's end along the wall, how far off the wall, and their flames
/// over the floor (m).
pub const SCONCE_IN_M: f64 = 0.3;
pub const SCONCE_OFF_M: f64 = 0.25;
pub const SCONCE_M: f64 = 2.2;
/// How much room a panel leaves under its room's ceiling (m), and the murals a dungeon holds at the least where its
/// rooms can take them.
const UNDER_CEILING_M: f64 = 0.2;
/// How far out from its wall a piece, a light or a torch stands against it, within its cell (m).
const AGAINST_M: f64 = 1.0;
const MURALS_LEAST: usize = 2;

/// A wall a mural may stand on, its panel and its sconces' flames.
#[derive(Clone, Copy)]
struct Spot {
    mural: Mural,
    sconces: [[f64; 3]; 2],
}

impl Dungeon {
    /// The mural on `wall` of `cell` and the cell a quarter clockwise along it, if both are quiet cells of the room
    /// open to the dressing with that wall rock (no stone) and no torch, prop or fixture against it, its panel fits
    /// under the ceiling clear of every solid and flame and POST_CLEAR_M from the Reeve's `post` where he stands in
    /// the room, and its sconces' flames keep clear of every solid.
    fn mural_spot(
        &self,
        room: usize,
        cell: usize,
        wall: Side,
        standing: &Standing,
        post: Option<[f64; 2]>,
    ) -> Option<Spot> {
        let found = &self.rooms[room];
        let along = wall.clockwise();
        let next = self.beside(cell, along).filter(|&next| self.room_at(next) == Some(room))?;
        let [wall_x, wall_y] = wall.unit();
        // Whether a point stands in `at` within AGAINST_M of its wall.
        let against = |at: usize, [x, y, _]: [f64; 3]| {
            let [middle_x, middle_y] = self.centre(at);
            let out = (x - middle_x) * wall_x + (y - middle_y) * wall_y;
            self.cell_at([x, y, storey_floor(found.storey)]) == at && out > CELL_M / 2.0 - AGAINST_M
        };
        let walled = |at: usize| {
            let stone = self.beside(at, wall).is_some_and(|beyond| found.stones.contains(&beyond));
            let points = self.torches.iter().map(|torch| torch.at);
            let points = points.chain(self.props.iter().map(|prop| prop.at));
            let mut points = points.chain(self.fixtures.iter().map(|fixture| fixture.at));
            let free = !points.any(|point| against(at, point));
            self.open_to_dress(room, at) && self.rock_beside(at, wall) && !stone && free
        };
        let floor = storey_floor(found.storey);
        let top = floor + MURAL_FOOT_M + MURAL_HIGH_M;
        if !(walled(cell) && walled(next)) || top > floor + found.height - UNDER_CEILING_M {
            return None;
        }
        let ([first_x, first_y], [next_x, next_y]) = (self.centre(cell), self.centre(next));
        let [along_x, along_y] = along.unit();
        let face = [(first_x + next_x) / 2.0 + wall_x * CELL_M / 2.0, (first_y + next_y) / 2.0 + wall_y * CELL_M / 2.0];
        let point = |out: f64, across: f64| {
            [face[0] - wall_x * out + along_x * across, face[1] - wall_y * out + along_y * across]
        };
        let half = MURAL_WIDE_M / 2.0;
        let ([a_x, a_y], [b_x, b_y]) = (point(0.0, -half), point(MURAL_PROUD_M, half));
        let solid = [a_x.min(b_x), a_y.min(b_y), a_x.max(b_x), a_y.max(b_y), top];
        let sconces = [-1.0, 1.0].map(|end| {
            let [x, y] = point(SCONCE_OFF_M, end * (half - SCONCE_IN_M));
            [x, y, floor + SCONCE_M]
        });
        let on = |z: f64| self.storey_under(z) == found.storey;
        let lit = |[x, y, _]: [f64; 3]| {
            let solids = standing.boxes.iter().filter(|held| on(held[5]));
            solids
                .map(|held| [held[0], held[1], held[2], held[3], held[5]])
                .all(|held| apart([x, y], &held) >= FLAME_GAP_M)
        };
        let off_post = post.is_none_or(|post| apart(post, &solid) >= POST_CLEAR_M);
        let clear = standing.clear(self, &solid, found.storey) && off_post && sconces.into_iter().all(lit);
        clear.then_some(Spot { mural: Mural { room, cells: [cell, next], wall, solid }, sconces })
    }

    /// Lays the murals, drawn on the lane `mural:<seed>`: in each block storey, one of the walls its rooms can take;
    /// then, where that lays fewer than MURALS_LEAST, more from the rooms still bare. Each panel's sconces are candles.
    pub(crate) fn lay_murals(&mut self, seed: u32) {
        let mut lane = Lane::named(&format!("mural:{seed}"));
        let standing = self.standing();
        let post = self.nearest_middle(self.end, 1).first().map(|&cell| self.centre(cell));
        let mut storeys: Vec<((usize, usize, usize), Vec<Spot>)> = Vec::new();
        for room in 0..self.rooms.len() {
            let found = &self.rooms[room];
            let small = found.width < MURAL_ROOM_CELLS || found.depth < MURAL_ROOM_CELLS;
            let statue = self.statues.iter().any(|statue| statue.room == room);
            if small || statue || room == self.way_in.room || !self.dressable(room) {
                continue;
            }
            let key = (found.x / BLOCK_CELLS, found.y / BLOCK_CELLS, found.storey);
            let walls = found.cells.iter().flat_map(|&cell| SIDES.into_iter().map(move |wall| (cell, wall)));
            let post = post.filter(|_| room == self.end);
            let spots: Vec<Spot> =
                walls.filter_map(|(cell, wall)| self.mural_spot(room, cell, wall, &standing, post)).collect();
            match storeys.iter_mut().find(|(each, _)| *each == key) {
                Some((_, held)) => held.extend(spots),
                None => storeys.push((key, spots)),
            }
        }
        let mut laid: Vec<Spot> = Vec::new();
        for (_, spots) in &storeys {
            if !spots.is_empty() {
                laid.push(spots[lane.below(spots.len())]);
            }
        }
        while laid.len() < MURALS_LEAST {
            let left: Vec<Spot> = storeys
                .iter()
                .flat_map(|(_, spots)| spots.iter().copied())
                .filter(|spot| laid.iter().all(|taken| taken.mural.room != spot.mural.room))
                .collect();
            if left.is_empty() {
                break;
            }
            laid.push(left[lane.below(left.len())]);
        }
        for Spot { mural, sconces } in laid {
            self.murals.push(mural);
            self.fixtures.extend(sconces.map(|at| Fixture { at, kind: Kind::Candles, solid: None }));
        }
    }
}
