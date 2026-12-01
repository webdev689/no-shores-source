//! A block of the town library, laid in World 2.0's stages at a block's scale: its lanes (D), running from the
//! middle of one edge to the middle of the other, bending as they go, so a lane meets its neighbour's at the edge;
//! its plots along both sides of each lane (E), each its building's ground and set back from the lane; a building of
//! our own on each plot, its door to the lane (F); and its yard (G): a market's square and stalls, a farm's fenced
//! fields, a graveyard's rows, a clearing, a ruin's rubble, a keep's yard, a cave's mouth.

use crate::families::{Family, Kind, Lanes, Scale, Yard};
use crate::ground::Whole;
use crate::plans::{self, Look, Plan, Rear, Shape};
use crate::{BLOCK_M, Block, Draws, TILE_M, TILES, hundredth};
use std::collections::BTreeMap;
use std::f64::consts::PI;

/// A forged prop's footprint in its own frame (x right, z forward), metres, and its lowest point (y).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Footprint {
    pub x: [f64; 2],
    pub z: [f64; 2],
    pub low: f64,
}

/// The forged props' footprints, by model id.
pub type Props = BTreeMap<u32, Footprint>;

const MIDDLE: f64 = BLOCK_M / 2.0;
/// How far inside the block's edges a plot or a prop keeps.
const INSET_M: f64 = 1.2;
/// The gap between neighbouring plots along a lane, least and most.
const PLOT_GAP_M: [f64; 2] = [1.2, 4.0];
/// How far a plot keeps from any lane's edge, and how far a prop keeps.
const LANE_CLEAR_M: f64 = 0.4;
/// How far a main lane bends from the middle at most.
const BEND_M: f64 = 9.0;
/// How far round a lane's edge the ground is trodden to dirt, and a clearing's reach from the middle.
const TRODDEN_M: f64 = 2.0;
const CLEARING_M: f64 = 15.0;
/// How high each entrance stands its origin over the ground (`room::entrances::MODELS`' lifts): the mounds and the
/// cave mouths the dungeons are entered by.
pub const MOUTHS: [(u32, f64); 4] = [(43601, 0.775), (43602, 0.475), (43603, 1.2), (43604, 1.225)];

/// A rectangle of the block, x east and y south, metres.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Rect {
    x0: f64,
    y0: f64,
    x1: f64,
    y1: f64,
}

impl Rect {
    fn overlaps(&self, other: &Self, gap: f64) -> bool {
        self.x0 < other.x1 + gap && other.x0 < self.x1 + gap && self.y0 < other.y1 + gap && other.y0 < self.y1 + gap
    }

    fn inside(&self) -> bool {
        self.x0 >= INSET_M && self.y0 >= INSET_M && self.x1 <= BLOCK_M - INSET_M && self.y1 <= BLOCK_M - INSET_M
    }

    fn holds(&self, x: f64, y: f64) -> bool {
        x >= self.x0 && x <= self.x1 && y >= self.y0 && y <= self.y1
    }

    fn middle(&self) -> [f64; 2] {
        [(self.x0 + self.x1) / 2.0, (self.y0 + self.y1) / 2.0]
    }
}

/// A lane: running east-west (`horizontal`, its middle's y a function of x) or north-south, its half-width, the
/// stretch of its run it covers, and how far it bends at the block's middle; it meets the edges at their middles.
#[derive(Debug, Clone, Copy, PartialEq)]
struct Lane {
    horizontal: bool,
    half: f64,
    from: f64,
    to: f64,
    bend: f64,
}

impl Lane {
    /// Its middle across its run, at a point along it.
    fn across(&self, along: f64) -> f64 {
        MIDDLE + self.bend * libm::sin(PI * along / BLOCK_M)
    }

    fn parts(&self, x: f64, y: f64) -> (f64, f64) {
        if self.horizontal { (x, y) } else { (y, x) }
    }

