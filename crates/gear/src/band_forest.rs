//! Explore's forest in the band: an hour riding Underbough's forest's blocks at the depth a player of a level plays,
//! and an hour running its blocks' dungeons there, each reckoned from the rules' own pay, on average, as the band
//! reckons the rest. The forest's rules live in the room crate, which this crate cannot read: what a block stands is
//! mirrored here, each by the rule it is; `room::forest_measure_tests` holds its roster, waves, tiers, levels, table
//! and search to the room's own, and the counts below name the rule each is.

use super::{GATHER_SECONDS, Hour, daily, day_clear, dungeon_clear, dungeon_kill, kill, node_yield, slowed, vestiges};
use crate::finds::MATERIAL_CHANCE;
use crate::forest_rewards::WAVES_ESSENCE;
use crate::forest_week::{CACHE_AUREM_A_DEPTH, CACHE_DEEPER, pooled};
use crate::rewards::Foe;
use crate::skills::{AUREM, ITEM_CHANCE, Skill, VESTIGE_CHANCE, chance_at};
use crate::vestige::colours;
use crate::world::{Difficulty, island_levels};

/// Underbough's forest: its hub town's island, whose band its blocks rise from (`room::forest_dead::forest_levels`),
/// and the table its finds pay from (`room::forest_dead::forest_place`).
pub const FOREST_ISLAND: &str = "continent-1";
pub const FOREST_TABLE: &str = "beacon-shore";

/// The Grey Tithe's roster by depth as each kind pays (`room::forest_foes`): shallow to 5, middle to 10, deep past.
/// A Runner pays as a Skirmisher, a Collector a Swordsman, a Crossbowman and a Marksman an Archer, an Enforcer a Brute,
/// the Tithe-Taker and the Reeve a Captain; a Minor is rank 1, a Major 2, an Elite 3.
pub const SHALLOW: [(Foe, u8); 6] = [
    (Foe::Skirmisher, 1),
    (Foe::Skirmisher, 2),
    (Foe::Swordsman, 1),
    (Foe::Swordsman, 2),
    (Foe::Archer, 1),
    (Foe::Archer, 2),
];
pub const MIDDLE: [(Foe, u8); 6] = [
    (Foe::Skirmisher, 1),
    (Foe::Skirmisher, 2),
    (Foe::Swordsman, 2),
    (Foe::Archer, 1),
    (Foe::Archer, 2),
    (Foe::Brute, 2),
];
pub const DEEP: [(Foe, u8); 5] =
    [(Foe::Skirmisher, 2), (Foe::Swordsman, 2), (Foe::Archer, 2), (Foe::Brute, 2), (Foe::Swordsman, 2)];
/// The Elites that lead a band: the Enforcer and the Marksman, the Tithe-Taker past depth 10, the Reeve past 15.
pub const ELITES: [Foe; 4] = [Foe::Brute, Foe::Archer, Foe::Captain, Foe::Captain];

/// A round of the forest, each of its seven blocks once (`room::forest_dead`, `forest_waves`): a village patrolled by
/// a band of two to four at each post, led by an Elite one band in three from depth 6 and every band from 11; four
/// blocks (a gorge, a ridge, a climb and a cave) each a light band of two one block in two; a glade always barren and
/// a stand one week in three, bringing waves of two to four.
pub const BLOCKS: f64 = 7.0;
pub const BAND_SIZE: f64 = 3.0;
pub const LIGHT_BANDS: f64 = 4.0 * 0.5;
pub const LIGHT_BAND_SIZE: f64 = 2.0;
pub const BARREN: f64 = 1.0 + 1.0 / 3.0;
pub const WAVE_SIZE: f64 = 3.0;
/// A village's dead, three to five, and each other block's, none to two; a third of them to search, a third beside a
/// note, one note in five beginning a questline.
pub const DEAD: f64 = 4.0 + 6.0 * 1.0;
pub const SEARCH_SHARE: f64 = 1.0 / 3.0;
pub const QUEST_SHARE: f64 = 0.2;

