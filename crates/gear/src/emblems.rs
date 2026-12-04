//! Emblems, after Destiny's: a square sign and the nameplate it heads, shown beside a player's name wherever others see
//! it. A player keeps every emblem they have earned or bought, as Destiny's kiosks kept them, and wears one. Each comes
//! from one place (`EmblemSource`): the start, the Founder's while it is open, a level of the character or the ship, a
//! rare drop on an island, from an Elite or Abyss playlist run or from a faction's package, a Breach's first clear at a
//! tier, or the Tailor, who sells all of his each day for Aurem. Their art is the page's; here are what they are and
//! how they are had.

use crate::asks::{Done, Here, Refusal};
use crate::character::Character;
use crate::dice::{Dice, Purpose};
use crate::rarity::Rarity;
use serde::Deserialize;
use std::sync::OnceLock;

/// How many emblems the Tailor shows a day.
pub const SOLD_A_DAY: usize = 6;

/// Where a cosmetic or a ship's piece comes from (`cosmetics.rs`, `ship::fleet`).
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Source {
    Start,
    Sold {
        aurem: u32,
        level: u8,
    },
    /// A rank reached with a faction, by its number.
    Faction {
        faction: u8,
        rank: u32,
    },
    /// Won in a Breach by chance at its last encounter (`crate::breach`): at a tier, by its key, or at either.
    Breach {
        #[serde(default)]
        tier: Option<String>,
    },
    /// Found as a dungeon's run is finished: now and then from any dungeon's (`cosmetics::DUNGEON_CHANCE`), or very
    /// rarely from an Elite or an Abyss Dungeon's, by its tier's name (`cosmetics::ELITE_CHANCE`).
    Dungeon {
        #[serde(default)]
        tier: Option<String>,
    },
    /// Found very rarely as a public event is won in a zone, by its node's id (`cosmetics::EVENT_CHANCE`).
    Event {
        zone: String,
    },
    /// Found very rarely on a foe felled in a zone, by its node's id (`cosmetics::FELLED_CHANCE`).
    Felled {
        zone: String,
    },
    /// Found very rarely as a barren block's waves are beaten in a hub town's forest, by the hub town's node id
    /// (`cosmetics::EVENT_CHANCE`).
    Waves {
        forest: String,
    },
    /// Found very rarely on a foe felled in a hub town's forest, a block's or its dungeon's, by the hub town's node id
    /// (`cosmetics::FELLED_CHANCE`).
    ForestFelled {
        forest: String,
    },
    /// Found very rarely in a faction's package, by its number (`cosmetics::PACKAGE_CHANCE`).
    Package {
        faction: u8,
    },
    /// Traded for fish by the Angler at her counter (`angler.rs`).
    Angler,
}

/// Where an emblem comes from.
#[derive(Clone, Debug, PartialEq, Eq, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum EmblemSource {
    Start,
    /// Kept by every character while `open`; those who have it keep it once it closes.
    Founder {
        open: bool,
    },
    /// The character's level reached.
    Level {
        level: u8,
    },
    /// The ship's level reached (`Character::ship_level`).
    ShipLevel {
        level: u8,
    },
    /// A rare drop for a foe felled on an island, by its continent's id (`ISLAND_CHANCE`).
    Island {
        island: String,
    },
    /// A Breach's first clear at a tier, by their keys.
    Breach {
        breach: String,
        tier: String,
    },
    /// A rare drop for an Elite Dungeon playlist run finished at a tier, by its name (`PLAYLIST_CHANCE`).
    Playlist {
        tier: String,
    },
    /// A rare drop from a faction's package, by its number (`PACKAGE_CHANCE`).
    Faction {
        faction: u8,
    },
    Sold {
        aurem: u32,
        level: u8,
    },
    /// Traded for fish by the Angler at her counter (`angler.rs`).
    Angler,
}

