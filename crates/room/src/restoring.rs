//! A player's kept character given to the room: whether the room's gate shuts to it, with what the player already
//! holds here carried forward, and the character restored, trimming their fight by it.

use crate::{PlayerId, Room};

impl Room {
    /// Why the room's gate shuts to a character (`gear::gate`), or none when it may enter.
    #[must_use]
    pub fn shut(&self, character: &gear::Character) -> Option<gear::gate::Shut> {
        // A test room lets its tester in wherever it leads: Hard without Normal, any playlist's band.
        if self.test {
            return None;
        }
        self.place.and_then(|place| gear::gate::shut(character, place, self.difficulty))
    }

    /// Why the room's gate shuts to a player's kept character as it would be given them: with the story they already
    /// hold in the room carried forward, since the page may tell the room before the accounts answer.
    #[must_use]
    pub fn shut_to(&self, player: PlayerId, character: &gear::Character) -> Option<gear::gate::Shut> {
        self.shut(&self.carried_forward(player, character.clone()))
    }

    /// A kept character with the story and lore its player already holds in the room carried forward, never put back.
    fn carried_forward(&self, player: PlayerId, mut character: gear::Character) -> gear::Character {
        if let Some(found) = self.players.get(&player) {
            character.carry_forward(&found.character);
        }
        character
    }

    /// No character is kept for a player (they play unkept, or their account gave none back): the one the room holds is
    /// their own from now on, so their page shows its word.
    pub fn none_kept(&mut self, player: PlayerId) {
        if let Some(found) = self.players.get_mut(&player) {
            (found.gear_changed, found.claimed) = (true, true);
        }
    }

    /// Gives a player the character kept for them, trimming their fight by it and sending them their gear, its quest
    /// log told they arrived here; false if they are not in the room, the text is not a character, or the room's gate
    /// shuts to it (`shut_to`).
    pub fn restore_character(&mut self, player: PlayerId, text: &str) -> bool {
        let Some(character) = gear::Character::from_json(text) else { return false };
        let character = self.carried_forward(player, character);
        if self.shut(&character).is_some() {
            return false;
        }
        let Some(found) = self.players.get_mut(&player) else { return false };
        found.left_at = character.last.clone();
        // Marked as restored, before its arrival here is handled: a dive the join ends shows as moved.
        found.judged = crate::judged::mark(&character);
        found.character = character;
        (found.gear_changed, found.claimed) = (true, true);
        self.arrived(player);
        self.retrim(player);
        if let Some(found) = self.players.get_mut(&player) {
            found.fighter = found.armed(found.fighter);
        }
        self.given_back(player);
        true
    }
}
