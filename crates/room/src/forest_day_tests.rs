//! The dungeon of the day in each hub town's forest: one at each tier, a block's dungeon at that tier's depths, drawn
//! the same for everyone; a run of it opened that day carries the day's modifier at Elite and Abyss and pays the day's.

use super::*;
use crate::{Room, door_of, dungeon_tier};
use gear::clock::{DAY_MINUTES, WEEK_MINUTES};

/// A Friday's 09:00 UTC: day 20,764, in week 2,966, whose forest holds a dungeon at each tier's depths, and at
/// Normal's and Elite's more than one.
const WEEK_2966_FRIDAY_NINE: u64 = 29_919_420 - 2 * WEEK_MINUTES;
const HUB: &str = "underbough";

#[test]
fn each_hub_towns_forest_picks_a_dungeon_at_each_tier_from_its_blocks_holding_one_at_that_tiers_depths() {
    for week in 0..12 {
        let minute = WEEK_2966_FRIDAY_NINE + week * WEEK_MINUTES;
        let picked = dungeons_of_the_day(minute);
        for forest in forests() {
            let venture = Venture::of(forest, week_of(minute));
            for tier in Difficulty::ALL {
                let key_and_seed = |depth| (&forest.tracts[venture.stop(depth).kind].key, venture.stop(depth).seed);
                let doors: Vec<u32> =
                    depths(tier).filter(|&depth| holds_dungeon(key_and_seed(depth).0, key_and_seed(depth).1)).collect();
                let today: Vec<_> = picked.iter().filter(|one| one.hub == forest.hub && one.tier == tier).collect();
                match today.as_slice() {
                    [] => assert!(doors.is_empty(), "none only where its depths hold none"),
                    [one] => {
                        assert!(doors.contains(&one.depth), "a block holding one, at its tier's depths");
                        let door = door_of(&venture.tract(&venture.stop(one.depth)));
                        assert!(door.is_some(), "its door leads into it");
                        assert_eq!((dungeon_tier(one.depth), &one.block), (tier, &venture.stop(one.depth).name));
                        let island = world::regions::of_node(one.hub).map(|region| region.island.as_str());
                        assert_eq!(island, Some(one.continent));
                    }
                    _ => panic!("one a tier: {today:?}"),
                }
            }
        }
    }
}

#[test]
fn the_pick_is_the_same_for_everyone_all_day_and_draws_each_of_its_dungeons_over_the_days() {
    let today = dungeons_of_the_day(WEEK_2966_FRIDAY_NINE);
    assert!(!today.is_empty());
    assert_eq!(dungeons_of_the_day(WEEK_2966_FRIDAY_NINE + DAY_MINUTES - 1), today, "until the day turns");
    // Underbough's forest's blocks each tier drew from over each week's days, by week and tier.
    let mut seen = std::collections::BTreeMap::<(u64, Difficulty), std::collections::BTreeSet<u32>>::new();
    let week_start = WEEK_2966_FRIDAY_NINE - 3 * DAY_MINUTES;
    for week in 0..8 {
        for day in 0..7 {
            let minute = week_start + week * WEEK_MINUTES + day * DAY_MINUTES;
            for today in dungeons_of_the_day(minute).into_iter().filter(|one| one.hub == HUB) {
                seen.entry((week, today.tier)).or_default().insert(today.depth);
            }
        }
    }
    let drawn = seen.values().filter(|depths| depths.len() > 1).count();
    assert!(drawn > 0, "over a week's days more than one block's dungeon at a tier: {seen:?}");
}

#[test]
fn only_the_islands_with_a_forest_have_a_dungeon_of_the_day() {
    let islands: std::collections::BTreeSet<&str> = (0..30)
        .flat_map(|day| dungeons_of_the_day(WEEK_2966_FRIDAY_NINE + day * DAY_MINUTES))
        .map(|one| one.continent)
        .collect();
    let forested: std::collections::BTreeSet<&str> = forests()
        .iter()
        .filter_map(|forest| world::regions::of_node(&forest.hub))
        .map(|region| region.island.as_str())
        .collect();
    assert_eq!(islands, forested);
    assert!(!islands.contains("continent-2"), "an island with no forest has none");
}

#[test]
fn a_block_is_the_days_only_in_its_week_and_at_its_depth() {
    let today =
        dungeons_of_the_day(WEEK_2966_FRIDAY_NINE).into_iter().find(|one| one.hub == HUB).expect("Underbough's");
    let week = week_of(WEEK_2966_FRIDAY_NINE);
    assert!(is_of_the_day(HUB, week, today.depth, WEEK_2966_FRIDAY_NINE));
    assert!(!is_of_the_day(HUB, week - 1, today.depth, WEEK_2966_FRIDAY_NINE), "last week's forest");
    assert!(!is_of_the_day("overlook", week, today.depth, WEEK_2966_FRIDAY_NINE), "no forest");
    // Another block whose dungeon could be drawn, not drawn today.
    let today_all = dungeons_of_the_day(WEEK_2966_FRIDAY_NINE);
    let picked = |depth| today_all.iter().any(|one| one.hub == HUB && one.depth == depth);
    let other = (1..=30).find(|&depth| !picked(depth) && run_at(depth, WEEK_2966_FRIDAY_NINE).is_some());
    assert!(!is_of_the_day(HUB, week, other.expect("another block's dungeon"), WEEK_2966_FRIDAY_NINE));
}

/// The run of the dungeon of the block at `depth` of Underbough's forest of the week, opened at `minute`.
fn run_at(depth: u32, minute: u64) -> Option<Room> {
    let venture = Venture::of(wilds::forest(HUB).expect("Underbough's forest"), week_of(minute));
    Room::forest_dungeon(&venture.tract(&venture.stop(depth)), (HUB, week_of(minute), depth), minute)
}

#[test]
fn a_run_of_the_days_dungeon_carries_the_days_modifier_at_elite_and_abyss_and_pays_the_days_clear() {
    let day = day_of(WEEK_2966_FRIDAY_NINE);
    let modifier = gear::activities::modifier_of_the_day(day);
    for today in dungeons_of_the_day(WEEK_2966_FRIDAY_NINE).into_iter().filter(|one| one.hub == HUB) {
        let run = run_at(today.depth, WEEK_2966_FRIDAY_NINE).expect("its run").run.expect("a run");
        let carried = if today.tier == Difficulty::Normal { vec![] } else { vec![modifier] };
        assert_eq!((run.modifiers, run.pays), (carried, crate::run::Pays::Day { day }), "{today:?}");
    }
    let holding = (1..=30).find(|&depth| {
        !is_of_the_day(HUB, week_of(WEEK_2966_FRIDAY_NINE), depth, WEEK_2966_FRIDAY_NINE)
            && run_at(depth, WEEK_2966_FRIDAY_NINE).is_some()
    });
    let plain =
        run_at(holding.expect("another block's dungeon"), WEEK_2966_FRIDAY_NINE).expect("its run").run.expect("a run");
    assert_eq!((plain.modifiers, plain.pays), (vec![], crate::run::Pays::Nothing), "not the day's");
}
