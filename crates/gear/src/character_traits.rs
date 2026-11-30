//! The traits a character's worn gear gives: the armour's always, a loadout's while it is drawn, and which of them
//! are at their Forged grade.

use crate::character::Character;
use crate::item::Item;
use crate::kinds::{Group, Slot};

impl Character {
    /// The traits the gear worn gives while a loadout is drawn (`Slot::Melee` or `Slot::Ranged`), each once however
    /// many items give it: the armour's and that loadout's. A loadout is one item with one set of perks, so the other
    /// one's wait until it is drawn.
    #[must_use]
    pub fn traits(&self, drawn: Slot) -> Vec<&str> {
        let mut traits: Vec<&str> = self.drawing(drawn).flat_map(Item::active_traits).collect();
        traits.sort_unstable();
        traits.dedup();
        traits
    }

    /// Whether the gear worn gives a trait while a loadout is drawn.
    #[must_use]
    pub fn has_drawn_trait(&self, id: &str, drawn: Slot) -> bool {
        self.drawing(drawn).any(|item| item.active_traits().any(|active| active == id))
    }

    /// Whether the armour worn gives a trait, whichever loadout is drawn.
    #[must_use]
    pub fn has_trait(&self, id: &str) -> bool {
        self.all_worn()
            .any(|(slot, item)| slot.group() == Group::Armour && item.active_traits().any(|active| active == id))
    }

    /// Whether the gear worn gives a trait at its Forged grade while a loadout is drawn: a piece of the armour or that
    /// loadout giving it forges it (`Item::forges`), whatever else gives it plain.
    #[must_use]
    pub fn forged_drawn_trait(&self, id: &str, drawn: Slot) -> bool {
        self.drawing(drawn).any(|item| item.forges(id) && item.active_traits().any(|active| active == id))
    }

    /// Whether the armour worn gives a trait at its Forged grade, whichever loadout is drawn.
    #[must_use]
    pub fn forged_trait(&self, id: &str) -> bool {
        self.all_worn().any(|(slot, item)| {
            slot.group() == Group::Armour && item.forges(id) && item.active_traits().any(|active| active == id)
        })
    }

    /// Everything worn that gives its traits while a loadout is drawn: the armour and that loadout; never the ship's
    /// modules, whose traits are the ship's (`ship_traits`).
    fn drawing(&self, drawn: Slot) -> impl Iterator<Item = &Item> {
        let gives = move |slot: &Slot| slot.group() == Group::Armour || *slot == drawn;
        self.all_worn().filter(move |(slot, _)| gives(slot)).map(|(_, item)| item)
    }
}
