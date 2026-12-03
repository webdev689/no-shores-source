//! The door's half that steers the player's own Tempest orbs in the browser by the room's own rule (`room::steer_orb`),
//! so they turn after the predicted aim before the room's word on them comes.
#![allow(unsafe_code, reason = "the WebAssembly door hands raw memory between JavaScript and Rust")]

use crate::{floats_of, hand_over};
use combat::CombatInput;
use gear::arts::arts;
use room::{Aimed, OrbFlight, loose_orb, orb_touches, raised_hand, steer_orb};

/// The numbers before the foes: the orb's place and velocity, the caster's feet, look and whether they are aloft, the
/// crosshair's mark (1 and its point, or 0 and three numbers unread), the look's pitch, and the Art cast in.
const LEAD: usize = 3 + 3 + 3 + 1 + 1 + 4 + 1 + 1;
/// The numbers of each foe the orb may seek: its number and its chest.
const FOE: usize = 4;

/// A tick of an orb's flight from its numbers: `LEAD`'s, then each foe it may seek as `FOE`'s. The mark and pitch are
/// cleaned as the room cleans an input's. An orb with no velocity is one not yet loosed: it is loosed from the raised
/// hand as the room looses one on a beat (`loose_orb`). Answers its place, its velocity, the foe it seeks (0 none) and
/// the first foe it now touches, which spends it (`orb_touches`; 0 none, and none as it is loosed); nothing when it is
/// spent on reaching the point aimed at, or when the numbers are not that.
#[must_use]
pub fn steer(bytes: &[u8]) -> Vec<u8> {
    let floats = floats_of(bytes);
    let Some((lead, foes)) = floats.split_first_chunk::<LEAD>() else { return Vec::new() };
    if !foes.len().is_multiple_of(FOE) {
        return Vec::new();
    }
    let [ax, ay, az, vx, vy, vz, fx, fy, fz, look, aloft, marked, mx, my, mz, pitch, art] = *lead;
    let Some(def) =
        u8::try_from(crate::fighter_door::whole(art)).ok().and_then(|art| arts().art(art)).map(|art| &art.anima)
    else {
        return Vec::new();
    };
    let mark = (marked > 0.5).then_some([mx, my, mz]);
    let aimed = Aimed::of(&CombatInput { mark, pitch, ..CombatInput::default() });
    let hand = raised_hand([fx, fy, fz], look, if aloft > 0.5 { def.hover_m } else { 0.0 });
    let seekable = foes.chunks_exact(FOE).map(|foe| (crate::fighter_door::whole(foe[0]), [foe[1], foe[2], foe[3]]));
    let orb = OrbFlight { at: [ax, ay, az], velocity: [vx, vy, vz], seeks: None };
    let (flown, struck) = if orb.velocity == [0.0; 3] {
        (loose_orb((hand, look, aimed), def, seekable, |_| true), None)
    } else {
        let Some(flown) = steer_orb(orb, (hand, look, aimed), def, seekable.clone(), |_| true) else {
            return Vec::new();
        };
        let chest = combat::tuning::CHEST;
        let touched = |(_, at): &(u32, [f64; 3])| orb_touches(flown.at, [at[0], at[1], at[2] - chest]);
        (flown, seekable.into_iter().find(touched).map(|(id, _)| id))
    };
    let ids = [flown.seeks, struck].map(|id| f64::from(id.unwrap_or(0)));
    let numbers = [flown.at, flown.velocity].concat().into_iter().chain(ids);
    numbers.flat_map(f64::to_le_bytes).collect()
}

/// Steers the orb whose numbers are written at `address` a tick, as `steer` says; answers its bytes.
///
/// # Safety
/// `address` must point at `length` readable bytes, as `reserve` gives.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn fighter_orb(address: *const u8, length: usize) -> u64 {
    // SAFETY: the caller wrote `length` bytes at `address`, in memory `reserve` handed out.
    hand_over(steer(unsafe { std::slice::from_raw_parts(address, length) }))
}
