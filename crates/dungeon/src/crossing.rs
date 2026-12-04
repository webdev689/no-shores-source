//! A Crossing, the fourth great space, after Zelda's rooms whose way across the company opens: crossed at the top as a
//! Chasm is, but over nothing till it is opened. A drawbridge's sections stand raised on the platforms they hinge on,
//! each lowered by a lever on the platform before it; a flood's floats lie on a dark lake far below till a wheel on the
//! entry's porch raises the water, and the floats with it to the doorways' floor as stepping stones. The rules lay the
//! dungeon as though it is open; the room keeps whether it is (`crates/room/src/dungeon_crossings.rs`).

use crate::block::Opening;
use crate::lane::Lane;
use crate::spaces::{STONE_OFF_LINE_M, middle, porch_box};
use crate::{BLOCK_M, CELL_M, LAKE_OVER_M, LEDGE_THICK_M, SIDES, Side, Space};

/// A drawbridge's sections, fewest and most, and each one's length: the gap it spans, past a leap's and a hang's reach
/// and short of the roof stood upright (m).
pub const CROSSING_SECTIONS: (usize, usize) = (3, 4);
pub const CROSSING_SECTION_M: f64 = 6.8;
/// A lever: how far back from its section's hinge and to one side of the way it stands, its post's half side, and its
/// height with its handle up (m).
const CROSSING_LEVER_BACK_M: f64 = 0.8;
const CROSSING_LEVER_SIDE_M: f64 = 1.0;
const CROSSING_LEVER_HALF_M: f64 = 0.2;
pub const CROSSING_LEVER_HIGH_M: f64 = 1.4;
/// A flood's wheel on its porch: how far along the wall from the porch's middle and in from it its middle stands, its
/// half thickness and half breadth, and its height (m).
const CROSSING_WHEEL_ALONG_M: f64 = 1.2;
const CROSSING_WHEEL_IN_M: f64 = -0.6;
const CROSSING_WHEEL_HALVES_M: (f64, f64) = (0.15, 0.9);
pub const CROSSING_WHEEL_HIGH_M: f64 = 2.0;
/// The gaps between a flood's floats, least, nearest and most: a Chasm's leaps (m).
const CROSSING_FLOAT_GAPS_M: (f64, f64, f64) = (0.8, 1.6, 2.6);
/// How far a float stands over the water, which rises till they stand level with the doorways (m).
pub const CROSSING_FLOAT_OVER_M: f64 = 0.4;

/// How a Crossing opens.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum CrossingKind {
    Drawbridge,
    Flood,
}

/// How a Crossing opens; what opening lays, each a solid box (min x, min y, max x, max y, bottom, top): a drawbridge's
/// sections lowered, in the order a body takes them, or a flood's floats risen; the platform each section hinges on
/// and its lever stands on, by its number among the space's ledges, the section lying from it to the next; the side
/// of each section's box its hinge runs along; each lever's box, the n-th lowering the n-th section, or the flood's
/// wheel's; and the water's level before it rises.
#[derive(Clone, Debug, PartialEq)]
pub struct Crossing {
    pub kind: CrossingKind,
    pub opens: Vec<[f64; 6]>,
    pub platforms: Vec<usize>,
    pub hinges: Vec<Side>,
    pub levers: Vec<[f64; 6]>,
    pub low: f64,
}

impl Crossing {
    /// A flood's water once risen, its floats standing CROSSING_FLOAT_OVER_M over it (m); none for a drawbridge.
    #[must_use]
    pub fn risen_water(&self) -> Option<f64> {
        let float = self.opens.first().filter(|_| self.kind == CrossingKind::Flood)?;
        Some(float[5] - CROSSING_FLOAT_OVER_M)
    }

    /// As it stands moved `west` and `north` (m).
    pub(crate) fn moved(self, west: f64, north: f64) -> Self {
        let shift = |boxes: Vec<[f64; 6]>| {
            let shifted = |[min_x, min_y, max_x, max_y, bottom, top]: [f64; 6]| {
                [min_x + west, min_y + north, max_x + west, max_y + north, bottom, top]
            };
            boxes.into_iter().map(shifted)
        };
        Crossing { opens: shift(self.opens).collect(), levers: shift(self.levers).collect(), ..self }
    }
}

impl Space {
    /// The ledges a body takes across once the space is open, in order: a drawbridge's platforms, each section after
    /// the one it hinges on; a flood's porches with its floats between; any other space's ledges.
    #[must_use]
    pub fn crossing_walk(&self) -> Vec<[f64; 6]> {
        let Some(crossing) = &self.crossing else { return self.ledges.clone() };
        let (Some(&first), Some(&last)) = (self.ledges.first(), self.ledges.last()) else { return Vec::new() };
        match crossing.kind {
            CrossingKind::Drawbridge => {
                let hinged = |nth: usize| crossing.platforms.iter().position(|&platform| platform == nth);
                let after = |nth: usize| hinged(nth).and_then(|section| crossing.opens.get(section)).copied();
                (self.ledges.iter().enumerate()).flat_map(|(nth, &ledge)| [Some(ledge), after(nth)]).flatten().collect()
            }
            CrossingKind::Flood => [first].into_iter().chain(crossing.opens.iter().copied()).chain([last]).collect(),
        }
    }
}

