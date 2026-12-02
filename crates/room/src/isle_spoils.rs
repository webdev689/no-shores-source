//! What an island keeps for a raider: a Grey Tithe storehouse's hoard, opened with E once every guard of the
//! storehouse is cut down, once for each character for each storehouse (kept by its seed among the hoards it opened);
//! and a chart's cache, dug with E held at the mound the chart marks, which spends the chart whatever it turns up.
//! Each pays at the island's water's middle level raised by the room's seas, as its wrecks do.

use crate::asks::{GATHER_GRACE_TICKS, GATHER_STIR_M, MOUNTED, OUT_OF_REACH, answer_code};
use crate::find_holds::Opening;
use crate::isle_charts::{HOARD_CHART, find_chart};
use crate::{PlayerId, Room, Standing};
use gear::Refusal;
use gear::charts::Truth;
use gear::finds::Find;
use gear::ship::found::{Source, salvage};
use movement::Terrain;

/// How near the hoard's middle a body opens it, metres: as a chest is.
pub const HOARD_REACH: f64 = 2.5;
/// The hoard's mark among the wrecks a player is told they scavenged on a storehouse (`Room::scavenged`), once opened:
/// no island has so many wrecks. Its own record is the character's (`gear::charts`, `open_hoard`).
pub const HOARD: u8 = u8::MAX;
/// How near the mound a body digs, metres, and how long E is held, ticks (three seconds).
pub const DIG_REACH: f64 = 2.0;
pub const DIG_TICKS: u64 = 180;

impl Room {
    /// Whether a player stands alive on the island, and where landings are checked, landed.
    fn ashore(&self, player: PlayerId) -> bool {
        let (Some(fighter), Some(found), Some(isle)) = (self.fighter(player), self.players.get(&player), &self.isle)
        else {
            return false;
        };
        let dead = fighter.dead() || matches!(found.standing, Standing::Dead { .. });
        let landed =
            isle.landed.as_ref().is_none_or(|landed| found.owner.as_ref().is_some_and(|it| landed.contains_key(it)));
        !dead && landed
    }

    /// The island's water's middle level, raised by the room's seas.
    fn spoils_level(&self) -> u8 {
        let levels = self.isle.as_ref().and_then(|isle| isle.levels);
        self.difficulty.raise(levels.map_or(1, |(low, high)| low + high.saturating_sub(low) / 2))
    }

    /// A player opens a storehouse's hoard, E: within reach of it, every guard of the storehouse down, and not opened
    /// by their character before. It pays Aurem and the island's resource, ship materials and now and then a module,
    /// and one time in three a chart. Answers 0, or why not.
    pub(crate) fn open_hoard(&mut self, player: PlayerId) -> u8 {
        let (Some(fighter), Some(isle)) = (self.fighter(player).copied(), self.isle.as_ref()) else {
            return OUT_OF_REACH;
        };
        let (Some([x, y]), seed) = (isle.hoard, isle.seed) else { return OUT_OF_REACH };
        let foot = [x, y, self.floor.height_at(x, y)];
        let far = libm::hypot(fighter.body.x - x, fighter.body.y - y) > HOARD_REACH
            || !self.within_reach_solid(&fighter.body, foot);
        if far || !self.ashore(player) {
            return OUT_OF_REACH;
        }
        let opened = self.players.get(&player).is_some_and(|found| found.character.opened_hoard(seed));
        if opened {
            return answer_code(Err(Refusal::HoardOpened));
        }
        if !self.garrison.iter().all(|post| post.cleared_at.is_some()) {
            return answer_code(Err(Refusal::HoardGuarded));
        }
        let (level, difficulty, resource, source) =
            (self.spoils_level(), self.difficulty, self.resource_here(), self.source);
        let dice = self.dice(player);
        let Some(found) = self.players.get_mut(&player) else { return OUT_OF_REACH };
        let character = &mut found.character;
        character.open_hoard(seed);
        character.find(Find::Hoard, (level, difficulty), resource, source, &dice);
        character.take_salvage(salvage(Source::Hoard, level, difficulty.reward(), &dice));
        find_chart(character, &dice, HOARD_CHART);
        found.gear_changed = true;
        0
    }

