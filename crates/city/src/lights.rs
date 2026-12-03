//! The lights Overlook's city burns at night: lamp posts along its ways (both edges of each road in, one side of each
//! street), lanterns along the quay's seaward edge and down the piers, and the harbour mouth's light on the heads of
//! the two piers nearest the harbour. Where each stands is the plan's, the same on every machine. Only Overlook is lit,
//! and never as a ruin.

use crate::footprint::Footprint;
use crate::landmarks::ahead;
use crate::solids::Solid;
use crate::walls::{PIER_M, QUAY_M, QUAY_TOP_M, piers, quay_runs};
use land::ground::Ground;
use land::pads::Pad;
use serde::Serialize;
use town::grown::{Building, Prop, Way, WayKind};
use town::index::Buckets;
use town::ways::{resampled, to_segment};

/// What kind of light it is: the page draws each its own post and flame.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum LightKind {
    /// A street lamp on its post.
    Lamp,
    /// A lantern on the quay or a pier, over the water.
    Lantern,
    /// The harbour mouth's light, on the head of a pier nearest the harbour.
    Mouth,
}

/// One light: where its post stands on the ground (east, south, up, world metres), and its kind.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Light {
    pub at: [f64; 3],
    pub kind: LightKind,
}

/// A lamp along each edge of a road in, and along one side of a street, every so many metres; none along a lane.
pub const ROAD_EVERY_M: f64 = 25.6;
pub const STREET_EVERY_M: f64 = 22.0;
/// How far in from a way's edge a post stands, metres.
const EDGE_INSET_M: f64 = 0.8;
/// How far a post keeps clear of a solid's footprint, metres.
pub const CLEAR_M: f64 = 0.5;
/// How far a lamp keeps from a building's walls and its door, from a prop, and from the plaza, metres. A building's
/// walls stand a cell in from its box at least (its eaves' open ground), so a row standing a metre back from a way's
/// edge leaves a lamp room at it.
pub const BUILDING_CLEAR_M: f64 = 2.0;
pub const BOX_OPEN_M: f64 = town::plans::CELL_M;
pub const PROP_CLEAR_M: f64 = 0.6;
pub const PLAZA_CLEAR_M: f64 = 12.0;
/// Lanterns along the quay, and down each edge of a pier, metres apart.
const QUAY_EVERY_M: f64 = 20.0;
const PIER_EVERY_M: f64 = 24.0;
/// The least distance between two lights, metres, so two edges meeting at a corner light it once.
pub const LEAST_APART_M: f64 = 6.0;

/// What the lights are placed by: the land and the pads laid on it (later over earlier), the town's ways, buildings
/// and props, the solids that stand, the plaza and the other ground kept clear of lamps (the landmark's base), and
/// the footprint the harbour is laid along.
#[derive(Debug)]
pub struct Lit<'plan> {
    pub ground: &'plan Ground,
    pub pads: &'plan [Pad],
    pub ways: &'plan [Way],
    pub buildings: &'plan [Building],
    pub props: &'plan [Prop],
    pub solids: Vec<&'plan Solid>,
    pub plaza: [f64; 4],
    pub keep_off: &'plan [[f64; 4]],
    pub footprint: &'plan Footprint,
    /// Where the harbour's way meets the shore, if the city has one.
    pub harbour: Option<[f64; 2]>,
}

/// Whether a city is lit at night: Overlook's, standing; no other city's, and never a ruin.
#[must_use]
pub fn lit(city_id: &str, ruined: bool) -> bool {
    city_id == crate::hub::HUB_CITY && !ruined
}

