//! The great spaces: a block in the middle of a dungeon's chain laid as one open space as deep as the dungeon goes,
//! after Destiny's chasms, Elden Ring's descents and Tomb Raider's shafts. Its bottom storey is one floor room and
//! every storey over it open air, its rim rock but where its two doorways open, each onto a landing in the rim; and the
//! way through it is ledges, solids a body leaps, drops and climbs between. A Chasm is crossed at the top on stepping
//! stones over the whole drop; a Descent is worked down from a doorway at the top round the walls to the floor, its
//! doorway out; a Shaft is climbed from a doorway on the floor round the walls to one at the top; a Crossing is crossed
//! at the top once the company opens it (`crossing.rs`). A fall in one kills.

use crate::block::{AREA, BLOCK_CELLS, BlockLayout, BlockRoom, Opening, opening_cell};
use crate::descent::{BlockPlan, StoreyPlan};
use crate::lane::Lane;
use crate::shapes::Shape;
use crate::{BLOCK_M, CELL_M, CORRIDOR_HEIGHT_M, Cell, Dungeon, SIDES, STOREY_M, Side, storey_floor};

/// The fewest storeys a dungeon holds for it to lay spaces, each as deep as the dungeon.
pub const SPACE_STOREYS_LEAST: usize = 3;
/// The open air's height over the top storey's floor (m).
pub const SPACE_ROOF_M: f64 = 7.2;
/// A ledge's thickness where no lower ledge meets it, and how far a wall ledge stands out from its wall (m).
pub const LEDGE_THICK_M: f64 = 1.0;
const LEDGE_DEEP_M: f64 = CELL_M;
/// A wall ledge's length, least and most; a leap's gap; a drop, least and most; how far a leap's far ledge stands over
/// or under the near one; how often a step on is a leap; and how far over the floor the lowest ledge stands at most and
/// at least (m).
const LEDGE_LONG_M: (f64, f64) = (3.2, 4.4);
const LEDGE_SHORTEST_M: f64 = 2.4;
const LEAP_M: (f64, f64) = (1.6, 2.2);
const DROP_M: (f64, f64) = (2.0, 3.0);
const LEAP_RISE_M: f64 = 0.3;
const LEAP_SHARE: f64 = 0.35;
const LOWEST_M: (f64, f64) = (1.0, 3.0);
/// A stepping stone's side, least and most, the gap a leap between two crosses, how far a stone strays off its line,
/// and how far over or under the doorways' floor it stands (m).
const STONE_M: (f64, f64) = (2.4, 3.2);
const STONE_GAP_M: f64 = 1.6;
const STONE_STRAY_M: f64 = 0.8;
/// A stepping stone's side once sized to its gaps, least and most (m).
const STONE_SIZED_M: (f64, f64) = (1.8, 4.0);
/// How far off line two doorways facing each other across a Chasm stand before its stones turn twice to meet them (m).
pub(crate) const STONE_OFF_LINE_M: f64 = 8.0;
const STONE_RISE_M: f64 = 0.4;
/// How many draws a space's ledges take before keeping the last.
const LEDGE_TRIES: usize = 8;
/// The interior's side, rim to rim, and a wall's run along the loop round it: the side less the corner the next wall's
/// run starts with (m).
const INSIDE_M: f64 = (BLOCK_CELLS - 2) as f64 * CELL_M;
const RUN_M: f64 = INSIDE_M - LEDGE_DEEP_M;
const LOOP_M: f64 = 4.0 * RUN_M;
/// The walls in the order the loop goes round them, clockwise from the north-west corner.
const ROUND: [Side; 4] = [Side::North, Side::East, Side::South, Side::West];

/// How a space is passed.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SpaceKind {
    Chasm,
    Descent,
    Shaft,
    Crossing,
}

/// A space as planned before its block is laid: its block, its kind, and the storeys its doorway in and its doorway out
/// open on.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) struct SpacePlan {
    pub block: usize,
    pub kind: SpaceKind,
    pub entry: usize,
    pub exit: usize,
}

