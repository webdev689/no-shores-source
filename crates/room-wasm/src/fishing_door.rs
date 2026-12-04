//! Fishing for a browser: the rod's act stepped on from the numbers the room last sent, as the page plays it ahead of
//! the room, ashore or off a deck alike, and whether the look meets the sea on the ground it predicts on or off the
//! deck it walks, for its prompt. The rules stay in the fishing and room crates.
#![allow(unsafe_code, reason = "the WebAssembly door hands raw memory between JavaScript and Rust")]

use crate::{floats_of, hand_over};
use fishing::{Act, Pressed};
use room::Floor;
use room::gather::fishing::{island_sea_under, looks_at_sea, sea_under};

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

/// Whether a look from feet at (x, y, z) along `yaw` and `pitch` meets the sea on the ground predicted on, as the
/// room judges a cast (`room::gather::fishing::sea_ahead`). The page stands a sea island's ground as a grid of heights,
/// as it does a deck's, so `island` says which it is: the ground under the sea is the island's, a deck's never.
#[must_use]
pub fn sea_spot(feet: [f64; 3], look: [f64; 2], island: bool) -> bool {
    crate::fighter_door::with_floor(|floor| match floor {
        Floor::Deck(heights) if island => looks_at_sea(|x, y| island_sea_under(heights, x, y), feet, look),
        _ => looks_at_sea(|x, y| sea_under(floor, x, y), feet, look),
    })
}

/// Whether a look from (x, y) on hull `hull`'s deck, in its own frame, along `yaw` (radians clockwise from the bow)
/// meets the sea off it, as the sea judges a cast off the deck (`room::sea::angling::looks_off_deck`): 1, else 0.
/// Whether the ship lies stopped is the page's to know from its own ship.
#[unsafe(no_mangle)]
pub extern "C" fn fishing_deck(hull: u32, x: f64, y: f64, yaw: f64) -> u32 {
    let decks = crate::deck_door::hull_decks();
    let deck = usize::try_from(hull).ok().and_then(|hull| decks.get(hull)).unwrap_or(crate::deck_door::sloop_deck());
    u32::from(room::sea::angling::looks_off_deck(deck, [x, y], yaw))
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

/// Whether the look meets the sea on the ground predicted on (`sea_spot`): 1, else 0.
#[unsafe(no_mangle)]
pub extern "C" fn fishing_sea(x: f64, y: f64, z: f64, yaw: f64, pitch: f64, island: u32) -> u32 {
    u32::from(sea_spot([x, y, z], [yaw, pitch], island != 0))
}

#[cfg(test)]
#[path = "fishing_door_tests.rs"]
mod tests;
