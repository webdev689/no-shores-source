//! Underbough's forest earns the Saltwarden's triumphs, the dyes and the lore its sources name, and no other forest
//! does: its dungeons finished, its waves beaten (deeper than depth 10 for the heroic one) and its dead searched; its
//! dungeons' caches deeper than depth 10 hold the Keeper's Lens; and its waves give their unique furniture, and the
//! day's first its Essence.

use crate::atheric_bounty::At;
use crate::character::Character;
use crate::dice::Dice;
use crate::skills::table;
use crate::source::Source;
use crate::triumphs::{Moment, triumph};
use crate::world::Difficulty;

const FOREST: &str = "underbough";
const WEEK: u64 = 2_900;

#[test]
fn a_dungeon_finished_in_underboughs_forest_counts_under_the_downs_and_no_other_run_does() {
    let mut character = Character::starting();
    character.count(&Moment::new("run", &[("kind", "dungeon"), ("island", "continent-1")]));
    character.count(&Moment::new("run", &[("kind", "sea"), ("forest", "tollhaven")]));
    assert_eq!(character.progress(triumph("under-the-downs").expect("held")), 0, "the Downs' runs nor another's");
    character.count(&Moment::new("run", &[("kind", "sea"), ("tier", "normal"), ("forest", FOREST)]));
    assert_eq!(character.progress(triumph("under-the-downs").expect("held")), 1);
}

#[test]
fn waves_beaten_in_underboughs_forest_count_public_service_and_deeper_than_depth_ten_above_and_beyond() {
    let mut character = Character::starting();
    let dice = Dice { seed: 1, tick: 0, player: 0 };
    character.beat_waves(("tollhaven", 20), (Difficulty::Abyss, 0), &dice);
    character.beat_waves((FOREST, 10), (Difficulty::Normal, 0), &dice);
    let progress = |character: &Character, id| character.progress(triumph(id).expect("held"));
    assert_eq!(progress(&character, "public-service"), 1, "Underbough's alone");
    assert_eq!(progress(&character, "above-and-beyond"), 0, "not at depth 10");
    character.beat_waves((FOREST, 11), (Difficulty::Elite, 0), &dice);
    assert_eq!((progress(&character, "public-service"), progress(&character, "above-and-beyond")), (2, 1));
}

#[test]
fn searching_underboughs_dead_counts_lamplit_ways_and_finds_the_first_lamp() {
    let mut character = Character::starting();
    let shore = table("beacon-shore").expect("the Beacon Shore's table");
    let dice = Dice { seed: 7, tick: 1, player: 1 };
    character.search_dead(("tollhaven", WEEK, 3), 0, shore, (2, Source::World), &dice);
    assert_eq!(character.progress(triumph("lamplit-ways").expect("held")), 0, "another forest's dead");
    assert!(!character.finds_lore("longer-than-the-chart/the-first-lamp"), "nor its lore");
    for dead in 0..3 {
        character.search_dead((FOREST, WEEK, 3), dead, shore, (2, Source::World), &dice);
    }
    character.search_dead((FOREST, WEEK, 3), 0, shore, (2, Source::World), &dice);
    assert_eq!(character.progress(triumph("lamplit-ways").expect("held")), 3, "a body once a week");
    assert!(character.finds_lore("longer-than-the-chart/the-first-lamp"));
}

#[test]
fn the_keepers_lens_comes_from_underboughs_dungeons_caches_deeper_than_depth_ten_alone() {
    let mut character = Character::starting();
    character.atheric_bounties.held.insert("deepwatch".to_owned(), (0, 0));
    let dice = Dice { seed: 1, tick: 0, player: 0 };
    let lens = |character: &mut Character, at| {
        character.finds_at(at, WEEK, &dice).iter().any(|found| found.piece.as_deref() == Some("keepers_lens"))
    };
    let cache = |forest, depth, questline| At::ForestCache { forest, depth, questline };
    assert!(!lens(&mut character, cache(FOREST, 10, false)), "not at depth 10");
    assert!(!lens(&mut character, cache(FOREST, 20, true)), "nor a questline's cache");
    assert!(!lens(&mut character, cache("tollhaven", 20, false)), "nor another forest's");
    assert!(lens(&mut character, cache(FOREST, 11, false)));
}

#[test]
fn waves_beaten_give_their_unique_furniture_one_time_in_eight_each_piece_once() {
    use crate::furniture::{UniqueSource, tests::rolling};
    let mut character = Character::starting();
    let waves = UniqueSource::Waves;
    character.beat_waves((FOREST, 3), (Difficulty::Normal, 0), &rolling(waves, 0.125..1.0));
    assert!(character.uniques.is_empty(), "a roll over one in eight");
    for _ in 0..3 {
        character.beat_waves((FOREST, 3), (Difficulty::Normal, 0), &rolling(waves, 0.0..0.125));
    }
    let found: Vec<&str> = character.uniques.iter().map(String::as_str).collect();
    assert_eq!(found, ["fissure-crystals", "tithe-strongbox"], "each once");
}

#[test]
fn only_the_days_first_waves_beaten_in_underboughs_forest_pay_essence_at_any_depth() {
    use crate::forest_rewards::WAVES_ESSENCE;
    use crate::kinds::Stock;
    let essence = |character: &Character| [Stock::Weapon, Stock::Armor].map(|stock| character.materials.essence(stock));
    let dice = Dice { seed: 1, tick: 0, player: 0 };
    let mut character = Character::starting();
    let before = essence(&character);
    character.beat_waves(("tollhaven", 20), (Difficulty::Abyss, 7), &dice);
    assert_eq!(essence(&character), before, "another forest's pay none, and spend nothing of the day's");
    character.beat_waves((FOREST, 1), (Difficulty::Normal, 7), &dice);
    let once = before.map(|held| held + WAVES_ESSENCE);
    assert_eq!(essence(&character), once, "one of each, even at the forest's first depth");
    character.beat_waves((FOREST, 20), (Difficulty::Abyss, 7), &dice);
    assert_eq!(essence(&character), once, "none from the day's second");
    character.beat_waves((FOREST, 3), (Difficulty::Normal, 6), &dice);
    assert_eq!(essence(&character), once, "a day behind pays no more");
    character.beat_waves((FOREST, 3), (Difficulty::Normal, 8), &dice);
    assert_eq!(essence(&character), once.map(|held| held + WAVES_ESSENCE), "a new day, a new first");
}
