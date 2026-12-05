//! The dungeon of the day, picked each day from the dungeons in Explore's forest: in each hub town's forest of the
//! week, one block's dungeon at each tier, drawn evenly among the blocks holding one at that tier's depths (Normal's 1
//! to 10, Elite's 11 to 20, Abyss's 21 to 30), so every room and page sees the same. A run of it opened that day
//! carries the day's modifier at Elite and Abyss and pays the day's clear (`run_room.rs`); an island whose regions
//! have no forest has none.

use crate::forest_dungeon::{ELITE_DEEPEST, NORMAL_DEEPEST, holds_dungeon};
use gear::Difficulty;
use gear::activities::dungeon_of_the_day;
use gear::clock::{day_of, week_of};
use wilds::{Venture, forests};

/// The deepest block an Abyss dungeon of the day is drawn from: ten depths, as Normal's and Elite's.
const ABYSS_DEEPEST: u32 = ELITE_DEEPEST + 10;

/// One dungeon of the day: the hub town whose forest holds it and its island, its tier, and its block's depth and the
/// name the block is shown by.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DayDungeon {
    pub hub: &'static str,
    pub continent: &'static str,
    pub tier: Difficulty,
    pub depth: u32,
    pub block: String,
}

/// The depths a tier's dungeons of the day are drawn from.
fn depths(tier: Difficulty) -> core::ops::RangeInclusive<u32> {
    match tier {
        Difficulty::Normal => 1..=NORMAL_DEEPEST,
        Difficulty::Elite => NORMAL_DEEPEST + 1..=ELITE_DEEPEST,
        Difficulty::Abyss => ELITE_DEEPEST + 1..=ABYSS_DEEPEST,
    }
}

/// Every dungeon of the day at Unix `minute`: each hub town's forest's, Normal, Elite and Abyss, in the forests'
/// order. A tier whose depths hold no dungeon that week has none.
#[must_use]
pub fn dungeons_of_the_day(minute: u64) -> Vec<DayDungeon> {
    let (day, week) = (day_of(minute), week_of(minute));
    let mut picked = Vec::new();
    for (nth, forest) in forests().iter().enumerate() {
        let Some(region) = world::regions::of_node(&forest.hub) else { continue };
        let venture = Venture::of(forest, week);
        for (place, tier) in Difficulty::ALL.into_iter().enumerate() {
            let holding: Vec<_> = depths(tier)
                .map(|depth| venture.stop(depth))
                .filter(|stop| holds_dungeon(&forest.tracts[stop.kind].key, stop.seed))
                .collect();
            if holding.is_empty() {
                continue;
            }
            let draw = u32::try_from(nth * Difficulty::ALL.len() + place).unwrap_or(u32::MAX);
            let stop = &holding[dungeon_of_the_day(day, draw, holding.len())];
            let (hub, continent) = (forest.hub.as_str(), region.island.as_str());
            picked.push(DayDungeon { hub, continent, tier, depth: stop.depth, block: stop.name.clone() });
        }
    }
    picked
}

/// Whether the dungeon of the block at `depth` of `hub`'s forest of `week` is a dungeon of the day at `minute`.
#[must_use]
pub fn is_of_the_day(hub: &str, week: u64, depth: u32, minute: u64) -> bool {
    week == week_of(minute) && dungeons_of_the_day(minute).iter().any(|today| today.hub == hub && today.depth == depth)
}

#[cfg(test)]
#[path = "forest_day_tests.rs"]
mod forest_day_tests;
