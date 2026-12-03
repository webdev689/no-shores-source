//! The boxes a body meets of a walk-in's pieces: each turned piece in strips that keep to it, loosened where a cell of
//! the ground crowds, and boxes stacked on one footprint joined.

use super::{Box3, Solid};

/// The most a seam between two boxes stacked on one footprint may be and still be filled, metres: a slab's depth and
/// more, far less than a body.
const SEAM_M: f64 = 0.5;

/// The boxes a body meets of a solid: one square to the world, or a turned one as strips that keep to it as a turned
/// prop's do (`collide::prop_kept`), so a wall turned off the world's axes never fills the room it lines.
pub(super) fn boxes_of(solid: &Solid, keep: f64) -> Vec<Box3> {
    let [west, north, east, south, bottom, top] = solid.bounds();
    if solid.turn == 0.0 {
        return vec![[west, north, east, south, top, bottom]];
    }
    let [half_width, half_depth] = [solid.size[0] / 2.0, solid.size[1] / 2.0];
    let corners = [[-1.0, -1.0], [1.0, -1.0], [1.0, 1.0], [-1.0, 1.0]].map(|[x, y]| {
        let [east, south, _] = solid.place([x * half_width, y * half_depth, 0.0]);
        [east, south]
    });
    city::hug::strips(corners, bottom, top, keep)
}

/// The boxes of the pieces a body meets. Where a 2 m cell of the ground holds more of them, with the furniture's,
/// than a solid may (`city::collision::MOST_OVER_A_CELL`), the piece that may loosen with the most boxes there has its
/// strips loosened a quarter (as `city::collision::kept` loosens a solid), until none does or none may loosen more. A
/// piece standing at `unwalked` or over may loosen whatever it is; boxes from `joined` up are stacked.
pub(super) fn loosened(kept: &[(Solid, f64, u32)], furniture: &[Box3], [unwalked, joined]: [f64; 2]) -> Vec<Box3> {
    use city::collision::{LOOSER, MOST_LOOSENINGS, MOST_OVER_A_CELL};
    let mut loosen = vec![(1.0, 0_u32); kept.len()];
    let mut pieces: Vec<Vec<Box3>> = kept.iter().map(|&(solid, keep, _)| boxes_of(&solid, keep)).collect();
    let all = |pieces: &[Vec<Box3>]| -> Vec<Box3> {
        stacked(pieces.iter().flatten().copied(), joined).into_iter().chain(furniture.iter().copied()).collect()
    };
    let mut best = (usize::MAX, pieces.clone());
    while let Some((count, cell)) = most_crowded(&all(&pieces)) {
        if count < best.0 {
            best = (count, pieces.clone());
        }
        if count <= MOST_OVER_A_CELL {
            break;
        }
        let reaching = |boxes: &[Box3]| boxes.iter().filter(|found| meets_cell(found, cell)).count();
        let worst = (0..kept.len())
            .filter(|&number| {
                let (solid, _, most) = kept[number];
                let most = if solid.at[2] >= unwalked - 1e-6 { MOST_LOOSENINGS } else { most };
                loosen[number].1 < most && reaching(&pieces[number]) > 1
            })
            .max_by_key(|&number| (reaching(&pieces[number]), std::cmp::Reverse(number)));
        let Some(number) = worst else { break };
        loosen[number] = (loosen[number].0 * LOOSER, loosen[number].1 + 1);
        let (solid, keep, _) = kept[number];
        pieces[number] = boxes_of(&solid, keep * loosen[number].0);
    }
    // A loosening may crowd a cell more for a while (strips no longer stacked on another's): the least crowded stands.
    stacked(best.1.into_iter().flatten(), joined)
}

/// Boxes with one footprint stacked less than `SEAM_M` apart, from `joined` up, as one box from the lowest underside to
/// the highest top: a wall's lining storey over storey over the ground's, the slab's depth between, is one box, as no
/// body fits between.
fn stacked(boxes: impl Iterator<Item = Box3>, joined: f64) -> Vec<Box3> {
    let mut sorted: Vec<Box3> = boxes.collect();
    sorted.sort_by(|one, two| {
        (0..4).map(|at| one[at].total_cmp(&two[at])).find(|order| order.is_ne()).unwrap_or(one[5].total_cmp(&two[5]))
    });
    let mut out: Vec<Box3> = Vec::with_capacity(sorted.len());
    for found in sorted {
        match out.last_mut() {
            Some(last) if last[..4] == found[..4] && last[5] >= joined - 1e-6 && found[5] <= last[4] + SEAM_M => {
                last[4] = last[4].max(found[4])
            }
            _ => out.push(found),
        }
    }
    out
}

/// The most boxes reaching into one cell of a 2 m grid, as `city::collision::crowding` counts them, and that cell
/// (west, north, east, south): the grid laid from their north-west corner, and shifted by each half metre of its cell
/// each way, as a building's boxes are counted among others that move that corner.
pub(super) fn most_crowded(boxes: &[Box3]) -> Option<(usize, [f64; 4])> {
    const CELL_M: f64 = 2.0;
    const SHIFTS: [f64; 4] = [0.0, 0.5, 1.0, 1.5];
    let west = boxes.iter().map(|found| found[0]).fold(f64::INFINITY, f64::min);
    let north = boxes.iter().map(|found| found[1]).fold(f64::INFINITY, f64::min);
    let east = boxes.iter().map(|found| found[2]).fold(f64::NEG_INFINITY, f64::max);
    let south = boxes.iter().map(|found| found[3]).fold(f64::NEG_INFINITY, f64::max);
    if !(west <= east && north <= south) {
        return None;
    }
    let cell = |from: f64, at: f64| ((at - from) / CELL_M).floor().max(0.0) as usize;
    let mut most: Option<(usize, [f64; 4])> = None;
    for (west, north) in SHIFTS.iter().flat_map(|across| SHIFTS.map(|down| (west - across, north - down))) {
        let (columns, rows) = (cell(west, east) + 1, cell(north, south) + 1);
        let mut counts = vec![0_usize; columns * rows];
        for &[box_west, box_north, box_east, box_south, ..] in boxes {
            for row in cell(north, box_north)..=cell(north, box_south) {
                for column in cell(west, box_west)..=cell(west, box_east) {
                    counts[row * columns + column] += 1;
                }
            }
        }
        let (at, &count) = counts.iter().enumerate().max_by_key(|&(at, &count)| (count, std::cmp::Reverse(at)))?;
        if most.is_none_or(|(best, _)| count > best) {
            let (left, top) = (west + (at % columns) as f64 * CELL_M, north + (at / columns) as f64 * CELL_M);
            most = Some((count, [left, top, left + CELL_M, top + CELL_M]));
        }
    }
    most
}

/// Whether a box reaches into a cell, edges included, as `most_crowded` counts it.
pub(super) fn meets_cell(found: &Box3, [west, north, east, south]: [f64; 4]) -> bool {
    found[0] < east && found[2] >= west && found[1] < south && found[3] >= north
}
