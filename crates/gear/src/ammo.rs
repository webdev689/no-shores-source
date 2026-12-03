//! Ammunition for the Ranged loadout: each kind's capacity, kept on the character as a share of the full one so a
//! different Ranged weapon worn keeps the same share; a shot spends one; an Ammo box taken gives back a quarter, the
//! Brass Chorus's Encore two shots (`room::atheric`), and arriving in another place fills it (`fill_ammo`). A kill
//! drops a box by the foe's rank.

use crate::character::Character;
use crate::kinds::{Kind, Slot};

/// The whole share, in parts every capacity divides, so a shot of any kind is a whole number of them.
pub const AMMO_FULL: u16 = 720;
/// What an Ammo box gives back: a quarter of the capacity, at least one shot of any kind.
pub const BOX_SHARE: u16 = AMMO_FULL / 4;
/// The Aurem paid for each Ammo crate a kept character holds as it is read, the price it was bought at, and the most
/// it can hold: no crate is carried or used, so none is lost unpaid.
pub const CRATE_REFUND: u32 = 250;
pub const CRATES_MOST: u32 = 5;

/// Takes every Ammo crate count out of a kept character's JSON (its own materials and a dive's haul, each a
/// `Materials`, though a haul only ever held none) and its Compendium's crate key, so none stays among its unknown
/// keys or its record, and answers the Aurem its own crates are worth.
pub(crate) fn refund_crates(kept: &mut serde_json::Value) -> u32 {
    let crates = |materials: Option<&mut serde_json::Value>| {
        let count = materials.and_then(serde_json::Value::as_object_mut).and_then(|held| held.remove("crates"));
        count.and_then(|count| count.as_u64()).unwrap_or(0)
    };
    crates(kept.pointer_mut("/passage/haul/materials"));
    if let Some(collected) = kept.get_mut("collected").and_then(serde_json::Value::as_array_mut) {
        collected.retain(|key| key != "material:crates");
    }
    u32::try_from(crates(kept.get_mut("materials")).min(u64::from(CRATES_MOST))).unwrap_or(0) * CRATE_REFUND
}

/// A share of none spent: what a character kept before ammunition reads with.
#[must_use]
pub fn full() -> u16 {
    AMMO_FULL
}

/// The shots a Ranged kind carries, by its Ammo tier (`combat::tiers::AMMO`: Low 10, Balanced 16, High 30); none for
/// any other kind.
#[must_use]
pub fn capacity(kind: Kind) -> Option<u16> {
    match kind {
        Kind::Bow => Some(30),
        Kind::Crossbow | Kind::DoublePistolet => Some(16),
        Kind::Pistolet | Kind::Thunderlock => Some(10),
        _ => None,
    }
}

/// The chance a foe of a rank (the foes crate's numbers, 1 Minor to 5 Boss) drops an Ammo box for each player who
/// earned its kill: a Miniboss or a Boss always does.
#[must_use]
pub fn box_chance(rank: u8) -> f64 {
    match rank {
        1 => 0.2,
        2 => 0.35,
        3 => 0.6,
        4 | 5 => 1.0,
        _ => 0.0,
    }
}

impl Character {
    /// The shots the Ranged weapon worn carries full, if one is worn.
    #[must_use]
    pub fn ammo_most(&self) -> Option<u16> {
        self.worn(Slot::Ranged).and_then(|item| capacity(item.kind))
    }

    /// The whole shots left in the Ranged weapon worn: its share of the capacity; none with no Ranged worn.
    #[must_use]
    pub fn shots(&self) -> u16 {
        self.ammo_most().map_or(0, |most| self.ammo / (AMMO_FULL / most))
    }

    /// One shot of the Ranged weapon worn spent.
    pub fn spend_shot(&mut self) {
        if let Some(most) = self.ammo_most() {
            self.ammo = self.ammo.saturating_sub(AMMO_FULL / most);
        }
    }

    /// The ammunition full, as the room a character arrives in gives it, but going into a node's dungeon by its door
    /// or back out of it (the host's `fillsAmmo`).
    pub fn fill_ammo(&mut self) {
        self.ammo = AMMO_FULL;
    }

    /// An Ammo box taken off the ground: a quarter of the capacity back. Refused, leaving it lying, when full.
    pub fn take_ammo_box(&mut self) -> bool {
        if self.ammo >= AMMO_FULL {
            return false;
        }
        self.ammo = self.ammo.saturating_add(BOX_SHARE).min(AMMO_FULL);
        true
    }
}
