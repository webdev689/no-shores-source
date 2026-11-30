//! Taking an Atheric back out of the Compendium, as Destiny 2's Collections give an exotic back: any Atheric the
//! character has ever held, for Aurem and a little of its stock's Essence (Heartwood for a ship's module), as a fresh
//! copy at level 20 with no node bought, kept with its slot's nine, else the vault, else the mail. The Essence asked is
//! what a dismantled Atheric gives back, so taking one out to dismantle it makes nothing.

use crate::asks::{Done, Refusal};
use crate::catalogue::{NamedDef, catalogue};
use crate::character::Character;
use crate::kinds::Stock;
use crate::rarity::Rarity;

/// What a weapon costs to take out, in Aurem; an armour piece or a ship's module costs `PIECE_AUREM`.
pub const WEAPON_AUREM: u32 = 10_000;
pub const PIECE_AUREM: u32 = 6_000;
/// The Essence of its stock a weapon or an armour piece costs besides, and the Heartwood a ship's module does.
pub const ESSENCE: u16 = 3;
pub const HEARTWOOD: u16 = 3;

/// A named piece's number as the ask sends it: its place in the catalogue's items.
#[must_use]
pub fn named_number(id: &str) -> Option<u16> {
    catalogue().items.iter().position(|named| named.id == id).and_then(|place| u16::try_from(place).ok())
}

/// The Atheric a number names, or none for one that names no Atheric.
fn atheric(named: u16) -> Option<&'static NamedDef> {
    catalogue().items.get(usize::from(named)).filter(|named| named.rarity == Rarity::Atheric)
}

/// What taking an Atheric out costs: its Aurem, and its stock with the count of that stock's Essence (a ship's
/// module's being Heartwood); none for a number that names no Atheric.
#[must_use]
pub fn cost(named: u16) -> Option<(u32, Stock, u16)> {
    let found = atheric(named)?;
    let stock = found.kind.stock();
    Some(match stock {
        Stock::Weapon => (WEAPON_AUREM, stock, ESSENCE),
        Stock::Armor => (PIECE_AUREM, stock, ESSENCE),
        Stock::Ship => (PIECE_AUREM, stock, HEARTWOOD),
    })
}

impl Character {
    /// Takes a fresh copy of an Atheric ever held back out of the Compendium, anywhere: refused for a number that names
    /// no Atheric, for one never held, and when short of its cost; never for want of room, the mail taking it then.
    pub(crate) fn take_out(&mut self, named: u16) -> Result<Option<Done>, Refusal> {
        let found = atheric(named).ok_or(Refusal::NoSuchItem)?;
        let (aurem, stock, count) = cost(named).ok_or(Refusal::NoSuchItem)?;
        let held_now = self.items.values().any(|(item, _)| item.named.as_deref() == Some(found.id.as_str()));
        if !held_now && !self.collected.contains(&format!("named:{}", found.id)) {
            return Err(Refusal::NeverHeld);
        }
        let materials = &mut self.materials;
        let essence = match stock {
            Stock::Weapon => &mut materials.weapon_essence,
            Stock::Armor => &mut materials.armor_essence,
            Stock::Ship => &mut materials.ship.heartwood,
        };
        if materials.aurem < aurem || *essence < count {
            return Err(Refusal::Short);
        }
        *essence -= count;
        materials.aurem -= aurem;
        let item = crate::vestige::named_item(0, found, found.kind.slot());
        if let Some(item) = self.stow(item) {
            self.post(crate::mail::Source::Compendium, crate::mail::Posted::Item(item));
        }
        Ok(None)
    }
}
