//! Fishing for a browser: the act stepped on from the numbers the room last sent, as the page plays it ahead of the
//! room; whether the ground it predicts on takes a cast where the look meets it, for the prompt, and the water's
//! surface where a line lands; and the sea's schools near a point. The rules stay in the fishing and room crates.
#![allow(unsafe_code, reason = "the WebAssembly door hands raw memory between JavaScript and Rust")]

use crate::{floats_of, hand_over};
use fishing::{Act, Pressed};
use room::angling::Pond;

/// The pond the fishing rules' tests cast into (`content/testground/course.json`); no room lays it.
#[must_use]
pub fn course_pond() -> Option<Pond> {
    let course: serde_json::Value =
        serde_json::from_str(include_str!("../../../content/testground/course.json")).ok()?;
    let pond = course.get("pond")?;
    let number = |key: &str| pond.get(key).and_then(serde_json::Value::as_f64);
    Some(Pond {
        corners: [[number("minX")?, number("minY")?], [number("maxX")?, number("maxY")?]],
        surface: number("surface")?,
    })
}

/// One step of an act: its numbers (none for a fresh act, Use just held), then Use held, the attack held and the
/// look's bearing in degrees, each a number. Answers the act's numbers after the step, or none for numbers that are
/// not an act.
#[must_use]
pub fn fish_step(bytes: &[u8]) -> Vec<f64> {
    let floats = floats_of(bytes);
    let Some((act, [held, attack, yaw_deg])) = floats.split_last_chunk::<3>() else { return Vec::new() };
    let act = if act.is_empty() { Some(Act::new()) } else { Act::from_numbers(act) };
    let Some(mut act) = act else { return Vec::new() };
    act.tick(movement::TICK_SECONDS, Pressed { held: *held != 0.0, attack: *attack != 0.0, yaw_deg: *yaw_deg });
    act.numbers()
}

/// Why the ground predicted on refuses a cast from feet at (x, y, z) looking along `yaw` and `pitch`, as its answer's
/// number (`room::asks::answer_code`), or 0 where it takes one; `social` in a social space or a home, `pond` over
/// the tests' pond (`course_pond`).
#[must_use]
pub fn fish_spot(feet: [f64; 3], look: [f64; 2], social: bool, pond: bool) -> u32 {
    let pond = if pond { course_pond() } else { None };
    let refused = crate::fighter_door::with_floor(|floor| room::angling::spot_refused(floor, pond, social, feet, look));
    refused.map_or(0, |refusal| u32::from(room::asks::answer_code(Err(refusal))))
}

/// The water's surface under (x, y) on the ground predicted on, or NaN where it is dry; `pond` over the tests' pond.
#[unsafe(no_mangle)]
pub extern "C" fn fishing_water(x: f64, y: f64, pond: u32) -> f64 {
    let pond = if pond != 0 { course_pond() } else { None };
    crate::fighter_door::with_floor(|floor| room::angling::water_under(floor, pond, x, y)).unwrap_or(f64::NAN)
}

/// The act at `address` stepped on (`fish_step`), its numbers handed over.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fishing_step(address: *const u8, length: usize) -> u64 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    let numbers = fish_step(unsafe { std::slice::from_raw_parts(address, length) });
    hand_over(numbers.iter().flat_map(|number| number.to_le_bytes()).collect())
}

/// Whether the ground predicted on takes a cast (`fish_spot`): 0, or the refusal's answer number.
#[unsafe(no_mangle)]
pub extern "C" fn fishing_spot(x: f64, y: f64, z: f64, yaw: f64, pitch: f64, social: u32, pond: u32) -> u32 {
    fish_spot([x, y, z], [yaw, pitch], social != 0, pond != 0)
}

/// The schools within `reach` metres of (x, y) at world time `world_s`, five numbers each: their cell's column and
/// row, the hour, and their middle's x and y (`fishing::schools::near`).
#[unsafe(no_mangle)]
pub extern "C" fn fishing_schools(x: f64, y: f64, reach: f64, world_s: f64) -> u64 {
    let schools = fishing::schools::near(x, y, reach, world_s);
    let numbers = schools.iter().flat_map(|school| {
        [school.column as f64, school.row as f64, school.hour as f64, school.x, school.y].map(f64::to_le_bytes)
    });
    hand_over(numbers.flatten().collect())
}

#[cfg(test)]
#[path = "fishing_door_tests.rs"]
mod tests;
