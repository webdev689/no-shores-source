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
    let first = character.land_fish(5, 30).unwrap();
    assert!(first.kept && first.record);
    let smaller = character.land_fish(5, 22).unwrap();
    assert!(smaller.kept && !smaller.record);
    assert_eq!((character.catches.count(5), character.catches.biggest(5)), (2, 30));
    assert!(character.land_fish(fishing::fish().len(), 10).is_none());
}

#[test]
fn a_count_stops_at_999() {
    let mut character = Character::starting();
    character.catches.counts = vec![STOCK_MOST - 1; fishing::fish().len()];
    assert!(character.land_fish(0, 40).unwrap().kept);
    let full = character.land_fish(0, 41).unwrap();
    assert!(!full.kept && full.record, "a full count still keeps the record");
    assert_eq!(character.catches.count(0), STOCK_MOST);
}

#[test]
fn fish_are_kept_in_a_save_and_an_old_save_reads_as_none() {
    let mut character = Character::starting();
    character.land_fish(18, 333);
    let saved = serde_json::to_string(&character).unwrap();
    let read: Character = serde_json::from_str(&saved).unwrap();
    assert_eq!(read.catches, character.catches);
    let plain = serde_json::to_string(&Character::starting()).unwrap();
    assert!(!plain.contains("catches"), "a character who never fished writes none");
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
