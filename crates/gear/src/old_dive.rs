//! A dive into an island's passages that a kept character holds: the game has no passages, so nothing goes on with
//! the dive, ends it or pays it. Read, its haul is paid to the character once, as a haul taken home from a lit lamp
//! is paid (items found as themselves kept, Vestiges kept, materials added), and the dive is let go. A cold lantern
//! in it is held as found: its quest at its first step, where the character holds it not and has not finished it.

use crate::character::{Character, Stuff, Vestige};
use crate::item::Item;
use crate::kinds::Stock;
use crate::materials::Materials;
use serde::Deserialize;

/// What a kept dive found and had not yet kept.
#[derive(Debug, Default, Deserialize)]
#[serde(default)]
pub(crate) struct Haul {
    vestiges: Vec<Vestige>,
    items: Vec<Item>,
    materials: Option<Materials>,
    /// The Atheric quest whose find the dive carried, by its id (Lanternfall's cold lantern).
    lantern: Option<String>,
}

/// Takes a kept dive out of a character's JSON, with the lamps and finds its day and week kept of the passages, so
/// none stays among its unknown keys, and answers its haul; an empty one for none, or for a haul that does not read.
pub(crate) fn take(kept: &mut serde_json::Value) -> Haul {
    let passages = [
        ("/activity/today", "passage_lamp"),
        ("/activity/this_week", "passage_lamps"),
        ("/activity/this_week", "passage_finds"),
    ];
    for (record, key) in passages {
        if let Some(record) = kept.pointer_mut(record).and_then(serde_json::Value::as_object_mut) {
            record.remove(key);
        }
    }
    let dive = kept.as_object_mut().and_then(|object| object.remove("passage"));
    let haul = dive.and_then(|mut dive| dive.get_mut("haul").map(serde_json::Value::take));
    haul.and_then(|haul| serde_json::from_value(haul).ok()).unwrap_or_default()
}

impl Haul {
    /// Pays the haul to the character read, its items made whole as the character's own are (`Item::kept`).
    pub(crate) fn pay(self, character: &mut Character, resources: usize) {
        if let Some(quest) = self.lantern {
            character.take_found(&crate::atheric_bounty::Found { quest, piece: None });
        }
        for item in self.items {
            let level = item.level;
            let item = item.kept(0, resources);
            if let Some(found) = character.keep_found(item, level) {
                character.keep_paid(found);
            }
        }
        for found in self.vestiges {
            character.keep_paid(found);
        }
        let Some(held) = self.materials else { return };
        for stock in [Stock::Weapon, Stock::Armor] {
            character.materials.add(Stuff::Fragments(stock), held.fragments(stock));
            character.materials.add(Stuff::Essence(stock), held.essence(stock));
        }
        for (resource, &count) in held.resources.iter().enumerate() {
            character.materials.add(Stuff::Resource(resource), count);
        }
    }
}

#[cfg(test)]
#[path = "old_dive_tests.rs"]
mod old_dive_tests;
