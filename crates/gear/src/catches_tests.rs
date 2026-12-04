use crate::character::{Character, STOCK_MOST};
use crate::dice::Dice;
use crate::kinds::Slot;
use crate::source::Source;

fn dice(seed: u64) -> Dice {
    Dice { seed, tick: 3, player: 1 }
}

#[test]
fn a_fish_landed_is_counted_and_its_biggest_kept() {
    let mut character = Character::starting();
    assert_eq!(character.catches.count(5), 0);
    assert_eq!(character.land_fish(5, 30), Some(true), "the first, the biggest yet");
    assert_eq!(character.land_fish(5, 22), Some(false), "a smaller one kept, no record");
    assert_eq!((character.catches.count(5), character.catches.biggest(5)), (2, 30));
    assert!(character.land_fish(fishing::fish().len(), 10).is_none());
}

#[test]
fn a_count_stops_at_999() {
    let mut character = Character::starting();
    character.catches.counts = vec![STOCK_MOST - 1; fishing::fish().len()];
    assert_eq!(character.land_fish(0, 40), Some(true));
    assert_eq!(character.land_fish(0, 41), Some(true), "a full count still keeps the record");
    assert_eq!(character.catches.count(0), STOCK_MOST);
}

#[test]
fn fish_are_kept_in_a_save_and_an_old_save_reads_as_none() {
    let mut character = Character::starting();
    character.land_fish(18, 333);
    let read = Character::from_json(&character.to_json()).expect("read back");
    assert_eq!(read.catches, character.catches);
    let plain = serde_json::to_string(&Character::starting()).unwrap();
    assert!(!plain.contains("catches"), "a character who never fished writes none");
    // A save kept before fishing: the same character, written with no catches at all.
    let mut old: serde_json::Value = serde_json::from_str(&character.to_json()).expect("json");
    assert!(old.as_object_mut().expect("an object").remove("catches").is_some());
    let read = Character::from_json(&old.to_string()).expect("an old save reads");
    assert!(read.catches.is_empty(), "with no fish");
}

#[test]
fn a_broken_saves_fish_counts_are_held_to_999_as_the_stocks_are() {
    let mut old: serde_json::Value = serde_json::from_str(&Character::starting().to_json()).expect("json");
    old["catches"] = serde_json::json!({ "counts": [u16::MAX, 5_000, 7] });
    let mut read = Character::from_json(&old.to_string()).expect("a broken one is made whole");
    assert_eq!(read.catches.counts[..3], [STOCK_MOST, STOCK_MOST, 7]);
    assert_eq!(read.land_fish(0, 40), Some(true), "one more lands, held at its cap");
    assert_eq!(read.catches.count(0), STOCK_MOST);
}

#[test]
fn a_weapon_from_the_water_is_kept_as_found_loot_at_the_waters_level() {
    let mut sealed = 0;
    for seed in 0..60 {
        let mut character = Character::starting();
        let before = character.items.len();
        let laid = character.land_weapon(9, &dice(seed));
        let kept: Vec<_> = character.items.values().filter(|(item, _)| item.source == Source::Fishing).collect();
        if laid.is_none() && character.mail.is_empty() {
            assert_eq!(character.items.len(), before + 1, "seed {seed}");
            let (item, _) = kept[0];
            assert!(matches!(item.bucket, Slot::Melee | Slot::Ranged), "{:?}", item.bucket);
            assert!(item.kind.weapon());
            assert!(item.rarity <= crate::rarity::Rarity::Rare, "level 9 gates out Legendary and Atheric");
        }
        // Magic or finer comes sealed, as the world's drops do, from the water.
        if let Some(vestige) = laid {
            assert!(vestige.rarity > crate::rarity::Rarity::Normal, "seed {seed}");
            assert!(matches!(vestige.slot, Slot::Melee | Slot::Ranged) && vestige.source == Source::Fishing);
            sealed += 1;
        }
    }
    assert!(sealed > 0, "some of 60 come sealed");
}
