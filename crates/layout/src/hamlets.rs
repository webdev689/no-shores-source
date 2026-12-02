//! A hamlet's terraces where the brief asks for heights (basins.rs): its streets step up its hillside. Each lane
//! and the houses along it stand on a terrace of its own, a step over the street it leaves, the lane ramping up from
//! that street onto it; the spine, its houses and its green stay at the hamlet's own floor.

use crate::areas::Area;
use crate::basins::{RAMP_HALF_M, TERRACE_EDGE_M};
use crate::field::distance;
use crate::paths::{Tier, off_line, segments_apart};
use crate::seat::{Seated, Seating};
use land::sculpts::WANDER;
use town::grown::WayKind;

/// How much higher a lane's terrace stands than the highest lane below it on the hill (the lowest, than the spine), a
/// share of the massif's height; how far it reaches past its houses, metres, so what stands at its edge keeps room
/// before its doors.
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

/// A lane as it steps up: its way's number, where its ramp starts and ends along it, metres, its step (a share of the
/// massif's height over the spine), and its ramp's and terrace's capsules.
struct Lane {
    way: usize,
    foot: f64,
    top: f64,
    step: f64,
    ramps: Vec<[f64; 7]>,
    strips: Vec<[f64; 7]>,
}

/// A lane's ramp and terrace at the highest step, up to `step`, its stretch holds: the lane level from the spine to
/// its foot (`LANE_FOOT_M`), its ramp up from there in one straight run no steeper than a track, as long as the step
/// needs or as the lane runs straight and leaves a terrace past it, then the terrace in strips across the lane past it
/// to its end and past its last house, as wide as its `own` houses reach and `STEP_ROOM_M` past them, its near edge
/// square at the ramp's top. None where that step is under `LEAST_STEP`.
fn lane_at(ways: &Ways, number: usize, own: &[&Seated], step: f64, rise: f64) -> Option<Lane> {
    let (_, width, line) = &ways[number];
    let foot = LANE_FOOT_M;
    let length = line.windows(2).map(|pair| distance(pair[0], pair[1])).sum::<f64>();
    let reached = own.iter().flat_map(|house| corners(house)).map(|corner| along_line(line, corner));
    let (half, last) =
        reached.fold((width / 2.0, length), |(half, last), (along, off)| (half.max(off), last.max(along)));
    let half = half + STEP_ROOM_M;
    // A lane bending on its ramp's stretch would climb its straight run steeper than a track: the ramp ends before.
    let straight =
        |run: f64| distance(stretch(line, foot, foot)[0], stretch(line, foot + run, foot + run)[0]) >= run - 0.5;
    let full = ramp_of(step, rise);
    let mut run = full.min(length - TERRACE_LEAST_M - foot);
    while run > 0.0 && !straight(run) {
        run -= 1.0;
    }
    let step = if run < full { run * Tier::Track.steepest() / rise } else { step };
    if step < LEAST_STEP {
        return None;
    }
    let top = foot + run;
    let (low, high) = (stretch(line, foot, foot)[0], stretch(line, top, top)[0]);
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
    Some(Lane { way: number, foot, top, step, ramps, strips })
}

