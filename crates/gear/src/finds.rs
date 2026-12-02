//! What a chest found in a patrol or a dungeon holds, and what searching a container turns up, after Destiny 1's loot
//! chests, which held Glimmer, a planetary material and now and then an engram: Aurem, which grows with the level as a
//! kill's worth does; the island's resource; and a chance of a Vestige. A chest holds more than a search finds, a
//! dungeon's more than a patrol's, and a dungeon's vault's the most, but for the island's resource: a dungeon's finds
//! hold half what they held, so dungeons run again are no easy farm of it. All are raised by a harder voyage as a kill
//! is, and none pays XP.

use crate::character::{Character, Stuff, Vestige};
use crate::dice::{Dice, Purpose};
use crate::source::Source;
use crate::world::Difficulty;

/// What is opened: a chest standing in a patrol, a dungeon's chest or its vault's, or a container searched in a patrol
/// or in a dungeon.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Find {
    Chest,
    DungeonChest,
    VaultChest,
    HiddenChest,
    Search,
    DungeonSearch,
    /// A Grey Tithe storehouse's hoard, opened once its guards are cut down.
    Hoard,
    /// A chart's cache, dug up where it marks.
    Cache,
}

/// What a find holds: its Aurem at level 5, the island's resource (from the first count to the second, each as
/// likely) one time in `resource_chance`, and its chances of a Vestige and of an item as itself, coloured as a drop of
/// foes of `rank` is.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Holds {
    pub aurem: u32,
    pub resource: [u16; 2],
    pub resource_chance: f64,
    pub vestige: f64,
    pub item: f64,
    pub rank: u8,
}

/// A patrol's chest: about four Major kills' Aurem, a node's worth of the resource give or take one, and a Vestige one
/// time in four, coloured as a Major's (a Major's own is 16 in 100).
pub const CHEST: Holds = Holds { aurem: 30, resource: [2, 4], resource_chance: 1.0, vestige: 0.25, item: 0.0, rank: 2 };
/// A dungeon's chest: twice a patrol's Aurem, two of the resource give or take one, and a Vestige as often as an
/// Elite's kill leaves one, in an Elite's colours, so a chest found in a dungeon is never worth less than a kill met
/// there.
pub const DUNGEON_CHEST: Holds =
    Holds { aurem: 60, resource: [1, 3], resource_chance: 1.0, vestige: 0.40, item: 0.0, rank: 3 };
/// A dungeon's vault's chest: the best a dungeon holds off its way, two or three of the resource, a sure Vestige in a
/// Miniboss's colours and an item one time in four, still under a Boss's drop (a sure Vestige and a sure item in a
/// Boss's colours).
pub const VAULT_CHEST: Holds =
    Holds { aurem: 150, resource: [2, 3], resource_chance: 1.0, vestige: 1.0, item: 0.25, rank: 4 };
/// The hidden vault's chest, behind cracked walls: the best a dungeon holds, twice a vault's Aurem and its chance of an
/// item, its Vestige sure and coloured as a Boss's, a rank above a vault's, its resource one more each way; still
/// under a Boss's own drop, which gives a sure item.
pub const HIDDEN_CHEST: Holds =
    Holds { aurem: 300, resource: [3, 4], resource_chance: 1.0, vestige: 1.0, item: 0.5, rank: 5 };
/// A container searched: a Major kill's Aurem, one of the resource one time in two, and a Vestige one time in twenty,
/// coloured as a Minor's.
pub const SEARCH: Holds = Holds { aurem: 8, resource: [1, 1], resource_chance: 0.5, vestige: 0.05, item: 0.0, rank: 1 };
/// A container searched in a dungeon: a patrol's search, but one of the resource one time in four.
pub const DUNGEON_SEARCH: Holds = Holds { resource_chance: 0.25, ..SEARCH };
/// A storehouse's hoard, the tenth the Tithe took: a vault's Aurem and more of the island's resource than any chest,
/// but no Vestige; its ship materials, module and chart are the sea's (`ship::found`, `room::isle_spoils`).
pub const HOARD: Holds = Holds { aurem: 180, resource: [4, 6], resource_chance: 1.0, vestige: 0.0, item: 0.0, rank: 4 };
/// A chart's cache: a dungeon chest's Aurem and more, the resource, and a Vestige one time in three in an Elite's
/// colours; its ship materials and module are the sea's.
pub const CACHE: Holds =
    Holds { aurem: 120, resource: [2, 4], resource_chance: 1.0, vestige: 0.34, item: 0.0, rank: 3 };

