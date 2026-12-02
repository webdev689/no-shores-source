//! The sky and the weather for the browser, as little-endian 64-bit numbers: the heavens and the weather over a place
//! at a moment, and the lightning near it. A climate is its place among `Air::keys()`, the sea last.

use sky::air::Air;
use sky::drift::steering_m_s;
use sky::heavens::heavens_at;
use sky::lightning::strikes_near;
use sky::weather::{ground_at, weather_at};

/// A sky request is x, y, height above the sea, world time, and the climate's number. Its answer: latitude; the sun;
/// the moon, its phase and lit share; the stars' turn; the daylight; the cloud, the fall and its snow, the storm, the
/// fog and the sand; the wind east and south, its gusts; the temperature; the wetness; the steering flow that carries
/// the weather, m/s east; and the snow lying.
pub const SKY_ANSWER_FLOATS: usize = 24;
/// The farthest a browser may ask for lightning, metres, and the longest window, seconds: a storm on the horizon's
/// worth, a few frames' at a time.
const MOST_REACH_M: f64 = 80_000.0;
const MOST_WINDOW_S: f64 = 60.0;

fn air_of(number: f64, y: f64) -> Option<Air> {
    let keys = Air::keys();
    let index = (number >= 0.0 && number == number.trunc()).then_some(number as usize)?;
    keys.get(index).map(|key| Air::of_climate(key, y))
}

/// The sky and weather a request asks of, or nothing for numbers that are not one.
#[must_use]
pub fn sky_numbers(request: &[f64]) -> Vec<f64> {
    let &[x, y, altitude, world, climate] = request else { return Vec::new() };
    let Some(air) = request.iter().all(|number| number.is_finite()).then(|| air_of(climate, y)).flatten() else {
        return Vec::new();
    };
    let heavens = heavens_at(y, world);
    let weather = weather_at(&air, x, y, altitude, world);
    let mut out = Vec::with_capacity(SKY_ANSWER_FLOATS);
    out.push(heavens.latitude_deg);
    out.extend(heavens.sun);
    out.extend(heavens.moon);
    out.extend([heavens.moon_phase, heavens.moon_lit, heavens.star_turn, heavens.daylight()]);
    out.extend([weather.cloud, weather.falling, weather.snow_share, weather.storm, weather.fog, weather.sand]);
    out.extend(weather.wind);
    let ground = ground_at(&air, (x, y, altitude), world);
    out.extend([weather.gust, weather.temperature_c, ground.wet]);
    out.push(steering_m_s(heavens.latitude_deg));
    out.push(ground.snow);
    out
}

/// The wind a ship's sails feel at a point of the sea at a world time (m/s, east and south), the rules' own, or
/// nothing for numbers that are not one.
#[must_use]
pub fn sea_wind_numbers(request: &[f64]) -> Vec<f64> {
    let &[x, y, world] = request else { return Vec::new() };
    if !request.iter().all(|number| number.is_finite()) {
        return Vec::new();
    }
    sailing::waters::sea_wind_at([x, y], world).to_vec()
}

/// How far a ship is seen by night (`naval::night::night_sight`): a request is the lookout's range by day, the
/// daylight, and 1 for a lit ship or 0 for a dark one; its answer the one distance, or nothing for numbers that are not
/// one. A lookout who sees without end by day asks with an infinite range.
#[must_use]
pub fn night_sight_numbers(request: &[f64]) -> Vec<f64> {
    let &[range, daylight, lit] = request else { return Vec::new() };
    if range.is_nan() || range < 0.0 || !daylight.is_finite() || !lit.is_finite() {
        return Vec::new();
    }
    vec![naval::night::night_sight(range, daylight, lit != 0.0)]
}

/// The lightning a request asks of, earliest first, or nothing for numbers that are not one. A strikes request is x,
/// y, the reach, from and to (world time) and the climate's number; each strike's five numbers: x, y, its moment,
/// whether it reaches the ground, its power.
#[must_use]
pub fn strikes_numbers(request: &[f64]) -> Vec<f64> {
    let &[x, y, reach, from, to, climate] = request else { return Vec::new() };
    let fits = (0.0..=MOST_REACH_M).contains(&reach) && to >= from && to - from <= MOST_WINDOW_S;
    let Some(air) = (request.iter().all(|number| number.is_finite()) && fits).then(|| air_of(climate, y)).flatten()
    else {
        return Vec::new();
    };
    strikes_near(&air, x, y, reach, from, to)
        .into_iter()
        .flat_map(|strike| [strike.x, strike.y, strike.at_s, f64::from(u8::from(strike.to_ground)), strike.power])
        .collect()
}

