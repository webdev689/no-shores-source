//! A region's hub town, laid out by hand: its streets, houses, keepers and townsfolk, each placed in a frame of its
//! own (metres east and south of its centrepiece) and moved onto its drawn node in the world. The town's ground is
//! the land's, sculpted by the layout to the floors the town names, so every built thing stands on its level.

mod gate;
mod houses;
mod oak;
mod underbough;
mod underbough_folk;
mod yards;

use crate::social::Social;
use land::ground::Ground;
use town::grown::Way;

/// A town's hand-laid plan in the world: its social space; its dell's floor as capsules `[x1, y1, x2, y2, half]`
/// (world metres) for the layout's sculpt to leave at the land's level; its earth paths and yards, laid as a village's
/// lanes are; and the trodden earth fraying from its flagstones into the grass, painted on the ground only.
#[derive(Debug, Clone, PartialEq)]
pub struct ExploreHub {
    pub social: Social,
    pub floors: Vec<[f64; 5]>,
    pub ways: Vec<Way>,
    pub verges: Vec<Way>,
}

/// The town drawn as node `id` with its ring and spawns, laid on `ground`; None for an id with no town.
#[must_use]
pub fn lay(id: &str, ground: &Ground, ring: &[[f64; 2]], spawns: &[[f64; 2]]) -> Option<ExploreHub> {
    match id {
        "underbough" => Some(underbough::underbough(ground, ring, spawns)),
        _ => None,
    }
}

/// A ring's bounds: west, north, east, south.
fn ring_bounds(ring: &[[f64; 2]]) -> [f64; 4] {
    ring.iter().fold([f64::MAX, f64::MAX, f64::MIN, f64::MIN], |[west, north, east, south], &[x, y]| {
        [west.min(x), north.min(y), east.max(x), south.max(y)]
    })
}

/// A point `out` metres from the origin along a bearing (degrees from east toward south, as the town's frame runs).
fn polar(out: f64, bearing: f64) -> [f64; 2] {
    let radians = bearing.to_radians();
    [out * libm::cos(radians), out * libm::sin(radians)]
}

/// A direction's bearing, radians clockwise from north: what a post's facing is.
fn bearing_of(direction: [f64; 2]) -> f64 {
    libm::atan2(direction[0], -direction[1])
}

/// Everything laid in a town's own frame moved by `by` onto the world: its solids and their grains, its keepers, its
/// townsfolk's ways and posts, its plants, its places, its floors, and its laid and trodden ground. Its ring and spawns
/// are the drawn ones, already there.
fn moved(social: &mut Social, floors: &mut [[f64; 5]], (ways, verges): (&mut [Way], &mut [Way]), by: [f64; 2]) {
    let shift = |at: &mut [f64; 2]| {
        at[0] += by[0];
        at[1] += by[1];
    };
    for solid in &mut social.solids {
        solid.at[0] += by[0];
        solid.at[1] += by[1];
    }
    social.grains.iter_mut().for_each(|grain| shift(&mut grain.middle));
    for station in &mut social.stations {
        shift(&mut station.keeper);
        shift(&mut station.counter);
    }
    social.ways.points.iter_mut().for_each(|point| shift(&mut point.at));
    social.posts.iter_mut().for_each(|post| shift(&mut post.at));
    for plant in &mut social.plants {
        plant.at[0] += by[0];
        plant.at[1] += by[1];
    }
    social.areas.iter_mut().for_each(|area| shift(&mut area.at));
    for point in ways.iter_mut().chain(verges.iter_mut()).flat_map(|way| way.points.iter_mut()) {
        point[0] += by[0];
        point[1] += by[1];
    }
    for floor in floors {
        floor[0] += by[0];
        floor[1] += by[1];
        floor[2] += by[0];
        floor[3] += by[1];
    }
}

#[cfg(test)]
mod tests;
