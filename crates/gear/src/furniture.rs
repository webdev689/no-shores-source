//! Furniture a character owns to decorate with: the catalogue's ordinary pieces (`content/decor/catalogue.json`),
//! bought from the Cabinetmaker in Overlook, held on the character by their ids with how many, one taken when placed
//! in a home or a cabin and given back when taken down; and the unique pieces (`content/decor/unique.json`), each kept
//! once found, never a count, and placed as many times as its finder likes at no cost, given now and then by the
//! source the list names (`earn_unique`), each source's pieces in the list's order. A space's batch, a home bought or
//! sold, settles on the character here, all of it or none: the Aurem it pays and gives back, the held pieces it takes
//! and gives, and the unique pieces it places, never past what may be held.

use crate::asks::{Done, Here, Refusal};
use crate::character::{AUREM_MOST, Character};
use crate::dice::{Dice, Purpose};
use serde::{Deserialize, Serialize};
use std::collections::{BTreeMap, BTreeSet};
use std::sync::OnceLock;

/// How many of one piece a character keeps at most.
pub const FURNITURE_MOST: u16 = 99;

/// A piece of the catalogue as the gear reads it: its id, how fine a find it is, and its size at size 1 (across, deep
/// and high, metres).
#[derive(Debug, Deserialize)]
pub struct Piece {
    pub id: String,
    pub rank: u8,
    pub size: [f64; 3],
}

/// What a piece costs: Aurem a metre of its reach, never under the least nor over the most.
#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Price {
    per_metre: f64,
    least: u32,
    most: u32,
}

#[derive(Default, Deserialize)]
struct Catalogue {
    aurem: Price,
    pieces: Vec<Piece>,
}

fn read_catalogue() -> &'static Catalogue {
    static READ: OnceLock<Catalogue> = OnceLock::new();
    READ.get_or_init(|| serde_json::from_str(include_str!("../../../content/decor/catalogue.json")).unwrap_or_default())
}

/// The catalogue's pieces, in its order.
pub fn catalogue() -> &'static [Piece] {
    &read_catalogue().pieces
}

/// What a piece costs at the Cabinetmaker's, in Aurem: by how far it reaches from its middle, half its footprint's
/// diagonal (the page's `decorPrice`).
#[must_use]
pub fn furniture_price(piece: &Piece) -> u32 {
    let Price { per_metre, least, most } = read_catalogue().aurem;
    let reach = libm::hypot(piece.size[0], piece.size[1]) / 2.0;
    // A price is a few hundred Aurem at most, so the rounded metres fit.
    #[allow(clippy::cast_possible_truncation, clippy::cast_sign_loss)]
    let price = (reach * per_metre).round().max(0.0) as u32;
    price.clamp(least, most)
}

/// A unique piece as the gear reads it: its id, and the source that gives it (a key of the list's `sources`).
#[derive(Debug, Deserialize)]
pub struct Unique {
    pub id: String,
    pub source: String,
}

#[derive(Deserialize)]
struct Uniques {
    pieces: Vec<Unique>,
}

/// The unique pieces, in `content/decor/unique.json`'s order.
pub fn uniques() -> &'static [Unique] {
    static PIECES: OnceLock<Vec<Unique>> = OnceLock::new();
    PIECES.get_or_init(|| {
        let text = include_str!("../../../content/decor/unique.json");
        serde_json::from_str::<Uniques>(text).map(|read| read.pieces).unwrap_or_default()
    })
}

/// How likely each source is to give one of its unique pieces not yet found, Claude's calls (bible "Unique Furniture
/// as Claude Drafts It"): a faction's package, an Elite Dungeon's clear, a dungeon's clear at Abyss, a public event's
/// chest (the raid's among them), a Breach's last encounter's first clear in a week, and a foe of the Grey Tithe or
/// the Lattice felled in the world (a lesser foe's, then a Miniboss's or a Boss's, as the islands' emblems are). A
/// hidden vault's chest always gives one.
pub const PACKAGE_UNIQUE: f64 = 1.0 / 4.0;
pub const ELITE_UNIQUE: f64 = 1.0 / 8.0;
pub const ABYSS_UNIQUE: f64 = 1.0 / 4.0;
pub const EVENT_UNIQUE: f64 = 1.0 / 8.0;
pub const BREACH_UNIQUE: f64 = 1.0 / 3.0;
pub const WORLD_UNIQUE: (f64, f64) = (1.0 / 500.0, 1.0 / 50.0);

