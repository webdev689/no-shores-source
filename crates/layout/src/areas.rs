//! Where each area of a brief stands: every kind scores the land by what it wants (flat ground for a hamlet, a
//! summit for a tower, the shore for a dock, a river bank for a mill), the areas keep their distance from one another
//! and spread over the claim, so a patrol area holds a point of interest every couple of hundred metres.

use crate::Link;
use crate::brief::{AreaKind, Brief};
use crate::compose;
use crate::field::{CELL_M, Field, Water, distance};
use land::exact::rand01;
use land::sites::{Node, NodeKind};
use serde::Serialize;

/// One placed area: what it is, its name, its middle and how far it reaches, metres.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Area {
    pub kind: AreaKind,
    pub name: String,
    pub at: [f64; 2],
    pub radius: f64,
    /// For a gate, the id of the node it leads to.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub leads_to: Option<String>,
    /// For a gate, whether it crosses to another patrol area of the island (`crossings::add`); written only when it
    /// does.
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub crosses: bool,
}

/// The least open ground between two areas' reaches, metres.
const GAP_M: f64 = 50.0;
/// How far an area's spread counts, metres: past it, being further from the others earns nothing more.
const SPREAD_M: f64 = 520.0;

/// Half a plot's side, metres: the square a guild builds on, axis-aligned round its middle.
pub const PLOT_HALF_M: f64 = 32.0;
/// How far a plot's corners lie from its middle, metres.
pub const PLOT_CORNER_M: f64 = PLOT_HALF_M * std::f64::consts::SQRT_2;
/// How far a plot reaches: past its square's corners, with room to walk round it.
pub const PLOT_REACH_M: f64 = 52.0;
/// How far from the landing's middle a plot's middle lies at most, where the land allows, metres.
pub const PLOT_FROM_LANDING_M: f64 = 250.0;

/// Whether a point stands on a plot's square of the areas, or within `margin` metres of it.
#[must_use]
pub fn on_plot(areas: &[Area], at: [f64; 2], margin: f64) -> bool {
    let reach = PLOT_HALF_M + margin;
    areas
        .iter()
        .filter(|area| area.kind == AreaKind::Plot)
        .any(|area| (at[0] - area.at[0]).abs() <= reach && (at[1] - area.at[1]).abs() <= reach)
}

/// How far an area of a kind reaches, metres; a hamlet by its blocks.
#[must_use]
pub fn radius_of(kind: AreaKind, blocks: u8) -> f64 {
    match kind {
        AreaKind::Hamlet => 70.0 + 35.0 * f64::from(blocks.clamp(1, 4)),
        AreaKind::Farm | AreaKind::Hulks => 95.0,
        AreaKind::Ruin | AreaKind::Keep => 75.0,
        AreaKind::Graveyard | AreaKind::Coven | AreaKind::Wilds | AreaKind::Arena => 65.0,
        AreaKind::Quarry | AreaKind::Bones | AreaKind::Causeway => 55.0,
        AreaKind::Camp | AreaKind::Mill | AreaKind::Landing | AreaKind::Breach => 48.0,
        AreaKind::Dock | AreaKind::Wreck | AreaKind::Shrine | AreaKind::Entrance | AreaKind::Gate => 40.0,
        AreaKind::Tower | AreaKind::Lighthouse | AreaKind::Cave => 30.0,
        AreaKind::Plot => PLOT_REACH_M,
        AreaKind::Quay | AreaKind::Wharf | AreaKind::Stores => 34.0,
        AreaKind::Battery => 30.0,
    }
}

/// What the land round a point is like, measured once for every kind's score.
struct Reading {
    slope: f64,
    /// The spread of heights within the area's reach, metres.
    relief: f64,
    /// How far the point stands over the land 200 m round it, metres.
    prominence: f64,
    to_sea: f64,
    to_fresh: f64,
    inside: f64,
    dry: bool,
}

/// A bell from 0 to 1 to 0: 1 between `low` and `high`, falling off over `soft` metres either side.
fn bell(value: f64, low: f64, high: f64, soft: f64) -> f64 {
    if value < low {
        (1.0 - (low - value) / soft).max(0.0)
    } else if value > high {
        (1.0 - (value - high) / soft).max(0.0)
    } else {
        1.0
    }
}

