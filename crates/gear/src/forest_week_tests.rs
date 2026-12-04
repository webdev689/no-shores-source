//! A body is searched once a week by each character, and one time in ten pays from the region's table, ship
//! materials among it; a note begins one questline at a time, whose marked body and cache pay only at their depths,
//! and once; a node worked is kept until the day turns.

use crate::character::Character;
use crate::dice::Dice;
use crate::errand::Material;
use crate::forest_week::{CACHE_AUREM_A_DEPTH, Questline, Step, pooled};
use crate::skills::{AUREM, Table, table};
use crate::source::Source;

const DICE: Dice = Dice { seed: 7, tick: 1, player: 1 };
const HUB: &str = "overlook";
const WEEK: u64 = 2_900;

fn shore() -> &'static Table {
    table("beacon-shore").expect("the Beacon Shore's table")
}

#[test]
fn a_body_is_searched_once_a_week_and_again_the_next() {
    let mut character = Character::starting();
    let block = (HUB, WEEK, 3);
    assert!(!character.dead_searched(block, 0));
    assert!(character.search_dead(block, 0, shore(), (2, Source::World), &DICE).is_some());
    assert!(character.dead_searched(block, 0));
    assert!(character.search_dead(block, 0, shore(), (2, Source::World), &DICE).is_none(), "once a week");
    assert!(character.search_dead(block, 1, shore(), (2, Source::World), &DICE).is_some(), "another body");
    assert!(character.search_dead((HUB, WEEK, 4), 0, shore(), (2, Source::World), &DICE).is_some(), "another block");
    let next = (HUB, WEEK + 1, 3);
    assert!(!character.dead_searched(next, 0), "a new week's forest");
    assert!(character.search_dead(next, 0, shore(), (2, Source::World), &DICE).is_some());
}

#[test]
fn a_body_pays_its_aurem_always_and_one_of_the_regions_materials_ship_materials_among_them() {
    let materials: Vec<Material> = pooled(shore()).iter().map(|(_, drawn)| drawn.material).collect();
    let (mut ship, mut island) = (false, false);
    for tick in 0..2_000 {
        let mut character = Character::starting();
        let found = character.search_dead((HUB, WEEK, 1), 0, shore(), (1, Source::World), &Dice { tick, ..DICE });
        let found = found.expect("a find");
        assert!((AUREM[0]..=AUREM[1]).contains(&found.aurem), "some Aurem every time, as a chest: {}", found.aurem);
        assert_eq!(character.materials.aurem, Character::starting().materials.aurem + found.aurem);
        let Some(material) = found.material else {
            assert_eq!((found.amount, found.taken), (0, 0), "no material, none of it");
            continue;
        };
        assert!(materials.contains(&material), "{material:?} is the region's");
        assert!((1..=4).contains(&found.amount), "as much as a gather at level 0 gives");
        match material {
            Material::Ship(material) => {
                ship = true;
                assert_eq!(character.materials.ship.of(material), found.taken);
            }
            Material::Island(_) => island = true,
        }
    }
    assert!(ship && island, "ship materials and the island's both come up");
}

#[test]
fn a_note_begins_one_questline_at_a_time_and_each_note_once() {
    let mut character = Character::starting();
    let block = (HUB, WEEK, 3);
    assert!(!character.read_note(block, 0, false), "a note that leads nowhere");
    assert_eq!(character.questline(HUB, WEEK), None);
    assert!(character.read_note(block, 1, true));
    assert_eq!(character.questline(HUB, WEEK), Some(Questline { from: 3, step: Step::Marked }));
    assert!(!character.read_note((HUB, WEEK, 5), 2, true), "one at a time");
    assert_eq!(character.questline(HUB, WEEK).map(|line| line.at()), Some(5));
    assert!(character.questline(HUB, WEEK + 1).is_none(), "it lasts the week");
}