/// An island's emblem's chance for each foe felled there, and for a Miniboss or a Boss.
pub const ISLAND_CHANCE: (f64, f64) = (1.0 / 500.0, 1.0 / 50.0);
/// A playlist's emblem's chance for each run finished at its tier.
pub const PLAYLIST_CHANCE: f64 = 1.0 / 8.0;
/// A faction's emblem's chance for each of its packages collected.
pub const PACKAGE_CHANCE: f64 = 1.0 / 10.0;

/// An emblem as the catalogue holds it.
#[derive(Clone, Debug, Deserialize)]
pub struct EmblemDef {
    pub id: String,
    pub name: String,
    pub rarity: Rarity,
    pub source: EmblemSource,
}

#[derive(Deserialize)]
struct EmblemsFile {
    emblems: Vec<EmblemDef>,
}

/// Every emblem, in `content/gear/emblems.json`'s order, which the wire numbers them by.
///
/// # Panics
/// Never for the file in the repository: its test reads it.
#[must_use]
pub fn emblems() -> &'static [EmblemDef] {
    static EMBLEMS: OnceLock<Vec<EmblemDef>> = OnceLock::new();
    EMBLEMS.get_or_init(|| {
        let file: EmblemsFile = serde_json::from_str(include_str!("../../../content/gear/emblems.json"))
            .expect("content/gear/emblems.json reads: its test says so");
        file.emblems
    })
}

/// An emblem's number, from its id.
#[must_use]
pub fn number_of(id: &str) -> Option<u16> {
    emblems().iter().position(|emblem| emblem.id == id).and_then(|at| u16::try_from(at).ok())
}

/// Whether an emblem from `source` is due a character at `level` with a ship at `ship_level`: the starting one, the
/// Founder's while it is open, and a level's once it is reached.
pub(crate) fn due_now(source: &EmblemSource, level: u8, ship_level: u8) -> bool {
    match *source {
        EmblemSource::Start | EmblemSource::Founder { open: true } => true,
        EmblemSource::Level { level: wanted } => level >= wanted,
        EmblemSource::ShipLevel { level: wanted } => ship_level >= wanted,
        _ => false,
    }
}

/// The emblem every player starts with and wears.
#[must_use]
pub fn starting() -> String {
    emblems()
        .iter()
        .find(|emblem| emblem.source == EmblemSource::Start)
        .map(|emblem| emblem.id.clone())
        .unwrap_or_default()
}

/// The emblems the Tailor sells on a day, by number: `SOLD_A_DAY` of those sold (all of them), the same for everyone
/// that day.
#[must_use]
pub fn sold_on(day: u64) -> Vec<u16> {
    let mut sold: Vec<u16> = (0..emblems().len())
        .filter(|&at| matches!(emblems()[at].source, EmblemSource::Sold { .. }))
        .filter_map(|at| u16::try_from(at).ok())
        .collect();
    // Each day shuffles the list by its own dice and shows its first few.
    let dice = Dice { seed: day, tick: 0, player: 0 };
    for at in (1..sold.len()).rev() {
        let nth = u32::try_from(at).unwrap_or_default();
        sold.swap(at, dice.pick(Purpose::Emblem, nth, at + 1));
    }
    sold.truncate(SOLD_A_DAY);
    sold.sort_unstable();
    sold
}

impl Character {
    /// Whether the player keeps an emblem.
    #[must_use]
    pub fn keeps_emblem(&self, id: &str) -> bool {
        self.emblems.iter().any(|kept| kept == id)
    }

    /// Keeps an emblem, once; answers whether it is new.
    pub fn keep_emblem(&mut self, id: &str) -> bool {
        if self.keeps_emblem(id) || number_of(id).is_none() {
            return false;
        }
        self.emblems.push(id.to_owned());
        self.emblems.sort_unstable();
        true
    }

    /// Keeps the first emblem `wanted` names that the player does not keep yet, when `roll` falls under `chance`:
    /// the emblem kept, if one was.
    pub fn keep_by_chance(&mut self, wanted: impl Fn(&EmblemSource) -> bool, chance: f64, roll: f64) -> Option<String> {
        let id = emblems().iter().find(|emblem| wanted(&emblem.source) && !self.keeps_emblem(&emblem.id))?.id.clone();
        (roll < chance && self.keep_emblem(&id)).then_some(id)
    }