/// How much a kind wants a point, 0 to about 1; None where it cannot stand at all.
fn wants(kind: AreaKind, land: &Reading, radius: f64) -> Option<f64> {
    let flat = |most: f64| (1.0 - land.relief / most).max(0.0);
    let high = (land.prominence / 25.0).clamp(-1.0, 1.0);
    let edge_ok = land.inside >= radius * 0.85;
    let wet_kind =
        matches!(kind, AreaKind::Dock | AreaKind::Wreck | AreaKind::Causeway | AreaKind::Quay | AreaKind::Wharf);
    if !edge_ok || !(land.dry || wet_kind) {
        return None;
    }
    let score = match kind {
        AreaKind::Landing => bell(land.to_sea, 25.0, 220.0, 260.0) * 0.6 + flat(8.0) * 0.4,
        AreaKind::Hamlet => flat(14.0) * 0.6 + bell(land.to_fresh, 30.0, 260.0, 400.0) * 0.2 + 0.2 - high.abs() * 0.1,
        AreaKind::Farm => flat(12.0) * 0.7 + (0.3 - high * 0.2),
        AreaKind::Hulks => flat(10.0) * 0.6 + (0.4 - high.max(0.0) * 0.3) + bell(land.to_sea, 0.0, 600.0, 900.0) * 0.2,
        AreaKind::Ruin => flat(16.0) * 0.5 + high.max(0.0) * 0.5,
        AreaKind::Keep => flat(10.0) * 0.4 + high * 0.6,
        AreaKind::Graveyard => flat(8.0) * 0.7 + high.max(0.0) * 0.3,
        AreaKind::Coven => flat(10.0) * 0.5 + bell(land.to_fresh, 20.0, 160.0, 300.0) * 0.5,
        AreaKind::Shrine | AreaKind::Bones => flat(6.0) * 0.4 + high.max(0.0) * 0.6,
        AreaKind::Camp | AreaKind::Wilds | AreaKind::Arena => flat(9.0) * 0.8 + 0.2 * (1.0 - land.slope * 4.0).max(0.0),
        AreaKind::Tower => flat(5.0) * 0.3 + high * 0.7,
        AreaKind::Lighthouse => bell(land.to_sea, 10.0, 70.0, 120.0) * 0.6 + high.max(0.0) * 0.4,
        AreaKind::Dock => bell(land.to_sea, 0.0, 24.0, 40.0) * 0.7 + flat(6.0) * 0.3,
        AreaKind::Wreck => bell(land.to_sea, 0.0, 30.0, 50.0) * 0.8 + flat(6.0) * 0.2,
        AreaKind::Mill => bell(land.to_fresh, 8.0, 40.0, 60.0) * 0.7 + flat(8.0) * 0.3,
        AreaKind::Causeway => bell(land.to_fresh, 0.0, 30.0, 80.0) * 0.6 + flat(5.0) * 0.4,
        AreaKind::Quarry | AreaKind::Cave => {
            bell(land.slope, 0.35, 0.9, 0.3) * 0.7 + (land.relief / 20.0).min(1.0) * 0.3
        }
        AreaKind::Entrance | AreaKind::Gate => flat(8.0),
        AreaKind::Plot => flat(4.0) * 0.8 + 0.2 * (1.0 - land.slope * 4.0).max(0.0),
        // A hollow: flat, and kept off ground higher than the land round it.
        AreaKind::Breach => flat(8.0) * 0.6 + (0.4 - high.max(0.0) * 0.4),
        AreaKind::Quay | AreaKind::Wharf | AreaKind::Battery => {
            bell(land.to_sea, 0.0, 40.0, 40.0) * 0.7 + flat(6.0) * 0.3
        }
        AreaKind::Stores => flat(8.0) * 0.7 + bell(land.to_sea, 40.0, 200.0, 200.0) * 0.3,
    };
    (score > 0.0).then_some(score)
}

/// What a kind's area needs at its very middle beyond its score: flat enough to stand its buildings.
fn seats(kind: AreaKind, land: &Reading) -> bool {
    match kind {
        AreaKind::Quarry | AreaKind::Cave => land.slope < 1.4,
        AreaKind::Dock | AreaKind::Wreck | AreaKind::Causeway | AreaKind::Quay | AreaKind::Wharf => true,
        _ => land.slope < 0.35,
    }
}

