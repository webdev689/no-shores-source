//! The Angler's trade: Wenna Brack, at her counter on Overlook's seaward walk, trades her wares for fish
//! (`content/fishing/angler.json`). Each ware is a thing held once (a unique piece of furniture, a ship's dress, a dye,
//! an emblem or a rod's skin) priced in kinds of fish, taken from the character's fish counts as it is bought. A rod's
//! skin bought is worn as a dye is, anywhere; the plain rod is always worn back.

use crate::asks::{Done, Here, Refusal};
use crate::character::Character;
use serde::Deserialize;
use std::sync::OnceLock;

/// What a ware is: the list its id names a thing in.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum WareKind {
    /// A unique piece of `content/decor/unique.json`.
    Furniture,
    /// A ship's dress of `content/gear/ship_dress.json`.
    Dress,
    /// A dye of `content/gear/cosmetics.json`.
    Cosmetic,
    /// An emblem of `content/gear/emblems.json`.
    Emblem,
    /// A rod's skin of this file's `skins`.
    Skin,
}

/// One of the Angler's wares: what it is, and its price, each a fish's id and how many.
#[derive(Clone, Debug, Deserialize)]
pub struct Ware {
    pub kind: WareKind,
    pub id: String,
    pub price: Vec<(String, u16)>,
}

/// A rod's skin: its id and name. How it is drawn is the page's.
#[derive(Clone, Debug, Deserialize)]
pub struct RodSkin {
    pub id: String,
    pub name: String,
}

#[derive(Deserialize)]
struct AnglerFile {
    skins: Vec<RodSkin>,
    wares: Vec<Ware>,
}

fn angler() -> &'static AnglerFile {
    static READ: OnceLock<AnglerFile> = OnceLock::new();
    READ.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/fishing/angler.json"))
            .expect("content/fishing/angler.json reads: its test says so")
    })
}

/// The Angler's wares, in the file's order, which the wire numbers them by.
///
/// # Panics
/// Never for the file in the repository: its test reads it.
#[must_use]
pub fn wares() -> &'static [Ware] {
    &angler().wares
}

/// The rod's skins, in the file's order: a skin crosses the wire as its place plus one, 0 the plain rod.
#[must_use]
pub fn skins() -> &'static [RodSkin] {
    &angler().skins
}

/// A skin's number on the wire, from its id: its place plus one.
#[must_use]
pub fn skin_number(id: &str) -> Option<u16> {
    skins().iter().position(|skin| skin.id == id).and_then(|at| u16::try_from(at + 1).ok())
}

/// A ware's price as the fish's places in `content/fishing/fish.json` and how many of each; none where it names a fish
/// the table does not hold, or one fish twice, which the counts could not pay whole.
#[must_use]
pub fn price_of(ware: &Ware) -> Option<Vec<(usize, u16)>> {
    let place = |id: &str| fishing::fish().iter().position(|fish| fish.id == id);
    let price: Vec<(usize, u16)> =
        ware.price.iter().map(|(fish, count)| Some((place(fish)?, *count))).collect::<Option<_>>()?;
    let mut kinds: Vec<usize> = price.iter().map(|(kind, _)| *kind).collect();
    kinds.sort_unstable();
    kinds.dedup();
    (kinds.len() == price.len()).then_some(price)
}

impl Character {
    /// Whether the character holds a ware already: the piece found, the dress, dye or emblem kept, the skin bought.
    #[must_use]
    pub fn holds_ware(&self, ware: &Ware) -> bool {
        match ware.kind {
            WareKind::Furniture => self.uniques.contains(&ware.id),
            WareKind::Dress => self.keeps_dress(&ware.id),
            WareKind::Cosmetic => self.keeps_cosmetic(&ware.id),
            WareKind::Emblem => self.keeps_emblem(&ware.id),
            WareKind::Skin => self.catches.skins.contains(&ware.id),
        }
    }

    /// Buys one of the Angler's wares by its place: at her counter only, never one held already, and only with every
    /// fish it costs held; those fish are taken, and the ware is held.
    pub(crate) fn buy_from_angler(&mut self, number: u8, here: Here) -> Result<Option<Done>, Refusal> {
        if !here.social {
            return Err(Refusal::NotHere);
        }
        let ware = wares().get(usize::from(number)).ok_or(Refusal::NoSuchItem)?;
        if self.holds_ware(ware) {
            return Err(Refusal::Kept);
        }
        let price = price_of(ware).ok_or(Refusal::NoSuchItem)?;
        if price.iter().any(|&(kind, count)| self.catches.count(kind) < count) {
            return Err(Refusal::FishShort);
        }
        for (kind, count) in price {
            self.catches.counts[kind] -= count;
        }
        match ware.kind {
            WareKind::Furniture => {
                self.find_unique(&ware.id);
            }
            WareKind::Dress => {
                self.fleet.dress.push(ware.id.clone());
                self.fleet.dress.sort_unstable();
            }
            WareKind::Cosmetic => self.keep_cosmetic(&ware.id),
            WareKind::Emblem => {
                self.keep_emblem(&ware.id);
            }
            WareKind::Skin => {
                self.catches.skins.push(ware.id.clone());
                self.catches.skins.sort_unstable();
            }
        }
        Ok(None)
    }

    /// Wears a rod's skin bought, by its number (0 the plain rod, always worn back): anywhere.
    pub(crate) fn wear_rod_skin(&mut self, number: u8) -> Result<Option<Done>, Refusal> {
        if number > 0 {
            let skin = skins().get(usize::from(number) - 1).ok_or(Refusal::NoSuchItem)?;
            if !self.catches.skins.contains(&skin.id) {
                return Err(Refusal::NotKept);
            }
        }
        self.catches.rod_skin = u16::from(number);
        Ok(None)
    }
}

#[cfg(test)]
#[path = "angler_tests.rs"]
mod tests;