/// Measured by `room::forest_measure_tests::count_the_forest` over ten weeks' first rounds, 70 blocks: a village's
/// posts, and a block's trees, ferns and ponds.
pub const VILLAGE_POSTS: f64 = 4.2;
pub const TREES: f64 = 2.41;
pub const FERNS: f64 = 1.5;
pub const PONDS: f64 = 0.39;

/// Measured by `room::forest_measure_tests::measure_the_forest` over a round, depths 15 to 21, by the scripted player
/// of the band's pace: the seconds a band's foe takes, walking to it from the arrival among them (17 foes, 272 s); a
/// wave's, brought by the airship to the player, its waits counted (14 foes, 126 s); a block's trail, 19 to 73 s; and
/// the seconds a node or a body off it adds but its act (30 nodes, 102 s).
pub const BAND_SECONDS_A_FOE: f64 = 16.0;
pub const WAVE_SECONDS_A_FOE: f64 = 9.0;
pub const TRAIL_SECONDS: f64 = 46.0;
pub const DETOUR_SECONDS: f64 = 3.4;
/// Going on into the next block: the veil drawn and lifted, 0.7 s each (the page's `hud.ts` `VEIL_S`); the load
/// behind it is not counted, as a run's is not.
pub const RIDE_SECONDS: f64 = 2.0 * 0.7;
/// A body searched and a cache opened: held 90 ticks (`room::find_holds::SEARCH_TICKS`).
pub const SEARCH_SECONDS: f64 = 1.5;
/// A fish caught at a pond, by the rod's own times (`fishing::tuning`): wound for the middle of its draw, flown, the
/// float's middle wait and a small fish reeled straight in.
pub const FISH_SECONDS: f64 = (fishing::tuning::WIND_MIN_S + fishing::tuning::WIND_MAX_S) / 2.0
    + fishing::tuning::FLY_S
    + (fishing::tuning::WAIT_MIN_S + fishing::tuning::WAIT_MAX_S) / 2.0
    + fishing::tuning::REEL_S;

/// A block's dungeon, a sea island's laid from its seed, its end a Miniboss Reeve: its foes but the Miniboss, 22 in
/// each of the three doors of a week's first 28 depths (`room::forest_measure_tests::measure_the_forest`); the seconds
/// a foe, an Elite Dungeon's (`super::ELITE_SECONDS`), the scripted player reaching too few of a sea island's dungeon's
/// to time them; and the Miniboss's fight, 50.8 s (`measure_blows`).
pub const DUNGEON_FOES: f64 = 22.0;
pub const DUNGEON_SECONDS_A_FOE: f64 = 27.0;
pub const MINIBOSS_SECONDS: f64 = 50.8;
/// The tier a block's dungeon stands at: Normal to depth 10, Elite to 20, Abyss deeper (`room::forest_dungeon`).
pub const NORMAL_DEEPEST: u8 = 10;
pub const ELITE_DEEPEST: u8 = 20;
/// The deepest block measured: the levels stop rising at `super::DEPTHS`, and the dungeon of the day's Abyss is drawn
/// to 30 (`room::forest_day`).
pub const DEEPEST: u8 = 30;

/// The roster at a depth: its bands' foes and its Elites.
#[must_use]
pub fn roster(depth: u8) -> (&'static [(Foe, u8)], &'static [Foe]) {
    match depth {
        0..=5 => (&SHALLOW, &ELITES[..2]),
        6..=10 => (&MIDDLE, &ELITES[..2]),
        11..=15 => (&DEEP, &ELITES[..3]),
        _ => (&DEEP, &ELITES),
    }
}

/// How many waves a barren block at `depth` brings: two in the first five blocks, one more each five deeper, at most
/// five (`room::forest_waves::waves_at`).
#[must_use]
pub fn waves_at(depth: u8) -> f64 {
    f64::from((2 + depth.saturating_sub(1) / 5).min(5))
}

