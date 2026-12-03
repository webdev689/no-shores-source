//! The town a city grows on its ground (`town::grown`): its roads in from the gates and the harbour, each to its own
//! forecourt at the foot of its flight up to the platform, its streets and lanes along the hills and the shore, and its
//! districts' buildings on their plots; then what the page and the server read of it: the buildings and the yards'
//! props as pieces, and the town's stands (plinths, podiums, stairs, walls) as the city's solids.

use crate::footprint::{Footprint, RAYS};
use crate::solids::{Material, Shape, Solid};
use serde::Serialize;
use town::footings::{Stand, StandKind};
use town::grown::{Town, grow};
use town::looks::Look;
use town::site::{Area, Land, Reach, Settlement, Site};

/// How far inside its wall a city's town keeps, metres: the wall's thickness and a walk along its foot.
const WALL_CLEAR_M: f64 = 12.0;
/// How far below the lowest ground a city's plinth or podium runs, metres, so no slope shows under it.
pub const FOOT_SUNK_M: f64 = 3.0;
/// The share of a city's plots built at its heart, thinning to the wall: every one, so a port city stands about as
/// many houses as the owner asked for.
pub const BUILT: f64 = 1.0;

/// A model the page stands where the plan says (the `Piece` the page reads): a building of the town or a prop of its
/// yards, its origin (east, south, up) and its yaw, degrees clockwise from north.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Piece {
    pub model: u32,
    pub building: bool,
    pub at: [f64; 3],
    pub yaw: f64,
}

/// What a city's town grows from: its footprint, its ways in (the gates, then the harbour road's start), the forecourt
/// each way in's road ends at (the heart's own box for one with none), the landmark's base as its heart, what it keeps
/// off, its look, its harbour and its seed.
#[derive(Debug)]
pub struct Grounds<'plan> {
    pub footprint: &'plan Footprint,
    pub ways_in: Vec<[f64; 2]>,
    pub heads: Vec<[f64; 4]>,
    pub base: [f64; 4],
    pub keep_off: Vec<[f64; 4]>,
    pub look: Look,
    pub harbour: Option<[f64; 2]>,
    pub seed: u32,
}

/// A box (west, north, east, south) as the town's area.
#[must_use]
pub fn area(bounds: [f64; 4]) -> Area {
    Area { low: [bounds[0], bounds[1]], high: [bounds[2], bounds[3]] }
}

/// The town's site: the footprint's rays as its reach, `WALL_CLEAR_M` short of the wall. The footprint's rays turn
/// clockwise from north; the town's from +x toward +y, a quarter turn on.
#[must_use]
pub fn site(grounds: &Grounds) -> Site {
    let rays = (0..RAYS).map(|ray| (grounds.footprint.rays[(ray + RAYS / 4) % RAYS].reach - WALL_CLEAR_M).max(0.0));
    Site {
        centre: grounds.footprint.centre,
        reach: Reach::Rays(rays.collect()),
        ways_in: grounds.ways_in.clone(),
        heart: area(grounds.base),
        heads: grounds.heads.iter().copied().map(area).collect(),
        keep_off: grounds.keep_off.iter().copied().map(area).collect(),
        seed: grounds.seed,
        kind: Settlement::Town,
        look: grounds.look,
        harbour: grounds.harbour,
        built: BUILT,
    }
}

/// Grows the city's town on its land, its districts by `district_at`.
pub fn town(grounds: &Grounds, land: &impl Land, district_at: impl Fn([f64; 2]) -> town::districts::District) -> Town {
    grow(&site(grounds), land, district_at)
}

/// The town's buildings and its yards' props as the page's pieces.
#[must_use]
pub fn pieces(town: &Town) -> Vec<Piece> {
    let buildings = town.buildings.iter().map(|building| Piece {
        model: building.plan,
        building: true,
        at: building.at,
        yaw: building.yaw,
    });
    let props = town.props.iter().map(|prop| Piece { model: prop.model, building: false, at: prop.at, yaw: prop.yaw });
    buildings.chain(props).collect()
}

/// The town's stands as the city's solids, in their order: a plinth or podium run `FOOT_SUNK_M` under the lowest
/// ground, as the terraces' walls are; a flight of stairs a block leaned from its door's sill to its foot; a wall a
/// block.
#[must_use]
pub fn solids(town: &Town) -> Vec<Solid> {
    let mut before: Option<&Stand> = None;
    town.stands
        .iter()
        .map(|stand| {
            let solid = solid(stand, before);
            before = Some(stand);
            solid
        })
        .collect()
}

/// A stand as a solid; a flight of stairs follows its building's footing, `before`, whose top is the sill.
#[must_use]
pub fn solid(stand: &Stand, before: Option<&Stand>) -> Solid {
    let turn = stand.turn.to_radians();
    let [x, y, z] = stand.at;
    let [across, deep, high] = stand.size;
    let block = |bottom: f64, height: f64, material| {
        Solid::upright(Shape::Block, [x, y, bottom], [across, deep, height], material).turned(turn)
    };
    match stand.kind {
        StandKind::Plinth | StandKind::Podium => block(z - FOOT_SUNK_M, high + FOOT_SUNK_M, Material::Stone),
        StandKind::Wall => block(z, high, Material::Stone),
        StandKind::Stairs => {
            // Its depth runs along the turned -z, from its door out toward its way: high at the door, unless the
            // land at its foot stands over the sill.
            let (sine, cosine) = land::exact::sin_cos(turn);
            let out = [-sine, cosine];
            let ends = [
                [x - out[0] * deep / 2.0, y - out[1] * deep / 2.0],
                [x + out[0] * deep / 2.0, y + out[1] * deep / 2.0],
            ];
            let sill = before.map_or(z + high, |footing| footing.at[2] + footing.size[2]);
            let tops = if sill > z + high / 2.0 { [z + high, z] } else { [z, z + high] };
            crate::ramps::leaned(ends[0], ends[1], tops, high.max(0.2), across)
        }
    }
}
