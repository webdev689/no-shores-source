//! Keeping a layout's ways and what stands clear of each other: no way is laid through what stands, a way stops at the
//! set piece at an area's middle and bends round a room's corner, and what a way runs over is left out.

use crate::field::{CELL_M, Field, Water, distance};
use crate::paths::{Blocked, KEEP_OFF_M, Path, Tier};
use crate::seat::Seating;
use std::f64::consts::{PI, TAU};

/// How far apart the points of a footpath round a piece lie, and the furthest past its ways' ends it is laid, metres.
const ROUND_STEP_M: f64 = 6.0;
const ROUND_WIDEST_M: f64 = 12.0;

/// How far round a point a ring of buildings at a small place's middle stands that a way ending there stops short of,
/// as a coven's huts round its clearing, metres.
const MIDDLE_BUILDINGS_M: f64 = 25.0;

/// How far from a point the pieces standing over it reach: a set piece at an area's middle, its tower or its hull, and
/// where a ring of three or more buildings stands within `MIDDLE_BUILDINGS_M` of it, to their farthest corner.
pub(crate) fn rim_of(seating: &Seating, at: [f64; 2]) -> f64 {
    let solids = seating.solids.iter().map(|solid| {
        let [west, north, east, south, _, _] = solid.bounds();
        [west, north, east, south]
    });
    let props = seating.props.iter().map(|prop| prop.footprint);
    let over = solids
        .chain(props)
        .filter(|&[west, north, east, south]| at[0] >= west && at[0] <= east && at[1] >= north && at[1] <= south)
        .flat_map(|[west, north, east, south]| [[west, north], [east, north], [east, south], [west, south]])
        .map(|corner| distance(corner, at))
        .fold(0.0, f64::max);
    let near: Vec<&crate::seat::Seated> =
        seating.buildings.iter().filter(|building| building.gap(at) <= MIDDLE_BUILDINGS_M).collect();
    // One or two past the middle a way reaches the middle beside; a ring, as a coven's huts, it would thread between.
    let buildings = near.iter().filter(|_| near.len() > 2).flat_map(|building| {
        let (_, _, half) = building.frame();
        [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]]
            .map(|[across, deep]| building.world([across * half[0], deep * half[1]]))
    });
    buildings.map(|corner| distance(corner, at)).fold(over, f64::max)
}

/// Ends each way that ends at a point `rim` metres short of it, past what stands there by the room the way keeps
/// from what stands (`keep_off_paths`), so the way stops at the piece and the piece stays; a way shorter than that
/// is left whole.
pub(crate) fn end_at_rim(paths: &mut [Path], at: [f64; 2], rim: f64) {
    if rim <= 0.0 {
        return;
    }
    for path in paths {
        let keep = rim + path.tier.width() / 2.0 + 1.2;
        for reversed in [false, true] {
            if reversed {
                path.points.reverse();
            }
            let ends_here = path.points.last().is_some_and(|&end| distance(end, at) < CELL_M);
            // The last point outside the rim, unless the way's own end is: then nothing of it stands in the piece.
            let inside = path.points.iter().rposition(|&point| distance(point, at) >= keep);
            if let (true, Some(last)) = (ends_here, inside.filter(|&last| last + 1 < path.points.len())) {
                // The way's last point outside the rim, then on along its next segment to the rim.
                let (out, next) = (path.points[last], path.points[last + 1]);
                let along = |share: f64| [out[0] + (next[0] - out[0]) * share, out[1] + (next[1] - out[1]) * share];
                let step = 0.25 / distance(out, next).max(0.25);
                let mut share = 0.0;
                while share + step <= 1.0 && distance(along(share + step), at) >= keep {
                    share += step;
                }
                // A way of one straight segment is cut too, as long as some of it is left.
                if last > 0 || share > 0.0 {
                    path.points.truncate(last + 1);
                    if share > 0.0 {
                        path.points.push(along(share));
                    }
                }
            }
            if reversed {
                path.points.reverse();
            }
        }
    }
}

