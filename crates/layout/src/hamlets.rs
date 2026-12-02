//! A hamlet's terraces where the brief asks for heights (basins.rs): its streets step up its hillside. Each lane
//! and the houses along it stand on a terrace of its own, a step over the street it leaves, the lane ramping up from
//! that street onto it; the spine, its houses and its green stay at the hamlet's own floor.

use crate::areas::Area;
use crate::basins::{RAMP_HALF_M, TERRACE_EDGE_M, off_ways};
use crate::field::distance;
use crate::paths::{Path, Tier, off_line, segments_apart};
use crate::seat::{Seated, Seating};
use land::sculpts::WANDER;
use town::grown::WayKind;

/// How much higher a lane's terrace stands than the street it leaves, a share of the massif's height; how far it
/// reaches past its houses, metres, so what stands at its edge keeps room before its doors.
const HAMLET_STEP: f64 = 0.08;
const STEP_ROOM_M: f64 = 5.0;
/// The least a lane steps up to be worth its ramp, a share of the massif's height (about a metre).
const LEAST_STEP: f64 = 0.03;
/// The most the massif's roll (`land::sculpts::massif_at`) may lift the land round a building on a terrace from one
/// side to the other, metres, and how far round it that land is measured: where its doors open.
const ROLL_MOST_M: f64 = 0.9;
const DOORS_M: f64 = 4.0;
/// The least a lane runs on its terrace past its ramp, metres; and a terrace's strips' half, across its lane.
const TERRACE_LEAST_M: f64 = 8.0;
const STRIP_HALF_M: f64 = 3.0;
/// How far the land round a house that stays down may be raised by a terrace or a ramp beside it, metres.
const RAISED_MOST_M: f64 = 0.9;
/// How far past its reach a hamlet's houses are counted, metres: its plots run past it.
const NEAR_M: f64 = 60.0;

/// How far a lane runs level from its spine before its ramp, metres: past the spine's houses beside it, which stand
/// back from the spine by its half-width, a door's way and a plot's depth at the most.
const LANE_FOOT_M: f64 = 20.0;

/// How long a lane's ramp runs, metres, up a step of `share` of a massif `rise` metres high, no steeper than a track
/// climbs.
fn ramp_of(share: f64, rise: f64) -> f64 {
    share * rise / Tier::Track.steepest()
}

/// How far along a line a point's nearest point lies, metres, and how far off it.
#[must_use]
pub(crate) fn along_line(line: &[[f64; 2]], at: [f64; 2]) -> (f64, f64) {
    let mut best = (0.0, f64::INFINITY);
    let mut run = 0.0;
    for pair in line.windows(2) {
        let length = distance(pair[0], pair[1]).max(1e-9);
        let way = [(pair[1][0] - pair[0][0]) / length, (pair[1][1] - pair[0][1]) / length];
        let share = (((at[0] - pair[0][0]) * way[0] + (at[1] - pair[0][1]) * way[1]) / length).clamp(0.0, 1.0);
        let off = off_line(at, pair[0], pair[1]);
        if off < best.1 {
            best = (run + share * length, off);
        }
        run += length;
    }
    best
}

/// The stretch of a line from `from` to `to` metres along it.
fn stretch(line: &[[f64; 2]], from: f64, to: f64) -> Vec<[f64; 2]> {
    let mut points = Vec::new();
    let mut run = 0.0;
    for pair in line.windows(2) {
        let length = distance(pair[0], pair[1]);
        let at = |along: f64| {
            let share = ((along - run) / length.max(1e-9)).clamp(0.0, 1.0);
            [pair[0][0] + (pair[1][0] - pair[0][0]) * share, pair[0][1] + (pair[1][1] - pair[0][1]) * share]
        };
        if run + length >= from && run <= to {
            if points.is_empty() {
                points.push(at(from.max(run)));
            }
            points.push(at(to.min(run + length)));
        }
        run += length;
    }
    points.dedup();
    points
}

