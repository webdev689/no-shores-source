//! The sea room's chart, as its hostile ships read it: its continents' coasts, its nine waters with each island's
//! band of levels, and the friendly lanes, each leg of every route the traffic plans between the port cities, with the
//! traffic itself, whose ships the Grey Tithe attacks (`friendlies`).

use crate::sea::{Coast, leg_meets_land, on_land, whole};
use crate::sighting::{Chart, WaterHere};
use world::layout::Layout;
use world::traffic::{Port, Traffic};
use world::waters::{Holder, Waters};

/// The sea's waters, each continent's id and band, the lanes' legs, end to end, every leg the traffic sails (its
/// lanes', and its ways' from berth to berth), and the traffic that sails them.
#[derive(Debug)]
pub struct Charted {
    waters: Waters,
    ids: Vec<String>,
    bands: Vec<Option<(u8, u8)>>,
    lanes: Vec<[[f64; 2]; 2]>,
    pub(crate) sailed: Vec<[[f64; 2]; 2]>,
    pub traffic: Option<Traffic>,
    /// Whether each continent's sea is locked, by its index; none is with none listed.
    locked: Vec<bool>,
}

impl Charted {
    /// The waters of a layout, and the lanes between those of `ports` that are port cities: none with none.
    #[must_use]
    pub fn new(layout: &Layout, ports: &[Port]) -> Self {
        let waters = Waters::new(layout);
        let ids: Vec<String> = layout.continents.iter().map(|continent| continent.id.clone()).collect();
        let bands = ids.iter().map(|id| gear::world::island_levels(id)).collect();
        let traffic = (!ports.is_empty()).then(|| Traffic::new(layout, &waters, ports));
        let corner = |point: &world::geometry::Point| [point.x as f64, point.y as f64];
        let routes = || traffic.iter().flat_map(|traffic| traffic.routes.iter());
        let leg = |leg: &[world::geometry::Point]| [corner(&leg[0]), corner(&leg[1])];
        let lanes: Vec<_> = routes().flat_map(|route| route.path.windows(2)).map(leg).collect();
        let ways = routes().flat_map(|route| route.ways.iter()).flat_map(|way| way.path.windows(2)).map(leg);
        let sailed = lanes.iter().copied().chain(ways).collect();
        Charted { waters, ids, bands, lanes, sailed, traffic, locked: Vec::new() }
    }

    /// How far a point of sea lies from the nearest coast, metres; 0 on land.
    #[must_use]
    pub fn clearance(&self, at: [f64; 2]) -> f64 {
        self.waters.clearance(at)
    }

    /// The water at a point of sea; none on land.
    #[must_use]
    pub fn water(&self, at: [f64; 2]) -> Option<(world::waters::Water, Option<(u8, u8)>)> {
        let water = self.waters.water_at(at)?;
        Some((water, self.bands.get(water.continent).copied().flatten()))
    }

    /// Whether a point lies in Overlook's home waters.
    #[must_use]
    pub fn home(&self, at: [f64; 2]) -> bool {
        self.water(at).is_some_and(|(water, _)| water.holder == Holder::Home)
    }

    /// Locks the sea of every island `named` does not name.
    pub fn lock(&mut self, named: impl Fn(&str) -> bool) {
        self.locked = self.ids.iter().map(|id| !named(id)).collect();
    }

    /// Whether a point of sea lies in a locked sea, which no ship sails or travels into; none on land.
    #[must_use]
    pub fn locked(&self, at: [f64; 2]) -> bool {
        !self.locked.is_empty()
            && self.waters.water_at(at).is_some_and(|water| self.locked.get(water.continent).copied().unwrap_or(false))
    }

    /// Whether the sea of the continent at index `continent` is locked.
    #[must_use]
    pub fn sea_locked(&self, continent: usize) -> bool {
        self.locked.get(continent).copied().unwrap_or(false)
    }

    /// The id of the continent whose water a point of sea lies in, as the bounties name a water; none on land.
    #[must_use]
    pub fn water_id(&self, at: [f64; 2]) -> Option<&str> {
        self.ids.get(self.waters.water_at(at)?.continent).map(String::as_str)
    }
}

/// The chart a tick reads: the coasts the sea judges courses by, its waters and lanes, and its islands' coasts.
pub(crate) struct SeaChart<'sea> {
    pub coasts: &'sea [Coast],
    pub charted: &'sea Charted,
    pub islands: &'sea [&'sea Coast],
}

impl Chart for SeaChart<'_> {
    fn open(&self, from: [f64; 2], to: [f64; 2]) -> bool {
        // No step leads into home waters, nor within them unless away from their coast: one a fight among captains
        // left inside them sails out.
        let inward = self.charted.home(to)
            && (!self.charted.home(from) || self.charted.clearance(to) <= self.charted.clearance(from));
        !inward && self.clear(from, to)
    }

    fn clear(&self, from: [f64; 2], to: [f64; 2]) -> bool {
        match [whole(&from), whole(&to)] {
            [Some(from), Some(to)] => {
                let islands = crate::sea::islands::outside(self.islands.iter().copied(), Some(from));
                let islands = islands.iter().copied();
                !on_land(self.coasts, to)
                    && !leg_meets_land(self.coasts, from, to)
                    && !on_land(islands.clone(), to)
                    && !leg_meets_land(islands, from, to)
            }
            _ => false,
        }
    }

    fn water(&self, at: [f64; 2]) -> Option<WaterHere> {
        let (water, levels) = self.charted.water(at)?;
        Some(WaterHere { holder: water.holder, levels })
    }

    fn coast(&self, at: [f64; 2]) -> f64 {
        self.charted.waters.clearance(at)
    }

    fn lane(&self, at: [f64; 2]) -> Option<(f64, [f64; 2])> {
        let off = |&[from, to]: &[[f64; 2]; 2]| {
            let (along_x, along_y) = (to[0] - from[0], to[1] - from[1]);
            let length = (along_x * along_x + along_y * along_y).sqrt();
            let way = [along_x / length, along_y / length];
            let ahead = ((at[0] - from[0]) * way[0] + (at[1] - from[1]) * way[1]).clamp(0.0, length);
            let (gap_x, gap_y) = (at[0] - from[0] - ahead * way[0], at[1] - from[1] - ahead * way[1]);
            ((gap_x * gap_x + gap_y * gap_y).sqrt(), way)
        };
        let legs = self.charted.lanes.iter().filter(|[from, to]| from != to).map(off);
        legs.min_by(|one, other| one.0.total_cmp(&other.0))
    }
}

#[cfg(test)]
#[path = "chart_tests.rs"]
mod tests;
