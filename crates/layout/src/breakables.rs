//! What a hit may break in a patrol area, as the dungeons' rooms break theirs, as in Zelda and Diablo: each prop inside
//! its ring light enough to smash (at most `LIGHT_MOST` across and high), of which the bake and the page keep those
//! of the families that smash (`dungeon::models::smashed`, which this crate does not reach: crates, benches, chairs,
//! tables, shelves, racks), and the pots, urns and barrels it stands in clusters against its buildings' walls and
//! beside its camps' tents. Each is listed with the boxes a body meets of it, so the room and the page take exactly
//! those out while it lies smashed.

use crate::Layout;
use crate::book::Book;
use crate::collide::{Box3, prop_boxes, to_centimetre};
use crate::field::{distance, ring_holds};
use crate::paths::{Path, off_line};
use crate::pieces::model::TENTS;
use crate::seat::{Seated, streets};
use land::exact::rand01;
use land::ground::{Ground, WaterAt};
use serde::Serialize;

/// The most a prop that smashes is across and high (m), as the dungeons' (`dungeon::models::SMASHED_MOST`).
pub const LIGHT_MOST: [f64; 2] = [2.0, 1.6];
/// A pot's, an urn's and a barrel's half-width and height (m), as a dungeon's (`room::dungeon_pots`).
pub const POT: [f64; 2] = [0.2, 0.5];
pub const URN: [f64; 2] = [0.26, 0.78];
pub const BARREL: [f64; 2] = [0.3, 0.9];

/// What a breakable is, numbered as the room numbers it (`room::breakables::Kind`): a wooden prop, a pot or an urn, or
/// a barrel.
pub const WOOD: u8 = 1;
pub const CLAY: u8 = 2;
pub const KEG: u8 = 3;

/// A breakable: what it is, its box (min x, min y, max x, max y, bottom, top), the prop it is among the layout's
/// props (none for a pot, an urn or a barrel it stood), and the boxes of the layout's a body meets of it.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Breakable {
    pub kind: u8,
    pub at: [f64; 6],
    #[serde(skip_serializing_if = "Option::is_none")]
    pub prop: Option<usize>,
    pub boxes: Vec<Box3>,
}

/// How far a cluster's first piece stands off the wall it leans on, and the gap between two of its pieces (m), as a
/// dungeon's.
const OFF_WALL_M: f64 = 0.12;
const GAP_M: f64 = 0.06;
/// How far round a cluster nothing else stands but what it leans on, so a body still passes it (m): more than a body
/// is wide.
const PASS_M: f64 = 1.2;
/// How far past the footprint it leans on a box may reach and still be of what it leans on (m): its boxes' rounding.
const LEANED_M: f64 = 0.02;
/// How far a cluster keeps from a way's edge and from a site (a chest's, a resource's, a beacon's, a camp's foes'),
/// a spawn and a landing (m).
const WAY_CLEAR_M: f64 = 0.8;
const SITE_CLEAR_M: f64 = 3.0;
/// The most the ground may fall across a cluster before it is left out (m).
const MOST_FALL_M: f64 = 0.15;
/// What a cluster may hold: each piece's kind and its half-width and height.
type Kinds = &'static [(u8, [f64; 2])];

/// How many clusters each building and tent stands at most, each at a corner of its own.
const CLUSTERS_A_WALL: i64 = 2;
/// What a cluster against a building holds, and one beside a tent, drawn in turn.
const BY_WALLS: [(u8, [f64; 2]); 4] = [(KEG, BARREL), (KEG, BARREL), (CLAY, POT), (CLAY, URN)];
const BY_TENTS: [(u8, [f64; 2]); 3] = [(KEG, BARREL), (CLAY, POT), (KEG, BARREL)];

