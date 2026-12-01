//! The doors of a home's or a cabin's host to its room (`room::outpost::dwelling`): a player's purse, and a change
//! settled on them.

use crate::on_land;
use room::PlayerId;

/// Makes the open room on land a home's or a cabin's (`Room::make_dwelling`), before anyone joins it. 1 if a room on
/// land is open.
#[unsafe(no_mangle)]
pub extern "C" fn room_make_dwelling() -> u32 {
    u32::from(on_land(room::Room::make_dwelling).is_some())
}

/// A player's purse as JSON, handed over (`hand_over`); empty with no land room open or no such player.
#[unsafe(no_mangle)]
pub extern "C" fn room_dwelling_purse(player: PlayerId) -> u64 {
    crate::hand_over(on_land(|room| room.dwelling_purse(player)).flatten().unwrap_or_default().into_bytes())
}

/// Settles the change written as JSON at `address` on a player (`Room::settle_dwelling`): 0 when done, else why not;
/// `u32::MAX` with no land room open.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn room_dwelling_settle(player: PlayerId, address: *const u8, length: usize) -> u32 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    let words = unsafe { std::slice::from_raw_parts(address, length) };
    on_land(|room| u32::from(room.settle_dwelling(player, words))).unwrap_or(u32::MAX)
}