/// The turns a way across a space from the porch at `from` (on `entry`'s wall) to the one at `to` (on `exit`'s) takes:
/// one round the corner where the walls meet, in line with both porches; none where they face each other less than
/// `off_most` off line; else two over the middle, across from the one on a north or south wall and along from the
/// other (block metres).
pub(crate) fn crossing_turns(entry: Side, exit: Side, from: [f64; 2], to: [f64; 2], off_most: f64) -> Vec<[f64; 2]> {
    let ([from_x, from_y], [to_x, to_y]) = (from, to);
    let across = matches!(entry, Side::North | Side::South);
    let centre = BLOCK_M / 2.0;
    if entry != exit.opposite() {
        vec![if across { [from_x, to_y] } else { [to_x, from_y] }]
    } else if (if across { from_x - to_x } else { from_y - to_y }).abs() < off_most {
        Vec::new()
    } else if across {
        vec![[from_x, centre], [to_x, centre]]
    } else {
        vec![[centre, from_y], [centre, to_y]]
    }
}

/// A Crossing between the porches of `entry` and `exit` at `top` over a floor at `floor`, drawn on its own lane: its
/// ledges (block metres) and how it opens.
pub(crate) fn lay_crossing(
    seed: u32,
    block: usize,
    (entry, exit): (Opening, Opening),
    top: f64,
    floor: f64,
) -> (Vec<[f64; 6]>, Crossing) {
    let mut lane = Lane::named(&format!("crossing:{seed}:{block}"));
    let (from, to) = (porch_box(entry, top), porch_box(exit, top));
    if lane.chance(0.5) {
        let turns = crossing_turns(entry.side, exit.side, middle(&from), middle(&to), 1e-6);
        let sections = lane.int(CROSSING_SECTIONS.0, CROSSING_SECTIONS.1);
        drawbridge(entry.side, [middle(&from), middle(&to)], &turns, sections, top, floor)
    } else {
        let turns = crossing_turns(entry.side, exit.side, middle(&from), middle(&to), STONE_OFF_LINE_M);
        let mut points = vec![middle(&from)];
        points.extend(turns.iter().copied());
        points.push(middle(&to));
        let crossing = Crossing {
            kind: CrossingKind::Flood,
            opens: floats(&points, top),
            platforms: Vec::new(),
            hinges: Vec::new(),
            levers: vec![wheel(entry.side, middle(&from), top)],
            low: floor + LAKE_OVER_M,
        };
        (vec![from, to], crossing)
    }
}

/// A box from `along` to `to` on a leg from `start` running `way`, a cell wide, a ledge thick under `top`.
fn slab(start: [f64; 2], way: [f64; 2], (along, to): (f64, f64), top: f64) -> [f64; 6] {
    let half = CELL_M / 2.0;
    let at = |run: f64, side: f64| [start[0] + way[0] * run - way[1] * side, start[1] + way[1] * run + way[0] * side];
    let ([ax, ay], [bx, by]) = (at(along, -half), at(to, half));
    [ax.min(bx), ay.min(by), ax.max(bx), ay.max(by), top - LEDGE_THICK_M, top]
}

