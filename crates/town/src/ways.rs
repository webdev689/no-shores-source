//! A town's ways: the roads in, the streets off them and the lanes off those; their index of segments; and the roads
//! in themselves, found as the least climbing way from each way in to the heart, thinned and rounded without ever
//! climbing steeper than they were found.

use serde::Serialize;

use crate::costs::Grid;
use crate::hundredth;
use crate::index::{Buckets, bounds};
use crate::site::{Land, Site};

/// What a way is: a road in from the edge, a street off a road, a lane off a street.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum WayKind {
    Road,
    Street,
    Lane,
}

impl WayKind {
    /// Its width, metres: a road in broad and paved (the owner's 16 m), a street and a lane as World 2.0's.
    #[must_use]
    pub const fn width(self) -> f64 {
        match self {
            Self::Road => 16.0,
            Self::Street => 6.0,
            Self::Lane => 3.5,
        }
    }

    /// The steepest it climbs, rise over run: a paved road for carts gently, a street or lane as World 2.0's.
    #[must_use]
    pub const fn steepest(self) -> f64 {
        match self {
            Self::Road => 0.12,
            Self::Street | Self::Lane => 0.22,
        }
    }
}

/// A way, its points [x, y, the ground's height] along its middle.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Way {
    pub kind: WayKind,
    pub width: f64,
    pub points: Vec<[f64; 3]>,
}

/// The ways grown so far, each segment in the buckets so a near-check is a few lookups.
#[derive(Debug, Default)]
pub struct Ways {
    pub list: Vec<Way>,
    /// Each segment: its way and its two ends.
    segments: Vec<(usize, [f64; 2], [f64; 2])>,
    buckets: Buckets,
}

impl Ways {
    /// Adds a way and indexes its segments; its number.
    pub fn add(&mut self, way: Way) -> usize {
        let number = self.list.len();
        for pair in way.points.windows(2) {
            let (from, to) = ([pair[0][0], pair[0][1]], [pair[1][0], pair[1][1]]);
            let (low, high) = bounds(&[from, to]);
            self.buckets.insert(low, high, self.segments.len());
            self.segments.push((number, from, to));
        }
        self.list.push(way);
        number
    }

    /// The segments that may lie within a box, with their ways.
    pub fn segments_near(&self, low: [f64; 2], high: [f64; 2]) -> impl Iterator<Item = (usize, [f64; 2], [f64; 2])> {
        self.buckets.near(low, high).into_iter().map(|at| self.segments[at])
    }

    /// Whether any way but `except` passes within `gap` of a point.
    #[must_use]
    pub fn near(&self, at: [f64; 2], gap: f64, except: usize) -> bool {
        self.segments_near([at[0] - gap, at[1] - gap], [at[0] + gap, at[1] + gap])
            .any(|(way, from, to)| way != except && to_segment(at, from, to) < gap)
    }
}

/// A point's distance to a segment.
#[must_use]
pub fn to_segment(at: [f64; 2], from: [f64; 2], to: [f64; 2]) -> f64 {
    let span = [to[0] - from[0], to[1] - from[1]];
    let length = span[0] * span[0] + span[1] * span[1];
    let share = if length > 0.0 {
        land::exact::clamp(((at[0] - from[0]) * span[0] + (at[1] - from[1]) * span[1]) / length, 0.0, 1.0)
    } else {
        0.0
    };
    let off = [at[0] - from[0] - span[0] * share, at[1] - from[1] - span[1] * share];
    (off[0] * off[0] + off[1] * off[1]).sqrt()
}

/// Points every `step` metres along a way, each with its unit heading (World 2.0's `resample`).
#[must_use]
pub fn resampled(points: &[[f64; 3]], step: f64) -> Vec<([f64; 2], [f64; 2])> {
    let mut out = Vec::new();
    let mut carry = 0.0;
    for pair in points.windows(2) {
        let span = [pair[1][0] - pair[0][0], pair[1][1] - pair[0][1]];
        let length = (span[0] * span[0] + span[1] * span[1]).sqrt();
        if length == 0.0 {
            continue;
        }
        let heading = [span[0] / length, span[1] / length];
        let mut along = carry;
        while along < length {
            out.push(([pair[0][0] + heading[0] * along, pair[0][1] + heading[1] * along], heading));
            along += step;
        }
        carry = along - length;
    }
    out
}

/// How steeply one point climbs to another.
fn grade(from: [f64; 3], to: [f64; 3]) -> f64 {
    let run = ((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1])).sqrt();
    if run > 0.0 { (to[2] - from[2]).abs() / run } else { 0.0 }
}

/// How far a dropped point's ground may stand off the height its thinned way gives it there, metres.
const HEIGHT_KEPT_M: f64 = 0.25;

