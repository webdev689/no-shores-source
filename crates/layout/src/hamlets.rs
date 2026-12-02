//! A hamlet's terraces where the brief asks for heights (basins.rs): its quarters step up its hillside, each on a
//! terrace of its own with a ramp up from the plaza.

use crate::areas::Area;
use crate::basins::{RAMP_HALF_M, RAMP_STEEPEST, TALLEST_LEVEL_M, TERRACE_EDGE_M, middle_of, off_ways, ramp_run};
use crate::field::distance;
use crate::paths::{Path, rect_off_line};
use crate::seat::{Seating, streets};

/// How much higher each of a hamlet's quarters stands than the one below it up its hillside, a share of the massif's
/// height, where the brief asks for heights; how far its terrace reaches past its quarter's bounds, metres, so what
/// stands at their edge keeps room before its doors; and its terrace's strips' widest half, metres.
const HAMLET_STEP: f64 = 0.08;
const STEP_ROOM_M: f64 = 5.0;
const STRIP_HALF_M: f64 = 6.0;
/// The least a quarter steps up to be worth its ramp, a share of the massif's height (about a metre).
const LEAST_STEP: f64 = 0.03;
/// The most the massif's roll (`land::sculpts::massif_at`) may lift the land round a building on a terrace from one
/// side to the other, metres, and how far round it that land is measured: where its doors open.
const ROLL_MOST_M: f64 = 0.9;
const DOORS_M: f64 = 4.0;

/// A hamlet's terraces where the brief asks for heights: its quarters up its hillside, each a step higher than the
/// last on a terrace over its bounds and `STEP_ROOM_M` past them, with a ramp straight up from the plaza. The lowest
/// quarter, any a way (the layout's or the hamlet's own) runs into, and any whose ramp would run along a way or whose
/// terrace would stand across a building stay on the plaza's floor. A terrace is laid as level strips across its
/// bounds, on one ramp between them. Its level, a share of the massif's height (the hamlet's `level` and its step),
/// rolls with the massif (`rise` metres high, of a `seed`), so a quarter steps up no higher than keeps that roll round
/// each of its buildings within `ROLL_MOST_M`.
pub(crate) fn steps(
    area: &Area,
    seating: &Seating,
    paths: &[Path],
    (level, rise, seed): (f64, f64, u32),
) -> Vec<[f64; 7]> {
    let grown = |[west, north, east, south]: [f64; 4]| {
        [west - STEP_ROOM_M, north - STEP_ROOM_M, east + STEP_ROOM_M, south + STEP_ROOM_M]
    };
    let inside =
        |[west, north, east, south]: [f64; 4], [x, y]: [f64; 2]| x >= west && x <= east && y >= north && y <= south;
    // Each of its quarters with the ground its buildings were seated on, lowest first.
    let mut quarters: Vec<([f64; 2], [f64; 4], f64)> = seating
        .quarters
        .iter()
        .filter(|quarter| distance(quarter.at, area.at) <= area.radius)
        .filter_map(|quarter| {
            let heights: Vec<f64> = seating
                .buildings
                .iter()
                .filter(|building| inside(quarter.bounds, middle_of(building.footprint)))
                .map(|building| building.at[2])
                .collect();
            let level = heights.iter().sum::<f64>() / heights.len().max(1) as f64;
            (!heights.is_empty()).then(|| (quarter.at, grown(quarter.bounds), level))
        })
        .collect();
    quarters.sort_by(|first, second| first.2.total_cmp(&second.2));
    let streets = streets(seating);
    let way_into = |tile: [f64; 4]| {
        paths.iter().chain(&streets).any(|path| {
            let reach = path.tier.width() / 2.0 + TERRACE_EDGE_M;
            path.points.windows(2).any(|pair| rect_off_line(tile, pair[0], pair[1]) <= reach)
        })
    };
    // Every building wholly on the terrace or clear of its edge's fall.
    let none_across = |[west, north, east, south]: [f64; 4]| {
        seating.buildings.iter().all(|building| {
            let [b_west, b_north, b_east, b_south] = building.footprint;
            let on = b_west >= west + 1.0 && b_east <= east - 1.0 && b_north >= north + 1.0 && b_south <= south - 1.0;
            let gap = (west - b_east).max(b_west - east).max(north - b_south).max(b_north - south);
            on || gap > TERRACE_EDGE_M + 1.0
        })
    };
    let mut terraces: Vec<[f64; 7]> = Vec::new();
    let mut rank = 0;
    for &(middle, tile, _) in quarters.iter().skip(1) {
        if way_into(tile) || inside(tile, area.at) || !none_across(tile) {
            continue;
        }
        // From the plaza toward the quarter, to 2 m inside its terrace's edge.
        let reach = distance(area.at, middle);
        let toward = [(middle[0] - area.at[0]) / reach, (middle[1] - area.at[1]) / reach];
        let along = |out: f64| [area.at[0] + toward[0] * out, area.at[1] + toward[1] * out];
        let mut edge = 0.0;
        while !inside(tile, along(edge)) && edge < reach {
            edge += 0.5;
        }
        let top_out = edge + 2.0;
        let rolls = seating
            .buildings
            .iter()
            .filter(|building| inside(tile, middle_of(building.footprint)))
            .map(|building| roll_round(building.footprint, rise, seed));
        let highest = ROLL_MOST_M / rolls.fold(1e-9, f64::max) - level;
        let step = (f64::from(rank + 1) * HAMLET_STEP).min(top_out * RAMP_STEEPEST / TALLEST_LEVEL_M).min(highest);
        if step < LEAST_STEP {
            continue;
        }
        let (foot, top) = (along(top_out - ramp_run(step)), along(top_out));
        if !off_ways(paths, along(top_out - ramp_run(step) / 2.0), top, RAMP_HALF_M) {
            continue;
        }
        rank += 1;
        let half = (tile[3] - tile[1]) / 2.0;
        let strips = ((2.0 * half) / (2.0 * STRIP_HALF_M)).ceil();
        let strip = half / strips;
        for number in 0..strips as u32 {
            let y = tile[1] + strip * (2.0 * f64::from(number) + 1.0);
            // Each runs the terrace's whole width, its rounded ends past it, so its corners stand level too.
            terraces.push([tile[0], y, tile[2], y, strip, step, step]);
        }
        terraces.push([foot[0], foot[1], top[0], top[1], RAMP_HALF_M, 0.0, step]);
    }
    terraces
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