/// A patrol layout's breakables: its light props inside its ring, whether a body meets them or steps over, then a
/// cluster of one to three pots, urns and barrels against a wall of each building and beside each tent where one
/// fits, their boxes added to the layout's.
pub fn mark(layout: &mut Layout, book: &Book, ground: &Ground) {
    let laid: std::collections::HashSet<[u64; 6]> = layout.boxes.iter().map(|found| found.map(f64::to_bits)).collect();
    let mut found = Vec::new();
    for (number, prop) in layout.seating.props.iter().enumerate() {
        let [west, north, east, south] = prop.footprint;
        let inside = ring_holds(&layout.ring, f64::midpoint(west, east), f64::midpoint(north, south));
        let light = |measure: &&crate::book::Measure| {
            let [width, height, depth] = [0, 1, 2].map(|axis| measure.max[axis] - measure.min[axis]);
            width.max(depth) <= LIGHT_MOST[0] && height <= LIGHT_MOST[1]
        };
        let Some(measure) = book.measure(prop.model, false).filter(light).filter(|_| inside) else { continue };
        let boxes: Vec<Box3> = prop_boxes(prop, measure, book.parts.get(&prop.model))
            .into_iter()
            .map(to_centimetre)
            .filter(|each| laid.contains(&each.map(f64::to_bits)))
            .collect();
        let at = [west, north, east, south, prop.at[2] + measure.min[1], prop.at[2] + measure.max[1]];
        found.push(Breakable { kind: WOOD, at, prop: Some(number), boxes });
    }
    let vessels = vessels_of(layout, ground);
    layout.boxes.extend(vessels.iter().flat_map(|each| each.boxes.iter().copied()));
    found.extend(vessels);
    layout.breakables = found;
}

/// What the clusters lean on: each building, its walls turned with it, then each tent by its footprint, with what a
/// cluster there holds.
fn walls_of(layout: &Layout) -> Vec<(&Seated, Kinds)> {
    let buildings = layout.seating.buildings.iter().map(|building| (building, &BY_WALLS[..]));
    let tents = layout.seating.props.iter().filter(|prop| TENTS.contains(&prop.model));
    buildings.chain(tents.map(|tent| (tent, &BY_TENTS[..]))).collect()
}

/// The pots, urns and barrels a layout stands: against each wall it leans on, up to `CLUSTERS_A_WALL` clusters, each on
/// the first side of the first corner (of its four, from one drawn) where one fits.
fn vessels_of(layout: &Layout, ground: &Ground) -> Vec<Breakable> {
    let seed = land::exact::seed_of(0x5eed_0b0e, &layout.id);
    let mut laid: Vec<Breakable> = Vec::new();
    let streets = streets(&layout.seating);
    for (nth, (seated, kinds)) in walls_of(layout).into_iter().enumerate() {
        for cluster_number in 0..CLUSTERS_A_WALL {
            let draw = |salt: i64| rand01(seed, &[nth as i64, cluster_number, salt]);
            let count = 1 + (draw(0) * 3.0) as usize;
            let first = (draw(1) * 8.0) as usize;
            let fitted = (0..8).map(|turn| (first + turn) % 8).find_map(|side| {
                let (pieces, along) = cluster(seated, side, count.min(3), kinds, (&draw, ground))?;
                let fitted = fits(layout, &streets, seated.footprint, (&pieces, &laid))
                    && walled(layout, seated, side, along, &pieces);
                fitted.then_some(pieces)
            });
            laid.extend(fitted.into_iter().flatten());
        }
    }
    laid
}

/// A cluster of `count` against what `seated` stands, its walls turned with it: on side `side` of its eight (each
/// corner in turn, along its walls across it, then along its walls deep), the first piece off the corner, the next
/// further along the wall; none where the ground under it is water or falls too far. Its pieces, and how far along its
/// wall they run in its own frame.
fn cluster(
    seated: &Seated,
    side: usize,
    count: usize,
    kinds: &[(u8, [f64; 2])],
    (draw, ground): (&dyn Fn(i64) -> f64, &Ground),
) -> Option<(Vec<Breakable>, [f64; 2])> {
    let (_, _, half) = seated.frame();
    let [west, north, east, south] = [-half[0], -half[1], half[0], half[1]];
    let corner = side / 2;
    let (x, out_x) = if corner == 0 || corner == 3 { (west, -1.0) } else { (east, 1.0) };
    let (y, out_y) = if corner < 2 { (north, -1.0) } else { (south, 1.0) };
    let along_x = side.is_multiple_of(2);
    let mut pieces = Vec::new();
    let mut along = 0.0;
    let mut span = [f64::INFINITY, f64::NEG_INFINITY];
    for piece in 0..count {
        let (kind, [half, tall]) = kinds[(draw(2 + piece as i64) * kinds.len() as f64) as usize % kinds.len()];
        along += half;
        // Leaning on the wall outside it, running back along it from the corner.
        let local = if along_x {
            [x - out_x * along, y + out_y * (OFF_WALL_M + half)]
        } else {
            [x + out_x * (OFF_WALL_M + half), y - out_y * along]
        };
        let ran = local[usize::from(!along_x)];
        span = [span[0].min(ran - half), span[1].max(ran + half)];
        let [middle_x, middle_y] = seated.world(local);
        along += half + GAP_M;
        let foot = [[-half, -half], [half, -half], [half, half], [-half, half]]
            .map(|[east, south]| [middle_x + east, middle_y + south]);
        if foot.iter().any(|&[x, y]| ground.water_at(x, y) != WaterAt::Dry) {
            return None;
        }
        let heights = foot.map(|[x, y]| ground.height_at(x, y));
        let (low, high) =
            heights.iter().fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), &at| (low.min(at), high.max(at)));
        if high - low > MOST_FALL_M {
            return None;
        }
        let bottom = (low * 100.0).floor() / 100.0;
        let at = [middle_x - half, middle_y - half, middle_x + half, middle_y + half, bottom, bottom + tall];
        let boxed = to_centimetre([at[0], at[1], at[2], at[3], at[5], at[4]]);
        pieces.push(Breakable { kind, at, prop: None, boxes: vec![boxed] });
    }
    Some((pieces, span))
}

