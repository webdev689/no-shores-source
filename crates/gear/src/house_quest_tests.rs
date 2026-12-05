//! The houses' quests and a save from a house's older quest: a save part-way along it, or with it done, walks the
//! house's quest from its first step keeping all it earned, and the quest gives its Art and Tenets nothing twice; the
//! Lamplighters hold Dawnflare before foes are felled with their Art; and only the quest's own house's spells fell
//! foes for it.

use crate::arts::{ALL_EARNED, EARNED_ART, EARNED_TENET_ONE, STORM};
use crate::asks::{Ask, Here};
use crate::character::Character;
use crate::dice::Dice;
use crate::quests::{Event, Kill, QuestPlace, quests};
use crate::quests_tests::{every_place, meet_task};

const AT_COUNTER: Here = Here { social: true, day: 0, pledge: 0, rank: 0, week: 0 };
const DICE: Dice = Dice { seed: 3, tick: 1, player: 1 };
const DIVINE: u8 = 2;

/// The house's quest's place in the file.
fn house_quest(faction: u8) -> usize {
    quests().quests.iter().position(|quest| quest.faction == faction).expect("every house has a quest")
}

/// A character pledged to a house, kept and read back as a save is.
fn pledged(faction: u8, change: impl FnOnce(&mut Character)) -> Character {
    let mut character = Character::starting();
    assert!(character.ask(Ask::Pledge { faction }, AT_COUNTER, &DICE).is_ok());
    change(&mut character);
    Character::from_json(&character.to_json()).expect("the save reads")
}

#[test]
fn a_save_part_way_along_a_houses_older_quest_walks_its_houses_quest_from_the_first_step_keeping_all_it_earned() {
    let character = pledged(2, |character| {
        let place = QuestPlace { task: "find-lens-buyer".to_owned(), counts: vec![1, 0], ..QuestPlace::default() };
        character.quests.places.insert("lamplighters".to_owned(), place);
        character.arts.earned = Some(vec![0, EARNED_ART | EARNED_TENET_ONE, 0]);
        character.quests.choices = vec![0, 1, 0];
        character.lore.push("keepers-hours/the-strand".to_owned());
    });
    assert_eq!(character.quest_now(), Some((house_quest(2), 0)), "the quest's first step");
    assert_eq!(character.quest_offered(), Some(2), "offered by Maren");
    assert_eq!(character.earned(DIVINE), EARNED_ART | EARNED_TENET_ONE, "its Art and Mend kept");
    assert_eq!(character.fragment_choices(DIVINE), 1, "its fragment to choose kept");
    assert!(character.lore.iter().any(|key| key == "keepers-hours/the-strand"), "its chapter kept");
    assert_eq!(character.quests.places["lamplighters"].task, "find-lens-buyer", "the quest's place kept as read");
}

#[test]
fn an_older_quest_walked_to_its_end_is_offered_the_quest_whose_art_and_tenets_give_nothing_twice() {
    let places = every_place();
    let walk = |owned: u8| {
        let mut character = pledged(1, |character| {
            character
                .quests
                .places
                .insert("stormcallers".to_owned(), QuestPlace { done: true, ..QuestPlace::default() });
            character.arts.earned = Some(vec![ALL_EARNED, 0, 0]);
            character.arts.owned = Some(vec![owned, 0, 0]);
        });
        assert_eq!(character.quest_now(), Some((house_quest(1), 0)), "offered from its first step");
        let aurem = character.materials.aurem;
        while character.quest_now().is_some() {
            meet_task(&mut character, &places);
        }
        (character, aurem)
    };
    let (none_held, before) = walk(0);
    let (all_held, before_all) = walk(0b11_1111);
    assert!(none_held.quests.places["stormcallers-quest"].done && all_held.quests.places["stormcallers-quest"].done);
    assert_eq!((none_held.earned(STORM), all_held.earned(STORM)), (ALL_EARNED, ALL_EARNED), "nothing twice");
    assert_eq!((none_held.fragment_choices(STORM), all_held.fragment_choices(STORM)), (3, 0));
    let price = crate::factions::factions().fragment_aurem;
    let paid = (all_held.materials.aurem - before_all) - (none_held.materials.aurem - before);
    assert_eq!(paid, 3 * price, "each fragment already held paid at the counter's price");
}

#[test]
fn a_lamplighter_holds_dawnflare_before_felling_foes_with_the_light_and_only_the_light_fells_them() {
    let places = every_place();
    let mut character = pledged(2, |_| {});
    let quest = &quests().quests[house_quest(2)];
    let fell = quest.tasks.iter().position(|task| task.id == "fell-with-the-art").expect("the fifth step");
    while character.quest_now() != Some((house_quest(2), fell)) {
        meet_task(&mut character, &places);
    }
    assert!(character.ability_earned(DIVINE, 2), "Dawnflare");
    assert!(!character.ability_earned(DIVINE, 1), "Mend comes at the second mission");
    let kill =
        |art| Event::Kill(Kill { node: None, at: [0.0; 2], places: &[], foe: "Runner", rank: 1, island: None, art });
    assert!(!character.tell(&kill(Some(STORM))), "another house's spell");
    assert!(!character.tell(&kill(None)), "a weapon");
    assert!(character.tell(&kill(Some(DIVINE))), "the light");
    assert_eq!(character.quest_counts(), [1]);
}
