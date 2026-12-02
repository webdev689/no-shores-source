//! The Grey Tithe's tenth: what a hailing Tithe ship takes from a ship it stops, a tenth, rounded down, of the Aurem
//! and of every count a character carries: fragments, Essence, Fruit of Dagon, Shapes, each island's resource, the
//! ship's materials and each kind of fish. Items and Vestiges are never taken, nor a fish's record. A count under ten
//! gives nothing, so no stock ever goes below zero.

use crate::character::Character;
use crate::kinds::Stock;
use crate::ship::materials::ShipMaterial;

/// One count a tenth is taken of. Its number on the wire is its group's and its index's (`wire`).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Counted {
    Aurem,
    Fragments(Stock),
    Essence(Stock),
    Fruit,
    Shapes,
    /// An island's resource, by its place in the catalogue.
    Resource(u16),
    Ship(ShipMaterial),
    /// A kind of fish, by its number.
    Fish(u16),
}

impl Counted {
    /// Its group and index on the wire: 0 Aurem, 1 fragments and 2 Essence (0 weapon, 1 armour), 3 Fruit, 4 Shapes,
    /// 5 a resource, 6 a ship's material and 7 a fish, each by its own number.
    #[must_use]
    pub fn wire(self) -> (u8, u16) {
        let stock = |stock: Stock| u16::from(stock == Stock::Armor);
        match self {
            Counted::Aurem => (0, 0),
            Counted::Fragments(of) => (1, stock(of)),
            Counted::Essence(of) => (2, stock(of)),
            Counted::Fruit => (3, 0),
            Counted::Shapes => (4, 0),
            Counted::Resource(index) => (5, index),
            Counted::Ship(material) => (6, material as u16),
            Counted::Fish(kind) => (7, kind),
        }
    }
}

/// A tenth of a count, rounded down.
fn tenth_of(count: u32) -> u32 {
    count / 10
}

impl Character {
    /// What a tenth takes of what they carry, each count that gives at least one, in the order the wire lists them.
    #[must_use]
    pub fn tenth(&self) -> Vec<(Counted, u32)> {
        let held = &self.materials;
        let mut counts = vec![
            (Counted::Aurem, held.aurem),
            (Counted::Fragments(Stock::Weapon), u32::from(held.weapon_fragments)),
            (Counted::Fragments(Stock::Armor), u32::from(held.armor_fragments)),
            (Counted::Essence(Stock::Weapon), u32::from(held.weapon_essence)),
            (Counted::Essence(Stock::Armor), u32::from(held.armor_essence)),
            (Counted::Fruit, u32::from(held.fruit)),
            (Counted::Shapes, u32::from(held.shapes)),
        ];
        let numbered = |count: &u16, index: usize| (u16::try_from(index).unwrap_or(u16::MAX), u32::from(*count));
        counts.extend(held.resources.iter().enumerate().map(|(index, count)| {
            let (index, count) = numbered(count, index);
            (Counted::Resource(index), count)
        }));
        counts.extend(ShipMaterial::ALL.map(|material| (Counted::Ship(material), u32::from(held.ship.of(material)))));
        counts.extend(self.catches.counts.iter().enumerate().map(|(kind, count)| {
            let (kind, count) = numbered(count, kind);
            (Counted::Fish(kind), count)
        }));
        counts.into_iter().map(|(what, count)| (what, tenth_of(count))).filter(|(_, taken)| *taken > 0).collect()
    }

    /// Pays the tenth in one step, answering what was taken: each count loses exactly the tenth `tenth` names.
    pub fn pay_tenth(&mut self) -> Vec<(Counted, u32)> {
        let taken = self.tenth();
        for &(what, count) in &taken {
            let less = |held: &mut u16| *held -= u16::try_from(count).unwrap_or(*held).min(*held);
            let held = &mut self.materials;
            match what {
                Counted::Aurem => held.aurem -= count.min(held.aurem),
                Counted::Fragments(Stock::Armor) => less(&mut held.armor_fragments),
                Counted::Fragments(_) => less(&mut held.weapon_fragments),
                Counted::Essence(Stock::Armor) => less(&mut held.armor_essence),
                Counted::Essence(_) => less(&mut held.weapon_essence),
                Counted::Fruit => less(&mut held.fruit),
                Counted::Shapes => less(&mut held.shapes),
                Counted::Resource(index) => held.resources.get_mut(usize::from(index)).into_iter().for_each(less),
                Counted::Ship(material) => held.ship.take(material, u16::try_from(count).unwrap_or(u16::MAX)),
                Counted::Fish(kind) => self.catches.counts.get_mut(usize::from(kind)).into_iter().for_each(less),
            }
        }
        taken
    }
}

#[cfg(test)]
#[path = "tithe_tests.rs"]
mod tests;