/// A point at a place on the ground, rounded to the hundredth with the ground's height there.
pub fn on_ground(land: &impl Land, at: [f64; 2]) -> [f64; 3] {
    let (x, y) = (hundredth(at[0]), hundredth(at[1]));
    [x, y, hundredth(land.height(x, y))]
}

/// A line with every point dropped that lies within `tolerance` of the chord its kept neighbours make, and within
/// `HEIGHT_KEPT_M` of the height the chord gives it there, where that chord climbs no steeper than `steepest` and is
/// `open` (Douglas and Peucker, held to the ground, a grade and what the way keeps off); its ends kept.
fn thinned(
    points: &[[f64; 3]],
    tolerance: f64,
    steepest: f64,
    open: impl Fn([f64; 3], [f64; 3]) -> bool,
) -> Vec<[f64; 3]> {
    let mut kept = vec![false; points.len()];
    let mut spans = vec![(0, points.len() - 1)];
    while let Some((first, last)) = spans.pop() {
        kept[first] = true;
        kept[last] = true;
        if last <= first + 1 {
            continue;
        }
        let (from, to) = (points[first], points[last]);
        let span = [to[0] - from[0], to[1] - from[1]];
        let length = span[0] * span[0] + span[1] * span[1];
        // How far a point strays from the chord, as a share of what may be dropped: across it, or above or below it.
        let off = |point: [f64; 3]| {
            let share = if length > 0.0 {
                land::exact::clamp(((point[0] - from[0]) * span[0] + (point[1] - from[1]) * span[1]) / length, 0.0, 1.0)
            } else {
                0.0
            };
            let across = to_segment([point[0], point[1]], [from[0], from[1]], [to[0], to[1]]) / tolerance;
            across.max((point[2] - land::exact::lerp(from[2], to[2], share)).abs() / HEIGHT_KEPT_M)
        };
        let (far, most) = (first + 1..last)
            .map(|at| (at, off(points[at])))
            .fold((first + 1, -1.0), |best, next| if next.1 > best.1 { next } else { best });
        if most > 1.0 || grade(from, to) > steepest || !open(from, to) {
            spans.push((far, last));
            spans.push((first, far));
        }
    }
    points.iter().zip(kept).filter(|(_, keep)| *keep).map(|(point, _)| *point).collect()
}

/// One pass of corner cutting (Chaikin): each corner cut a quarter along its two legs, where the cut and the legs'
/// remains climb no steeper than `steepest` or than the legs did, and are `open`; else the corner kept.
fn rounded(
    land: &impl Land,
    points: &[[f64; 3]],
    steepest: f64,
    open: impl Fn([f64; 3], [f64; 3]) -> bool,
) -> Vec<[f64; 3]> {
    if points.len() < 3 {
        return points.to_vec();
    }
    let mix = |from: [f64; 3], to: [f64; 3], share: f64| {
        on_ground(land, [land::exact::lerp(from[0], to[0], share), land::exact::lerp(from[1], to[1], share)])
    };
    let mut out = vec![points[0]];
    for trio in points.windows(3) {
        let (before, corner, after) = (*out.last().unwrap_or(&trio[0]), trio[1], trio[2]);
        let (into, out_of) = (mix(corner, trio[0], 0.25), mix(corner, after, 0.25));
        let limit = steepest.max(grade(before, corner)).max(grade(corner, after));
        let legs = [(before, into), (into, out_of), (out_of, after)];
        if legs.iter().all(|&(from, to)| grade(from, to) <= limit) && legs.iter().all(|&(from, to)| open(from, to)) {
            out.extend([into, out_of]);
        } else {
            out.push(corner);
        }
    }
    out.extend(points.last());
    out
}