/// A space as laid: its block, its kind, its landings (the rim cells its doorways open onto, the one a body comes in at
/// and the one it leaves by), its floor room, its ledges in the order a body takes them from the entry, each a box
/// (min x, min y, max x, max y, bottom, top), its sights (`sights.rs`), a Crossing's way of opening, and a Chasm's
/// moving platform (`platform.rs`).
#[derive(Clone, Debug, PartialEq)]
pub struct Space {
    pub block: usize,
    pub kind: SpaceKind,
    pub entry: usize,
    pub exit: usize,
    pub floor: usize,
    pub ledges: Vec<[f64; 6]>,
    pub sights: crate::Sights,
    pub crossing: Option<crate::Crossing>,
    pub platform: Option<crate::Platform>,
}

/// The spaces of a dungeon of `counts` storeys a block, none deeper than `most`: none on a linear way or in one too
/// shallow; else the block before the last, and in a dungeon of five blocks the one after the way in's as well, so
/// none stands beside another. Each is as deep as the dungeon,
/// SPACE_STOREYS_LEAST storeys at least, its kind drawn on its own lane, a Shaft never after the way in's block, which
/// is too shallow to climb from; the block it leaves a Descent by or enters a Shaft from is as deep, and the last block
/// as deep as the deepest.
pub(crate) fn plan_spaces(seed: u32, counts: &mut [usize], most: usize, linear: bool) -> Vec<SpacePlan> {
    if linear || most < SPACE_STOREYS_LEAST {
        return Vec::new();
    }
    let mut plans = Vec::new();
    let deep = counts.iter().copied().max().unwrap_or(1).max(SPACE_STOREYS_LEAST);
    let bottom = deep - 1;
    let blocks = counts.len();
    let at: &[usize] = match blocks {
        0..=2 => &[],
        5 => &[1, 3],
        _ => &[blocks - 2],
    };
    for &block in at {
        counts[block] = deep;
        let kinds: &[SpaceKind] = if block > 1 {
            &[SpaceKind::Chasm, SpaceKind::Descent, SpaceKind::Shaft]
        } else {
            &[SpaceKind::Chasm, SpaceKind::Descent]
        };
        // A Crossing is drawn after the others, as often as each, so a space that is none keeps its kind and every
        // dungeon without one is laid as it was before them.
        let mut lane = Lane::named(&format!("space:{seed}:{block}"));
        let drawn = kinds[lane.below(kinds.len())];
        let kind = if lane.chance(1.0 / (kinds.len() + 1) as f64) { SpaceKind::Crossing } else { drawn };
        let (entry, exit) = match kind {
            SpaceKind::Chasm | SpaceKind::Crossing => (0, 0),
            SpaceKind::Descent => (0, bottom),
            SpaceKind::Shaft => (bottom, 0),
        };
        match kind {
            SpaceKind::Descent => counts[block + 1] = deep,
            SpaceKind::Shaft => counts[block - 1] = deep,
            SpaceKind::Chasm | SpaceKind::Crossing => {}
        }
        plans.push(SpacePlan { block, kind, entry, exit });
    }
    if let Some(last) = counts.last_mut().filter(|_| !plans.is_empty()) {
        *last = deep;
    }
    plans
}

/// The plan of a space's block: its storeys' doorways alone, no flight, no great room, no warren.
pub(crate) fn space_plan(openings: Vec<Vec<Opening>>) -> BlockPlan {
    let storeys = openings.into_iter().map(|openings| StoreyPlan { openings, ..StoreyPlan::default() }).collect();
    BlockPlan { storeys, flights: Vec::new() }
}

