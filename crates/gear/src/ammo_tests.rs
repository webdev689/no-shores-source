use crate::ammo::{AMMO_FULL, CRATE_REFUND, box_chance, capacity};
use crate::asks::{Ask, Done, Here};
use crate::character::AUREM_MOST;
use crate::character::{At, Character};
use crate::dice::Dice;
use crate::item::Item;
use crate::kinds::{Kind, Slot};
use crate::rarity::Rarity;

const DICE: Dice = Dice { seed: 7, tick: 1, player: 1 };
const AFIELD: Here = Here { social: false, day: 0, pledge: 0, rank: 0, week: 0 };

/// A starting character wearing a level 1 Normal Ranged loadout of this kind.
fn wearing(kind: Kind) -> Character {
    let mut character = Character::starting();
    let id = character.take_id();
    character.items.insert(id, (Item::new(id, kind, Rarity::Normal, 1, Slot::Ranged), At::Carried));
    assert_eq!(character.ask(Ask::Wear { item: id, slot: Slot::Ranged }, AFIELD, &DICE), Ok(Done::Done));
    character
}

#[test]
fn each_ranged_kind_carries_its_own_capacity_and_starts_full() {
    let kinds = [Kind::Bow, Kind::Crossbow, Kind::Pistolet, Kind::DoublePistolet, Kind::Thunderlock];
    let carried: Vec<u16> = kinds.iter().map(|kind| wearing(*kind).shots()).collect();
    assert_eq!(carried, [30, 16, 10, 16, 10], "High, Balanced, Low, Balanced, Low");
    for kind in kinds {
        let most = capacity(kind).expect("a Ranged kind");
        assert_eq!(AMMO_FULL % most, 0, "{kind:?}: a shot is a whole number of parts");
    }
    assert_eq!(capacity(Kind::Sword), None);
    assert_eq!(Character::starting().shots(), 0, "no Ranged worn, no shots");
}

#[test]
fn a_shot_spends_one_and_another_ranged_weapon_keeps_the_share() {
    let mut character = wearing(Kind::Bow);
    for _ in 0..15 {
        character.spend_shot();
    }
    assert_eq!(character.shots(), 15, "half the bow's 30");
    let crossbow = character.take_id();
    character
        .items
        .insert(crossbow, (Item::new(crossbow, Kind::Crossbow, Rarity::Normal, 1, Slot::Ranged), At::Carried));
    assert_eq!(character.ask(Ask::Wear { item: crossbow, slot: Slot::Ranged }, AFIELD, &DICE), Ok(Done::Done));
    assert_eq!(character.shots(), 8, "half the crossbow's 16");
    for _ in 0..10 {
        character.spend_shot();
    }
    assert_eq!((character.shots(), character.ammo), (0, 0), "none left, and never below none");
}

#[test]
fn an_ammo_box_gives_back_a_quarter_and_is_left_lying_when_full() {
    let mut character = wearing(Kind::Thunderlock);
    assert!(!character.take_ammo_box(), "full: the box stays where it lies");
    character.ammo = 0;
    assert!(character.take_ammo_box());
    assert_eq!(character.shots(), 2, "a quarter of 10: two and a half, read as two");
    for kind in [Kind::Bow, Kind::Crossbow, Kind::Pistolet, Kind::DoublePistolet, Kind::Thunderlock] {
        let mut empty = wearing(kind);
        empty.ammo = 0;
        assert!(empty.take_ammo_box());
        assert!(empty.shots() >= 1, "{kind:?}: at least one shot");
    }
    character.ammo = AMMO_FULL - 10;
    assert!(character.take_ammo_box());
    assert_eq!(character.ammo, AMMO_FULL, "never past full");
}

#[test]
fn a_kill_drops_a_box_by_rank() {
    assert_eq!([1, 2, 3, 4, 5].map(box_chance), [0.2, 0.35, 0.6, 1.0, 1.0]);
}

#[test]
fn a_character_kept_before_ammunition_reads_full_and_a_kept_one_keeps_its_share() {
    let mut character = wearing(Kind::Crossbow);
    character.ammo = 240;
    let kept = Character::from_json(&character.to_json()).expect("read back");
    assert_eq!(kept.shots(), 5);
    let mut old: serde_json::Value = serde_json::from_str(&character.to_json()).expect("json");
    old.as_object_mut().expect("an object").remove("ammo");
    let read = Character::from_json(&old.to_string()).expect("an old save reads");
    assert_eq!(read.shots(), 16);
    old["ammo"] = serde_json::json!(9_000);
    let broken = Character::from_json(&old.to_string()).expect("a broken one is made whole");
    assert_eq!(broken.ammo, AMMO_FULL);
}

#[test]
fn ammo_crates_a_kept_character_holds_are_paid_for_in_aurem_once() {
    let mut old: serde_json::Value = serde_json::from_str(&wearing(Kind::Bow).to_json()).expect("json");
    old["materials"]["aurem"] = serde_json::json!(100);
    old["materials"]["crates"] = serde_json::json!(3);
    let read = Character::from_json(&old.to_string()).expect("reads");
    assert_eq!(read.materials.aurem, 100 + 3 * CRATE_REFUND, "each at its price");
    let again = Character::from_json(&read.to_json()).expect("reads again");
    assert_eq!(again.materials.aurem, read.materials.aurem, "paid once: none is written back");
    assert!(!again.to_json().contains("crates"), "nor kept among the unknown keys");
    old["materials"]["crates"] = serde_json::json!(40);
    let broken = Character::from_json(&old.to_string()).expect("a broken count reads");
    assert_eq!(broken.materials.aurem, 100 + 5 * CRATE_REFUND, "five at most were held");
    old["materials"]["aurem"] = serde_json::json!(24_500);
    let rich = Character::from_json(&old.to_string()).expect("a full purse reads");
    assert_eq!(rich.materials.aurem, 24_500 + 5 * CRATE_REFUND, "paid whole by the old most of 25,000");
    old["materials"]["aurem"] = serde_json::json!(AUREM_MOST);
    let full = Character::from_json(&old.to_string()).expect("a full purse reads");
    assert_eq!(full.materials.aurem, AUREM_MOST, "within the most Aurem held");
}

#[test]
fn a_dives_haul_and_the_compendium_read_without_any_crate() {
    let mut diving = crate::dive::dive_tests::diving();
    diving.collected.insert("material:fruit".to_owned());
    let mut old: serde_json::Value = serde_json::from_str(&diving.to_json()).expect("json");
    old["passage"]["haul"]["materials"]["crates"] = serde_json::json!(0);
    old["collected"] = serde_json::json!(["material:crates", "material:fruit"]);
    let read = Character::from_json(&old.to_string()).expect("reads");
    assert!(read.passage.as_ref().is_some_and(|dive| dive.haul.is_empty()), "an empty haul is empty");
    assert!(!read.to_json().contains("crates"), "no crate is written back: {}", read.to_json());
    assert!(read.collected.contains("material:fruit"), "the rest of the record kept");
}
