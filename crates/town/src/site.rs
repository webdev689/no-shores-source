//! What a town grows on: the ground, read through [`Land`], and its site: its centre, how far it reaches, its ways in,
//! its heart and what it keeps off.

use land::ground::{Ground, WaterAt};

use crate::looks::Look;

/// The ground a town grows on: its height at a point, and whether water stands there. A pair of closures is one,
/// so tests grow towns on made-up ground; the land's own [`Ground`] is one too.
pub trait Land {
    /// The ground's height at a point, metres.
    fn height(&self, x: f64, y: f64) -> f64;
    /// Whether water, or ground too wet to build on, stands at a point.
    fn wet(&self, x: f64, y: f64) -> bool;
}

impl<Height: Fn(f64, f64) -> f64, Wet: Fn(f64, f64) -> bool> Land for (Height, Wet) {
    fn height(&self, x: f64, y: f64) -> f64 {
        (self.0)(x, y)
    }

    fn wet(&self, x: f64, y: f64) -> bool {
        (self.1)(x, y)
    }
}

impl Land for Ground {
    fn height(&self, x: f64, y: f64) -> f64 {
        self.height_at(x, y)
    }

    fn wet(&self, x: f64, y: f64) -> bool {
        self.water_at(x, y) != WaterAt::Dry
    }
}

/// A box square to the map, its lowest and highest corners.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Area {
    pub low: [f64; 2],
    pub high: [f64; 2],
}

impl Area {
    /// Whether a point lies in the box (its edges included).
    #[must_use]
    pub fn contains(&self, at: [f64; 2]) -> bool {
        (self.low[0]..=self.high[0]).contains(&at[0]) && (self.low[1]..=self.high[1]).contains(&at[1])
    }

    /// The box grown by `by` metres each way.
    #[must_use]
    pub fn grown(&self, by: f64) -> Self {
        Self { low: [self.low[0] - by, self.low[1] - by], high: [self.high[0] + by, self.high[1] + by] }
    }

    /// Its corners in turn round it.
    #[must_use]
    pub fn corners(&self) -> [[f64; 2]; 4] {
        let (low, high) = (self.low, self.high);
        [low, [high[0], low[1]], high, [low[0], high[1]]]
    }
}

/// How far a town reaches from its centre: the same every way, or along rays spread evenly round it, the first
/// toward +x and the rest turning toward +y.
#[derive(Debug, Clone, PartialEq)]
pub enum Reach {
    Radius(f64),
    Rays(Vec<f64>),
}

impl Reach {
    /// How far it reaches toward a direction (any length): the ray's nearest it, the largest dot product.
    #[must_use]
    pub fn toward(&self, direction: [f64; 2]) -> f64 {
        match self {
            Self::Radius(radius) => *radius,
            Self::Rays(rays) => {
                // the ray nearest its angle, the largest dot product, found without reading every ray
                if rays.is_empty() {
                    return 0.0;
                }
                let count = rays.len() as f64;
                let turns = libm::atan2(direction[1], direction[0]) / std::f64::consts::TAU * count;
                rays[(libm::round(turns).rem_euclid(count) as usize) % rays.len()]
            }
        }
    }

    /// Its farthest reach.
    #[must_use]
    pub fn most(&self) -> f64 {
        match self {
            Self::Radius(radius) => *radius,
            Self::Rays(rays) => rays.iter().copied().fold(0.0, f64::max),
        }
    }
}

/// Where a town grows. Points are the land's metres, x and y.
#[derive(Debug, Clone, PartialEq)]
pub struct Site {
    pub centre: [f64; 2],
    pub reach: Reach,
    /// Where the roads in meet its edge: its gates, or where a village's ways come in.
    pub ways_in: Vec<[f64; 2]>,
    /// The box its roads in end at: a city's plaza, a village's green.
    pub heart: Area,
    /// Where each way in's road ends instead of the heart, by the ways in's order: a city's forecourts, each at the
    /// foot of its own flight up to the heart. A way in past the list's end ends at the heart.
    pub heads: Vec<Area>,
    /// Boxes nothing is grown on: a landmark, a plaza that is not its heart.
    pub keep_off: Vec<Area>,
    pub seed: u32,
    /// What it grows into.
    pub kind: Settlement,
    /// The look its buildings wear, by its climate.
    pub look: Look,
    /// Where its harbour meets the water, if it has one: its warehouses stand by it and its plots stand close there.
    pub harbour: Option<[f64; 2]>,
    /// The share of its plots built at its heart, by the roads in and by the harbour; fewer toward its reach, the rest
    /// gardens. `CLOSE` for a village; a city sets its own.
    pub built: f64,
}

/// A close town's share of plots built at its heart.
pub const CLOSE: f64 = 0.9;

/// What a site grows into: a town (a city's streets and districts), a hamlet (a spine street between its ways in),
/// or one of the small places at a village's scale. A cave grows nothing: its mouth is its set piece's.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Settlement {
    Town,
    Hamlet,
    Farm,
    Keep,
    Graveyard,
    Coven,
    Shrine,
    Ruin,
    Cave,
}

impl Site {
    /// Whether a point lies within the town's reach, `margin` metres past it (inside it where negative).
    #[must_use]
    pub fn inside(&self, at: [f64; 2], margin: f64) -> bool {
        let offset = [at[0] - self.centre[0], at[1] - self.centre[1]];
        let out = (offset[0] * offset[0] + offset[1] * offset[1]).sqrt();
        out <= self.reach.toward(offset) + margin
    }

    /// Whether a point lies on what the town keeps off, grown by `by` metres.
    #[must_use]
    pub fn kept_off(&self, at: [f64; 2], by: f64) -> bool {
        self.keep_off.iter().any(|area| area.grown(by).contains(at))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_reach_of_rays_turns_from_x_toward_y() {
        let reach = Reach::Rays(vec![10.0, 20.0, 30.0, 40.0]);
        assert_eq!(reach.toward([5.0, 0.2]), 10.0);
        assert_eq!(reach.toward([0.1, 3.0]), 20.0);
        assert_eq!(reach.toward([-2.0, 0.0]), 30.0);
        assert_eq!(reach.toward([0.0, -1.0]), 40.0);
        assert_eq!(reach.most(), 40.0);
    }
}