/// One storey of a space's block as laid: inside the rim, the floor room on the bottom storey and open air over it on
/// every other, up to the storey over or, on the top, SPACE_ROOF_M; the rim rock but its doorways' landings.
pub(crate) fn space_layout(plan: &StoreyPlan, storey: usize, bottom: usize) -> BlockLayout {
    let (mut cells, mut ceilings) = (vec![Cell::Rock; AREA], vec![0.0; AREA]);
    let floor = storey == bottom;
    let air = if storey == 0 { SPACE_ROOF_M } else { STOREY_M };
    for y in 1..BLOCK_CELLS - 1 {
        for x in 1..BLOCK_CELLS - 1 {
            let at = y * BLOCK_CELLS + x;
            (cells[at], ceilings[at]) = if floor { (Cell::Room(0), STOREY_M) } else { (Cell::Void, air) };
        }
    }
    for &opening in &plan.openings {
        let (x, y) = opening_cell(opening);
        (cells[y * BLOCK_CELLS + x], ceilings[y * BLOCK_CELLS + x]) = (Cell::Corridor, CORRIDOR_HEIGHT_M);
    }
    let inside = BLOCK_CELLS - 2;
    let rooms: Vec<BlockRoom> = if floor {
        let shape = Shape::Rectangle;
        vec![BlockRoom { x: 1, y: 1, width: inside, depth: inside, height: STOREY_M, shape, stones: Vec::new() }]
    } else {
        Vec::new()
    };
    BlockLayout {
        cells,
        ceilings,
        blocked: vec![false; AREA],
        order: (0..rooms.len()).collect(),
        rooms,
        openings: plan.openings.clone(),
        nodes: Vec::new(),
        warren: false,
        extra_nodes: Vec::new(),
    }
}

/// A number drawn evenly between two.
fn between(lane: &mut Lane, (low, high): (f64, f64)) -> f64 {
    low + lane.draw() * (high - low)
}

/// A wall ledge's rectangle (west, north, east, south) in its block's metres, from `from` to `to` along the loop round
/// the walls, both on one wall's run.
fn on_wall(from: f64, to: f64) -> [f64; 4] {
    // The wall is its middle's, so an end a hair over a corner, as sums of metres leave it, stays on it.
    let start = from.rem_euclid(LOOP_M);
    let middle = (start + (to - from) / 2.0).rem_euclid(LOOP_M);
    let wall = ((middle / RUN_M).floor() as usize).min(3);
    let at = (middle - (to - from) / 2.0 - wall as f64 * RUN_M).clamp(0.0, RUN_M);
    let (a, b) = (at, (at + (to - from)).min(RUN_M));
    let (near, far) = (CELL_M, CELL_M + INSIDE_M);
    match ROUND[wall] {
        Side::North => [near + a, near, near + b, near + LEDGE_DEEP_M],
        Side::East => [far - LEDGE_DEEP_M, near + a, far, near + b],
        Side::South => [far - b, far - LEDGE_DEEP_M, far - a, far],
        Side::West => [near, far - b, near + LEDGE_DEEP_M, far - a],
    }
}

/// Where the porch before a doorway's landing starts on the loop: the cell inside it, a cell long.
fn porch_at(opening: Opening) -> f64 {
    let (x, y) = opening_cell(opening);
    let last = (BLOCK_CELLS - 2) as f64;
    let wall = ROUND.iter().position(|&side| side == opening.side).unwrap_or(0) as f64;
    let along = match opening.side {
        Side::North => x as f64 - 1.0,
        Side::East => y as f64 - 1.0,
        Side::South => last - x as f64,
        Side::West => last - y as f64,
    };
    wall * RUN_M + along * CELL_M
}

/// A ledge on the loop before it is a box: from, to, and its top.
type Run = (f64, f64, f64);