/// A hamlet's ways within its reach: each's kind, width and line.
type Ways = Vec<(WayKind, f64, Vec<[f64; 2]>)>;

fn ways_of(area: &Area, seating: &Seating) -> Ways {
    seating
        .ways
        .iter()
        .filter(|way| way.points.first().is_some_and(|&[x, y, _]| distance([x, y], area.at) <= area.radius))
        .map(|way| (way.kind, way.width, way.points.iter().map(|&[x, y, _]| [x, y]).collect()))
        .collect()
}

/// A hamlet's houses, each by the way it lines: the one it stands nearest.
fn houses_of<'a>(area: &Area, seating: &'a Seating, ways: &Ways) -> Vec<(usize, &'a Seated)> {
    seating
        .buildings
        .iter()
        .filter(|building| distance([building.at[0], building.at[1]], area.at) <= area.radius + NEAR_M)
        .filter_map(|building| {
            let at = [building.at[0], building.at[1]];
            let nearest = (0..ways.len())
                .min_by(|&one, &two| along_line(&ways[one].2, at).1.total_cmp(&along_line(&ways[two].2, at).1))?;
            Some((nearest, building))
        })
        .collect()
}

fn corners(house: &Seated) -> [[f64; 2]; 4] {
    let (_, _, half) = house.frame();
    [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]]
        .map(|[across, deep]| house.world([across * half[0], deep * half[1]]))
}

/// A lane as it steps up: its way's number, where its ramp starts and ends along it, metres, and its ramp's and
/// terrace's capsules.
struct Lane {
    way: usize,
    foot: f64,
    top: f64,
    ramps: Vec<[f64; 7]>,
    strips: Vec<[f64; 7]>,
}

/// Each lane's ramp and terrace at the step `step_of` gives its houses: the lane level from the spine to its foot
/// (`LANE_FOOT_M`), its ramp up from there, the terrace in strips across the lane past it to its end and past its last
/// house, as wide as its houses reach and `STEP_ROOM_M` past them, its near edge square at the ramp's top. None for a
/// lane with no house, too short past its ramp, or bending on its ramp.
fn plan_lanes(ways: &Ways, houses: &[(usize, &Seated)], rise: f64, step_of: &dyn Fn(&[&Seated]) -> f64) -> Vec<Lane> {
    let mut lanes = Vec::new();
    for (number, (kind, width, line)) in ways.iter().enumerate() {
        let own: Vec<&Seated> = houses.iter().filter(|(way, _)| *way == number).map(|(_, house)| *house).collect();
        if *kind != WayKind::Lane || own.is_empty() {
            continue;
        }
        let step = step_of(&own);
        let (foot, top) = (LANE_FOOT_M, LANE_FOOT_M + ramp_of(step, rise));
        let length = line.windows(2).map(|pair| distance(pair[0], pair[1])).sum::<f64>();
        let reached = own.iter().flat_map(|house| corners(house)).map(|corner| along_line(line, corner));
        let (half, last) =
            reached.fold((width / 2.0, length), |(half, last), (along, off)| (half.max(off), last.max(along)));
        let half = half + STEP_ROOM_M;
        if step < LEAST_STEP || length < top + TERRACE_LEAST_M {
            continue;
        }
        // Its ramp one straight run from its foot to its top, up the lane's first stretch past the spine's houses.
        let (low, high) = (stretch(line, foot, foot)[0], stretch(line, top, top)[0]);
        // A lane bending on its ramp's stretch would climb its straight run steeper than a track: it stays down.
        if distance(low, high) < (top - foot) - 0.5 {
            continue;
        }
        let ramps = vec![[low[0], low[1], high[0], high[1], RAMP_HALF_M, 0.0, step]];
        // Strips across the lane, from the ramp's top past its last house, each square to the lane where it crosses.
        let mut strips = Vec::new();
        // The first over the ramp's top, which stands on it.
        let mut at = top + STRIP_HALF_M - 1.0;
        while at - STRIP_HALF_M < last + STEP_ROOM_M {
            let on = stretch(line, (at - 0.5).min(length - 1.0), (at + 0.5).min(length));
            if let [from, .., to] = on[..] {
                let gap = distance(from, to).max(1e-9);
                let normal = [-(to[1] - from[1]) / gap * half, (to[0] - from[0]) / gap * half];
                // Past the lane's end, on along its last heading.
                let past = (at - length).max(0.0) / gap;
                let middle = if at <= length {
                    stretch(line, at, at)[0]
                } else {
                    [to[0] + (to[0] - from[0]) * past, to[1] + (to[1] - from[1]) * past]
                };
                let [x, y] = middle;
                strips.push([x - normal[0], y - normal[1], x + normal[0], y + normal[1], STRIP_HALF_M, step, step]);
            }
            at += 2.0 * STRIP_HALF_M;
        }
        lanes.push(Lane { way: number, foot, top, ramps, strips });
    }
    lanes
}

