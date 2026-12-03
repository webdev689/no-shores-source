//! What a struck room brings down, as Diablo III's dungeons do: a third of a hewn great room's pillars, a chandelier
//! over a tall room's middle, or a leaning wall of masonry (a timber scaffold in the caverns and the mines) against a
//! straight rock wall. One kind in each room that can hold one, drawn on its room's lane; never in the way in's room,
//! the end, a vault, an alcove or a room set apart. Each falls into its room and crushes a floor of its own cells that
//! no doorway opens on, where nothing stands that does not smash.

use crate::lane::Lane;
use crate::{CELL_M, Cell, Dungeon, PILLAR_HALF_M, SIDES, Shape, Side, storey_floor};

/// A chandelier's iron ring: half across, its bottom over the floor, and how tall it stands with its candles (m).
pub const RING_HALF_M: f64 = 0.7;
pub const RING_OVER_M: f64 = 3.2;
pub const RING_TALL_M: f64 = 0.45;
/// The rooms a chandelier hangs in: cells each way, and the least height of their ceiling (m).
const RING_ROOM_CELLS: usize = 5;
const RING_CEILING_M: f64 = 4.4;
/// A leaning wall's or a scaffold's depth off its wall and its height (m), and the rooms it stands in, cells each way.
pub const SLAB_DEEP_M: f64 = 0.8;
pub const SLAB_HIGH_M: f64 = 3.0;
const SLAB_ROOM_CELLS: usize = 4;
/// Half the width of the floor a falling pillar crushes (m), and one in how many of a room's pillars comes down.
pub const PILLAR_CRUSH_HALF_M: f64 = 0.7;
const PILLARS_PER: usize = 3;
/// How far boxes must overlap to meet, so two that only touch never do (m).
const TOUCH_M: f64 = 1e-6;

/// What comes down: a pillar, a chandelier, a leaning wall of masonry or a timber scaffold.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Falls {
    Pillar,
    Chandelier,
    Masonry,
    Scaffold,
}

/// A collapse: what it is, its room, the box a hit strikes (min x, min y, max x, max y, bottom, top), the side it falls
/// to (none: straight down), the floor it crushes as a box from its floor to its room's ceiling, and the pillar it is.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Collapse {
    pub falls: Falls,
    pub room: usize,
    pub struck: [f64; 6],
    pub fall: Option<Side>,
    pub crushed: [f64; 6],
    pub pillar: Option<usize>,
}

impl Collapse {
    /// The middle of the box a hit strikes, at its foot.
    #[must_use]
    pub fn struck_middle(&self) -> [f64; 3] {
        [f64::midpoint(self.struck[0], self.struck[2]), f64::midpoint(self.struck[1], self.struck[3]), self.crushed[4]]
    }
}

/// Whether two boxes meet across, more than touching.
fn meet(one: &[f64; 6], other: &[f64; 6]) -> bool {
    one[0] < other[2] - TOUCH_M
        && other[0] < one[2] - TOUCH_M
        && one[1] < other[3] - TOUCH_M
        && other[1] < one[3] - TOUCH_M
}

/// A solid's box across, as `meet` takes one.
const fn across([west, north, east, south, _]: [f64; 5]) -> [f64; 6] {
    [west, north, east, south, 0.0, 0.0]
}

impl Dungeon {
    /// Lays the collapses, room by room, each kind its room holds as likely on the lane `collapse:<seed>:<room>`.
    pub(crate) fn bring_down(&mut self, seed: u32) {
        let mut laid: Vec<Collapse> = Vec::new();
        for room in (0..self.rooms.len()).filter(|&room| self.collapsible(room)) {
            let pillars = self.falling_pillars(room, &laid);
            let ring = self.chandelier(room, &laid);
            let slabs = self.slabs(room, &laid);
            let held = [!pillars.is_empty(), ring.is_some(), !slabs.is_empty()];
            let kinds: Vec<usize> = (0..held.len()).filter(|&kind| held[kind]).collect();
            if kinds.is_empty() {
                continue;
            }
            let mut lane = Lane::named(&format!("collapse:{seed}:{room}"));
            match kinds[lane.below(kinds.len())] {
                0 => {
                    let standing = self.pillars.iter().filter(|pillar| self.pillar_room(pillar) == Some(room)).count();
                    let mut left = pillars;
                    for _ in 0..(standing / PILLARS_PER).max(1) {
                        let apart = |each: &Collapse| laid.iter().all(|other| !meet(&each.crushed, &other.crushed));
                        left.retain(apart);
                        if left.is_empty() {
                            break;
                        }
                        laid.push(left.remove(lane.below(left.len())));
                    }
                }
                1 => laid.extend(ring),
                _ => laid.push(slabs[lane.below(slabs.len())]),
            }
        }
        self.collapses = laid;
    }

