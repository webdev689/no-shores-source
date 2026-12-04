//! A chest holds Aurem by its level, a Vestige one time in four and one time in ten two to four of the island's
//! resource; a search holds less, a dungeon's chest more and its vault's the most, but fewer of the resource; a harder
//! voyage raises each as it raises a kill.

use crate::character::{Character, STOCK_MOST, Stuff};
use crate::dice::Dice;
use crate::finds::{CHEST, DUNGEON_CHEST, DUNGEON_SEARCH, Find, HIDDEN_CHEST, SEARCH, VAULT_CHEST};
use crate::source::Source;
use crate::world::Difficulty;

const DICE: Dice = Dice { seed: 11, tick: 1, player: 1 };

/// Opens `count` finds of a kind for fresh characters, each on dice of its own: what each gave.
fn opened(find: Find, level: u8, difficulty: Difficulty, count: u64) -> Vec<crate::finds::Found> {
    (0..count)
        .map(|tick| {
            Character::starting().find(find, (level, difficulty), Some(0), Source::World, &Dice { tick, ..DICE })
        })
        .collect()
}

#[test]
fn a_chest_pays_aurem_grown_with_its_level_as_a_kill_does_and_no_xp() {
    let at = |level: u8, difficulty: Difficulty| {
        let mut character = Character::starting();
        let (aurem, xp) = (character.materials.aurem, character.xp);
        let found = character.find(Find::Chest, (level, difficulty), None, Source::World, &DICE);
        assert_eq!(character.materials.aurem, aurem + found.aurem, "kept");
        assert_eq!(character.xp, xp, "a find pays no XP");
        found.aurem
    };
    assert_eq!(at(5, Difficulty::Normal), CHEST.aurem);
    assert_eq!(at(20, Difficulty::Normal), CHEST.aurem * 25 / 10, "times (5 + its level) / 10");
    assert_eq!(at(20, Difficulty::Abyss), CHEST.aurem * 25 / 10 * 2, "the Abyss pays twice");
    assert!(at(5, Difficulty::Normal) > SEARCH.aurem, "a chest holds more than a search");
}

#[test]
fn a_chest_holding_the_islands_resource_holds_two_to_four_and_each_count_comes() {
    let opened = opened(Find::Chest, 5, Difficulty::Normal, 3_000);
    let counts: Vec<u16> = opened.iter().map(|found| found.resource).filter(|count| *count > 0).collect();
    for count in 2..=4 {
        assert!(counts.contains(&count), "{count} of the resource comes");
    }
    assert!(counts.iter().all(|count| (2..=4).contains(count)), "{counts:?}");
    let mut character = Character::starting();
    let found = character.find(Find::Chest, (5, Difficulty::Normal), Some(3), Source::World, &DICE);
    assert_eq!(character.materials.resource(3), Character::starting().materials.resource(3) + found.resource);
    let nowhere = Character::starting().find(Find::Chest, (5, Difficulty::Normal), None, Source::World, &DICE);
    assert_eq!(nowhere.resource, 0, "land with no resource gives none");
}

#[test]
fn a_full_stock_takes_none_of_the_resource_and_the_chest_still_pays_its_aurem() {
    let mut character = Character::starting();
    character.materials.add(Stuff::Resource(0), STOCK_MOST);
    let found = character.find(Find::Chest, (5, Difficulty::Normal), Some(0), Source::World, &DICE);
    assert_eq!((found.resource, found.aurem), (0, CHEST.aurem));
    assert_eq!(character.materials.resource(0), STOCK_MOST);
}

#[test]
fn a_chest_holds_a_vestige_about_one_time_in_four_and_a_search_about_one_in_twenty() {
    // A Normal roll comes as its item rather than a Vestige, so either counts.
    let share = |find: Find, difficulty: Difficulty| {
        let rolled: usize = (0..4_000)
            .map(|tick| {
                let mut character = Character::starting();
                let items = character.items.len();
                let found = character.find(find, (10, difficulty), Some(0), Source::World, &Dice { tick, ..DICE });
                found.vestiges.len() + character.items.len() - items
            })
            .sum();
        rolled as f64 / 4_000.0
    };
    let chest = share(Find::Chest, Difficulty::Normal);
    assert!((chest - CHEST.vestige).abs() < 0.03, "a chest's {chest}");
    let search = share(Find::Search, Difficulty::Normal);
    assert!((search - SEARCH.vestige).abs() < 0.015, "a search's {search}");
    let raised = share(Find::Chest, Difficulty::Abyss);
    assert!((raised - CHEST.vestige * 2.0).abs() < 0.04, "the Abyss doubles it: {raised}");
}

