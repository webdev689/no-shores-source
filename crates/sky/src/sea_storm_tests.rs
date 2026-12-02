use super::{STORM_AT_SEA, in_storm, open_sea_here, raised, storm_over_sea};
use land::sea::SeaHere;

/// A day of the world, seconds: the sky's clock (`clock.rs`).
const DAY_S: f64 = 3_600.0;
const MOMENT: f64 = 1_790_000_000.0;

/// Points spread evenly over the world's frame, east and south.
fn spread(columns: u32, rows: u32) -> impl Iterator<Item = [f64; 2]> {
    let (width, height) = (world::check::FRAME_WIDTH_M as f64, world::check::FRAME_HEIGHT_M as f64);
    (0..columns).flat_map(move |column| {
        (0..rows).map(move |row| {
            [(f64::from(column) + 0.5) * width / f64::from(columns), (f64::from(row) + 0.5) * height / f64::from(rows)]
        })
    })
}

/// Where and when a storm stands over the sea, found by walking the frame through a day: Unix seconds, as the sea's
/// swell is read, the storm on the sky's own clock.
fn a_storm() -> (f64, f64, f64) {
    (0..24)
        .flat_map(|hour| spread(30, 20).map(move |[x, y]| (x, y, MOMENT + f64::from(hour) * DAY_S / 24.0)))
        .find(|&(x, y, unix_s)| storm_over_sea(x, y, crate::clock::world_seconds(unix_s * 1000.0)) > 0.8)
        .expect("a storm somewhere in a day")
}

#[test]
fn a_storm_stands_over_about_one_part_in_eighty_of_the_sea_through_a_day() {
    let (mut stormy, mut all) = (0_u32, 0_u32);
    for hour in 0..12 {
        let time = MOMENT + f64::from(hour) * DAY_S / 12.0;
        for [x, y] in spread(30, 20) {
            all += 1;
            stormy += u32::from(in_storm(x, y, time));
        }
    }
    let share = f64::from(stormy) / f64::from(all);
    assert!((0.004..0.03).contains(&share), "a storm over {share} of the sea");
}

#[test]
fn a_ship_sights_a_storm_within_20_km_now_and_then_never_always() {
    let (mut sighted, mut all) = (0_u32, 0_u32);
    for hour in 0..4 {
        let time = MOMENT + f64::from(hour) * DAY_S / 4.0;
        for [x, y] in spread(8, 6) {
            all += 1;
            let bearings = (0..16).map(|step| f64::from(step) * core::f64::consts::TAU / 16.0);
            let round = bearings.flat_map(|bearing| (1..=8).map(move |ring| (bearing, f64::from(ring) * 2_500.0)));
            let seen = round.into_iter().any(|(bearing, out)| {
                let (sin, cos) = land::exact::sin_cos(bearing);
                let (east, north) = (sin * out, cos * out);
                in_storm(x + east, y - north, time)
            });
            sighted += u32::from(seen);
        }
    }
    let share = f64::from(sighted) / f64::from(all);
    assert!((0.03..0.35).contains(&share), "a storm in sight {share} of the time");
}

#[test]
fn the_swell_rises_under_a_storm_and_is_the_worlds_elsewhere() {
    let (x, y, time) = a_storm();
    let world = SeaHere::open_sea(&world::weather::air_at(x, y, time));
    let stormy = open_sea_here(x, y, time);
    assert!(stormy.state >= 0.65 && stormy.height() > 1.6, "{stormy:?}");
    assert!(stormy.height() > world.height() || world.state >= stormy.state);
    let calm = SeaHere { state: 0.2, ..world };
    assert_eq!(raised(calm, 0.1), calm, "no storm leaves the world's sea");
    assert_eq!(raised(calm, STORM_AT_SEA).state, 0.65);
    assert_eq!(raised(SeaHere { state: 0.9, ..world }, STORM_AT_SEA).state, 0.9, "a rougher sea is kept");
}

#[test]
fn the_swell_never_steps_as_a_storm_gathers() {
    let world = SeaHere::open_sea(&world::weather::air_at(2_000_000.0, 1_500_000.0, MOMENT));
    let calm = SeaHere { state: 0.0, ..world };
    let heights: Vec<f64> = (0..=100).map(|step| raised(calm, f64::from(step) / 100.0).height()).collect();
    assert!(heights.windows(2).all(|pair| pair[1] >= pair[0] && pair[1] - pair[0] < 0.1), "{heights:?}");
}
