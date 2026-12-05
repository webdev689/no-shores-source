//! Each character's day and week of activities, turned over by the clock and never back, and kept as JSON; and the
//! prologue's end, marked by its ask.

use crate::activities::Weekly;
use crate::activity::{Activity, ThisWeek, Today};
use crate::asks::{Ask, Done, Here};
use crate::character::Character;
use crate::dice::Dice;
use crate::rarity::Rarity;
use crate::world::Difficulty;
use std::collections::BTreeSet;

#[test]
fn the_days_record_turns_over_when_the_clocks_day_moves_on_and_the_weeks_with_its_week() {
    let mut activity = Activity::default();
    activity.today(20_777).cleared.insert(Difficulty::Elite);
    activity.today(20_777).bounties.insert(2, 5);
    activity.this_week(2_968).abyss = true;
    assert_eq!(activity.today(20_777).cleared, BTreeSet::from([Difficulty::Elite]), "the same day keeps it");
    assert_eq!(*activity.today(20_778), Today { day: 20_778, ..Today::default() });
    assert!(activity.this_week(2_968).abyss, "the week holds across its days");
    assert_eq!(*activity.this_week(2_969), ThisWeek { week: 2_969, ..ThisWeek::default() });
}

#[test]
fn a_day_never_turns_back_for_a_room_whose_clock_is_behind() {
    let mut activity = Activity::default();
    activity.today(20_778).cleared.insert(Difficulty::Abyss);
    activity.this_week(2_969).elite = true;
    assert!(activity.today(20_777).cleared.contains(&Difficulty::Abyss), "taken stays taken");
    assert_eq!(activity.today(20_777).day, 20_778);
    assert!(activity.this_week(2_968).elite);
}

#[test]
fn the_records_are_kept_as_this_json() {
    let mut activity = Activity::default();
    activity.today(20_778).cleared.extend([Difficulty::Abyss, Difficulty::Normal]);
    activity.today(20_778).bounties.insert(2, 5);
    *activity.this_week(2_968) = ThisWeek { week: 2_968, elite: false, abyss: true, boon: true, ..ThisWeek::default() };
    assert_eq!(
        serde_json::to_value(&activity).expect("written"),
        serde_json::json!({
            "today": { "day": 20_778, "cleared": ["normal", "abyss"], "bounties": { "2": 5 } },
            "this_week": { "week": 2_968, "elite": false, "abyss": true, "boon": true }
        })
    );
}

#[test]
fn a_later_builds_keys_and_tiers_are_kept_through_a_rollback_or_left_out_never_failing_the_read() {
    let later = serde_json::json!({
        "today": { "day": 20_778, "cleared": ["normal", "legend"], "bounties": {}, "streak": 3 },
        "this_week": { "week": 2_968, "elite": true, "abyss": false, "boon": false, "raid": true },
        "season": 4
    });
    let read: Activity = serde_json::from_value(later).expect("read, though a later build wrote it");
    assert_eq!(read.today.cleared, std::collections::BTreeSet::from([Difficulty::Normal]), "an unknown tier left out");
    let written = serde_json::to_value(&read).expect("written");
    assert_eq!(written["this_week"]["raid"], true, "the week's unknown key kept");
    assert_eq!(written["season"], 4, "the record's own unknown key kept");
    assert_eq!(written["today"]["streak"], 3, "the day's, as before");
}

#[test]
fn a_save_whose_day_paid_a_heroic_chests_essence_reads_as_the_days_essence_paid() {
    let saved = serde_json::json!({ "today": { "day": 20_778, "heroic_chest": true } });
    let mut read: Activity = serde_json::from_value(saved).expect("read");
    assert!(read.today(20_778).waves_essence, "paid today");
    assert!(!read.today(20_779).waves_essence, "the next day's to pay");
    let written = serde_json::to_value(&read).expect("written");
    assert!(written["today"].get("heroic_chest").is_none(), "no key of a chest kept");
}