/// The sources' keys in `content/decor/unique.json`, and the roll each source rolls on (`Purpose::Furniture`, its
/// number added).
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum UniqueSource {
    /// A faction's package, by the faction's key.
    Faction(&'static str),
    Elite,
    Abyss,
    Public,
    Breach,
    World,
    HiddenVault,
    /// The sea strike on the Grey Tithe's flagship, whose chest always gives its piece.
    SeaStrike,
    /// The Angler, who trades her pieces for fish (`angler.rs`): never rolled.
    Angler,
}

impl UniqueSource {
    /// Its key in the list's `sources`.
    #[must_use]
    pub const fn key(self) -> &'static str {
        match self {
            UniqueSource::Faction(key) => key,
            UniqueSource::Elite => "elite",
            UniqueSource::Abyss => "abyss",
            UniqueSource::Public => "public",
            UniqueSource::Breach => "breach",
            UniqueSource::World => "world",
            UniqueSource::HiddenVault => "hidden-vault",
            UniqueSource::SeaStrike => "sea-strike",
            UniqueSource::Angler => "angler",
        }
    }

    /// Its roll's number past `Purpose::Furniture`, so no two sources share a roll.
    #[must_use]
    pub const fn nth(self) -> u32 {
        match self {
            UniqueSource::Faction(_) => 0,
            UniqueSource::Elite => 1,
            UniqueSource::Abyss => 2,
            UniqueSource::Public => 3,
            UniqueSource::Breach => 4,
            UniqueSource::World => 5,
            UniqueSource::HiddenVault => 6,
            UniqueSource::SeaStrike => 7,
            UniqueSource::Angler => 8,
        }
    }
}

/// Why a settling is refused, as the host reads its number.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Unsettled {
    /// Not enough Aurem to pay.
    Short = 1,
    /// What comes back would pass the most Aurem held.
    AuremFull = 2,
    /// An owned piece it takes is not held.
    NotOwned = 3,
    /// An owned piece it gives back would pass the most of it kept.
    OwnedFull = 4,
    /// A piece the catalogue does not hold.
    NoSuchPiece = 5,
    /// A unique piece placed that the character has not found.
    NotFound = 6,
}

/// A character's purse as a dwelling's host reads it: their Aurem, their furniture by catalogue id, and the unique
/// pieces they have found.
#[derive(Serialize)]
struct Purse<'a> {
    aurem: u32,
    furniture: &'a BTreeMap<String, u16>,
    uniques: &'a BTreeSet<String>,
}

/// What a dwelling's host settles on a character, as JSON: Aurem paid and given back, held pieces taken and given
/// back, the unique pieces placed, and whether it undoes a change the accounts did not keep.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Settling {
    pay: u32,
    back: u32,
    takes: BTreeMap<String, u16>,
    gives: BTreeMap<String, u16>,
    uses: Vec<String>,
    undo: bool,
}

/// What settling words answers for words that do not read.
pub const UNREAD: u8 = u8::MAX - 1;

impl Character {
    /// The character's purse as JSON (`Purse`).
    #[must_use]
    pub fn purse_json(&self) -> String {
        let purse = Purse { aurem: self.materials.aurem, furniture: &self.furniture, uniques: &self.uniques };
        serde_json::to_string(&purse).unwrap_or_default()
    }

    /// Settles a change written as JSON (`Settling`, `settle_furnishing`): 0 when it is done, the refusal's number
    /// when it is not (nothing then changed), `UNREAD` for words that do not read. A unique piece placed is refused
    /// unless found, and costs nothing. One that undoes a change gives back what the change took though more came in
    /// meanwhile, held up to the most as any gain is.
    pub fn settle_words(&mut self, words: &[u8]) -> u8 {
        let Ok(Settling { pay, mut back, takes, mut gives, uses, undo }) = serde_json::from_slice(words) else {
            return UNREAD;
        };
        if !uses.iter().all(|piece| self.uniques.contains(piece)) {
            return Unsettled::NotFound as u8;
        }
        if undo {
            let left = self.materials.aurem.saturating_sub(pay);
            back = back.min(AUREM_MOST.saturating_sub(left));
            for (piece, count) in &mut gives {
                let held = self.owned(piece).saturating_sub(takes.get(piece).copied().unwrap_or(0));
                *count = (*count).min(FURNITURE_MOST.saturating_sub(held));
            }
        }
        match self.settle_furnishing(pay, back, &takes, &gives) {
            Ok(()) => 0,
            Err(refused) => refused as u8,
        }
    }