/// Every light the city burns: the ways' lamps, then the harbour's lanterns and its mouth, each standing on the ground
/// or on the quay, clear of every solid, building, door and prop, of the plaza and the kept ground, and no nearer
/// another than LEAST_APART_M.
#[must_use]
pub fn lights(lit: &Lit) -> Vec<Light> {
    let mut kept: Vec<Light> = Vec::new();
    let mut taken = Buckets::default();
    let solids: Vec<[f64; 6]> = lit.solids.iter().map(|solid| solid.bounds()).collect();
    let mut standing = Buckets::default();
    for (number, bounds) in solids.iter().enumerate() {
        standing.insert([bounds[0], bounds[1]], [bounds[2], bounds[3]], number);
    }
    let mut buildings = Buckets::default();
    for (number, building) in lit.buildings.iter().enumerate() {
        let (low, high) = town::index::bounds(&building.corners);
        buildings.insert(low, high, number);
    }
    let mut props = Buckets::default();
    for (number, prop) in lit.props.iter().enumerate() {
        props.insert([prop.at[0], prop.at[1]], [prop.at[0], prop.at[1]], number);
    }
    let candidates = way_lamps(lit.ways).into_iter().chain(harbour_lights(lit.footprint, lit.harbour));
    for (place, kind, foot) in candidates {
        let up =
            foot.or_else(|| ground_under(lit.pads, place)).unwrap_or_else(|| lit.ground.height_at(place[0], place[1]));
        let kept_off = within(lit.plaza, place, PLAZA_CLEAR_M)
            || lit.keep_off.iter().any(|&bounds| within(bounds, place, CLEAR_M));
        let near = |reach: f64| ([place[0] - reach, place[1] - reach], [place[0] + reach, place[1] + reach]);
        let (low, high) = near(LEAST_APART_M);
        let crowded = taken.near(low, high).into_iter().any(|number: usize| {
            let light: &Light = &kept[number];
            let (east, south) = (light.at[0] - place[0], light.at[1] - place[1]);
            east * east + south * south < LEAST_APART_M * LEAST_APART_M
        });
        let (low, high) = near(BUILDING_CLEAR_M);
        let by_building = buildings.near(low, high).into_iter().any(|number| {
            let building = &lit.buildings[number];
            let door = [building.door[0] - place[0], building.door[1] - place[1]];
            door[0] * door[0] + door[1] * door[1] < BUILDING_CLEAR_M * BUILDING_CLEAR_M
                || off_ring(&building.corners, place) + BOX_OPEN_M < BUILDING_CLEAR_M
        });
        let (low, high) = near(PROP_CLEAR_M);
        let by_prop = props.near(low, high).into_iter().any(|number| {
            let at = lit.props[number].at;
            (at[0] - place[0]) * (at[0] - place[0]) + (at[1] - place[1]) * (at[1] - place[1])
                < PROP_CLEAR_M * PROP_CLEAR_M
        });
        let (low, high) = near(CLEAR_M);
        let near_solids: Vec<&Solid> = standing.near(low, high).into_iter().map(|number| lit.solids[number]).collect();
        if kept_off || crowded || by_building || by_prop || blocked(&near_solids, place, up) {
            continue;
        }
        taken.insert(place, place, kept.len());
        kept.push(Light { at: [place[0], place[1], up], kind });
    }
    kept
}

/// Whether a post standing on the ground at `up` would stand in a solid: one whose footprint (and CLEAR_M round it)
/// holds the post and which rises over the post's foot, low enough to meet the post. What it stands on is not one.
pub fn blocked(solids: &[&Solid], place: [f64; 2], up: f64) -> bool {
    solids.iter().any(|solid| {
        let [west, north, east, south, bottom, top] = solid.bounds();
        within([west, north, east, south], place, CLEAR_M) && top > up + 0.05 && bottom < up + 3.0
    })
}

/// Whether a rectangle (west, north, east, south), grown by `margin`, holds a point.
fn within(bounds: [f64; 4], place: [f64; 2], margin: f64) -> bool {
    let [west, north, east, south] = bounds;
    place[0] > west - margin && place[0] < east + margin && place[1] > north - margin && place[1] < south + margin
}

/// How far a point stands outside a ring of four corners in turn round it: 0 inside.
#[must_use]
pub fn off_ring(ring: &[[f64; 2]; 4], place: [f64; 2]) -> f64 {
    let side = |from: [f64; 2], to: [f64; 2]| {
        (to[0] - from[0]) * (place[1] - from[1]) - (to[1] - from[1]) * (place[0] - from[0])
    };
    let sides: Vec<f64> = (0..4).map(|at| side(ring[at], ring[(at + 1) % 4])).collect();
    if sides.iter().all(|&value| value >= 0.0) || sides.iter().all(|&value| value <= 0.0) {
        return 0.0;
    }
    (0..4).map(|at| to_segment(place, ring[at], ring[(at + 1) % 4])).fold(f64::INFINITY, f64::min)
}

