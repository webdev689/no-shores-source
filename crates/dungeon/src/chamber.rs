//! A hand-built chamber, one in every patrol's, sea's and Elite Dungeon: a block storey's whole room, as an arena is,
//! built by hand by its block's style, a flooded chapel in the crypt, the halls, the sanctum and the barrow, a mine's
//! great pit in the mines and the chalk, a sunken ship in the caverns and a drowned gaol in the cells. It is laid on
//! its own lane, after the arenas, on the block storey nearest the middle of the chain it fits: no great space's, not
//! the way in's storey nor the end's, nor an arena's. Its pieces are solids a body runs into, blocks it climbs (the
//! chapel's dais) and pieces drawn alone, each its box; its free cells stay one walk, joining every doorway, and hold
//! its band; nothing else is furnished in it (`chamber_pieces.rs`).

use crate::block::{BLOCK_CELLS, BlockLayout};
use crate::descent::{At, BlockPlan, Great, roomy};
use crate::lane::Lane;
use crate::purposes::Purpose;
use crate::shapes::Outline;
use crate::spaces::SpacePlan;
use crate::styles::Style;
use crate::{CELL_M, Cell, Dungeon, SIDES, Side};

/// How deep a great pit's hollow falls under its floor (m): through the storey under it and into the next's.
pub const CHAMBER_PIT_DEEP_M: f64 = 12.8;
/// How deep a flooded chamber's water stands over its floor (m): drawn alone, waded through.
pub const CHAMBER_WATER_M: f64 = 0.25;

/// The four chambers, by their block's style.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChamberKind {
    Chapel,
    Pit,
    Ship,
    Gaol,
}

/// A chamber's purpose: its own name, nothing laid and no light but its own pieces'.
const fn chamber_purpose(role: &'static str, name: &'static str) -> Purpose {
    Purpose { role, name, shapes: &[], lays: &[], lights: &[] }
}
static CHAMBER_PURPOSES: [Purpose; 4] = [
    chamber_purpose("flooded-chapel", "Flooded Chapel"),
    chamber_purpose("great-pit", "Great Pit"),
    chamber_purpose("sunken-ship", "Sunken Ship"),
    chamber_purpose("drowned-gaol", "Drowned Gaol"),
];

impl ChamberKind {
    /// Its name on the wire.
    #[must_use]
    pub const fn key(self) -> &'static str {
        match self {
            ChamberKind::Chapel => "chapel",
            ChamberKind::Pit => "pit",
            ChamberKind::Ship => "ship",
            ChamberKind::Gaol => "gaol",
        }
    }

    /// The chamber a style builds, if it builds one.
    #[must_use]
    pub fn of_style(key: &str) -> Option<Self> {
        match key {
            "crypt" | "halls" | "sanctum" | "barrow" => Some(ChamberKind::Chapel),
            "mines" | "chalk" => Some(ChamberKind::Pit),
            "caverns" => Some(ChamberKind::Ship),
            "cells" => Some(ChamberKind::Gaol),
            _ => None,
        }
    }

    /// Its sizes in cells, across and along, the largest first.
    #[must_use]
    pub const fn sizes(self) -> [(usize, usize); 3] {
        match self {
            ChamberKind::Chapel | ChamberKind::Ship => [(7, 9), (6, 8), (5, 7)],
            ChamberKind::Pit => [(7, 7), (6, 6), (5, 5)],
            ChamberKind::Gaol => [(6, 8), (5, 7), (4, 6)],
        }
    }

    /// The purpose its room takes, which names it.
    pub(crate) fn purpose(self) -> &'static Purpose {
        &CHAMBER_PURPOSES[self as usize]
    }

    /// How deep the water drawn over its floor stands (m): the chapel's and the gaol's are flooded.
    #[must_use]
    pub const fn water(self) -> f64 {
        match self {
            ChamberKind::Chapel | ChamberKind::Gaol => CHAMBER_WATER_M,
            ChamberKind::Pit | ChamberKind::Ship => 0.0,
        }
    }
}

/// How a chamber's piece stands: a solid a body runs into, a block it climbs, or drawn alone.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ChamberStands {
    Solid,
    Climbed,
    Drawn,
}