    /// How many of a piece the character owns.
    #[must_use]
    pub fn owned(&self, piece: &str) -> u16 {
        self.furniture.get(piece).copied().unwrap_or(0)
    }

    /// Keeps a piece found, as long as fewer than the most of it are kept; whether it was kept.
    pub fn keep_furniture(&mut self, piece: &str) -> bool {
        if !catalogue().iter().any(|listed| listed.id == piece) || self.owned(piece) >= FURNITURE_MOST {
            return false;
        }
        *self.furniture.entry(piece.to_owned()).or_insert(0) += 1;
        true
    }

    /// Keeps a unique piece found (`content/decor/unique.json`): whether it was new, as the sources that give one ask.
    pub fn find_unique(&mut self, piece: &str) -> bool {
        uniques().iter().any(|unique| unique.id == piece) && self.uniques.insert(piece.to_owned())
    }

    /// Buys one of the catalogue's ordinary pieces by its place in it, at its price (`furniture_price`): at the
    /// Cabinetmaker's counter only, never past the most of a piece held.
    pub(crate) fn buy_furniture(&mut self, number: u16, here: Here) -> Result<Option<Done>, Refusal> {
        if !here.social {
            return Err(Refusal::NotHere);
        }
        let piece = catalogue().get(usize::from(number)).ok_or(Refusal::NoSuchItem)?;
        if self.owned(&piece.id) >= FURNITURE_MOST {
            return Err(Refusal::FurnitureFull);
        }
        let price = furniture_price(piece);
        if self.materials.aurem < price {
            return Err(Refusal::Short);
        }
        self.materials.aurem -= price;
        self.keep_furniture(&piece.id);
        Ok(None)
    }

    /// One of `source`'s unique pieces the character has not found, the first of them in the list's order, when the
    /// dice's roll for it falls under `chance`: the piece's id, found; none once all of its pieces are found.
    pub fn earn_unique(&mut self, source: UniqueSource, chance: f64, dice: &Dice) -> Option<&'static str> {
        let unfound = |unique: &&Unique| unique.source == source.key() && !self.uniques.contains(&unique.id);
        let next = uniques().iter().find(unfound)?;
        (dice.roll(Purpose::Furniture, source.nth()) < chance && self.find_unique(&next.id)).then_some(next.id.as_str())
    }

    /// Settles a space's change on the character, all of it or none: `pay` Aurem taken and `back` given, the owned
    /// pieces `takes` taken and `gives` given back.
    pub fn settle_furnishing(
        &mut self,
        pay: u32,
        back: u32,
        takes: &BTreeMap<String, u16>,
        gives: &BTreeMap<String, u16>,
    ) -> Result<(), Unsettled> {
        let listed = |piece: &String| catalogue().iter().any(|each| &each.id == piece);
        if !takes.keys().chain(gives.keys()).all(listed) {
            return Err(Unsettled::NoSuchPiece);
        }
        if self.materials.aurem < pay {
            return Err(Unsettled::Short);
        }
        if self.materials.aurem - pay + back > AUREM_MOST {
            return Err(Unsettled::AuremFull);
        }
        let after = |piece: &String| {
            let held = i32::from(self.owned(piece));
            held - i32::from(takes.get(piece).copied().unwrap_or(0)) + i32::from(gives.get(piece).copied().unwrap_or(0))
        };
        if takes.keys().any(|piece| after(piece) < 0) {
            return Err(Unsettled::NotOwned);
        }
        if gives.keys().any(|piece| after(piece) > i32::from(FURNITURE_MOST)) {
            return Err(Unsettled::OwnedFull);
        }
        let changed: Vec<(String, i32)> =
            takes.keys().chain(gives.keys()).map(|piece| (piece.clone(), after(piece))).collect();
        for (piece, count) in changed {
            if count == 0 {
                self.furniture.remove(&piece);
            } else {
                self.furniture.insert(piece, u16::try_from(count).unwrap_or(FURNITURE_MOST));
            }
        }
        self.materials.aurem = self.materials.aurem - pay + back;
        Ok(())
    }
}

#[cfg(test)]
#[path = "furniture_tests.rs"]
pub(crate) mod tests;