    /// An island's emblem's chance for a foe of `rank` (1 Minor to 5 Boss) felled on `island`, rolled on `dice`.
    pub fn felled_on(&mut self, island: &str, rank: u8, dice: &Dice) -> Option<String> {
        let chance = if rank >= 4 { ISLAND_CHANCE.1 } else { ISLAND_CHANCE.0 };
        let on = |source: &EmblemSource| matches!(source, EmblemSource::Island { island: of } if of == island);
        self.keep_by_chance(on, chance, dice.roll(Purpose::EmblemDrop, 0))
    }

    /// A playlist's emblem's chance for a run finished at `tier` (a difficulty's name), rolled on `dice`.
    pub fn playlist_finished(&mut self, tier: &str, dice: &Dice) -> Option<String> {
        let of = |source: &EmblemSource| matches!(source, EmblemSource::Playlist { tier: at } if at == tier);
        self.keep_by_chance(of, PLAYLIST_CHANCE, dice.roll(Purpose::EmblemDrop, 1))
    }

    /// Keeps every emblem due now and lets go of any the file no longer holds: the starting one, the Founder's while
    /// it is open, and each level of the character and the ship reached; one worn that is gone gives way to the
    /// starting one. Then the cosmetics, ship, gifts, lore, Compendium record and titles due with them.
    pub fn earn_due(&mut self) {
        self.earn_due_by(emblems());
    }

    /// `earn_due` by the emblems of `defs`, the catalogue as the file has it.
    pub(crate) fn earn_due_by(&mut self, defs: &[EmblemDef]) {
        self.emblems.retain(|id| number_of(id).is_some());
        let (level, ship_level) = (self.level(), self.ship_level());
        let due: Vec<String> = defs
            .iter()
            .filter(|emblem| due_now(&emblem.source, level, ship_level))
            .map(|emblem| emblem.id.clone())
            .collect();
        for id in due {
            self.keep_emblem(&id);
        }
        self.keep_breach_emblems_won();
        if !self.keeps_emblem(&self.emblem) {
            self.emblem = starting();
        }
        self.earn_cosmetics_due();
        self.give_rank_vestiges_due();
        self.give_ship_due();
        self.give_gifts_due();
        self.find_lore_due(crate::lore::lore());
        self.collect_due();
        self.count_kept();
    }

    /// Wears an emblem the player keeps.
    pub(crate) fn wear_emblem(&mut self, number: u16) -> Result<Option<Done>, Refusal> {
        let emblem = emblems().get(usize::from(number)).ok_or(Refusal::NoSuchEmblem)?;
        if !self.keeps_emblem(&emblem.id) {
            return Err(Refusal::NotKept);
        }
        self.emblem.clone_from(&emblem.id);
        Ok(None)
    }

    /// Buys an emblem the Tailor sells today, at its price in Aurem, from the level it is sold at.
    pub(crate) fn buy_emblem(&mut self, number: u16, here: Here) -> Result<Option<Done>, Refusal> {
        if !here.social {
            return Err(Refusal::NotHere);
        }
        let emblem = emblems().get(usize::from(number)).ok_or(Refusal::NoSuchEmblem)?;
        let EmblemSource::Sold { aurem, level } = emblem.source else { return Err(Refusal::NotSold) };
        if !sold_on(here.day).contains(&number) {
            return Err(Refusal::NotSold);
        }
        if self.keeps_emblem(&emblem.id) {
            return Err(Refusal::Kept);
        }
        if self.level() < level {
            return Err(Refusal::TooLow);
        }
        if self.materials.aurem < aurem {
            return Err(Refusal::Short);
        }
        self.materials.aurem -= aurem;
        self.keep_emblem(&emblem.id);
        Ok(None)
    }
}
