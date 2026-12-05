//! The schools of fish at sea, by the sea's own seeded law: the sea is cut into cells `CELL_M` across, and in each
//! hour of world time a cell holds a school one time in `ONE_IN`, at a point inside it drawn from the cell and the hour
//! alone, so every machine stands the same schools. The room sets aside those over land or in home waters, and tells
//! each player those within `TOLD_M` of their ship. A cast landing within `RADIUS_M` of one is cast into it, and waits
//! `WAIT` as long.

/// How wide a cell is, metres.
pub const CELL_M: f64 = 1500.0;
/// A cell holds a school in one hour in this many.
pub const ONE_IN: u64 = 5;
/// How long a school stands, world seconds: an hour.
pub const HOUR_S: f64 = 3600.0;
/// How near a ship a school is told, metres.
pub const TOLD_M: f64 = 3000.0;
/// How near its middle a cast lands in it, metres.
pub const RADIUS_M: f64 = 25.0;
/// A school's fish are thick in the water: the wait there is this share of the wait elsewhere.
pub const WAIT: f64 = 0.5;
/// What the draws are salted with, so no other law's draws share them.
const SALT: u64 = 0x5C40_0F15;

/// A school: its cell (column, row) and hour, which name it, and its middle (x, y metres).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct School {
    pub column: i64,
    pub row: i64,
    pub hour: i64,
    pub x: f64,
    pub y: f64,
}

fn mix(value: u64) -> u64 {
    let mut mixed = value.wrapping_add(0x9E37_79B9_7F4A_7C15);
    mixed = (mixed ^ (mixed >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
    mixed = (mixed ^ (mixed >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
    mixed ^ (mixed >> 31)
}

/// The hour of world time `world_s` falls in.
#[must_use]
pub fn hour_of(world_s: f64) -> i64 {
    (world_s / HOUR_S).floor() as i64
}

/// The school a cell holds in an hour, if it holds one.
#[must_use]
pub fn in_cell(column: i64, row: i64, hour: i64) -> Option<School> {
    let named = mix(mix(mix(SALT ^ column as u64) ^ row as u64) ^ hour as u64);
    if !named.is_multiple_of(ONE_IN) {
        return None;
    }
    let share = |bits: u64| (bits >> 11) as f64 / (1_u64 << 53) as f64;
    let (across, down) = (share(mix(named ^ 1)), share(mix(named ^ 2)));
    let (x, y) = ((column as f64 + 0.1 + 0.8 * across) * CELL_M, (row as f64 + 0.1 + 0.8 * down) * CELL_M);
    Some(School { column, row, hour, x, y })
}

/// Every school standing within `reach` metres of (x, y) in the hour of `world_s`, nearest cells first by row.
#[must_use]
pub fn near(x: f64, y: f64, reach: f64, world_s: f64) -> Vec<School> {
    let hour = hour_of(world_s);
    let span = (reach / CELL_M).ceil() as i64 + 1;
    let (middle_column, middle_row) = ((x / CELL_M).floor() as i64, (y / CELL_M).floor() as i64);
    let mut found = Vec::new();
    for row in middle_row - span..=middle_row + span {
        for column in middle_column - span..=middle_column + span {
            let Some(school) = in_cell(column, row, hour) else { continue };
            let (east, south) = (school.x - x, school.y - y);
            if east * east + south * south <= reach * reach {
                found.push(school);
            }
        }
    }
    found
}

/// The school a cast landing at (x, y) falls in, among `schools`.
#[must_use]
pub fn landed_in(schools: &[School], x: f64, y: f64) -> Option<School> {
    schools.iter().copied().find(|school| {
        let (east, south) = (school.x - x, school.y - y);
        east * east + south * south <= RADIUS_M * RADIUS_M
    })
}

#[cfg(test)]
#[path = "schools_tests.rs"]
mod tests;