    /// Whether a point lies within `extra` of the lane.
    fn holds(&self, x: f64, y: f64, extra: f64) -> bool {
        let (along, across) = self.parts(x, y);
        along >= self.from - extra
            && along <= self.to + extra
            && (across - self.across(along)).abs() <= self.half + extra
    }

    /// Whether a rectangle comes within `extra` of the lane.
    fn touches(&self, rect: &Rect, extra: f64) -> bool {
        let (along, across) = if self.horizontal {
            ([rect.x0, rect.x1], [rect.y0, rect.y1])
        } else {
            ([rect.y0, rect.y1], [rect.x0, rect.x1])
        };
        let (first, last) = (along[0].max(self.from - extra), along[1].min(self.to + extra));
        if first > last {
            return false;
        }
        let steps = libm::ceil((last - first) / 0.8).max(1.0) as u32;
        (0..=steps).any(|step| {
            let middle = self.across(first + (last - first) * f64::from(step) / f64::from(steps));
            middle + self.half + extra > across[0] && middle - self.half - extra < across[1]
        })
    }

    /// The lane's edge nearest a side (-1 north or west, +1 south or east) over a stretch of its run.
    fn edge(&self, side: f64, along: [f64; 2]) -> f64 {
        let steps = 8;
        (0..=steps)
            .map(|step| {
                self.across(along[0] + (along[1] - along[0]) * f64::from(step) / f64::from(steps)) + side * self.half
            })
            .fold(if side < 0.0 { f64::MAX } else { f64::MIN }, |best, edge| {
                if side < 0.0 { best.min(edge) } else { best.max(edge) }
            })
    }
}

/// The block's lanes: a main lane through (bent, unless a market's square stands across it), side lanes from it to
/// the other two edges for a crossed family, or a path from one edge to the middle.
fn lanes(family: &Family, variant: u32, draws: &mut Draws) -> Vec<Lane> {
    let horizontal = variant.is_multiple_of(2);
    let ([main, side], _, _) = family.scale.lanes();
    let straight = family.yard == Yard::Market;
    let bend = if straight { 0.0 } else { draws.between(-BEND_M, BEND_M) };
    match family.lanes {
        Lanes::Path => {
            let toward_far = draws.chance(0.5);
            // a path to a clearing, a keep's yard or a mouth stops at its edge
            let short =
                if matches!(family.yard, Yard::Clearing | Yard::Keep | Yard::Mouth) { CLEARING_M - 2.0 } else { 0.0 };
            let (from, to) = if toward_far { (MIDDLE + short, BLOCK_M) } else { (0.0, MIDDLE - short) };
            vec![Lane { horizontal, half: main / 2.0, from, to, bend: 0.0 }]
        }
        Lanes::Through => vec![Lane { horizontal, half: main / 2.0, from: 0.0, to: BLOCK_M, bend }],
        Lanes::Crossed => {
            let through = Lane { horizontal, half: main / 2.0, from: 0.0, to: BLOCK_M, bend };
            // where the main lane crosses the block's middle, the side lanes meet it
            let meets = through.across(MIDDLE);
            let roll = draws.draw();
            let mut all = vec![through];
            if roll < 0.75 {
                all.push(Lane { horizontal: !horizontal, half: side / 2.0, from: 0.0, to: meets, bend: 0.0 });
            }
            if roll >= 0.25 {
                all.push(Lane { horizontal: !horizontal, half: side / 2.0, from: meets, to: BLOCK_M, bend: 0.0 });
            }
            all
        }
    }
}