    /// Whether a room may hold a collapse: one the walk reaches but the way in's, the end, a vault, an alcove, and a
    /// room set apart.
    fn collapsible(&self, room: usize) -> bool {
        room != self.way_in.room
            && room != self.end
            && !self.vaults.contains(&room)
            && self.hidden != Some(room)
            && !self.alcoves.contains(&room)
            && !self.set_apart(room)
            && self.rooms[room].walk != u32::MAX
    }

    /// The room a pillar stands in: the room of the cell north-west of its middle, as all four round it are.
    fn pillar_room(&self, &[x, y, top]: &[f64; 3]) -> Option<usize> {
        self.room_at(self.cell_at([x - CELL_M / 2.0, y - CELL_M / 2.0, top]))
    }

    /// Whether a room's cell has a way out of it beside it (a corridor, a flight, open air or another room), or is the
    /// way in's or the portal's.
    pub(crate) fn opens(&self, cell: usize) -> bool {
        let room = self.room_at(cell);
        let open = |next: usize| self.cells[next] != Cell::Rock && self.room_at(next) != room;
        cell == self.way_in.cell
            || cell == self.portal.cell
            || SIDES.into_iter().any(|side| self.beside(cell, side).is_some_and(open))
    }

    /// Whether a floor a collapse crushes may be crushed: every cell it reaches is its room's own, no doorway opens on
    /// one, and it meets no solid that does not smash (another pillar, a fixture, a landmark, a pit, a balustrade, a
    /// piece of stone or one a light burns on) nor what another collapse strikes or crushes.
    fn crushable(&self, room: usize, crushed: &[f64; 6], own: Option<usize>, laid: &[Collapse]) -> bool {
        let storey = self.rooms[room].storey;
        let span = |low: f64, high: f64| ((low + TOUCH_M) / CELL_M) as usize..=((high - TOUCH_M) / CELL_M) as usize;
        for y in span(crushed[1], crushed[3]) {
            for x in span(crushed[0], crushed[2]) {
                let cell = storey * self.plane() + y * self.columns + x;
                if x >= self.columns || y >= self.rows || self.room_at(cell) != Some(room) || self.opens(cell) {
                    return false;
                }
            }
        }
        let pillar = |(number, &[x, y, _]): (usize, &[f64; 3])| {
            let half = PILLAR_HALF_M;
            Some(number) != own && meet(crushed, &[x - half, y - half, x + half, y + half, 0.0, 0.0])
        };
        let floor = storey_floor(storey);
        let mut solids = self
            .props
            .iter()
            .filter(|prop| !self.smashes(prop))
            .filter_map(|prop| prop.solid)
            .chain(self.fixtures.iter().filter_map(|fixture| fixture.solid))
            .chain(self.landmarks.iter().flat_map(|placed| placed.solids.iter().copied()))
            .chain(self.pit.iter().map(crate::Pit::solid))
            .filter(|solid| self.storey_under(solid[4]) == storey)
            .map(across)
            .chain(self.balustrades.iter().copied().filter(|rail| (rail[4] - floor).abs() < 1e-6));
        !self.pillars.iter().enumerate().any(pillar)
            && !solids.any(|solid| meet(crushed, &solid))
            && laid.iter().all(|other| !meet(crushed, &other.crushed) && !meet(crushed, &other.struck))
    }