/// Reads the land round a cell for an area of `radius`.
fn read(field: &Field, column: usize, row: usize, radius: f64) -> Reading {
    let at = field.index(column, row);
    let [x, y] = field.centre(column, row);
    let (mut lowest, mut highest, mut around, mut counted) = (f64::INFINITY, f64::NEG_INFINITY, 0.0_f64, 0.0_f64);
    let reach = (radius.max(200.0) / CELL_M).ceil() as isize;
    let stride = (reach / 8).max(1);
    let mut row_offset = -reach;
    while row_offset <= reach {
        let mut column_offset = -reach;
        while column_offset <= reach {
            let (other_column, other_row) = (column as isize + column_offset, row as isize + row_offset);
            if other_column >= 0
                && other_row >= 0
                && (other_column as usize) < field.columns
                && (other_row as usize) < field.rows
            {
                let other = field.index(other_column as usize, other_row as usize);
                let [ox, oy] = field.centre(other_column as usize, other_row as usize);
                let distance = ((ox - x) * (ox - x) + (oy - y) * (oy - y)).sqrt();
                if distance <= radius {
                    lowest = lowest.min(field.height[other]);
                    highest = highest.max(field.height[other]);
                }
                if distance <= 200.0 {
                    around += field.height[other];
                    counted += 1.0;
                }
            }
            column_offset += stride;
        }
        row_offset += stride;
    }
    Reading {
        slope: field.slope[at],
        relief: if highest >= lowest { highest - lowest } else { 0.0 },
        prominence: field.height[at] - around / counted.max(1.0),
        to_sea: field.to_sea[at],
        to_fresh: field.to_fresh[at],
        inside: field.inside[at],
        dry: field.water[at] == Water::Dry,
    }
}

/// Where the next area goes: the best-scoring cell its reach leaves clear of the areas already placed, every second
/// cell tried. `pull` adds to a cell's score (toward a gate's far node, say); None where nothing fits.
pub fn place(
    field: &Field,
    kind: AreaKind,
    radius: f64,
    placed: &[Area],
    seed: u32,
    pull: &dyn Fn([f64; 2]) -> f64,
) -> Option<[f64; 2]> {
    let mut best: Option<(f64, [f64; 2])> = None;
    let mut best_reached: Option<(f64, [f64; 2])> = None;
    let reached = placed.first().filter(|_| needs_a_way(kind)).map(|first| reached_from(field, first.at));
    for row in (1..field.rows.saturating_sub(1)).step_by(2) {
        for column in (1..field.columns.saturating_sub(1)).step_by(2) {
            let at = field.centre(column, row);
            let nearest =
                placed.iter().map(|area| distance(area.at, at) - area.radius - radius).fold(f64::INFINITY, f64::min);
            if nearest < GAP_M {
                continue;
            }
            let land = read(field, column, row, radius);
            if !seats(kind, &land) {
                continue;
            }
            let Some(score) = wants(kind, &land, radius) else { continue };
            let spread = if placed.is_empty() { 0.0 } else { (nearest / SPREAD_M).min(1.0) * 0.35 };
            let jitter = rand01(seed, &[column as i64, row as i64]) * 0.02;
            let total = score + spread + pull(at) + jitter;
            if best.is_none_or(|(top, _)| total > top) {
                best = Some((total, at));
            }
            let way_to = reached.as_ref().is_some_and(|reached| reached[field.index(column, row)]);
            if way_to && best_reached.is_none_or(|(top, _)| total > top) {
                best_reached = Some((total, at));
            }
        }
    }
    best_reached.or(best).map(|(_, at)| at)
}

/// Whether an area of a kind stands only where a way reaches it from the first: all but those at the claim's edge or
/// in the water, whose ways come in from outside it or are bridged.
fn needs_a_way(kind: AreaKind) -> bool {
    !matches!(
        kind,
        AreaKind::Landing | AreaKind::Gate | AreaKind::Entrance | AreaKind::Dock | AreaKind::Wreck | AreaKind::Causeway
    )
}

