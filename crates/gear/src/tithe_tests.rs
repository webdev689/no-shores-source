use super::Counted;
use crate::character::Character;
use crate::kinds::{Slot, Stock};
use crate::ship::materials::ShipMaterial;

/// A character carrying some of everything, and an item and a Vestige.
fn laden() -> Character {
    let mut character = Character::starting();
    let held = &mut character.materials;
    held.aurem = 12_345;
    (held.weapon_fragments, held.armor_fragments, held.weapon_essence, held.armor_essence) = (19, 9, 10, 0);
    (held.fruit, held.shapes) = (31, 999);
    held.resources = vec![0, 25, 7, 100];
    held.ship.timber = 47;
    held.ship.heartwood = 11;
    character.catches.counts = vec![3, 0, 58];
    character.catches.biggest = vec![30, 0, 41];
    character
}

#[test]
fn a_tenth_rounded_down_is_taken_of_every_count_and_nothing_under_ten() {
    let mut character = laden();
    let taken = character.pay_tenth();
    let expected = vec![
        (Counted::Aurem, 1_234),
        (Counted::Fragments(Stock::Weapon), 1),
        (Counted::Essence(Stock::Weapon), 1),
        (Counted::Fruit, 3),
        (Counted::Shapes, 99),
        (Counted::Resource(1), 2),
        (Counted::Resource(3), 10),
        (Counted::Ship(ShipMaterial::Timber), 4),
        (Counted::Ship(ShipMaterial::Heartwood), 1),
        (Counted::Fish(2), 5),
    ];
    assert_eq!(taken, expected);
    let held = &character.materials;
    assert_eq!(held.aurem, 11_111);
    assert_eq!((held.weapon_fragments, held.armor_fragments, held.weapon_essence, held.armor_essence), (18, 9, 9, 0));
    assert_eq!((held.fruit, held.shapes), (28, 900));
    assert_eq!(held.resources, vec![0, 23, 7, 90]);
    assert_eq!((held.ship.timber, held.ship.canvas, held.ship.heartwood), (43, 0, 10));
    assert_eq!(character.catches.counts, vec![3, 0, 53]);
    assert_eq!(character.catches.biggest, vec![30, 0, 41], "a fish's record is never taken");
}

#[test]
fn what_a_tenth_would_take_is_what_paying_takes_and_items_and_vestiges_are_kept() {
    let mut character = laden();
    let item = crate::item::Item::new(7, crate::kinds::Kind::Crossbow, crate::rarity::Rarity::Rare, 3, Slot::Ranged);
    character.items.insert(7, (item, crate::character::At::Carried));
    let (items, vestiges) = (character.items.clone(), character.vestiges.clone());
    let named = character.tenth();
    assert_eq!(character.pay_tenth(), named);
    assert_eq!((character.items, character.vestiges), (items, vestiges));
}

#[test]
fn a_character_carrying_under_ten_of_everything_pays_nothing() {
    let mut character = Character::starting();
    character.materials.aurem = 9;
    character.materials.ship.iron = 9;
    assert!(character.tenth().is_empty());
    assert!(character.pay_tenth().is_empty());
    assert_eq!((character.materials.aurem, character.materials.ship.iron), (9, 9));
}

#[test]
fn each_count_has_its_own_wire_number() {
    let all = [
        Counted::Aurem,
        Counted::Fragments(Stock::Weapon),
        Counted::Fragments(Stock::Armor),
        Counted::Essence(Stock::Weapon),
        Counted::Essence(Stock::Armor),
        Counted::Fruit,
        Counted::Shapes,
        Counted::Resource(4),
        Counted::Ship(ShipMaterial::Iron),
        Counted::Fish(4),
    ];
    let numbers: std::collections::BTreeSet<(u8, u16)> = all.iter().map(|counted| counted.wire()).collect();
    assert_eq!(numbers.len(), all.len());
    assert_eq!(Counted::Ship(ShipMaterial::Heartwood).wire(), (6, 3));
}
