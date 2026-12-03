//! A town's or a hamlet's plots built: its services first, each on its best plot (World 2.0's services,
//! settlementGen.js 427-450): a market square ringed by shops in a town's market, a green at a hamlet's heart, a
//! tavern near the heart, a temple on high ground, a hamlet's shop, warehouses by a harbour; then each plot by its
//! district's shares, as many built as the town's density holds there, the rest gardens; and each way-side's run of
//! plots gathered as a quarter.

use serde::Serialize;

use crate::Draws;
use crate::districts::{District, Use};
use crate::kinds::{Kind, Trade};
use crate::plots::{Plot, SETBACK_M, corners};
use crate::rows::dense_reach;
use crate::site::{Land, Settlement};
use crate::standing::{Anchor, Front, Lot, Works, along, hypot};
use crate::ways::WayKind;

/// How many of its best plots a service tries.
const SERVICE_TRIES: usize = 8;
/// How many markets a town opens at most, and how far apart, metres.
const MARKETS: usize = 3;
const MARKETS_APART_M: f64 = 150.0;
/// How many warehouses stand by a harbour, and how near it a plot counts as by it, metres.
const WAREHOUSES: usize = 3;
const HARBOUR_NEAR_M: f64 = 60.0;
/// How much of the town's built share thins away by its reach.
const THIN: f64 = 0.7;
/// How much a city's built share thins from its dense middle's edge to its farthest reach.
const CITY_THIN: f64 = 0.2;
/// The share of a city's plots built just past its dense middle.
const CITY_OUTSKIRTS: f64 = 0.75;

/// A run of plots along one side of a way: its middle, its bounds (least and most corner) and its buildings.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Quarter {
    pub way: usize,
    pub side: i8,
    pub at: [f64; 2],
    pub bounds: [[f64; 2]; 2],
    pub buildings: Vec<usize>,
}

/// A plot as a lot.
fn lot_of(plot: &Plot) -> Lot {
    Lot {
        front: plot.front,
        facing: plot.facing,
        width: plot.width,
        depth: plot.depth,
        gap: SETBACK_M,
        fronts: Front::Way(plot.way),
        anchor: Anchor { district: plot.district, way: plot.way, sample: plot.sample, side: plot.side },
        abut: false,
    }
}

/// A lot grown at a plot's front, deep and wide enough for a kind's largest plan.
fn grown_lot(plot: &Plot, kind: Kind) -> Lot {
    let size = kind.size();
    Lot { width: size.width[1] + 1.0, depth: size.depth[1] + 1.0, ..lot_of(plot) }
}

fn middle_of(plot: &Plot) -> [f64; 2] {
    along(plot.front, plot.facing, -plot.depth / 2.0)
}

fn distance(one: [f64; 2], two: [f64; 2]) -> f64 {
    hypot(one[0] - two[0], one[1] - two[1])
}

/// A place in a quarter: its way, side and sample, the ground it covers, and its building.
type Place = ((usize, i8, usize), Vec<[f64; 2]>, Option<usize>);

/// What became of a plot.
#[derive(Debug, Clone, Copy, PartialEq)]
enum Fate {
    Open,
    Built(usize),
    Garden,
    Gone,
}