/// The footpaths round what stands at a place's middle that join the ways stopped at its rim (`end_at_rim`): from each
/// way's end round to the next by bearing, the widest gap between them left open, so the ways meet as a body walks
/// round the piece. Each is laid as close round as it keeps on walkable land clear of everything standing, up to
/// ROUND_WIDEST_M further out; one that never does is not laid.
pub(crate) fn round_rim(paths: &[Path], at: [f64; 2], rim: f64, field: &Field, seating: &Seating) -> Vec<Path> {
    let reach = rim + Tier::Track.width() / 2.0 + 1.2 + CELL_M;
    let mut ends: Vec<[f64; 2]> = paths
        .iter()
        .flat_map(|path| path.points.first().into_iter().chain(path.points.last()))
        .copied()
        .filter(|&end| distance(end, at) > rim && distance(end, at) <= reach)
        .collect();
    let bearing = |point: [f64; 2]| libm::atan2(point[1] - at[1], point[0] - at[0]);
    ends.sort_by(|one, two| bearing(*one).total_cmp(&bearing(*two)));
    ends.dedup_by(|one, two| distance(*one, *two) < 1.0);
    if rim <= 0.0 || ends.len() < 2 {
        return Vec::new();
    }
    let gap = |nth: usize| (bearing(ends[(nth + 1) % ends.len()]) - bearing(ends[nth])).rem_euclid(TAU);
    let widest = (0..ends.len()).max_by(|&one, &two| gap(one).total_cmp(&gap(two))).unwrap_or(0);
    // The round clears every end's way, so it goes out as far as the farthest of them.
    let farthest = ends.iter().map(|&end| distance(end, at)).fold(0.0, f64::max);
    let standing = standing_prints(seating);
    let clear = |point: [f64; 2]| open_ground(field, &standing, point, Tier::Footpath.width() / 2.0 + KEEP_OFF_M);
    let round = |from: [f64; 2], to: [f64; 2], turn: f64, out: f64| -> Vec<[f64; 2]> {
        let steps = ((turn * out / ROUND_STEP_M).ceil() as usize).max(1);
        let arc = (0..=steps).map(|step| {
            let angle = bearing(from) + turn * step as f64 / steps as f64;
            [at[0] + libm::cos(angle) * out, at[1] + libm::sin(angle) * out]
        });
        std::iter::once(from).chain(arc).chain(std::iter::once(to)).collect()
    };
    // The arc and the far half of each step out to it from a way's end; the end itself is its way's.
    let laid = |points: &[[f64; 2]]| {
        let last = points.len() - 1;
        let half = |one: [f64; 2], two: [f64; 2]| [(one[0] + two[0]) / 2.0, (one[1] + two[1]) / 2.0];
        let steps_out = [half(points[0], points[1]), half(points[last], points[last - 1])];
        steps_out.into_iter().all(clear)
            && points[1..last].windows(2).all(|pair| {
                let pieces = (distance(pair[0], pair[1]) / (ROUND_STEP_M / 2.0)).ceil().max(1.0) as usize;
                (0..=pieces).all(|piece| {
                    let share = piece as f64 / pieces as f64;
                    clear([
                        pair[0][0] + (pair[1][0] - pair[0][0]) * share,
                        pair[0][1] + (pair[1][1] - pair[0][1]) * share,
                    ])
                })
            })
    };
    let joining = (0..ends.len()).filter(|&nth| nth != widest).filter_map(|nth| {
        let (from, to) = (ends[nth], ends[(nth + 1) % ends.len()]);
        let outs = (0..=ROUND_WIDEST_M as usize / 2).map(|wider| farthest + 2.0 * wider as f64);
        let points = outs.map(|out| round(from, to, gap(nth), out)).find(|points| laid(points))?;
        Some(Path { tier: Tier::Footpath, points, crossings: Vec::new(), heights: Vec::new() })
    });
    joining.collect()
}

/// Lays the footpaths round each piece of `rims` (its middle and its rim) after the ways, and how many ways came first.
pub(crate) fn join_round(paths: &mut Vec<Path>, rims: &[([f64; 2], f64)], field: &Field, seating: &Seating) -> usize {
    let ways = paths.len();
    let round: Vec<Path> = rims.iter().flat_map(|&(at, rim)| round_rim(paths, at, rim, field, seating)).collect();
    paths.extend(round);
    ways
}

