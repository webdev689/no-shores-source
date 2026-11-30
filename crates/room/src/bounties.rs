//! What a room counts toward the bounties (`gear::objectives`), the day's and a member's guild's week's
//! (`guild_room.rs`): each foe felled for each player who shares its kill, each resource node gathered, and each
//! dungeon cleared for each player the room keeps as its cache opens, on the island the room stands on.

use crate::{PlayerId, Room};
use gear::objectives::Feat;

impl Room {
    /// Sets the island it stands on from its node's continent; none for a continent with no island.
    pub fn set_island(&mut self, continent: &str) {
        self.island = gear::world::ISLANDS.iter().map(|(id, ..)| *id).find(|id| *id == continent);
    }

    /// Counts a feat toward a player's bounties, sending their gear again when a count moved.
    pub(crate) fn saw(&mut self, player: PlayerId, feat: &Feat<'_>) {
        let day = self.day();
        let Some(found) = self.players.get_mut(&player) else { return };
        if found.character.saw(feat, day) {
            found.gear_changed = true;
        }
        self.guild_saw(player, feat);
        self.patrol_saw(player, feat);
    }

    /// Whether a feat would count toward anything `saw` counts it toward: a bounty, a guild bounty or a patrol task.
    pub(crate) fn wants(&self, player: PlayerId, feat: &Feat<'_>) -> bool {
        let Some(found) = self.players.get(&player) else { return false };
        let present: Vec<PlayerId> = self.players.keys().copied().collect();
        let patrol = found.patrol.task.and_then(|(task, _)| crate::patrol_tasks::TASKS.get(usize::from(task)));
        found.character.wants(feat, self.day())
            || self.guilds.wants(player, &found.character, self.guild_week(), feat, &present)
            || patrol.is_some_and(|(objective, _)| objective.counts(feat))
    }
}

#[cfg(test)]
#[path = "bounties_tests.rs"]
pub(crate) mod bounties_tests;