/// The wall ledges of a way down from a doorway's landing whose porch starts at `porch` on the loop, `top` its floor,
/// to `floor` (m), going round the walls clockwise: the porch, then each ledge on from the one before, a drop where
/// they meet and a leap over a gap, a wall's run ended by a drop onto the next wall's first, down to the lowest within
/// LOWEST_M of the floor. None where the way comes round to the porch again.
fn spiral(lane: &mut Lane, porch: f64, top: f64, floor: f64) -> Option<Vec<Run>> {
    let mut runs: Vec<Run> = vec![(porch, porch + CELL_M, top)];
    let mut height = top;
    while height - floor > LOWEST_M.1 {
        let cur = runs[runs.len() - 1].1;
        let wall = ((cur + 1e-6) / RUN_M).floor();
        let end = (wall + 1.0) * RUN_M;
        let at_corner = cur - wall * RUN_M < 1e-6;
        let leap = lane.chance(LEAP_SHARE) && !at_corner;
        let gap = if leap { between(lane, LEAP_M) } else { 0.0 };
        let length = between(lane, LEDGE_LONG_M);
        let shift = if leap { between(lane, (-LEAP_RISE_M, LEAP_RISE_M)) } else { -between(lane, DROP_M) };
        let (from, mut to) = (cur + gap, cur + gap + length);
        if end - to < LEDGE_SHORTEST_M {
            if end - from < LEDGE_SHORTEST_M {
                // No room for it on this wall: the ledge before reaches the corner, and the way turns there.
                let last = runs.len() - 1;
                runs[last].1 = end;
                continue;
            }
            to = end;
        }
        if to > porch + LOOP_M - CELL_M {
            return None;
        }
        height = (height + shift).clamp(floor + LOWEST_M.0, top);
        runs.push((from, to, height));
    }
    Some(runs)
}

/// The boxes of wall ledges (block metres), each down to under the top of a lower one it meets, so its face is climbed
/// from there; the lowest down to the floor, so it is climbed from the floor.
fn walled(runs: &[Run], floor: f64) -> Vec<[f64; 6]> {
    runs.iter()
        .enumerate()
        .map(|(at, &(from, to, top))| {
            let [west, north, east, south] = on_wall(from, to);
            let lower = runs.get(at + 1).filter(|next| meets(next, from, to) && next.2 < top).map(|next| next.2);
            let bottom = match lower {
                _ if at + 1 == runs.len() => floor,
                Some(lower) => (top - LEDGE_THICK_M).min(lower - LEDGE_THICK_M),
                None => top - LEDGE_THICK_M,
            };
            [west, north, east, south, bottom, top]
        })
        .collect()
}

/// Whether a run meets a stretch of the loop at either end, going round either way.
fn meets(run: &Run, from: f64, to: f64) -> bool {
    let near = |a: f64, b: f64| {
        let apart = (a - b).rem_euclid(LOOP_M);
        !(1e-6..=LOOP_M - 1e-6).contains(&apart)
    };
    near(run.0, to) || near(run.1, from)
}

/// A porch's square before a doorway's landing (block metres), its top the landing's floor.
pub(crate) fn porch_box(opening: Opening, top: f64) -> [f64; 6] {
    let at = porch_at(opening);
    let [west, north, east, south] = on_wall(at, at + CELL_M);
    [west, north, east, south, top - LEDGE_THICK_M, top]
}

/// The middle of a box on the plane.
pub(crate) fn middle(ledge: &[f64; 6]) -> [f64; 2] {
    [(ledge[0] + ledge[2]) / 2.0, (ledge[1] + ledge[3]) / 2.0]
}

