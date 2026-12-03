//! What a room needs of a tract besides its ground: the ring its floor's edge runs round, a little inside it, which
//! keeps its foes on the floor; the ring round all its ground, where a body may stand; the posts its bands of foes
//! stand at, spread along its floor off the trail; and its spots, more points of its floor off the trail for what
//! stands there in turn (waves, nodes and pieces). Each is drawn from the tract's seed on a stream of its own, so the
//! ground and the dressing are laid as they are without them.

use crate::shape::Shape;
use crate::tract::Door;
use isle::draws::{Draws, mix};
use movement::Block;
use std::collections::BTreeMap;

/// How far inside the floor's edge its ring runs, metres.
const FLOOR_INSET_M: f64 = 1.0;
/// How far apart the grid the rings are traced on stands, metres.
const TRACE_M: f64 = 2.0;
/// How many posts and spots a tract holds, least and most.
const POSTS: [usize; 2] = [3, 6];
const SPOTS: [usize; 2] = [8, 16];
/// Where a post or a spot may stand, metres: how far apart the points tried stand, how far inside the floor's edge,
/// how far off the trail's clear breadth, how far from the arrival and each door, and how far clear of a solid.
const TRIED_M: f64 = 4.0;
const INSIDE_M: f64 = 1.5;
const OFF_TRAIL_M: f64 = 1.0;
const CLEAR_OF_DOORS_M: f64 = 24.0;
const CLEAR_OF_SOLIDS_M: f64 = 1.5;
/// How far apart two posts stand at least, and two spots or a spot and a post, metres.
const POSTS_APART_M: f64 = 30.0;
const SPOTS_APART_M: f64 = 10.0;
/// How far short of the farthest point a pick may fall: any as far as this share of the farthest is drawn among.
const SPREAD: f64 = 0.6;

/// A tract's sites as a room takes them.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Sites {
    pub floor: Vec<[f64; 2]>,
    pub section: Vec<[f64; 2]>,
    pub posts: Vec<[f64; 2]>,
    pub spots: Vec<[f64; 2]>,
}

/// A tract's sites: its rings traced round its shape (the section `ground_out` metres past the floor's edge, where its
/// ground ends), and its posts and spots drawn from `seed` among the floor's points clear of its trail, its arrival,
/// its doors, its solids and its bare ground.
pub(crate) fn sites(
    shape: &Shape,
    ground_out: f64,
    (blocks, bare): (&[Block], &[([f64; 2], f64)]),
    (arrive, way_in, way_on): ([f64; 2], &Door, &Door),
    seed: u64,
) -> Sites {
    let floor = ring(shape, FLOOR_INSET_M);
    let section = ring(shape, -ground_out - TRACE_M);
    let [west, north, east, south] = shape.reach();
    let doors = [arrive, way_in.at, way_on.at];
    let clear_breadth = shape.trail_half + OFF_TRAIL_M;
    let mut tried = Vec::new();
    for row in 0..=((south - north) / TRIED_M) as u32 {
        for column in 0..=((east - west) / TRIED_M) as u32 {
            let at = [west + f64::from(column) * TRIED_M, north + f64::from(row) * TRIED_M];
            let open = shape.inside(at) >= INSIDE_M
                && shape.trail_distance(at) > clear_breadth
                && doors.iter().all(|&door| apart(at, door) >= CLEAR_OF_DOORS_M)
                && bare.iter().all(|&(middle, reach)| apart(at, middle) >= reach);
            if open {
                tried.push(at);
            }
        }
    }
    let clear = |at: [f64; 2]| {
        blocks.iter().all(|block| {
            at[0] < block.min_x - CLEAR_OF_SOLIDS_M
                || at[0] > block.max_x + CLEAR_OF_SOLIDS_M
                || at[1] < block.min_y - CLEAR_OF_SOLIDS_M
                || at[1] > block.max_y + CLEAR_OF_SOLIDS_M
        })
    };
    let mut draws = Draws::of(mix(seed, 0x7a4), 0);
    let wanted = |draws: &mut Draws, [least, most]: [usize; 2]| least + draws.index(most - least + 1);
    let posts_wanted = wanted(&mut draws, POSTS);
    let posts = spread(&tried, &[arrive], (posts_wanted, POSTS_APART_M), &clear, &mut draws);
    let spots_wanted = wanted(&mut draws, SPOTS);
    let mut kept: Vec<[f64; 2]> = vec![arrive];
    kept.extend(&posts);
    let spots = spread(&tried, &kept, (spots_wanted, SPOTS_APART_M), &clear, &mut draws);
    Sites { floor, section, posts, spots }
}

fn apart(one: [f64; 2], other: [f64; 2]) -> f64 {
    libm::hypot(one[0] - other[0], one[1] - other[1])
}