/// The cells a way is laid to from `from` (`paths::find`'s ground): dry land or a river, no steeper than a stepped way
/// climbs, as far in from the claim's edge as a way keeps but round its start. An area placed off them would stand
/// where no way comes, its basin sealed in its rock.
fn reached_from(field: &Field, from: [f64; 2]) -> Vec<bool> {
    use crate::paths::{EDGE_KEEP_M, END_YARD_M, STEPPED, STEPS};
    let start = field.nearest(from[0], from[1]);
    let start_at = field.centre(start % field.columns, start / field.columns);
    let passable = |at: usize| {
        let by_start = distance(field.centre(at % field.columns, at / field.columns), start_at) <= END_YARD_M;
        (field.inside[at] >= EDGE_KEEP_M || by_start)
            && matches!(field.water[at], Water::Dry | Water::River)
            && field.slope[at] <= 1.2
    };
    let mut reached = vec![false; field.columns * field.rows];
    reached[start] = true;
    let mut open = vec![start];
    while let Some(cell) = open.pop() {
        let (column, row) = ((cell % field.columns) as i32, (cell / field.columns) as i32);
        for (step_x, step_y) in STEPS {
            let (next_column, next_row) = (column + step_x, row + step_y);
            if next_column < 0 || next_row < 0 || next_column >= field.columns as i32 || next_row >= field.rows as i32 {
                continue;
            }
            let next = field.index(next_column as usize, next_row as usize);
            let middle = field.index((column + step_x / 2) as usize, (row + step_y / 2) as usize);
            let length = CELL_M * f64::from(step_x * step_x + step_y * step_y).sqrt();
            let grade = (field.height[next] - field.height[cell]).abs() / length;
            if reached[next] || !passable(next) || !passable(middle) || grade > STEPPED {
                continue;
            }
            reached[next] = true;
            open.push(next);
        }
    }
    reached
}

/// Places a brief's areas, and how many blocks each stands (0 for an area of no blocks). A patrol area's landing comes
/// first, on the seaward side, then a gate at the edge toward each instance it leads to, then the brief's other areas;
/// an outpost site's landing too, then its plot near it.
/// An instance's entrance comes first, at the edge toward its patrol area, and each later area lies further on; a
/// harbour's areas stand in its frame (`harbour_frame`).
pub(crate) fn place_areas(
    node: &Node,
    field: &Field,
    brief: &Brief,
    links: &[Link],
    seed: u32,
) -> (Vec<Area>, Vec<u8>) {
    let mut areas: Vec<Area> = Vec::new();
    let mut wanted: Vec<u8> = Vec::new();
    let mut put = |areas: &mut Vec<Area>,
                   kind: AreaKind,
                   name: &str,
                   blocks: u8,
                   leads_to: Option<String>,
                   pull: &dyn Fn([f64; 2]) -> f64| {
        let radius = radius_of(kind, blocks);
        if let Some(at) = place(field, kind, radius, areas, seed ^ areas.len() as u32, pull) {
            areas.push(Area { kind, name: name.to_owned(), at, radius, leads_to, crosses: false });
            wanted.push(if compose::stands_blocks(kind) { blocks.max(1) } else { 0 });
        }
    };
    let span = field.columns.max(field.rows) as f64 * CELL_M;
    let edge_pull = |towards: [f64; 2]| {
        move |at: [f64; 2]| {
            let inside = field.inside[field.nearest(at[0], at[1])];
            1.5 * (1.0 - distance(at, towards) / span).max(0.0) - inside / 150.0
        }
    };
    if matches!(node.kind, NodeKind::Patrol | NodeKind::Outpost) {
        if let Some(landing) = brief.areas.iter().find(|area| area.kind == AreaKind::Landing) {
            // Players come ashore from the sea, so the landing lies on the claim's seaward side.
            let (middle, seaward) = (crate::middle_of(node), field.seaward);
            let shoreward = move |at: [f64; 2]| {
                let ahead = (at[0] - middle[0]) * seaward[0] + (at[1] - middle[1]) * seaward[1];
                (ahead / (span * 0.35)).clamp(-1.0, 1.0)
            };
            put(&mut areas, AreaKind::Landing, &landing.name, 0, None, &shoreward);
        }
        for link in links.iter().filter(|link| !link.patrol) {
            put(&mut areas, AreaKind::Gate, "", 0, Some(link.id.clone()), &edge_pull(link.towards));
        }
        // A plot lies near the landing, the ground a guild builds on in reach of its ships.
        let landing = areas.first().filter(|area| area.kind == AreaKind::Landing).map(|area| area.at);
        let near_landing = move |at: [f64; 2]| {
            landing.map_or(0.0, |landing| if distance(at, landing) <= PLOT_FROM_LANDING_M { 1.0 } else { -1.0 })
        };
        for brief_area in brief.areas.iter().filter(|area| area.kind != AreaKind::Landing) {
            let pull: &dyn Fn([f64; 2]) -> f64 =
                if brief_area.kind == AreaKind::Plot { &near_landing } else { &|_| 0.0 };
            put(&mut areas, brief_area.kind, &brief_area.name, brief_area.blocks.unwrap_or(1), None, pull);
        }
    } else if let Some(framed) = harbour_frame(node, field, brief) {
        return framed;
    } else {
        let entrance = brief.areas.iter().find(|area| area.kind == AreaKind::Entrance);
        // One its region gives no patrol area is landed at from the sea, so its way in lies on its seaward side.
        let seaward =
            [crate::middle_of(node)[0] + field.seaward[0] * span, crate::middle_of(node)[1] + field.seaward[1] * span];
        let towards = links.first().map_or(seaward, |link| link.towards);
        let name = entrance.map_or("The Way In", |area| area.name.as_str());
        put(&mut areas, AreaKind::Entrance, name, 0, links.first().map(|link| link.id.clone()), &edge_pull(towards));
        let later: Vec<_> = brief.areas.iter().filter(|area| area.kind != AreaKind::Entrance).collect();
        for (order, brief_area) in later.iter().enumerate() {
            let Some(start) = areas.first().map(|area| area.at) else { break };
            // Each area of an instance lies further on than the last, so the way through it runs one way.
            let share = (order + 1) as f64 / later.len() as f64;
            let ahead = move |at: [f64; 2]| 1.2 * (1.0 - (distance(at, start) / (span * 0.55) - share).abs()).max(0.0);
            put(&mut areas, brief_area.kind, &brief_area.name, brief_area.blocks.unwrap_or(1), None, &ahead);
        }
    }
    (areas, wanted)
}