/// Whether capsules would raise the land 4 m round a house, where its doors open, more than `RAISED_MOST_M` over the
/// house's own `base` (its terrace's step, or 0 on the floor), shares of the massif's height: read along the edge of
/// its turned box grown by `DOORS_M`, a metre apart at most. A raised floor's edge wanders out past its half as the
/// land's does.
fn raises(house: &Seated, capsules: &[[f64; 7]], rise: f64, base: f64) -> bool {
    let (_, _, half) = house.frame();
    let [across, deep] = [half[0] + DOORS_M, half[1] + DOORS_M];
    let ring = [[-across, -deep], [across, -deep], [across, deep], [-across, deep]];
    let edge = (0..4).flat_map(|side| {
        let (from, to) = (ring[side], ring[(side + 1) % 4]);
        let steps = distance(from, to).ceil().max(1.0);
        (0..steps as u32).map(move |step| {
            let share = f64::from(step) / steps;
            [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
        })
    });
    edge.map(|local| house.world(local)).any(|at| {
        capsules.iter().any(|&[x1, y1, x2, y2, reach, from, to]| {
            let (along, off) = along_line(&[[x1, y1], [x2, y2]], at);
            let share = from + (to - from) * along / distance([x1, y1], [x2, y2]).max(1e-9);
            off <= reach * (1.0 + WANDER) + TERRACE_EDGE_M && (share - base) * rise > RAISED_MOST_M
        })
    })
}

/// Whether a house of a lane that steps up stands on its terrace (every corner past its ramp's top), stays down on its
/// level stretch before its ramp's foot, or neither.
fn on_lane(lane: &Lane, line: &[[f64; 2]], house: &Seated) -> (bool, bool) {
    let along = corners(house).map(|corner| along_line(line, corner).0);
    (along.iter().all(|&at| at >= lane.top), along.iter().all(|&at| at <= lane.foot))
}

/// A hamlet's lanes that step up, where the brief asks for heights, and the houses that give way to them, by their
/// origins (`compose` seats the hamlet again without them). Taken from the lowest up by their houses' ground before it
/// is carved, a lane steps a step over the highest lane below it where its ground stands half a step higher, else to
/// that lane's step (`lane_at`), no higher than keeps the massif's roll (`rise` m, of a `seed`) at the hamlet's `level`
/// and its step within `ROLL_MOST_M` round each house. A lane whose terrace would reach the spine stays down; so does
/// one meeting a lane that stays down, and one meeting a lower lane at another step is held at it or stays down. A
/// lane's own house beside its ramp gives way, and so does any other whose doors' ground a terrace raises over its own.
#[must_use]
pub(crate) fn plan(
    area: &Area,
    seating: &Seating,
    (level, rise, seed): (f64, f64, u32),
) -> (Vec<[f64; 7]>, Vec<[f64; 2]>) {
    let ways = ways_of(area, seating);
    let houses = houses_of(area, seating, &ways);
    let roll_most = |own: &[&Seated]| {
        let rolls = own.iter().map(|house| roll_round(house.footprint, rise, seed));
        ROLL_MOST_M / rolls.fold(1e-9, f64::max) - level
    };
    // Whether terraces or ramps come near a way's line, past their edge and the way's half.
    let near = |capsules: &[[f64; 7]], number: usize| {
        let (_, width, line) = &ways[number];
        capsules.iter().any(|&[x1, y1, x2, y2, reach, ..]| {
            line.windows(2).any(|their| {
                segments_apart([[x1, y1], [x2, y2]], [their[0], their[1]]) <= reach + TERRACE_EDGE_M + width / 2.0
            })
        })
    };
    let spine: Vec<usize> = (0..ways.len()).filter(|&number| ways[number].0 != WayKind::Lane).collect();
    // Each lane with houses of its own, the lowest on the hill first.
    let mut climbing: Vec<(usize, Vec<&Seated>)> = (0..ways.len())
        .filter(|&number| ways[number].0 == WayKind::Lane)
        .map(|number| (number, houses.iter().filter(|(way, _)| *way == number).map(|(_, house)| *house).collect()))
        .filter(|(_, own): &(usize, Vec<&Seated>)| !own.is_empty())
        .collect();
    let ground = |own: &[&Seated]| own.iter().map(|house| house.at[2]).sum::<f64>() / own.len() as f64;
    climbing.sort_by(|first, second| ground(&first.1).total_cmp(&ground(&second.1)));
    // A lane held at a lower lane's step it meets, or held down (None).
    let mut held: Vec<(usize, Option<f64>)> = Vec::new();
    let held_at =
        |held: &[(usize, Option<f64>)], number: usize| held.iter().find(|(way, _)| *way == number).map(|h| h.1);
    let lanes = loop {
        let mut lanes: Vec<Lane> = Vec::new();
        // The highest lane's step below, and how high its houses' ground stands: a lane steps a step over it only where
        // its own houses' stands half a step higher, else it shares its step.
        let mut below = (0.0_f64, f64::NEG_INFINITY);
        for (number, own) in &climbing {
            let wanted = match held_at(&held, *number) {
                Some(None) => continue,
                Some(Some(step)) => step,
                None if ground(own) >= below.1 + HAMLET_STEP * rise / 2.0 => below.0 + HAMLET_STEP,
                None => below.0,
            };
            let Some(lane) = lane_at(&ways, *number, own, wanted.min(roll_most(own)), rise) else { continue };
            if spine.iter().any(|&other| near(&lane.strips, other)) {
                continue;
            }
            if lane.step > below.0 {
                below = (lane.step, ground(own));
            }
            lanes.push(lane);
        }
        // Two lanes meet where a terrace or ramp of one comes near the other's line, or the two's terraces near each
        // other. A lane meeting one that stays down stays down too; meeting a lower one stepped up to another height,
        // it is held at that lane's step, and stays down if it still meets one.
        let reaches = |lane: &Lane, number: usize| near(&lane.ramps, number) || near(&lane.strips, number);
        let overlap = |one: &Lane, two: &Lane| {
            one.ramps.iter().chain(&one.strips).any(|&[x1, y1, x2, y2, reach, ..]| {
                two.ramps.iter().chain(&two.strips).any(|&[x3, y3, x4, y4, other, ..]| {
                    segments_apart([[x1, y1], [x2, y2]], [[x3, y3], [x4, y4]]) <= reach + other + 2.0 * TERRACE_EDGE_M
                })
            })
        };
        let meets = lanes.iter().enumerate().find_map(|(at, lane)| {
            let others = (0..ways.len()).filter(|&number| ways[number].0 == WayKind::Lane && number != lane.way);
            others.into_iter().find_map(|number| {
                let other = lanes.iter().position(|other| other.way == number);
                let touching = reaches(lane, number)
                    || other.is_some_and(|other| reaches(&lanes[other], lane.way) || overlap(lane, &lanes[other]));
                match other {
                    _ if !touching => None,
                    None => Some((lane.way, None)),
                    Some(other) if other < at && lanes[other].step != lane.step => {
                        let again = held_at(&held, lane.way).is_some();
                        Some((lane.way, (!again).then_some(lanes[other].step)))
                    }
                    Some(_) => None,
                }
            })
        });
        match meets {
            Some((way, step)) => {
                held.retain(|(number, _)| *number != way);
                held.push((way, step));
            }
            None => break lanes,
        }
    };
    let raised = |house: &Seated, base: f64, own: usize| {
        let others = lanes.iter().filter(|lane| lane.way != own);
        others.into_iter().any(|lane| raises(house, &lane.ramps, rise, base) || raises(house, &lane.strips, rise, base))
    };
    let out = houses
        .iter()
        .filter(|(way, house)| {
            let lane = lanes.iter().find(|lane| lane.way == *way);
            match lane.map(|lane| (on_lane(lane, &ways[*way].2, house), lane.step)) {
                Some(((true, _), base)) => raised(house, base, *way),
                Some(((false, false), _)) => true,
                _ => raised(house, 0.0, usize::MAX),
            }
        })
        .map(|(_, house)| [house.at[0], house.at[1]])
        .collect();
    (lanes.into_iter().flat_map(|lane| lane.ramps.into_iter().chain(lane.strips)).collect(), out)
}

/// A hamlet's terraces as `plan` laid them when it was seated (`Seating::terraces`), the layout's ways walled off them
/// (`clearing::blocked_by`).
#[must_use]
pub(crate) fn steps(area: &Area, seating: &Seating) -> Vec<[f64; 7]> {
    seating.terraces.iter().filter(|(hamlet, _)| *hamlet == area.at).map(|&(_, terrace)| terrace).collect()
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

    /// A hamlet round the origin: a spine along x, a lane south off it, and a house of the plan library at each point.
    fn hamlet(houses: &[[f64; 2]], beside: bool) -> (Area, Seating) {
        use town::grown::{Way, WayKind};
        let area = Area {
            kind: crate::brief::AreaKind::Hamlet,
            name: "Saltgrass".to_owned(),
            at: [0.0, 0.0],
            radius: 150.0,
            leads_to: None,
            crosses: false,
        };
        let way = |kind, width, points: &[[f64; 2]]| Way {
            kind,
            width,
            points: points.iter().map(|&[x, y]| [x, y, 0.0]).collect(),
        };
        let mut ways = vec![
            way(WayKind::Street, 6.0, &[[-140.0, 0.0], [140.0, 0.0]]),
            way(WayKind::Lane, 3.5, &[[0.0, 4.0], [0.0, 120.0]]),
        ];
        if beside {
            // Another street 20 m along the lane, where its terrace would reach.
            ways.push(way(WayKind::Street, 6.0, &[[22.0, 10.0], [22.0, 120.0]]));
        }
        let house = |[x, y]: [f64; 2]| Seated {
            model: town::plan_library::FIRST_PLAN_ID,
            at: [x, y, 10.0],
            yaw: 0.0,
            building: true,
            footprint: [x - 4.0, y - 4.4, x + 4.0, y + 4.4],
            kind: "house".to_owned(),
            open: true,
            grounded: false,
        };
        (area, Seating { ways, buildings: houses.iter().copied().map(house).collect(), ..Seating::default() })
    }

    #[test]
    fn a_lane_that_stays_down_keeps_the_houses_beside_its_ramp() {
        // A house beside where the lane would ramp (20 m to 33 m along it), and two on the terrace past it.
        let houses = [[7.0, 30.0], [7.0, 60.0], [-7.0, 80.0]];
        let (area, free) = hamlet(&houses, false);
        let (terraces, out) = plan(&area, &free, (0.0, 30.0, 1));
        assert!(!terraces.is_empty(), "the lane steps up");
        assert_eq!(out, [[7.0, 30.0]], "the house beside its ramp gives way");
        // Another street under where its terrace would stand: the lane stays down, and every house stands.
        let (area, crossed) = hamlet(&houses, true);
        let (terraces, out) = plan(&area, &crossed, (0.0, 30.0, 1));
        assert!(terraces.is_empty() && out.is_empty(), "{terraces:?} {out:?}");
    }

    #[test]
    fn a_lane_whose_terrace_reaches_a_lane_that_stays_down_stays_down_too() {
        let houses = [[7.0, 60.0], [-7.0, 80.0]];
        let (area, mut seating) = hamlet(&houses, false);
        let (terraces, _) = plan(&area, &seating, (0.0, 30.0, 1));
        assert!(!terraces.is_empty(), "the lane steps up alone");
        // A lane with no house of its own 16 m beside it, under where its terrace would stand.
        let points = vec![[16.0, 4.0, 0.0], [16.0, 120.0, 0.0]];
        seating.ways.push(town::grown::Way { kind: town::grown::WayKind::Lane, width: 3.5, points });
        let (terraces, out) = plan(&area, &seating, (0.0, 30.0, 1));
        assert!(terraces.is_empty() && out.is_empty(), "{terraces:?} {out:?}");
    }

    #[test]
    fn a_hamlet_s_lanes_climb_its_hill_a_step_each_over_the_highest_below() {
        let steps = lanes_stepped([30.0, 20.0]);
        assert!((steps[0] - HAMLET_STEP).abs() < 1e-9, "{steps:?}");
        assert!((steps[1] - 2.0 * HAMLET_STEP).abs() < 1e-9, "{steps:?}");
        assert!((steps[2] - 3.0 * HAMLET_STEP).abs() < 1e-9, "{steps:?}");
    }

    #[test]
    fn lanes_on_flat_ground_share_one_step_and_one_less_than_half_a_step_higher_shares_the_one_below() {
        // Flat: every lane's houses at the first's ground.
        let steps = lanes_stepped([10.0, 10.0]);
        assert!(steps.iter().all(|&step| (step - HAMLET_STEP).abs() < 1e-9), "{steps:?}");
        // A slope gentler than half a step (1.2 m at a 30 m rise) between the first two, then a full step more.
        let steps = lanes_stepped([14.0, 11.0]);
        assert!((steps[0] - HAMLET_STEP).abs() < 1e-9 && (steps[1] - HAMLET_STEP).abs() < 1e-9, "{steps:?}");
        assert!((steps[2] - 2.0 * HAMLET_STEP).abs() < 1e-9, "{steps:?}");
    }

    /// The steps of three lanes 80 m apart: the first's houses at ground 10, the lane at x = -80's and x = 80's at
    /// `grounds` (x = 80 first), in that order (x = 0, -80, 80).
    fn lanes_stepped(grounds: [f64; 2]) -> [f64; 3] {
        let (area, mut seating) = hamlet(&[[7.0, 60.0], [-7.0, 80.0]], false);
        for (x, ground) in [(80.0, grounds[0]), (-80.0, grounds[1])] {
            let points = vec![[x, 4.0, 0.0], [x, 140.0, 0.0]];
            seating.ways.push(town::grown::Way { kind: town::grown::WayKind::Lane, width: 3.5, points });
            for y in [70.0, 95.0] {
                let house = seating.buildings[0].clone();
                let at = [x + 7.0, y, ground];
                let footprint = [at[0] - 4.0, at[1] - 4.4, at[0] + 4.0, at[1] + 4.4];
                seating.buildings.push(Seated { at, footprint, ..house });
            }
        }
        let (terraces, _) = plan(&area, &seating, (0.0, 30.0, 1));
        // Each lane's terrace by the lane it stands across.
        let step_at = |x: f64| {
            let strips = terraces
                .iter()
                .filter(|terrace| terrace[5] == terrace[6] && ((terrace[0] + terrace[2]) / 2.0 - x).abs() < 1.0);
            strips.map(|terrace| terrace[5]).fold(None, |_, step| Some(step))
        };
        // Each ramp climbs from the spine to its own step, no steeper than a track.
        for ramp in terraces.iter().filter(|terrace| terrace[5] != terrace[6]) {
            let run = distance([ramp[0], ramp[1]], [ramp[2], ramp[3]]);
            assert!(ramp[5] == 0.0 && (ramp[6] - ramp[5]) * 30.0 / run <= Tier::Track.steepest() + 1e-9, "{ramp:?}");
        }
        [step_at(0.0), step_at(-80.0), step_at(80.0)].map(|step| step.expect("each lane steps up"))
    }

    #[test]
    fn a_lane_meeting_a_lower_one_up_the_hill_steps_up_as_high_as_it() {
        let (area, mut seating) = hamlet(&[[7.0, 60.0], [7.0, 80.0]], false);
        // A second lane 24 m beside the first, its houses on higher ground: their terraces meet.
        seating.ways.push(town::grown::Way {
            kind: town::grown::WayKind::Lane,
            width: 3.5,
            points: vec![[24.0, 4.0, 0.0], [24.0, 120.0, 0.0]],
        });
        for y in [60.0, 80.0] {
            let house = seating.buildings[0].clone();
            let at = [31.0, y, 16.0];
            let footprint = [at[0] - 4.0, at[1] - 4.4, at[0] + 4.0, at[1] + 4.4];
            seating.buildings.push(Seated { at, footprint, ..house });
        }
        let (terraces, _) = plan(&area, &seating, (0.0, 30.0, 1));
        for x in [0.0, 24.0] {
            let strips: Vec<f64> = terraces
                .iter()
                .filter(|terrace| terrace[5] == terrace[6] && ((terrace[0] + terrace[2]) / 2.0 - x).abs() < 1.0)
                .map(|terrace| terrace[5])
                .collect();
            assert!(!strips.is_empty(), "the lane at {x} steps up: {terraces:?}");
            assert!(strips.iter().all(|&step| (step - HAMLET_STEP).abs() < 1e-9), "at {x}: {strips:?}");
        }
    }

    #[test]
    fn a_lane_too_short_for_its_ramp_stands_at_the_highest_step_its_ramp_reaches() {
        let (area, mut seating) = hamlet(&[[7.0, 40.0], [-7.0, 45.0]], false);
        // The lane runs 56 m: 20 level, then its ramp, and 8 m of terrace past it.
        seating.ways[1].points = vec![[0.0, 4.0, 0.0], [0.0, 60.0, 0.0]];
        let (terraces, _) = plan(&area, &seating, (0.0, 120.0, 1));
        let ramp = terraces.iter().find(|terrace| terrace[5] != terrace[6]).expect("the lane steps up");
        let run = distance([ramp[0], ramp[1]], [ramp[2], ramp[3]]);
        assert!((run - 28.0).abs() < 1e-6, "its ramp runs what the lane holds: {run}");
        assert!(ramp[6] < HAMLET_STEP && (ramp[6] * 120.0 / run - Tier::Track.steepest()).abs() < 1e-9, "{ramp:?}");
    }

    #[test]
    fn a_strip_by_a_hall_raises_its_doors_ground_between_the_corners() {
        // The largest hall of the library, its door's ground read along its whole turned edge.
        let library = town::plans_library();
        let hall = library
            .entries
            .iter()
            .filter(|entry| entry.kind == town::kinds::Kind::Palace)
            .max_by_key(|entry| entry.size)
            .expect("a palace");
        let at = [0.0, 0.0];
        let house = Seated {
            model: hall.id,
            at: [at[0], at[1], 10.0],
            yaw: 30.0,
            building: true,
            footprint: [-20.0, -20.0, 20.0, 20.0],
            kind: "palace".to_owned(),
            open: true,
            grounded: false,
        };
        let (_, _, half) = house.frame();
        assert!(2.0 * half[0] > 12.0, "wider than a 3x3 grid's spacing: {half:?}");
        // A short strip just past its doors' ground, a quarter of the way along one side: between a 3x3 grid's points.
        let [x, y] = house.world([half[0] / 2.0, -(half[1] + DOORS_M + 2.5)]);
        let strip = [x, y, x, y, 0.5, 0.1, 0.1];
        assert!(raises(&house, &[strip], 30.0, 0.0));
        let [x, y] = house.world([half[0] / 2.0, -(half[1] + DOORS_M + 4.0)]);
        assert!(!raises(&house, &[[x, y, x, y, 0.5, 0.1, 0.1]], 30.0, 0.0), "one past its reach does not");
    }

    #[test]
    fn a_line_is_measured_and_cut_along_its_length() {
        let line = [[0.0, 0.0], [10.0, 0.0], [10.0, 10.0]];
        assert_eq!(along_line(&line, [4.0, 3.0]), (4.0, 3.0));
        assert_eq!(along_line(&line, [12.0, 6.0]), (16.0, 2.0));
        assert_eq!(stretch(&line, 5.0, 15.0), [[5.0, 0.0], [10.0, 0.0], [10.0, 5.0]]);
        assert_eq!(stretch(&line, 12.0, 12.0), [[10.0, 2.0]]);
    }
}