impl<L: Land> Works<'_, L> {
    /// Builds a town's or a hamlet's plots, a city's dense middle in rows first; its quarters. `district_at` names
    /// the district a row's building stands in.
    pub fn fill(&mut self, plots: &[Plot], district_at: &impl Fn([f64; 2]) -> District) -> Vec<Quarter> {
        let site = self.site;
        let heart = crate::yards::middle(&site.heart.corners());
        let mut fates = vec![Fate::Open; plots.len()];
        let mut draws = Draws::new(land::exact::hash32(&[i64::from(site.seed), 31]));
        if site.kind == Settlement::Town {
            self.markets(plots, heart, &mut draws);
        } else {
            self.green();
        }
        let near_heart = |at: usize| -distance(middle_of(&plots[at]), heart);
        self.serve(plots, &mut fates, Kind::Tavern, &near_heart, &mut draws);
        let heights: Vec<f64> = plots
            .iter()
            .map(|plot| {
                let at = middle_of(plot);
                self.land.height(at[0], at[1])
            })
            .collect();
        let by_height = |at: usize| heights[at];
        if !self.serve(plots, &mut fates, Kind::Temple, &by_height, &mut draws) && site.kind == Settlement::Hamlet {
            self.serve(plots, &mut fates, Kind::Chapel, &by_height, &mut draws);
        }
        if site.kind == Settlement::Hamlet {
            self.serve(plots, &mut fates, Kind::Shop(Trade::General), &near_heart, &mut draws);
        }
        if let Some(harbour) = site.harbour {
            for _ in 0..WAREHOUSES {
                let by_harbour = |at: usize| -distance(middle_of(&plots[at]), harbour);
                self.serve(plots, &mut fates, Kind::Warehouse, &by_harbour, &mut draws);
            }
        }
        self.terraces = if site.kind == Settlement::Town { self.rows(heart, district_at) } else { Vec::new() };
        let rows: Vec<usize> = self.terraces.iter().flatten().copied().collect();
        for (number, plot) in plots.iter().enumerate() {
            if fates[number] != Fate::Open {
                continue;
            }
            if self.taken(&plot.corners) {
                fates[number] = Fate::Gone;
                continue;
            }
            let mut draws = Draws::new(land::exact::hash32(&[i64::from(site.seed), 32, number as i64]));
            if !draws.chance(self.density(plot, heart)) {
                fates[number] = Fate::Garden;
                continue;
            }
            fates[number] = match plot.district.draw_use(draws.draw()) {
                Use::Graves => {
                    let inner = corners(middle_of(plot), plot.facing, plot.width / 2.0 - 1.0, plot.depth / 2.0 - 1.0);
                    self.graves(inner, &mut draws);
                    Fate::Garden
                }
                Use::Build(kind) => {
                    let kind = match kind {
                        Kind::Shop(_) => Kind::Shop(Trade::ALL[draws.whole(0, Trade::ALL.len() as u32 - 1) as usize]),
                        other => other,
                    };
                    let built = self
                        .stand(&lot_of(plot), kind, &mut draws)
                        .or_else(|| {
                            (kind != Kind::House)
                                .then(|| self.stand(&grown_lot(plot, kind), kind, &mut draws))
                                .flatten()
                        })
                        .or_else(|| self.stand(&lot_of(plot), Kind::House, &mut draws));
                    built.map_or(Fate::Garden, Fate::Built)
                }
            };
        }
        self.gardens =
            plots.iter().zip(&fates).filter(|(_, fate)| **fate == Fate::Garden).map(|(plot, _)| plot.corners).collect();
        self.quarters(plots, &fates, &rows)
    }

    /// The share of plots built about a plot: every one in a city's dense middle; past it the town's, thinning
    /// toward its reach (a city's farthest), half as fast along the roads in and by the harbour.
    fn density(&self, plot: &Plot, heart: [f64; 2]) -> f64 {
        let site = self.site;
        let at = middle_of(plot);
        if distance(at, heart) <= dense_reach(site) {
            return 1.0;
        }
        let offset = [at[0] - site.centre[0], at[1] - site.centre[1]];
        let mut out = if site.kind == Settlement::Town {
            // a city thins from its dense middle's edge out to its farthest reach, so its shore stands as close
            let dense = dense_reach(site);
            ((distance(at, heart) - dense) / (site.reach.most() - dense).max(1.0)).clamp(0.0, 1.0)
        } else {
            (hypot(offset[0], offset[1]) / site.reach.toward(offset)).min(1.0)
        };
        // a town's roads in, or a hamlet's ways in (its only streets)
        let kind = self.ways.list[plot.way].kind;
        let by_road = kind == WayKind::Road || (site.kind == Settlement::Hamlet && kind == WayKind::Street);
        if by_road || site.harbour.is_some_and(|harbour| distance(at, harbour) < HARBOUR_NEAR_M) {
            out /= 2.0;
        }
        if site.kind == Settlement::Town {
            return site.built * (CITY_OUTSKIRTS - CITY_THIN * out);
        }
        site.built * (1.0 - THIN * out)
    }

    /// A town's market squares: in its market districts, by its roads and streets, nearest its heart first.
    fn markets(&mut self, plots: &[Plot], heart: [f64; 2], draws: &mut Draws) {
        let mut order: Vec<usize> = (0..plots.len())
            .filter(|&at| plots[at].district == District::Market && self.ways.list[plots[at].way].kind != WayKind::Lane)
            .collect();
        order.sort_by(|&one, &two| distance(plots[one].front, heart).total_cmp(&distance(plots[two].front, heart)));
        let mut opened: Vec<([f64; 2], usize)> = Vec::new();
        for at in order {
            let plot = &plots[at];
            if opened.len() == MARKETS
                || opened.iter().any(|&(front, way)| way == plot.way || distance(front, plot.front) < MARKETS_APART_M)
            {
                continue;
            }
            if self.market(plot.front, plot.facing, plot.way, plot.district, draws).is_some() {
                opened.push((plot.front, plot.way));
            }
        }
    }

    /// A service on the best of the open plots by `score` that holds it (its own lot, else one grown for it).
    /// Whether it stood.
    fn serve(
        &mut self,
        plots: &[Plot],
        fates: &mut [Fate],
        kind: Kind,
        score: &dyn Fn(usize) -> f64,
        draws: &mut Draws,
    ) -> bool {
        let mut order: Vec<usize> = (0..plots.len()).filter(|&at| fates[at] == Fate::Open).collect();
        order.sort_by(|&one, &two| score(two).total_cmp(&score(one)).then(one.cmp(&two)));
        for at in order.into_iter().take(SERVICE_TRIES) {
            let plot = &plots[at];
            if let Some(built) =
                self.stand(&lot_of(plot), kind, draws).or_else(|| self.stand(&grown_lot(plot, kind), kind, draws))
            {
                fates[at] = Fate::Built(built);
                return true;
            }
        }
        false
    }

    /// Each way-side's runs of plots (and each square's ring of shops) as quarters, with the buildings on them.
    fn quarters(&self, plots: &[Plot], fates: &[Fate], rows: &[usize]) -> Vec<Quarter> {
        let mut places: Vec<Place> = Vec::new();
        for &number in rows {
            let Anchor { way, side, sample, .. } = self.buildings[number].anchor;
            places.push(((way, side, sample), self.buildings[number].corners.to_vec(), Some(number)));
        }
        for (plot, fate) in plots.iter().zip(fates) {
            let key = (plot.way, plot.side, plot.sample);
            match *fate {
                Fate::Built(building) => {
                    let mut ground = plot.corners.to_vec();
                    ground.extend(self.buildings[building].corners);
                    places.push((key, ground, Some(building)));
                }
                Fate::Garden | Fate::Open => places.push((key, plot.corners.to_vec(), None)),
                Fate::Gone => {}
            }
        }
        for (number, building) in self.buildings.iter().enumerate() {
            if let Front::Square(_) = building.front {
                let anchor = building.anchor;
                places.push(((anchor.way, 0, anchor.sample), building.corners.to_vec(), Some(number)));
            }
        }
        places.sort_by_key(|place| place.0);
        let mut quarters: Vec<Quarter> = Vec::new();
        let mut last: Option<(usize, i8, usize)> = None;
        for ((way, side, sample), ground, building) in places {
            let joins = last.is_some_and(|(was_way, was_side, was_sample)| {
                was_way == way && was_side == side && sample <= was_sample + 1
            });
            if !joins {
                quarters.push(Quarter {
                    way,
                    side,
                    at: [0.0, 0.0],
                    bounds: [ground[0], ground[0]],
                    buildings: Vec::new(),
                });
            }
            let quarter = quarters.last_mut().expect("a quarter was just begun");
            for point in ground {
                quarter.bounds[0] = [quarter.bounds[0][0].min(point[0]), quarter.bounds[0][1].min(point[1])];
                quarter.bounds[1] = [quarter.bounds[1][0].max(point[0]), quarter.bounds[1][1].max(point[1])];
            }
            quarter.buildings.extend(building);
            last = Some((way, side, sample));
        }
        for quarter in &mut quarters {
            let [low, high] = quarter.bounds;
            quarter.at = [crate::hundredth((low[0] + high[0]) / 2.0), crate::hundredth((low[1] + high[1]) / 2.0)];
            quarter.bounds = [low.map(crate::hundredth), high.map(crate::hundredth)];
        }
        quarters
    }
}
