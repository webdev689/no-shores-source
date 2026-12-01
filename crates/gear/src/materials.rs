//! A player's materials: Aurem, each stock's fragments and Essence, Fruit of Dagon, each island's resource, the
//! ship's own and Shapes, each held up to its most (`character.rs`).

use crate::character::{AUREM_MOST, STOCK_MOST};
use crate::kinds::Stock;
use serde::{Deserialize, Serialize};

/// Every material a player holds: Aurem, each stock's fragments and Essence, Fruit of Dagon, and each island's
/// resource in the catalogue's order.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize, Serialize)]
pub struct Materials {
    pub aurem: u32,
    pub weapon_fragments: u16,
    pub armor_fragments: u16,
    pub weapon_essence: u16,
    pub armor_essence: u16,
    pub fruit: u16,
    pub resources: Vec<u16>,
    /// The ship's own materials (`ship::materials`).
    #[serde(default)]
    pub ship: crate::ship::materials::ShipStock,
    /// Shapes, which only Shape takes (`shape.rs`).
    #[serde(default)]
    pub shapes: u16,
    /// Keys this room does not know, from a later room's save, written back as read, so a room rolled back to
    /// this one or later keeps them.
    #[serde(flatten)]
    pub unknown: crate::character::UnknownKeys,
}

impl Materials {
    #[must_use]
    pub fn fragments(&self, stock: Stock) -> u16 {
        match stock {
            Stock::Weapon => self.weapon_fragments,
            Stock::Armor => self.armor_fragments,
            Stock::Ship => 0,
        }
    }

    #[must_use]
    pub fn essence(&self, stock: Stock) -> u16 {
        match stock {
            Stock::Weapon => self.weapon_essence,
            Stock::Armor => self.armor_essence,
            Stock::Ship => 0,
        }
    }

    #[must_use]
    pub fn resource(&self, index: usize) -> u16 {
        self.resources.get(index).copied().unwrap_or(0)
    }

    /// Adds Aurem, up to its most.
    pub fn add_aurem(&mut self, aurem: u32) {
        self.aurem = self.aurem.saturating_add(aurem).min(AUREM_MOST);
    }

    /// Adds fragments, Essence or a resource to a stock, up to its most; how much was taken.
    pub fn add(&mut self, what: Stuff, count: u16) -> u16 {
        let held = match what {
            Stuff::Fragments(Stock::Weapon) => &mut self.weapon_fragments,
            Stuff::Fragments(Stock::Armor) => &mut self.armor_fragments,
            Stuff::Essence(Stock::Weapon) => &mut self.weapon_essence,
            Stuff::Essence(Stock::Armor) => &mut self.armor_essence,
            // A ship's materials are its own stock's.
            Stuff::Fragments(Stock::Ship) | Stuff::Essence(Stock::Ship) => return 0,
            Stuff::Fruit => &mut self.fruit,
            Stuff::Resource(index) => {
                if self.resources.len() <= index {
                    self.resources.resize(index + 1, 0);
                }
                &mut self.resources[index]
            }
        };
        let taken = count.min(STOCK_MOST.saturating_sub(*held));
        *held += taken;
        taken
    }
}

/// A stock of material other than Aurem.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stuff {
    Fragments(Stock),
    Essence(Stock),
    Fruit,
    Resource(usize),
}