    /// Each of a room's pillars that can fall, as it falls: toward the room's middle as near as it can, its floor
    /// crushed from the far side of its foot out as far as it is tall and PILLAR_CRUSH_HALF_M either side of its line.
    fn falling_pillars(&self, room: usize, laid: &[Collapse]) -> Vec<Collapse> {
        let found = &self.rooms[room];
        let middle = [
            (found.x as f64 + found.width as f64 / 2.0) * CELL_M,
            (found.y as f64 + found.depth as f64 / 2.0) * CELL_M,
        ];
        let floor = storey_floor(found.storey);
        let mut falling = Vec::new();
        for (number, pillar) in self.pillars.iter().enumerate() {
            if self.pillar_room(pillar) != Some(room) {
                continue;
            }
            let [x, y, top] = *pillar;
            let half = PILLAR_HALF_M;
            let struck = [x - half, y - half, x + half, y + half, floor, top];
            let mut sides = SIDES;
            let toward = |side: &Side| {
                let [dx, dy] = side.unit();
                -(dx * (middle[0] - x) + dy * (middle[1] - y))
            };
            sides.sort_by(|one, other| toward(one).total_cmp(&toward(other)));
            let fell = sides.into_iter().find_map(|side| {
                let [dx, dy] = side.unit();
                let (near, far) = (-half, half + (top - floor));
                let (along_x, along_y) = ([x + dx * near, x + dx * far], [y + dy * near, y + dy * far]);
                let wide = PILLAR_CRUSH_HALF_M;
                let (low_x, high_x) = if dx == 0.0 {
                    (x - wide, x + wide)
                } else {
                    (along_x[0].min(along_x[1]), along_x[0].max(along_x[1]))
                };
                let (low_y, high_y) = if dy == 0.0 {
                    (y - wide, y + wide)
                } else {
                    (along_y[0].min(along_y[1]), along_y[0].max(along_y[1]))
                };
                let crushed = [low_x, low_y, high_x, high_y, floor, top];
                self.crushable(room, &crushed, Some(number), laid).then_some((side, crushed))
            });
            if let Some((side, crushed)) = fell {
                let (falls, fall, pillar) = (Falls::Pillar, Some(side), Some(number));
                falling.push(Collapse { falls, room, struck, fall, crushed, pillar });
            }
        }
        falling
    }

    /// A chandelier where a room holds one: in a room of a style that hangs them, no cave, RING_ROOM_CELLS cells or more
    /// each way under a ceiling RING_CEILING_M high or more, over the cell nearest the room's middle that no pillar
    /// touches, no landmark stands on and no open air rises over, whose floor it may crush, straight down.
    fn chandelier(&self, room: usize, laid: &[Collapse]) -> Option<Collapse> {
        let found = &self.rooms[room];
        let hangs = matches!(self.looks[found.look].key, "crypt" | "halls" | "sanctum" | "cells" | "barrow");
        let big = found.width >= RING_ROOM_CELLS && found.depth >= RING_ROOM_CELLS;
        if !hangs || !big || found.shape == Shape::Cave || found.height < RING_CEILING_M {
            return None;
        }
        let middle = [
            (found.x as f64 + found.width as f64 / 2.0) * CELL_M,
            (found.y as f64 + found.depth as f64 / 2.0) * CELL_M,
        ];
        let from_middle = |cell: &usize| {
            let [x, y] = self.centre(*cell);
            (x - middle[0]) * (x - middle[0]) + (y - middle[1]) * (y - middle[1])
        };
        let mut cells = found.cells.clone();
        cells.sort_by(|one, other| from_middle(one).total_cmp(&from_middle(other)).then(one.cmp(other)));
        let floor = storey_floor(found.storey);
        let open_over = |cell: usize| found.storey > 0 && self.cells[cell - self.plane()] == Cell::Void;
        cells.into_iter().find_map(|cell| {
            let [x, y] = self.centre(cell);
            let half = CELL_M / 2.0;
            let crushed = [x - half, y - half, x + half, y + half, floor, floor + found.height];
            let touched = self.pillars.iter().any(|&[px, py, _]| {
                let reach = half + PILLAR_HALF_M;
                (px - x).abs() < reach && (py - y).abs() < reach
            });
            let free = !touched && !self.under_landmark(cell) && !open_over(cell);
            let bottom = floor + RING_OVER_M;
            let ring = RING_HALF_M;
            let struck = [x - ring, y - ring, x + ring, y + ring, bottom, bottom + RING_TALL_M];
            (free && self.crushable(room, &crushed, None, laid)).then_some(Collapse {
                falls: Falls::Chandelier,
                room,
                struck,
                fall: None,
                crushed,
                pillar: None,
            })
        })
    }