/// The tier of a block's dungeon at `depth`.
#[must_use]
pub fn dungeon_tier(depth: u8) -> Difficulty {
    if depth <= NORMAL_DEEPEST {
        Difficulty::Normal
    } else if depth <= ELITE_DEEPEST {
        Difficulty::Elite
    } else {
        Difficulty::Abyss
    }
}

/// The levels of a block's foes at `depth`.
#[must_use]
pub fn levels(depth: u8) -> (u8, u8) {
    super::depth_levels(island_levels(FOREST_ISLAND).unwrap_or((1, 1)), depth)
}

/// The middle of a block's levels at `depth`, as its finds are paid at (`room::forest_dead::pay_forest_find`).
fn middle(depth: u8) -> u8 {
    let (low, high) = levels(depth);
    low + high.saturating_sub(low) / 2
}

/// The depths a player of `level` plays: those whose levels' middle stands nearest it, the shallowest first.
#[must_use]
pub fn depths_of(level: u8) -> Vec<u8> {
    let off = |depth: u8| middle(depth).abs_diff(level);
    let nearest = (1..=DEEPEST).map(off).min().unwrap_or(0);
    (1..=DEEPEST).filter(|&depth| off(depth) == nearest).collect()
}

/// A kill of each of `foes` at a block's levels, each as likely, each level of them as likely.
fn kill_at(foes: &[(Foe, u8)], depth: u8, tier: Difficulty) -> Hour {
    let (low, high) = levels(depth);
    let each = 1.0 / (foes.len() * usize::from(high - low + 1)) as f64;
    let all = foes.iter().flat_map(|&(foe, rank)| (low..=high).map(move |level| kill(foe, rank, level, tier)));
    all.fold(Hour::default(), |sum, killed| sum.plus(killed.times(each)))
}

/// A round's band foes at `depth`: a village's bands and the light bands, a led band's first its Elite.
fn band_foes(depth: u8) -> (f64, Hour) {
    let (members, elites) = roster(depth);
    let led = if depth >= 11 {
        1.0
    } else if depth >= 6 {
        (VILLAGE_POSTS / 3.0).ceil() / VILLAGE_POSTS
    } else {
        0.0
    };
    let leads: Vec<(Foe, u8)> = elites.iter().map(|&foe| (foe, 3)).collect();
    let village = VILLAGE_POSTS * BAND_SIZE;
    let count = village + LIGHT_BANDS * LIGHT_BAND_SIZE;
    let elite = VILLAGE_POSTS * led;
    let pay = kill_at(members, depth, Difficulty::Normal).times(count - elite);
    (count, pay.plus(kill_at(&leads, depth, Difficulty::Normal).times(elite)))
}

/// A body's search at `depth` (`Character::pay_body`): a gather's Aurem, its chances at level 0 of a Vestige and an
/// item in a Minor's colours at the block's middle level, and one time in ten a material.
fn body(depth: u8) -> Hour {
    let level = middle(depth);
    let colour = super::shares(colours(1), level);
    let found =
        vestiges(chance_at(VESTIGE_CHANCE, 0), colour).plus(super::items(chance_at(ITEM_CHANCE, 0), colour, level));
    let aurem = f64::from(AUREM[0] + AUREM[1]) / 2.0;
    Hour { aurem, materials: MATERIAL_CHANCE * material_drawn(), ..found }
}

/// What a material drawn from the forest's table gives on average: each by its weight, as much as its skill's gather
/// gives at level 0, each amount as likely (`forest_week::draw_material`).
fn material_drawn() -> f64 {
    let Some(table) = crate::skills::table(FOREST_TABLE) else { return 0.0 };
    let pool = pooled(table);
    let weight = f64::from(pool.iter().map(|(_, drawn)| drawn.weight).sum::<u32>().max(1));
    let amount = |skill: Skill| {
        let [least, most] = skill.works().yields();
        f64::from(least + most) / 2.0
    };
    pool.iter().map(|(skill, drawn)| f64::from(drawn.weight) * amount(*skill)).sum::<f64>() / weight
}

