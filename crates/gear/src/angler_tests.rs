use super::{WareKind, price_of, skin_number, skins, wares};
use crate::asks::{Ask, Here, Refusal};
use crate::character::Character;
use crate::dice::Dice;

const AT_HER_COUNTER: Here = Here { social: true, day: 0, pledge: 0, rank: 0, week: 0 };
const AWAY: Here = Here { social: false, day: 0, pledge: 0, rank: 0, week: 0 };

fn dice() -> Dice {
    Dice { seed: 1, tick: 1, player: 1 }
}

/// A ware's place by its id.
fn ware(id: &str) -> u8 {
    u8::try_from(wares().iter().position(|ware| ware.id == id).unwrap()).unwrap()
}

/// A character holding `count` of every kind of fish.
fn with_fish(count: u16) -> Character {
    let mut character = Character::starting();
    character.catches.counts = vec![count; fishing::fish().len()];
    character
}

#[test]
fn every_ware_names_a_thing_of_its_list_and_is_priced_by_the_fishs_rarity() {
    for ware in wares() {
        let listed = match ware.kind {
            WareKind::Furniture => crate::furniture::uniques().iter().any(|piece| piece.id == ware.id),
            WareKind::Dress => crate::ship::fleet::dress_number(&ware.id).is_some(),
            WareKind::Cosmetic => crate::cosmetics::number_of(&ware.id).is_some(),
            WareKind::Emblem => crate::emblems::number_of(&ware.id).is_some(),
            WareKind::Skin => skin_number(&ware.id).is_some(),
        };
        assert!(listed, "{} is in its list", ware.id);
        let price = price_of(ware).unwrap_or_else(|| panic!("{} names only the table's fish", ware.id));
        assert!(!price.is_empty(), "{} costs fish", ware.id);
        for (kind, count) in price {
            let step = match fishing::fish()[kind].rarity.as_str() {
                "common" => 10,
                "uncommon" => 5,
                _ => 1,
            };
            assert!(count > 0 && count % step == 0, "{} takes {count} of fish {kind}, a multiple of {step}", ware.id);
        }
    }
    let ids: std::collections::BTreeSet<_> =
        wares().iter().map(|ware| (format!("{:?}", ware.kind), &ware.id)).collect();
    assert_eq!(ids.len(), wares().len(), "each ware once");
    assert!(wares().len() <= usize::from(u8::MAX), "a ware's place crosses the wire as a byte");
    assert!(skins().iter().all(|skin| wares().iter().any(|ware| ware.kind == WareKind::Skin && ware.id == skin.id)));
    let twice =
        super::Ware { kind: WareKind::Skin, id: "gilded".to_owned(), price: vec![("grey_char".to_owned(), 10); 2] };
    assert_eq!(price_of(&twice), None, "a fish named twice could not be paid whole");
}

#[test]
fn a_ware_is_bought_at_her_counter_with_exactly_the_fish_it_costs_and_held_once() {
    let mut character = with_fish(30);
    let tackle = ware("tackle-chest");
    assert_eq!(character.ask(Ask::BuyFromAngler { ware: tackle }, AWAY, &dice()), Err(Refusal::NotHere));
    assert_eq!(character.catches.count(0), 30, "nothing taken when refused");
    assert!(character.ask(Ask::BuyFromAngler { ware: tackle }, AT_HER_COUNTER, &dice()).is_ok());
    // Ten Grey Char, ten Frostjaw Cod and five Ice Pike; nothing else.
    let counts: Vec<u16> = (0..fishing::fish().len()).map(|kind| character.catches.count(kind)).collect();
    assert_eq!(&counts[..4], &[20, 20, 25, 30]);
    assert!(counts[4..].iter().all(|count| *count == 30));
    assert!(character.uniques.contains("tackle-chest"));
    assert_eq!(character.ask(Ask::BuyFromAngler { ware: tackle }, AT_HER_COUNTER, &dice()), Err(Refusal::Kept));
    assert_eq!(character.catches.count(0), 20, "held once, never paid for twice");
}

