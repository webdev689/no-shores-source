//! What a character keeps of fishing: each kind's count, up to `STOCK_MOST`, as a material; the biggest of each
//! caught, the trophy record the Compendium shows; whether they hold the rod, which the Angler gives; and the skin it
//! shows (0 the plain rod). A weapon from the water is rolled as the world's loot at the water's level and kept as a
//! found item is.

use crate::character::{Character, STOCK_MOST, Vestige};
use crate::dice::{Dice, Purpose};
use crate::kinds::Slot;
use crate::rarity::Rarity;
use crate::source::Source;
use crate::vestige::{colours, gated, make, opens_to};
use serde::{Deserialize, Serialize};

/// A weapon from the water is coloured as a Minor foe's drop is.
const WATER_RANK: u8 = 1;

/// A character's fishing: each kind's count and its biggest, centimetres, by the fish's numbers; the rod's skins
/// bought from the Angler, by their ids (`angler.rs`).
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
pub struct Catches {
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub counts: Vec<u16>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub biggest: Vec<u16>,
    #[serde(default, skip_serializing_if = "core::ops::Not::not")]
    pub rod: bool,
    #[serde(default, skip_serializing_if = "is_plain")]
    pub rod_skin: u16,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub skins: Vec<String>,
}

fn is_plain(skin: &u16) -> bool {
    *skin == 0
}

impl Catches {
    /// Whether nothing of fishing is kept yet, which a save leaves unwritten.
    #[must_use]
    pub fn is_empty(&self) -> bool {
        self.counts.iter().all(|count| *count == 0)
            && self.biggest.iter().all(|size| *size == 0)
            && !self.rod
            && self.skins.is_empty()
    }

    /// How many of a kind are kept.
    #[must_use]
    pub fn count(&self, kind: usize) -> u16 {
        self.counts.get(kind).copied().unwrap_or(0)
    }

    /// The biggest of a kind caught, centimetres; 0 for none.
    #[must_use]
    pub fn biggest(&self, kind: usize) -> u16 {
        self.biggest.get(kind).copied().unwrap_or(0)
    }
}

/// What a landed fish did to the record: whether it was kept (the count not already full) and whether it is the
/// biggest of its kind yet.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Landed {
    pub kept: bool,
    pub record: bool,
}

impl Character {
    /// A fish of `kind` landed at `size_cm`: one more kept, up to `STOCK_MOST`, and its size on the record if it is
    /// the biggest. None for a kind the table does not hold.
    pub fn land_fish(&mut self, kind: usize, size_cm: u16) -> Option<Landed> {
        if kind >= fishing::fish().len() {
            return None;
        }
        let catches = &mut self.catches;
        let kinds = fishing::fish().len();
        catches.counts.resize(kinds.max(catches.counts.len()), 0);
        catches.biggest.resize(kinds.max(catches.biggest.len()), 0);
        let kept = catches.counts[kind] < STOCK_MOST;
        catches.counts[kind] = (catches.counts[kind] + 1).min(STOCK_MOST);
        let record = size_cm > catches.biggest[kind];
        if record {
            catches.biggest[kind] = size_cm;
        }
        let id = fishing::fish()[kind].id.as_str();
        self.count(&crate::triumphs::Moment::new("fish", &[("fish", id)]));
        Some(Landed { kept, record })
    }

    /// A weapon brought up from water of `level`: coloured and opened as the world's loot of a Minor foe there, gated
    /// by its level, a melee or ranged weapon, from the water; kept as a found item is, else handed back as a Vestige
    /// to lay (none where it was kept, or where the catalogue holds no weapon of the slot).
    pub fn land_weapon(&mut self, level: u8, dice: &Dice) -> Option<Vestige> {
        let level = level.clamp(1, crate::item::NAMED_LEVEL);
        let colour = Rarity::ALL[dice.weighted(Purpose::Colour, 0, &gated(colours(WATER_RANK), level))];
        let slot = [Slot::Melee, Slot::Ranged][dice.pick(Purpose::Slot, 0, 2)];
        let rarity = opens_to(colour, level, dice);
        let item = make(0, rarity, slot, level, Source::Fishing, dice)?;
        self.keep_found(item, level)
    }

    /// The Angler's gift: the rod. False where it is already held.
    pub fn take_rod(&mut self) -> bool {
        !std::mem::replace(&mut self.catches.rod, true)
    }

    /// The rod taken from the Angler at her counter: refused away from it, and once held.
    pub(crate) fn take_rod_at(&mut self, here: crate::Here) -> Result<Option<crate::asks::Done>, crate::Refusal> {
        if !here.social {
            return Err(crate::Refusal::NotHere);
        }
        self.take_rod().then_some(None).ok_or(crate::Refusal::AlreadyBought)
    }
}

#[cfg(test)]
#[path = "catches_tests.rs"]
mod tests;