/// What the yard keeps for itself, before any plot: a market's square, a farm's fields, a graveyard's rows, a
/// clearing round the middle. Each is laid on whole tiles where it is ground of its own.
fn reserved(family: &Family, lanes: &[Lane]) -> Option<Rect> {
    let tiles = |first: usize, last: usize, top: usize, bottom: usize| Rect {
        x0: first as f64 * TILE_M,
        y0: top as f64 * TILE_M,
        x1: last as f64 * TILE_M,
        y1: bottom as f64 * TILE_M,
    };
    let lane = lanes.first()?;
    // the half of the block across the path from where it runs
    let far_half = |horizontal: bool| if horizontal { tiles(2, 14, 9, 15) } else { tiles(9, 15, 2, 14) };
    match family.yard {
        Yard::Market => Some(tiles(5, 11, 5, 11)),
        Yard::Fields | Yard::Graves => Some(far_half(lane.horizontal)),
        Yard::Clearing | Yard::Keep | Yard::Mouth => Some(Rect {
            x0: MIDDLE - CLEARING_M,
            y0: MIDDLE - CLEARING_M,
            x1: MIDDLE + CLEARING_M,
            y1: MIDDLE + CLEARING_M,
        }),
        Yard::Gardens | Yard::Rubble => None,
    }
}

/// A prop's ground in the block, standing at `at` and turned `yaw` degrees (a quarter turn's multiple).
fn prop_rect(foot: &Footprint, at: [f64; 2], yaw: u32) -> Rect {
    let ([x0, x1], [z0, z1]) = (foot.x, foot.z);
    let (xs, ys) = match yaw % 360 {
        90 => ([z0, z1], [x0, x1]),
        180 => ([-x1, -x0], [z0, z1]),
        270 => ([-z1, -z0], [-x1, -x0]),
        _ => ([x0, x1], [-z1, -z0]),
    };
    Rect { x0: at[0] + xs[0], y0: at[1] + ys[0], x1: at[0] + xs[1], y1: at[1] + ys[1] }
}

/// What a block is laid on so far: its lanes, its plots, its props' ground and what its yard keeps.
struct Ground {
    lanes: Vec<Lane>,
    plots: Vec<Rect>,
    props: Vec<Rect>,
    kept: Option<Rect>,
}

impl Ground {
    fn free(&self, rect: &Rect, keep_out_of_kept: bool) -> bool {
        rect.inside()
            && !self.lanes.iter().any(|lane| lane.touches(rect, LANE_CLEAR_M))
            && !self.plots.iter().any(|plot| plot.overlaps(rect, 0.6))
            && !self.props.iter().any(|prop| prop.overlaps(rect, 0.3))
            && !(keep_out_of_kept && self.kept.is_some_and(|kept| kept.overlaps(rect, 0.0)))
    }
}

/// A block laid: its rows and its buildings' plans by model id.
#[derive(Debug, Clone, PartialEq)]
pub struct Laid {
    pub block: Block,
    pub plans: Vec<(u32, Plan)>,
}

/// One building to stand: its kind and its plot, and which way its door faces.
struct Standing {
    kind: Kind,
    plot: Rect,
    yaw: u32,
}

/// A plot for a kind on one side of a lane, from `along` on: the first free stretch, and where the next may start.
fn plot_on(
    family: &Family,
    ground: &Ground,
    (lane, side): (Lane, f64),
    kind: Kind,
    mut along: f64,
    draws: &mut Draws,
) -> Option<(Standing, f64)> {
    let (_, setback, _) = family.scale.lanes();
    let size = kind.size();
    while along < lane.to - 4.0 {
        let (wide, deep) = (draws.between(size.width[0], size.width[1]), draws.between(size.depth[0], size.depth[1]));
        let stretch = [along, along + wide];
        let front = lane.edge(side, stretch) + side * setback;
        let across = if side < 0.0 { [front - deep, front] } else { [front, front + deep] };
        let plot = if lane.horizontal {
            Rect { x0: stretch[0], y0: across[0], x1: stretch[1], y1: across[1] }
        } else {
            Rect { x0: across[0], y0: stretch[0], x1: across[1], y1: stretch[1] }
        };
        if stretch[1] <= lane.to && ground.free(&plot, true) {
            // the door faces the lane: south for a plot north of an east-west lane, and so on
            let yaw = match (lane.horizontal, side < 0.0) {
                (true, true) => 0,
                (true, false) => 180,
                (false, true) => 270,
                (false, false) => 90,
            };
            let next = stretch[1] + draws.between(PLOT_GAP_M[0], PLOT_GAP_M[1]);
            return Some((Standing { kind, plot, yaw }, next));
        }
        along += 1.6;
    }
    None
}

