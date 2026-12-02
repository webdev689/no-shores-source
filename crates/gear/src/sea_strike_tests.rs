//! The sea strike's chest pays once a day per character, the week's first twice over, and its unique piece once.

use crate::character::Character;
use crate::dice::Dice;
use crate::ship::materials::ShipMaterial;
use crate::world::Difficulty;

const DICE: Dice = Dice { seed: 11, tick: 3, player: 0 };

#[test]
fn the_chest_pays_once_a_day_and_the_weeks_first_twice_over() {
    let mut character = Character::starting();
    let first = character.open_strike_chest((20, Difficulty::Normal), (100, 14), &DICE).expect("the week's first");
    assert!(first.week_first);
    assert_eq!(first.salvage.len(), 2, "the week's first salvage twice over");
    assert!(first.salvage.iter().all(|taken| taken.module.is_some()), "a sure module in each");
    assert_eq!(character.open_strike_chest((20, Difficulty::Normal), (100, 14), &DICE), None, "once a day");
    let next = character.open_strike_chest((20, Difficulty::Normal), (101, 14), &DICE).expect("the next day's");
    assert!(!next.week_first);
    assert_eq!(next.salvage.len(), 1);
    let week = character.open_strike_chest((20, Difficulty::Normal), (108, 15), &DICE).expect("a new week's");
    assert!(week.week_first);
}

#[test]
fn the_first_chest_gives_the_stern_lantern_and_no_other_does() {
    let mut character = Character::starting();
    let first = character.open_strike_chest((20, Difficulty::Normal), (100, 14), &DICE).expect("a chest");
    assert_eq!(first.unique, Some("stern-lantern"));
    let later = character.open_strike_chest((20, Difficulty::Normal), (101, 14), &DICE).expect("a chest");
    assert_eq!(later.unique, None, "found already");
}

#[test]
fn the_chest_takes_ship_materials_into_the_stock() {
    let mut character = Character::starting();
    let before = character.materials.ship;
    let chest = character.open_strike_chest((20, Difficulty::Normal), (100, 14), &DICE).expect("a chest");
    let total = |taken: &crate::ship::found::Taken| {
        ShipMaterial::ALL.map(|kind| u32::from(taken.materials.of(kind))).iter().sum::<u32>()
    };
    let taken: u32 = chest.salvage.iter().map(total).sum();
    assert!(taken >= 2 * 3 * 4, "three commons of four or more, twice: {taken}");
    assert_ne!(character.materials.ship, before);
}

#[test]
fn a_chest_of_a_day_the_record_has_moved_past_pays_and_leaves_the_new_days_flag_unspent() {
    let mut character = Character::starting();
    character.activity.today(101);
    let late = character.open_strike_chest((20, Difficulty::Normal), (100, 14), &DICE).expect("the past day's chest");
    assert!(!late.week_first, "paid as a later chest");
    assert!(!character.activity.today.sea_strike, "the new day's chest is still to come");
    assert!(character.open_strike_chest((20, Difficulty::Normal), (101, 14), &DICE).is_some());
}