/// One piece of a chamber: its kind ("pew", "altar", "hull", ...), its box (min x, min y, max x, max y, bottom, top,
/// absolute), the side it faces, and how it stands.
#[derive(Clone, Debug, PartialEq)]
pub struct ChamberPiece {
    pub kind: &'static str,
    pub bounds: [f64; 6],
    pub facing: Side,
    pub stands: ChamberStands,
}

/// A chamber as it stands: its kind, its room, the side its far end lies on (the dais's, the gaoler's table's, the
/// ship's bow's, the pit's winch's), the water over its floor (m), its pieces, its glows (x, y, z, kind as a
/// landmark's), and the room's cells its solids and climbed pieces stand on.
#[derive(Clone, Debug, PartialEq)]
pub struct Chamber {
    pub kind: ChamberKind,
    pub room: usize,
    pub far: Side,
    pub water: f64,
    pub pieces: Vec<ChamberPiece>,
    pub glows: Vec<[f64; 4]>,
    pub cells: Vec<usize>,
}

impl Chamber {
    /// Its pieces' boxes that stand as `stands`.
    pub fn boxes(&self, stands: ChamberStands) -> impl Iterator<Item = [f64; 6]> + '_ {
        self.pieces.iter().filter(move |piece| piece.stands == stands).map(|piece| piece.bounds)
    }
}

/// A great pit's cells each way in a room of `side` cells, the first and the last: three in the middle of seven,
/// two in the middle of six, two in a room of five half a cell toward its low corner.
#[must_use]
pub const fn chamber_pit_cells(side: usize) -> (usize, usize) {
    match side {
        7.. => ((side - 3) / 2, (side - 3) / 2 + 2),
        6 => (2, 3),
        _ => (1, 2),
    }
}

/// Lays the dungeon's chamber on the block storey nearest the middle of the chain it fits, on the lane
/// `chamber:<seed>`: a storey of a block in a style that builds one, no great space's, neither the way in's first
/// nor the last block's deepest, and no arena's, a storey of rooms before a warren or a great room, with a spot for
/// the largest of its sizes, either way round, clear of its flights, landings and openings (`arena_spot`); a great
/// pit's spot keeps the cells of its hollow clear on the two storeys under it too, which keep them rock. None where
/// none fits.
pub(crate) fn plan_chamber(plans: &mut [BlockPlan], seed: u32, styles: &[Style], spaces: &[SpacePlan]) {
    let mut lane = Lane::named(&format!("chamber:{seed}"));
    let last = plans.len() - 1;
    let deepest = plans[last].storeys.len() - 1;
    let mut storeys: Vec<(usize, usize)> = plans
        .iter()
        .enumerate()
        .filter(|(number, _)| !spaces.iter().any(|space| space.block == *number))
        .flat_map(|(number, plan)| (0..plan.storeys.len()).map(move |storey| (number, storey)))
        .filter(|&at| at != (0, 0) && at != (last, deepest))
        .filter(|&(number, storey)| !plans[number].storeys[storey].arena)
        .collect();
    // In the block nearest the middle, a storey of rooms first: a warren, a great room and the storey a great room's
    // gallery would rise into keep their own.
    let kept = |(number, storey): (usize, usize)| {
        let planned = &plans[number].storeys[storey];
        let over_great = plans[number].storeys.get(storey + 1).is_some_and(|under| under.great.is_some());
        planned.maze || planned.great.is_some() || over_great
    };
    storeys.sort_by_key(|&at| ((2 * at.0).abs_diff(last), kept(at), at.0, at.1));
    for (number, storey) in storeys {
        let Some(kind) = ChamberKind::of_style(styles[number].key) else { continue };
        let order = lane.below(BLOCK_CELLS * BLOCK_CELLS);
        let plan = &plans[number];
        let turned = kind.sizes().into_iter().flat_map(|(across, along)| [(across, along), (along, across)]);
        let fits = |great: &Great| kind != ChamberKind::Pit || chamber_shaft_clear(plan, storey, great);
        let Some(spot) = turned.into_iter().find_map(|size| crate::arenas::arena_spot(plan, storey, size, order, fits))
        else {
            continue;
        };
        if kind == ChamberKind::Pit {
            let shaft = chamber_shaft(&spot);
            for under in chamber_shaft_storeys(plan, storey) {
                plans[number].storeys[under].reserved.extend(shaft.iter().copied());
            }
        }
        let planned = &mut plans[number].storeys[storey];
        (planned.great, planned.chamber, planned.maze) = (Some(spot), Some(kind), false);
        return;
    }
}