#[test]
fn a_questlines_marked_body_and_cache_pay_at_their_depths_alone_and_once() {
    let mut character = Character::starting();
    assert!(character.read_note((HUB, WEEK, 3), 1, true));
    assert!(character.open_cache((HUB, WEEK, 7), shore(), &DICE).is_none(), "the marked body comes first");
    assert!(character.search_marked((HUB, WEEK, 4), shore(), (1, Source::World), &DICE).is_none(), "not its depth");
    assert!(character.search_marked((HUB, WEEK, 5), shore(), (1, Source::World), &DICE).is_some());
    assert!(character.search_marked((HUB, WEEK, 5), shore(), (1, Source::World), &DICE).is_none(), "once");
    assert_eq!(character.questline(HUB, WEEK), Some(Questline { from: 3, step: Step::Cache }));
    assert!(character.open_cache((HUB, WEEK, 5), shore(), &DICE).is_none(), "not its depth");
    let aurem = character.materials.aurem;
    let cache = character.open_cache((HUB, WEEK, 7), shore(), &DICE).expect("the cache");
    assert_eq!(cache.aurem, CACHE_AUREM_A_DEPTH * 7);
    assert_eq!(character.materials.aurem, aurem + cache.aurem);
    assert!(character.open_cache((HUB, WEEK, 7), shore(), &DICE).is_none(), "paid once");
    assert_eq!(character.questline(HUB, WEEK), None);
    assert!(!character.read_note((HUB, WEEK, 3), 1, true), "its note begins none again this week");
    assert!(character.read_note((HUB, WEEK, 3), 2, true), "another note begins the next");
}

#[test]
fn the_week_is_kept_with_the_character_and_read_back() {
    let mut character = Character::starting();
    character.search_dead((HUB, WEEK, 2), 3, shore(), (1, Source::World), &DICE);
    character.read_note((HUB, WEEK, 2), 4, true);
    let kept = serde_json::to_string(&character).expect("written");
    let back: Character = serde_json::from_str(&kept).expect("read");
    assert!(back.dead_searched((HUB, WEEK, 2), 3));
    assert_eq!(back.questline(HUB, WEEK), Some(Questline { from: 2, step: Step::Marked }));
}

#[test]
fn a_node_worked_is_kept_for_its_block_until_the_day_turns_and_never_turned_back() {
    const DAY: u64 = 20_300;
    let mut character = Character::starting();
    let written = |character: &Character| serde_json::to_string(character).expect("written");
    assert!(!written(&character).contains("gathered"), "nothing kept of nodes never worked");
    character.gather_in_forest((HUB, WEEK, 3), DAY, 1);
    character.gather_in_forest((HUB, WEEK, 3), DAY, 1);
    character.gather_in_forest((HUB, WEEK, 3), DAY, 2);
    character.gather_in_forest((HUB, WEEK, 4), DAY, 0);
    let back: Character = serde_json::from_str(&written(&character)).expect("read");
    assert_eq!(back.forest_gathered((HUB, WEEK, 3), DAY), [1, 2], "once each, read back");
    assert_eq!(back.forest_gathered((HUB, WEEK, 4), DAY), [0], "each block its own");
    assert!(back.forest_gathered((HUB, WEEK, 3), DAY + 1).is_empty(), "the day turned");
    character.gather_in_forest((HUB, WEEK, 3), DAY + 1, 0);
    character.gather_in_forest((HUB, WEEK, 3), DAY, 2);
    assert_eq!(character.forest_gathered((HUB, WEEK, 3), DAY + 1), [0, 2], "a clock behind keeps it with today's");
    assert!(character.forest_gathered((HUB, WEEK, 4), DAY + 1).is_empty(), "yesterday's let go");
}

#[test]
fn a_body_and_a_cache_hold_a_material_about_one_time_in_ten() {
    let share =
        |held: &dyn Fn(Dice) -> bool| (0..3_000).filter(|&tick| held(Dice { tick, ..DICE })).count() as f64 / 3e3;
    let body = share(&|dice| {
        let found = Character::starting().search_dead((HUB, WEEK, 1), 0, shore(), (1, Source::World), &dice);
        found.expect("searched").amount > 0
    });
    let cache = share(&|dice| {
        let mut character = Character::starting();
        assert!(character.read_note((HUB, WEEK, 3), 1, true));
        character.search_marked((HUB, WEEK, 5), shore(), (1, Source::World), &dice).expect("the marked body");
        let cache = character.open_cache((HUB, WEEK, 7), shore(), &dice).expect("the cache");
        assert_eq!(cache.aurem, CACHE_AUREM_A_DEPTH * 7, "its Aurem always");
        cache.amount > 0
    });
    for with in [body, cache] {
        assert!((with - 0.1).abs() < 0.02, "{with}");
    }
}
