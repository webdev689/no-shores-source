//! Charts found, wherever the game finds them: one time in four in a sea dungeon's cache, one in three in a
//! storehouse's hoard, and wherever a later find calls `find_chart` (a derelict's hold, a storm's flotsam). A chart
//! names an island by its seed, a cove or an isle (never a storehouse), and one in four is wrong: half mark an island
//! that is not there, half a spot where nothing is buried. The sea sets where at sea it marks (`sea_charts`).

use gear::Character;
use gear::charts::{Chart, Truth};
use gear::dice::{Dice, Purpose};
use isle::Kind;

/// How often a sea dungeon's cache and a storehouse's hoard hold a chart.
pub const CACHE_CHART: f64 = 0.25;
pub const HOARD_CHART: f64 = 1.0 / 3.0;
/// How many charts are wrong, each way.
pub const NO_ISLAND: f64 = 0.125;
pub const NOTHING_BURIED: f64 = 0.125;

/// A chart rolled from a player's dice: its island's seed from two rolls, moved on past any seed that makes a
/// storehouse, and whether it tells true.
#[must_use]
pub fn roll_chart(dice: &Dice) -> Chart {
    let half = |nth: u32| (dice.roll(Purpose::Chart, nth) * f64::from(u32::MAX)) as u64;
    let mut seed = half(1) << 32 | half(2);
    while Kind::of(seed) == Kind::Storehouse {
        seed = seed.wrapping_add(1);
    }
    let truth = match dice.roll(Purpose::Chart, 3) {
        roll if roll < NO_ISLAND => Truth::NoIsland,
        roll if roll < NO_ISLAND + NOTHING_BURIED => Truth::NothingBuried,
        _ => Truth::True,
    };
    Chart { seed, truth, at: None }
}

/// Finds a chart `chance` of the time, held or posted (`Character::take_chart`): whether one was found. The call for
/// every place a chart is found.
pub fn find_chart(character: &mut Character, dice: &Dice, chance: f64) -> bool {
    if dice.roll(Purpose::Chart, 0) >= chance {
        return false;
    }
    character.take_chart(roll_chart(dice));
    true
}