/// Where each of a harbour's areas stands in its frame: how far along the shore from the quay, as a share of the
/// shore's width (to the right of it positive, looking out to sea), and how far in from the waterline, metres (out past
/// it, negative) and a share of the claim's depth inland. Its quay, wharf and fort stand at the water, as far in or out
/// as their pieces are built to (`pieces_harbour`); its stores, yard and gate behind them, so the way through it runs
/// down to the water from the gate, by the wharf to the quay and along the strand on to the fort.
fn frame_of(kind: AreaKind) -> Option<(f64, f64, f64)> {
    use crate::pieces_harbour::{FORT_IN_M, QUAY_IN_M, STRAND_IN_M};
    match kind {
        AreaKind::Quay => Some((0.0, QUAY_IN_M, 0.0)),
        AreaKind::Wharf => Some((-0.3, STRAND_IN_M, 0.0)),
        AreaKind::Battery => Some((0.3, FORT_IN_M, 0.0)),
        AreaKind::Stores => Some((-0.18, 0.0, 0.3)),
        AreaKind::Camp => Some((0.08, 0.0, 0.52)),
        AreaKind::Entrance => Some((0.0, 0.0, 0.9)),
        _ => None,
    }
}

/// A harbour instance's areas, laid in its frame (`frame_of`) square to the world (`pieces_harbour::square`), not
/// scored: measured from the waterline straight out to sea from the claim's middle, along the strand behind it, and
/// inland to the claim's far edge. None for a brief with no quay, a claim with no way to the sea or no sea in the
/// field, or an area its frame puts where it cannot stand: a piece at the water whose way in lies outside the claim, or
/// one inland too near its edge. That leaves the areas to be scored.
fn harbour_frame(node: &Node, field: &Field, brief: &Brief) -> Option<(Vec<Area>, Vec<u8>)> {
    if !brief.areas.iter().any(|area| area.kind == AreaKind::Quay) || field.seaward == [0.0, 0.0] {
        return None;
    }
    let seaward = crate::pieces_harbour::square(field.seaward);
    let (inland, along) = ([-seaward[0], -seaward[1]], [-seaward[1], seaward[0]]);
    let inside = |at: [f64; 2]| field.inside[field.nearest(at[0], at[1])];
    let ahead = |from: [f64; 2], way: [f64; 2], by: f64| [from[0] + way[0] * by, from[1] + way[1] * by];
    let march = |from: [f64; 2], way: [f64; 2]| {
        let steps = (1..400).map(|step| ahead(from, way, f64::from(step) * 4.0));
        steps.take_while(|&at| inside(at) > 0.0).last().unwrap_or(from)
    };
    // The waterline, cell by cell out from the claim's middle, then between the last dry cell and the first at sea as
    // their heights fall through the sea's level.
    let (column, row) = field.cell_of(crate::middle_of(node)[0], crate::middle_of(node)[1])?;
    let start = field.centre(column, row);
    let mut dry = (start, field.height[field.index(column, row)]);
    let waterline = (1..400).find_map(|step| {
        let at = ahead(start, seaward, f64::from(step) * CELL_M);
        let Some((column, row)) = field.cell_of(at[0], at[1]) else { return Some(None) };
        let (index, (from, high)) = (field.index(column, row), dry);
        if field.water[index] != Water::Sea {
            dry = (at, field.height[index]);
            return None;
        }
        let low = field.height[index];
        let share = if high > low { (high / (high - low)).clamp(0.0, 1.0) } else { 0.5 };
        Some(Some(ahead(from, seaward, share * CELL_M)))
    })??;
    // The strand's width measured along the row the quay's way in comes along, well inside the claim.
    let behind = crate::pieces_harbour::QUAY_IN_M + 10.0;
    let row = ahead(waterline, inland, behind);
    let (west, east) = (march(row, [-along[0], -along[1]]), march(row, along));
    let width = distance(west, east);
    let middle = [(west[0] + east[0]) / 2.0, (west[1] + east[1]) / 2.0];
    let base = ahead(middle, seaward, behind);
    let depth = distance(base, march(middle, inland));
    let mut areas = Vec::new();
    for brief_area in &brief.areas {
        let (share, metres, deep) = frame_of(brief_area.kind)?;
        let at = ahead(ahead(base, along, share * width), inland, metres + deep * depth);
        let radius = radius_of(brief_area.kind, 0);
        let kind = brief_area.kind;
        let area = Area { kind, name: brief_area.name.clone(), at, radius, leads_to: None, crosses: false };
        // A piece at the water reaches past the claim's seaward edge, its way in on the strand within it; inland an
        // area stands well within it.
        let stands = if deep == 0.0 {
            inside(crate::pieces_harbour::way_in(&area, seaward).unwrap_or(at)) > 0.0
        } else {
            inside(at) >= radius * 0.5
        };
        if !stands {
            return None;
        }
        areas.push(area);
    }
    let wanted = areas.iter().map(|area| if compose::stands_blocks(area.kind) { 1 } else { 0 }).collect();
    Some((areas, wanted))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_bell_is_whole_inside_and_falls_away_outside() {
        assert_eq!(bell(50.0, 25.0, 220.0, 100.0), 1.0);
        assert_eq!(bell(0.0, 25.0, 220.0, 100.0), 0.75);
        assert_eq!(bell(500.0, 25.0, 220.0, 100.0), 0.0);
    }

    #[test]
    fn an_area_stands_on_land_a_way_reaches_from_the_landing_never_past_the_sea_from_it() {
        // A level claim cut north to south by the sea, the landing on its west, and a pull east so the hulks would
        // rather stand on the far shore, where no way could come to them.
        let mut field = Field::level(-160.0, -160.0, 40, 40);
        for row in 0..field.rows {
            for column in 18..22 {
                let at = field.index(column, row);
                field.water[at] = Water::Sea;
            }
        }
        let landing = Area {
            kind: AreaKind::Landing,
            name: "The Landing".into(),
            at: [-120.0, 0.0],
            radius: 48.0,
            leads_to: None,
            crosses: false,
        };
        let east = |at: [f64; 2]| at[0] / 100.0;
        let hulks = place(&field, AreaKind::Hulks, 30.0, std::slice::from_ref(&landing), 3, &east).expect("a place");
        assert!(hulks[0] < -16.0, "on the landing's side of the sea, at {hulks:?}");
        let alone = place(&field, AreaKind::Hulks, 30.0, &[], 3, &east).expect("a place");
        assert!(alone[0] > 16.0, "with nothing placed, wherever it would stand: {alone:?}");
        let dock = place(&field, AreaKind::Dock, 30.0, &[landing], 3, &east);
        assert!(dock.is_some_and(|at| at[0] > -16.0), "a dock stands by the water wherever it is: {dock:?}");
    }

    #[test]
    fn every_kind_reaches_far_enough_to_hold_something() {
        for kind in [AreaKind::Hamlet, AreaKind::Tower, AreaKind::Farm, AreaKind::Cave] {
            assert!(radius_of(kind, 3) >= 30.0);
        }
        assert!(radius_of(AreaKind::Hamlet, 4) > radius_of(AreaKind::Hamlet, 1));
    }
}