/// The prints a way round a piece keeps off: every building, and every prop and solid too large for `keep_off_paths`
/// to clear off a way (the middle's own piece among them); what is small is cleared from it as from any way.
fn standing_prints(seating: &Seating) -> Vec<[f64; 4]> {
    let area = |[west, north, east, south]: [f64; 4]| (east - west) * (south - north);
    let large_props = seating.props.iter().map(|prop| prop.footprint).filter(|&print| area(print) > LARGE_PROP_M2);
    let buildings = seating.buildings.iter().map(|building| building.footprint);
    let solids = seating
        .solids
        .iter()
        .map(|solid| solid.bounds())
        .filter(|&[west, north, east, south, _, _]| (east - west).max(south - north) > SMALL_SOLID_M);
    let solids = solids.map(|[west, north, east, south, _, _]| [west, north, east, south]);
    buildings.chain(large_props).chain(solids).collect()
}

/// The ground a prop covers past which a way does not run through it, square metres (`blocked_by` in lib.rs).
const LARGE_PROP_M2: f64 = 6.0;

/// Whether a body may walk at `at`: dry land a way crosses (`paths::find`'s ground), `keep` metres off every print.
fn open_ground(field: &Field, prints: &[[f64; 4]], at: [f64; 2], keep: f64) -> bool {
    let Some((column, row)) = field.cell_of(at[0], at[1]) else { return false };
    let cell = field.index(column, row);
    let land = field.water[cell] == Water::Dry && field.slope[cell] <= 1.2 && field.walkable(cell);
    let off = |&[west, north, east, south]: &[f64; 4]| {
        at[0] < west - keep || at[0] > east + keep || at[1] < north - keep || at[1] > south + keep
    };
    land && prints.iter().all(off)
}

/// Bends each way round the buildings walked into where it would graze one, as it may near its end's yard: a point of
/// the way inside one, or within its half-width of one, is pushed out past that width, and where a segment passes
/// within it, a point pushed out is put in at its nearest.
pub(crate) fn round_rooms(paths: &mut [Path], seating: &Seating) {
    let rooms: Vec<&crate::seat::Seated> = seating.buildings.iter().filter(|building| building.open).collect();
    for path in paths {
        let reach = path.tier.width() / 2.0 + 0.3;
        // A point within reach of a room, pushed out past it; one inside it, out across its nearest wall.
        let pushed = |point: [f64; 2]| {
            rooms.iter().find_map(|room| {
                let (nearest, off) = room.nearest(point);
                if off <= 1e-6 {
                    return Some(room.out_past(point, reach + 0.3));
                }
                (off < reach).then(|| {
                    let push = (reach + 0.3) / off;
                    [nearest[0] + (point[0] - nearest[0]) * push, nearest[1] + (point[1] - nearest[1]) * push]
                })
            })
        };
        // Where a segment's point, in tenths along it, comes within reach of a room: that point pushed out past it.
        let grazed = |from: [f64; 2], to: [f64; 2]| {
            (1..10)
                .map(|tenth| f64::from(tenth) / 10.0)
                .find_map(|share| pushed([from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]))
        };
        // A point pushed off one room into another's reach would only zig-zag between them: the way is left as it
        // runs there. A segment bends three times at the most.
        let fits = |point: [f64; 2]| rooms.iter().all(|room| room.gap(point) >= reach);
        // The way's own points between its ends are pushed out first, as its segments then bend.
        let inner = path.points.len().saturating_sub(1);
        for point in path.points.iter_mut().take(inner).skip(1) {
            if let Some(out) = pushed(*point).filter(|&out| fits(out)) {
                *point = out;
            }
        }
        let mut bent = Vec::with_capacity(path.points.len());
        bent.extend(path.points.first().copied());
        for pair in path.points.windows(2) {
            let mut from = pair[0];
            for _ in 0..3 {
                match grazed(from, pair[1]) {
                    Some(point) if fits(point) => {
                        bent.push(point);
                        from = point;
                    }
                    _ => break,
                }
            }
            bent.push(pair[1]);
        }
        path.points = bent;
    }
}