/// Plots along the lanes' sides: each named kind on the first side that holds it, then the houses a side at a time
/// in turn, so both sides of every lane are built along. A kind no side holds stands nowhere.
fn plots(family: &Family, ground: &mut Ground, queue: &[Kind], draws: &mut Draws) -> Vec<Standing> {
    let mut sides: Vec<(usize, f64)> = (0..ground.lanes.len()).flat_map(|lane| [(lane, -1.0), (lane, 1.0)]).collect();
    // the sides are taken in a drawn order, so the first kinds do not always stand in the same place
    for at in (1..sides.len()).rev() {
        sides.swap(at, (draws.draw() * (at + 1) as f64) as usize);
    }
    let start = |ground: &Ground, number: usize, draws: &mut Draws| ground.lanes[number].from + draws.between(1.0, 5.0);
    let mut stood = Vec::new();
    let (named, houses): (Vec<Kind>, Vec<Kind>) = queue.iter().partition(|kind| **kind != Kind::House);
    for kind in named {
        for &(number, side) in &sides {
            let along = start(ground, number, draws);
            if let Some((standing, _)) = plot_on(family, ground, (ground.lanes[number], side), kind, along, draws) {
                ground.plots.push(standing.plot);
                stood.push(standing);
                break;
            }
        }
    }
    let mut cursors: Vec<Option<f64>> = sides.iter().map(|&(number, _)| Some(start(ground, number, draws))).collect();
    let mut left = houses.len();
    while left > 0 && cursors.iter().any(Option::is_some) {
        for (cursor, &(number, side)) in cursors.iter_mut().zip(&sides) {
            let Some(along) = *cursor else { continue };
            if left == 0 {
                break;
            }
            match plot_on(family, ground, (ground.lanes[number], side), Kind::House, along, draws) {
                Some((standing, next)) => {
                    ground.plots.push(standing.plot);
                    stood.push(standing);
                    *cursor = Some(next);
                    left -= 1;
                }
                None => *cursor = None,
            }
        }
    }
    stood
}

/// The kinds standing round a clearing's middle: the first at the middle, the rest about it, doors inward.
fn round_the_middle(ground: &mut Ground, queue: &[Kind], draws: &mut Draws) -> Vec<Standing> {
    let mut stood = Vec::new();
    for (number, &kind) in queue.iter().enumerate() {
        let size = kind.size();
        let (wide, deep) = (size.width[1], size.depth[1]);
        for attempt in 0..24 {
            let (at, yaw): ([f64; 2], u32) = if number == 0 && attempt == 0 {
                ([MIDDLE, MIDDLE], 180)
            } else {
                let turn = (draws.draw() * 4.0) as u32 % 4;
                let reach = CLEARING_M + 4.0 + draws.between(0.0, 10.0);
                let way = [[0.0, -1.0], [1.0, 0.0], [0.0, 1.0], [-1.0, 0.0]][turn as usize];
                ([MIDDLE + way[0] * reach, MIDDLE + way[1] * reach], [180, 270, 0, 90][turn as usize])
            };
            let (x, y) = if yaw.is_multiple_of(180) { (wide, deep) } else { (deep, wide) };
            let plot = Rect { x0: at[0] - x / 2.0, y0: at[1] - y / 2.0, x1: at[0] + x / 2.0, y1: at[1] + y / 2.0 };
            if ground.free(&plot, number != 0) {
                ground.plots.push(plot);
                stood.push(Standing { kind, plot, yaw });
                break;
            }
        }
    }
    stood
}