/// Whether capsules would raise the land 4 m round a house, where its doors open, more than `RAISED_MOST_M`: a raised
/// floor's edge wanders out past its half as the land's does.
fn raises(house: &Seated, capsules: &[[f64; 7]], rise: f64) -> bool {
    let [west, north, east, south] = house.footprint;
    let (west, north, east, south) = (west - DOORS_M, north - DOORS_M, east + DOORS_M, south + DOORS_M);
    (0..9).any(|at| {
        let at = [west + (east - west) * f64::from(at % 3) / 2.0, north + (south - north) * f64::from(at / 3) / 2.0];
        capsules.iter().any(|&[x1, y1, x2, y2, reach, from, to]| {
            let (along, off) = along_line(&[[x1, y1], [x2, y2]], at);
            let share = from + (to - from) * along / distance([x1, y1], [x2, y2]).max(1e-9);
            off <= reach * (1.0 + WANDER) + TERRACE_EDGE_M && share * rise > RAISED_MOST_M
        })
    })
}

/// Whether a house of a lane that steps up stands on its terrace (every corner past its ramp's top), stays down on its
/// level stretch before its ramp's foot, or neither.
fn on_lane(lane: &Lane, line: &[[f64; 2]], house: &Seated) -> (bool, bool) {
    let along = corners(house).map(|corner| along_line(line, corner).0);
    (along.iter().all(|&at| at >= lane.top), along.iter().all(|&at| at <= lane.foot))
}

/// The houses of a hamlet seated on a massif `rise` metres high that give way to its lanes' ramps and terraces, by
/// their origins: a lane's own that stands neither on its terrace nor down before its ramp, and every house staying
/// down whose doors' ground a ramp or a terrace would raise (`compose` seats the hamlet again without them).
#[must_use]
pub(crate) fn left_out(area: &Area, seating: &Seating, rise: f64) -> Vec<[f64; 2]> {
    let ways = ways_of(area, seating);
    let houses = houses_of(area, seating, &ways);
    let lanes = plan_lanes(&ways, &houses, rise, &|_| HAMLET_STEP);
    houses
        .iter()
        .filter(|(way, house)| {
            let own = lanes.iter().find(|lane| lane.way == *way).map(|lane| on_lane(lane, &ways[*way].2, house));
            match own {
                Some((true, _)) => false,
                Some((false, false)) => true,
                _ => lanes.iter().any(|lane| raises(house, &lane.ramps, rise) || raises(house, &lane.strips, rise)),
            }
        })
        .map(|(_, house)| [house.at[0], house.at[1]])
        .collect()
}