/// Leaves out what a path runs over: a cart or a fence in the middle of a track, a lantern on its post.
pub(crate) fn keep_off_paths(seating: &mut Seating, paths: &[Path], height: &dyn Fn(f64, f64) -> f64) {
    let clear = |at: [f64; 2], spread: f64| {
        paths.iter().all(|path| {
            let reach = path.tier.width() / 2.0 + 0.6 + spread;
            path.points.windows(2).all(|pair| crate::paths::off_line(at, pair[0], pair[1]) > reach)
        })
    };
    let off_ways = |print: [f64; 4]| crate::paths::clear_of(print, paths);
    // A prop goes where any of its footprint reaches onto a way's width: a ship's hull as well as a lantern.
    seating.props.retain(|prop| off_ways(prop.footprint));
    // So does a building not walked into that a way runs by, with what is its: its pads under it, its plinth about its
    // origin and its stairs leaning out from its door, turned as it is, each nearer it than any other building.
    let gone: Vec<[f64; 2]> = seating
        .buildings
        .iter()
        .filter(|building| {
            !building.open
                && !paths.iter().all(|path| {
                    let reach = path.tier.width() / 2.0 + 0.3;
                    path.points.windows(2).all(|pair| building.off_line(pair[0], pair[1]) > reach)
                })
        })
        .map(|building| [building.at[0], building.at[1]])
        .collect();
    let gone_owner = |at: [f64; 2], by: f64, turn: Option<f64>| {
        seating.owner(at).is_some_and(|building| {
            let turned = turn.is_none_or(|turn| {
                (turn - building.yaw.to_radians())
                    .rem_euclid(PI)
                    .min(PI - (turn - building.yaw.to_radians()).rem_euclid(PI))
                    < 1e-6
            });
            gone.contains(&[building.at[0], building.at[1]]) && building.gap(at) <= by && turned
        })
    };
    let pads: Vec<bool> = seating
        .pads
        .iter()
        .map(|pad| {
            let [west, north, east, south] = pad.bounds;
            gone_owner([(west + east) / 2.0, (north + south) / 2.0], crate::collide::STRIPS_KEEP_M, None)
        })
        .collect();
    let solids: Vec<bool> = seating
        .solids
        .iter()
        .map(|solid| {
            let at = [solid.at[0], solid.at[1]];
            let stairs = solid.lean != 0.0 && gone_owner(at, town::standing::DOOR_STREET_M, Some(solid.turn));
            solid.material == city::solids::Material::Stone && (gone.contains(&at) || stairs)
        })
        .collect();
    let mut flags = pads.into_iter();
    seating.pads.retain(|_| !flags.next().unwrap_or(false));
    let mut flags = solids.into_iter();
    seating.solids.retain(|_| !flags.next().unwrap_or(false));
    seating.buildings.retain(|building| !gone.contains(&[building.at[0], building.at[1]]));
    // The set pieces' small solids standing on the ground in a way's path (a lantern, a fire's stones), and what stands
    // on them, go too: a deck, a pile in the water or a work's great stones keep their places.
    let place =
        |solid: &city::solids::Solid| ((solid.at[0] * 100.0).round() as i64, (solid.at[1] * 100.0).round() as i64);
    let in_the_way: std::collections::BTreeSet<(i64, i64)> = seating
        .solids
        .iter()
        .filter(|solid| {
            let small = solid.size[0].max(solid.size[1]) <= SMALL_SOLID_M;
            let ground_at = height(solid.at[0], solid.at[1]);
            let standing = solid.at[2] >= ground_at - 1.2 && solid.at[2] <= ground_at + 0.05;
            small && standing && !clear([solid.at[0], solid.at[1]], solid.size[0].max(solid.size[1]) / 2.0)
        })
        .map(place)
        .collect();
    seating.solids.retain(|solid| !in_the_way.contains(&place(solid)));
}

/// The widest a set piece's solid may be and still be cleared out of a way, metres: a post, a lantern, a stone.
const SMALL_SOLID_M: f64 = 2.5;

