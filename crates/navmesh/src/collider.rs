//! What a navmesh is baked from: blocks standing on the ground, and ramps. Their tops, and the ground between them,
//! are also the heights a path rides.

use movement::{Block, Terrain};

/// How far past a footprint's edge a path's waypoint still stands on it, as a share of the point's distance from the
/// origin: far more than a rounding of a coordinate that large, far less than a cell.
const EDGE_SHARE: f64 = 1e-12;

/// How far past a footprint's edge a path's waypoint at (x, y) still stands on it, metres (`EDGE_SHARE`): a mesh's
/// corner on a cell's edge, where a dungeon's slab ends, comes back from the grid a rounding's width either side of
/// it. The bake's own lookups take edges exactly (0), so a lower floor's corner by a slab is never read as the slab.
#[must_use]
pub(crate) fn rounding(x: f64, y: f64) -> f64 {
    EDGE_SHARE * x.abs().max(y.abs()).max(1.0)
}

/// The way a ramp rises: from its footprint's west edge to its east edge, or from its north edge to its south.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Rise {
    East,
    South,
}

/// A ramp: a footprint (x east, y south, metres) whose top rises in a plane from `low` at the footprint's minimum
/// the way it `rises` to `high` at its maximum. It stands solid from the ground beneath it up to the plane.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Ramp {
    pub min_x: f64,
    pub min_y: f64,
    pub max_x: f64,
    pub max_y: f64,
    pub rises: Rise,
    pub low: f64,
    pub high: f64,
}

/// One solid thing on the course.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Collider {
    Block(Block),
    Ramp(Ramp),
}

impl From<Block> for Collider {
    fn from(block: Block) -> Self {
        Self::Block(block)
    }
}

impl Collider {
    /// The footprint: min x, min y, max x, max y.
    pub(crate) fn footprint(&self) -> [f64; 4] {
        match self {
            Self::Block(block) => [block.min_x, block.min_y, block.max_x, block.max_y],
            Self::Ramp(ramp) => [ramp.min_x, ramp.min_y, ramp.max_x, ramp.max_y],
        }
    }

    /// The highest point of its top.
    pub(crate) fn highest(&self) -> f64 {
        match self {
            Self::Block(block) => block.top,
            Self::Ramp(ramp) => ramp.low.max(ramp.high),
        }
    }

    /// Its underside: a block's, which may stand over the ground as a roof or a deck does; a ramp stands on the
    /// ground, so it has none above it.
    pub(crate) fn underside(&self) -> f64 {
        match self {
            Self::Block(block) => block.bottom,
            Self::Ramp(_) => f64::NEG_INFINITY,
        }
    }

    /// Whether its top is shallow enough to walk: a block's always is, a ramp's within `max_slope` rise over run.
    pub(crate) fn walkable_top(&self, max_slope: f64) -> bool {
        match self {
            Self::Block(_) => true,
            Self::Ramp(ramp) => {
                let run = match ramp.rises {
                    Rise::East => ramp.max_x - ramp.min_x,
                    Rise::South => ramp.max_y - ramp.min_y,
                };
                ((ramp.high - ramp.low) / run).abs() <= max_slope
            }
        }
    }

    /// The height of its top at (x, y): a block's top, or the ramp's plane there, held to its ends.
    pub(crate) fn surface(&self, x: f64, y: f64) -> f64 {
        match self {
            Self::Block(block) => block.top,
            Self::Ramp(ramp) => {
                let along = match ramp.rises {
                    Rise::East => (x - ramp.min_x) / (ramp.max_x - ramp.min_x),
                    Rise::South => (y - ramp.min_y) / (ramp.max_y - ramp.min_y),
                };
                let t = along.clamp(0.0, 1.0);
                ramp.low + (ramp.high - ramp.low) * t
            }
        }
    }

    /// Whether (x, y) is on its footprint, edges included, to within `edge` past them.
    fn covers(&self, x: f64, y: f64, edge: f64) -> bool {
        let [min_x, min_y, max_x, max_y] = self.footprint();
        !(x < min_x - edge || x > max_x + edge || y < min_y - edge || y > max_y + edge)
    }
}

/// The surface a body stands on at (x, y): of the tops over it and not under the ground, and the ground where nothing
/// stands on it, the one nearest `near` (a poly's own level, so a floor under an overhang or a deck is not taken for
/// the one above it); the tallest when `near` is none; the ground when no top is over it. A footprint is over (x, y)
/// to within `edge` past its edges.
pub(crate) fn surface_near(
    colliders: &[Collider],
    ground: &dyn Terrain,
    (x, y, edge): (f64, f64, f64),
    near: Option<f64>,
) -> f64 {
    let floor = ground.height_at(x, y);
    let Some(near) = near else { return surface_top(colliders, floor, (x, y, edge)) };
    let mut found = None;
    let mut best = f64::INFINITY;
    let mut ground_open = true;
    for collider in colliders.iter().filter(|collider| collider.covers(x, y, edge)) {
        let top = collider.surface(x, y);
        if top < floor {
            continue;
        }
        ground_open &= collider.underside() > floor;
        let off = (top - near).abs();
        if off < best {
            best = off;
            found = Some(top);
        }
    }
    match found {
        Some(top) if !ground_open || best <= (floor - near).abs() => top,
        _ => floor,
    }
}

/// The tallest top over (x, y), never below the ground there, at `floor`.
fn surface_top(colliders: &[Collider], floor: f64, (x, y, edge): (f64, f64, f64)) -> f64 {
    let tallest = colliders
        .iter()
        .filter(|collider| collider.covers(x, y, edge))
        .fold(f64::NEG_INFINITY, |tallest, collider| tallest.max(collider.surface(x, y)));
    if tallest == f64::NEG_INFINITY { floor } else { tallest.max(floor) }
}

#[cfg(test)]
#[path = "collider_tests.rs"]
mod collider_tests;
