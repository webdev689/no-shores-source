//! A derelict's hold as a room: the Grey Tithe's salvage crew stripping the wreck, its Deckhands, Hookmen, Pistoleers
//! and Bosuns at the water's levels, the rats and spiders that nest in it in place of a band now and then, and the
//! crew's Salvage-Master waiting in the captain's cabin as its Boss. Its cache holds the ship materials the crew
//! stripped, and a chart one time in three.

use crate::isle_charts::find_chart;
use crate::{PlayerId, Room};
use ::foes::Rank::{self, Major, Minor};
use ::foes::roster::{BOSUN, DECKHAND, HOOKMAN, PISTOLEER, SALVAGE_MASTER};
use dungeon::{Dungeon, HOLD};
use gear::ship::found::{Source, salvage};

/// The salvage crew a band of the hold is drawn from.
pub(crate) const SALVAGE_CREW: [(u8, Rank); 6] =
    [(DECKHAND, Minor), (DECKHAND, Major), (HOOKMAN, Minor), (HOOKMAN, Major), (PISTOLEER, Major), (BOSUN, Major)];
/// The hold's Boss in its end room, the captain's cabin.
pub(crate) const MASTER: (u8, Rank) = (SALVAGE_MASTER, Rank::Boss);
/// How often a derelict's cache holds a chart.
pub const DERELICT_CHART: f64 = 1.0 / 3.0;

/// Whether a dungeon is a derelict's hold: laid in the hold's style.
#[must_use]
pub fn is_hold(dungeon: &Dungeon) -> bool {
    dungeon.looks.first().is_some_and(|look| look.key == HOLD.key)
}

impl Room {
    /// A derelict's cache's own pay for a player as it opens, beside every dungeon's: the ship materials the salvage
    /// crew stripped from the wreck, at its levels' middle and the run's tier, and a chart one time in three.
    pub(crate) fn pay_hold(&mut self, player: PlayerId, level: u8) {
        let (dice, difficulty) = (self.dice(player), self.difficulty);
        let Some(found) = self.players.get_mut(&player) else { return };
        found.character.take_salvage(salvage(Source::Derelict, difficulty.raise(level), difficulty.reward(), &dice));
        find_chart(&mut found.character, &dice, DERELICT_CHART);
        found.gear_changed = true;
    }
}

#[cfg(test)]
#[path = "derelict_hold_tests.rs"]
mod derelict_hold_tests;
