use crate::character::Character;
use crate::refusal::Refusal;
use crate::trek::Trek;

const HUB: &str = "underbough";
const WEEK: u64 = 2_900;

fn trek(character: &Character) -> (u32, u32) {
    let trek = character.trek.as_ref().expect("a trip under way");
    (trek.depth, trek.from)
}

#[test]
fn a_trip_sets_out_into_the_first_block_from_the_hub_town_and_goes_on_without_end() {
    let mut character = Character::starting();
    character.set_out(HUB, WEEK);
    assert_eq!(trek(&character), (1, 0));
    for depth in 1..=40 {
        assert_eq!(character.trek_on((HUB, WEEK, depth)), Ok(depth + 1));
    }
    assert_eq!(trek(&character), (41, 40));
    assert!(!character.trek.as_ref().expect("under way").came_back());
}

#[test]
fn from_a_blocks_way_in_a_trip_goes_back_a_block_or_home_but_from_the_first_only_home() {
    let mut character = Character::starting();
    character.set_out(HUB, WEEK);
    assert_eq!(character.trek_back((HUB, WEEK, 1)), Err(Refusal::NoTrek), "none before the first");
    character.trek_on((HUB, WEEK, 1)).expect("on");
    assert_eq!(character.trek_back((HUB, WEEK, 2)), Ok(1));
    assert_eq!(trek(&character), (1, 2));
    assert!(character.trek.as_ref().expect("under way").came_back(), "it stands at the first block's way on");
    assert_eq!(character.trek_home((HUB, WEEK, 1)), Ok(()));
    assert_eq!(trek(&character), (0, 1), "homeward");
    assert_eq!(character.trek_on((HUB, WEEK, 1)), Err(Refusal::NoTrek), "gone home, it goes on nowhere");
}

#[test]
fn from_the_deepest_block_the_room_lays_there_is_no_way_on() {
    let mut character = Character::starting();
    character.set_out(HUB, WEEK);
    character.trek.as_mut().expect("a trip").depth = u32::MAX;
    assert_eq!(character.trek_on((HUB, WEEK, u32::MAX)), Err(Refusal::NoTrek));
    assert_eq!(trek(&character), (u32::MAX, 0), "the trip stays where it is");
}

#[test]
fn a_trip_goes_only_from_the_block_it_is_in_of_its_own_hub_and_week() {
    let mut character = Character::starting();
    assert_eq!(character.trek_on((HUB, WEEK, 1)), Err(Refusal::NoTrek), "no trip");
    character.set_out(HUB, WEEK);
    assert_eq!(character.trek_on((HUB, WEEK, 2)), Err(Refusal::NoTrek), "another block");
    assert_eq!(character.trek_on((HUB, WEEK + 1, 1)), Err(Refusal::NoTrek), "another week");
    assert_eq!(character.trek_home(("elsewhere", WEEK, 1)), Err(Refusal::NoTrek), "another hub");
    assert_eq!(trek(&character), (1, 0));
}

#[test]
fn a_way_that_fails_takes_the_trip_back_to_the_way_it_took() {
    let mut character = Character::starting();
    character.set_out(HUB, WEEK);
    character.trek_on((HUB, WEEK, 1)).expect("on");
    character.trek_on((HUB, WEEK, 2)).expect("on");
    // Its way on failed: back in the second block, it stands at the way on it took.
    assert!(character.trek_step_back((HUB, WEEK, 2)));
    assert_eq!(trek(&character), (2, 3));
    assert!(character.trek.as_ref().expect("under way").came_back());
    // Its way home failed: back in the block, at its arrival by its way in.
    character.trek_home((HUB, WEEK, 2)).expect("home");
    assert!(character.trek_step_back((HUB, WEEK, 2)));
    assert_eq!(trek(&character), (2, 0));
    // Come where it went, nothing steps back.
    character.trek_on((HUB, WEEK, 2)).expect("on");
    assert!(!character.trek_step_back((HUB, WEEK, 3)));
    assert!(!character.trek_step_back((HUB, WEEK + 1, 2)), "another week's block");
}

#[test]
fn a_trip_is_kept_with_the_character_and_a_save_without_one_reads() {
    let mut character = Character::starting();
    character.set_out(HUB, WEEK);
    character.trek_on((HUB, WEEK, 1)).expect("on");
    let read = Character::from_json(&character.to_json()).expect("reads");
    assert_eq!(read.trek, character.trek);
    assert!(!Character::starting().to_json().contains("trek"), "none written outside a trip");
    let bare: Trek = serde_json::from_str(r#"{"hub":"underbough","week":2900}"#).expect("reads");
    assert_eq!((bare.depth, bare.from), (0, 0));
    character.end_trek();
    assert!(character.trek.is_none());
}

#[test]
fn a_trip_goes_into_its_blocks_dungeon_and_comes_back_out_into_the_block() {
    let mut character = Character::starting();
    character.set_out(HUB, WEEK);
    character.trek_on((HUB, WEEK, 1)).expect("on");
    assert_eq!(character.trek_into_dungeon((HUB, WEEK, 1)), Err(Refusal::NoTrek), "another block's door");
    assert!(!character.trek_out_of_dungeon((HUB, WEEK, 2)), "not gone into it");
    assert_eq!(character.trek_into_dungeon((HUB, WEEK, 2)), Ok(()));
    let read = Character::from_json(&character.to_json()).expect("reads");
    assert!(read.trek.as_ref().is_some_and(|trek| trek.dungeon), "kept as it goes");
    assert!(character.trek_out_of_dungeon((HUB, WEEK, 2)));
    assert_eq!(trek(&character), (2, 1), "the trek as it was");
    assert!(!character.trek_out_of_dungeon((HUB, WEEK, 2)), "once out, out");
    assert!(!character.to_json().contains("dungeon"), "none written outside a dungeon");
}
