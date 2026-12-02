//! How fighters fight, the same on the server and in every browser: swings struck in DFO's six directions, a guard
//! held and a parry pressed just as a blow lands, a dodge's hop that blows pass through, Grace and its fell, the
//! stagger, the riposte and the counter, a soft lock that steers a fighter's blows at the foe it fights, the shapes of
//! foes' telegraphed blows, shots in flight, the statuses a fighter is given (Crit, Expose, Charge, Haste, Linked,
//! Veiled), and a player's healing charges. A fighter steps by whole ticks of the movement rules, so a server and a
//! browser predicting its own player step it alike. Who a blow reaches and what it does is the host's to ask, here.

pub mod arms;
pub mod drink;
pub mod fighter;
pub mod floats;
pub mod judge;
pub mod lock;
pub mod shapes;
pub mod shots;
pub mod sight;
pub mod status;
pub mod step;
pub mod strike;
pub mod tiers;
pub mod trim;
pub mod tuning;
pub mod turn;

pub use arms::{Arms, OffHand, Ranged, Stroke, WeaponClass, arms_of};
pub use fighter::{Action, CombatInput, Fighter, FighterId, Intent, Side, Weight, fighter};
pub use judge::{Blow, BlowKind, Verdict, judge};
pub use shapes::{Shape, Telegraph, TelegraphOrder};
pub use shots::Shot;
pub use status::{Status, Statuses, give};
pub use step::{Happening, Surroundings, step_fighter};
pub use trim::Trim;
pub use turn::player_tick;

/// A number in [0, 1) from numbers a room and a browser both hold (fighters' ids, a count of swings, a shot's
/// numbers), so a chance the rules take comes out the same wherever they run: SplitMix64's finaliser over each in turn.
#[must_use]
pub fn roll(numbers: &[u64]) -> f64 {
    let mix = |value: u64| {
        let mut mixed = value.wrapping_add(0x9E37_79B9_7F4A_7C15);
        mixed = (mixed ^ (mixed >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        mixed = (mixed ^ (mixed >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        mixed ^ (mixed >> 31)
    };
    let hashed = numbers.iter().fold(0, |hash, number| mix(hash ^ number));
    (hashed >> 11) as f64 / (1_u64 << 53) as f64
}

/// Whole ticks in `seconds`, to the nearest.
#[must_use]
pub fn ticks(seconds: f64) -> u32 {
    let rounded = seconds * 60.0 + 0.5;
    if rounded <= 0.0 { 0 } else { rounded as u32 }
}