/// The way of `kind` in from a way in to the heart (a road in to a town, a street in to a hamlet, a lane to a farm):
/// found by least climb, held to its kind's steepest where the ground allows it, else the least climbing there is;
/// thinned and rounded only where the line stays as clear as its search kept it. None where no way reaches the heart.
#[must_use]
pub fn road_in(grid: &Grid, site: &Site, land: &impl Land, gate: [f64; 2], kind: WayKind) -> Option<Way> {
    let (steepest, clear) = (kind.steepest(), kind.width() / 2.0);
    let mut points =
        grid.find(site, gate, steepest, true, clear).or_else(|| grid.find(site, gate, steepest, false, clear))?;
    let limit = points.windows(2).map(|pair| grade(pair[0], pair[1])).fold(steepest, f64::max);
    // It starts at its gate, not at the middle of the cell the gate stands in.
    points[0] = [gate[0], gate[1], land.height(gate[0], gate[1])];
    let open = |from: [f64; 3], to: [f64; 3]| keeps_off(site, land, from, to, clear);
    let mut points: Vec<[f64; 3]> = thinned(&points, grid.cell() * 0.6, limit, open)
        .iter()
        .map(|point| on_ground(land, [point[0], point[1]]))
        .collect();
    for _ in 0..3 {
        points = rounded(land, &points, limit, open);
    }
    let end = points[points.len() - 1];
    points.dedup_by(|later, earlier| {
        let (across, down) = (later[0] - earlier[0], later[1] - earlier[1]);
        across * across + down * down < 0.25
    });
    // Its end in the heart stays where the search found it, whatever stood within half a metre of it; but where its
    // last step in would come near what it keeps off, it ends at the nearest point of the heart a step from one of its
    // last few points reaches clear and no steeper than the rest, the points after that one dropped.
    let last = points.len() - 1;
    points[last] = end;
    if last >= 1 && !open(points[last - 1], end) {
        let found = (last.saturating_sub(END_BACK)..last).rev().find_map(|from| {
            let reached = |to: [f64; 3]| {
                open(points[from], to) && grade(points[from], on_ground(land, [to[0], to[1]])) <= limit + GRADE_SLACK
            };
            clear_end(&site.heart, end, &reached).map(|at| (from, on_ground(land, at)))
        });
        if let Some((from, at)) = found {
            points.truncate(from + 1);
            points.push(at);
        }
    }
    Some(Way { kind, width: kind.width(), points })
}

/// How far apart the points of a heart a way's end is sought among lie, metres; and how many of its last points it
/// may step to it from.
const END_STEP_M: f64 = 2.0;
const END_BACK: usize = 10;
/// How much steeper than the rest of the way its last step may climb: its ends' heights to the hundredth.
const GRADE_SLACK: f64 = 1e-3;

/// The point of a heart nearest `end` that a step `reaches`, sought every `END_STEP_M` over it.
fn clear_end(heart: &crate::site::Area, end: [f64; 3], reaches: &impl Fn([f64; 3]) -> bool) -> Option<[f64; 2]> {
    let count = |low: f64, high: f64| libm::floor((high - low) / END_STEP_M) as usize;
    let (columns, rows) = (count(heart.low[0], heart.high[0]), count(heart.low[1], heart.high[1]));
    let points = (0..=rows).flat_map(|row| {
        (0..=columns)
            .map(move |column| [heart.low[0] + column as f64 * END_STEP_M, heart.low[1] + row as f64 * END_STEP_M])
    });
    let off = |at: &[f64; 2]| (at[0] - end[0]) * (at[0] - end[0]) + (at[1] - end[1]) * (at[1] - end[1]);
    let mut nearest: Vec<[f64; 2]> = points.collect();
    nearest.sort_by(|one, two| off(one).total_cmp(&off(two)));
    nearest.into_iter().find(|&at| reaches([at[0], at[1], end[2]]))
}

/// How far apart a line's ground is read for water, metres.
const WET_READ_M: f64 = 2.0;

/// Whether a line keeps off what a way's search keeps its middle off: no part of it on what the site keeps off,
/// grown by `clear`, but within its heart, and none of it on water, read every `WET_READ_M`.
fn keeps_off(site: &Site, land: &impl Land, from: [f64; 3], to: [f64; 3], clear: f64) -> bool {
    let (from, to) = ([from[0], from[1]], [to[0], to[1]]);
    let in_heart = crossing(&site.heart, from, to);
    let kept = site.keep_off.iter().filter_map(|area| crossing(&area.grown(clear), from, to));
    if kept.into_iter().any(|(first, last)| in_heart.is_none_or(|(low, high)| first < low || last > high)) {
        return false;
    }
    let length = ((to[0] - from[0]) * (to[0] - from[0]) + (to[1] - from[1]) * (to[1] - from[1])).sqrt();
    let reads = libm::ceil(length / WET_READ_M).max(1.0);
    (0..=reads as usize).all(|read| {
        let share = read as f64 / reads;
        !land.wet(land::exact::lerp(from[0], to[0], share), land::exact::lerp(from[1], to[1], share))
    })
}

/// The shares along a line from `from` to `to` between which it lies in a box, or None where it misses it
/// (Liang and Barsky).
fn crossing(area: &crate::site::Area, from: [f64; 2], to: [f64; 2]) -> Option<(f64, f64)> {
    let (mut first, mut last) = (0.0_f64, 1.0_f64);
    for axis in 0..2 {
        let span = to[axis] - from[axis];
        let (low, high) = (area.low[axis] - from[axis], area.high[axis] - from[axis]);
        if span == 0.0 {
            if low > 0.0 || high < 0.0 {
                return None;
            }
            continue;
        }
        let (enter, leave) = if span > 0.0 { (low / span, high / span) } else { (high / span, low / span) };
        first = first.max(enter);
        last = last.min(leave);
    }
    (first <= last).then_some((first, last))
}
