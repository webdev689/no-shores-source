//! The fish (`content/fishing/fish.json`), in the order they cross the wire: where each bites (the shore, off a
//! deck, or either; a climate band), at what hours and in what weather, whether only in a school, how rare it is, how
//! it fights and how big it grows.

use serde::Deserialize;
use std::sync::OnceLock;

/// Where a cast is made from.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Place {
    Shore,
    Deck,
    Any,
}

/// The warmth of the waters a shore lies on, by the land's climate: tundra, highland and steppe are cold; woodland,
/// the temperate coast and swamp mild; desert, savanna and rainforest warm.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Band {
    Cold,
    Mild,
    Warm,
    Any,
}

impl Band {
    /// The band of a climate's key; mild for one the land does not know (the sea's, the Test Ground's).
    #[must_use]
    pub fn of_climate(key: &str) -> Band {
        match key {
            "tundra" | "highland" | "steppe" => Band::Cold,
            "desert" | "savanna" | "rainforest" => Band::Warm,
            _ => Band::Mild,
        }
    }
}

/// When a kind bites: at any hour, or only at night.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Hours {
    Any,
    Night,
}

/// In what weather a kind bites: any, or only in a storm.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Weather {
    Any,
    Storm,
}

/// One kind of fish.
#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct Fish {
    pub id: String,
    pub name: String,
    pub place: Place,
    pub band: Band,
    pub hours: Hours,
    pub weather: Weather,
    pub school: bool,
    pub rarity: String,
    pub fight: f64,
    pub rest: [f64; 2],
    pub speed: f64,
    /// Its size, centimetres, least and most of an ordinary catch.
    pub size: [f64; 2],
}

#[derive(Debug, Deserialize)]
struct Table {
    rarity: std::collections::BTreeMap<String, u32>,
    fish: Vec<Fish>,
}

fn table() -> &'static Table {
    static TABLE: OnceLock<Table> = OnceLock::new();
    TABLE.get_or_init(|| {
        serde_json::from_str(include_str!("../../../content/fishing/fish.json"))
            .unwrap_or_else(|error| panic!("content/fishing/fish.json: {error}"))
    })
}

/// Every kind, in order.
#[must_use]
pub fn fish() -> &'static [Fish] {
    &table().fish
}

/// A kind by its number, or none past the last.
#[must_use]
pub fn kind_of(number: usize) -> Option<&'static Fish> {
    fish().get(number)
}

/// A rarity's weight in the catch roll.
#[must_use]
pub fn weight_of(rarity: &str) -> u32 {
    table().rarity.get(rarity).copied().unwrap_or(0)
}

impl Fish {
    /// Whether it bites from `place`, on a shore of `band`, at night or not, in a storm or not, in a school or not.
    #[must_use]
    pub fn bites(&self, waters: &crate::catch::Waters) -> bool {
        let place = self.place == Place::Any || self.place == waters.place;
        let band = self.band == Band::Any || waters.place == Place::Deck || self.band == waters.band;
        let hours = self.hours == Hours::Any || waters.night;
        let weather = self.weather == Weather::Any || waters.storm;
        place && band && hours && weather && (!self.school || waters.school)
    }
}

#[cfg(test)]
#[path = "fish_tests.rs"]
mod tests;
