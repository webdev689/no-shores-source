//! A player's weapon by the owner's tiers: each Melee loadout rated on its blow's damage, its swing's speed, its reach
//! and its guard, each Ranged one on its shot's damage, its range, its ammunition and its reload, Low to Very High,
//! and the number each tier stands for. A foe's weapon keeps its class's numbers (`arms::weapon`, `shots`).

use crate::arms::{Arms, OffHand, Ranged, WeaponClass};
use crate::ticks;
use crate::tuning::DEGREES;

/// How a weapon type rates on one stat. Speed, Mitigation, Range, Ammo and Reload speed go no higher than High.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Tier {
    Low = 1,
    Balanced = 2,
    High = 3,
    VeryHigh = 4,
}

impl Tier {
    /// This tier's number of a stat's, Low first; a stat with fewer tiers takes its last for any above.
    #[must_use]
    pub fn of<T: Copy, const N: usize>(self, numbers: [T; N]) -> T {
        numbers[(self as usize - 1).min(N - 1)]
    }
}

/// A Melee loadout's tiers.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct MeleeTiers {
    pub damage: Tier,
    pub speed: Tier,
    pub reach: Tier,
    pub mitigation: Tier,
}

/// A Ranged loadout's tiers.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct RangedTiers {
    pub damage: Tier,
    pub range: Tier,
    pub ammo: Tier,
    pub reload: Tier,
}

/// The tiers of the Melee loadout that puts these arms in a player's hands, a torch counting as an empty left hand;
/// none for arms no loadout gives, such as bare fists.
#[must_use]
pub fn melee_tiers(arms: Arms) -> Option<MeleeTiers> {
    use OffHand::{Empty, Shield, Torch, Weapon};
    use Tier::{Balanced, High, Low, VeryHigh};
    use WeaponClass::{Axe, Dagger, Flail, Greatsword, Mace, Staff, Sword, Warhammer};
    let left = if arms.off_hand == Torch { Empty } else { arms.off_hand };
    let (damage, speed, reach, mitigation) = match (arms.melee, left) {
        (Sword, Shield) => (Balanced, Balanced, High, High),
        (Dagger, Shield) => (Balanced, Balanced, Balanced, High),
        (Mace, Shield) => (High, Low, High, High),
        (Dagger, Weapon) => (Low, High, Low, Balanced),
        (Sword, Weapon) => (Balanced, Balanced, Balanced, Balanced),
        (Mace, Weapon) => (Balanced, Low, High, Balanced),
        (Sword, Empty) => (Balanced, Balanced, Balanced, Balanced),
        (Mace, Empty) => (High, Low, High, Low),
        (Flail, Empty) => (Balanced, High, High, Low),
        (Staff, Empty) => (Balanced, High, VeryHigh, Balanced),
        (Axe, Empty) => (VeryHigh, Low, High, Low),
        (Greatsword, Empty) => (VeryHigh, Balanced, Balanced, Balanced),
        (Warhammer, Empty) => (VeryHigh, Low, VeryHigh, Low),
        _ => return None,
    };
    Some(MeleeTiers { damage, speed, reach, mitigation })
}

/// The tiers of a Ranged loadout.
#[must_use]
pub fn ranged_tiers(ranged: Ranged) -> RangedTiers {
    use Tier::{Balanced, High, Low, VeryHigh};
    let (damage, range, ammo, reload) = match ranged {
        Ranged::Bow => (Balanced, High, High, Balanced),
        Ranged::Crossbow => (High, Balanced, Balanced, Low),
        Ranged::Pistolet => (VeryHigh, Low, Low, High),
        Ranged::DoublePistolet => (Low, Balanced, Balanced, Balanced),
        Ranged::Thunderlock => (Balanced, High, Low, Low),
    };
    RangedTiers { damage, range, ammo, reload }
}

/// A blow at each Damage tier, before the room's half again on a foe: 15, 21, 27 and 36 on the weapon's page.
pub const BLOW: [f64; 4] = [10.0, 14.0, 18.0, 24.0];
/// A swing, start to end, in seconds at each Speed tier; its blow lands two fifths of the way, as DFO's third strike
/// frame of five begins.
pub const SWING: [f64; 3] = [0.9, 0.75, 0.6];
/// How far a blow reaches at each Reach tier, in metres from the feet, before a stroke's own reach.
pub const REACH: [f64; 4] = [1.45, 2.0, 2.3, 2.6];
/// A raised guard at each Mitigation tier: its arc either side, the share of a blow it lets through, and the share of
/// the blow's weight it pays in Grace. Balanced is a blade's guard, High a shield's.
pub const GUARD: [(f64, f64, f64); 3] =
    [(50.0 * DEGREES, 1.0 / 3.0, 1.0), (60.0 * DEGREES, 0.2, 1.0), (80.0 * DEGREES, 0.05, 0.6)];

/// An aimed shot at each Damage tier, before the room's half again on a foe: 30, 36, 46 and 54 on the weapon's page.
/// A quick shot strikes half of it (`shots::player_power`).
pub const SHOT: [f64; 4] = [20.0, 24.0, 46.0 / 1.5, 36.0];
/// The ticks a reload takes at each Reload speed tier, so a shot comes every 2.4, 1.8 or 1.2 s: the tick a reload
/// ends begins nothing, and a double pistolet fires its pair before it. A bow's draw is its Balanced second
/// (`shots::DRAW_FULL`).
pub const RELOAD: [u32; 3] = [143, 107, 71];
/// At each Range tier, how far a shot strikes whole and where it is down to half, in metres: it falls off evenly
/// between them and strikes half beyond.
pub const RANGE: [(f64, f64); 3] = [(10.0, 25.0), (20.0, 40.0), (35.0, 60.0)];
/// The shots carried at each Ammo tier (`gear::ammo::capacity` holds them by kind).
pub const AMMO: [u16; 3] = [10, 16, 30];

/// The ticks from a swing at a Speed tier starting to its blow landing, and to its end.
#[must_use]
pub fn swing_ticks(speed: Tier) -> (u32, u32) {
    let swing = speed.of(SWING);
    (ticks(swing * 0.4), ticks(swing))
}

/// The share of its whole damage a shot from this weapon strikes after flying `metres`.
#[must_use]
pub fn drop_off(ranged: Ranged, metres: f64) -> f64 {
    let (whole, half) = ranged_tiers(ranged).range.of(RANGE);
    let fallen = (metres - whole) / (half - whole);
    // A distance that is not a number is none flown.
    if fallen.is_nan() { 1.0 } else { 1.0 - 0.5 * fallen.clamp(0.0, 1.0) }
}

#[cfg(test)]
#[path = "tiers_tests.rs"]
mod tiers_tests;