/// The ground's level at a point: the last pad laid over it.
fn ground_under(pads: &[Pad], place: [f64; 2]) -> Option<f64> {
    pads.iter().rev().find(|pad| within(pad.bounds, place, 0.0)).map(|pad| pad.level_at(place[0], place[1]))
}

/// A light to place: where, what kind, and the height it stands at where the plan knows it (the quay's top), else
/// the ground's under it.
type Candidate = ([f64; 2], LightKind, Option<f64>);

/// Lamps along the ways: just in from both edges of a road in every `ROAD_EVERY_M`, from half a step along it, and
/// from its left edge of a street every `STREET_EVERY_M`; none along a lane.
fn way_lamps(ways: &[Way]) -> Vec<Candidate> {
    let mut found = Vec::new();
    for way in ways {
        let (every, sides): (f64, &[f64]) = match way.kind {
            WayKind::Road => (ROAD_EVERY_M, &[1.0, -1.0]),
            WayKind::Street => (STREET_EVERY_M, &[1.0]),
            WayKind::Lane => continue,
        };
        let out = way.width / 2.0 - EDGE_INSET_M;
        for (on_line, heading) in resampled(&way.points, every) {
            for &side in sides {
                let across = [-heading[1] * side, heading[0] * side];
                found.push((ahead(on_line, across, out), LightKind::Lamp, None));
            }
        }
    }
    found
}

/// The harbour's lights: lanterns along the quay's seaward edge, down both edges of every pier and at its head, and
/// the mouth's light on the heads of the two piers nearest the harbour, all at the quay's top.
fn harbour_lights(footprint: &Footprint, harbour: Option<[f64; 2]>) -> Vec<Candidate> {
    let mut found = Vec::new();
    let lantern = |place: [f64; 2], kind| (place, kind, Some(QUAY_TOP_M));
    for (from, to) in quay_runs(footprint) {
        let length = ((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1])).sqrt();
        let along = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
        let middle = [(from[0] + to[0]) / 2.0, (from[1] + to[1]) / 2.0];
        let toward = [middle[0] - footprint.centre[0], middle[1] - footprint.centre[1]];
        // the side away from the city's middle is the sea's
        let side = if -along[1] * toward[0] + along[0] * toward[1] >= 0.0 { 1.0 } else { -1.0 };
        let seaward = [-along[1] * side, along[0] * side];
        let count = (length / QUAY_EVERY_M).round().max(1.0);
        for step in 0..count as usize {
            let on_line = ahead(from, along, (step as f64 + 0.5) * length / count);
            found.push(lantern(ahead(on_line, seaward, QUAY_M / 2.0 - EDGE_INSET_M), LightKind::Lantern));
        }
    }
    let all = piers(footprint);
    let head = |pier: &crate::walls::Pier| ahead(pier.root, pier.direction, pier.length - 1.5);
    // The mouth: the two piers whose heads stand nearest the harbour.
    let mut nearest: Vec<(f64, usize)> = harbour
        .map(|at| {
            all.iter()
                .enumerate()
                .map(|(number, pier)| {
                    let end = head(pier);
                    ((end[0] - at[0]) * (end[0] - at[0]) + (end[1] - at[1]) * (end[1] - at[1]), number)
                })
                .collect()
        })
        .unwrap_or_default();
    nearest.sort_by(|a, b| a.0.total_cmp(&b.0));
    let mouth: Vec<usize> = nearest.iter().take(2).map(|&(_, number)| number).collect();
    for (number, pier) in all.iter().enumerate() {
        let across = [-pier.direction[1], pier.direction[0]];
        let edge = PIER_M / 2.0 - EDGE_INSET_M;
        let mut out = PIER_EVERY_M / 2.0;
        while out < pier.length - PIER_EVERY_M / 2.0 {
            for sign in [-1.0, 1.0] {
                let on_line = ahead(pier.root, pier.direction, out);
                found.push(lantern(ahead(on_line, across, edge * sign), LightKind::Lantern));
            }
            out += PIER_EVERY_M;
        }
        if mouth.contains(&number) {
            found.push(lantern(head(pier), LightKind::Mouth));
        } else {
            for sign in [-1.0, 1.0] {
                found.push(lantern(ahead(head(pier), across, edge * sign), LightKind::Lantern));
            }
        }
    }
    found
}

#[cfg(test)]
#[path = "lights_tests.rs"]
mod tests;