/// The cells a path may not cross: under a building, a set piece's solid or a large prop, or within `KEEP_OFF_M` of
/// it, each at least a cell wide.
pub(crate) fn blocked_by(field: &Field, seating: &Seating) -> Blocked {
    let mut blocked = vec![false; field.columns * field.rows];
    let solids = seating.solids.iter().map(|solid| {
        let [west, north, east, south, _, _] = solid.bounds();
        [west, north, east, south]
    });
    let large_props = seating
        .props
        .iter()
        .map(|prop| prop.footprint)
        .filter(|print| (print[2] - print[0]) * (print[3] - print[1]) > 6.0);
    let prints: Vec<[f64; 4]> = solids.chain(large_props).collect();
    // A building blocks every cell whose middle stands under it or `KEEP_OFF_M` from it, turned with it; one walked
    // into every cell reaching under it, so no way runs through its walls.
    for building in &seating.buildings {
        let keep = KEEP_OFF_M + if building.open { CELL_M / 2.0 } else { 0.0 };
        let [west, north, east, south] = building.footprint;
        let cell = |value: f64, cells: usize| (value / CELL_M).floor().clamp(0.0, cells as f64 - 1.0) as usize;
        let columns = cell(west - keep - field.west, field.columns)..=cell(east + keep - field.west, field.columns);
        for row in cell(north - keep - field.north, field.rows)..=cell(south + keep - field.north, field.rows) {
            for column in columns.clone() {
                if building.gap(field.centre(column, row)) <= keep {
                    blocked[field.index(column, row)] = true;
                }
            }
        }
    }
    // A cell is blocked where its middle stands under something, or `KEEP_OFF_M` from it; a print thinner than a cell
    // is taken as a cell wide, so a thin wall never slips between the cells' middles.
    for [west, north, east, south] in prints {
        let widen = |low: f64, high: f64| {
            let short = ((CELL_M - (high - low)) / 2.0).max(0.0);
            (low - short - KEEP_OFF_M, high + short + KEEP_OFF_M)
        };
        let ((west, east), (north, south)) = (widen(west, east), widen(north, south));
        let column_of = |x: f64| ((x - field.west) / CELL_M - 0.5).ceil().max(0.0) as usize;
        let row_of = |y: f64| ((y - field.north) / CELL_M - 0.5).ceil().max(0.0) as usize;
        for row in row_of(north)..=row_of(south).min(field.rows) {
            for column in column_of(west)..=column_of(east).min(field.columns) {
                if row >= field.rows || column >= field.columns {
                    continue;
                }
                let [x, y] = field.centre(column, row);
                if x >= west && x <= east && y >= north && y <= south {
                    blocked[field.index(column, row)] = true;
                }
            }
        }
    }
    Blocked(blocked)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn way(points: Vec<[f64; 2]>) -> Path {
        Path { tier: Tier::Track, points, crossings: Vec::new(), heights: Vec::new() }
    }

    #[test]
    fn a_ways_point_by_a_room_is_pushed_out_past_the_ways_half_width() {
        // A track bending at a point a metre south of a house walked into.
        let house = crate::seat::Seated {
            model: 1,
            at: [0.0; 3],
            yaw: 0.0,
            building: true,
            footprint: [-5.0, -10.0, 5.0, 0.0],
            kind: "house".to_owned(),
            open: true,
            grounded: true,
        };
        let seating = Seating { buildings: vec![house], ..Seating::default() };
        // The bend a metre south of its wall, and a metre inside it.
        for bend in [[0.0, 1.0], [0.0, -1.0]] {
            let mut ways = vec![way(vec![[-40.0, 10.0], bend, [40.0, 10.0]])];
            round_rooms(&mut ways, &seating);
            let reach = Tier::Track.width() / 2.0 + 0.3;
            for pair in ways[0].points.windows(2) {
                for tenth in 0..=10 {
                    let share = f64::from(tenth) / 10.0;
                    let at = [
                        pair[0][0] + (pair[1][0] - pair[0][0]) * share,
                        pair[0][1] + (pair[1][1] - pair[0][1]) * share,
                    ];
                    assert!(at[0].abs() > 5.0 + reach || at[1] >= reach - 1e-9, "{at:?} grazes the house: {ways:?}");
                }
            }
        }
    }

    #[test]
    fn a_way_ending_outside_the_rim_near_the_middle_is_left_as_it_is() {
        // Its end within a cell of the middle, but past the rim: nothing of it stands in the piece.
        let keep = 3.0 + Tier::Track.width() / 2.0 + 1.2;
        let end = [keep + 0.5, 0.0];
        assert!(distance(end, [0.0, 0.0]) < CELL_M, "the end is within a cell of the middle");
        let mut ways = vec![way(vec![[100.0, 0.0], end])];
        end_at_rim(&mut ways, [0.0, 0.0], 3.0);
        assert_eq!(ways[0].points, vec![[100.0, 0.0], end]);
    }

    #[test]
    fn a_way_of_one_straight_segment_stops_at_the_rim_too() {
        // A gate at the middle, a way straight to it from 100 m east, either way round.
        let mut ways = vec![way(vec![[100.0, 0.0], [0.0, 0.0]]), way(vec![[0.0, 0.0], [0.0, 100.0]])];
        end_at_rim(&mut ways, [0.0, 0.0], 5.0);
        let keep = 5.0 + Tier::Track.width() / 2.0 + 1.2;
        for way in &ways {
            assert_eq!(way.points.len(), 2, "{way:?}");
            let nearest = way.points.iter().map(|&point| distance(point, [0.0, 0.0])).fold(f64::INFINITY, f64::min);
            assert!(nearest >= keep && nearest < keep + 0.3, "stopped at the rim: {way:?}");
        }
    }

    #[test]
    fn the_ways_stopped_at_a_pieces_rim_are_joined_round_it_and_never_through_it() {
        // Three ways come to a tower at the middle from the east, the north and the west, each stopped at its rim.
        let mut ways = vec![
            way(vec![[100.0, 0.0], [50.0, 0.0], [0.0, 0.0]]),
            way(vec![[0.0, -100.0], [0.0, -50.0], [0.0, 0.0]]),
            way(vec![[-100.0, 0.0], [-50.0, 0.0], [0.0, 0.0]]),
        ];
        end_at_rim(&mut ways, [0.0, 0.0], 8.0);
        let field = Field::level(-160.0, -160.0, 40, 40);
        let round = round_rim(&ways, [0.0, 0.0], 8.0, &field, &Seating::default());
        assert_eq!(round.len(), 2, "three ends joined by two, the widest gap (the south) left open");
        for path in &round {
            assert!(
                path.points.iter().all(|&point| distance(point, [0.0, 0.0]) > 8.0),
                "round the rim, not through it"
            );
            let ends = [path.points[0], path.points[path.points.len() - 1]];
            for end in ends {
                assert!(ways.iter().any(|way| way.points.last() == Some(&end)), "each joins a way's end: {end:?}");
            }
            assert!(path.points.iter().all(|point| point[1] <= 1e-9), "by the north, the way round the closed side");
        }
        assert!(
            round_rim(&ways[..1], [0.0, 0.0], 8.0, &field, &Seating::default()).is_empty(),
            "one alone joins nothing"
        );
        let hut = |footprint: [f64; 4]| crate::seat::Seated {
            model: 0,
            at: [0.0, 0.0, 0.0],
            yaw: 0.0,
            building: false,
            footprint,
            kind: String::new(),
            open: false,
            grounded: false,
        };
        // A hut between the north and the east ways: the way round goes out past it.
        let mut seating = Seating { props: vec![hut([6.0, -12.0, 10.0, -6.0])], ..Seating::default() };
        let round = round_rim(&ways, [0.0, 0.0], 8.0, &field, &seating);
        let past =
            |path: &Path| path.points[1..path.points.len() - 1].iter().all(|&point| distance(point, [0.0; 2]) > 18.0);
        assert_eq!(round.len(), 2, "both joins still laid: {round:?}");
        assert!(round.iter().any(past), "the one by the hut runs out past it: {round:?}");
        seating.props.push(hut([-30.0, -30.0, 30.0, -8.6]));
        let round = round_rim(&ways, [0.0, 0.0], 8.0, &field, &seating);
        assert!(round.iter().all(|path| path.points.iter().all(|point| point[1] > -8.0)), "none north: {round:?}");
    }

    #[test]
    fn a_building_a_way_runs_by_goes_with_its_pads_plinth_and_stairs() {
        use crate::seat::{Seating, seat};
        let field = Field::level(-96.0, -96.0, 24, 24);
        let section = vec![true; field.columns * field.rows];
        let land = land::grid::Grid::new(40, 40, -1000.0, -1000.0, 50.0).like(5.0);
        let coast = land.like(land::relief::COAST_REACH_M);
        let ground = land::ground::Ground::new(&land, &coast, &vec![0.0; land.data.len()], &[], &Default::default(), 1);
        // A barn of the plan library turned 30 degrees at the origin, and a way in to its door.
        let barn =
            town::plans_library().entries.iter().find(|entry| entry.kind == town::kinds::Kind::Barn).expect("a barn");
        let anchor =
            town::grown::Anchor { district: town::districts::District::Residential, way: 0, sample: 0, side: 1 };
        let building = town::grown::Building {
            anchor,
            plan: barn.id,
            kind: "barn".to_owned(),
            at: [0.0, 0.0, 5.0],
            yaw: 30.0,
            corners: [[0.0; 2]; 4],
            door: [0.0; 3],
            front: town::grown::Front::Clearing,
            district: town::districts::District::Residential,
            footing: town::grown::Footing::Plinth { low: 4.0 },
        };
        let stands = vec![
            town::grown::Stand::new(town::grown::StandKind::Plinth, [0.0, 0.0, 4.0], [8.0, 8.0, 0.6], 30.0),
            town::grown::Stand::new(town::grown::StandKind::Stairs, [4.0, 9.0, 4.4], [1.2, 2.0, 0.6], 30.0),
        ];
        let town = town::grown::Town { buildings: vec![building], stands, ..Default::default() };
        let mut seating = Seating::default();
        seat(&mut seating, (&crate::book::Book::default(), &town), &ground, (&field, &section), &|_| true);
        assert!(
            !seating.pads.is_empty() && seating.solids.iter().any(|solid| solid.lean != 0.0),
            "seated with its stairs"
        );
        // A house walked into beside it, and a flight leaning out from its door, turned as the barn is but nearer the
        // house: they stay.
        // 2 m past the barn's +z wall, half a metre short of the house's.
        let barn = seating.buildings[0].clone();
        let (middle, _, half) = barn.frame();
        let theirs = barn.world([0.0, half[1] + 2.0]);
        let out = [(theirs[0] - middle[0]) / (half[1] + 2.0), (theirs[1] - middle[1]) / (half[1] + 2.0)];
        let plan = &crate::book::plans()[&town::plan_library::FIRST_PLAN_ID];
        let house_half = (plan.max[2] - plan.min[2]) / 2.0 + 0.5;
        let house = crate::seat::Seated {
            model: town::plan_library::FIRST_PLAN_ID,
            at: [theirs[0] + out[0] * house_half, theirs[1] + out[1] * house_half, 5.0],
            yaw: 210.0,
            building: true,
            footprint: [0.0; 4],
            kind: "house".to_owned(),
            open: true,
            grounded: false,
        };
        let flight = city::solids::Solid::upright(
            city::solids::Shape::Block,
            [theirs[0], theirs[1], 5.0],
            [1.2, 2.0, 0.6],
            city::solids::Material::Stone,
        );
        seating.solids.push(city::solids::Solid { lean: 0.3, ..flight.turned(30_f64.to_radians()) });
        assert!(seating.buildings[0].gap(theirs) <= town::standing::DOOR_STREET_M, "within the barn's stairs' reach");
        seating.buildings.push(house);
        keep_off_paths(&mut seating, &[way(vec![[-40.0, 0.0], [40.0, 0.0]])], &|_, _| 5.0);
        assert!(seating.buildings.len() == 1 && seating.pads.is_empty(), "{:?}", seating.pads);
        assert_eq!(
            seating.solids.len(),
            1,
            "its plinth and stairs go with it, its neighbour's stay: {:?}",
            seating.solids
        );
    }
}