/// Up to `wanted` of the points tried, each at least `least` from every other and from those `kept` already, spread
/// as far apart as they lie: each drawn among those nearly as far from the rest as the farthest, and kept only where
/// it stands clear.
fn spread(
    tried: &[[f64; 2]],
    kept: &[[f64; 2]],
    (wanted, least): (usize, f64),
    clear: &dyn Fn([f64; 2]) -> bool,
    draws: &mut Draws,
) -> Vec<[f64; 2]> {
    let nearest_of = |at: [f64; 2]| kept.iter().map(|&other| apart(at, other)).fold(f64::INFINITY, f64::min);
    let mut left: Vec<([f64; 2], f64)> = tried.iter().map(|&at| (at, nearest_of(at))).collect();
    let mut picked = Vec::new();
    while picked.len() < wanted {
        left.retain(|&(_, nearest)| nearest >= least);
        let farthest = left.iter().map(|&(_, nearest)| nearest).fold(0.0, f64::max);
        let near_enough: Vec<usize> = (0..left.len()).filter(|&at| left[at].1 >= farthest * SPREAD).collect();
        if near_enough.is_empty() {
            break;
        }
        let chosen = near_enough[draws.index(near_enough.len())];
        let (at, _) = left.swap_remove(chosen);
        if !clear(at) {
            continue;
        }
        for (other, nearest) in &mut left {
            *nearest = nearest.min(apart(*other, at));
        }
        picked.push(at);
    }
    picked
}

/// The ring where the floor's edge runs `inward` metres inside it (outside it where negative), traced on a grid
/// round the shape: of each closed line of it, the one round the most ground.
fn ring(shape: &Shape, inward: f64) -> Vec<[f64; 2]> {
    let [west, north, east, south] = shape.reach();
    // Past the edge by two steps more than the line runs out, so the grid's own edge lies wholly outside it.
    let out = inward.min(0.0).abs() + 2.0 * TRACE_M;
    let (west, north) = (west - out, north - out);
    let columns = ((east + out - west) / TRACE_M).ceil() as usize;
    let rows = ((south + out - north) / TRACE_M).ceil() as usize;
    let point = |column: usize, row: usize| [west + column as f64 * TRACE_M, north + row as f64 * TRACE_M];
    let value: Vec<f64> = (0..=rows)
        .flat_map(|row| (0..=columns).map(move |column| (column, row)))
        .map(|(column, row)| shape.inside(point(column, row)) - inward)
        .collect();
    let at = |column: usize, row: usize| value[row * (columns + 1) + column];
    traced(columns, rows, &at, &point)
}

/// An edge of the grid by its kind (0 running east, 1 running south), its column and its row.
type Edge = (u8, usize, usize);

/// The longest closed line where `value` crosses 0 over a grid of `columns` by `rows` cells, each cell's crossings
/// joined so the side over 0 lies always on the same hand, so the lines join cell to cell (marching squares).
fn traced(
    columns: usize,
    rows: usize,
    value: &dyn Fn(usize, usize) -> f64,
    point: &dyn Fn(usize, usize) -> [f64; 2],
) -> Vec<[f64; 2]> {
    let crossing = |(kind, column, row): Edge| {
        let (end_column, end_row) = if kind == 0 { (column + 1, row) } else { (column, row + 1) };
        let (from, to) = (value(column, row), value(end_column, end_row));
        let share = from / (from - to);
        let (one, other) = (point(column, row), point(end_column, end_row));
        [one[0] + (other[0] - one[0]) * share, one[1] + (other[1] - one[1]) * share]
    };
    let mut next: BTreeMap<Edge, Edge> = BTreeMap::new();
    for row in 0..rows {
        for column in 0..columns {
            // Round the cell clockwise (y runs south): its corners, and the edge from each to the next.
            let corners = [(column, row), (column + 1, row), (column + 1, row + 1), (column, row + 1)];
            let edges: [Edge; 4] = [(0, column, row), (1, column + 1, row), (0, column, row + 1), (1, column, row)];
            let over = corners.map(|(column, row)| value(column, row) > 0.0);
            // Each crossing in turn round the cell, out of the side over 0 or into it.
            let mut crossings: Vec<(Edge, bool)> =
                (0..4).filter(|&at| over[at] != over[(at + 1) % 4]).map(|at| (edges[at], over[at])).collect();
            if crossings.is_empty() {
                continue;
            }
            let first_out = crossings.iter().position(|&(_, out)| out).unwrap_or(0);
            crossings.rotate_left(first_out);
            let middle = corners.iter().map(|&(column, row)| value(column, row)).sum::<f64>() > 0.0;
            if crossings.len() == 4 && !middle {
                next.insert(crossings[0].0, crossings[3].0);
                next.insert(crossings[2].0, crossings[1].0);
            } else {
                for pair in crossings.chunks(2) {
                    next.insert(pair[0].0, pair[1].0);
                }
            }
        }
    }
    let mut best: (f64, Vec<[f64; 2]>) = (0.0, Vec::new());
    while let Some((&start, _)) = next.first_key_value() {
        let mut line = Vec::new();
        let mut at = start;
        while let Some(to) = next.remove(&at) {
            line.push(crossing(at));
            at = to;
        }
        let area = line
            .iter()
            .zip(line.iter().cycle().skip(1))
            .map(|(one, other)| one[0] * other[1] - other[0] * one[1])
            .sum::<f64>()
            .abs();
        if area > best.0 {
            best = (area, line);
        }
    }
    best.1
}

#[cfg(test)]
#[path = "sites_tests.rs"]
mod sites_tests;
