//! A town grown on its ground: its roads in from each way in to its heart, the streets off them, the lanes off those,
//! the plots along them all, and what stands on them (`built`, `standing`, `footings`, `yards`); or one of the small
//! places at a village's scale at the end of its path (`outposts`).

use serde::Serialize;

pub use crate::built::Quarter;
use crate::costs::Grid;
use crate::districts::District;
pub use crate::footings::{Footing, Stand, StandKind};
pub use crate::plots::Plot;
use crate::plots::plots;
pub use crate::props::Prop;
use crate::site::{Land, Settlement, Site};
use crate::standing::Works;
pub use crate::standing::{Anchor, Building, Front};
use crate::streets::{Marcher, SPACING_M};
pub use crate::ways::{Way, WayKind};
use crate::ways::{Ways, resampled, road_in};
pub use crate::yards::{Square, SquareKind};

/// The farthest a hamlet reaches before lanes branch off its spine, metres.
const HAMLET_LANES_M: f64 = 100.0;

/// What a town grows: its ways (the roads in first, one a way in that reaches the heart, in the ways in's order, a
/// hamlet's first two joined as its spine; then the streets; then the lanes), its plots, its squares and fields, its
/// buildings, its yards' props, its stands (footings, stairs and walls), its quarters, and its gardens.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
pub struct Town {
    pub ways: Vec<Way>,
    pub plots: Vec<Plot>,
    pub squares: Vec<Square>,
    pub buildings: Vec<Building>,
    pub props: Vec<Prop>,
    pub stands: Vec<Stand>,
    pub quarters: Vec<Quarter>,
    /// The plots left unbuilt, each its four corners: a city's plan names them for the page (`city::Plan`).
    #[serde(skip)]
    pub gardens: Vec<[[f64; 2]; 4]>,
    /// A city's dense middle's terraces: runs of its buildings' numbers standing wall to wall (`rows`).
    #[serde(skip)]
    pub terraces: Vec<Vec<usize>>,
}

/// Grows a town on its site: `district_at` names the district a point stands in (a village stands in one). A cave
/// grows nothing.
pub fn grow(site: &Site, land: &impl Land, district_at: impl Fn([f64; 2]) -> District) -> Town {
    if site.kind == Settlement::Cave {
        return Town::default();
    }
    let gathered = matches!(site.kind, Settlement::Town | Settlement::Hamlet);
    let grid = Grid::new(site, land);
    let mut ways = Ways::default();
    let kind_in = match site.kind {
        Settlement::Town => WayKind::Road,
        Settlement::Hamlet => WayKind::Street,
        _ => WayKind::Lane,
    };
    // a small place has one path, in from its first way in
    let gates = if gathered { &site.ways_in[..] } else { &site.ways_in[..site.ways_in.len().min(1)] };
    let mut roads: Vec<Way> = gates
        .iter()
        .enumerate()
        .filter_map(|(number, &gate)| match site.heads.get(number) {
            Some(&head) => {
                // its head is its heart, no longer ground it keeps off
                let keep_off = site.keep_off.iter().copied().filter(|&area| area != head).collect();
                road_in(&grid, &Site { heart: head, keep_off, ..site.clone() }, land, gate, kind_in)
            }
            None => road_in(&grid, site, land, gate, kind_in),
        })
        .collect();
    if site.kind == Settlement::Hamlet && roads.len() >= 2 {
        // a hamlet's spine: in from its first way in to its green, and on out to its second
        let second = roads.remove(1);
        roads[0].points.extend(second.points.iter().rev());
        roads[0].points.dedup();
    }
    for road in roads {
        ways.add(road);
    }
    let marcher = Marcher { site, land, district_at: &district_at };
    // Streets off the roads, then lanes off the streets: each off its parent's samples, both sides, square to it. A
    // hamlet has no roads, and lanes only where it is large; the small places have their paths alone.
    let pairs: &[(WayKind, WayKind, usize)] = match site.kind {
        Settlement::Town => &[
            (WayKind::Road, WayKind::Street, 2),
            (WayKind::Street, WayKind::Lane, 4),
            (WayKind::Lane, WayKind::Lane, 4),
        ],
        Settlement::Hamlet if site.reach.most() >= HAMLET_LANES_M => &[(WayKind::Street, WayKind::Lane, 4)],
        _ => &[],
    };
    for &(parent_kind, kind, least) in pairs {
        let parents: Vec<usize> = (0..ways.list.len())
            .filter(|&at| ways.list[at].kind == parent_kind && ways.list[at].points.len() >= least)
            .collect();
        for parent in parents {
            let width = ways.list[parent].width;
            for (at, heading) in parent_samples(site, &marcher, &ways.list[parent].points) {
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
    let plots = if gathered { plots(site, land, &ways, &district_at) } else { Vec::new() };
    let mut works = Works::new(site, land, &ways);
    let quarters = if gathered {
        works.fill(&plots, &district_at)
    } else {
        works.outpost(site.kind);
        Vec::new()
    };
    let Works { buildings, stands, props, squares, gardens, terraces, .. } = works;
    Town { ways: ways.list, plots, squares, buildings, props, stands, quarters, gardens, terraces }
}

/// Where the streets off a parent way start, past its first point: `SPACING_M` apart, or a city's wider spacing in its
/// dense middle (`Marcher::spacing`).
fn parent_samples<L: Land, D: Fn([f64; 2]) -> District>(
    site: &Site,
    marcher: &Marcher<'_, L, D>,
    points: &[[f64; 3]],
) -> Vec<([f64; 2], [f64; 2])> {
    if site.kind != Settlement::Town {
        return resampled(points, SPACING_M).into_iter().skip(1).collect();
    }
    let step = SPACING_M / 4.0;
    let mut last = 0.0;
    let mut out = Vec::new();
    for (number, sample) in resampled(points, step).into_iter().enumerate().skip(1) {
        let along = number as f64 * step;
        if along - last >= marcher.spacing(sample.0) - 1e-9 {
            last = along;
            out.push(sample);
        }
    }
    out
}