/// A building's shape on its plot, drawn from its kind and the block's scale and look.
fn shape(kind: Kind, standing: &Standing, scale: Scale, look: Look, draws: &mut Draws) -> Shape {
    let size = kind.size();
    let (_, _, most) = scale.lanes();
    let storeys_top = if kind == Kind::House { size.storeys[1].min(most) } else { size.storeys[1] };
    let storeys = draws.whole(u32::from(size.storeys[0]), u32::from(storeys_top.max(size.storeys[0]))) as u8;
    let plot = standing.plot;
    let (x, y) = (plot.x1 - plot.x0, plot.y1 - plot.y0);
    let (width, depth) = if standing.yaw.is_multiple_of(180) { (x, y) } else { (y, x) };
    let flat = scale == Scale::Town && kind == Kind::House && draws.chance(0.15);
    let pitch = if flat { 0.0 } else { draws.between(size.pitch[0], size.pitch[1]) };
    let (balcony_share, ledge_share) = match scale {
        Scale::Town => (0.35, 0.5),
        Scale::Village => (0.2, 0.3),
        Scale::Wild => (0.0, 0.2),
    };
    let balcony = draws.chance(balcony_share);
    let ledge = kind == Kind::Tower || draws.chance(ledge_share);
    let rear = (depth >= 11.2 && draws.chance(0.35)).then(|| Rear {
        depth: draws.between(0.35, 0.5),
        width: draws.between(0.4, 0.6),
        left: draws.chance(0.5),
    });
    Shape { width, depth, storeys, pitch, lofty: size.lofty, balcony, ledge, rear, look }
}

/// Lays a forged prop where its ground is free, turned a quarter turn at a time; whether it stood.
fn place_prop(
    rows: &mut Vec<[f64; 6]>,
    ground: &mut Ground,
    props: &Props,
    (model, at, yaw): (u32, [f64; 2], u32),
    in_kept: bool,
) -> bool {
    let Some(foot) = props.get(&model) else { return false };
    let rect = prop_rect(foot, at, yaw);
    let within_kept = ground.kept.is_some_and(|kept| kept.holds(at[0], at[1]));
    if !ground.free(&rect, !in_kept) || (in_kept && !within_kept) {
        return false;
    }
    ground.props.push(rect);
    rows.push([f64::from(model), hundredth(at[0]), hundredth(at[1]), hundredth(-foot.low), f64::from(yaw), 1.0]);
    true
}

