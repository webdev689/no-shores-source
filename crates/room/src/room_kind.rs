//! What kind of room this is, by what it gives a player: a developer's test room plays the test character, the Test
//! Ground hands out gear to try, and a home or a cabin keeps its players' characters as every other room does, though
//! it is open ground with no section, as the Test Ground is.

use crate::Room;

impl Room {
    /// Whether this is the Test Ground: a course's room on open ground with no section. A wreck laid over the sea has
    /// no section either, but it is a story level, played at the player's own levels; a home or a cabin is open ground
    /// with no section too, but it keeps its players' characters.
    pub(crate) fn is_test_ground(&self) -> bool {
        self.section.is_none() && self.floor == crate::Floor::Flat && !self.dwelling
    }

    /// Makes the open room a home's or a cabin's, before anyone joins it: its players keep their own characters, so
    /// it is no Test Ground, granting nothing and standing no foe a player asks for.
    pub fn make_dwelling(&mut self) {
        self.dwelling = true;
        self.takes_foe_asks = false;
    }

    /// The character a new player joins with: the test character in a test room, the Test Ground's kit there, and
    /// as anyone starts everywhere else.
    pub(crate) fn joining_character(&self) -> gear::Character {
        if self.test {
            self.on_test_story(gear::Character::max_test())
        } else if self.is_test_ground() {
            gear::Character::test_grounds()
        } else {
            gear::Character::starting()
        }
    }
}