#[test]
fn a_chests_vestige_is_of_its_level_and_its_source_and_a_search_finds_one_of_the_resource_one_time_in_ten() {
    let found = opened(Find::Chest, 12, Difficulty::Normal, 200);
    let vestige = found.iter().flat_map(|each| &each.vestiges).next().expect("one of 200 chests holds a Vestige");
    assert_eq!(vestige.level, 12);
    let dungeon = (0..200)
        .map(|tick| {
            let dice = Dice { tick, ..DICE };
            Character::starting().find(Find::Chest, (12, Difficulty::Normal), None, Source::Dungeon, &dice)
        })
        .flat_map(|each| each.vestiges)
        .next()
        .expect("a Vestige");
    assert_eq!(dungeon.source, Source::Dungeon, "of the content it was found in");
    for (find, holds) in [(Find::Search, SEARCH), (Find::DungeonSearch, DUNGEON_SEARCH)] {
        let searched = opened(find, 5, Difficulty::Normal, 2_000);
        let with = searched.iter().filter(|each| each.resource > 0).count() as f64 / 2_000.0;
        assert!((with - holds.resource_chance).abs() < 0.05, "{find:?}: {with}");
        assert!(searched.iter().all(|each| each.resource <= 1 && each.aurem == holds.aurem));
    }
    // A dungeon's chests hold fewer of the resource than a patrol's (2 to 4), its vault's 2 or 3; a dungeon's search
    // as a patrol's.
    assert_eq!([DUNGEON_CHEST.resource, VAULT_CHEST.resource, DUNGEON_SEARCH.resource], [[1, 3], [2, 3], [1, 1]]);
}

#[test]
fn a_dungeons_chest_pays_more_than_a_patrols_and_a_vaults_the_most() {
    let aurem =
        |find: Find| Character::starting().find(find, (5, Difficulty::Normal), None, Source::Dungeon, &DICE).aurem;
    assert_eq!([aurem(Find::Chest), aurem(Find::DungeonChest), aurem(Find::VaultChest)], [30, 60, 150]);
    let counts = |find: Find| -> Vec<u16> {
        let opened = opened(find, 5, Difficulty::Normal, 3_000);
        opened.iter().map(|found| found.resource).filter(|count| *count > 0).collect()
    };
    for (find, [least, most]) in [(Find::DungeonChest, [1, 3]), (Find::VaultChest, [2, 3])] {
        let counts = counts(find);
        assert!((least..=most).all(|count| counts.contains(&count)), "{find:?}: every count comes");
        assert!(counts.iter().all(|count| (least..=most).contains(count)), "{find:?}: {counts:?}");
    }
    assert_eq!((DUNGEON_CHEST.vestige, DUNGEON_CHEST.rank), (crate::vestige::chance(3), 3), "an Elite's");
    assert_eq!((VAULT_CHEST.vestige, VAULT_CHEST.item, VAULT_CHEST.rank), (1.0, 0.25, 4), "a Miniboss's colours");
}

#[test]
fn a_dungeons_chest_holds_a_vestige_two_times_in_five_and_a_vaults_always_with_an_item_one_time_in_four() {
    let rolled = |find: Find| -> (f64, f64) {
        let (mut vestiges, mut items) = (0, 0);
        for tick in 0..4_000 {
            let mut character = Character::starting();
            let before = character.items.len();
            let dice = Dice { tick, ..DICE };
            let found = character.find(find, (10, Difficulty::Normal), Some(0), Source::Dungeon, &dice);
            vestiges += found.vestiges.len();
            items += character.items.len() - before;
        }
        (vestiges as f64 / 4_000.0, items as f64 / 4_000.0)
    };
    // A Normal Vestige comes as its item, so a dungeon's chest counts both; a vault's lays a Vestige every time.
    let (vestiges, items) = rolled(Find::DungeonChest);
    assert!((vestiges + items - 0.40).abs() < 0.03, "a dungeon's chest's {vestiges} and {items}");
    let (vestiges, items) = rolled(Find::VaultChest);
    assert!(vestiges + items >= 1.0 && (vestiges + items - 1.25).abs() < 0.03, "a vault's {vestiges} and {items}");
}

#[test]
fn a_vault_stays_under_a_bosss_drop_and_no_chest_holds_essence() {
    use crate::vestige::{chance, colours, item_chance};
    assert!(VAULT_CHEST.rank < 5 && VAULT_CHEST.item < item_chance(5) && VAULT_CHEST.vestige <= chance(5));
    assert!(colours(VAULT_CHEST.rank)[4] < colours(5)[4], "a Boss's Atheric is likelier");
    const { assert!(CHEST.aurem < DUNGEON_CHEST.aurem && DUNGEON_CHEST.aurem < VAULT_CHEST.aurem) };
    const { assert!(CHEST.vestige < DUNGEON_CHEST.vestige && DUNGEON_CHEST.vestige < VAULT_CHEST.vestige) };
    for find in [Find::Chest, Find::DungeonChest, Find::VaultChest, Find::Search] {
        let mut character = Character::starting();
        let essence = |character: &Character| (character.materials.weapon_essence, character.materials.armor_essence);
        let before = essence(&character);
        character.find(find, (20, Difficulty::Abyss), Some(0), Source::Dungeon, &DICE);
        assert_eq!(essence(&character), before, "{find:?} holds no Essence");
    }
}