/// A great pit's cells in its spot, block cells.
fn chamber_shaft(great: &Great) -> Vec<At> {
    let (first, last) = chamber_pit_cells(great.width);
    (first..=last).flat_map(|y| (first..=last).map(move |x| (great.x + x, great.y + y))).collect()
}

/// The storeys of a block a pit's hollow on `storey` falls into: the two under it, where the block has them.
fn chamber_shaft_storeys(plan: &BlockPlan, storey: usize) -> core::ops::Range<usize> {
    storey + 1..(storey + 3).min(plan.storeys.len())
}

/// Whether a pit's hollow in a spot leaves the storeys it falls into whole: its cells none of theirs that is taken, a
/// landing, the cell inside an opening or a great room's, and their ways still room enough round it (`roomy`).
fn chamber_shaft_clear(plan: &BlockPlan, storey: usize, great: &Great) -> bool {
    let shaft = chamber_shaft(great);
    chamber_shaft_storeys(plan, storey).all(|under| {
        let planned = &plan.storeys[under];
        let ends = plan.ends(under);
        let great_cells: Vec<At> = planned.great.iter().flat_map(Great::cells).collect();
        let clear = shaft
            .iter()
            .all(|cell| !planned.reserved.contains(cell) && !ends.contains(cell) && !great_cells.contains(cell));
        let mut closed = planned.reserved.clone();
        closed.extend(shaft.iter().copied());
        clear && roomy(&ends, &closed)
    })
}

/// A sunken ship's cave keeps whole the hull's two cells across and a cell round them, along its whole length, and
/// stands no rock there: its hull lies along the longer side, its low edge `(across - 2) / 2` cells from the low side.
pub(crate) fn chamber_hull_cleared(outlined: &mut Outline, width: usize, depth: usize) {
    let across = width.min(depth);
    let first = (across - 2) / 2 - 1;
    let in_band = |x: usize, y: usize| {
        let at = if width <= depth { x } else { y };
        (first..first + 4).contains(&at)
    };
    for y in 0..depth {
        for x in 0..width {
            if in_band(x, y) {
                outlined.takes[y * width + x] = true;
            }
        }
    }
    outlined.stones.retain(|&(x, y)| !in_band(x, y));
}

/// A chamber's room in its own frame: `fore` along from its near end toward its far one, `beam` across, both in
/// metres from its rectangle's corner, `along` and `across` its cells each way.
#[derive(Clone, Copy, Debug)]
pub(crate) struct ChamberFrame {
    pub west: f64,
    pub north: f64,
    pub east: f64,
    pub south: f64,
    pub far: Side,
    pub along: usize,
    pub across: usize,
    pub floor: f64,
    pub height: f64,
}

impl ChamberFrame {
    fn of(dungeon: &Dungeon, room: usize, far: Side) -> Self {
        let found = &dungeon.rooms[room];
        let (west, north) = (found.x as f64 * CELL_M, found.y as f64 * CELL_M);
        let (east, south) = (west + found.width as f64 * CELL_M, north + found.depth as f64 * CELL_M);
        let (along, across) = match far {
            Side::East | Side::West => (found.width, found.depth),
            Side::South | Side::North => (found.depth, found.width),
        };
        let floor = crate::storey_floor(found.storey);
        Self { west, north, east, south, far, along, across, floor, height: found.height }
    }

    /// Its length and breadth (m).
    pub fn long(&self) -> f64 {
        self.along as f64 * CELL_M
    }
    pub fn wide(&self) -> f64 {
        self.across as f64 * CELL_M
    }

    /// The world's point `fore` along and `beam` across.
    pub fn at(&self, fore: f64, beam: f64) -> [f64; 2] {
        match self.far {
            Side::East => [self.west + fore, self.north + beam],
            Side::West => [self.east - fore, self.south - beam],
            Side::South => [self.east - beam, self.north + fore],
            Side::North => [self.west + beam, self.south - fore],
        }
    }