/// An hour riding Underbough's forest's blocks at `depth` for a player of `level`, at no tier: rounds of its seven
/// blocks, each walked whole, its bands and waves felled, its bodies searched and its nodes worked, a questline's
/// marked body and cache found as its notes begin them; and the day's first waves' Essence.
#[must_use]
pub fn forest(level: u8, depth: u8) -> Hour {
    let (band_count, bands) = band_foes(depth);
    let wave_count = BARREN * waves_at(depth) * WAVE_SIZE;
    let waves = kill_at(roster(depth).0, depth, Difficulty::Normal).times(wave_count);
    let bodies = DEAD * SEARCH_SHARE;
    // A note begins a questline only while none is under way, which lasts CACHE_DEEPER blocks.
    let begun = DEAD * (1.0 - 2.0 * SEARCH_SHARE) * QUEST_SHARE;
    let questlines = begun / (1.0 + f64::from(CACHE_DEEPER) * begun / BLOCKS);
    let cache = Hour {
        aurem: f64::from(CACHE_AUREM_A_DEPTH) * (f64::from(depth) + f64::from(CACHE_DEEPER)),
        materials: MATERIAL_CHANCE * material_drawn(),
        ..Hour::default()
    };
    let gathers = TREES * node_yield(Skill::Forestry) + FERNS * node_yield(Skill::Gathering);
    let nodes = Hour { materials: BLOCKS * (gathers + PONDS * node_yield(Skill::Fishing)), ..Hour::default() };
    let round =
        bands.plus(waves).plus(body(depth).times(bodies + questlines)).plus(cache.times(questlines)).plus(nodes);
    let fighting = (band_count * BAND_SECONDS_A_FOE + wave_count * WAVE_SECONDS_A_FOE) * slowed(level, middle(depth));
    let searching = (bodies + 2.0 * questlines) * (DETOUR_SECONDS + SEARCH_SECONDS);
    let gathering =
        BLOCKS * ((TREES + FERNS) * (DETOUR_SECONDS + GATHER_SECONDS) + PONDS * (DETOUR_SECONDS + FISH_SECONDS));
    let seconds = BLOCKS * (TRAIL_SECONDS + RIDE_SECONDS) + fighting + searching + gathering;
    let essence = Hour { essence: 2.0 * f64::from(WAVES_ESSENCE), ..Hour::default() };
    round.times(3_600.0 / seconds).plus(daily(essence))
}

/// An hour running the dungeons of Underbough's forest's blocks at `depth` for a player of `level`, at its tier: its
/// bands and its Miniboss Reeve at the block's levels, never raised by its tier, and its cache at its Reeve's level
/// (`room::dungeon_room::keep_cache`), at the levels' middle; the way in and out its door's veil; and its first clear
/// of the day as the dungeon of the day pays it.
#[must_use]
pub fn forest_dungeon(level: u8, depth: u8) -> Hour {
    let tier = dungeon_tier(depth);
    let (low, high) = levels(depth);
    let each = 1.0 / f64::from(high - low + 1);
    let foes = (low..=high).fold(Hour::default(), |sum, at| {
        let run = dungeon_kill(at, tier).times(DUNGEON_FOES).plus(kill(Foe::Captain, 4, at, tier));
        sum.plus(run.times(each))
    });
    let found = middle(depth);
    let run = foes.plus(dungeon_clear(found, tier));
    let seconds = (DUNGEON_FOES * DUNGEON_SECONDS_A_FOE + MINIBOSS_SECONDS) * slowed(level, middle(depth));
    run.times(3_600.0 / (seconds + 2.0 * RIDE_SECONDS)).plus(daily(day_clear(found, tier)))
}
