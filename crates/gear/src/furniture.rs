//! Furniture a character owns to decorate with: the catalogue's ordinary pieces (`content/decor/catalogue.json`),
//! bought from the Cabinetmaker in Overlook or found, held on the character by their ids with how many, one taken when
//! placed in a home or a cabin and given back when taken down; and the unique pieces (`content/decor/unique.json`),
//! each kept once found, never a count, and placed as many times as its finder likes at no cost. A find of furniture
//! is one piece of the catalogue as fine as the find's rank or plainer. A space's batch, a home bought or sold, settles
//! on the character here, all of it or none: the Aurem it pays and gives back, the held pieces it takes and gives, and
//! the unique pieces it places, never past what may be held.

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

/// A unique piece as the gear reads it: its id.
#[derive(Debug, Deserialize)]
pub struct Unique {
    pub id: String,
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

/// What a find of furniture of `rank` gives (0 plain, 1 fine, 2 grand): one piece of the catalogue as fine or
/// plainer, each as likely; none for a catalogue with none so plain.
#[must_use]
pub fn furniture_find(rank: u8, dice: &Dice) -> Option<&'static str> {
    let findable: Vec<&Piece> = catalogue().iter().filter(|piece| piece.rank <= rank).collect();
    if findable.is_empty() {
        return None;
    }
    findable.get(dice.pick(Purpose::Furniture, 0, findable.len())).map(|piece| piece.id.as_str())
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

    /// A find of furniture of `rank` (`furniture_find`) given to the character, kept as owned: the piece found, or none
    /// when nothing was found or they keep the most of it already. No chest calls this yet: furniture drops join as
    /// their own change.
    pub fn find_furniture(&mut self, rank: u8, dice: &Dice) -> Option<&'static str> {
        let found = furniture_find(rank, dice)?;
        self.keep_furniture(found).then_some(found)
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
mod tests;