    /// The frame's point (fore, beam) at a world's point.
    pub fn local(&self, [x, y]: [f64; 2]) -> [f64; 2] {
        match self.far {
            Side::East => [x - self.west, y - self.north],
            Side::West => [self.east - x, self.south - y],
            Side::South => [y - self.north, self.east - x],
            Side::North => [self.south - y, x - self.west],
        }
    }

    /// The world's rectangle (min x, min y, max x, max y) of one in the frame (fore, beam, fore, beam).
    pub fn rect(&self, [fore0, beam0, fore1, beam1]: [f64; 4]) -> [f64; 4] {
        let ([x0, y0], [x1, y1]) = (self.at(fore0, beam0), self.at(fore1, beam1));
        [x0.min(x1), y0.min(y1), x0.max(x1), y0.max(y1)]
    }

    /// The frame's rectangle of a world's one.
    pub fn local_rect(&self, [min_x, min_y, max_x, max_y]: [f64; 4]) -> [f64; 4] {
        let ([fore0, beam0], [fore1, beam1]) = (self.local([min_x, min_y]), self.local([max_x, max_y]));
        [fore0.min(fore1), beam0.min(beam1), fore0.max(fore1), beam0.max(beam1)]
    }

    /// The world's side of one in the frame: East along toward the far end, South across toward `beam` growing.
    pub fn side(&self, local: Side) -> Side {
        match local {
            Side::East => self.far,
            Side::West => self.far.opposite(),
            Side::South => self.far.clockwise(),
            Side::North => self.far.clockwise().opposite(),
        }
    }
}

/// A chamber being built in its frame: what stands so far and the room's cells it stands on, each piece kept only
/// where it leaves the rest of the room as `chamber_holds` asks.
#[derive(Debug)]
pub(crate) struct ChamberBuild<'a> {
    pub dungeon: &'a Dungeon,
    pub room: usize,
    pub frame: ChamberFrame,
    pub doorways: Vec<usize>,
    pub pieces: Vec<ChamberPiece>,
    pub glows: Vec<[f64; 4]>,
    pub cells: Vec<usize>,
}