/// How far apart along a wall, and how deep into it, a cluster's wall is felt for (m); and how far into the footprint
/// it is felt for at most.
const FELT_STEP_M: f64 = 0.2;
const FELT_DEEP_M: f64 = 1.0;
/// The heights over a cluster's foot at which its wall is felt: a body's shin, over any step, and its head.
const SHIN_BAND_M: f64 = 0.5;
const HEAD_BAND_M: f64 = 1.6;

/// Whether a real wall stands behind a cluster on side `side` of what `seated` stands (as `cluster` lays it, its
/// pieces running `span` along the wall in its own frame), solid from the ground past a body's head all along it and
/// `PASS_M` on past each end: no doorway, gap or eave alone; a building walked into, where no door of its plan opens
/// there.
fn walled(layout: &Layout, seated: &Seated, side: usize, span: [f64; 2], pieces: &[Breakable]) -> bool {
    let (_, _, half) = seated.frame();
    let print = [-half[0], -half[1], half[0], half[1]];
    let corner = side / 2;
    let along_x = side.is_multiple_of(2);
    let (line, inward) = match (along_x, corner) {
        (true, 0 | 1) => (print[1], 1.0),
        (true, _) => (print[3], -1.0),
        (false, 0 | 3) => (print[0], 1.0),
        (false, _) => (print[2], -1.0),
    };
    let floor = pieces.iter().map(|each| each.at[4]).fold(f64::INFINITY, f64::min);
    // Round the corner the cluster stands at, past the footprint's end, a body walks on by open ground.
    let (start, end) = if along_x { (print[0], print[2]) } else { (print[1], print[3]) };
    let (from, to) = ((span[0] - PASS_M).max(start + 0.05), (span[1] + PASS_M).min(end - 0.05));
    // A building walked into is walled where no door of its plan opens out through that wall along the cluster: its
    // linings stand open at its windows, which a body does not pass through.
    if let Some(measure) = seated.open.then(|| crate::book::plans().get(&seated.model)).flatten() {
        let middle = [(measure.min[0] + measure.max[0]) / 2.0, (measure.min[2] + measure.max[2]) / 2.0];
        return measure.doors.iter().all(|door| {
            let ends = [door.sill, door.sill_end].map(|end| [end[0] - middle[0], end[2] - middle[1]]);
            let pick = |end: [f64; 2], axis: bool| if axis { end[0] } else { end[1] };
            let (low, high) = (
                pick(ends[0], along_x).min(pick(ends[1], along_x)),
                pick(ends[0], along_x).max(pick(ends[1], along_x)),
            );
            // A door opens through this wall where it leads out across it, however far back it is set (a balcony's).
            let out = pick([door.out[0], door.out[2]], !along_x);
            out * line.signum() < 0.7 || high < from || low > to
        });
    }
    let point = |along: f64, across: f64| seated.world(if along_x { [along, across] } else { [across, along] });
    let felt = [point(from, line - FELT_DEEP_M), point(to, line - FELT_DEEP_M), point(from, line + FELT_DEEP_M)];
    let felt = [felt[0], felt[1], felt[2], point(to, line + FELT_DEEP_M)];
    let start = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
    let [west, north, east, south] = felt
        .iter()
        .fold(start, |[west, north, east, south], &[x, y]| [west.min(x), north.min(y), east.max(x), south.max(y)]);
    let near: Vec<&Box3> = layout
        .boxes
        .iter()
        .filter(|found| found[0] < east && found[2] > west && found[1] < south && found[3] > north)
        .filter(|found| found[5] <= floor + HEAD_BAND_M && found[4] >= floor + SHIN_BAND_M)
        .collect();
    // Solid at a point at a body's shin and at its head, by one box or by two (a wall on its plinth).
    let solid_at = |x: f64, y: f64| {
        let holding = |band: f64| {
            let band = floor + band;
            near.iter().any(|found| {
                x >= found[0] && x <= found[2] && y >= found[1] && y <= found[3] && found[5] <= band && found[4] >= band
            })
        };
        holding(SHIN_BAND_M) && holding(HEAD_BAND_M)
    };
    let steps = ((to - from) / FELT_STEP_M).ceil() as usize;
    (0..=steps).all(|step| {
        let along = from + (to - from) * step as f64 / steps.max(1) as f64;
        (0..=(FELT_DEEP_M / 0.1) as usize).any(|deep| {
            let [x, y] = point(along, line + inward * deep as f64 * 0.1);
            solid_at(x, y)
        })
    })
}

