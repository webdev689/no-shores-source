//! What a hub town's forest gives beyond its own pay: a barren block's waves beaten count for every player in it
//! toward the triumphs, the Atheric quests' steps, the forest's dye and the day's Essence (`gear::forest_rewards`); a
//! cache opened there, a questline's or a block's dungeon's, is where an Atheric quest's find or piece may drop; a
//! thunderstorm over the forest, as the page draws its sky at its hub town's region (`forestGame.ts` `air`), strings
//! a quest's storm step of that forest; and a ruined village's chapel holds Widow's Walk's chest, the hidden
//! mission's crossbow, for a character of its level who has not had it.

use crate::forest_room::Forest;
use crate::{PlayerId, Room};
use gear::atheric_bounty::{At, StepKind, Toward, bounties};
use movement::Terrain;
use wilds::Tract;

/// The number the chapel's chest is found by, past the questline's (`forest_dead::CACHE_NUMBER`).
pub const CHAPEL_NUMBER: u32 = 102;
/// The hidden mission whose Atheric the chapel's chest gives.
pub const CHAPEL_QUEST: &str = "widows_walk";
/// The forest whose villages' chapels hold the chest, by its hub town's node id; and the module of a village's
/// chapel, whose middle the chest stands at.
pub const CHAPEL_FOREST: &str = "underbough";
const CHAPEL_MODULE: &str = "wilds.chapel";

/// Where a block's chapel's chest stands: its chapel's middle, in a block that has one.
#[must_use]
pub fn chapel_of(tract: &Tract) -> Option<[f64; 2]> {
    let module = isle::catalog::catalog().number(CHAPEL_MODULE)?;
    tract.placements.iter().find(|placed| placed.module == module).map(|placed| [placed.at[0], placed.at[1]])
}

impl Room {
    /// The waves of the block beaten: each player in it counts them, at the block's depth and the tier its dungeon
    /// would stand at there, and finds what a quest wants of them.
    pub(crate) fn beat_forest_waves(&mut self) {
        let Some(block) = self.forest_block() else { return };
        let (hub, depth) = (block.hub.clone(), block.depth);
        let (tier, day) = (crate::forest_dungeon::dungeon_tier(depth), self.day());
        let players: Vec<PlayerId> = self.players.keys().copied().collect();
        for player in players {
            let dice = self.dice(player);
            let Some(found) = self.players.get_mut(&player) else { continue };
            found.character.beat_waves((&hub, depth), (tier, day), &dice);
            found.gear_changed = true;
            self.quest_drop(player, At::Waves { forest: &hub, depth });
        }
    }

    /// A cache opened in the forest by a player, a questline's or a block's dungeon's, as a quest's drop.
    pub(crate) fn forest_cache_drop(&mut self, player: PlayerId, questline: bool) {
        let (forest, depth) = match self.forest.as_ref() {
            Some(Forest::Block(block)) => (block.hub.clone(), block.depth),
            Some(Forest::Dungeon { hub, depth, .. }) => (hub.clone(), *depth),
            _ => return,
        };
        self.quest_drop(player, At::ForestCache { forest: &forest, depth, questline });
    }

    /// Each tick of a forest's block: a living player at a quest's storm step of this forest has it done while a
    /// thunderstorm stands over them, as the page draws the sky there (its hub town's region's).
    pub(crate) fn keep_forest_storms(&mut self) {
        let Some(hub) = self.forest_block().map(|block| block.hub.clone()) else { return };
        let Some(region) = world::regions::of_node(&hub) else { return };
        let world_s = sky::clock::world_seconds(self.minute as f64 * 60_000.0);
        let mut done = Vec::new();
        for (id, found) in self.players.iter().filter(|(_, found)| !found.fighter.dead()) {
            for bounty in bounties() {
                let at = found.character.atheric_bounties.held.get(&bounty.id).map(|(step, _)| usize::from(*step));
                let Some(step) = at.and_then(|at| bounty.steps.get(at)) else { continue };
                let Some(climate) = step.climate.as_deref() else { continue };
                if step.kind != StepKind::Storm || step.forest.as_deref() != Some(hub.as_str()) {
                    continue;
                }
                let [x, y] = [found.fighter.body.x + region.centre[0], found.fighter.body.y + region.centre[1]];
                let air = sky::air::Air::of_climate(climate, y);
                if sky::weather::storm_at(&air, x, y, world_s) > crate::quests::atheric::STORM_LEAST {
                    done.push(*id);
                }
            }
        }
        for player in done {
            self.toward_quests(player, Toward::ForestStorm { forest: &hub });
        }
    }

    /// Stands a village's chapel's chest among the block's finds, at its chapel's middle; none in a block with no
    /// chapel, nor in another hub town's forest.
    pub(crate) fn lay_chapel_chest(&mut self, tract: &Tract, hub: &str) {
        let Some([x, y]) = chapel_of(tract).filter(|_| hub == CHAPEL_FOREST) else { return };
        self.finds.places.push([x, y, self.floor.height_at(x, y), 0.0]);
        let place = self.finds.places.len() - 1;
        self.finds.groups.push(place);
        let chest = crate::finds::Chest { place, number: CHAPEL_NUMBER, vault: false, hidden: false };
        self.finds.chests.push(chest);
        self.finds.count = self.finds.chests.len();
    }

    /// Whether a player's character may open the chapel's chest: of the hidden mission's level, and not had it.
    pub(crate) fn chapel_open_to(&self, player: PlayerId) -> bool {
        let level = bounties().iter().find(|bounty| bounty.id == CHAPEL_QUEST).map_or(u8::MAX, |bounty| bounty.level);
        self.players.get(&player).is_some_and(|found| {
            let character = &found.character;
            character.level() >= level && !character.atheric_bounties.finished.contains(CHAPEL_QUEST)
        })
    }

    /// Opens the chapel's chest for a player: kept as opened, and its crossbow given as the hidden mission's one call
    /// gives it (`gear::Character::finish_quest`), to a character it is open to.
    pub(crate) fn open_chapel_chest(&mut self, player: PlayerId) {
        let open = self.chapel_open_to(player);
        let Some(found) = self.players.get_mut(&player) else { return };
        self.finds.by_player.entry(player).or_default().push(CHAPEL_NUMBER);
        self.finds.last_paid.insert(player, CHAPEL_NUMBER);
        if let Some(owner) = &found.owner {
            self.finds.opened.entry(owner.clone()).or_default().push(CHAPEL_NUMBER);
        }
        if open && found.character.finish_quest(CHAPEL_QUEST) {
            found.gear_changed = true;
        }
    }
}

#[cfg(test)]
#[path = "forest_rewards_tests.rs"]
mod forest_rewards_tests;