/// The yard's props: a market's stalls in rows on its square, a farm's fences round its fields, a graveyard's rows,
/// rubble in clusters, a clearing's ring, a keep's and a mouth's.
fn yard(family: &Family, variant: u32, ground: &mut Ground, props: &Props, draws: &mut Draws) -> Vec<[f64; 6]> {
    let mut rows = Vec::new();
    let pick = |draws: &mut Draws, from: &[u32]| from[(draws.draw() * from.len() as f64) as usize % from.len()];
    let kept = ground.kept;
    match (family.yard, kept) {
        (Yard::Market, Some(square)) => {
            let mut y = square.y0 + 4.0;
            while y < square.y1 - 3.0 {
                let mut x = square.x0 + 4.0;
                while x < square.x1 - 3.0 {
                    let model = pick(draws, family.props);
                    let yaw = if draws.chance(0.5) { 0 } else { 90 };
                    place_prop(&mut rows, ground, props, (model, [x, y], yaw), true);
                    x += draws.between(5.0, 7.0);
                }
                y += draws.between(6.0, 8.0);
            }
        }
        (Yard::Fields, Some(field)) => {
            let fence = family.props[0];
            let length = props.get(&fence).map_or(3.2, |foot| foot.z[1] - foot.z[0]);
            let mut x = field.x0 + length / 2.0;
            while x < field.x1 - length / 2.0 {
                for y in [field.y0 - 0.6, field.y1 + 0.6] {
                    place_prop(&mut rows, ground, props, (fence, [x, y], 90), false);
                }
                x += length;
            }
        }
        (Yard::Graves, Some(yard)) => {
            let mut y = yard.y0 + 2.5;
            while y < yard.y1 - 2.0 {
                let mut x = yard.x0 + 2.5;
                while x < yard.x1 - 2.0 {
                    if draws.chance(0.8) {
                        let model = pick(draws, family.props);
                        place_prop(&mut rows, ground, props, (model, [x, y], 0), true);
                    }
                    x += draws.between(3.2, 4.4);
                }
                y += draws.between(4.0, 5.2);
            }
        }
        (Yard::Mouth, Some(_)) => {
            let (model, _) = MOUTHS[variant as usize % MOUTHS.len()];
            let yaw = [0, 90, 180, 270][(draws.draw() * 4.0) as usize % 4];
            if let Some(foot) = props.get(&model) {
                let rect = prop_rect(foot, [MIDDLE, MIDDLE], yaw);
                ground.props.push(rect);
                let lift = MOUTHS.iter().find(|(id, _)| *id == model).map_or(0.0, |&(_, lift)| lift);
                rows.push([f64::from(model), MIDDLE, MIDDLE, lift, f64::from(yaw), 1.0]);
            }
            for _ in 0..12 {
                let model = pick(draws, family.props);
                let angle = draws.between(0.0, 2.0 * PI);
                let reach = draws.between(7.0, CLEARING_M + 6.0);
                let at = [MIDDLE + reach * libm::cos(angle), MIDDLE + reach * libm::sin(angle)];
                place_prop(
                    &mut rows,
                    ground,
                    props,
                    (model, at, [0, 90, 180, 270][(draws.draw() * 4.0) as usize % 4]),
                    false,
                );
            }
        }
        _ => {
            let (clusters, each) = match family.yard {
                Yard::Rubble => (draws.whole(4, 6), [3, 7]),
                // a shrine's few offerings close before it, clear of the ring of standing stones a layout lays round
                // it; a coven's ring round its fire
                Yard::Clearing if family.key == "SHRN" => (1, [2, 3]),
                Yard::Clearing => (1, [6, 10]),
                Yard::Keep => (3, [2, 4]),
                _ => (u32::from(!family.props.is_empty()) * draws.whole(1, 3), [1, 3]),
            };
            for cluster in 0..clusters {
                let (centre, reach) = if family.key == "SHRN" {
                    ([MIDDLE, MIDDLE - 6.5], 2.5)
                } else if family.yard == Yard::Clearing {
                    ([MIDDLE, MIDDLE], CLEARING_M - 4.0)
                } else {
                    ([draws.between(12.0, BLOCK_M - 12.0), draws.between(12.0, BLOCK_M - 12.0)], 8.0)
                };
                for _ in 0..draws.whole(each[0], each[1]) {
                    for _ in 0..8 {
                        let angle = draws.between(0.0, 2.0 * PI) + f64::from(cluster);
                        let away = if family.yard == Yard::Clearing { reach } else { draws.between(0.0, reach) };
                        let at = [centre[0] + away * libm::cos(angle), centre[1] + away * libm::sin(angle)];
                        let model = pick(draws, family.props);
                        let yaw = [0, 90, 180, 270][(draws.draw() * 4.0) as usize % 4];
                        if place_prop(&mut rows, ground, props, (model, at, yaw), family.yard == Yard::Clearing) {
                            break;
                        }
                    }
                }
            }
        }
    }
    rows
}

/// The ground under a block: its lanes and what its yard treads to dirt, a market's square paved and a farm's fields
/// ploughed, grass elsewhere.
fn ground_of(family: &Family, ground: &Ground) -> String {
    let trodden = |x: f64, y: f64| {
        ground.lanes.iter().any(|lane| lane.holds(x, y, TRODDEN_M))
            || (matches!(family.yard, Yard::Clearing | Yard::Keep | Yard::Mouth | Yard::Rubble)
                && libm::hypot(x - MIDDLE, y - MIDDLE) <= CLEARING_M)
    };
    let whole_tile = |column: usize, row: usize| {
        let kept = ground.kept?;
        let middle = [(column as f64 + 0.5) * TILE_M, (row as f64 + 0.5) * TILE_M];
        if !kept.holds(middle[0], middle[1]) {
            return None;
        }
        match family.yard {
            Yard::Market => Some(Whole::Paving),
            Yard::Fields => Some(Whole::Field),
            _ => None,
        }
    };
    crate::ground::ground(|x, y| !trodden(x as f64 * TILE_M, y as f64 * TILE_M), whole_tile)
}

