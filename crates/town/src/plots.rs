//! The plots: rectangles both sides of every way, turned square to it and sampled along it (World 2.0's plots,
//! settlementGen.js 418-440), each kept off every way, off the others, off water and off what the town keeps off.

use serde::Serialize;

use crate::districts::District;
use crate::index::{Buckets, bounds};
use crate::site::{Land, Site};
use crate::ways::{Ways, to_segment};
use crate::{Draws, hundredth};

/// A plot's width along its way and depth back from it, metres (World 2.0's Breton towns').
const WIDTH_M: [f64; 2] = [8.0, 14.0];
const DEPTH_M: [f64; 2] = [10.0, 18.0];
/// How far apart along its way a way's plots are sampled, metres.
pub(crate) const SAMPLE_M: f64 = (WIDTH_M[0] + WIDTH_M[1]) / 2.0 + 2.0;
/// How far a plot's front stands back from its way's edge, metres.
pub(crate) const SETBACK_M: f64 = 1.0;
/// How far a plot keeps from another, each grown by this, metres.
const APART_M: f64 = 1.0;
/// How far past a way's edge a plot keeps, metres.
const OFF_WAY_M: f64 = 0.2;
/// The ground's wetness is read over each plot at most this far apart, metres: water narrower than it may pass
/// between the reads.
const WET_READ_M: f64 = 2.0;

/// A plot: a rectangle turned to its way, its front toward it.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Plot {
    /// The way it fronts (its number among the town's ways), its sample along it (a plot's width apart from the
    /// way's start), and its side of it (1 its left, -1 its right).
    pub way: usize,
    pub sample: usize,
    pub side: i8,
    /// Its corners in turn round it: the front and back of one side, then the back and front of the other.
    pub corners: [[f64; 2]; 4],
    /// The middle of its front, a metre back from its way's edge, and the unit heading from it toward the way.
    pub front: [f64; 2],
    pub facing: [f64; 2],
    pub width: f64,
    pub depth: f64,
    pub district: District,
}

/// A rectangle's corners in turn round it, from its centre, its facing (a unit vector) and its half sizes.
pub(crate) fn corners(centre: [f64; 2], facing: [f64; 2], half_width: f64, half_depth: f64) -> [[f64; 2]; 4] {
    let across = [-facing[1], facing[0]];
    [[1.0, 1.0], [1.0, -1.0], [-1.0, -1.0], [-1.0, 1.0]].map(|[a, b]| {
        [
            centre[0] + across[0] * half_width * a + facing[0] * half_depth * b,
            centre[1] + across[1] * half_width * a + facing[1] * half_depth * b,
        ]
    })
}

/// Whether two convex rings of four overlap, by the separating axis of each one's sides.
#[must_use]
pub fn overlap(first: &[[f64; 2]; 4], second: &[[f64; 2]; 4]) -> bool {
    for ring in [first, second] {
        for k in 0..4 {
            let (from, to) = (ring[k], ring[(k + 1) % 4]);
            let axis = [to[1] - from[1], from[0] - to[0]];
            let project = |shape: &[[f64; 2]; 4]| {
                let values = shape.map(|point| point[0] * axis[0] + point[1] * axis[1]);
                (
                    values.iter().copied().fold(f64::INFINITY, f64::min),
                    values.iter().copied().fold(f64::NEG_INFINITY, f64::max),
                )
            };
            let ((low, high), (other_low, other_high)) = (project(first), project(second));
            if high <= other_low || other_high <= low {
                return false;
            }
        }
    }
    true
}

/// Whether a point lies inside a convex ring of four.
pub(crate) fn inside(ring: &[[f64; 2]; 4], at: [f64; 2]) -> bool {
    let side = |k: usize| {
        let (from, to) = (ring[k], ring[(k + 1) % 4]);
        (to[0] - from[0]) * (at[1] - from[1]) - (to[1] - from[1]) * (at[0] - from[0])
    };
    let sides = [side(0), side(1), side(2), side(3)];
    sides.iter().all(|&value| value >= 0.0) || sides.iter().all(|&value| value <= 0.0)
}

/// Whether two segments cross.
fn cross(first: [[f64; 2]; 2], second: [[f64; 2]; 2]) -> bool {
    let side = |from: [f64; 2], to: [f64; 2], at: [f64; 2]| {
        (to[0] - from[0]) * (at[1] - from[1]) - (to[1] - from[1]) * (at[0] - from[0])
    };
    side(first[0], first[1], second[0]) * side(first[0], first[1], second[1]) < 0.0
        && side(second[0], second[1], first[0]) * side(second[0], second[1], first[1]) < 0.0
}

