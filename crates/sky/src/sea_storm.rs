//! A storm at sea: wherever the sky's storm field (`weather::storm_at`, in the open sea's air) runs past
//! `STORM_AT_SEA`, the one storm the sky draws overhead, the fish bite in and the sea room wears ships in. Under it the
//! swell rises too: the sea's state is the world's (`world::weather`) or the storm's, whichever is higher, so a storm
//! seen overhead never sits on a calm sea. Written once here, the room and the page's module both read the swell
//! through `sea_here`, so a ship rides the same wave everywhere.

use crate::air::Air;
use crate::clock::world_seconds;
use crate::weather::storm_at;
use land::exact::fingerprint;
use land::sea::{DEEP_M, SEED, SeaHere, Swell};
use world::geometry::Point;
use world::waters::Waters;
use world::weather::through;

/// How hard the sky's storm must stand over the sea for a storm at sea. Over a day it stands past this over about one
/// part in eighty of the sea, and within 20 km of a ship about one time in seven (`sea_storm_tests`).
pub const STORM_AT_SEA: f64 = 0.5;

/// The sea state (0 calm to 1 storm) a storm of each strength raises the swell to: none under a gathering storm, a
/// rough sea at a storm's edge and a storm's sea at its heart; between them it is blended, never stepped.
pub const STATE_BY_STORM: [(f64, f64); 3] = [(0.3, 0.0), (STORM_AT_SEA, 0.65), (1.0, 0.95)];

/// How hard the sky's storm stands over the open sea at world point (x, y) at `world_s`, 0 to 1.
#[must_use]
pub fn storm_over_sea(x: f64, y: f64, world_s: f64) -> f64 {
    storm_at(&Air::of_sea(y), x, y, world_s)
}

/// Whether a storm stands over the sea at world point (x, y) at `world_s`.
#[must_use]
pub fn in_storm(x: f64, y: f64, world_s: f64) -> bool {
    storm_over_sea(x, y, world_s) > STORM_AT_SEA
}

/// How the sea stands under a storm of `storm`: its state raised to the storm's where that is higher.
#[must_use]
pub fn raised(here: SeaHere, storm: f64) -> SeaHere {
    SeaHere { state: here.state.max(through(&STATE_BY_STORM, storm)), ..here }
}

/// How the sea stands at world point (x, y) at `time_s`, seconds since the Unix epoch, amid `waters` and `roadsteads`:
/// the world's weather and shelter (`SeaHere::at`), raised by the sky's storm there then, on the sky's own clock.
#[must_use]
pub fn sea_here(waters: &Waters, roadsteads: &[Point], x: f64, y: f64, time_s: f64) -> SeaHere {
    raised(SeaHere::at(waters, roadsteads, x, y, time_s), storm_over_sea(x, y, world_seconds(time_s * 1000.0)))
}

/// The open sea at world point (x, y) at `time_s`, seconds since the Unix epoch, no land near and no port, raised by
/// the sky's storm there then.
#[must_use]
pub fn open_sea_here(x: f64, y: f64, time_s: f64) -> SeaHere {
    let here = SeaHere::open_sea(&world::weather::air_at(x, y, time_s));
    raised(here, storm_over_sea(x, y, world_seconds(time_s * 1000.0)))
}

/// A fingerprint of the deep sea's surface under the weather and the storms at world points at `time_s` (seconds since
/// the Unix epoch), amid `waters` and `roadsteads`: each point's own sea, its own swell, its height. The server and a
/// browser are held to the same bits.
#[must_use]
pub fn weather_sea_hash(waters: &Waters, roadsteads: &[Point], points: &[(f64, f64)], time_s: f64) -> u64 {
    fingerprint(
        points.iter().map(|&(x, y)| {
            Swell::under(SEED, &sea_here(waters, roadsteads, x, y, time_s)).height_at(x, y, time_s, DEEP_M)
        }),
    )
}

#[cfg(test)]
#[path = "sea_storm_tests.rs"]
mod tests;
