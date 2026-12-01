//! Furniture a character owns to decorate with: pieces of the catalogue (`content/decor/catalogue.json`) found, kept
//! on the character by their ids until placed in a home or a cabin, where one stands at no cost, and given back when
//! taken down. A find of furniture is one piece of the catalogue as fine as the find's rank or plainer. A space's
//! batch, a home bought or sold, settles on the character here, all of it or none: the Aurem it pays and gives back,
//! and the owned pieces it takes and gives, never past what may be held.

use crate::character::{AUREM_MOST, Character};
use crate::dice::{Dice, Purpose};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::OnceLock;

/// How many of one piece a character keeps at most.
pub const FURNITURE_MOST: u16 = 99;

/// A piece of the catalogue as the gear reads it: its id and how fine a find it is.
#[derive(Debug, Deserialize)]
pub struct Piece {
    pub id: String,
    pub rank: u8,
}

#[derive(Deserialize)]
struct Catalogue {
    pieces: Vec<Piece>,
}

/// The catalogue's pieces, in its order.
pub fn catalogue() -> &'static [Piece] {
    static PIECES: OnceLock<Vec<Piece>> = OnceLock::new();
    PIECES.get_or_init(|| {
        let text = include_str!("../../../content/decor/catalogue.json");
        serde_json::from_str::<Catalogue>(text).map(|read| read.pieces).unwrap_or_default()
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
}

/// A character's purse as a dwelling's host reads it: their Aurem and their furniture by catalogue id.
#[derive(Serialize)]
struct Purse<'a> {
    aurem: u32,
    furniture: &'a BTreeMap<String, u16>,
}

/// What a dwelling's host settles on a character, as JSON: Aurem paid and given back, owned pieces taken and given
/// back, and whether it undoes a change the accounts did not keep.
#[derive(Default, Deserialize)]
#[serde(default)]
struct Settling {
    pay: u32,
    back: u32,
    takes: BTreeMap<String, u16>,
    gives: BTreeMap<String, u16>,
    undo: bool,
}

/// What settling words answers for words that do not read.
pub const UNREAD: u8 = u8::MAX - 1;

impl Character {
    /// The character's purse as JSON (`Purse`).
    #[must_use]
    pub fn purse_json(&self) -> String {
        serde_json::to_string(&Purse { aurem: self.materials.aurem, furniture: &self.furniture }).unwrap_or_default()
    }

    /// Settles a change written as JSON (`Settling`, `settle_furnishing`): 0 when it is done, the refusal's number
    /// when it is not (nothing then changed), `UNREAD` for words that do not read. One that undoes a change gives back
    /// what the change took though more came in meanwhile, held up to the most as any gain is.
    pub fn settle_words(&mut self, words: &[u8]) -> u8 {
        let Ok(Settling { pay, mut back, takes, mut gives, undo }) = serde_json::from_slice(words) else {
            return UNREAD;
        };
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