/// How near a segment comes to a rectangle: 0 where it enters or crosses it, else the least of its ends' distances to
/// the rectangle's sides and the rectangle's corners' to it (World 2.0's `wayGap`, a segment at a time).
pub(crate) fn gap(ring: &[[f64; 2]; 4], from: [f64; 2], to: [f64; 2]) -> f64 {
    let sides = || (0..4).map(|k| [ring[k], ring[(k + 1) % 4]]);
    if inside(ring, from) || inside(ring, to) || sides().any(|side| cross(side, [from, to])) {
        return 0.0;
    }
    let ends = sides().flat_map(|[a, b]| [to_segment(from, a, b), to_segment(to, a, b)]);
    ends.chain(ring.iter().map(|&corner| to_segment(corner, from, to))).fold(f64::INFINITY, f64::min)
}

/// The plots along every way, each with the district it stands in.
pub fn plots(site: &Site, land: &impl Land, ways: &Ways, district_at: impl Fn([f64; 2]) -> District) -> Vec<Plot> {
    let widest = ways.list.iter().map(|way| way.width).fold(0.0, f64::max) / 2.0 + OFF_WAY_M;
    let kept: Vec<[[f64; 2]; 4]> = site.keep_off.iter().chain([&site.heart]).map(crate::site::Area::corners).collect();
    let mut plots = Vec::new();
    let mut grown: Vec<[[f64; 2]; 4]> = Vec::new();
    let mut taken = Buckets::default();
    for (number, way) in ways.list.iter().enumerate() {
        let samples = crate::ways::resampled(&way.points, SAMPLE_M);
        for (sample, (at, heading)) in samples.into_iter().enumerate() {
            for side in [1_i8, -1] {
                let mut draws = Draws::new(land::exact::hash32(&[
                    i64::from(site.seed),
                    number as i64,
                    sample as i64,
                    i64::from(side),
                ]));
                let (width, depth) = (draws.between(WIDTH_M[0], WIDTH_M[1]), draws.between(DEPTH_M[0], DEPTH_M[1]));
                let normal = [f64::from(side) * -heading[1], f64::from(side) * heading[0]];
                let out = way.width / 2.0 + SETBACK_M + depth / 2.0;
                let centre = [at[0] + normal[0] * out, at[1] + normal[1] * out];
                let facing = [-normal[0], -normal[1]];
                let bare = corners(centre, facing, width / 2.0, depth / 2.0);
                let spaced = corners(centre, facing, width / 2.0 + APART_M, depth / 2.0 + APART_M);
                let front = [centre[0] + facing[0] * depth / 2.0, centre[1] + facing[1] * depth / 2.0];
                if !bare.iter().all(|&corner| site.inside(corner, 0.0)) || kept.iter().any(|area| overlap(area, &bare))
                {
                    continue;
                }
                let (low, high) = bounds(&spaced);
                if taken.near(low, high).into_iter().any(|other| overlap(&grown[other], &spaced)) {
                    continue;
                }
                let (near_low, near_high) = ([low[0] - widest, low[1] - widest], [high[0] + widest, high[1] + widest]);
                let width_of = |way: usize| ways.list[way].width / 2.0 + OFF_WAY_M;
                if ways.segments_near(near_low, near_high).any(|(way, from, to)| gap(&bare, from, to) < width_of(way)) {
                    continue;
                }
                if !dry_under(land, &bare) {
                    continue;
                }
                taken.insert(low, high, grown.len());
                grown.push(spaced);
                plots.push(Plot {
                    way: number,
                    sample,
                    side,
                    corners: bare.map(|corner| corner.map(hundredth)),
                    front: front.map(hundredth),
                    facing: facing.map(hundredth),
                    width: hundredth(width),
                    depth: hundredth(depth),
                    district: district_at(centre),
                });
            }
        }
    }
    plots
}

/// Whether the ground under a plot is dry: read on a lattice over it no coarser than `WET_READ_M`, its corners and
/// edges included.
pub(crate) fn dry_under(land: &impl Land, ring: &[[f64; 2]; 4]) -> bool {
    lattice(ring, WET_READ_M).into_iter().all(|at| !land.wet(at[0], at[1]))
}

/// Points over a ring of four (a parallelogram), its corners and edges included, no more than `step` apart.
pub(crate) fn lattice(ring: &[[f64; 2]; 4], step: f64) -> Vec<[f64; 2]> {
    let [first, second, _, last] = *ring;
    let reads = |to: [f64; 2]| {
        let (across, down) = (to[0] - first[0], to[1] - first[1]);
        libm::ceil((across * across + down * down).sqrt() / step) as usize + 1
    };
    let (deep, wide) = (reads(second), reads(last));
    let mut out = Vec::with_capacity(deep * wide);
    for i in 0..deep {
        for j in 0..wide {
            let (back, along) = (i as f64 / (deep - 1) as f64, j as f64 / (wide - 1) as f64);
            out.push([
                first[0] + (second[0] - first[0]) * back + (last[0] - first[0]) * along,
                first[1] + (second[1] - first[1]) * back + (last[1] - first[1]) * along,
            ]);
        }
    }
    out
}
