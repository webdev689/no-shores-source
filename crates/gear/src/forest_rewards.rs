//! What a hub town's forest counts toward beyond its own pay: its dead searched, a barren block's waves beaten, a foe
//! felled there and a dungeon of its finished each count toward the triumphs as moments naming the forest by its hub
//! town's node id (`forest`), toward the Atheric quests' steps of that forest, and toward its dyes by chance
//! (`cosmetics.rs`). The first of its dead searched finds the lore its chapters say is found so (`lore::Found`).

use crate::atheric_bounty::Toward;
use crate::character::Character;
use crate::dice::Dice;
use crate::furniture::{UniqueSource, WAVES_UNIQUE};
use crate::lore::{Found, lore};
use crate::triumphs::Moment;
use crate::world::Difficulty;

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

    /// A barren block's waves beaten in `forest` at `depth`, where the block's dungeon stands at `tier`: a moment of
    /// the forest and the tier, a step of the forest's waves, its dye's chance on `dice`, and its unique furniture's.
    pub fn beat_waves(&mut self, (forest, depth): (&str, u32), tier: Difficulty, dice: &Dice) {
        self.count(&Moment::new("waves", &[("forest", forest), ("tier", tier.name())]));
        self.toward_bounties(Toward::Waves { forest, depth });
        self.waves_beaten(forest, dice);
        self.earn_unique(UniqueSource::Waves, WAVES_UNIQUE, dice);
    }
}

#[cfg(test)]
#[path = "forest_rewards_tests.rs"]
mod forest_rewards_tests;