/// The most cells a side of a grid of the storms at sea.
pub const MOST_STORM_CELLS: f64 = 48.0;

/// The storms at sea round a place (`sky::sea_storm`): a request is the grid's north-west corner x and y, its cells'
/// width, its columns and rows (1 to `MOST_STORM_CELLS`), and world time; its answer the storm at sea's threshold, then
/// how hard the storm stands over the middle of each cell, row by row. Nothing for numbers that are not one.
#[must_use]
pub fn sea_storms_numbers(request: &[f64]) -> Vec<f64> {
    let &[x, y, cell, columns, rows, world] = request else { return Vec::new() };
    let side = |count: f64| (1.0..=MOST_STORM_CELLS).contains(&count) && count == count.trunc();
    if !request.iter().all(|number| number.is_finite()) || cell < 1.0 || !side(columns) || !side(rows) {
        return Vec::new();
    }
    let (columns, rows) = (columns as u32, rows as u32);
    let mut out = Vec::with_capacity((columns * rows) as usize + 1);
    out.push(sky::sea_storm::STORM_AT_SEA);
    for row in 0..rows {
        for column in 0..columns {
            let (east, south) = (x + (f64::from(column) + 0.5) * cell, y + (f64::from(row) + 0.5) * cell);
            out.push(sky::sea_storm::storm_over_sea(east, south, world));
        }
    }
    out
}

/// The climates' keys in their numbers' order, as JSON.
#[must_use]
pub fn climates_json() -> String {
    serde_json::json!({ "climates": Air::keys() }).to_string()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_door_answers_the_sky_and_refuses_numbers_that_are_not_a_request() {
        let sea = (Air::keys().len() - 1) as f64;
        let answer = sky_numbers(&[1_000_000.0, 1_500_000.0, 0.0, 1800.0, sea]);
        assert_eq!(answer.len(), SKY_ANSWER_FLOATS);
        assert!(answer[3] > 0.8, "noon's sun is high: {answer:?}");
        assert!(sky_numbers(&[1.0, 2.0, 3.0, 4.0, 99.0]).is_empty(), "no such climate");
        assert!(sky_numbers(&[f64::NAN, 2.0, 3.0, 4.0, 0.0]).is_empty());
        assert!(strikes_numbers(&[0.0, 0.0, 1e6, 0.0, 1.0, 0.0]).is_empty(), "too far a reach");
        assert!(strikes_numbers(&[0.0, 0.0, 1000.0, 0.0, 600.0, 0.0]).is_empty(), "too long a window");
        assert!(climates_json().contains("\"tundra\"") && climates_json().ends_with("\"sea\"]}"));
    }

    #[test]
    fn the_storms_at_sea_are_the_rules_own_storm_cell_by_cell() {
        let (x, y, world) = (2_000_000.0, 1_600_000.0, 1830.0);
        let grid = sea_storms_numbers(&[x, y, 2_000.0, 3.0, 2.0, world]);
        assert_eq!(grid.len(), 7);
        assert_eq!(grid[0], sky::sea_storm::STORM_AT_SEA);
        assert_eq!(grid[6], sky::sea_storm::storm_over_sea(x + 5_000.0, y + 3_000.0, world), "the last cell's middle");
        assert!(sea_storms_numbers(&[x, y, 2_000.0, 49.0, 2.0, world]).is_empty(), "too wide a grid");
        assert!(sea_storms_numbers(&[x, y, 0.5, 2.0, 2.0, world]).is_empty() && sea_storms_numbers(&[x]).is_empty());
    }

    #[test]
    fn the_sails_wind_is_the_rules_own_and_its_way_is_the_weathers() {
        let (x, y, world) = (1_000_000.0, 1_500_000.0, 1830.0);
        let wind = sea_wind_numbers(&[x, y, world]);
        assert_eq!(wind, sailing::waters::sea_wind_at([x, y], world).to_vec());
        let sea = (Air::keys().len() - 1) as f64;
        let weather = sky_numbers(&[x, y, 0.0, 1800.0, sea]);
        let (blows, sails) = ((weather[17], weather[18]), (wind[0], wind[1]));
        assert!((blows.0 * sails.1 - blows.1 * sails.0).abs() < 1e-9 && blows.0 * sails.0 + blows.1 * sails.1 > 0.0);
        assert!(sea_wind_numbers(&[f64::NAN, 0.0, 0.0]).is_empty() && sea_wind_numbers(&[0.0, 0.0]).is_empty());
    }
}
