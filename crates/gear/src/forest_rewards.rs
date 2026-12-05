//! What a hub town's forest counts toward beyond its own pay: its dead searched, a barren block's waves beaten, a foe
//! felled there and a dungeon of its finished each count toward the triumphs as moments naming the forest by its hub
//! town's node id (`forest`), toward the Atheric quests' steps of that forest, and toward its dyes by chance
//! (`cosmetics.rs`). The first of its dead searched finds the lore its chapters say is found so (`lore::Found`). The
//! day's first waves beaten in Underbough's forest pay Essence.

use crate::atheric_bounty::Toward;
use crate::character::{Character, Stuff};
use crate::dice::Dice;
use crate::furniture::{UniqueSource, WAVES_UNIQUE};
use crate::kinds::Stock;
use crate::lore::{Found, lore};
use crate::triumphs::Moment;
use crate::world::Difficulty;

/// The Essence of each stock a player's first waves beaten in a day pay, in `WAVES_ESSENCE_FOREST`'s forest alone:
/// one, at any level and depth, and none from later waves that day, as Destiny 1's first gold public event of the
/// day sent an Ascendant material.
pub const WAVES_ESSENCE: u16 = 1;
pub const WAVES_ESSENCE_FOREST: &str = "underbough";

impl Character {
    /// One of `forest`'s dead searched, a questline's marked body among them.
    pub(crate) fn searched_in_forest(&mut self, forest: &str) {
        self.count(&Moment::new("searched", &[("forest", forest)]));
        self.toward_bounties(Toward::Searched { forest });
        let chapters =
            lore().chapters().filter(|(_, found)| matches!(found, Found::ForestDead { forest: at } if at == forest));
        let chapters: Vec<String> = chapters.map(|(key, _)| key).collect();
        for key in chapters {
            self.keep_lore(&key);
        }
    }

    /// A barren block's waves beaten in `forest` at `depth` on `day`, where the block's dungeon stands at `tier`: a
    /// moment of the forest and the tier, a step of the forest's waves, its dye's chance on `dice`, its unique
    /// furniture's, and the day's Essence in Underbough's forest.
    pub fn beat_waves(&mut self, (forest, depth): (&str, u32), (tier, day): (Difficulty, u64), dice: &Dice) {
        self.count(&Moment::new("waves", &[("forest", forest), ("tier", tier.name())]));
        self.toward_bounties(Toward::Waves { forest, depth });
        self.waves_beaten(forest, dice);
        self.earn_unique(UniqueSource::Waves, WAVES_UNIQUE, dice);
        if forest == WAVES_ESSENCE_FOREST && !std::mem::replace(&mut self.activity.today(day).waves_essence, true) {
            for stock in [Stock::Weapon, Stock::Armor] {
                self.materials.add(Stuff::Essence(stock), WAVES_ESSENCE);
            }
        }
    }
}

#[cfg(test)]
#[path = "forest_rewards_tests.rs"]
mod forest_rewards_tests;