    /// Why a player may not dig at the island's cache now, as its answer's code: down, not landed, holding no chart of
    /// this island, out of the mound's reach, or on horseback.
    fn dig_refused(&self, player: PlayerId) -> Option<u8> {
        let (Some(fighter), Some(found), Some(isle)) = (self.fighter(player), self.players.get(&player), &self.isle)
        else {
            return Some(OUT_OF_REACH);
        };
        if !self.ashore(player) {
            return Some(OUT_OF_REACH);
        }
        if found.character.chart_of(isle.seed).is_none() {
            return Some(answer_code(Err(Refusal::NoChart)));
        }
        let [x, y] = isle.cache;
        let foot = [x, y, self.floor.height_at(x, y)];
        if libm::hypot(fighter.body.x - x, fighter.body.y - y) > DIG_REACH || !self.within_reach(&fighter.body, foot) {
            return Some(OUT_OF_REACH);
        }
        found.mounted.then_some(MOUNTED)
    }

    /// Begins to dig at the cache a chart of this island marks, E held: 0, or why not.
    pub(crate) fn dig(&mut self, player: PlayerId) -> u8 {
        if let Some(refused) = self.dig_refused(player) {
            return refused;
        }
        let (Some(fighter), Some(isle)) = (self.fighter(player).copied(), self.isle.as_mut()) else {
            return OUT_OF_REACH;
        };
        let (since, at, health) = (self.clock, [fighter.body.x, fighter.body.y], fighter.health);
        isle.digging.insert(player, Opening { number: 0, since, at, health, let_go: false });
        0
    }

    /// E let go of: a dig under way stops, unless within its last `GATHER_GRACE_TICKS`.
    pub(crate) fn let_go_dig(&mut self, player: PlayerId) {
        if let Some(digging) = self.isle.as_mut().and_then(|isle| isle.digging.get_mut(&player)) {
            digging.let_go = true;
        }
    }

    /// Keeps each dig under way for a tick, as a gather is kept: stirring, a hurt or a refusal stops it, and one held
    /// `DIG_TICKS` digs the cache up.
    pub(crate) fn keep_digging(&mut self) {
        let Some(isle) = self.isle.as_ref() else { return };
        let under_way: Vec<(PlayerId, Opening)> = isle.digging.iter().map(|(&id, &dig)| (id, dig)).collect();
        for (player, digging) in under_way {
            let Some(fighter) = self.fighter(player).copied() else { continue };
            let stirred = libm::hypot(fighter.body.x - digging.at[0], fighter.body.y - digging.at[1]);
            let broken = self.dig_refused(player).is_some() || fighter.health < digging.health;
            let left = (digging.since + DIG_TICKS).saturating_sub(self.clock);
            let ended = digging.let_go || stirred > GATHER_STIR_M;
            let done = !broken && (left == 0 || (ended && left <= GATHER_GRACE_TICKS));
            let Some(isle) = self.isle.as_mut() else { return };
            if !(broken || ended || done) {
                isle.digging.insert(player, Opening { health: fighter.health, ..digging });
                continue;
            }
            isle.digging.remove(&player);
            if let Some(found) = self.players.get_mut(&player) {
                found.gear_changed = true;
            }
            if done {
                self.dig_up(player);
            }
        }
    }

    /// Digs a chart's cache up: the chart is spent, and a true one's chest comes up opened, paying Aurem, the island's
    /// resource, ship materials and now and then a Vestige, poured out before it, or a module; a wrong one's mound
    /// holds nothing, and the player is told so.
    fn dig_up(&mut self, player: PlayerId) {
        let Some(isle) = self.isle.as_ref() else { return };
        let (seed, [x, y]) = (isle.seed, isle.cache);
        let (level, difficulty, resource, source) =
            (self.spoils_level(), self.difficulty, self.resource_here(), self.source);
        let dice = self.dice(player);
        let Some(found) = self.players.get_mut(&player) else { return };
        let Some(chart) = found.character.chart_of(seed).copied() else { return };
        found.character.spend_chart(seed);
        found.gear_changed = true;
        if chart.truth != Truth::True {
            found.answer = answer_code(Err(Refusal::NothingBuried));
            found.answered = found.answered.wrapping_add(1);
            return;
        }
        let spoils = crate::drops::laid(&mut found.character, |character| {
            character.find(Find::Cache, (level, difficulty), resource, source, &dice).vestiges
        });
        found.character.take_salvage(salvage(Source::Cache, level, difficulty.reward(), &dice));
        let foot = [x, y, self.floor.height_at(x, y)];
        self.pour(player, spoils, foot, None);
    }
}

#[cfg(test)]
#[path = "isle_spoils_tests.rs"]
mod isle_spoils_tests;