#[test]
fn an_abyss_vault_lays_two_vestiges_as_its_reward_doubles_a_sure_one() {
    for tick in 0..50 {
        let mut character = Character::starting();
        let before = character.items.len();
        let dice = Dice { tick, ..DICE };
        let found = character.find(Find::VaultChest, (10, Difficulty::Abyss), None, Source::Dungeon, &dice);
        // A Normal Vestige comes as its item, so the Vestiges and the items kept count together, the item's own on top.
        assert!(found.vestiges.len() + character.items.len() - before >= 2, "tick {tick}");
    }
}

#[test]
fn the_hidden_vaults_chest_is_the_best_a_dungeon_holds_and_still_under_a_bosss_drop() {
    use crate::vestige::{chance, item_chance};
    let aurem =
        |find: Find| Character::starting().find(find, (5, Difficulty::Normal), None, Source::Dungeon, &DICE).aurem;
    assert_eq!(aurem(Find::HiddenChest), 300, "twice a vault's");
    assert_eq!((HIDDEN_CHEST.vestige, HIDDEN_CHEST.rank), (1.0, VAULT_CHEST.rank + 1), "a sure Vestige, a rank above");
    assert!((HIDDEN_CHEST.item - 2.0 * VAULT_CHEST.item).abs() < 1e-12, "twice a vault's chance of an item");
    assert!(HIDDEN_CHEST.item < item_chance(5) && HIDDEN_CHEST.vestige <= chance(5), "under a Boss's sure item");
    const { assert!(VAULT_CHEST.aurem < HIDDEN_CHEST.aurem && VAULT_CHEST.resource[1] < HIDDEN_CHEST.resource[1]) };
    let mut character = Character::starting();
    let before = (character.materials.weapon_essence, character.materials.armor_essence);
    character.find(Find::HiddenChest, (20, Difficulty::Abyss), Some(0), Source::Dungeon, &DICE);
    assert_eq!((character.materials.weapon_essence, character.materials.armor_essence), before, "no Essence");
}

#[test]
fn a_smashed_prop_turns_up_something_one_time_in_five_mostly_aurem_or_ammo_never_more_than_a_plain_chest() {
    use crate::finds::{SMASH_AMMO, SMASH_AUREM, SMASH_DRINK, SMASH_FINDS, Smashed};
    let (mut aurem, mut ammo, mut drink, mut vestiges, mut nothing) = (0, 0, 0, 0, 0);
    for tick in 0..4_000 {
        let mut character = Character::starting();
        let dice = Dice { tick, ..DICE };
        match character.smash((5, Difficulty::Normal), Source::Dungeon, &dice) {
            Smashed::Nothing => nothing += 1,
            Smashed::Aurem(paid) => {
                assert!(paid == SEARCH.aurem && paid < CHEST.aurem, "a search's Aurem: {paid}");
                assert_eq!(character.materials.aurem, Character::starting().materials.aurem + paid, "paid at once");
                aurem += 1;
            }
            Smashed::Ammo => ammo += 1,
            Smashed::Drink => drink += 1,
            Smashed::Vestiges(found) => {
                assert!(found.len() <= 1, "one at most");
                vestiges += 1;
            }
        }
    }
    let share = |count: i32| f64::from(count) / 4_000.0;
    assert!((share(4_000 - nothing) - SMASH_FINDS).abs() < 0.02, "one in five");
    assert!((share(aurem) - SMASH_FINDS * SMASH_AUREM).abs() < 0.02);
    assert!((share(ammo) - SMASH_FINDS * SMASH_AMMO).abs() < 0.02);
    assert!((share(drink) - SMASH_FINDS * SMASH_DRINK).abs() < 0.015);
    assert!(vestiges > 0 && vestiges < drink * 2, "a Vestige rarely: {vestiges}");
}

#[test]
fn every_chest_and_search_holds_the_islands_resource_about_one_time_in_ten() {
    for find in
        [Find::Chest, Find::DungeonChest, Find::VaultChest, Find::HiddenChest, Find::Search, Find::DungeonSearch]
    {
        let found = opened(find, 5, Difficulty::Normal, 3_000);
        let with = found.iter().filter(|each| each.resource > 0).count() as f64 / 3_000.0;
        assert!((with - 0.1).abs() < 0.02, "{find:?}: {with}");
    }
}