/// A drawbridge from the porch at `ends[0]` to the one at `ends[1]` by way of `turns`, the entry on `entry`'s wall:
/// `sections` spread over its legs, each turn one square platform, a way that turns twice keeping its middle leg a
/// causeway between its turns; between two sections a pier's square, and what each leg has over lengthening the
/// porches' platforms. Each platform is a box whose middle lies on the way, so the way runs from middle to middle.
fn drawbridge(
    entry: Side,
    ends: [[f64; 2]; 2],
    turns: &[[f64; 2]],
    sections: usize,
    top: f64,
    floor: f64,
) -> (Vec<[f64; 6]>, Crossing) {
    let points: Vec<[f64; 2]> = [ends[0]].into_iter().chain(turns.iter().copied()).chain([ends[1]]).collect();
    // Each leg runs along an axis; what sums of metres leave across it is dropped.
    let lengths: Vec<f64> =
        points.windows(2).map(|leg| (leg[1][0] - leg[0][0]).abs().max((leg[1][1] - leg[0][1]).abs())).collect();
    let (unit, last) = (CROSSING_SECTION_M + CELL_M, lengths.len() - 1);
    let mut counts = vec![0_usize; lengths.len()];
    for _ in 0..sections {
        let rest = |leg: usize| lengths[leg] - counts[leg] as f64 * unit;
        let open = |leg: &usize| !(lengths.len() == 3 && *leg == 1) && rest(*leg) >= unit - 1e-9;
        let Some(leg) = (0..lengths.len()).filter(open).max_by(|&one, &two| rest(one).total_cmp(&rest(two))) else {
            break;
        };
        counts[leg] += 1;
    }
    let mut crossing = Crossing {
        kind: CrossingKind::Drawbridge,
        opens: Vec::new(),
        platforms: Vec::new(),
        hinges: Vec::new(),
        levers: Vec::new(),
        low: floor + LAKE_OVER_M,
    };
    let mut ledges: Vec<[f64; 6]> = Vec::new();
    let mut came = entry.opposite().unit();
    let half = CELL_M / 2.0;
    for (leg, ends) in points.windows(2).enumerate() {
        let (start, length) = (ends[0], lengths[leg]);
        let (east, south) = (ends[1][0] - start[0], ends[1][1] - start[1]);
        let way = if east.abs() > south.abs() { [east.signum(), 0.0] } else { [0.0, south.signum()] };
        let slack = length - counts[leg] as f64 * unit;
        let before = match (leg == 0, leg == last) {
            (true, true) => slack / 2.0,
            (true, false) => slack,
            _ => 0.0,
        };
        // A leg after the first starts on the turn the one before ended on.
        if leg == 0 {
            ledges.push(slab(start, way, (-half, half + before), top));
        }
        let mut along = half + before;
        if counts[leg] == 0 && length - CELL_M > 1e-6 {
            ledges.push(slab(start, way, (half, length - half), top));
            along = length - half;
        }
        for nth in 0..counts[leg] {
            if nth > 0 {
                ledges.push(slab(start, way, (along, along + CELL_M), top));
                along += CELL_M;
            }
            // A lever stands to the outer side of a turn, else to the way's right.
            let aside = if came == way { [-way[1], way[0]] } else { came };
            let back = along - CROSSING_LEVER_BACK_M;
            let [x, y] = [
                start[0] + way[0] * back + aside[0] * CROSSING_LEVER_SIDE_M,
                start[1] + way[1] * back + aside[1] * CROSSING_LEVER_SIDE_M,
            ];
            let post = CROSSING_LEVER_HALF_M;
            crossing.levers.push([x - post, y - post, x + post, y + post, top, top + CROSSING_LEVER_HIGH_M]);
            let behind = SIDES.into_iter().find(|side| side.unit() == [-way[0], -way[1]]).unwrap_or(Side::North);
            crossing.hinges.push(behind);
            crossing.platforms.push(ledges.len() - 1);
            crossing.opens.push(slab(start, way, (along, along + CROSSING_SECTION_M), top));
            along += CROSSING_SECTION_M;
            came = way;
        }
        // A causeway is come by too: the turn after it is met from its way.
        came = way;
        ledges.push(slab(start, way, (along, length + half), top));
    }
    (ledges, crossing)
}

/// A flood's floats through `points`, from one porch's middle by way of each turn to the other's, a float at each
/// turn: on each leg as many a cell square as leave gaps along the way it runs most nearest a Chasm's, within its leaps
/// or none at all, each standing level with the doorways once risen.
fn floats(points: &[[f64; 2]], top: f64) -> Vec<[f64; 6]> {
    let half = CELL_M / 2.0;
    let (least, nearest, most) = CROSSING_FLOAT_GAPS_M;
    let mut floats = Vec::new();
    for (leg, ends) in points.windows(2).enumerate() {
        let ([x0, y0], [x1, y1]) = (ends[0], ends[1]);
        let length = ((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)).sqrt();
        let (dx, dy) = ((x1 - x0) / length, (y1 - y0) / length);
        let square = dx.abs().max(dy.abs());
        let span = length * square - 2.0 * half;
        let gap = |count: usize| (span - count as f64 * CELL_M) / (count + 1) as f64;
        let fits = |count: &usize| gap(*count).abs() < 1e-9 || (least - 1e-9..=most + 1e-9).contains(&gap(*count));
        let near = |count: usize| (gap(count) - nearest).abs();
        let count = (0..24).filter(fits).min_by(|&one, &two| near(one).total_cmp(&near(two))).unwrap_or(0);
        let mut along = half;
        for _ in 0..count {
            along += gap(count) + half;
            let (x, y) = (x0 + dx * along / square, y0 + dy * along / square);
            floats.push([x - half, y - half, x + half, y + half, top - LEDGE_THICK_M, top]);
            along += half;
        }
        if leg + 2 < points.len() {
            floats.push([x1 - half, y1 - half, x1 + half, y1 + half, top - LEDGE_THICK_M, top]);
        }
    }
    floats
}

/// A flood's wheel on the porch at `porch` before a doorway on `wall`: beside the way in, near the wall.
fn wheel(wall: Side, porch: [f64; 2], top: f64) -> [f64; 6] {
    let ([in_x, in_y], [along_x, along_y]) = (wall.opposite().unit(), wall.clockwise().unit());
    let (thick, broad) = CROSSING_WHEEL_HALVES_M;
    let x = porch[0] + along_x * CROSSING_WHEEL_ALONG_M + in_x * CROSSING_WHEEL_IN_M;
    let y = porch[1] + along_y * CROSSING_WHEEL_ALONG_M + in_y * CROSSING_WHEEL_IN_M;
    let (half_x, half_y) = (along_x.abs() * thick + in_x.abs() * broad, along_y.abs() * thick + in_y.abs() * broad);
    [x - half_x, y - half_y, x + half_x, y + half_y, top, top + CROSSING_WHEEL_HIGH_M]
}
