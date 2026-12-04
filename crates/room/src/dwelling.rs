//! A home's or a ship's cabin's room (`home-<house>-<id>`, `cabin-<owner>`): a flat floor its host walls in and
//! furnishes with blocks, whose host keeps its pieces and judges each batch by the decorating law. The room's part is
//! the character's own: what its owner holds to pay with (their Aurem and the furniture they own), and the batch, a
//! home bought or sold, settled on them all of it or none (`gear::furniture`).

use crate::{PlayerId, Room};

/// What a settling answers when the room holds no such player.
pub const NO_PLAYER: u8 = u8::MAX;

impl Room {
    /// A player's purse as JSON (`Character::purse_json`); none for a player the room does not hold.
    #[must_use]
    pub fn dwelling_purse(&self, player: PlayerId) -> Option<String> {
        self.players.get(&player).map(|found| found.character.purse_json())
    }

    /// Settles a dwelling's change, written as JSON, on a player (`Character::settle_words`): 0 when it is done,
    /// else why not, nothing then changed; `NO_PLAYER` for a player the room does not hold.
    pub fn settle_dwelling(&mut self, player: PlayerId, words: &[u8]) -> u8 {
        self.players.get_mut(&player).map_or(NO_PLAYER, |found| found.character.settle_words(words))
    }
}

#[cfg(test)]
#[path = "dwelling_tests.rs"]
mod tests;