/// The look a block's buildings share: three wall sets and two roofs among them, each building drawing its own door.
fn look(palette: &([u32; 3], [u32; 2]), draws: &mut Draws) -> Look {
    Look {
        wall: palette.0[(draws.draw() * 3.0) as usize % 3],
        roof: palette.1[(draws.draw() * 2.0) as usize % 2],
        door: draws.whole(0, plans::DOOR_RECORDS - 1),
    }
}

/// Lays one block of a family, its buildings' model ids taken from `next_id` up.
#[must_use]
pub fn lay(family: &Family, variant: u32, next_id: &mut u32, props: &Props) -> Laid {
    let mut draws = Draws::new(land::exact::seed_of(variant ^ crate::SEED, family.key));
    let lanes = lanes(family, variant, &mut draws);
    let kept = reserved(family, &lanes);
    let mut ground = Ground { lanes, plots: Vec::new(), props: Vec::new(), kept };
    let named = family.named[variant as usize % family.named.len()];
    let houses = draws.whole(family.houses[0], family.houses[1]);
    let queue: Vec<Kind> = named.iter().copied().chain((0..houses).map(|_| Kind::House)).collect();
    let stood = if matches!(family.yard, Yard::Clearing | Yard::Keep) {
        round_the_middle(&mut ground, &queue, &mut draws)
    } else {
        plots(family, &mut ground, &queue, &mut draws)
    };
    let palette = (
        [
            draws.whole(0, plans::WALL_SET_COUNT - 1),
            draws.whole(0, plans::WALL_SET_COUNT - 1),
            draws.whole(0, plans::WALL_SET_COUNT - 1),
        ],
        [draws.whole(0, plans::ROOF_RECORDS - 1), draws.whole(0, plans::ROOF_RECORDS - 1)],
    );
    let mut buildings = Vec::new();
    let mut built = Vec::new();
    for (record, standing) in stood.iter().enumerate() {
        let look = look(&palette, &mut draws);
        let made = plans::plan(&shape(standing.kind, standing, family.scale, look, &mut draws));
        let id = *next_id;
        *next_id += 1;
        let [x, y] = standing.plot.middle();
        let house = draws.whole(0, 3) as u8;
        buildings.push([
            f64::from(id),
            hundredth(x),
            hundredth(y),
            0.0,
            f64::from(standing.yaw),
            f64::from(standing.kind.building_type(house)),
            record as f64,
        ]);
        built.push((id, made));
    }
    let props_rows = yard(family, variant, &mut ground, props, &mut draws);
    let block = Block {
        name: format!("{}{variant:02}", family.key),
        buildings,
        props: props_rows,
        ground: ground_of(family, &ground),
    };
    Laid { block, plans: built }
}

/// Whether every tile of a block's ground decodes to a record the page draws.
#[must_use]
pub fn tiles_read(block: &Block) -> bool {
    let alphabet = |byte: u8| match byte {
        b'A'..=b'Z' => Some(byte - b'A'),
        b'a'..=b'z' => Some(byte - b'a' + 26),
        b'0'..=b'9' => Some(byte - b'0' + 52),
        b'+' => Some(62),
        b'/' => Some(63),
        _ => None,
    };
    let sextets: Vec<u8> = block.ground.bytes().filter_map(alphabet).collect();
    let bytes: Vec<u8> = sextets
        .chunks(4)
        .flat_map(|chunk| {
            let joined =
                chunk.iter().fold(0_u32, |all, &sextet| (all << 6) | u32::from(sextet)) << (6 * (4 - chunk.len()));
            [(joined >> 16) as u8, (joined >> 8) as u8, joined as u8].into_iter().take(chunk.len().saturating_sub(1))
        })
        .collect();
    bytes.len() == TILES * TILES && bytes.iter().all(|byte| byte & 63 <= 55)
}