/// A piece asked for in a chamber's frame: its kind, its rectangle (fore, beam, fore, beam), its bottom and top over
/// the floor, the side it faces in the frame, and how it stands.
pub(crate) type ChamberAsk = (&'static str, [f64; 4], [f64; 2], Side, ChamberStands);

impl ChamberBuild<'_> {
    /// The room's cells in a frame's rectangle meets.
    fn touched(&self, rect: [f64; 4]) -> Vec<usize> {
        let [min_x, min_y, max_x, max_y] = self.frame.rect(rect);
        let edge = 1e-6;
        let first = self.dungeon.rooms[self.room].storey * self.dungeon.plane();
        let span =
            |from: f64, to: f64| ((from + edge) / CELL_M).floor() as usize..=((to - edge) / CELL_M).floor() as usize;
        span(min_y, max_y)
            .flat_map(|row| span(min_x, max_x).map(move |column| first + row * self.dungeon.columns + column))
            .collect()
    }

    /// Whether pieces standing on `cells` as well keep the chamber whole: on its own cells, in no doorway, and its
    /// other cells one walk, and enough for its band (`walk_round`).
    fn chamber_holds(&self, cells: &[usize]) -> bool {
        let own = |cell: &usize| self.dungeon.room_at(*cell) == Some(self.room);
        if !cells.iter().all(own) || cells.iter().any(|cell| self.doorways.contains(cell)) {
            return false;
        }
        let mut footprint = self.cells.clone();
        footprint.extend(cells.iter().copied().filter(|cell| !self.cells.contains(cell)));
        self.dungeon.walk_round(self.room, &footprint)
    }

    /// Stands every one of `asked` where all of them together keep the chamber whole; a piece drawn alone stands
    /// anywhere in the room's rectangle. Whether they stood.
    pub fn stand_all(&mut self, asked: &[ChamberAsk]) -> bool {
        let (long, wide) = (self.frame.long(), self.frame.wide());
        let inside =
            |[fore0, beam0, fore1, beam1]: [f64; 4]| fore0 >= 0.0 && beam0 >= 0.0 && fore1 <= long && beam1 <= wide;
        if !asked.iter().all(|(_, rect, ..)| inside(*rect)) {
            return false;
        }
        let mut cells: Vec<usize> = asked
            .iter()
            .filter(|(.., stands)| *stands != ChamberStands::Drawn)
            .flat_map(|(_, rect, ..)| self.touched(*rect))
            .collect();
        cells.sort_unstable();
        cells.dedup();
        if !cells.is_empty() && !self.chamber_holds(&cells) {
            return false;
        }
        for &(kind, rect, [bottom, top], facing, stands) in asked {
            let [min_x, min_y, max_x, max_y] = self.frame.rect(rect);
            let (floor, facing) = (self.frame.floor, self.frame.side(facing));
            let bounds = [min_x, min_y, max_x, max_y, floor + bottom, floor + top];
            self.pieces.push(ChamberPiece { kind, bounds, facing, stands });
        }
        cells.retain(|cell| !self.cells.contains(cell));
        self.cells.extend(cells);
        true
    }

    /// Stands one piece; whether it stood.
    pub fn stand(&mut self, asked: ChamberAsk) -> bool {
        self.stand_all(&[asked])
    }

    /// A glow of a landmark's `kind` `fore` along, `beam` across and `z` over the floor.
    pub fn glow(&mut self, fore: f64, beam: f64, z: f64, kind: f64) {
        let [x, y] = self.frame.at(fore, beam);
        self.glows.push([x, y, self.frame.floor + z, kind]);
    }

    /// Whether the room's cell `i` along and `j` across is a doorway's.
    pub fn doorway_at(&self, i: usize, j: usize) -> bool {
        let rect = [i as f64 * CELL_M, j as f64 * CELL_M, (i + 1) as f64 * CELL_M, (j + 1) as f64 * CELL_M];
        self.touched(rect).iter().any(|cell| self.doorways.contains(cell))
    }

    /// Whether the room's cell `i` along and `j` across is its own.
    pub fn own_at(&self, i: usize, j: usize) -> bool {
        let rect = [i as f64 * CELL_M, j as f64 * CELL_M, (i + 1) as f64 * CELL_M, (j + 1) as f64 * CELL_M];
        self.touched(rect).iter().all(|&cell| self.dungeon.room_at(cell) == Some(self.room))
    }
}

impl Dungeon {
    /// The chamber its plans lay, where its storey's layout kept it as planned, its storey's first room; its pieces
    /// stand once the walk is known (`lay_chamber`).
    pub(crate) fn chamber_kept(
        &self,
        plans: &[BlockPlan],
        layouts: &[Vec<BlockLayout>],
        owned: &[Vec<core::ops::Range<usize>>],
    ) -> Option<Chamber> {
        plans.iter().zip(layouts).zip(owned).find_map(|((plan, storeys), own)| {
            plan.storeys.iter().zip(storeys).zip(own).find_map(|((planned, layout), rooms)| {
                let (great, kind) = (planned.great?, planned.chamber?);
                let first = layout.rooms.first()?;
                let kept = (first.x, first.y, first.width, first.depth) == (great.x, great.y, great.width, great.depth);
                kept.then(|| Chamber {
                    kind,
                    room: rooms.start,
                    far: Side::North,
                    water: kind.water(),
                    pieces: Vec::new(),
                    glows: Vec::new(),
                    cells: Vec::new(),
                })
            })
        })
    }

    /// Whether a room is the dungeon's hand-built chamber.
    #[must_use]
    pub fn in_chamber(&self, room: usize) -> bool {
        self.chamber.as_ref().is_some_and(|chamber| chamber.room == room)
    }

    /// Whether a cell of the storeys under a great pit lies in its hollow, kept rock.
    #[must_use]
    pub fn in_chamber_shaft(&self, cell: usize) -> bool {
        let Some(chamber) = self.chamber.as_ref().filter(|chamber| chamber.kind == ChamberKind::Pit) else {
            return false;
        };
        let plane = self.plane();
        let storey = self.rooms[chamber.room].storey;
        let shafted = (storey + 1..storey + 3).contains(&(cell / plane));
        shafted && self.chamber_pit_floor().contains(&(storey * plane + cell % plane))
    }

