//! The ground a body walks to from a layout's floor: the land sampled on a grid finer than the field's, flooded from
//! the floor over the land as it is carved, onto ground no steeper than a body walks up and across no rise steeper,
//! never up a cliff or a face nor onto the rock the carving raises, so a section holds the open ground beside its
//! trails as far as a body strays on it, and its edge stands at its cliffs' feet.

use crate::field::{CELL_M, Field};

/// The grid the land is walked on, metres: a quarter of a cell.
const STEP_M: f64 = CELL_M / 4.0;
/// How far either side of a point the land's grade there is read, metres.
const GRADE_M: f64 = 0.5;
/// The steepest land a body walks up, metres of rise a metre across, and the highest step it takes, metres:
/// movement's (`movement::TUNING`), which this crate may not reach; `crates/bake/tests/bounds_walked.rs` holds them
/// equal.
pub const SLOPE: f64 = 1.19;
pub const STEP: f64 = 0.5;

/// The land as carved: its height at a point, and how far the carving raises it there, metres.
pub(crate) type Land<'a> = (&'a dyn Fn(f64, f64) -> f64, &'a dyn Fn(f64, f64) -> f64);

/// Each cell of `field` holding a point a body walks to from the floor (`floor_distance` at most 0) on cells `open` to
/// it, over the land at `height`: each step a quarter cell, onto ground whose grade is a slope a body walks up
/// (movement's) and that the carving raises (`raised`) by no more than a step, so never onto the massif, and rising no
/// more steeply than that. A cell open to no walk holds none.
pub(crate) fn walked_cells(
    field: &Field,
    (height, raised): Land,
    floor_distance: &dyn Fn(f64, f64) -> f64,
    open: &dyn Fn(usize) -> bool,
) -> Vec<bool> {
    let per = (CELL_M / STEP_M) as usize;
    let (columns, rows) = (field.columns * per, field.rows * per);
    let point = |at: usize| {
        [field.west + ((at % columns) as f64 + 0.5) * STEP_M, field.north + ((at / columns) as f64 + 0.5) * STEP_M]
    };
    let cell = |at: usize| field.index((at % columns) / per, (at / columns) / per);
    let open: Vec<bool> = (0..field.columns * field.rows).map(open).collect();
    let slope = SLOPE;
    // A point's height, and whether a body walks there: its grade no steeper than a body walks up, read across it, and
    // the land there not the rock.
    let mut known: Vec<Option<(f64, bool)>> = vec![None; columns * rows];
    let mut ground = |at: usize| {
        *known[at].get_or_insert_with(|| {
            let [x, y] = point(at);
            let rise = raised(x, y);
            if rise > STEP {
                return (height(x, y), false);
            }
            let east = height(x + GRADE_M, y) - height(x - GRADE_M, y);
            let south = height(x, y + GRADE_M) - height(x, y - GRADE_M);
            let most = slope * 2.0 * GRADE_M;
            (height(x, y), east * east + south * south <= most * most)
        })
    };
    let mut reached = vec![false; columns * rows];
    let mut stack = Vec::new();
    // The floor's points where the floor meets the land beside it; a cell deep in the floor is floor through, and never
    // walked into again.
    let deep = CELL_M;
    for (at, _) in open.iter().enumerate().filter(|&(_, &open)| open) {
        let [x, y] = field.centre(at % field.columns, at / field.columns);
        let off = floor_distance(x, y);
        if off > deep {
            continue;
        }
        let (column, row) = ((at % field.columns) * per, (at / field.columns) * per);
        for inner in 0..per * per {
            let sample = (row + inner / per) * columns + column + inner % per;
            let [x, y] = point(sample);
            if off < -deep {
                reached[sample] = true;
            } else if floor_distance(x, y) <= 0.0 {
                reached[sample] = true;
                stack.push(sample);
            }
        }
    }
    while let Some(at) = stack.pop() {
        let (column, row) = (at % columns, at / columns);
        let here = ground(at).0;
        let next = [
            (column > 0).then(|| at - 1),
            (column + 1 < columns).then(|| at + 1),
            (row > 0).then(|| at - columns),
            (row + 1 < rows).then(|| at + columns),
        ];
        for next in next.into_iter().flatten() {
            if reached[next] || !open[cell(next)] {
                continue;
            }
            let (there, walked) = ground(next);
            if walked && (there - here).abs() <= slope * STEP_M {
                reached[next] = true;
                stack.push(next);
            }
        }
    }
    let mut held = vec![false; field.columns * field.rows];
    for (at, &reached) in reached.iter().enumerate() {
        if reached {
            held[cell(at)] = true;
        }
    }
    // And each open cell beside one, so the ring's edge, simplified and its corners cut a few metres into its cells,
    // still passes beyond the ground walked to: onto a cliff's first step, never short of its foot.
    let (columns, rows) = (field.columns, field.rows);
    (0..columns * rows)
        .map(|at| {
            let (column, row) = (at % columns, at / columns);
            let beside = (row.saturating_sub(1)..(row + 2).min(rows)).any(|row| {
                (column.saturating_sub(1)..(column + 2).min(columns)).any(|column| held[row * columns + column])
            });
            held[at] || (beside && open[at])
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::field::Water;

    fn field(columns: usize, rows: usize) -> Field {
        let count = columns * rows;
        Field {
            seaward: [0.0, 0.0],
            west: 0.0,
            north: 0.0,
            columns,
            rows,
            height: vec![10.0; count],
            water: vec![Water::Dry; count],
            slope: vec![0.0; count],
            claimed: vec![true; count],
            to_sea: vec![1.0e6; count],
            inside: vec![1.0e6; count],
            to_fresh: vec![1.0e6; count],
        }
    }

    #[test]
    fn open_ground_is_walked_to_up_to_a_cliff_and_not_past_it() {
        // A floor along the west, open ground rising gently east of it to a cliff's foot 80 m east of the floor's
        // edge, the cliff two cells wide, and a level top beyond it.
        let field = field(20, 4);
        let floor = |x: f64, _: f64| x - 16.0;
        let height = |x: f64, _: f64| {
            if x < 96.0 {
                0.1 * x
            } else if x < 112.0 {
                9.6 + 2.0 * (x - 96.0)
            } else {
                41.6
            }
        };
        let cells = walked_cells(&field, (&height, &|_, _| 0.0), &floor, &|_| true);
        let walked: Vec<usize> = (0..20).filter(|&column| cells[field.index(column, 1)]).collect();
        assert_eq!(walked, (0..13).collect::<Vec<_>>(), "the open ground and the cliff's first cell, none of its top");
    }

    #[test]
    fn ground_the_carving_raises_past_a_step_is_the_rock_however_gently_it_rises() {
        // Flat ground east of a floor along the west; from 48 m east the carving raises it a metre, level on top.
        let field = field(12, 1);
        let raised = |x: f64, _: f64| if x < 48.0 { 0.0 } else { 1.0 };
        let cells = walked_cells(&field, (&|_, _| 0.0, &raised), &|x, _| x - 8.0, &|_| true);
        // The cell beside the last walked to is held too (the ring's margin); none past it, though all of it is flat.
        assert!(cells[5] && cells[6] && !cells[7] && !cells[8], "walked to up to the rock, never onto it: {cells:?}");
    }

    #[test]
    fn a_cell_closed_to_walking_is_never_walked_to() {
        let field = field(10, 1);
        let cells = walked_cells(&field, (&|_, _| 0.0, &|_, _| 0.0), &|x, _| x - 8.0, &|at| at != 5);
        assert!(cells[4] && !cells[5] && !cells[6], "the walk stops at the closed cell: {cells:?}");
    }
}