/// The stepping stones of a Chasm between two porches (block metres) at `top`, by way of `turns`, a stone standing at
/// each: on each leg as many stones as leave gaps nearest STONE_GAP_M, sized so each gap along the way the leg runs
/// most is that, each straying across that way and standing over or under the porches a little.
fn stones(lane: &mut Lane, from: &[f64; 6], to: &[f64; 6], top: f64, turns: &[[f64; 2]]) -> Vec<[f64; 6]> {
    let mut points = vec![(middle(from), (from[2] - from[0]) / 2.0)];
    points.extend(turns.iter().map(|&turn| (turn, between(lane, STONE_M) / 2.0)));
    points.push((middle(to), (to[2] - to[0]) / 2.0));
    let mut stones = Vec::new();
    for (leg, ends) in points.windows(2).enumerate() {
        let ([x0, y0], first) = ends[0];
        let ([x1, y1], last) = ends[1];
        let length = ((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)).sqrt();
        let (dx, dy) = ((x1 - x0) / length, (y1 - y0) / length);
        let square = dx.abs().max(dy.abs());
        let mut halves: Vec<f64> = (0..24).map(|_| between(lane, STONE_M) / 2.0).collect();
        // Along the way the leg runs most, from the first's edge to the last's.
        let span = length * square - first - last;
        let gaps =
            |count: usize, halves: &[f64]| (span - 2.0 * halves[..count].iter().sum::<f64>()) / (count + 1) as f64;
        let near = |count: usize| (gaps(count, &halves) - STONE_GAP_M).abs();
        let count = (0..halves.len()).min_by(|&a, &b| near(a).total_cmp(&near(b))).unwrap_or(0);
        if count > 0 {
            let scale = (span - (count + 1) as f64 * STONE_GAP_M) / (2.0 * halves[..count].iter().sum::<f64>());
            for half in &mut halves[..count] {
                *half = (*half * scale).clamp(STONE_SIZED_M.0 / 2.0, STONE_SIZED_M.1 / 2.0);
            }
        }
        let gap = gaps(count, &halves);
        let mut along = first;
        for &half in &halves[..count] {
            along += gap + half;
            // Off the line across the way it runs most, so the gap along that way holds.
            let stray = between(lane, (-STONE_STRAY_M, STONE_STRAY_M));
            let (stray_x, stray_y) = if dx.abs() >= dy.abs() { (0.0, stray) } else { (stray, 0.0) };
            let (x, y) = (x0 + dx * along / square + stray_x, y0 + dy * along / square + stray_y);
            let rise = between(lane, (-STONE_RISE_M, STONE_RISE_M));
            stones.push([x - half, y - half, x + half, y + half, top + rise - LEDGE_THICK_M, top + rise]);
            along += half;
        }
        if leg + 2 < points.len() {
            let ([x, y], half) = ends[1];
            stones.push([x - half, y - half, x + half, y + half, top - LEDGE_THICK_M, top]);
        }
    }
    stones
}

