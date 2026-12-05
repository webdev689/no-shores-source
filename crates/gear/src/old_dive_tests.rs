use crate::character::{Character, Vestige};
use crate::kinds::{Kind, Slot, Stock};
use crate::materials::Materials;
use crate::rarity::Rarity;

/// A starting character kept mid-dive, its haul holding a Vestige, a sword, fragments and a resource.
fn kept_mid_dive() -> (Character, String) {
    let character = Character::starting();
    let item = crate::Item::new(0, Kind::Sword, Rarity::Normal, 1, Kind::Sword.slot());
    let vestige = Vestige::new(0, Rarity::Rare, Slot::Melee, 5);
    let materials = Materials { weapon_fragments: 3, resources: vec![0, 2], ..Materials::default() };
    let mut kept: serde_json::Value = serde_json::from_str(&character.to_json()).expect("kept");
    kept["passage"] = serde_json::json!({
        "island": "continent-1",
        "week": 2_900,
        "zone": 4,
        "depth": 3,
        "lamp": 1,
        "haul": { "vestiges": [vestige], "items": [item], "materials": materials, "lantern": "lanternfall" },
    });
    (character, kept.to_string())
}

#[test]
fn a_character_kept_mid_dive_is_paid_its_haul_once_and_holds_no_dive() {
    let (before, kept) = kept_mid_dive();
    let read = Character::from_json(&kept).expect("reads");
    assert_eq!(read.vestiges.len(), before.vestiges.len() + 1, "the haul's Vestige kept");
    assert_eq!(read.items.len(), before.items.len() + 1, "the haul's item kept");
    assert_eq!(read.materials.fragments(Stock::Weapon), before.materials.fragments(Stock::Weapon) + 3);
    assert_eq!(read.materials.resource(1), before.materials.resource(1) + 2);
    assert_eq!(read.atheric_bounties.held.get("lanternfall"), Some(&(0, 0)), "the cold lantern held at its first step");
    let again = Character::from_json(&read.to_json()).expect("reads again");
    assert_eq!(again, read, "paid once: the dive is gone from what is kept");
}

#[test]
fn a_cold_lantern_in_a_kept_haul_holds_nothing_where_lanternfall_is_held_or_finished() {
    let (_, kept) = kept_mid_dive();
    let mut finished: serde_json::Value = serde_json::from_str(&kept).expect("kept");
    finished["atheric_bounties"]["finished"] = serde_json::json!(["lanternfall"]);
    let read = Character::from_json(&finished.to_string()).expect("reads");
    assert!(read.atheric_bounties.held.is_empty(), "finished: not held again");
    let mut held: serde_json::Value = serde_json::from_str(&kept).expect("kept");
    held["atheric_bounties"]["held"] = serde_json::json!({ "lanternfall": [2, 4] });
    let read = Character::from_json(&held.to_string()).expect("reads");
    assert_eq!(read.atheric_bounties.held.get("lanternfall"), Some(&(2, 4)), "held: its step kept");
}