/// A hamlet's terraces where the brief asks for heights: each lane steps up onto a terrace of its own a step over the
/// spine it leaves (`plan_lanes`), its houses on it. A lane any way of the layout runs into, whose terrace would reach
/// the spine, or whose ramp or terrace would raise the ground round a house that stays on the plaza's floor, stays
/// there with its houses. Its level, a share of the massif's height (the hamlet's `level` and its step), rolls with the
/// massif (`rise` metres high, of a `seed`), so a lane steps up no higher than keeps that roll round each of its houses
/// within `ROLL_MOST_M`.
pub(crate) fn steps(
    area: &Area,
    seating: &Seating,
    paths: &[Path],
    (level, rise, seed): (f64, f64, u32),
) -> Vec<[f64; 7]> {
    let ways = ways_of(area, seating);
    let houses = houses_of(area, seating, &ways);
    let step_of = |own: &[&Seated]| {
        let rolls = own.iter().map(|house| roll_round(house.footprint, rise, seed));
        HAMLET_STEP.min(ROLL_MOST_M / rolls.fold(1e-9, f64::max) - level)
    };
    let spine = ways.iter().filter(|(kind, ..)| *kind != WayKind::Lane);
    let mut lanes: Vec<Lane> = plan_lanes(&ways, &houses, rise, &step_of)
        .into_iter()
        .filter(|lane| {
            // No way of the layout into it or its ramp, nor the spine under its edge.
            let line = &ways[lane.way].2;
            lane.strips.iter().all(|&[x1, y1, x2, y2, reach, ..]| {
                off_ways(paths, [x1, y1], [x2, y2], reach)
                    && spine.clone().all(|(_, width, other)| {
                        other.windows(2).all(|their| {
                            segments_apart([[x1, y1], [x2, y2]], [their[0], their[1]])
                                > reach + TERRACE_EDGE_M + width / 2.0
                        })
                    })
            }) && stretch(line, lane.foot, lane.top)
                .windows(2)
                .all(|pair| off_ways(paths, pair[0], pair[1], RAMP_HALF_M))
        })
        .collect();
    // No house that stays on the plaza's floor has its doors' ground raised: a lane that would stays down with its
    // houses, until none does.
    loop {
        let before = lanes.len();
        let down: Vec<&Seated> = houses
            .iter()
            .filter(|(way, house)| {
                lanes.iter().find(|lane| lane.way == *way).is_none_or(|lane| !on_lane(lane, &ways[*way].2, house).0)
            })
            .map(|(_, house)| *house)
            .collect();
        lanes.retain(|lane| {
            down.iter().all(|house| !raises(house, &lane.ramps, rise) && !raises(house, &lane.strips, rise))
        });
        if lanes.len() == before {
            break;
        }
    }
    lanes.into_iter().flat_map(|lane| lane.ramps.into_iter().chain(lane.strips)).collect()
}

/// How far the massif's height rolls from its lowest to its highest round a building's footprint, `DOORS_M` past it,
/// metres: a level standing on it at a share of its height rolls that share of it.
fn roll_round([west, north, east, south]: [f64; 4], rise: f64, seed: u32) -> f64 {
    let (west, north, wide, deep) =
        (west - DOORS_M, north - DOORS_M, east - west + 2.0 * DOORS_M, south - north + 2.0 * DOORS_M);
    let heights = (0..25).map(|at| {
        let [x, y] = [west + wide * f64::from(at % 5) / 4.0, north + deep * f64::from(at / 5) / 4.0];
        land::sculpts::massif_at(rise, seed, x, y)
    });
    let (low, high) =
        heights.fold((f64::INFINITY, f64::NEG_INFINITY), |(low, high), each| (low.min(each), high.max(each)));
    high - low
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_line_is_measured_and_cut_along_its_length() {
        let line = [[0.0, 0.0], [10.0, 0.0], [10.0, 10.0]];
        assert_eq!(along_line(&line, [4.0, 3.0]), (4.0, 3.0));
        assert_eq!(along_line(&line, [12.0, 6.0]), (16.0, 2.0));
        assert_eq!(stretch(&line, 5.0, 15.0), [[5.0, 0.0], [10.0, 0.0], [10.0, 5.0]]);
        assert_eq!(stretch(&line, 12.0, 12.0), [[10.0, 2.0]]);
    }
}
