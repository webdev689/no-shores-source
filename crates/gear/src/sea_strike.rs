//! The sea strike's chest (bible "Sea Strikes"): what a character finds in it once the Grey Tithe's flagship is sunk
//! or struck. Once a day per character it holds what a Boss's kill drops, the flagship's own salvage (a sure module
//! coloured as a Boss's drop, and ship materials) and the strike's unique piece of furniture while it is not found; the
//! week's first holds the drop and the salvage twice over.

use crate::Difficulty;
use crate::character::{Character, Vestige};
use crate::dice::Dice;
use crate::furniture::UniqueSource;
use crate::ship::found::{Source, Taken, salvage};

/// The rank whose kill the chest drops as: a Boss's.
pub const STRIKE_RANK: u8 = 5;
/// How many times over the week's first chest pays its drop and its salvage.
pub const WEEK_FIRST_TIMES: u64 = 2;

/// What the strike's chest held: the Vestiges kept or posted, each ship material and module taken, the unique piece
/// found, if any, and whether it was the week's first.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct StrikeChest {
    pub vestiges: Vec<Vestige>,
    pub salvage: Vec<Taken>,
    pub unique: Option<&'static str>,
    pub week_first: bool,
}

impl Character {
    /// Opens the sea strike's chest on `day` of `week` for a flagship of `level` on a voyage of `difficulty`: none if
    /// the character's chest has paid today already. Its Vestiges are returned to be carried or posted.
    pub fn open_strike_chest(
        &mut self,
        (level, difficulty): (u8, Difficulty),
        (day, week): (u64, u64),
        dice: &Dice,
    ) -> Option<StrikeChest> {
        // A chest of a day the character's record has moved past pays as a later chest, its flags left to their days.
        let past = self.activity.today.day > day;
        if !past && std::mem::replace(&mut self.activity.today(day).sea_strike, true) {
            return None;
        }
        let week_first = !past && !std::mem::replace(&mut self.activity.this_week(week).sea_strike, true);
        let times = if week_first { WEEK_FIRST_TIMES } else { 1 };
        let mut chest = StrikeChest { week_first, ..StrikeChest::default() };
        for nth in 0..times {
            // Each pass rolls on dice of its own, so the week's second pass is no copy of its first.
            let dice = Dice { tick: dice.tick.wrapping_add(nth), ..*dice };
            chest.vestiges.extend(self.loot_kill(STRIKE_RANK, level, difficulty, crate::Source::World, &dice));
            chest.salvage.push(self.take_salvage(salvage(Source::Strike, level, difficulty.reward(), &dice)));
        }
        chest.unique = self.earn_unique(UniqueSource::SeaStrike, 1.0, dice);
        Some(chest)
    }
}

#[cfg(test)]
#[path = "sea_strike_tests.rs"]
mod tests;