#[test]
fn the_prologue_is_marked_played_by_its_ask_anywhere_and_again_changes_nothing() {
    let mut character = Character::starting();
    let afield = Here { social: false, day: 0, week: 0, ..Here::default() };
    let dice = Dice { seed: 3, tick: 1, player: 1 };
    assert_eq!(character.ask(Ask::FinishPrologue, afield, &dice), Ok(Done::Done));
    assert!(character.story.prologue);
    let once = character.clone();
    assert_eq!(character.ask(Ask::FinishPrologue, afield, &dice), Ok(Done::Done));
    assert_eq!(character, once);
}

const DICE: Dice = Dice { seed: 7, tick: 1, player: 1 };

#[test]
fn the_first_clear_at_each_tier_of_a_day_pays_a_boss_captains_worth_raised_by_the_tier_and_a_sure_vestige() {
    let mut character = Character::starting();
    let (xp, aurem) = (character.xp, character.materials.aurem);
    let boss = Character::starting().reward_kill(crate::rewards::Foe::Captain, 5, 12, None, Difficulty::Elite);
    assert_eq!(
        (boss.xp, boss.aurem),
        (2_142, 143),
        "a Major Captain's 120 and 8 at level 5, times 7, at 12, times 1.5"
    );
    let before = character.clone();
    let vestige =
        character.clear_of_the_day(20_778, Difficulty::Elite, 12, &DICE).expect("the first Elite clear today");
    assert_eq!((character.xp, character.materials.aurem), (xp + u64::from(boss.xp), aurem + boss.aurem));
    let [(rarity, _, level)] = crate::commons_tests::paid(&before, &character, vestige.as_slice())[..] else {
        panic!("one Vestige, or a Normal one's item");
    };
    assert_eq!(level, 12);
    assert!(rarity <= Rarity::Rare, "no Legendary below 18");
    assert_eq!(character.clear_of_the_day(20_778, Difficulty::Elite, 12, &DICE), None, "once a day at a tier");
    assert!(character.clear_of_the_day(20_778, Difficulty::Normal, 10, &DICE).is_some());
    assert!(character.clear_of_the_day(20_778, Difficulty::Abyss, 13, &DICE).is_some());
    assert_eq!(character.activity.today(20_778).cleared.len(), 3, "three a day at most");
    assert!(character.clear_of_the_day(20_779, Difficulty::Elite, 12, &DICE).is_some(), "the next day anew");
}

#[test]
fn a_clear_in_a_room_whose_day_is_behind_the_record_pays_no_more() {
    let mut character = Character::starting();
    assert!(character.clear_of_the_day(20_778, Difficulty::Elite, 12, &DICE).is_some());
    assert_eq!(character.clear_of_the_day(20_777, Difficulty::Normal, 12, &DICE), None, "that day is over for it");
    assert_eq!(character.activity.today.cleared, BTreeSet::from([Difficulty::Elite]), "and nothing is written today");
    assert!(character.clear_of_the_week(2_968, Weekly::Elite, &DICE).is_some());
    assert_eq!(character.clear_of_the_week(2_967, Weekly::Abyss, &DICE), None);
    assert!(!character.activity.this_week.abyss);
}

#[test]
fn the_weeks_two_pay_once_a_legendary_vestige_and_essence_and_the_abyss_its_boon_and_shapes() {
    let mut character = Character::starting();
    let (weapon, armor) = (character.materials.weapon_essence, character.materials.armor_essence);
    let elite = character.clear_of_the_week(2_968, Weekly::Elite, &DICE).expect("once");
    assert_eq!((elite.rarity, elite.level), (Rarity::Legendary, 20));
    assert_eq!((character.materials.weapon_essence, character.materials.armor_essence), (weapon + 3, armor + 3));
    assert!(!character.activity.this_week(2_968).boon, "the Elite's gives no boon");
    assert_eq!(character.materials.shapes, 0, "nor Shapes, which come from the Abyss alone");
    assert_eq!(character.clear_of_the_week(2_968, Weekly::Elite, &DICE), None);
    let abyss = character.clear_of_the_week(2_968, Weekly::Abyss, &DICE).expect("once");
    assert!(matches!(abyss.rarity, Rarity::Legendary | Rarity::Atheric));
    assert!(character.activity.this_week(2_968).boon);
    assert_eq!(character.materials.shapes, crate::clears::ABYSS_SHAPES);
    assert_eq!(character.materials.weapon_essence, weapon + 8);
    let atheric = (0..1_000_u32)
        .filter(|&player| {
            let dice = Dice { seed: 7, tick: 1, player };
            Character::starting().clear_of_the_week(2_968, Weekly::Abyss, &dice).map(|found| found.rarity)
                == Some(Rarity::Atheric)
        })
        .count();
    assert!((150..=250).contains(&atheric), "about one in five: {atheric}");
}