impl Dungeon {
    /// A planned space as laid in its block: its landings, its floor room (the one room of its bottom storey, `rooms`
    /// those of its storeys), and its ledges drawn on its own lane, the way round the walls tried each way and drawn
    /// again till no ledge that comes down to near the floor stands before its doorway there.
    pub(crate) fn lay_space(
        &self,
        seed: u32,
        planned: &SpacePlan,
        plan: &BlockPlan,
        rooms: &[core::ops::Range<usize>],
    ) -> Space {
        let square = self.squares[planned.block];
        let toward = |other: usize| {
            let there = self.squares[other];
            SIDES.into_iter().find(|side| {
                let (dx, dy) = side.step();
                (square.0.wrapping_add_signed(dx), square.1.wrapping_add_signed(dy)) == there
            })
        };
        let opening = |storey: usize, other: usize| {
            let side = toward(other)?;
            plan.storeys[storey].openings.iter().copied().find(|opening| opening.side == side)
        };
        let bottom = plan.storeys.len() - 1;
        let floor_room = rooms.get(bottom).map_or(0, |range| range.start);
        let (Some(entry), Some(exit)) =
            (opening(planned.entry, planned.block - 1), opening(planned.exit, planned.block + 1))
        else {
            // Never so: a space's doorways open where it was planned.
            let none = usize::MAX;
            return Space {
                block: planned.block,
                kind: planned.kind,
                entry: none,
                exit: none,
                floor: floor_room,
                ledges: Vec::new(),
                sights: crate::Sights::default(),
                crossing: None,
                platform: None,
            };
        };
        let landing = |storey: usize, opening: Opening| {
            let (x, y) = opening_cell(opening);
            self.cell_of(square, storey, x, y)
        };
        let (top, floor) = (storey_floor(0), storey_floor(bottom));
        let mut lane = Lane::named(&format!("ledges:{seed}:{}", planned.block));
        let (mut crossing, mut platform) = (None, None);
        let ledges = match planned.kind {
            SpaceKind::Chasm => {
                let (from, to) = (porch_box(entry, top), porch_box(exit, top));
                let turns = crate::crossing::crossing_turns(
                    entry.side,
                    exit.side,
                    middle(&from),
                    middle(&to),
                    STONE_OFF_LINE_M,
                );
                let mut ledges = vec![from];
                ledges.extend(stones(&mut lane, &from, &to, top, &turns));
                ledges.push(to);
                platform = crate::platform::lay_platform(seed, planned.block, &mut ledges, &turns, top);
                ledges
            }
            SpaceKind::Crossing => {
                let (ledges, laid) = crate::crossing::lay_crossing(seed, planned.block, (entry, exit), top, floor);
                crossing = Some(laid);
                ledges
            }
            SpaceKind::Descent | SpaceKind::Shaft => {
                let (upper, door) = if planned.kind == SpaceKind::Descent { (entry, exit) } else { (exit, entry) };
                let (x, y) = opening_cell(door);
                let (dx, dy) = door.side.opposite().step();
                let (inner_x, inner_y) =
                    (x.wrapping_add_signed(dx) as f64 * CELL_M, y.wrapping_add_signed(dy) as f64 * CELL_M);
                // What a ledge that comes down near the floor may not stand in: the cell inside the floor's doorway.
                let clear = |ledge: &[f64; 6]| {
                    ledge[4] > floor + crate::LINTEL_M
                        || ledge[2] <= inner_x
                        || ledge[0] >= inner_x + CELL_M
                        || ledge[3] <= inner_y
                        || ledge[1] >= inner_y + CELL_M
                };
                let porch = porch_at(upper);
                let mut kept = Vec::new();
                'tries: for _ in 0..LEDGE_TRIES {
                    let clockwise = lane.chance(0.5);
                    for way in [clockwise, !clockwise] {
                        let start = if way { porch } else { LOOP_M - porch - CELL_M };
                        let Some(mut runs) = spiral(&mut lane, start, top, floor) else { continue };
                        if !way {
                            runs =
                                runs.iter().map(|&(from, to, height)| (LOOP_M - to, LOOP_M - from, height)).collect();
                        }
                        let mut boxes = walled(&runs, floor);
                        let fits = boxes.iter().all(clear);
                        if planned.kind == SpaceKind::Shaft {
                            boxes.reverse();
                        }
                        kept = boxes;
                        if fits {
                            break 'tries;
                        }
                    }
                }
                kept
            }
        };
        let (west, north) = (square.0 as f64 * BLOCK_M, square.1 as f64 * BLOCK_M);
        let ledges = ledges
            .into_iter()
            .map(|[min_x, min_y, max_x, max_y, bottom, top]| {
                [west + min_x, north + min_y, west + max_x, north + max_y, bottom, top]
            })
            .collect();
        Space {
            block: planned.block,
            kind: planned.kind,
            entry: landing(planned.entry, entry),
            exit: landing(planned.exit, exit),
            floor: floor_room,
            ledges,
            sights: crate::Sights::default(),
            crossing: crossing.map(|crossing| crossing.moved(west, north)),
            platform: platform.map(|platform| platform.moved(west, north)),
        }
    }

    /// Whether a room is a space's floor room.
    #[must_use]
    pub fn in_space(&self, room: usize) -> bool {
        self.spaces.iter().any(|space| space.floor == room)
    }

    /// The landing a space's crossing joins a cell to, for its walk: the other of its two landings.
    pub(crate) fn crossed(&self, cell: usize) -> Option<usize> {
        self.spaces.iter().find_map(|space| {
            if space.entry == cell {
                Some(space.exit)
            } else if space.exit == cell {
                Some(space.entry)
            } else {
                None
            }
        })
    }
}