    /// A great pit's cells on its own storey, where the floor is open: none in another chamber.
    #[must_use]
    pub fn chamber_pit_floor(&self) -> Vec<usize> {
        let Some(chamber) = self.chamber.as_ref().filter(|chamber| chamber.kind == ChamberKind::Pit) else {
            return Vec::new();
        };
        let found = &self.rooms[chamber.room];
        let (first, last) = chamber_pit_cells(found.width);
        let start = found.storey * self.plane();
        (first..=last)
            .flat_map(|y| (first..=last).map(move |x| start + (found.y + y) * self.columns + found.x + x))
            .collect()
    }

    /// A room's doorways' cells: those with a corridor on a side.
    pub(crate) fn chamber_doorways(&self, room: usize) -> Vec<(usize, Side)> {
        let corridor =
            |cell: usize, side: Side| self.beside(cell, side).is_some_and(|next| self.cells[next] == Cell::Corridor);
        self.rooms[room]
            .cells
            .iter()
            .flat_map(|&cell| SIDES.into_iter().filter(move |&side| corridor(cell, side)).map(move |side| (cell, side)))
            .collect()
    }

    /// Builds the chamber's pieces in its room, on the lane `chamber:<seed>:<room>`: its far end away from the doorway
    /// the walk first enters by, along the room's longer side (either way in a great pit), or, where its pieces do not
    /// stand so, the other ends in turn. The chapel's ceiling is a vault.
    pub(crate) fn lay_chamber(&mut self, seed: u32, steps: &[u32]) {
        let Some(chamber) = &self.chamber else { return };
        let (kind, room) = (chamber.kind, chamber.room);
        let doorways = self.chamber_doorways(room);
        let entry = doorways.iter().copied().min_by_key(|&(cell, side)| (steps[cell], cell, side as u8));
        let fars = self.chamber_fars(kind, room, entry);
        let cells: Vec<usize> = doorways.iter().map(|&(cell, _)| cell).collect();
        let built = fars.into_iter().find_map(|far| {
            let mut lane = Lane::named(&format!("chamber:{seed}:{room}:{}", far as u8));
            let frame = ChamberFrame::of(self, room, far);
            let mut build = ChamberBuild {
                dungeon: self,
                room,
                frame,
                doorways: cells.clone(),
                pieces: Vec::new(),
                glows: Vec::new(),
                cells: Vec::new(),
            };
            crate::chamber_pieces::build(kind, &mut build, &mut lane).then_some((
                far,
                build.pieces,
                build.glows,
                build.cells,
            ))
        });
        if kind == ChamberKind::Chapel {
            self.rooms[room].ceiling = crate::Ceiling::Vault;
        }
        let Some(chamber) = self.chamber.as_mut() else { return };
        if let Some((far, pieces, glows, cells)) = built {
            (chamber.far, chamber.pieces, chamber.glows, chamber.cells) = (far, pieces, glows, cells);
        }
    }

    /// The far ends a chamber is tried with, in turn: away from its entry along the room's longer side, then the
    /// other, then (but a ship's) either across it; a great pit's across from its entry, then either side, then its
    /// own.
    fn chamber_fars(&self, kind: ChamberKind, room: usize, entry: Option<(usize, Side)>) -> Vec<Side> {
        let found = &self.rooms[room];
        let Some((cell, side)) = entry else { return vec![Side::East, Side::South, Side::West, Side::North] };
        if kind == ChamberKind::Pit {
            return vec![side.opposite(), side.clockwise(), side.clockwise().opposite(), side];
        }
        let (x, y) = ((cell % self.plane()) % self.columns, (cell % self.plane()) / self.columns);
        let (low, high, before) = if found.width >= found.depth {
            (Side::West, Side::East, 2 * (x - found.x) < found.width)
        } else {
            (Side::North, Side::South, 2 * (y - found.y) < found.depth)
        };
        let (first, then) = if before { (high, low) } else { (low, high) };
        // A chapel's or a gaol's that fits neither end of its length is laid across it; a ship's hull lies along it.
        let across = if kind == ChamberKind::Ship { Vec::new() } else { vec![first.clockwise(), then.clockwise()] };
        [vec![first, then], across].concat()
    }
}