    /// Every place a leaning wall or a scaffold may stand in a room SLAB_ROOM_CELLS or more each way: against a cell's
    /// rock wall that runs on past it both ways, a stone's face, the exit door and the portal never, no torch on it and
    /// no prop, fixture or landmark in its cell; SLAB_DEEP_M off the wall and the cell long, falling away from the wall
    /// and crushing the floor out from it as far as it is high. In its cells' order, East, South, West, North.
    fn slabs(&self, room: usize, laid: &[Collapse]) -> Vec<Collapse> {
        let found = &self.rooms[room];
        if found.width < SLAB_ROOM_CELLS || found.depth < SLAB_ROOM_CELLS {
            return Vec::new();
        }
        let falls =
            if matches!(self.looks[found.look].key, "caverns" | "mines") { Falls::Scaffold } else { Falls::Masonry };
        let doors = [(self.way_in.cell, self.way_in.side), (self.portal.cell, self.portal.side)];
        let own = |cell: usize| self.room_at(cell) == Some(room);
        let wall = |cell: usize, side: Side| {
            let stone = self.beside(cell, side).is_some_and(|next| found.stones.contains(&next));
            self.rock_beside(cell, side) && !stone && !doors.contains(&(cell, side))
        };
        let straight = |cell: usize, side: Side| {
            [side.clockwise(), side.clockwise().opposite()]
                .into_iter()
                .all(|along| self.beside(cell, along).is_some_and(|next| own(next) && wall(next, side)))
        };
        let furnished = |cell: usize| {
            self.props.iter().any(|prop| self.cell_at(prop.at) == cell || self.cell_at(prop.middle()) == cell)
                || self.fixtures.iter().any(|fixture| self.cell_at(fixture.at) == cell)
                || self.under_landmark(cell)
        };
        let lit = |cell: usize, side: Side| {
            self.torches.iter().any(|torch| torch.wall == side && self.cell_at(torch.at) == cell)
        };
        let floor = storey_floor(found.storey);
        let mut slabs = Vec::new();
        for &cell in &found.cells {
            if furnished(cell) {
                continue;
            }
            for side in SIDES {
                if !wall(cell, side) || !straight(cell, side) || lit(cell, side) {
                    continue;
                }
                let [x, y] = self.centre(cell);
                let [dx, dy] = side.unit();
                let half = CELL_M / 2.0;
                let reach = |out: f64, top: f64| {
                    let (face_x, face_y) = (x + dx * half, y + dy * half);
                    let (in_x, in_y) = (face_x - dx * out, face_y - dy * out);
                    let (low_x, high_x) =
                        if dx == 0.0 { (x - half, x + half) } else { (in_x.min(face_x), in_x.max(face_x)) };
                    let (low_y, high_y) =
                        if dy == 0.0 { (y - half, y + half) } else { (in_y.min(face_y), in_y.max(face_y)) };
                    [low_x, low_y, high_x, high_y, floor, top]
                };
                let crushed = reach(SLAB_HIGH_M, floor + found.height);
                if self.crushable(room, &crushed, None, laid) {
                    let struck = reach(SLAB_DEEP_M, floor + SLAB_HIGH_M);
                    slabs.push(Collapse { falls, room, struck, fall: Some(side.opposite()), crushed, pillar: None });
                }
            }
        }
        slabs
    }
}
