//! A town grown on its ground: its roads in from each way in to its heart, the streets off them, the lanes off those,
//! and the plots along them all. Buildings, footings and yards are a later stage's.

use serde::Serialize;

use crate::costs::Grid;
pub use crate::plots::Plot;
use crate::plots::plots;
use crate::site::{Land, Site};
use crate::streets::{Marcher, SPACING_M};
pub use crate::ways::{Way, WayKind};
use crate::ways::{Ways, resampled, road_in};

/// What a town grows: its ways (the roads in first, one a way in that reaches the heart, in the ways in's order;
/// then the streets; then the lanes) and its plots.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Town {
    pub ways: Vec<Way>,
    pub plots: Vec<Plot>,
}

/// Grows a town on its site: `district_at` names the district a point stands in, a small number (a village has one).
pub fn grow(site: &Site, land: &impl Land, district_at: impl Fn([f64; 2]) -> u8) -> Town {
    let grid = Grid::new(site, land);
    let mut ways = Ways::default();
    for &gate in &site.ways_in {
        if let Some(road) = road_in(&grid, site, land, gate) {
            ways.add(road);
        }
    }
    let marcher = Marcher { site, land, district_at: &district_at };
    // Streets off the roads, then lanes off the streets: each off its parent's samples, both sides, square to it.
    for (parent_kind, kind, least) in [(WayKind::Road, WayKind::Street, 2), (WayKind::Street, WayKind::Lane, 4)] {
        let parents: Vec<usize> = (0..ways.list.len())
            .filter(|&at| ways.list[at].kind == parent_kind && ways.list[at].points.len() >= least)
            .collect();
        for parent in parents {
            let width = ways.list[parent].width;
            let samples = resampled(&ways.list[parent].points, SPACING_M);
            for (at, heading) in samples.into_iter().skip(1) {
                for side in [1.0, -1.0] {
                    let normal = [side * -heading[1], side * heading[0]];
                    let off = width / 2.0 + 1.0;
                    let start = [at[0] + normal[0] * off, at[1] + normal[1] * off];
                    if let Some(way) = marcher.march(&ways, start, normal, kind, parent) {
                        ways.add(way);
                    }
                }
            }
        }
    }
    let plots = plots(site, land, &ways, &district_at);
    Town { ways: ways.list, plots }
}