/// Whether a cluster fits: inside the ring, clear of every way (the villages' `streets` too), site, spawn and other
/// cluster, and nothing the layout stands within `PASS_M` of it but what lies within the footprint it leans on, so no
/// way past it closes; and its building's cells holding no more boxes with it than one solid may.
fn fits(layout: &Layout, streets: &[Path], print: [f64; 4], (pieces, laid): (&[Breakable], &[Breakable])) -> bool {
    let start = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
    let [west, north, east, south] = pieces.iter().fold(start, |[west, north, east, south], each| {
        [west.min(each.at[0]), north.min(each.at[1]), east.max(each.at[2]), south.max(each.at[3])]
    });
    let (bottom, top) = pieces
        .iter()
        .fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), each| (low.min(each.at[4]), high.max(each.at[5])));
    let middle = [f64::midpoint(west, east), f64::midpoint(north, south)];
    let corners = [[west, north], [east, north], [east, south], [west, south]];
    if !corners.iter().all(|&[x, y]| ring_holds(&layout.ring, x, y)) {
        return false;
    }
    let reach = distance(middle, [west, north]);
    let on_way = layout.paths.iter().chain(streets).any(|path| {
        let clear = path.tier.width() / 2.0 + WAY_CLEAR_M + reach;
        path.points.windows(2).any(|pair| off_line(middle, pair[0], pair[1]) < clear)
    });
    let sites = layout.sites.iter().map(|site| site.at).chain(layout.spawns.iter().chain(&layout.landings).copied());
    let by_site = sites.into_iter().any(|at| distance(at, middle) < SITE_CLEAR_M + reach);
    let grown = [west - PASS_M, north - PASS_M, east + PASS_M, south + PASS_M];
    let leaned = |found: &Box3| {
        found[0] >= print[0] - LEANED_M
            && found[1] >= print[1] - LEANED_M
            && found[2] <= print[2] + LEANED_M
            && found[3] <= print[3] + LEANED_M
    };
    let near = |found: &Box3| {
        found[0] < grown[2]
            && found[2] > grown[0]
            && found[1] < grown[3]
            && found[3] > grown[1]
            && found[5] < top + 1.8
            && found[4] > bottom + 0.2
    };
    let crowded = layout.boxes.iter().any(|found| near(found) && !leaned(found));
    let by_cluster = laid.iter().any(|other| {
        let [x, y] = [f64::midpoint(other.at[0], other.at[2]), f64::midpoint(other.at[1], other.at[3])];
        distance([x, y], middle) < reach + PASS_M + 1.0
    });
    // Nor may the building it leans on, with it, put more boxes over a 2 m cell than one solid may.
    let held = |found: &&Box3| {
        found[0] >= print[0] - 0.5
            && found[2] <= print[2] + 0.5
            && found[1] >= print[1] - 0.5
            && found[3] <= print[3] + 0.5
    };
    let theirs = layout.boxes.iter().chain(laid.iter().chain(pieces).flat_map(|each| &each.boxes)).filter(held);
    let over = city::collision::crowding(&theirs.copied().collect::<Vec<Box3>>()) > city::collision::MOST_OVER_A_CELL;
    !(on_way || by_site || crowded || by_cluster || over)
}