#[test]
fn the_abyss_boon_gives_a_quarter_more_xp_until_the_week_turns() {
    let mut character = Character::starting();
    character.activity.this_week(2_968).boon = true;
    let before = character.xp;
    assert_eq!(character.boon_xp(2_968, 1_000, None), 250);
    assert_eq!(character.boon_xp(2_968, 3, None), 0, "a quarter, rounded down");
    assert_eq!(character.boon_xp(2_969, 1_000, None), 0, "the week turned");
    assert_eq!(character.boon_xp(2_968, 1_000, None), 0, "and never turns back");
    assert_eq!(character.xp, before + 250);
}

#[test]
fn the_abyss_boon_earns_a_quarter_more_reputation_for_the_faction_pledged_with_its_cape_worn() {
    let reputation = |boon: bool| {
        let mut character = crate::factions_tests::caped(1);
        character.activity.this_week(2_968).boon = boon;
        let reward = character.reward_kill(crate::rewards::Foe::Brute, 2, 5, None, Difficulty::Normal);
        character.boon_xp(2_968, reward.xp, None);
        (u64::from(reward.xp), character.reputation(1))
    };
    let (xp, without) = reputation(false);
    assert_eq!(without, xp, "a kill's reputation is its XP");
    assert_eq!(reputation(true).1, xp + xp / 4, "and a quarter more, rounded down, with the boon");
}

#[test]
fn an_islands_nodes_gathered_today_are_kept_while_it_is_among_the_latest_sixteen_touched() {
    let mut activity = crate::activity::Activity::default();
    activity.gather_on(20_778, 1, 0);
    for isle in 2..=16 {
        activity.gather_on(20_778, isle, 0);
    }
    activity.gather_on(20_778, 1, 1);
    activity.gather_on(20_778, 17, 0);
    activity.gather_on(20_778, 18, 0);
    assert_eq!(activity.gathered_on(20_778, 1), [0, 1], "touched again, kept");
    assert_eq!(activity.gathered_on(20_778, 2), [] as [u8; 0], "the least lately touched let go");
    assert_eq!(activity.gathered_on(20_779, 1), [] as [u8; 0], "nothing the next day");
}

#[test]
fn the_weeks_abyss_run_again_pays_four_fifths_of_its_kills_and_cache_once_its_first_clear_is_taken() {
    let mut character = Character::starting();
    assert_eq!(character.week_share(2_968, Weekly::Abyss), 1.0, "before its first clear, the whole");
    character.clear_of_the_week(2_968, Weekly::Abyss, &DICE).expect("its first clear");
    assert_eq!(character.week_share(2_968, Weekly::Abyss), 0.8, "run again");
    assert_eq!(character.week_share(2_968, Weekly::Elite), 1.0, "the Elite's untouched by the Abyss's");
    assert_eq!(character.week_share(2_969, Weekly::Abyss), 1.0, "the week turned");
    character.clear_of_the_week(2_968, Weekly::Elite, &DICE).expect("the Elite's first clear");
    assert_eq!(character.week_share(2_968, Weekly::Elite), 1.0, "the Elite's run again pays whole");
    let cache = |share: f64| {
        let mut character = Character::starting();
        let clear = crate::rewards::Clear::Dungeon;
        character.reward_clear_share(clear, 30, (Difficulty::Abyss, share), crate::Source::Abyss, &DICE);
        (character.xp, u64::from(character.materials.aurem))
    };
    let (whole, run_again) = (cache(1.0), cache(0.8));
    assert!(run_again.0 < whole.0 && run_again.1 < whole.1, "{whole:?} {run_again:?}");
    let near = |part: u64, of: u64| (part as f64 / of as f64 - 0.8).abs() < 0.01;
    assert!(near(run_again.0, whole.0) && near(run_again.1, whole.1), "{whole:?} {run_again:?}");
}