#[test]
fn too_few_of_any_fish_it_costs_is_refused_and_takes_none() {
    let mut character = with_fish(30);
    let marlin = fishing::fish().iter().position(|fish| fish.id == "storm_marlin").unwrap();
    character.catches.counts[marlin] = 0;
    let mounted = ware("mounted-storm-marlin");
    assert_eq!(character.ask(Ask::BuyFromAngler { ware: mounted }, AT_HER_COUNTER, &dice()), Err(Refusal::FishShort));
    assert!(
        character.catches.counts.iter().enumerate().all(|(kind, count)| *count == if kind == marlin { 0 } else { 30 })
    );
    assert!(!character.uniques.contains("mounted-storm-marlin"));
    assert_eq!(
        Character::starting().ask(Ask::BuyFromAngler { ware: 0 }, AT_HER_COUNTER, &dice()),
        Err(Refusal::FishShort)
    );
    let past = u8::try_from(wares().len()).unwrap();
    assert_eq!(character.ask(Ask::BuyFromAngler { ware: past }, AT_HER_COUNTER, &dice()), Err(Refusal::NoSuchItem));
}

#[test]
fn every_kind_of_ware_is_held_once_bought() {
    let mut character = with_fish(999);
    for (place, ware) in wares().iter().enumerate() {
        assert!(!character.holds_ware(ware), "{} not held at first", ware.id);
        let number = u8::try_from(place).unwrap();
        assert!(character.ask(Ask::BuyFromAngler { ware: number }, AT_HER_COUNTER, &dice()).is_ok(), "{}", ware.id);
        assert!(character.holds_ware(ware), "{} held once bought", ware.id);
    }
    assert!(character.keeps_dress("leaping_fish") && character.keeps_cosmetic("moonscale"));
    assert!(character.keeps_emblem("anglers_mark") && character.catches.skins.len() == skins().len());
    let saved = serde_json::to_string(&character).unwrap();
    let read: Character = serde_json::from_str(&saved).unwrap();
    assert_eq!(read.catches.skins, character.catches.skins, "the skins bought are kept in a save");
}

#[test]
fn a_skin_bought_is_worn_anywhere_and_the_plain_rod_always() {
    let mut character = with_fish(999);
    let gilded = u8::try_from(skin_number("gilded").unwrap()).unwrap();
    assert_eq!(character.ask(Ask::WearRodSkin { skin: gilded }, AWAY, &dice()), Err(Refusal::NotKept));
    assert!(character.ask(Ask::BuyFromAngler { ware: ware("gilded") }, AT_HER_COUNTER, &dice()).is_ok());
    assert!(character.ask(Ask::WearRodSkin { skin: gilded }, AWAY, &dice()).is_ok());
    assert_eq!(character.catches.rod_skin, u16::from(gilded));
    assert!(character.ask(Ask::WearRodSkin { skin: 0 }, AWAY, &dice()).is_ok());
    assert_eq!(character.catches.rod_skin, 0);
    let past = u8::try_from(skins().len() + 1).unwrap();
    assert_eq!(character.ask(Ask::WearRodSkin { skin: past }, AWAY, &dice()), Err(Refusal::NoSuchItem));
}

#[test]
fn the_angler_title_is_earned_by_a_catch_of_every_kind() {
    let mut character = Character::starting();
    let kinds = fishing::fish().len();
    for kind in 0..kinds {
        assert!(!character.titles.contains(&"angler".to_owned()), "not before the last kind");
        character.land_fish(kind, 40);
        character.land_fish(kind, 41);
    }
    assert!(character.titles.contains(&"angler".to_owned()));
    assert_eq!(crate::triumphs::progress_of(&character, "every-kind"), u32::try_from(kinds).unwrap());
    let every = crate::triumphs::triumph("every-kind").unwrap();
    assert_eq!(every.target, u32::try_from(kinds).unwrap(), "its target is every kind the table holds");
}

#[test]
fn a_character_who_fished_before_the_title_counts_what_they_landed() {
    let mut character = Character::starting();
    character.catches.counts = vec![1; fishing::fish().len()];
    let mut read: Character = serde_json::from_str(&serde_json::to_string(&character).unwrap()).unwrap();
    assert!(!read.titles.contains(&"angler".to_owned()));
    read.earn_due();
    assert!(read.titles.contains(&"angler".to_owned()), "kept fish count toward every kind once what is due is earned");
}
