//! A dungeon's Chasms' moving platforms as the room steps its players among them (`dungeon::Platform`): each input
//! stepped with them standing where the room's clock puts them at the tick the player's screen stepped it at, a body
//! standing on one carried with it from where it stood at their input before (`movement::platform_ride`). The page
//! reckons the same ticks and predicts by them (room-wasm's `set_platform_ticks`), so a rider is never corrected for
//! want of the room's clock. Shots meet them too; no foe walks them, and nothing is stood on one but by boarding it.

use crate::players::{SLACK_TICKS, VIEW_LAG};
use crate::{Floor, Room};
use combat::{Fighter, FighterId, Happening, Intent};
use movement::{Block, Near, PlatformCourse, TICK_SECONDS, platform_ride};
use std::borrow::Cow;

/// The ticks a player's inputs ride the platforms by: the room tick their screen last showed as each input said it
/// (`Input::seen`) and how many inputs in a row said it, whose sum is the tick their screen stepped the last at; and
/// the ticks the last input taken is stepped between, its input before's and its own.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Riding {
    seen: u64,
    ahead: u64,
    ticks: Option<(u64, u64)>,
}

impl Riding {
    /// Takes an input that said it was seeing `seen` at the room's `clock`: stepped at the tick its screen stepped it
    /// at, no further behind the clock than a view may lag nor ahead of it than the slack, from its input before's.
    pub(crate) fn take(&mut self, seen: u64, clock: u64) {
        self.ahead = if seen == self.seen { self.ahead + 1 } else { 1 };
        self.seen = seen;
        let tick = seen.saturating_add(self.ahead).clamp(clock.saturating_sub(VIEW_LAG), clock + SLACK_TICKS);
        let before = self.ticks.map_or(tick.saturating_sub(1), |(_, last)| last);
        self.ticks = Some((before, tick));
    }

    /// The ticks the last input taken is stepped between.
    #[must_use]
    pub fn input(&self) -> (u64, u64) {
        self.ticks.unwrap_or_default()
    }

    /// The ticks a tick stood still is stepped between: the last input's, twice, so a body on a platform stands on it
    /// as it stood, carried nowhere.
    #[must_use]
    pub fn stood(&self) -> (u64, u64) {
        let (_, tick) = self.input();
        (tick, tick)
    }
}

/// Where each of `platforms` stands at the room's `tick`, as a block.
#[must_use]
pub fn platform_blocks(platforms: &[dungeon::Platform], tick: u64) -> Vec<Block> {
    let seconds = tick as f64 * TICK_SECONDS;
    let block = |[min_x, min_y, max_x, max_y, bottom, top]: [f64; 6]| Block { min_x, min_y, max_x, max_y, top, bottom };
    platforms.iter().map(|platform| block(platform.box_at(seconds))).collect()
}

/// One tick of player `id`'s fighter as `combat::player_tick` steps it among `blocks` on `floor`, the floor's platforms
/// standing among them where they are at the later of `ticks`, and a body standing on one at the earlier carried with
/// it first. On a floor with none, `player_tick` itself.
pub fn platform_tick<B: Near + ?Sized>(
    id: FighterId,
    fighter: &Fighter,
    intent: &Intent,
    view: &[(FighterId, Fighter)],
    (blocks, floor): (&B, &Floor),
    (before, tick): (u64, u64),
) -> (Fighter, Option<Happening>) {
    let platforms = floor.platforms();
    if platforms.is_empty() {
        return combat::player_tick(id, fighter, intent, view, blocks, floor);
    }
    let (was, now) = (platform_blocks(platforms, before), platform_blocks(platforms, tick));
    let course = PlatformCourse::new(blocks, &now);
    let carried =
        (was.iter().zip(&now)).fold(fighter.body, |body, (was, now)| platform_ride(&body, was, now, &course, floor));
    combat::player_tick(id, &Fighter { body: carried, ..*fighter }, intent, view, &course, floor)
}

impl Room {
    /// The blocks a shot meets at the room's `tick`: its course, with a dungeon's platforms where they stand then.
    pub(crate) fn shot_course(&self, tick: u64) -> Cow<'_, [Block]> {
        let platforms = self.floor.platforms();
        if platforms.is_empty() {
            return Cow::Borrowed(&self.blocks);
        }
        Cow::Owned(self.blocks.iter().copied().chain(platform_blocks(platforms, tick)).collect())
    }
}

#[cfg(test)]
#[path = "dungeon_platforms_tests.rs"]
pub(crate) mod dungeon_platforms_tests;
