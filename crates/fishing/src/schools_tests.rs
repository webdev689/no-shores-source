use super::*;

#[test]
fn a_school_stands_in_its_cell_for_its_hour() {
    let hour = hour_of(7.0 * HOUR_S + 10.0);
    assert_eq!(hour, 7);
    let mut held = 0;
    for column in -40..40 {
        for row in -40..40 {
            if let Some(school) = in_cell(column, row, hour) {
                held += 1;
                assert_eq!(in_cell(column, row, hour), Some(school), "the same every time");
                assert!((school.x / CELL_M).floor() as i64 == column && (school.y / CELL_M).floor() as i64 == row);
            }
        }
    }
    let share = f64::from(held) / 6400.0;
    assert!((share - 1.0 / ONE_IN as f64).abs() < 0.03, "{share}");
}

#[test]
fn the_schools_move_on_each_hour() {
    let first = near(30_000.0, 40_000.0, TOLD_M, 0.0);
    let next = near(30_000.0, 40_000.0, TOLD_M, HOUR_S);
    assert_ne!(first, next);
    assert_eq!(first, near(30_000.0, 40_000.0, TOLD_M, HOUR_S - 1.0));
}

#[test]
fn near_finds_every_school_within_reach_and_none_beyond() {
    let (x, y) = (52_000.0, 61_000.0);
    let found = near(x, y, TOLD_M, 5.0 * HOUR_S);
    for school in &found {
        assert!(libm::hypot(school.x - x, school.y - y) <= TOLD_M);
    }
    let wide = near(x, y, 3.0 * TOLD_M, 5.0 * HOUR_S);
    let within = wide.iter().filter(|school| libm::hypot(school.x - x, school.y - y) <= TOLD_M).count();
    assert_eq!(within, found.len());
}

#[test]
fn a_cast_lands_in_a_school_within_its_radius() {
    let school = School { column: 0, row: 0, hour: 0, x: 100.0, y: 100.0 };
    assert!(landed_in(&[school], 110.0, 120.0).is_some());
    assert!(landed_in(&[school], 130.0, 100.0).is_none());
}