impl Find {
    #[must_use]
    pub fn holds(self) -> Holds {
        match self {
            Find::Chest => CHEST,
            Find::DungeonChest => DUNGEON_CHEST,
            Find::VaultChest => VAULT_CHEST,
            Find::HiddenChest => HIDDEN_CHEST,
            Find::Search => SEARCH,
            Find::DungeonSearch => DUNGEON_SEARCH,
            Find::Hoard => HOARD,
            Find::Cache => CACHE,
        }
    }
}

/// What one find gave its player: its Aurem, how much of the resource was taken under the stock's most, and its
/// Vestige, returned to be thrown out before it as a kill's drops are.
#[derive(Clone, Debug, PartialEq)]
pub struct Found {
    pub aurem: u32,
    pub resource: u16,
    pub vestiges: Vec<Vestige>,
}

impl Character {
    /// Opens a chest or searches a container at `level`, on a voyage of `difficulty`, in a place of island
    /// `resource` (its place in the catalogue's list, if any), its Vestige from `source`.
    pub fn find(
        &mut self,
        find: Find,
        (level, difficulty): (u8, Difficulty),
        resource: Option<usize>,
        source: Source,
        dice: &Dice,
    ) -> Found {
        let holds = find.holds();
        let raised = libm::round(f64::from(crate::rewards::at_level(holds.aurem, level)) * difficulty.reward());
        let aurem = u32::try_from(raised as u64).unwrap_or(u32::MAX);
        self.materials.add_aurem(aurem);
        let [least, most] = holds.resource;
        let holds_resource = dice.roll(Purpose::Find, 0) < holds.resource_chance;
        let count = least + u16::try_from(dice.pick(Purpose::Find, 1, usize::from(most - least) + 1)).unwrap_or(0);
        let resource = match resource.filter(|_| holds_resource) {
            Some(resource) => self.materials.add(Stuff::Resource(resource), count),
            None => 0,
        };
        let chances = (holds.vestige * difficulty.reward(), holds.item * difficulty.reward());
        let vestiges = self.loot(chances, holds.rank, level, source, dice);
        Found { aurem, resource, vestiges }
    }
}

/// How often smashing a prop turns something up; and of those, the shares of a little Aurem, an Ammo box and a healing
/// drink, the rest a Vestige coloured as a Minor's. Its Aurem is a search's.
pub const SMASH_FINDS: f64 = 0.2;
pub const SMASH_AUREM: f64 = 0.55;
pub const SMASH_AMMO: f64 = 0.3;
pub const SMASH_DRINK: f64 = 0.1;

/// What smashing a prop turned up for its breaker: nothing, its Aurem (paid already), an Ammo box or a healing drink
/// to lay, or a Vestige to throw out.
#[derive(Clone, Debug, PartialEq)]
pub enum Smashed {
    Nothing,
    Aurem(u32),
    Ammo,
    Drink,
    Vestiges(Vec<Vestige>),
}

impl Character {
    /// Smashes a prop at `level`, on a voyage of `difficulty`: one time in five something, never more than a plain
    /// chest pays.
    pub fn smash(&mut self, (level, difficulty): (u8, Difficulty), source: Source, dice: &Dice) -> Smashed {
        if dice.roll(Purpose::Find, 10) >= SMASH_FINDS {
            return Smashed::Nothing;
        }
        let what = dice.roll(Purpose::Find, 11);
        if what < SMASH_AUREM {
            let raised = libm::round(f64::from(crate::rewards::at_level(SEARCH.aurem, level)) * difficulty.reward());
            let aurem = u32::try_from(raised as u64).unwrap_or(u32::MAX);
            self.materials.add_aurem(aurem);
            Smashed::Aurem(aurem)
        } else if what < SMASH_AUREM + SMASH_AMMO {
            Smashed::Ammo
        } else if what < SMASH_AUREM + SMASH_AMMO + SMASH_DRINK {
            Smashed::Drink
        } else {
            Smashed::Vestiges(self.loot((1.0, 0.0), SEARCH.rank, level, source, dice))
        }
    }
}

#[cfg(test)]
#[path = "finds_tests.rs"]
mod finds_tests;
