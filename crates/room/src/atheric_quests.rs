//! What a room tells the Atheric quests (`gear::atheric_bounty`): a player's blow blocked, a riposte or a counter
//! landed, a patrol node's foe brought down, a drop where something a quest wants falls, and a player standing in a
//! place while a thunderstorm stands over it. The hooks themselves stand where each thing happens.

use crate::judging::{EventKind, How};
use crate::{PlayerId, Room};
use combat::Verdict;
use combat::fighter::FighterId;
use combat::judge::{Blow, BlowKind};
use gear::Slot;
use gear::atheric_bounty::{At, StepKind, Toward, bounties};

/// How hard a thunderstorm must stand over a place for a step asking one (`sky::weather::storm_at`, 0 to 1): any storm
/// at all, which darkens the browser's sky and may throw lightning there. The Downs' temperate coast storms seldom.
pub const STORM_LEAST: f64 = 0.0;

impl Room {
    /// Counts toward a player's Atheric quests; their page is told when a count moved.
    pub(crate) fn toward_quests(&mut self, player: PlayerId, toward: Toward<'_>) {
        let Some(found) = self.players.get_mut(&player) else { return };
        if found.character.toward_bounties(toward) {
            found.gear_changed = true;
        }
    }

    /// Something a quest wants falls where a player is owed it: their finds rolled and their pieces given, at once.
    pub(crate) fn quest_drop(&mut self, player: PlayerId, at: At<'_>) {
        let (week, dice) = (gear::clock::week_of(self.minute), self.dice(player));
        let Some(found) = self.players.get_mut(&player) else { return };
        if !found.character.find_now(at, week, &dice).is_empty() {
            found.gear_changed = true;
        }
    }

    /// A foe a player shared the kill of: an Elite Dungeon's Boss gives its piece at the Elite tier.
    pub(crate) fn quest_kill(&mut self, player: PlayerId, foe: u8) {
        let elite = self.difficulty == gear::Difficulty::Elite;
        self.quest_drop(player, At::Boss { foe, elite });
    }

    /// The kind of the weapon a player's blow came from: a shot's the item it was loosed from, else the loadout's.
    fn blow_kind(&self, player: PlayerId, slot: Slot) -> Option<gear::Kind> {
        let character = &self.players.get(&player)?.character;
        let loosed = self.shot_loosed.filter(|_| slot == Slot::Ranged).and_then(|loosed| loosed.item);
        loosed.and_then(|id| character.item(id)).or_else(|| character.worn(slot)).map(|item| item.kind)
    }

    /// After a blow is settled: a player's block counts with their drawn weapon, and a player's blow landed on a foe
    /// counts as a counter, a riposte, or (its kill) a foe downed in the patrol node, with an aimed shot or not. A
    /// player who falls on a deck is kept as fallen there.
    pub(crate) fn quests_after(&mut self, blow: &Blow, how: How, defender: FighterId, verdict: &Verdict, dead: bool) {
        if dead && let Some(goals) = self.goals.as_mut().filter(|_| self.players.contains_key(&defender)) {
            goals.fallen.insert(defender);
        }
        if matches!(verdict, Verdict::Blocked { .. }) && self.players.contains_key(&defender) {
            let weapon = self.blow_kind(defender, self.striking(defender));
            self.toward_quests(defender, Toward::Blocked { weapon });
            return;
        }
        let landed = matches!(verdict, Verdict::Hit { .. } | Verdict::Blocked { .. } | Verdict::GuardBroken { .. });
        let player = blow.striker;
        if !landed || !self.players.contains_key(&player) || !self.foes.contains_key(&defender) {
            return;
        }
        let shot = matches!(blow.kind, BlowKind::Shot(_));
        let weapon = self.blow_kind(player, if shot { Slot::Ranged } else { self.striking(player) });
        match how {
            // One counter's swing is judged on every foe its arc meets: it counts once, on the first it lands on.
            How::Counter if self.first_landed(player, How::Counter) => self.toward_quests(player, Toward::Counter),
            How::Riposte => self.toward_quests(player, Toward::Riposted { weapon }),
            _ => {}
        }
        let aimed = shot && self.shot_loosed.is_some_and(|loosed| loosed.aimed);
        if dead && let Some(node) = self.quests.node.clone() {
            self.toward_quests(player, Toward::Downed { node: &node, weapon, aimed });
        }
        if dead && let Some(forest) = self.forest_hub().map(str::to_owned) {
            self.toward_quests(player, Toward::ForestDowned { forest: &forest, weapon, aimed });
        }
    }

    /// Whether the blow just told is the first of its kind the player landed this tick: a swing's later foes are not.
    fn first_landed(&self, player: PlayerId, how: How) -> bool {
        let landed = |kind| matches!(kind, EventKind::Hit | EventKind::Blocked | EventKind::GuardBroken);
        let told = self.events.iter().filter(|event| {
            event.tick == self.clock && event.striker == player && event.how == Some(how) && landed(event.kind)
        });
        told.count() <= 1
    }

    /// Each tick of a patrol node: a living player at a quest's storm step, standing in its place of this node while
    /// a thunderstorm stands over them, as the browser's sky draws it there (the land's climate, the world's clock),
    /// has it done; one fallen there strings nothing.
    pub(crate) fn keep_storm_steps(&mut self) {
        let Some(node) = self.quests.node.clone() else { return };
        let world_s = sky::clock::world_seconds(self.minute as f64 * 60_000.0);
        let mut done = Vec::new();
        for (id, found) in self.players.iter().filter(|(_, found)| !found.fighter.dead()) {
            for bounty in bounties() {
                let at = found.character.atheric_bounties.held.get(&bounty.id).map(|(step, _)| usize::from(*step));
                let Some(step) = at.and_then(|at| bounty.steps.get(at)) else { continue };
                let (Some(place), Some(climate)) = (step.place.as_deref(), step.climate.as_deref()) else { continue };
                if step.kind != StepKind::Storm || step.node.as_deref() != Some(node.as_str()) {
                    continue;
                }
                let [x, y] = [found.fighter.body.x, found.fighter.body.y];
                let inside = self.quests.places.iter().any(|each| each.name == place && each.holds([x, y], 0.0));
                let air = sky::air::Air::of_climate(climate, y);
                if inside && sky::weather::storm_at(&air, x, y, world_s) > STORM_LEAST {
                    done.push((*id, place));
                }
            }
        }
        for (player, place) in done {
            self.toward_quests(player, Toward::Storm { node: &node, place });
        }
    }
}

#[cfg(test)]
#[path = "atheric_quests_tests.rs"]
mod tests;
